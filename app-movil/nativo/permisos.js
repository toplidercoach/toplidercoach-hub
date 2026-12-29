// Dos cosas que piden Google Play y App Store:
//  1. Permiso antes de mandar datos a una empresa de inteligencia artificial, que se puede retirar cuando se quiera.
//  2. Pedir desde la app que se elimine la cuenta.
// Las dos se abren también desde el Menú, en «Tu cuenta».
const $ = (s, r = document) => r.querySelector(s);
const quien = () => { try { return JSON.parse(localStorage.getItem('hub_user') || 'null'); } catch (e) { return null; } };
const fecha = d => new Date(d).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
const DIAS = 30; // plazo para borrar los datos desde que se pide
let util = { aviso() {}, abrirFuera() {} };

/* ---------- Ventana ---------- */
let abierta = null; // función que cierra la ventana abierta
export function ventana(titulo, html, alCerrar) {
  if (abierta) abierta();
  const viejo = $('#app-aviso'); if (viejo) viejo.classList.remove('on'); // que no tape los botones
  const foco = document.activeElement, v = document.createElement('div');
  v.id = 'app-dialogo';
  v.innerHTML = `<div role="dialog" aria-modal="true" aria-labelledby="app-dialogo-t" tabindex="-1"><h2 id="app-dialogo-t">${titulo}</h2>${html}</div>`;
  const cerrar = () => { if (abierta !== cerrar) return; abierta = null; v.remove(); if (foco && foco.isConnected) foco.focus({ preventScroll: true }); if (alCerrar) alCerrar(); };
  v.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.stopPropagation(); cerrar(); }
    if (e.key !== 'Tab') return;
    const f = [...v.querySelectorAll('button:not([disabled]),input')], i = f.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
  });
  document.body.appendChild(v);
  abierta = cerrar;
  v.firstChild.focus({ preventScroll: true });
  return v;
}
// Botón atrás de Android: devuelve true si había una ventana
export const hayVentana = () => !!abierta;
export const cerrarDialogo = () => { if (abierta) abierta(); };
export function atrasDialogo() { if (!abierta) return false; abierta(); return true; }

/* ---------- 1. Inteligencia artificial ---------- */
const clave = () => { const u = quien(); return 'app_permiso_ia_' + (u && u.id != null ? u.id : 'x'); };
const permitido = () => { try { return !!localStorage.getItem(clave()); } catch (e) { return false; } };
// Peticiones de esas mismas funciones que solo leen o guardan en TopLiderCoach. Cualquier otra se considera un envío
const NO_ENVIAN = {
  'taller-ia': ['saldo', 'pago', 'panel'],
  'rellenar-datos': ['estado', 'actas_guardar', 'actas_leer', 'guardar', 'abrir', 'saldo'],
  'informe-partido': ['partido_estado', 'partido_abrir', 'partido_guardar'],
  'eco-ocr-receipt': []
};
function envio(url, opciones) {
  if (/^https:\/\/api\.groq\.com\//.test(url)) return 'groq';
  const m = /\/functions\/v1\/([\w-]+)/.exec(url), libres = m && NO_ENVIAN[m[1]];
  if (!libres || (opciones && opciones.method === 'OPTIONS')) return '';
  let accion = ''; try { accion = JSON.parse(opciones.body).accion; } catch (e) { /* sin acción: se pregunta */ }
  return libres.includes(accion) ? '' : m[1];
}
const TEXTO_IA = `<p>Esta función manda datos a una empresa externa de inteligencia artificial, que prepara la respuesta.</p>
  <h3>Qué se envía</h3>
  <ul><li>Lo que escribas o subas para esa función: textos, pizarras, actas, capturas o tiques.</li>
  <li>Si la función lo necesita, el nombre, el dorsal y la posición de tus jugadores, sus estadísticas y sus datos de GPS.</li></ul>
  <h3>A quién</h3>
  <ul><li><b>Groq</b>: Johan, Valeri y Arrigo, y la lectura de calendarios.</li>
  <li><b>Anthropic</b>: ejercicios y sesiones, informes, lectura de actas y de tiques.</li></ul>
  <p>Se usa para darte la respuesta que has pedido. No escribas datos médicos.</p>`;

let preguntando = null;
function pedirPermiso() {
  if (preguntando) return preguntando; // varias peticiones a la vez, una sola pregunta
  preguntando = new Promise(ok => {
    let si = false;
    const v = ventana('¿Permites usar la inteligencia artificial?', TEXTO_IA + `
      <p>Si no lo permites, el resto del planificador funciona igual. Puedes cambiarlo en Menú, «Permiso de inteligencia artificial».</p>
      <button type="button" class="enlace" data-a="privacidad">Política de privacidad</button>
      <div class="pie"><button type="button" data-a="no">No permitir</button><button type="button" class="si" data-a="si">Permitir</button></div>`,
    () => { preguntando = null; ok(si); });
    v.onclick = e => {
      const a = e.target.dataset.a;
      if (a === 'privacidad') { util.abrirFuera('https://club.toplidercoach.com/web/privacidad.html'); return; }
      if (a === 'si') { si = true; localStorage.setItem(clave(), new Date().toISOString()); }
      if (a) abierta();
    };
  });
  return preguntando;
}
function respuestaSinPermiso(destino, opciones) {
  util.aviso('No se ha enviado nada. Para usar esta función hay que permitir la inteligencia artificial.');
  const json = (o, status) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
  if (destino === 'groq') {
    let chat = false; try { chat = JSON.parse(opciones.body).temperature > 0; } catch (e) { /* no es el chat */ }
    // En el chat de los asistentes se contesta con un mensaje normal, no con un error
    if (chat) return json({ choices: [{ message: { content: 'No he enviado nada, porque no has permitido usar la inteligencia artificial. Si cambias de idea, vuelve a escribirme y te lo preguntaré otra vez.' } }] }, 200);
    return json({ error: 'permiso' }, 403);
  }
  return json({ error: 'permiso' }, destino === 'eco-ocr-receipt' ? 403 : 200);
}
const pedirOriginal = window.fetch.bind(window);
window.fetch = (recurso, opciones) => {
  const destino = envio(typeof recurso === 'string' ? recurso : (recurso && (recurso.url || recurso.href)) || '', opciones);
  if (!destino || permitido()) return pedirOriginal(recurso, opciones);
  return pedirPermiso().then(si => (si ? pedirOriginal(recurso, opciones) : respuestaSinPermiso(destino, opciones)));
};
function verPermiso() {
  if (!permitido()) { pedirPermiso().then(si => { if (si) util.aviso('Permiso guardado.'); }); return; }
  const v = ventana('Permiso de inteligencia artificial', `<p><b>Lo permitiste el ${fecha(localStorage.getItem(clave()))}.</b></p>${TEXTO_IA}
    <p>Si lo retiras, no se enviará nada más. Te lo volveremos a preguntar si usas una de estas funciones.</p>
    <div class="pie"><button type="button" data-a="quitar">Retirar permiso</button><button type="button" class="si" data-a="cerrar">Mantener</button></div>`);
  v.onclick = e => {
    const a = e.target.dataset.a; if (!a) return;
    if (a === 'quitar') { localStorage.removeItem(clave()); util.aviso('Permiso retirado. Ya no se enviará nada.'); }
    abierta();
  };
}

/* ---------- 2. Eliminar la cuenta ---------- */
// La función del servidor está en app-movil/servidor/cuenta_borrado.sql
const servidor = async accion => { const r = await supabaseClient.rpc('cuenta_borrado', { p_accion: accion }); if (r.error) throw r.error; return r.data; };
async function verBorrado() {
  const u = quien(); if (!u) return;
  const v = ventana('Eliminar mi cuenta', '<p role="status">Un momento…</p>');
  let e; try { e = await servidor('ver'); } catch (x) { console.error('[App] Borrado de cuenta', x); e = null; }
  if (!v.isConnected) return;
  const caja = v.firstChild, pinta = html => { while (caja.children.length > 1) caja.lastChild.remove(); caja.insertAdjacentHTML('beforeend', html); };
  const cerrar = '<div class="pie"><button type="button" class="si" data-a="cerrar">Cerrar</button></div>';
  const pedida = d => pinta(`<p><b>Has pedido eliminar tu cuenta.</b> Borraremos tus datos como tarde el <b>${fecha(d.borrar_el)}</b>.</p>
    <p>Hasta entonces puedes entrar, sacar lo que quieras guardar o cambiar de idea.</p>
    <div class="pie"><button type="button" data-a="anular">No eliminar mi cuenta</button><button type="button" class="si" data-a="cerrar">Cerrar</button></div>`);
  if (!e) pinta('<p>Ahora no podemos atender la petición. Comprueba la conexión y vuelve a intentarlo.</p>' + cerrar);
  else if (e.pedida) pedida(e);
  else pinta(`<p>Se eliminarán tu usuario y todo lo que has guardado: jugadores, sesiones, ejercicios propios, partidos e informes. Después no se puede recuperar.</p>
    <p><b>Si el club es tuyo</b>, se elimina entero, también para el resto del cuerpo técnico. Si te invitaron a un club, se elimina tu acceso y el club sigue.</p>
    <p><b>Tu suscripción no se cancela sola.</b> Cancélala antes donde la contrataste (App Store, Google Play o la web) para que no te vuelvan a cobrar.</p>
    <p>Lo borraremos en un máximo de ${DIAS} días. Hasta entonces puedes echarte atrás. Solo guardaremos lo que nos obligue la ley, como las facturas.</p>
    <label><input type="checkbox"><span>Entiendo que perderé todos mis datos</span></label>
    <div class="pie"><button type="button" data-a="cerrar">Cancelar</button><button type="button" class="mal" data-a="pedir" disabled>Eliminar mi cuenta</button></div>`);
  v.onchange = () => { $('.mal', v).disabled = !$('input', v).checked; };
  v.onclick = async ev => {
    const b = ev.target, a = b.dataset.a; if (!a) return;
    if (a === 'cerrar') { abierta(); return; }
    b.disabled = true;
    try {
      const r = await servidor(a);
      if (!v.isConnected) return;
      if (a === 'pedir') { pedida(r); $('div', v).focus({ preventScroll: true }); } else { abierta(); util.aviso('Tu cuenta sigue activa. No se borrará nada.'); }
    } catch (x) { console.error('[App] Borrado de cuenta', x); b.disabled = false; util.aviso('No se ha podido guardar. Comprueba la conexión y vuelve a intentarlo.'); }
  };
}

/* ---------- Menú ---------- */
export function montarPermisos(u) {
  util = u;
  let visto = null;
  const cerrarMenu = () => $('.hd button', visto).click();
  const mira = new MutationObserver(poner);
  function poner() {
    if (!$('.it', visto) || $('.app-cuenta', visto)) return;
    const t = document.createElement('div'); t.className = 'grp app-cuenta'; t.textContent = 'Tu cuenta'; visto.append(t);
    const u = quien(), ops = [['Notificaciones', util.avisos], ['Permiso de inteligencia artificial', verPermiso]];
    if (util.gestionar) ops.unshift(['Gestionar suscripción de ' + util.tienda, util.gestionar]);
    ops.push(['Eliminar mi cuenta', u && u.demo ? () => util.aviso('Esta es la cuenta de demostración y no se puede eliminar.') : verBorrado]);
    ops.forEach(([n, f]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'it'; b.textContent = n; b.onclick = () => { cerrarMenu(); f(); }; visto.append(b); });
  }
  const buscar = () => { const c = $('#tlc-drawer'); if (c && c !== visto) { visto = c; mira.observe(c, { childList: true }); poner(); } };
  new MutationObserver(buscar).observe(document.body, { childList: true });
  buscar();
}
