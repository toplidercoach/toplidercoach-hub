// Copia el planificador (la web) dentro de la app, en la carpeta www.
// El código de la web no se cambia: aquí solo se añade lo que necesita un móvil.
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { aclarar } from './claro.mjs';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..');
const WEB = join(APP, '..');
const WWW = join(APP, 'www');
const NM = join(APP, 'node_modules');

await rm(WWW, { recursive: true, force: true });
await mkdir(join(WWW, 'lib'), { recursive: true });
for (const d of ['js', 'css', 'administracion']) await cp(join(WEB, d), join(WWW, d), { recursive: true, filter: f => !/\bold\.js$/.test(f) });

// Librerías que la web carga de internet: en la app van dentro
const LIBS = [
  ['https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', '@supabase/supabase-js/dist/umd/supabase.js', 'supabase.js'],
  ['https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', 'jspdf/dist/jspdf.umd.min.js', 'jspdf.js'],
  ['https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.5.31/jspdf.plugin.autotable.min.js', 'jspdf-autotable/dist/jspdf.plugin.autotable.min.js', 'jspdf-autotable.js'],
  ['https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js', 'chart.js/dist/chart.umd.js', 'chart.js'],
  ['https://unpkg.com/body-muscles/dist/umd/body-muscles.umd.min.js', 'body-muscles/dist/umd/body-muscles.umd.min.js', 'body-muscles.js']
];
let html = await readFile(join(WEB, 'index.html'), 'utf8');
const cambia = (de, a) => {
  if (!html.includes(de)) throw new Error('La web ha cambiado y ya no contiene: ' + de);
  html = html.replace(de, () => a);
};
for (const [url, origen, nombre] of LIBS) {
  await cp(join(NM, origen), join(WWW, 'lib', nombre));
  cambia(`src="${url}"`, `src="lib/${nombre}"`);
}

await build({ entryPoints: [join(APP, 'nativo/app.js')], bundle: true, minify: true, define: { __AVISOS_ANDROID__: String(existsSync(join(APP, 'android/app/google-services.json'))) }, target: ['es2020', 'safari15'], outfile: join(WWW, 'app.js') });
// app.css: arreglos de maquetación; portada.css: la primera pantalla; estilo.css: letra, colores y tamaños de toda la app; pantallas.css: las que cambian de forma
await writeFile(join(WWW, 'app.css'), (await Promise.all(['app', 'portada', 'estilo', 'pantallas'].map(n => readFile(join(APP, `nativo/${n}.css`), 'utf8')))).join('\n'));
// Portada: la animación, el balón y la letra van dentro de la app
await mkdir(join(WWW, 'home'));
for (const [de, a] of [['web/media/ejercicio-1-pizarra.mp4', 'ejercicio.mp4'], ['app-movil/nativo/home/balon.svg', 'balon.svg'], ['web/textos-en.js', 'textos-en.js']]) await cp(join(WEB, de), join(WWW, 'home', a));
// Las fotos de los vídeos van dentro; los vídeos se piden a la web cuando se ven
await cp(join(WEB, 'web/media'), join(WWW, 'home/m'), { recursive: true, filter: f => !/\.\w+$/.test(f) || /\/((entrenos|jugadores|carga|partidos|rivales|pizarra|documentos|ia|asistente)-\d|ejercicio-\d-pizarra)\.jpg$/.test(f) });
await cp(join(NM, '@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2'), join(WWW, 'home/archivo.woff2'));
await cp(join(APP, 'recursos/icon.png'), join(WWW, 'icon.png'));

// Cambios en los módulos. Si la web cambia uno de estos textos, se para aquí para revisarlo.
const HUB = 'https://club.toplidercoach.com/';
const CAMBIOS = {
  // Los cuatro anillos de resultados van en una fila: el del total lleva la misma letra que los demás
  'js/dashboard.js': [["const big=chart.canvas.parentElement.classList.contains('principal');", 'const big=false;']],
  // Enlaces que se mandan a jugadores y animaciones que se piden a la web
  'js/wellness-enlaces.js': [["new URL('wellness/', window.location.href)", `new URL('wellness/', '${HUB}')`], ["new URL('rpe.html', window.location.href)", `new URL('rpe.html', '${HUB}')`]],
  'js/sesion-cierre.js': [["new URL('sesion.html', window.location.href)", `new URL('sesion.html', '${HUB}')`]],
  // En el móvil no hay ratón; y en la gráfica, lo que está en su media va en un verde apagado
  'js/club-mode/cm-pf-hoy.js': [['Pasa el ratón por «Tareas vinculadas» o «Esfuerzo (RPE)» para ver qué falta. ', '']],
  'js/club-mode/cm-prepfisica-sesion.js': [["s.sd === 0) return '#3b82f6'", "s.sd === 0) return '#93b59f'"], ["'#f87171' : '#3b82f6')", "'#f87171' : '#93b59f')"]],
  'js/ej-animados.js': [["location.href.split(/[?#]/)[0]", `'${HUB}'`], ["'Salir de pantalla completa'", "'Salir'"]],
  'js/ej-revision.js': [["location.href.split(/[?#]/)[0]", `'${HUB}'`]],
  // Sin precios ni invitaciones a pagar fuera (norma 3.1.1 de Apple y pagos de Google Play)
  'js/core.js': [["location.href = 'demo/prueba-terminada.html", "const _fin = 'demo/prueba-terminada.html"], ["Entra en club.toplidercoach.com/registro/?' + (prueba ? 'prueba&' : '') + 'cuenta para volver a suscribirte.'", "'"]],
  'js/prueba-entrenador.js': [['Suscríbete desde 7,08 €/mes para seguir, con los +2500 ejercicios en vídeo abiertos.', 'Para seguir, tu cuenta necesita una suscripción activa.'], [' Lo que crees se conserva si te suscribes.', ''], ['Ya me he suscrito: volver a entrar', 'Volver a entrar']],
  'js/sesion-revalidar.js': [['en cuanto te suscribas vuelves a entrar con el mismo usuario y lo tienes todo igual', 'cuando tu cuenta vuelva a estar activa, entras con el mismo usuario y lo tienes todo igual']],
  'js/club-mode/cm-prueba.js': [[' Lo que cargues se conserva si contratas.', ''], ['Para contratar, habla con el administrador de tu club.', '']],
  // La pizarra también se usa con el móvil en vertical: el campo arriba y las herramientas debajo, como en la tableta
  'css/ejercicios.css': [['@media (min-width: 600px) and (max-width: 900px) and (orientation: portrait)', '@media (max-width: 900px) and (orientation: portrait)'],
    ['@media (max-width: 599px) and (orientation: portrait) {\n  #ej-tab-pizarra > * { display: none !important; }', '@media (max-width: 1px) {\n  #ej-tab-pizarra > * { display: none !important; }'],
    ['@media (min-width: 600px) {\n', '@media (min-width: 1px) {\n'],
    ['@media (max-width: 599px) { #ej-jugbar { display: none; } }', '']],
  // En un móvil las fichas pequeñas no se leen: se empieza con las medianas
  'js/ejercicios.js': [["selectedSize: 'small',", "selectedSize: Math.min(screen.width, screen.height) < 600 ? 'medium' : 'small',"]],
  // Un espacio entre el dibujo y el nombre de cada sección
  'js/responsive-nav.js': [[".replace(/\\s+/g, ' ').trim()", ".replace(/\\s+/g, ' ').trim().replace(/^([^\\p{L}\\p{N}\\s]+)(?=\\p{L})/u, '$1 ')"]],
  // Las funciones de administración solo aceptan la web: la app las llama por la red del teléfono
  'js/actividad.js': [["p_origen: location.hostname || ''", "p_origen: window.__appOrigen || location.hostname || ''"]],
  'administracion/admin.js': [["return fetch(BASE + '/functions/v1/' + cual", "return ((parent.__app && parent.__app.pedir) || fetch)(BASE + '/functions/v1/' + cual"], ["'../registro/'", "'https://club.toplidercoach.com/registro/'"], ["'../registro/?prueba'", "'https://club.toplidercoach.com/registro/?prueba'"]],
  'js/administracion-hub.js': [["marco.src = 'administracion/'", "marco.src = 'administracion/index.html'"]],
  'js/ej-animar-ia.js': [['S => S.comprar ?', "S => true ? '' : S.comprar ?"]]
};
for (const [archivo, pares] of Object.entries(CAMBIOS)) {
  let t = await readFile(join(WWW, archivo), 'utf8');
  for (const [de, a] of pares) {
    if (!t.includes(de)) throw new Error(`${archivo} ha cambiado y ya no contiene: ${de}`);
    t = t.replaceAll(de, () => a);
  }
  await writeFile(join(WWW, archivo), t);
}

// Periodización y preparación física, en claro como el resto de la app
for (const f of ['js/periodizacion.js', ...(await readdir(join(WWW, 'js'))).filter(n => /^pdz-/.test(n)).map(n => 'js/' + n), ...(await readdir(join(WWW, 'js/club-mode'))).filter(n => /^cm-(prepfisica|pf-)[\w-]*\.js$/.test(n) && !/informe/.test(n)).map(n => 'js/club-mode/' + n)])
  await writeFile(join(WWW, f), aclarar(await readFile(join(WWW, f), 'utf8')));

cambia('content="width=device-width, initial-scale=1.0"', 'content="width=device-width, initial-scale=1, viewport-fit=cover"');
// Detrás de jsPDF (lo adapta) y delante de los módulos del planificador
cambia('<script src="js/sesion-jwt.js"></script>', '<script src="app.js"></script>\n    <script src="js/sesion-jwt.js"></script>');
cambia('</head>', '<link rel="stylesheet" href="app.css">\n</head>');
await writeFile(join(WWW, 'index.html'), html);
console.log('Web preparada en app-movil/www');
