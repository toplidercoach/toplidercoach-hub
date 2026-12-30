-- Borrado automático de las cuentas que lo pidieron (app o club.toplidercoach.com/web/eliminar-cuenta.html).
-- SIN ACTIVAR: preparado y probado en una copia el 30-12-2026. Para activarlo: publicar la función cuenta-borrado y aplicar este archivo.
-- Cada noche, cuentas_borrado_noche() elimina las peticiones que cumplen 30 días. Va con la función cuenta-borrado, que quita los archivos.
-- No se borra sola: una cuenta de administración, una que aún se renueva en la web o el dueño de un club de pago. Esas avisan por correo.
-- Se conservan pagos y facturas. El usuario de WordPress se elimina a mano: el correo final dice cuál.
alter table public.cuentas_borrado
  add column retenida text,          -- por qué no se ha borrado todavía
  add column avisada timestamptz,    -- último correo al dueño sobre esa retención
  add column forzar boolean not null default false, -- el dueño ha dicho que se borre aunque esté retenida (nunca vale para administración)
  add column resultado jsonb;

create table public.cuentas_borrado_archivos (
  bucket text not null, ruta text not null, apuntado timestamptz not null default now(), primary key (bucket, ruta));
alter table public.cuentas_borrado_archivos enable row level security; -- sin políticas: solo el servidor
revoke all on public.cuentas_borrado_archivos from anon, authenticated;

-- Quién es la cuenta: sus números, sus accesos de Supabase, sus correos y sus clubes
create function public.cuenta_borrado_quien(p_cuenta text, out nums bigint[], out uids uuid[], out correos text[], out clubes uuid[])
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if p_cuenta ~ '^wp_\d+$' then
    nums := array[substr(p_cuenta, 4)::bigint];
    select coalesce(array_agg(distinct x), '{}') into uids from (
      select id from auth.users where raw_app_meta_data ->> 'wp_user_id' = substr(p_cuenta, 4)
      union select auth_user_id from club_members where wp_user_id = nums[1] and auth_user_id is not null) t(x);
  elsif p_cuenta ~ '^sb_[0-9a-f-]{36}$' then
    uids := array[substr(p_cuenta, 4)::uuid];
    select coalesce(array_agg(distinct x), '{}') into nums from (
      select wp_user_id::bigint from club_members where auth_user_id = uids[1] and wp_user_id is not null
      union select (raw_app_meta_data ->> 'wp_user_id')::bigint from auth.users where id = uids[1] and raw_app_meta_data ->> 'wp_user_id' ~ '^\d+$') t(x);
  else raise exception 'cuenta no válida: %', p_cuenta;
  end if;
  select coalesce(array_agg(distinct lower(x)), '{}') into correos from (
    select email::text from auth.users where id = any(uids) union select email from suscriptores where wp_user_id = any(nums)
    union select correo from registro_altas where usuario = any(uids)) t(x) where x <> '';
  select coalesce(array_agg(id), '{}') into clubes from clubs where wp_user_id = any(nums);
end $$;

-- Motivo para no borrarla sola, o null si se puede
create function public.cuenta_borrado_freno(p_cuenta text) returns text
language plpgsql stable security definer set search_path to 'public' as $$
declare q record;
begin
  select * into q from cuenta_borrado_quien(p_cuenta);
  if exists (select 1 from suscriptores_admins where cuenta = p_cuenta or cuenta in (select 'wp_' || n from unnest(q.nums) n) or cuenta in (select 'sb_' || u from unnest(q.uids) u))
     or exists (select 1 from ej_revision_admins where cuenta = p_cuenta or cuenta in (select 'wp_' || n from unnest(q.nums) n))
     or exists (select 1 from auth.users where id = any(q.uids) and raw_app_meta_data ->> 'tlc_admin' = 'true')
     or exists (select 1 from unnest(q.clubes) c where fn_es_club_demo(c::text)) then return 'administracion'; end if;
  if exists (select 1 from suscriptores_acceso where wp_user_id = any(q.nums) and ((st_viva and not coalesce(st_cancela, false)) or (not borrado and estado = 'active' and auto_renueva and cobra in ('stripe', 'paypal'))))
     or exists (select 1 from registro_altas where usuario = any(q.uids) and estado in ('activo', 'pago_fallido') and not se_cancela and via in ('tarjeta', 'paypal'))
     then return 'suscripcion'; end if;
  if exists (select 1 from clubs where id = any(q.clubes) and (stripe_subscription_id is not null or coalesce(license_plan, 'trial') <> 'trial') and license_status = 'active') then return 'club_de_pago'; end if;
  return null;
end $$;

-- Borra un club entero (la misma forma de hacerlo que tlc_prueba_borrar)
create function public.cuenta_borrado_club(p_club uuid) returns void
language plpgsql security definer set search_path to 'public' as $$
declare t record; v_n bigint; v_hecho bigint; v_falta int; v_vuelta int := 0;
begin
  if fn_es_club_demo(p_club::text) then raise exception 'el club de demostración no se borra'; end if;
  insert into cuentas_borrado_archivos (bucket, ruta) select a.bucket, a.ruta from tlc_archivos_de_club(p_club) a
    where not exists (select 1 from (select photo_url u, club_id from players union all select photo_url, club_id from club_players union all select photo_url, club_id from club_members
        union all select logo_url, club_id from opponents union all select opponent_logo, club_id from matches union all select escudo_url, club_id from equipos_rivales union all select logo_url, id from clubs) o
      where o.club_id <> p_club and o.u like '%/' || a.bucket || '/' || a.ruta || '%') on conflict do nothing; -- un archivo que también usa otro club se queda
  update cm_pf_gps_sessions set exercise_id = null where club_id <> p_club and exercise_id in (select id from custom_exercises where club_id = p_club::text);
  delete from season_players sp using seasons s where s.id = sp.season_id and s.club_id = p_club;
  delete from player_ratings r using players p where p.id = r.player_id and p.club_id = p_club;
  -- Todas las tablas con club_id. Unas dependen de otras: se repite hasta que no quede ninguna.
  loop
    v_hecho := 0; v_falta := 0; v_vuelta := v_vuelta + 1;
    for t in select c.table_name tabla, c.udt_name tipo from information_schema.columns c join information_schema.tables b using (table_schema, table_name)
      where c.table_schema = 'public' and b.table_type = 'BASE TABLE' and c.column_name = 'club_id' and c.table_name <> 'club_stripe_altas' loop
      begin
        execute format('delete from %I where club_id = $1::%s', t.tabla, t.tipo) using p_club;
        get diagnostics v_n = row_count; v_hecho := v_hecho + v_n;
      exception when foreign_key_violation then v_falta := v_falta + 1;
      end;
    end loop;
    exit when v_falta = 0;
    if v_hecho = 0 or v_vuelta >= 15 then raise exception 'quedan % tablas sin poder borrar', v_falta; end if;
  end loop;
  delete from clubs where id = p_club;
end $$;

-- Borra la cuenta entera, en un solo paso: o todo o nada
create function public.cuenta_borrado_hacer(p_id bigint) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare v cuentas_borrado; q record; c uuid; v_textos text[]; v_cuentas text[]; v_bolsas text[]; v_com uuid[]; v_otros uuid[]; v_videos text[]; v_freno text; v_res jsonb;
begin
  select * into v from cuentas_borrado where id = p_id for update;
  if v.id is null or v.anulada is not null or v.hecha is not null or v.borrar_el > (now() at time zone 'Europe/Madrid')::date then raise exception 'no toca borrar la petición %', p_id; end if;
  v_freno := cuenta_borrado_freno(v.cuenta);
  if v_freno = 'administracion' or (v_freno is not null and not v.forzar) then raise exception 'retenida: %', v_freno; end if;
  select * into q from cuenta_borrado_quien(v.cuenta);
  v_textos := q.nums::text[] || q.uids::text[];
  select array_agg(distinct x) into v_cuentas from (select v.cuenta union select 'wp_' || n from unnest(q.nums) n union select 'sb_' || u from unnest(q.uids) u) t(x);
  select v_cuentas || coalesce(array_agg('club_' || x), '{}') into v_bolsas from unnest(q.clubes) x;
  -- Vídeos de ejercicios guardados fuera de la base de datos: van en el correo final
  select coalesce(array_agg(distinct animation_url), '{}') into v_videos from custom_exercises
    where animation_url ~ '^https?://' and ((coach_id = any(v_textos) and club_id is null) or club_id = any(q.clubes::text[]));

  -- Accesos que solo existían para entrar en los clubes de esta persona
  select coalesce(array_agg(distinct m.auth_user_id), '{}') into v_otros from club_members m join auth.users u on u.id = m.auth_user_id
    where m.club_id = any(q.clubes) and not m.auth_user_id = any(q.uids) and coalesce(u.raw_app_meta_data ->> 'tlc_admin', '') <> 'true'
      and not exists (select 1 from club_members o where o.auth_user_id = m.auth_user_id and not o.club_id = any(q.clubes))
      and not exists (select 1 from registro_altas r where r.usuario = m.auth_user_id);

  foreach c in array q.clubes loop perform cuenta_borrado_club(c); end loop;

  -- Lo suyo que no cuelga de un club
  select coalesce(array_agg(id), '{}') into v_com from custom_exercises where coach_id = 'comunidad' and shared_by = any(v_textos);
  update custom_exercises set shared_by_name = null where shared_from = any(v_com) and not coach_id = any(v_textos); -- las copias de otros entrenadores siguen, sin su nombre
  update cm_pf_gps_sessions set exercise_id = null where exercise_id in (select id from custom_exercises where id = any(v_com) or (coach_id = any(v_textos) and club_id is null));
  delete from custom_exercises where id = any(v_com) or (coach_id = any(v_textos) and club_id is null);
  delete from pizarra_proyectos where coach_id = any(v_textos) and club_id is null;
  delete from ejercicios_favoritos where coach_id = any(v_textos);
  delete from ia_partidos where cuenta = any(v_cuentas);
  delete from ia_rivales where cuenta = any(v_cuentas);
  delete from ia_actas where cuenta = any(v_cuentas);
  delete from ia_movimientos where (cuenta = any(v_cuentas) or bolsa = any(v_bolsas)) and tipo <> 'compra'; -- las compras son contabilidad
  update ia_cuentas set saldo = 0 where cuenta = any(v_bolsas);
  delete from ia_cuentas k where cuenta = any(v_bolsas) and not exists (select 1 from ia_movimientos m where m.bolsa = k.cuenta);
  delete from app_dispositivos where cuenta = any(v_cuentas);
  delete from cm_bloqueos where quien = any(q.nums) or a_quien = any(q.nums);
  update app_denuncias set quien = 'eliminada' where quien = any(v_cuentas) or quien = any(v_textos);
  delete from actividad_uso where wp_user_id = any(v_textos) or lower(email) = any(q.correos);
  delete from actividad_eventos where wp_user_id = any(v_textos) or lower(email) = any(q.correos);
  delete from user_links where wp_user_id = any(q.nums) or auth_user_id = any(q.uids);
  delete from demo_leads where lower(email) = any(q.correos);
  delete from club_pruebas where auth_user_id = any(q.uids) or lower(email) = any(q.correos);

  -- Clubes de otras personas: pierde el acceso y su ficha queda sin datos, para no romper lo que es del club
  delete from cm_eco_member_bank where member_id in (select id from club_members where wp_user_id = any(q.nums) or auth_user_id = any(q.uids));
  delete from cm_presence where wp_user_id = any(q.nums);
  delete from cm_notification_reads where wp_user_id = any(q.nums);
  delete from cm_messages where from_user_id = any(q.nums);
  update cm_messages set to_name = 'Cuenta eliminada' where to_user_id = any(q.nums);
  update cm_docs set uploaded_by_name = null where created_by_member in (select id from club_members where wp_user_id = any(q.nums) or auth_user_id = any(q.uids));
  update cm_util_requests set requester_name = 'Cuenta eliminada' where requested_by = any(q.nums);
  update club_members set active = false, auth_user_id = null, display_name = 'Cuenta eliminada', email = null, phone = null, photo_url = null
    where wp_user_id = any(q.nums) or auth_user_id = any(q.uids);

  -- Altas del registro: con pagos se conservan como contabilidad, sin contraseña ni acceso; sin pagos se borran
  delete from registro_altas a where usuario = any(q.uids) and not exists (select 1 from registro_pagos p where p.alta = a.id);
  update registro_altas set clave_hash = null, clave_pedida = null, usuario = null, estado = 'cancelado', se_cancela = true, cambiado = now() where usuario = any(q.uids);
  delete from auth.users where id = any(q.uids) or id = any(v_otros);

  v_res := jsonb_build_object('clubes', cardinality(q.clubes), 'accesos_del_club', cardinality(v_otros), 'wordpress', exists (select 1 from suscriptores where wp_user_id = any(q.nums)), 'videos', to_jsonb(v_videos));
  update cuentas_borrado set hecha = now(), retenida = null, resultado = v_res where id = p_id;
  -- Los avisos antiguos con su nombre se vacían; el correo final lleva lo justo para rematarlo a mano
  update avisos_correos set nombre = null, correo = null where lower(correo) = any(q.correos) or ref = v.cuenta;
  insert into avisos_correos (tipo, origen, ref, correo, detalle) values ('baja', 'borrado', v.cuenta, q.correos[1],
    'CUENTA ELIMINADA: ya se han borrado sus datos del planificador (' || v.cuenta || ').'
    || case when v.cuenta like 'wp\_%' and q.nums[1] < 100000000 then ' Falta un paso tuyo: en WordPress, Usuarios, busca ese correo y pulsa Borrar.' else ' No tienes que hacer nada.' end
    || case when cardinality(v_videos) > 0 then ' Vídeos por borrar en Cloudflare: ' || array_to_string(v_videos, ' ') else '' end);
  return v_res;
end $$;

-- La tarea de cada noche
create function public.cuentas_borrado_noche() returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare v cuentas_borrado; v_freno text; v_hoy date := (now() at time zone 'Europe/Madrid')::date; n int := 0; n_ret int := 0; n_mal int := 0; v_correo text;
begin
  for v in select * from cuentas_borrado where anulada is null and hecha is null and borrar_el <= v_hoy + 7 order by borrar_el, id loop
    begin
      v_freno := cuenta_borrado_freno(v.cuenta);
      if v.forzar and v_freno <> 'administracion' then v_freno := null; end if;
      if v_freno is null then
        if v.borrar_el <= v_hoy and n < 10 then perform cuenta_borrado_hacer(v.id); n := n + 1; -- tope por noche, por si algo va mal
        elsif v.retenida is not null then update cuentas_borrado set retenida = null where id = v.id; end if;
        continue;
      end if;
    exception when others then v_freno := 'error: ' || left(sqlerrm, 200); n_mal := n_mal + 1;
    end;
    n_ret := n_ret + 1;
    update cuentas_borrado set retenida = v_freno where id = v.id;
    if v.avisada is null or v.avisada < now() - interval '7 days' or v.retenida is distinct from v_freno then -- un correo al empezar y uno por semana
      select correos[1] into v_correo from cuenta_borrado_quien(v.cuenta);
      insert into avisos_correos (tipo, origen, ref, correo, detalle) values ('baja', 'borrado', v.cuenta, v_correo,
        'Pidió eliminar su cuenta (' || v.cuenta || ', fecha ' || to_char(v.borrar_el, 'DD/MM/YYYY') || ') y no se borra sola: '
        || case v_freno when 'administracion' then 'es una cuenta de administración. Si fue una prueba, anúlala en la página de eliminar la cuenta.'
             when 'suscripcion' then 'su suscripción de la web se sigue renovando. Cancélala y se borrará sola esa noche o en su fecha.'
             when 'club_de_pago' then 'es dueño de un club con licencia de pago. Decide tú si se borra el club entero.'
             else 'ha fallado (' || v_freno || '). Se vuelve a intentar cada noche.' end);
      update cuentas_borrado set avisada = now() where id = v.id;
    end if;
  end loop;
  update avisos_correos set correo = null where origen = 'borrado' and correo is not null and enviado < now() - interval '60 days';
  return jsonb_build_object('borradas', n, 'retenidas', n_ret, 'errores', n_mal);
end $$;

do $$ declare f text; begin
  foreach f in array array['cuenta_borrado_quien(text)', 'cuenta_borrado_freno(text)', 'cuenta_borrado_club(uuid)', 'cuenta_borrado_hacer(bigint)', 'cuentas_borrado_noche()'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated';
  end loop;
end $$;

-- El primer correo ya no pide borrar a mano
do $$ declare v text := pg_get_functiondef('public.cuenta_borrado(text)'::regprocedure); de text := '). Hay que borrar sus datos antes del '' || to_char(v.borrar_el, ''DD/MM/YYYY'') || ''. Comprobar que su suscripción queda cancelada.'''; begin
  if position(de in v) = 0 then raise exception 'cuenta_borrado ha cambiado: revisar'; end if;
  execute replace(v, de, '). Se borrará sola el '' || to_char(v.borrar_el, ''DD/MM/YYYY'') || '', si no se arrepiente antes. Si paga en la web, cancela su suscripción.''');
end $$;

select cron.schedule('cuentas-borrado', '35 3 * * *', 'select public.cuentas_borrado_noche()');
select cron.schedule('cuentas-borrado-archivos', '*/30 3-6 * * *', $c$ select net.http_post(url := 'https://cqteodxyvavyroxeshoz.supabase.co/functions/v1/cuenta-borrado', headers := '{"Content-Type":"application/json"}'::jsonb, body := '{}'::jsonb, timeout_milliseconds := 60000)
  where exists (select 1 from public.cuentas_borrado_archivos) $c$);
