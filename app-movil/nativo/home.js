// Portada de la app: lo primero que ve quien no ha entrado. Explica qué es, enseña los planes y lleva a suscribirse o a entrar.
// Con la sesión iniciada no aparece; se puede volver a abrir desde el Menú.
import { Capacitor } from '@capacitor/core';
import { comprar, montarPago, olvido as recuperar, precios, restaurar, sinTerminar, terminar, TIENDA } from './pago.js';

const $ = (s, r = document) => r.querySelector(s);

// Precios que ya hay en App Store en España (29-12-2026); el dueño ha decidido mantenerlos. Solo se ven en el ordenador: en el móvil, el precio y la moneda los da la tienda de cada persona.
const PLANES = [
  { id: 'anual', nombre: 'Anual', meses: 12, precio: 89.99, cada: 'al año' },
  { id: 'trimestral', nombre: 'Trimestral', meses: 3, precio: 24.99, cada: 'cada 3 meses' },
  { id: 'mensual', nombre: 'Mensual', meses: 1, precio: 14.99, cada: 'al mes' }
];
const dinero = (n, moneda) => new Intl.NumberFormat(idioma === 'en' ? 'en-GB' : 'es-ES', { style: 'currency', currency: moneda }).format(n);

// Lo mismo que enseña la home de la web (web/home.js): parte, color, nombre, frase, carpeta de los vídeos y pantallas con su número de vídeo
const AREAS = [
  ['#F4E84A', 'Mis entrena\u00admientos', 'Planifica la temporada y cada sesión, y compara lo que has hecho.', 'entrenos', ['Crear sesión', 'Mis sesiones', 'Calendario', 'Periodización', 'Modelo de juego', 'Comparador']],
  ['#FF7A1A', 'Mis jugadores', 'La plantilla de cada temporada, quién viene a entrenar y cómo llega cada jugador.', 'jugadores', ['Plantilla', 'Temporadas', 'Asistencia', 'Enlaces de wellness']],
  ['#5B9BFF', 'La carga y el físico', 'El esfuerzo de cada sesión y los datos del GPS, jugador por jugador.', 'carga', ['Cargas RPE', 'Sesiones GPS', 'Perfil de partido', 'Antropometría']],
  ['#FF6B6B', 'Mis partidos', 'El calendario, las estadísticas y lo que sacas de cada partido.', 'partidos', ['Partidos', 'Estadísticas', 'Análisis postpartido', 'Plan de partido']],
  ['#B08CFF', 'Mis rivales', 'El informe de cada rival, con su dossier en PDF.', 'rivales', ['Scouting', 'Jugadores', 'Partidos observados', 'Fases del juego', 'Balón parado']],
  ['#3DD6B5', 'Mi pizarra y mis ejercicios', 'Dibuja y anima tus tareas, guárdalas en tu banco y explícalas en la pizarra de vestuario.', 'pizarra', ['Pizarra', 'Ficha', 'Banco de ejercicios', 'Comunidad', 'Pizarra de vestuario']],
  ['#FF8FC7', 'Mis docu\u00admentos', 'Convocatorias, autorizaciones, viajes e informes, archivados por categorías y a mano.', 'documentos', ['Documentos']],
  ['#FFFFFF', 'Mi cuerpo técnico de IA', 'Tres asistentes para planificar, analizar y resolver dudas tácticas.', 'ia', ['Johan', 'Valeri', 'Arrigo']]
];
const EJERCICIOS = [['Posesión 5x5+1 y ataque 6x5', 'Arteta'], ['Rueda de pases en «T»', 'Maresca'], ['Rondo 3 zonas', 'Chivu'], ['Secuencia de progresión', 'Simeone']];
const ENCARGOS = [['Preparar la sesión completa', 5], ['Diseñar una tarea', 3], ['Hacer el informe del rival', 10], ['Hacer el informe de tu partido', 10]];
const TODO = ['Más de 2.500 ejercicios animados', 'Planificador Pro completo', 'MatchStats y análisis', 'Pizarra táctica', '3 asistentes de IA', 'PDF profesionales', 'Soporte por WhatsApp', '30 créditos de regalo para el asistente, una sola vez'];
const REDES = [['270K', 'TikTok'], ['117K', 'Facebook'], ['58K', 'Instagram'], ['28K', 'X']];

/* ---------- Idioma ---------- */
// Las frases de la web salen de su propio diccionario (web/textos-en.js); estas son las que solo están en la app
const EN = {
  'Entrar': 'Log in', 'Suscribirme': 'Subscribe', 'Ya tengo cuenta': 'I have an account', 'Terminar mi alta': 'Finish signing up', 'Cerrar': 'Close', 'Idioma': 'Language',
  'Ya lo usan 3.500 entrenadores en 65 países.': 'Already used by 3,500 coaches in 65 countries.',
  'Pulsa cualquier parte para verla por dentro.': 'Tap any part to see inside.',
  'Pulsa uno para verlo en movimiento.': 'Tap one to see it move.',
  'Te prepara la sesión, la tarea o el informe con los datos de tu equipo. Tú lo revisas y decides.': 'It prepares the session, the drill or the report with your team’s data. You review it and decide.',
  'Es un extra voluntario. Empiezas con 30 créditos de regalo, una sola vez.': 'It’s an optional extra. You start with 30 free credits, one time only.',
  'créditos': 'credits', 'Elige tu plan': 'Choose your plan', 'Una cuenta y todo incluido:': 'One account, everything included:',
  'Anual': 'Yearly', 'Trimestral': 'Quarterly', 'Mensual': 'Monthly', 'al año': 'a year', 'cada 3 meses': 'every 3 months', 'al mes': 'a month',
  'Se paga cada mes': 'Billed every month', 'Se paga al año': 'Billed once a year', 'Se paga cada 3 meses': 'Billed every 3 months',
  'Leyendo los precios…': 'Loading prices…', 'Volver a leer los precios': 'Reload prices', 'precio en': 'price on',
  'Los precios los pone {T} y ahora no contesta. Aparecerán aquí en cuanto conteste.': 'Prices come from {T}, which isn’t responding right now. They will show here as soon as it does.',
  'Se renueva sola hasta que la canceles. Puedes cancelarla cuando quieras desde tu cuenta de {T}.': 'It renews automatically until you cancel. You can cancel any time from your {T} account.',
  'Ya pago en la app: restaurar compra': 'I already pay in the app: restore purchase',
  '¿Ya eres cliente?': 'Already a customer?', 'Entra con el mismo usuario y la misma contraseña que usas en la web.': 'Log in with the same username and password you use on the web.',
  'Términos': 'Terms', 'Privacidad': 'Privacy', 'Planes': 'Plans', 'Lo que incluye': 'What’s included',
  'Soporte por WhatsApp': 'WhatsApp support', 'nos siguen': 'follow us'
};
let idioma = 'es';
try { idioma = localStorage.getItem('app_idioma') || (/^en/i.test(navigator.language) ? 'en' : 'es'); } catch (e) { /* sin sitio */ }
const t = s => (idioma === 'en' ? EN[s] || (window.TEXTOS_EN || {})[s] || s : s).replace('{T}', TIENDA);
const cargarIngles = () => (idioma !== 'en' || window.TEXTOS_EN ? Promise.resolve() : new Promise(ok => { const s = document.createElement('script'); s.src = 'home/textos-en.js'; s.onload = s.onerror = ok; document.head.appendChild(s); }));

let elegido = 'anual', caja, desdeMenu = false;

const enMovil = Capacitor.isNativePlatform();
let venta = enMovil ? null : Object.fromEntries(PLANES.map(p => [p.id, { precio: p.precio, texto: dinero(p.precio, 'EUR'), moneda: 'EUR' }]));
function planHTML(p) {
  const v = venta && venta[p.id], m = venta && venta.mensual, alMes = v && v.precio / p.meses;
  const ahorro = v && m && m.moneda === v.moneda ? Math.round((1 - alMes / m.precio) * 100) : 0;
  return `<label class="ho-plan"><input type="radio" name="ho-plan" value="${p.id}"${p.id === elegido ? ' checked' : ''}>
    <span><b>${t(p.nombre)}</b><small>${v && p.meses > 1 ? dinero(alMes, v.moneda) + ' ' + t('al mes') : t('Se paga ' + (p.meses === 1 ? 'cada mes' : p.cada))}</small></span>
    <span class="ho-precio">${v ? `<b>${v.texto}</b><small>${t(p.cada)}${ahorro > 0 ? ` <em>−${ahorro} %</em>` : ''}</small>` : `<small>${t('precio en')}<br>${TIENDA}</small>`}</span></label>`;
}
// Los precios se leen de la tienda. Sin ellos no se puede comprar: los planes se ven igual y se deja reintentar
async function pintarPlanes() {
  const pagar = $('.ho-pagar', caja), estado = $('.ho-estado', caja);
  const pinta = () => {
    const l = PLANES.filter(p => !venta || venta[p.id]);
    if (!l.some(p => p.id === elegido)) elegido = l[0].id;
    $('.ho-planes > div', caja).innerHTML = l.map(planHTML).join(''); marcar();
  };
  estado.textContent = ''; pagar.disabled = !venta; pagar.textContent = t('Suscribirme'); pinta();
  if (venta) return;
  pagar.textContent = t('Leyendo los precios…');
  try { venta = await precios(); } catch (e) { console.warn('[App] Precios', e); }
  if (!pagar.isConnected) return; // mientras tanto han cambiado el idioma
  if (venta) { pinta(); pagar.textContent = t('Suscribirme'); }
  else { estado.textContent = t('Los precios los pone {T} y ahora no contesta. Aparecerán aquí en cuanto conteste.'); pagar.textContent = t('Volver a leer los precios'); }
  pagar.classList.toggle('ho-otra', !venta); pagar.disabled = false;
}
const marcar = () => caja.querySelectorAll('.ho-plan').forEach(l => l.classList.toggle('on', l.firstElementChild.checked));

const MEDIOS = 'https://club.toplidercoach.com/web/media/';
const quieto = matchMedia('(prefers-reduced-motion: reduce)');
const video = (n, texto) => `<video class="ho-video" src="${n === 'ejercicio-1-pizarra' ? 'home/ejercicio.mp4' : MEDIOS + n + '.mp4'}" poster="home/m/${n}.jpg" muted loop playsinline preload="none" aria-label="${texto}"></video>`;
let area = 0, pantalla = 0, mira = null;

function detalle() {
  const [color, nombre, frase, carpeta, ps] = AREAS[area];
  const d = $('.ho-detalle', caja); d.style.setProperty('--c', color);
  d.innerHTML = `<h3>${t(nombre)}</h3><p>${t(frase)}</p>
    <div class="ho-chips">${ps.map((p, i) => `<button type="button" data-pantalla="${i}" aria-pressed="${i === pantalla}">${t(p)}</button>`).join('')}</div>${video(carpeta + '-' + pantalla, t(ps[pantalla]))}`;
  caja.querySelectorAll('[data-area]').forEach((b, i) => b.setAttribute('aria-pressed', String(i === area)));
  if (mira) mira.observe($('video', d));
}
// Los vídeos solo se piden y se mueven cuando se ven
function vigilarVideos() {
  if (mira) mira.disconnect();
  mira = new IntersectionObserver(es => es.forEach(e => {
    if (e.target.id === 'ho-planes') { caja.classList.toggle('ho-en-planes', e.isIntersecting); return; }
    if (e.isIntersecting && !quieto.matches && document.body.classList.contains('app-home')) e.target.play().catch(() => {}); else e.target.pause();
  }), { root: caja, threshold: .25 });
  caja.querySelectorAll('video, #ho-planes').forEach(v => mira.observe(v));
}
function pintar() {
  caja.lang = idioma;
  caja.innerHTML = `
  <header class="ho-marca"><div>
    <img src="home/balon.svg" alt="" width="34" height="34"><span>TopLiderCoach</span>
    <div class="ho-idioma" role="group" aria-label="${t('Idioma')}"><button type="button" data-idioma="es" aria-pressed="${idioma === 'es'}" aria-label="Español">ES</button><button type="button" data-idioma="en" aria-pressed="${idioma === 'en'}" aria-label="English">EN</button></div>
    <button type="button" class="ho-entrar ho-entrar-arriba">${t('Entrar')}</button>
    <button type="button" class="ho-cerrar" aria-label="${t('Cerrar')}">✕</button></div></header>
  <div class="ho-dentro">
    <section class="ho-inicio">
      <h1>${t('Todo tu equipo, bajo control.')}</h1>
      <p>${t('Entrenamientos, jugadores, partidos y rivales en un solo sitio. Y la sesión de mañana, lista en 10 minutos con más de 2.500 ejercicios animados.')}</p>
      ${video('ejercicio-1-pizarra', t('Pizarra'))}
      <p class="ho-prueba">${t('Ya lo usan 3.500 entrenadores en 65 países.')}</p>
    </section>
    <i class="ho-area" aria-hidden="true"></i>
    <section class="ho-control">
      <h2>${t('¿Qué quieres tener controlado de tu equipo?')}</h2>
      <p>${t('Pulsa cualquier parte para verla por dentro.')}</p>
      <div class="ho-partes">${AREAS.map(([c, n], i) => `<button type="button" data-area="${i}" aria-pressed="${i === area}" style="--c:${c}"><i aria-hidden="true">${i + 1}</i><span>${t(n)}</span></button>`).join('')}</div>
      <div class="ho-detalle" aria-live="polite"></div>
    </section>
    <section class="ho-ejercicios">
      <h2>${t('Más de 2.500 ejercicios animados, y cada día entran nuevos.')}</h2>
      <p>${t('Pulsa uno para verlo en movimiento.')}</p>
      <div class="ho-lista">${EJERCICIOS.map(([n, e], i) => `<button type="button" data-ejercicio="${i + 1}" aria-pressed="${i === 1}"><b>${t(n)}</b><span>${e}</span></button>`).join('')}</div>
      ${video('ejercicio-2-pizarra', t('Pizarra'))}
    </section>
    <section class="ho-vestuario">
      <h2>${t('La pizarra de vestuario.')}</h2>
      <p>${t('La pizarra blanca de siempre, ahora en tu pantalla: imanes que mueves con el dedo, rotulador para pintar y jugadas que se mueven solas. Hecha para la charla de antes del partido.')}</p>
      ${video('pizarra-4', t('La pizarra de vestuario'))}
    </section>
    <section class="ho-asistente">
      <h2>${t('Pídeselo a tu asistente experto.')}</h2>
      <p>${t('Te prepara la sesión, la tarea o el informe con los datos de tu equipo. Tú lo revisas y decides.')}</p>
      <div class="ho-lista">${ENCARGOS.map(([n, c], i) => `<button type="button" data-encargo="${i + 1}" aria-pressed="${i === 0}"><b>${t(n)}</b><span>${c} ${t('créditos')}</span></button>`).join('')}</div>
      ${video('asistente-1', t('Preparar la sesión completa'))}
      <p class="ho-letra">${t('Es un extra voluntario. Empiezas con 30 créditos de regalo, una sola vez.')}</p>
    </section>
    <section class="ho-confianza">
      <div><b>3.500</b><span>${t('entrenadores suscritos en 65 países')}</span></div>
      <ul aria-label="${t('nos siguen')}">${REDES.map(([n, r]) => `<li><b>${n}</b>${r}</li>`).join('')}</ul>
    </section>
    <section class="ho-planes" id="ho-planes">
      <h2>${t('Elige tu plan')}</h2>
      <p>${t('Una cuenta y todo incluido:')}</p>
      <ul>${TODO.map(x => `<li>${t(x)}</li>`).join('')}</ul>
      <div role="radiogroup" aria-label="${t('Planes')}"></div>
      <p class="ho-estado" role="status"></p>
      <button type="button" class="ho-si ho-pagar">${t('Suscribirme')}</button>
      <p class="ho-letra">${t('Se renueva sola hasta que la canceles. Puedes cancelarla cuando quieras desde tu cuenta de {T}.')}</p>
      <button type="button" class="ho-restaurar">${t('Ya pago en la app: restaurar compra')}</button>
    </section>
    <footer class="ho-pie">
      <p class="ho-web"><b>${t('¿Ya eres cliente?')}</b> ${t('Entra con el mismo usuario y la misma contraseña que usas en la web.')}</p>
      <p class="ho-legal"><button type="button" data-web="terminos">${t('Términos')}</button><button type="button" data-web="privacidad">${t('Privacidad')}</button></p>
    </footer>
  </div>
  <div class="ho-botones"><button type="button" class="ho-entrar">${t('Ya tengo cuenta')}</button><button type="button" class="ho-si ho-terminar" hidden>${t('Terminar mi alta')}</button><button type="button" class="ho-si ho-ir" data-ir="planes">${t('Suscribirme')}</button></div>`;
  detalle();
  vigilarVideos();
}
const cambiarVideo = (seccion, n) => { const v = $(seccion + ' video', caja); v.src = n === 'ejercicio-1-pizarra' ? 'home/ejercicio.mp4' : MEDIOS + n + '.mp4'; v.poster = `home/m/${n}.jpg`; if (!quieto.matches) v.play().catch(() => {}); };
const pulsado = b => b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));

export function montarHome({ aviso, abrirFuera }) {
  caja = document.createElement('main');
  caja.id = 'app-home';
  pintar();
  document.body.appendChild(caja);

  const alEntrar = (correo, clave) => {
    cerrarHome();
    if (!correo) return;
    $('#username').value = correo; $('#password').value = clave;
    window.login();
  };
  // Pagó y no llegó a crear su usuario: es lo primero que tiene que ver
  const alCambiar = () => { const f = sinTerminar(); $('.ho-terminar', caja).hidden = !f; $('.ho-ir', caja).hidden = f; };
  montarPago({ aviso, abrirFuera, alEntrar, alCambiar });
  const poner = () => { pintar(); alCambiar(); pintarPlanes(); };
  if (idioma === 'en') cargarIngles().then(poner); else { alCambiar(); pintarPlanes(); }
  caja.addEventListener('change', e => { if (e.target.name === 'ho-plan') { elegido = e.target.value; marcar(); } });
  caja.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.idioma) { if (b.dataset.idioma === idioma) return; idioma = b.dataset.idioma; try { localStorage.setItem('app_idioma', idioma); } catch (x) { /* sin sitio */ } const y = caja.scrollTop; cargarIngles().then(() => { poner(); caja.scrollTop = y; }); }
    else if (b.dataset.area) { area = +b.dataset.area; pantalla = 0; detalle(); }
    else if (b.dataset.pantalla) { pantalla = +b.dataset.pantalla; const r = $('.ho-chips', caja).getBoundingClientRect().top; detalle(); caja.scrollTop += $('.ho-chips', caja).getBoundingClientRect().top - r; }
    else if (b.dataset.ejercicio) { pulsado(b); cambiarVideo('.ho-ejercicios', `ejercicio-${b.dataset.ejercicio}-pizarra`); }
    else if (b.dataset.encargo) { pulsado(b); cambiarVideo('.ho-asistente', 'asistente-' + b.dataset.encargo); }
    else if (b.dataset.ir) $('#ho-planes').scrollIntoView({ behavior: quieto.matches ? 'auto' : 'smooth' });
    else if (b.dataset.web) abrirFuera(`https://club.toplidercoach.com/web/${b.dataset.web}.html`);
    else if (b.classList.contains('ho-entrar')) cerrarHome();
    else if (b.classList.contains('ho-cerrar')) cerrarHome();
    else if (b.classList.contains('ho-terminar')) terminar();
    else if (b.classList.contains('ho-pagar')) { if (venta) comprar(elegido); else pintarPlanes(); }
    else if (b.classList.contains('ho-restaurar')) restaurar();
  });

  // Desde la pantalla de acceso se puede volver, y recuperar la contraseña
  const login = $('#login-container .login-box');
  const volver = document.createElement('button');
  volver.type = 'button'; volver.className = 'ho-volver'; volver.textContent = '‹ Volver al inicio';
  volver.onclick = () => abrirHome(false);
  login.prepend(volver);
  const olvido = document.createElement('button');
  olvido.type = 'button'; olvido.className = 'ho-olvido'; olvido.textContent = '¿Has olvidado la contraseña?';
  olvido.onclick = recuperar;
  login.append(olvido);

  // Con sesión guardada se va directo al planificador
  if (!localStorage.getItem('hub_user')) abrirHome(false);
  menuHome();
}

export function abrirHome(menu) {
  desdeMenu = menu;
  caja.classList.toggle('ho-socio', menu);
  document.body.classList.add('app-home');
  caja.scrollTop = 0;
  vigilarVideos();
}
export function cerrarHome() {
  document.body.classList.remove('app-home');
  caja.querySelectorAll('video').forEach(v => v.pause());
}
// Botón atrás de Android: devuelve true si ya ha hecho algo
export function atrasHome() {
  const dentro = document.body.classList.contains('app-dentro'), abierta = document.body.classList.contains('app-home');
  if (abierta && desdeMenu) { cerrarHome(); return true; }
  if (!abierta && !dentro) { abrirHome(false); return true; }
  return false;
}

// Última opción del Menú. El cajón se vuelve a pintar cada vez que se abre
function menuHome() {
  let visto = null;
  const mira = new MutationObserver(poner);
  function poner() {
    if (!visto.querySelector('.it') || visto.querySelector('.ho-menu')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'it ho-menu'; b.textContent = 'Qué incluye TopLiderCoach';
    b.onclick = () => { visto.querySelector('.hd button').click(); abrirHome(true); };
    visto.append(b);
  }
  const buscar = () => { const c = $('#tlc-drawer'); if (c && c !== visto) { visto = c; mira.observe(c, { childList: true }); poner(); } };
  new MutationObserver(buscar).observe(document.body, { childList: true });
  buscar();
}
