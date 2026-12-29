-- Avisos en el móvil (notificaciones) y «Uso de la app» para la Administración.
-- SIN ACTIVAR en la base de datos real: hace falta el sí del dueño. Va con la función app-avisos.

/* ---------- Móviles que tienen la app ---------- */
create table public.app_dispositivos (
  id uuid primary key,                 -- lo inventa la app al instalarse: no identifica el teléfono
  plataforma text not null check (plataforma in ('iphone', 'android')),
  token text,                          -- dirección a la que se manda; vacía si no quiere avisos o ya no existe
  cuenta text,                         -- 'wp_…' o 'sb_…' como en ia_quien(); vacía sin sesión
  version text, sistema text, idioma text,
  creado timestamptz not null default now(),
  visto timestamptz not null default now()
);
create unique index app_dispositivos_token on public.app_dispositivos (plataforma, token) where token is not null;
create index app_dispositivos_cuenta on public.app_dispositivos (cuenta);
alter table public.app_dispositivos enable row level security; -- sin políticas: solo se llega por las funciones
revoke all on public.app_dispositivos from anon, authenticated;

create table public.app_avisos (
  id uuid primary key,                 -- lo pone el panel: si se pulsa dos veces, solo se crea uno
  titulo text not null check (length(titulo) between 1 and 60),
  texto text not null check (length(texto) between 1 and 180),
  destino text not null default 'inicio' check (destino in ('inicio', 'crear', 'sesiones', 'calendario', 'biblioteca', 'partidos', 'pizarra', 'plantilla', 'suscripcion')),
  publico text not null default 'todos' check (publico in ('todos', 'con_sesion', 'sin_sesion', 'dormidos', 'yo')),
  plataforma text check (plataforma in ('iphone', 'android')),
  idioma text check (idioma in ('es', 'en', 'otros')),
  programado timestamptz not null default now(),
  estado text not null default 'programado' check (estado in ('programado', 'enviando', 'enviado', 'anulado')),
  autor text not null,
  creado timestamptz not null default now(),
  terminado timestamptz
);
alter table public.app_avisos enable row level security;
revoke all on public.app_avisos from anon, authenticated;

create table public.app_avisos_envios (
  id bigint generated always as identity primary key,
  aviso uuid not null references public.app_avisos on delete cascade,
  dispositivo uuid not null references public.app_dispositivos on delete cascade,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'en_curso', 'enviado', 'fallo')),
  error text, intentos smallint not null default 0, tomado timestamptz, abierto timestamptz,
  unique (aviso, dispositivo)
);
create index app_avisos_envios_cola on public.app_avisos_envios (aviso, id) where estado in ('pendiente', 'en_curso');
create index app_avisos_envios_disp on public.app_avisos_envios (dispositivo);
alter table public.app_avisos_envios enable row level security;
revoke all on public.app_avisos_envios from anon, authenticated;

/* ---------- Lo que llama la app ---------- */
-- Apunta el móvil cada vez que se abre la app. Sin token, ese móvil no recibe avisos
create function public.app_dispositivo(p_id uuid, p_plataforma text, p_token text default null, p_version text default null, p_sistema text default null, p_idioma text default null) returns void
language plpgsql security definer set search_path to '' as $$
declare v_token text := nullif(trim(p_token), ''); v_cab json := nullif(current_setting('request.headers', true), '')::json; v_ip text;
begin
  if p_id is null or p_plataforma is null or p_plataforma not in ('iphone', 'android') or length(v_token) > 1000 then raise exception 'datos'; end if;
  v_ip := coalesce(v_cab ->> 'cf-connecting-ip', split_part(v_cab ->> 'x-forwarded-for', ',', 1), '');
  if not public.registro_intento('app-dispositivo:' || md5(v_ip), 300) then raise exception 'muchos'; end if;
  update public.app_dispositivos set token = null where token = v_token and plataforma = p_plataforma and id <> p_id; -- la misma dirección, app reinstalada
  insert into public.app_dispositivos as d (id, plataforma, token, cuenta, version, sistema, idioma)
    values (p_id, p_plataforma, v_token, public.ia_quien(), left(p_version, 20), left(p_sistema, 40), lower(left(p_idioma, 2)))
    on conflict (id) do update set plataforma = excluded.plataforma, token = excluded.token, cuenta = excluded.cuenta, version = excluded.version, sistema = excluded.sistema, idioma = excluded.idioma, visto = now();
end $$;
create function public.app_aviso_abierto(p_aviso uuid, p_dispositivo uuid) returns void
language sql security definer set search_path to '' as $$
  update public.app_avisos_envios set abierto = now() where aviso = p_aviso and dispositivo = p_dispositivo and abierto is null;
$$;
revoke all on function public.app_dispositivo(uuid, text, text, text, text, text), public.app_aviso_abierto(uuid, uuid) from public;
grant execute on function public.app_dispositivo(uuid, text, text, text, text, text), public.app_aviso_abierto(uuid, uuid) to anon, authenticated; -- también sin sesión: así cuenta quien solo ha actualizado la app

/* ---------- Lo que usa la función app-avisos ---------- */
create function public.app_destinatarios(p_publico text, p_plataforma text, p_idioma text, p_autor text) returns setof public.app_dispositivos
language sql stable security definer set search_path to '' as $$
  select * from public.app_dispositivos d where d.token is not null
    and (p_plataforma is null or d.plataforma = p_plataforma)
    and (p_idioma is null or case when d.idioma in ('es', 'en') then d.idioma else 'otros' end = p_idioma)
    and case p_publico when 'todos' then true when 'con_sesion' then d.cuenta is not null when 'sin_sesion' then d.cuenta is null
      when 'dormidos' then d.visto < now() - interval '30 days' when 'yo' then d.cuenta = p_autor else false end;
$$;

create function public.app_destinatarios_cuenta(p_publico text, p_plataforma text, p_idioma text, p_autor text) returns jsonb
language sql stable security definer set search_path to '' as $$
  select jsonb_build_object('iphone', count(*) filter (where plataforma = 'iphone'), 'android', count(*) filter (where plataforma = 'android')) from public.app_destinatarios(p_publico, p_plataforma, p_idioma, p_autor);
$$;

create function public.app_avisos_panel(p_autor text) returns jsonb
language sql stable security definer set search_path to '' as $$
  select jsonb_build_object(
    'moviles', (select jsonb_build_object(
        'app', count(*), 'app_iphone', count(*) filter (where plataforma = 'iphone'), 'app_android', count(*) filter (where plataforma = 'android'),
        'avisos', count(token), 'iphone', count(token) filter (where plataforma = 'iphone'), 'android', count(token) filter (where plataforma = 'android'),
        'con_sesion', count(token) filter (where cuenta is not null), 'sin_sesion', count(token) filter (where cuenta is null),
        'dormidos', count(token) filter (where visto < now() - interval '30 days'), 'yo', count(token) filter (where cuenta = p_autor)) from public.app_dispositivos),
    'avisos', coalesce((select jsonb_agg(x order by x.programado desc) from (
      select a.id, a.titulo, a.texto, a.destino, a.publico, a.plataforma, a.idioma, a.programado, a.estado, a.terminado, e.iphone, e.iphone_mal, e.android, e.android_mal, e.abiertos, e.quedan, e.motivos
      from public.app_avisos a cross join lateral (
        select count(*) filter (where s.estado = 'enviado' and d.plataforma = 'iphone') iphone, count(*) filter (where s.estado = 'fallo' and d.plataforma = 'iphone') iphone_mal,
          count(*) filter (where s.estado = 'enviado' and d.plataforma = 'android') android, count(*) filter (where s.estado = 'fallo' and d.plataforma = 'android') android_mal,
          count(s.abierto) abiertos, count(*) filter (where s.estado in ('pendiente', 'en_curso')) quedan,
          (select jsonb_object_agg(q.error, q.n) from (select error, count(*) n from public.app_avisos_envios where aviso = a.id and estado = 'fallo' group by error) q) motivos
        from public.app_avisos_envios s join public.app_dispositivos d on d.id = s.dispositivo where s.aviso = a.id) e
      where a.publico <> 'yo' or a.creado > now() - interval '1 day' order by a.programado desc limit 60) x), '[]'))
$$;

-- Da el siguiente grupo de móviles y lo marca, para que dos procesos a la vez no manden lo mismo.
-- Lo que se quedó a medias más de cinco minutos se da por fallido: es mejor que falte uno a que alguien lo reciba dos veces
create function public.app_avisos_tomar(p_max integer) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare v public.app_avisos; v_filas jsonb;
begin
  for v in select * from public.app_avisos where estado = 'programado' and programado <= now() order by programado for update skip locked loop
    insert into public.app_avisos_envios (aviso, dispositivo) select v.id, d.id from public.app_destinatarios(v.publico, v.plataforma, v.idioma, v.autor) d on conflict do nothing;
    update public.app_avisos set estado = 'enviando' where id = v.id;
  end loop;
  update public.app_avisos_envios set estado = 'fallo', error = 'cortado' where estado = 'en_curso' and tomado < now() - interval '5 minutes';
  with q as (
    select s.id from public.app_avisos_envios s join public.app_avisos a on a.id = s.aviso where s.estado = 'pendiente' and a.estado = 'enviando' order by a.programado, s.id limit p_max for update of s skip locked
  ), t as (
    update public.app_avisos_envios s set estado = 'en_curso', tomado = now(), intentos = s.intentos + 1 from q where s.id = q.id returning s.id, s.aviso, s.dispositivo, s.intentos
  ) select jsonb_agg(jsonb_build_object('id', t.id, 'aviso', t.aviso, 'plataforma', d.plataforma, 'token', d.token, 'titulo', a.titulo, 'texto', a.texto, 'destino', a.destino, 'intentos', t.intentos))
    into v_filas from t join public.app_dispositivos d on d.id = t.dispositivo join public.app_avisos a on a.id = t.aviso;
  update public.app_avisos a set estado = 'enviado', terminado = now() where a.estado = 'enviando' and not exists (select 1 from public.app_avisos_envios s where s.aviso = a.id and s.estado in ('pendiente', 'en_curso'));
  return coalesce(v_filas, '[]');
end $$;

-- p: [{ id, ok, error, baja, repetir, token }]. «baja»: esa dirección ya no existe y se borra (si no ha cambiado mientras tanto)
create function public.app_avisos_resultado(p jsonb) returns void
language plpgsql security definer set search_path to '' as $$
begin
  update public.app_avisos_envios s set estado = case when r.ok then 'enviado' when r.repetir then 'pendiente' else 'fallo' end, error = case when r.ok then null else left(r.error, 60) end
    from jsonb_to_recordset(p) r (id bigint, ok boolean, error text, repetir boolean) where s.id = r.id and s.estado = 'en_curso';
  update public.app_dispositivos d set token = null from jsonb_to_recordset(p) r (id bigint, baja boolean, token text), public.app_avisos_envios s
    where r.baja and s.id = r.id and d.id = s.dispositivo and d.token = r.token;
end $$;

/* ---------- Uso de la app ---------- */
-- «Días» son días de España. No cuenta las pruebas hechas en un ordenador de desarrollo
create function public.app_uso(p_dias integer) returns jsonb
language sql stable security definer set search_path to '' as $$
  with base as (
    select wp_user_id p, visita_id v, modulo, subtab, segundos s, (entrada_at at time zone 'Europe/Madrid') t,
      case origen when 'app-android' then 'app_android' when 'app-iphone' then 'app_iphone' else case dispositivo when 'movil' then 'web_movil' else 'web_pc' end end sitio
    from public.actividad_uso where origen not in ('localhost', '127.0.0.1', '') and entrada_at >= ((now() at time zone 'Europe/Madrid')::date - (2 * p_dias - 1)) at time zone 'Europe/Madrid'
  ), hoy as (select (now() at time zone 'Europe/Madrid')::date d), u as (select base.* from base, hoy where t::date > d - p_dias), a as (select base.* from base, hoy where t::date <= d - p_dias)
  select jsonb_build_object(
    'desde', (select min(entrada_at) from public.actividad_uso),
    'hoy', (select count(distinct p) from u, hoy where t::date = d),
    'ahora', (select jsonb_build_object('personas', count(distinct p), 'visitas', count(distinct v), 'segundos', coalesce(sum(s), 0)) from u),
    'antes', (select jsonb_build_object('personas', count(distinct p), 'visitas', count(distinct v), 'segundos', coalesce(sum(s), 0)) from a),
    'dias', (select jsonb_agg(jsonb_build_object('dia', g.d, 'web', q.web, 'app', q.app) order by g.d) from (select d - n d from hoy, generate_series(0, p_dias - 1) n) g
      cross join lateral (select count(distinct p) filter (where sitio like 'web%') web, count(distinct p) filter (where sitio like 'app%') app from u where t::date = g.d) q),
    'sitios', (select jsonb_agg(q) from (select sitio, count(distinct p) personas, count(distinct v) visitas, sum(s) segundos from u group by 1 order by 2 desc) q),
    'secciones', (select jsonb_agg(q) from (select modulo, subtab, count(distinct p) personas, sum(s) segundos from u group by 1, 2 order by 4 desc limit 60) q),
    'horas', (select jsonb_agg(coalesce(q.n, 0) order by g.h) from generate_series(0, 23) g (h) left join (select extract(hour from t)::int h, count(distinct p::text || t::date) n from u group by 1) q on q.h = g.h),
    'repiten', (select jsonb_build_object('uno', count(*) filter (where n = 1), 'pocos', count(*) filter (where n between 2 and 4), 'muchos', count(*) filter (where n > 4)) from (select count(distinct t::date) n from u group by p) q))
$$;

revoke all on function public.app_destinatarios(text, text, text, text), public.app_destinatarios_cuenta(text, text, text, text), public.app_avisos_panel(text), public.app_avisos_tomar(integer), public.app_avisos_resultado(jsonb), public.app_uso(integer) from public, anon, authenticated;
grant execute on function public.app_destinatarios(text, text, text, text), public.app_destinatarios_cuenta(text, text, text, text), public.app_avisos_panel(text), public.app_avisos_tomar(integer), public.app_avisos_resultado(jsonb), public.app_uso(integer) to service_role;

-- Cada minuto, y solo si hay algo que mandar
select cron.schedule('app-avisos-enviar', '* * * * *', $c$ select net.http_post(url := 'https://cqteodxyvavyroxeshoz.supabase.co/functions/v1/app-avisos', headers := '{"Content-Type":"application/json"}'::jsonb, body := '{"accion":"enviar"}'::jsonb, timeout_milliseconds := 60000)
  where exists (select 1 from public.app_avisos where estado = 'enviando' or (estado = 'programado' and programado <= now())) $c$);
-- El detalle de cada envío se borra al año
select cron.schedule('app-avisos-limpieza', '15 5 * * 0', $c$ delete from public.app_avisos where creado < now() - interval '1 year' $c$);
