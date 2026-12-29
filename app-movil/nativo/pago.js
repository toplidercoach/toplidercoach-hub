// La suscripción dentro de la app: comprar en App Store o Google Play, restaurar una compra y unirla a un usuario.
// El usuario que se crea aquí es el mismo de la web: vale en los dos sitios.
// La compra la comprueba el servidor (app-movil/servidor/app-compras); aquí solo se le manda el justificante.
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { NativePurchases } from '@capgo/native-purchases';
import { cerrarDialogo, ventana } from './permisos.js';

const $ = (s, r = document) => r.querySelector(s);
const PLAT = Capacitor.getPlatform(), IOS = PLAT === 'ios';
export const TIENDA = IOS ? 'App Store' : 'Google Play';
const DE_VENTA = IOS
  ? { mensual: 'com.toplidercoach.mensual', trimestral: 'com.toplidercoach.trimestral', anual: 'com.toplidercoach.anual' }
  : { mensual: 'com.toplidercoach.app.monthly', trimestral: 'com.toplidercoach.app.quarterly', anual: 'com.toplidercoach.app.yearly' };
// El semanal ya no se vende, pero quien lo tenga entra igual
const RECONOCIDOS = [...Object.values(DE_VENTA), IOS ? 'com.toplidercoach.semanal' : 'com.toplidercoach.app.semanal'];
const GUARDADA = 'app_compra';
let util = { aviso() {}, abrirFuera() {}, alEntrar() {}, alCambiar() {} };
let enTienda = {}; // lo que ha contestado la tienda, por plan
let ocupado = false;

/* ---------- Servidor ---------- */
class Fallo extends Error { constructor(codigo) { super(codigo); this.codigo = codigo; } }
// Por la red del teléfono: las funciones del registro solo aceptan páginas de la web
export async function pedir(url, opciones) {
  const cab = {}; new Headers(opciones.headers || {}).forEach((v, k) => { cab[k] = v; });
  const r = await CapacitorHttp.request({ url, method: opciones.method || 'GET', headers: cab, data: opciones.body ? JSON.parse(opciones.body) : undefined, connectTimeout: 20000, readTimeout: 30000 });
  return new Response(typeof r.data === 'string' ? r.data : JSON.stringify(r.data), { status: r.status, headers: { 'Content-Type': 'application/json' } });
}
const REGISTRO = /^https:\/\/[^/]+\/functions\/v1\/registro(\/real)?$/;
if (Capacitor.isNativePlatform()) {
  const antes = window.fetch;
  window.fetch = (recurso, opciones) => (typeof recurso === 'string' && REGISTRO.test(recurso) ? pedir(recurso, opciones || {}) : antes(recurso, opciones));
}
async function servidor(datos) {
  let r, j;
  try {
    r = await fetch(SUPABASE_URL + '/functions/v1/app-compras', { method: 'POST', headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(datos) });
    j = await r.json();
  } catch (e) { throw new Fallo('red'); }
  if (!r.ok) throw new Fallo(j.error || 'interno');
  return j;
}
const TEXTOS = {
  red: 'No hay conexión con TopLiderCoach. Inténtalo otra vez en un momento.',
  compra_no_valida: 'La tienda no reconoce esta compra.',
  pago_pendiente: 'El pago todavía está pendiente. Cuando la tienda lo confirme, pulsa «Restaurar compra».',
  no_activa: 'Esa suscripción ya ha terminado. Puedes suscribirte otra vez.',
  familia: 'Esta suscripción es de otra persona de tu familia. Cada entrenador necesita la suya.',
  ya_enlazada: 'Esta compra ya tiene un usuario. Entra con él.',
  nombre: 'Escribe tu nombre.', correo: 'Revisa el correo: parece que falta algo.', clave: 'La contraseña necesita 8 caracteres o más.',
  condiciones: 'Para seguir hay que aceptar los Términos.', codigo: 'Ese código no es correcto. Mira el último correo que te hemos mandado.',
  clave_mal: 'La contraseña no es correcta.', es_club: 'Ese correo es de una cuenta de club. Usa otro correo para tu suscripción.', otro_modo: 'Esta es una compra de prueba y ese usuario es real. Usa otro correo.',
  muchos: 'Demasiados intentos. Espera una hora y vuelve a probar.'
};
const texto = e => TEXTOS[e && e.codigo] || 'Ahora no hemos podido comprobarlo. Inténtalo otra vez en unos minutos.';

/* ---------- Tienda ---------- */
export async function precios() {
  if (!Capacitor.isNativePlatform()) return null;
  const { products } = await NativePurchases.getProducts({ productIdentifiers: Object.values(DE_VENTA), productType: 'subs' });
  enTienda = {};
  for (const [plan, id] of Object.entries(DE_VENTA)) {
    const p = products.find(x => (IOS ? x.identifier === id : x.planIdentifier === id && !x.offerId));
    if (p) enTienda[plan] = p;
  }
  if (!Object.keys(enTienda).length) throw new Error('La tienda no devuelve planes');
  return Object.fromEntries(Object.entries(enTienda).map(([k, p]) => [k, { precio: p.price, texto: p.priceString, moneda: p.currencyCode }]));
}
const justificante = t => (IOS ? t.jwsRepresentation && { via: 'apple', jws: t.jwsRepresentation } : t.purchaseToken && { via: 'google', token: t.purchaseToken });
async function compraViva() {
  const { purchases } = await NativePurchases.getPurchases({ productType: 'subs', onlyCurrentEntitlements: true });
  const l = purchases.filter(t => RECONOCIDOS.includes(t.productIdentifier) && justificante(t) && (IOS ? t.isActive !== false && t.ownershipType !== 'familyShared' : t.purchaseState === '1'));
  l.sort((a, b) => Date.parse(b.expirationDate || b.purchaseDate || 0) - Date.parse(a.expirationDate || a.purchaseDate || 0));
  return l[0] ? justificante(l[0]) : null;
}
const guardar = c => { try { if (c) localStorage.setItem(GUARDADA, JSON.stringify(c)); else localStorage.removeItem(GUARDADA); } catch (e) { /* sin sitio */ } util.alCambiar(); };
const guardada = () => { try { return JSON.parse(localStorage.getItem(GUARDADA) || 'null'); } catch (e) { return null; } };
export const sinTerminar = () => !!guardada();

async function sola(f) { // un toque doble no abre dos compras
  if (ocupado) return;
  ocupado = true; document.body.classList.add('app-pagando');
  try { await f(); } finally { ocupado = false; document.body.classList.remove('app-pagando'); }
}
const muestra = () => util.aviso('Esta copia es para verla en el ordenador: aquí no hay tienda y no se cobra nada.');
export const comprar = plan => sola(async () => {
  if (!Capacitor.isNativePlatform()) return muestra();
  const p = enTienda[plan]; if (!p) return util.aviso('Este plan no está disponible ahora mismo en ' + TIENDA + '.');
  let c;
  try { c = await compraViva(); } catch (e) { console.warn('[App] Compras', e); }
  if (c) { guardar(c); util.aviso('Ya tienes una suscripción en ' + TIENDA + '. No hace falta pagar otra vez.'); return seguir(); }
  try {
    const t = await NativePurchases.purchaseProduct(IOS ? { productIdentifier: p.identifier, productType: 'subs' } : { productIdentifier: p.planIdentifier, planIdentifier: p.identifier, offerToken: p.offerToken, productType: 'subs' });
    c = justificante(t) || await compraViva();
  } catch (e) {
    const m = String((e && e.message) || '') + ' ' + String((e && e.code) || '');
    if (/cancel/i.test(m)) return;
    if (/pending|not purchased/i.test(m)) return util.aviso(TEXTOS.pago_pendiente);
    console.error('[App] Compra', e);
    // El pago puede haber salido bien aunque se corte la respuesta
    try { c = await compraViva(); } catch (x) { /* sin tienda */ }
    if (!c) return util.aviso('No se ha completado la compra. Si ' + TIENDA + ' te confirma el pago, pulsa «Restaurar compra».');
  }
  if (!c) return util.aviso(TEXTOS.pago_pendiente);
  guardar(c);
  await seguir();
});
export const restaurar = () => sola(async () => {
  if (!Capacitor.isNativePlatform()) return muestra();
  util.aviso('Buscando tu compra en ' + TIENDA + '…');
  let c;
  try { await NativePurchases.restorePurchases(); } catch (e) { console.warn('[App] Restaurar', e); }
  try { c = await compraViva(); } catch (e) { console.error('[App] Restaurar', e); return util.aviso('No hemos podido hablar con ' + TIENDA + '. Inténtalo otra vez.'); }
  if (!c) { guardar(null); return noHay(); }
  guardar(c);
  await seguir();
});
export const terminar = () => sola(seguir);
export function gestionar() {
  if (!Capacitor.isNativePlatform()) return muestra();
  NativePurchases.manageSubscriptions().catch(() => util.abrirFuera(IOS ? 'https://apps.apple.com/account/subscriptions' : 'https://play.google.com/store/account/subscriptions'));
}

/* ---------- Ventanas ---------- */
function noHay() {
  const v = ventana('No encontramos una suscripción activa', `<p>Hemos mirado en la cuenta de ${TIENDA} de este teléfono.</p>
    <ul><li>Si pagaste con <b>otra cuenta de ${TIENDA}</b>, cámbiala en los ajustes del teléfono y vuelve a probar.</li>
    <li>Si te suscribiste <b>en la web</b> o en otro tipo de teléfono, pulsa «Ya tengo cuenta».</li></ul>
    <div class="pie"><button type="button" data-a="entrar">Ya tengo cuenta</button><button type="button" class="si" data-a="cerrar">Cerrar</button></div>`);
  v.onclick = e => { const a = e.target.dataset.a; if (!a) return; cerrarDialogo(); if (a === 'entrar') util.alEntrar(); };
}
// Con el justificante guardado: mirar si la compra ya tiene usuario y, si no, crearlo
async function seguir() {
  const compra = guardada(); if (!compra) return;
  let r;
  try { r = await servidor({ accion: 'comprobar', compra }); }
  catch (e) {
    if (['compra_no_valida', 'familia'].includes(e.codigo)) { guardar(null); return util.aviso(texto(e)); }
    const v = ventana('Tu compra está guardada', `<p role="status">${texto(e)}</p><p>No vuelvas a pagar. Al abrir la app podrás seguir donde lo has dejado.</p>
      <div class="pie"><button type="button" data-a="cerrar">Cerrar</button><button type="button" class="si" data-a="otra">Probar otra vez</button></div>`);
    v.onclick = x => { const a = x.target.dataset.a; if (!a) return; cerrarDialogo(); if (a === 'otra') setTimeout(terminar); };
    return;
  }
  if (!r.activa) { guardar(null); return util.aviso(TEXTOS.no_activa); }
  if (r.cuenta) return yaTiene(r.cuenta);
  formulario(compra);
}
function yaTiene(correo) {
  guardar(null);
  const v = ventana('Tu suscripción está activa', '<p>Entra con el usuario que ya tienes, el del correo <b></b>.</p><div class="pie"><button type="button" class="si" data-a="entrar">Entrar</button></div>');
  $('b', v).textContent = correo;
  v.onclick = e => { if (e.target.dataset.a) { cerrarDialogo(); util.alEntrar(); } };
}
function formulario(compra) {
  const v = ventana('Crea tu usuario', `<p class="intro">Tu suscripción está activa. Con este usuario entrarás en la app y en la web.</p>
    <form novalidate>
      <label class="campo nuevo">Nombre<input name="nombre" autocomplete="name" maxlength="100"></label>
      <label class="campo">Correo<input name="correo" type="email" autocomplete="username" autocapitalize="none" maxlength="200"></label>
      <label class="campo">Contraseña<input name="clave" type="password" autocomplete="new-password" maxlength="72"></label>
      <label class="campo codigo" hidden>Código del correo<input name="codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></label>
      <button type="button" class="enlace ver">Ver la contraseña</button>
      <label class="nuevo"><input name="acepta" type="checkbox"><span>Acepto los Términos y la Privacidad</span></label>
      <p class="nuevo"><button type="button" class="enlace" data-web="terminos">Leer los Términos</button> · <button type="button" class="enlace" data-web="privacidad">Leer la Privacidad</button></p>
      <p class="fallo" role="alert"></p>
      <div class="pie"><button type="button" data-a="luego">Más tarde</button><button type="submit" class="si">Crear usuario</button></div>
    </form>`);
  const f = $('form', v), fallo = $('.fallo', v), si = $('.si', v);
  let enlazar = false;
  const error = (t, campo) => { fallo.textContent = t; if (campo) f.elements[campo].focus(); fallo.scrollIntoView({ block: 'nearest' }); };
  // El correo ya tiene usuario: en vez de crear otro, se le une la compra
  const aEnlazar = () => {
    enlazar = true;
    v.querySelectorAll('.nuevo').forEach(x => { x.hidden = true; });
    $('#app-dialogo-t', v).textContent = 'Ya tienes usuario';
    $('.intro', v).textContent = 'Ese correo ya tiene un usuario. Escribe su contraseña y le ponemos esta suscripción.';
    f.elements.clave.value = ''; f.elements.clave.autocomplete = 'current-password'; si.textContent = 'Unir y entrar';
    const o = document.createElement('button'); o.type = 'button'; o.className = 'enlace'; o.textContent = '¿Has olvidado la contraseña?';
    o.onclick = () => util.abrirFuera('https://club.toplidercoach.com/registro/?olvido');
    $('.ver', v).after(o); error('', 'clave');
  };
  v.onclick = e => {
    const b = e.target;
    if (b.dataset.web) util.abrirFuera(`https://club.toplidercoach.com/web/${b.dataset.web}.html`);
    else if (b.dataset.a === 'luego') { cerrarDialogo(); util.aviso('Tu compra está guardada. Podrás crear el usuario cuando quieras.'); }
    else if (b.classList.contains('ver')) { const c = f.elements.clave, x = c.type === 'password'; c.type = x ? 'text' : 'password'; b.textContent = x ? 'Ocultar la contraseña' : 'Ver la contraseña'; }
  };
  f.onsubmit = async e => {
    e.preventDefault();
    if (si.disabled) return;
    const d = { compra, correo: f.elements.correo.value.trim().toLowerCase(), clave: f.elements.clave.value };
    if (!enlazar) {
      Object.assign(d, { accion: 'crear', nombre: f.elements.nombre.value.trim(), acepta: f.elements.acepta.checked });
      if (d.nombre.length < 2) return error(TEXTOS.nombre, 'nombre');
    } else d.accion = 'enlazar';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.correo)) return error(TEXTOS.correo, 'correo');
    if (!d.clave || (!enlazar && d.clave.length < 8)) return error(TEXTOS.clave, 'clave');
    if (!enlazar && !d.acepta) return error(TEXTOS.condiciones, 'acepta');
    const caja = $('.codigo', v);
    if (!caja.hidden && !enlazar) { d.codigo = f.elements.codigo.value.replace(/\D/g, ''); if (d.codigo.length !== 6) return error('Escribe las 6 cifras que te hemos mandado por correo.', 'codigo'); }
    const antes = si.textContent; si.disabled = true; si.textContent = 'Un momento…'; fallo.textContent = '';
    try {
      const r = await servidor(d);
      if (r.codigo) { // ya fue cliente: se comprueba que el correo es suyo para devolverle lo que tenía
        caja.hidden = false; f.elements.correo.readOnly = true;
        $('.intro', v).innerHTML = '<b>Ya habías sido cliente.</b> Te hemos mandado un código por correo. Escríbelo aquí y recuperarás lo que tenías guardado.';
        f.elements.codigo.focus();
        return;
      }
      guardar(null);
      cerrarDialogo();
      util.alEntrar(d.correo, d.clave);
    } catch (x) {
      if (x.codigo === 'ya_existe') aEnlazar();
      else if (x.codigo === 'ya_enlazada') { guardar(null); cerrarDialogo(); util.aviso(texto(x)); util.alEntrar(); }
      else error(texto(x), { nombre: 'nombre', correo: 'correo', clave: 'clave', clave_mal: 'clave', codigo: 'codigo', es_club: 'correo' }[x.codigo]);
    } finally { si.disabled = false; if (si.textContent === 'Un momento…') si.textContent = enlazar ? 'Unir y entrar' : antes; }
  };
}
export function olvido() {
  const v = ventana('Recuperar la contraseña', `<p>Prueba primero con el botón verde. Si tu correo tiene usuario, recibirás un enlace para cambiarla.</p>
    <p><b>¿No te llega nada en unos minutos?</b> Tu cuenta es de la web anterior: usa el otro botón.</p>
    <div class="pie"><button type="button" data-u="https://toplidercoach.com/wp-login.php?action=lostpassword">Cuenta de la web anterior</button><button type="button" class="si" data-u="https://club.toplidercoach.com/registro/?olvido">Recibir el enlace</button></div>`);
  v.onclick = e => { const u = e.target.dataset.u; if (u) { cerrarDialogo(); util.abrirFuera(u); } };
}
export function montarPago(u) { util = { ...util, ...u }; }
