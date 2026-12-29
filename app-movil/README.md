# App de TopLiderCoach (Android y iPhone)

La app usa el mismo código que el planificador web. No hay que programar las cosas dos veces:
lo que se cambia en la web entra en la app al preparar una versión nueva.

- `scripts/preparar-web.mjs`: copia la web dentro de la app y adapta lo que un móvil necesita. Si la web cambia un texto que la app adapta, se para y dice cuál.
- `nativo/`: lo propio de la app (barra inferior, guardar y compartir PDF, imprimir, botón atrás, aviso sin conexión).
- `nativo/estilo.css`, `nativo/portada.css`, `nativo/listas.js`, `nativo/pulir.js`: el estilo de la app (colores de la web, letra Archivo de 13 px, bordes finos), la portada, los desplegables propios y los nombres cortos de botones y pestañas.
- `nativo/pantallas.js`, `nativo/tablas.js`, `nativo/pantallas.css`: las pantallas que en el móvil cambian de forma (calendario con la semana debajo, periodización de arriba abajo, biblioteca en dos columnas, sesión de GPS). `tablas.js` convierte las tablas anchas en listas de jugadores. `scripts/claro.mjs` pasa a claro los módulos de periodización y preparación física al preparar la app.
- `android/` e `ios/`: los proyectos que se compilan para cada tienda.
- `recursos/`: icono y pantalla de carga (provisionales, falta el logo en grande).

La copia de prueba de Android se genera sola en GitHub (Actions → «App móvil (prueba)») y se instala al lado de la app publicada.
Las claves de firma no se guardan nunca en este repositorio, porque es público.

## Suscripción dentro de la app
- `nativo/pago.js`: comprar, «Restaurar compra», crear usuario y unir la compra a uno que ya existe. Los precios se leen de la tienda.
- `servidor/app-compras/` y `servidor/app_compras.sql`: comprueban cada compra con Apple y Google y la apuntan en `registro_altas`, así el mismo usuario entra en la web. Activado el 29-12-2026 con el sí del dueño; sin los secretos contesta «falta_clave». Secretos de Supabase: `APPLE_COMPRAS_CLAVE`, `APPLE_COMPRAS_ID`, `APPLE_EMISOR`, `GOOGLE_COMPRAS`.
- iPhone firmado: añadir una línea a `tienda-iphone.txt` (`.github/workflows/app-tienda-iphone.yml`). Solo va a TestFlight si esa línea termina en `subir`. Secretos de GitHub: `APPLE_CLAVE`, `APPLE_CLAVE_ID`, `APPLE_EMISOR`.

## Notificaciones y «Uso de la app»

- En el móvil: `nativo/avisos.js`. Pregunta a partir de la segunda entrada; se cambia en Menú, «Notificaciones». Quien ya dio permiso en la app anterior se apunta solo al abrir esta.
- En la web: `administracion/` (vistas «Uso de la app» y «Notificaciones»).
- Servidor: `servidor/app_avisos.sql` y la función `servidor/app-avisos/`. **Sin activar** en la base de datos real.
- Para que salgan hacen falta: secretos de Supabase `APPLE_AVISOS_CLAVE`, `APPLE_AVISOS_ID` (iPhone) y `GOOGLE_AVISOS` (Android), y el archivo `android/app/google-services.json` de Firebase. Si se descarga otra vez, dejar solo la clave que acepta `firebaseinstallations.googleapis.com` (Firebase pone dos, la app usa la primera y a esa Google le contesta 403). Sin ese archivo, la app de Android no intenta apuntarse, porque se cerraría.
- La app manda el uso con origen `app-android` o `app-iphone`; antes salía como `localhost`.
