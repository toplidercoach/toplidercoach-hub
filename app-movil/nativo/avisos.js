// Notificaciones en el móvil: pedir permiso explicando para qué, apuntar el teléfono y abrir la pantalla que toca.
// Servidor: app-movil/servidor/app_avisos.sql y app-avisos. Se escriben en Administración > Notificaciones.
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { PushNotifications } from '@capacitor/push-notifications';
import { abrirHome } from './home.js';
import { hayVentana, ventana } from './permisos.js';

const NATIVA = Capacitor.isNativePlatform(), IOS = Capacitor.getPlatform() === 'ios';
// En Android, sin el archivo google-services.json la app se cerraría al apuntarse. Lo mira scripts/preparar-web.mjs
const LISTO = NATIVA && (IOS || __AVISOS_ANDROID__);
const $ = (s, r = document) => r.querySelector(s);
const lee = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const guarda = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* sin sitio */ } };
let util = { aviso() {} }, token = '', pendiente = null;

const dentro = () => document.body.classList.contains('app-dentro');
const quiere = () => lee('app_avisos') !== 'no';
function movil() { // número al azar de esta instalación: no identifica el teléfono
  let id = lee('app_movil');
  if (!id) { id = crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)); guarda('app_movil', id); }
  return id;
}
const servidor = async (f, d) => { const r = await supabaseClient.rpc(f, d); if (r.error) console.warn('[App] Avisos', r.error.message); return !r.error; };
let version = '';
async function apuntar() {
  if (!NATIVA) return;
  if (!version) version = (await App.getInfo().catch(() => ({}))).version || '';
  const so = /(?:Android|OS) ([\d_.]+)/.exec(navigator.userAgent);
  return servidor('app_dispositivo', { p_id: movil(), p_plataforma: IOS ? 'iphone' : 'android', p_token: quiere() ? token : '', p_version: version, p_sistema: (IOS ? 'iOS ' : 'Android ') + (so ? so[1].replace(/_/g, '.') : ''), p_idioma: navigator.language || '' });
}
const permiso = async () => (LISTO ? (await PushNotifications.checkPermissions().catch(() => ({}))).receive : 'no');
async function activar() {
  guarda('app_avisos', 'si');
  const r = (await PushNotifications.requestPermissions().catch(() => ({}))).receive;
  if (r !== 'granted') { guarda('app_avisos_pedido', String(Date.now())); return false; }
  await PushNotifications.register();
  return true;
}

/* ---------- Abrir lo que dice el aviso ---------- */
const IR = { crear: ['planificador', 'crear'], sesiones: ['planificador', 'mis-sesiones'], calendario: ['planificador', 'calendario'], partidos: ['matchstats', 'partidos'], pizarra: ['pizarra'], plantilla: ['config', 'plantilla'], biblioteca: ['biblioteca'] };
let espera = 0;
export function irA(destino, veces = 0) {
  clearTimeout(espera);
  if (!dentro()) {
    if (destino === 'suscripcion' && !lee('hub_user')) { abrirHome(false); setTimeout(() => { const p = $('#ho-planes'); if (p) p.scrollIntoView(); }, 300); return; }
    pendiente = destino; return; // se abre al entrar
  }
  pendiente = null;
  document.body.classList.remove('app-home');
  const [modulo, parte] = IR[destino] || ['dashboard'];
  const t = [...document.querySelectorAll('.main-tab')].find(b => (b.getAttribute('onclick') || '').includes(`cambiarModulo('${modulo}'`));
  if (!t && veces < 16) { espera = setTimeout(() => irA(destino, veces + 1), 500); return; } // la Biblioteca se añade un poco después de abrir
  if (!t || t.dataset.cmLocked === '1') return;
  t.click();
  if (parte) { const s = [...document.querySelectorAll('.sub-tab')].find(b => (b.getAttribute('onclick') || '').includes(`cambiarSubTab('${modulo}', '${parte}'`)); if (s) s.click(); }
  scrollTo(0, 0);
}

/* ---------- Pedir permiso y cambiarlo ---------- */
const PARA_QUE = '<p>Te avisaremos de ejercicios nuevos, mejoras de la app y ofertas de TopLiderCoach. Nada más.</p><p>Las puedes quitar cuando quieras en Menú, «Notificaciones».</p>';
function preguntar() {
  let si = false;
  const v = ventana('¿Quieres recibir notificaciones?', PARA_QUE + '<div class="pie"><button type="button" data-a="no">Ahora no</button><button type="button" class="si" data-a="si">Sí, avisarme</button></div>',
    () => { if (si) return; guarda('app_avisos_pedido', String(Date.now())); guarda('app_avisos_veces', String(+(lee('app_avisos_veces') || 0) + 1)); });
  v.onclick = async e => {
    const a = e.target.dataset.a; if (!a) return;
    si = a === 'si'; v.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    if (si) util.aviso(await activar() ? 'Listo. Te avisaremos cuando haya algo nuevo.' : 'Tu teléfono no ha dado permiso. Puedes activarlo en Menú, «Notificaciones».');
  };
}
export async function verAvisos() {
  const p = await permiso(), on = p === 'granted' && quiere();
  const botones = (a, b) => `<div class="pie">${a}${b || ''}</div>`, cerrar = '<button type="button" data-a="cerrar">Cerrar</button>';
  const v = !LISTO ? ventana('Notificaciones', '<p>Esta versión de la app todavía no puede recibir notificaciones.</p>' + botones(cerrar))
    : on ? ventana('Notificaciones', '<p><b>Están activadas.</b></p>' + PARA_QUE + botones('<button type="button" data-a="quitar">Quitarlas</button>', '<button type="button" class="si" data-a="cerrar">Mantenerlas</button>'))
      : p === 'denied' ? ventana('Notificaciones', `<p><b>Están quitadas en los ajustes de tu teléfono.</b></p><p>Para activarlas, abre los ajustes del teléfono, entra en ${IOS ? '«Apps»' : '«Aplicaciones»'}, elige TopLiderCoach y activa las notificaciones. Después vuelve a abrir la app.</p>` + botones(cerrar))
        : ventana('Notificaciones', '<p><b>No están activadas.</b></p>' + PARA_QUE + botones(cerrar, '<button type="button" class="si" data-a="poner">Activarlas</button>'));
  v.onclick = async e => {
    const a = e.target.dataset.a; if (!a) return;
    v.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    if (a === 'poner') util.aviso(await activar() ? 'Notificaciones activadas.' : 'Tu teléfono no ha dado permiso para las notificaciones.');
    if (a === 'quitar') { guarda('app_avisos', 'no'); util.aviso(await apuntar() ? 'Notificaciones quitadas.' : 'No hay conexión. Las quitaremos la próxima vez que abras la app.'); }
  };
}
// Se pregunta a partir de la segunda vez que se entra, con la app ya vista, y como mucho dos veces separadas por un mes
async function quizaPreguntar() {
  const n = +(lee('app_avisos_entradas') || 0) + 1; guarda('app_avisos_entradas', String(n));
  if (n < 2 || !LISTO || !quiere() || +(lee('app_avisos_veces') || 0) >= 2 || Date.now() - (+lee('app_avisos_pedido') || 0) < 30 * 86400000) return;
  if (!/^prompt/.test(await permiso())) return;
  setTimeout(() => { if (dentro() && !hayVentana() && !document.body.classList.contains('app-home') && !document.querySelector('dialog[open]')) preguntar(); }, 4000);
}

export async function montarAvisos(u) {
  util = u;
  let estaba = false;
  const mirar = () => {
    const d = dentro(); if (d === estaba) return; estaba = d;
    if (!d) return;
    if (pendiente) setTimeout(() => pendiente && irA(pendiente), 600);
    apuntar(); quizaPreguntar(); // ahora ya se sabe de quién es el móvil
  };
  new MutationObserver(mirar).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  if (!NATIVA) { mirar(); return; }
  if (LISTO) {
    await PushNotifications.addListener('registration', t => { if (t.value === token) return; token = t.value; apuntar(); });
    await PushNotifications.addListener('registrationError', e => console.warn('[App] Avisos', e.error));
    await PushNotifications.addListener('pushNotificationActionPerformed', x => {
      const d = (x.notification && x.notification.data) || {};
      if (d.aviso) servidor('app_aviso_abierto', { p_aviso: d.aviso, p_dispositivo: movil() });
      irA(String(d.destino || 'inicio'));
    });
    if (!IOS) PushNotifications.createChannel({ id: 'novedades', name: 'Novedades de TopLiderCoach', description: 'Ejercicios nuevos, mejoras y ofertas', importance: 4 }).catch(() => {});
    // Quien ya dio permiso (también en la app anterior) se apunta solo
    if (quiere() && await permiso() === 'granted') PushNotifications.register().catch(e => console.warn('[App] Avisos', e));
  }
  mirar();
  setTimeout(() => { if (!dentro()) apuntar(); }, 5000);
}
