-- Suscripciones de App Store y Google Play en el registro propio.
-- Activado en la base de datos real el 29-12-2026 con el sí del dueño (migración app_compras_tiendas). Va con la función app-compras.
alter table public.registro_altas drop constraint registro_altas_via_check, add constraint registro_altas_via_check check (via in ('tarjeta', 'paypal', 'apple', 'google'));
alter table public.registro_altas drop constraint registro_altas_plan_check, add constraint registro_altas_plan_check check (plan in ('semanal', 'mensual', 'trimestral', 'anual'));

-- Los avisos por correo dicen de qué tienda viene
do $$ declare v text := pg_get_functiondef('public.avisos_registro()'::regprocedure); de text := $x$case new.via when 'paypal' then 'PayPal' else 'tarjeta' end$x$; begin
  if position(de in v) = 0 then raise exception 'avisos_registro ha cambiado: revisar'; end if;
  execute replace(v, de, $x$case new.via when 'paypal' then 'PayPal' when 'apple' then 'App Store' when 'google' then 'Google Play' else 'tarjeta' end$x$);
end $$;

-- Cada hora se vuelve a preguntar a las tiendas por las que vencen
select cron.schedule('app-compras-repasar', '25 * * * *', $c$ select net.http_post(url := 'https://cqteodxyvavyroxeshoz.supabase.co/functions/v1/app-compras', headers := '{"Content-Type":"application/json"}'::jsonb, body := '{"accion":"repasar"}'::jsonb, timeout_milliseconds := 60000)
  where exists (select 1 from public.registro_altas where via in ('apple', 'google') and estado in ('activo', 'pago_fallido')) $c$);
