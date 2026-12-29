// Copia el planificador (la web) dentro de la app, en la carpeta www.
// El código de la web no se cambia: aquí solo se añade lo que necesita un móvil.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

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

await build({ entryPoints: [join(APP, 'nativo/app.js')], bundle: true, minify: true, target: ['es2020', 'safari15'], outfile: join(WWW, 'app.js') });
await cp(join(APP, 'nativo/app.css'), join(WWW, 'app.css'));
// Portada: la animación, el escudo y la letra van dentro de la app
await mkdir(join(WWW, 'home'));
for (const [de, a] of [['web/media/ejercicio-1-pizarra.mp4', 'ejercicio.mp4'], ['web/media/ejercicio-1-pizarra.jpg', 'ejercicio.jpg'], ['web/media/logo.png', 'logo.png']]) await cp(join(WEB, de), join(WWW, 'home', a));
await cp(join(NM, '@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2'), join(WWW, 'home/archivo.woff2'));
await cp(join(APP, 'recursos/icon.png'), join(WWW, 'icon.png'));

// Cambios en los módulos. Si la web cambia uno de estos textos, se para aquí para revisarlo.
const HUB = 'https://club.toplidercoach.com/';
const CAMBIOS = {
  // Enlaces que se mandan a jugadores y animaciones que se piden a la web
  'js/wellness-enlaces.js': [["new URL('wellness/', window.location.href)", `new URL('wellness/', '${HUB}')`], ["new URL('rpe.html', window.location.href)", `new URL('rpe.html', '${HUB}')`]],
  'js/sesion-cierre.js': [["new URL('sesion.html', window.location.href)", `new URL('sesion.html', '${HUB}')`]],
  'js/ej-animados.js': [["location.href.split(/[?#]/)[0]", `'${HUB}'`]],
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
  // Los nombres y mensajes del chat se pintan como texto, nunca como código
  'js/club-mode/cm-chat.js': [['function cmChatFormatTime(', "function cmChatTexto(t) { return String(t == null ? '' : t).replace(/[&<>\"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }\nfunction cmChatFormatTime("],
    ["                m.message +\n", "                cmChatTexto(m.message) +\n"], ["+ m.related_label +", "+ cmChatTexto(m.related_label) +"], ["' + preview + '", "' + cmChatTexto(preview) + '"],
    ["\">' + c.name + '<", "\">' + cmChatTexto(c.name) + '<"], ["c.name.replace(/'/g, \"\\\\'\")", "cmChatTexto(c.name.replace(/[\\\\']/g, '\\\\$&'))"], ["+ initials.toUpperCase() +", "+ cmChatTexto(initials.toUpperCase()) +"],
    ['+ targetUser.display_name +', '+ cmChatTexto(targetUser.display_name) +'], ['+ targetUser.role_name +', '+ cmChatTexto(targetUser.role_name) +']],
  // Un espacio entre el dibujo y el nombre de cada sección
  'js/responsive-nav.js': [[".replace(/\\s+/g, ' ').trim()", ".replace(/\\s+/g, ' ').trim().replace(/^([^\\p{L}\\p{N}\\s]+)(?=\\p{L})/u, '$1 ')"]],
  'administracion/admin.js': [["'../registro/'", "'https://club.toplidercoach.com/registro/'"], ["'../registro/?prueba'", "'https://club.toplidercoach.com/registro/?prueba'"]],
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

cambia('content="width=device-width, initial-scale=1.0"', 'content="width=device-width, initial-scale=1, viewport-fit=cover"');
// Detrás de jsPDF (lo adapta) y delante de los módulos del planificador
cambia('<script src="js/sesion-jwt.js"></script>', '<script src="app.js"></script>\n    <script src="js/sesion-jwt.js"></script>');
cambia('</head>', '<link rel="stylesheet" href="app.css">\n</head>');
await writeFile(join(WWW, 'index.html'), html);
console.log('Web preparada en app-movil/www');
