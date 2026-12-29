-- Denunciar mensajes del chat y ejercicios de la Comunidad, y bloquear a una persona en el chat (App Store 1.2 y Google Play).
-- ACTIVADO en la base de datos real el 29-12-2026 con el sí del dueño (migración app_denuncias).
create table public.app_denuncias (
  id bigint generated always as identity primary key,
  creada timestamptz not null default now(),
  quien text not null,                -- 'wp_…' o 'sb_…', como en ia_quien()
  tipo text not null check (tipo in ('chat', 'ejercicio')),
  ref text not null,                  -- persona denunciada o ejercicio
  motivo text not null,
  detalle text,
  prueba jsonb,                       -- lo denunciado tal como estaba en ese momento
  atendida timestamptz
);
alter table public.app_denuncias enable row level security; -- sin políticas: solo se llega por la función
revoke all on public.app_denuncias from anon, authenticated;

create table public.cm_bloqueos (
  quien bigint not null, a_quien bigint not null, creado timestamptz not null default now(),
  primary key (quien, a_quien), check (quien <> a_quien)
);
alter table public.cm_bloqueos enable row level security;
revoke all on public.cm_bloqueos from anon, authenticated;

create function public.app_denunciar(p_tipo text, p_ref text, p_motivo text, p_detalle text default null) returns boolean
language plpgsql security definer set search_path to '' as $$
declare v_quien text := public.ia_quien(); v_yo bigint; v_prueba jsonb; v_que text;
begin
  if v_quien is null then raise exception 'sesion' using errcode = '28000'; end if;
  if p_motivo is null or p_motivo not in ('Insultos o acoso', 'Contenido sexual o violento', 'Datos personales de alguien', 'Engaño o publicidad', 'Otro motivo') then raise exception 'motivo'; end if;
  if (select count(*) from public.app_denuncias where quien = v_quien and creada > now() - interval '1 day') >= 20 then raise exception 'muchas'; end if;
  if p_tipo = 'chat' then
    v_yo := public.fn_identidad_wp();
    select jsonb_agg(to_jsonb(m) order by m.created_at) into v_prueba from (select id, club_id, from_user_id, from_name, message, created_at from public.cm_messages
      where from_user_id = p_ref::bigint and to_user_id = v_yo order by created_at desc limit 20) m;
    if v_prueba is null then raise exception 'nada'; end if; -- solo se denuncia a quien te ha escrito
    v_que := 'los mensajes de chat de ' || coalesce(v_prueba -> -1 ->> 'from_name', '') || '. El último: «' || left(v_prueba -> -1 ->> 'message', 300) || '»';
  elsif p_tipo = 'ejercicio' then
    select jsonb_build_object('nombre', e.name, 'autor', e.shared_by_name, 'descripcion', e.description, 'objetivos', e.objectives) into v_prueba
      from public.custom_exercises e where e.id::text = p_ref and e.visibility = 'community' and e.approval_status = 'approved';
    if v_prueba is null then raise exception 'nada'; end if;
    v_que := 'el ejercicio de la Comunidad «' || (v_prueba ->> 'nombre') || '»';
  else raise exception 'tipo';
  end if;
  insert into public.app_denuncias (quien, tipo, ref, motivo, detalle, prueba) values (v_quien, p_tipo, p_ref, p_motivo, nullif(left(trim(p_detalle), 1000), ''), v_prueba);
  begin -- aviso al dueño por el correo que ya existe
    insert into public.avisos_correos (tipo, origen, ref, nombre, detalle) values ('baja', 'app', v_quien, 'NO ES UNA BAJA: denuncia en la app',
      'Han denunciado ' || v_que || '. Motivo: ' || p_motivo || coalesce('. Explicación: ' || nullif(left(trim(p_detalle), 1000), ''), '') || '. Hay que revisarlo en 24 horas.');
  exception when others then raise warning 'app_denunciar: %', sqlerrm;
  end;
  return true;
end $$;

-- Devuelve siempre la lista de personas bloqueadas por quien pregunta
create function public.app_bloqueos(p_accion text default 'ver', p_persona bigint default null) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare v_yo bigint := public.fn_identidad_wp();
begin
  if v_yo is null then raise exception 'sesion' using errcode = '28000'; end if;
  if p_accion = 'poner' then insert into public.cm_bloqueos (quien, a_quien) values (v_yo, p_persona) on conflict do nothing;
  elsif p_accion = 'quitar' then delete from public.cm_bloqueos where quien = v_yo and a_quien = p_persona;
  elsif p_accion <> 'ver' then raise exception 'accion';
  end if;
  return coalesce((select jsonb_agg(a_quien) from public.cm_bloqueos where quien = v_yo), '[]');
end $$;
revoke all on function public.app_denunciar(text, text, text, text), public.app_bloqueos(text, bigint) from public;
grant execute on function public.app_denunciar(text, text, text, text), public.app_bloqueos(text, bigint) to anon, authenticated; -- exigen sesión; anon hace falta por los carnets de WordPress

-- Con un bloqueo de por medio no entra ningún mensaje, venga de la app o de la web
create function public.cm_mensaje_bloqueado() returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if exists (select 1 from public.cm_bloqueos b where (b.quien = new.to_user_id and b.a_quien = new.from_user_id) or (b.quien = new.from_user_id and b.a_quien = new.to_user_id)) then
    raise exception 'No se pueden enviar mensajes a esta persona.';
  end if;
  return new;
end $$;
revoke all on function public.cm_mensaje_bloqueado() from public, anon, authenticated;
create trigger cm_mensaje_bloqueado before insert on public.cm_messages for each row execute function public.cm_mensaje_bloqueado();
