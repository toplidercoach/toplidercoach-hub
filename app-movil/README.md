# App de TopLiderCoach (Android y iPhone)

La app usa el mismo código que el planificador web. No hay que programar las cosas dos veces:
lo que se cambia en la web entra en la app al preparar una versión nueva.

- `scripts/preparar-web.mjs`: copia la web dentro de la app y adapta lo que un móvil necesita. Si la web cambia un texto que la app adapta, se para y dice cuál.
- `nativo/`: lo propio de la app (barra inferior, guardar y compartir PDF, imprimir, botón atrás, aviso sin conexión).
- `android/` e `ios/`: los proyectos que se compilan para cada tienda.
- `recursos/`: icono y pantalla de carga (provisionales, falta el logo en grande).

La copia de prueba de Android se genera sola en GitHub (Actions → «App móvil (prueba)») y se instala al lado de la app publicada.
Las claves de firma no se guardan nunca en este repositorio, porque es público.
