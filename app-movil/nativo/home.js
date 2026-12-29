// Portada de la app: lo primero que ve quien no ha entrado. Explica qué es, enseña los planes y lleva a suscribirse o a entrar.
// Con la sesión iniciada no aparece; se puede volver a abrir desde el Menú.
const $ = (s, r = document) => r.querySelector(s);

// Precios que ya hay en App Store en España (29-12-2026); el dueño ha decidido mantenerlos. Cuando se conecten las tiendas, el precio y la moneda los da la tienda de cada persona.
const PLANES = [
  { id: 'anual', nombre: 'Anual', meses: 12, precio: 89.99, cada: 'al año' },
  { id: 'trimestral', nombre: 'Trimestral', meses: 3, precio: 24.99, cada: 'cada 3 meses' },
  { id: 'mensual', nombre: 'Mensual', meses: 1, precio: 14.99, cada: 'al mes' }
];
const eur = n => n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';

const INCLUYE = [
  ['Entrenamientos', 'Crea la sesión, pásala al calendario y controla la asistencia.'],
  ['Ejercicios animados', 'Más de 2.500, con su organización y sus variantes.'],
  ['Pizarra', 'Dibuja tus tareas, anímalas y guárdalas.'],
  ['Jugadores', 'Plantilla, cargas, bienestar y preparación física.'],
  ['Partidos y rivales', 'Convocatoria, alineación, estadísticas e informes.'],
  ['Cuerpo técnico de IA', 'Tres asistentes que te ayudan a preparar la semana.']
];

let elegido = 'anual', caja, desdeMenu = false;

function planHTML(p) {
  const mes = PLANES.find(x => x.id === 'mensual').precio, alMes = p.precio / p.meses, ahorro = Math.round((1 - alMes / mes) * 100);
  return `<label class="ho-plan"><input type="radio" name="ho-plan" value="${p.id}"${p.id === elegido ? ' checked' : ''}>
    <span><b>${p.nombre}</b><small>${p.meses > 1 ? eur(alMes) + ' al mes' : 'Se paga cada mes'}</small></span>
    <span class="ho-precio"><b>${eur(p.precio)}</b><small>${p.cada}${ahorro > 0 ? ` <em>−${ahorro} %</em>` : ''}</small></span></label>`;
}

export function montarHome({ aviso, abrirFuera }) {
  caja = document.createElement('main');
  caja.id = 'app-home';
  caja.innerHTML = `
  <div class="ho-dentro">
    <header class="ho-marca"><img src="home/logo.png" alt="" width="40" height="40"><span>TopLiderCoach</span><button type="button" class="ho-cerrar" aria-label="Cerrar">✕</button></header>
    <section class="ho-inicio">
      <h1>Todo tu equipo, bajo control.</h1>
      <p>Entrenamientos, jugadores, partidos y rivales en un solo sitio.</p>
      <div class="ho-campo"><video src="home/ejercicio.mp4" poster="home/ejercicio.jpg" muted loop autoplay playsinline aria-label="Ejemplo de ejercicio animado en la pizarra"></video></div>
      <div class="ho-botones"><button type="button" class="ho-si" data-ir="planes">Suscribirme</button><button type="button" class="ho-entrar">Ya tengo cuenta</button></div>
    </section>
    <section class="ho-incluye">
      <h2>Qué incluye</h2>
      <ul>${INCLUYE.map(([t, d]) => `<li><b>${t}</b><span>${d}</span></li>`).join('')}</ul>
    </section>
    <section class="ho-planes" id="ho-planes">
      <h2>Elige tu plan</h2>
      <p>Los tres incluyen todo. Solo cambia cada cuánto pagas.</p>
      <div role="radiogroup" aria-label="Planes">${PLANES.map(planHTML).join('')}</div>
      <button type="button" class="ho-si ho-pagar">Suscribirme</button>
      <p class="ho-letra">Se renueva sola hasta que la canceles. Puedes cancelarla cuando quieras desde tu cuenta de ${/iPhone|iPad|Mac/.test(navigator.userAgent) ? 'App Store' : 'Google Play'}.</p>
      <button type="button" class="ho-restaurar">Ya pago en la app: restaurar compra</button>
    </section>
    <footer class="ho-pie">
      <p class="ho-web"><b>¿Ya eres cliente?</b> Entra con el mismo usuario y la misma contraseña que usas en la web.</p>
      <button type="button" class="ho-entrar">Ya tengo cuenta</button>
      <p class="ho-legal"><button type="button" data-web="terminos">Términos</button><button type="button" data-web="privacidad">Privacidad</button></p>
    </footer>
  </div>`;
  document.body.appendChild(caja);

  const marcar = () => caja.querySelectorAll('.ho-plan').forEach(l => l.classList.toggle('on', l.firstElementChild.checked));
  marcar();
  const pendiente = () => aviso('Aquí irá el pago. En esta copia de prueba todavía no está conectado y no se cobra nada.');
  caja.addEventListener('change', e => { if (e.target.name === 'ho-plan') { elegido = e.target.value; marcar(); } });
  caja.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.ir) $('#ho-planes').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    else if (b.dataset.web) abrirFuera(`https://club.toplidercoach.com/web/${b.dataset.web}.html`);
    else if (b.classList.contains('ho-entrar')) cerrarHome();
    else if (b.classList.contains('ho-cerrar')) cerrarHome();
    else if (b.classList.contains('ho-pagar') || b.classList.contains('ho-restaurar')) pendiente();
  });

  // Desde la pantalla de acceso se puede volver, y recuperar la contraseña
  const login = $('#login-container .login-box');
  const volver = document.createElement('button');
  volver.type = 'button'; volver.className = 'ho-volver'; volver.textContent = '‹ Volver al inicio';
  volver.onclick = () => abrirHome(false);
  login.prepend(volver);
  const olvido = document.createElement('button');
  olvido.type = 'button'; olvido.className = 'ho-olvido'; olvido.textContent = '¿Has olvidado la contraseña?';
  olvido.onclick = () => abrirFuera('https://toplidercoach.com/wp-login.php?action=lostpassword');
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
  const v = $('video', caja); if (v && !matchMedia('(prefers-reduced-motion: reduce)').matches) v.play().catch(() => {});
}
export function cerrarHome() {
  document.body.classList.remove('app-home');
  $('video', caja).pause();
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
