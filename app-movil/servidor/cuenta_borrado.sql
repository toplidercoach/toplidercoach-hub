-- Peticiones para eliminar la cuenta, hechas desde la app (Menú > Eliminar mi cuenta).
-- Activada en la base de datos real el 29-12-2026 (migración app_cuentas_borrado), con el sí del dueño.
-- Solo apunta la petición y avisa por correo al dueño. No borra nada.
create table public.cuentas_borrado (
  id bigint generated always as identity primary key,
  cuenta text not null,              -- 'wp_…' o 'sb_…', como en ia_quien()
  pedida timestamptz not null default now(),
  borrar_el date not null,
  anulada timestamptz,
  hecha timestamptz                  -- se rellena cuando los datos ya están borrados
);
create unique index cuentas_borrado_una on public.cuentas_borrado (cuenta) where anulada is null and hecha is null;
alter table public.cuentas_borrado enable row level security; -- sin políticas: solo se llega por la función
revoke all on public.cuentas_borrado from anon, authenticated;

create function public.cuenta_borrado(p_accion text) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare v_cuenta text := public.ia_quien(); v public.cuentas_borrado; v_nombre text; v_correo text;
begin
  if v_cuenta is null then raise exception 'sesion' using errcode = '28000'; end if;
  if p_accion = 'pedir' then
    insert into public.cuentas_borrado (cuenta, borrar_el) values (v_cuenta, (now() at time zone 'Europe/Madrid')::date + 30)
      on conflict (cuenta) where anulada is null and hecha is null do nothing returning * into v;
    if found then
      begin -- el aviso al dueño nunca debe impedir la petición
        if v_cuenta like 'wp\_%' then
          select s.nombre, s.email into v_nombre, v_correo from public.suscriptores s where s.wp_user_id = substr(v_cuenta, 4)::bigint order by s.creado desc nulls last limit 1;
        else
          select u.raw_user_meta_data ->> 'name', u.email into v_nombre, v_correo from auth.users u where u.id = substr(v_cuenta, 4)::uuid;
        end if;
        insert into public.avisos_correos (tipo, origen, ref, nombre, correo, detalle)
          values ('baja', 'app', v_cuenta, v_nombre, v_correo, 'Ha pedido ELIMINAR SU CUENTA desde la app (' || v_cuenta || '). Hay que borrar sus datos antes del ' || to_char(v.borrar_el, 'DD/MM/YYYY') || '. Comprobar que su suscripción queda cancelada.');
      exception when others then raise warning 'cuenta_borrado: %', sqlerrm;
      end;
    end if;
  elsif p_accion = 'anular' then
    update public.cuentas_borrado set anulada = now() where cuenta = v_cuenta and anulada is null and hecha is null;
  elsif p_accion <> 'ver' then
    raise exception 'accion';
  end if;
  select * into v from public.cuentas_borrado where cuenta = v_cuenta and anulada is null and hecha is null;
  return case when v.id is null then jsonb_build_object('pedida', null) else jsonb_build_object('pedida', v.pedida, 'borrar_el', v.borrar_el) end;
end $$;
revoke all on function public.cuenta_borrado(text) from public;
grant execute on function public.cuenta_borrado(text) to anon, authenticated; -- la función exige sesión; anon hace falta por los carnets de WordPress
