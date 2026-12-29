// Denunciar y bloquear: lo piden App Store y Google Play cuando hay chat o contenido de otras personas.
// El servidor está en app-movil/servidor/app_denuncias.sql y avisa al dueño por correo.
import { cerrarDialogo, ventana } from './permisos.js';
const $ = (s, r = document) => r.querySelector(s);
const MOTIVOS = ['Insultos o acoso', 'Contenido sexual o violento', 'Datos personales de alguien', 'Engaño o publicidad', 'Otro motivo'];
let aviso = () => {}, bloqueados = null;
const rpc = async (f, d) => { const r = await supabaseClient.rpc(f, d); if (r.error) throw r.error; return r.data; };
const FALLO = 'No se ha podido enviar. Comprueba la conexión y vuelve a intentarlo.';

function denunciar(tipo, ref, titulo, nota) {
  const v = ventana(titulo, `<p>${nota}</p>${MOTIVOS.map((m, i) => `<label><input type="radio" name="motivo" value="${m}"${i ? '' : ' checked'}><span>${m}</span></label>`).join('')}
    <label class="campo">Cuéntanos algo más, si quieres<textarea name="detalle" rows="2" maxlength="1000"></textarea></label>
    <div class="pie"><button type="button" data-a="no">Cancelar</button><button type="button" class="mal" data-a="si">Denunciar</button></div>`);
  v.onclick = async e => {
    const a = e.target.dataset.a; if (!a) return;
    if (a === 'no') return cerrarDialogo();
    e.target.disabled = true;
    try {
      await rpc('app_denunciar', { p_tipo: tipo, p_ref: String(ref), p_motivo: $('input:checked', v).value, p_detalle: $('textarea', v).value });
      if (v.isConnected) cerrarDialogo();
      aviso('Denuncia enviada. La revisaremos en 24 horas.');
    } catch (x) {
      console.error('[App] Denuncia', x); e.target.disabled = false;
      aviso(/nada/.test(x.message) ? 'Esta persona no te ha escrito, así que no hay nada que denunciar.' : /muchas/.test(x.message) ? 'Hoy ya has enviado muchas denuncias. Vuelve a probar mañana.' : FALLO);
    }
  };
}

/* ---------- Chat del club ---------- */
const persona = () => window.cmChatTargetUser;
async function cambiarBloqueo(p, poner) {
  try { bloqueados = await rpc('app_bloqueos', { p_accion: poner ? 'poner' : 'quitar', p_persona: Number(p.wp_user_id) }); }
  catch (e) { console.error('[App] Bloqueo', e); aviso(FALLO); return; }
  aviso(poner ? 'Persona bloqueada. No podréis escribiros.' : 'Ya podéis volver a escribiros.');
  if (persona() && persona().wp_user_id === p.wp_user_id) pintarEscribir();
}
const estaBloqueada = p => !!bloqueados && bloqueados.map(Number).includes(Number(p.wp_user_id));
function pintarEscribir() {
  const z = $('#cm-chat-input-area'), p = persona(); if (!z || !p) return;
  const b = estaBloqueada(p), t = $('textarea', z);
  t.disabled = b; t.placeholder = b ? 'Has bloqueado a esta persona' : 'Escribe un mensaje...';
  const s = $('.cm-chat-send', z); if (s) s.disabled = b;
}
async function opcionesChat() {
  const p = persona(); if (!p) return;
  if (!bloqueados) { try { bloqueados = await rpc('app_bloqueos', {}); } catch (e) { console.error('[App] Bloqueos', e); aviso(FALLO); return; } }
  const b = estaBloqueada(p), v = ventana('', `<p>${b ? 'La has bloqueado: no podéis escribiros.' : 'Si la bloqueas, no podréis escribiros. No le avisamos.'}</p>
    <div class="lista"><button type="button" data-a="denunciar">Denunciar sus mensajes</button><button type="button" data-a="bloquear">${b ? 'Desbloquear' : 'Bloquear'}</button><button type="button" data-a="cerrar">Cancelar</button></div>`);
  $('h2', v).textContent = p.display_name;
  v.onclick = e => {
    const a = e.target.dataset.a; if (!a) return;
    cerrarDialogo();
    if (a === 'denunciar') denunciar('chat', p.wp_user_id, 'Denunciar mensajes', 'Nos llegarán los últimos mensajes que te ha escrito esta persona. No le diremos quién la ha denunciado.');
    if (a === 'bloquear') cambiarBloqueo(p, !b);
  };
}
function mirarChat() {
  const c = $('#cm-chat-header'); if (!c || c.dataset.app) return;
  c.dataset.app = '1';
  const poner = () => {
    if (!persona() || $('.app-mas', c) || c.children.length < 3) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'app-mas'; b.textContent = '⋮'; b.setAttribute('aria-label', 'Denunciar o bloquear'); b.onclick = opcionesChat;
    c.lastElementChild.before(b);
    if (!bloqueados) rpc('app_bloqueos', {}).then(l => { bloqueados = l; pintarEscribir(); }).catch(() => {});
    setTimeout(pintarEscribir);
  };
  new MutationObserver(poner).observe(c, { childList: true }); poner();
}

/* ---------- Ejercicios de la Comunidad ---------- */
function mirarEjercicio() {
  const m = $('#ej-comunidad-modal'), clon = m && $('button[onclick^="ejComunidadClonar("]', m);
  if (!clon || $('.app-denunciar', m)) return;
  const id = /'([^']+)'/.exec(clon.getAttribute('onclick'))[1], b = document.createElement('button');
  b.type = 'button'; b.className = 'app-denunciar'; b.textContent = 'Denunciar';
  b.onclick = () => denunciar('ejercicio', id, 'Denunciar ejercicio', 'Revisaremos este ejercicio y, si no cumple las normas, lo quitaremos de la Comunidad.');
  clon.parentElement.prepend(b);
}
export function montarDenuncias(u) {
  aviso = u.aviso;
  const mirar = () => { mirarChat(); mirarEjercicio(); };
  new MutationObserver(mirar).observe(document.body, { childList: true }); mirar();
}
