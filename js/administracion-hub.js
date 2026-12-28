// ========== ADMINISTRACION-HUB.JS — Botón «Administración» dentro del planificador ==========
// Abre /administracion/ (suscriptores, pagos y bajas) en una ventana encima del HUB.
// El botón solo aparece a las cuentas de administración: lo dice el servidor (es_administracion).
// Aquí no hay datos: la ventana pide su propio acceso, y sin él la función «suscriptores» no da nada.
(function () {
'use strict';
const GUARDA = 'tlc-administracion';
let ventana = null, vuelta = null;

async function carnet() {
  if (localStorage.getItem('cm_auth') === 'supabase') { const s = await supabaseClient.auth.getSession(); return s.data.session && s.data.session.access_token; }
  return localStorage.getItem('hub_supabase_jwt');
}
async function esAdministracion() {
  if (window.administracionServidor) return window.administracionServidor(); // solo para pruebas en copia local
  const jwt = await carnet();
  if (!jwt) return false;
  const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/es_administracion', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY, Authorization: 'Bearer ' + jwt }, body: '{}' });
  return r.ok && (await r.json()) === true;
}

function cerrar() { if (ventana) { ventana.close(); } }
function alTeclear(e) { if (e.key === 'Escape') cerrar(); }
function abrir() {
  if (ventana) return;
  vuelta = document.activeElement;
  ventana = document.createElement('dialog'); ventana.id = 'tlc-adm'; ventana.setAttribute('aria-label', 'Administración');
  const cab = document.createElement('div'), t = document.createElement('strong'), x = document.createElement('button'), marco = document.createElement('iframe');
  t.textContent = 'Administración'; x.type = 'button'; x.textContent = 'Cerrar'; x.onclick = cerrar;
  marco.title = 'Administración'; marco.src = 'administracion/';
  marco.onload = () => { try { marco.contentWindow.addEventListener('keydown', alTeclear); } catch (e) {} };
  cab.append(t, x); ventana.append(cab, marco); document.body.append(ventana);
  ventana.addEventListener('close', () => { ventana.remove(); ventana = null; if (vuelta) vuelta.focus(); });
  ventana.showModal();
}

function poner() {
  const salir = document.querySelector('.app-header .btn-logout');
  if (!salir || document.getElementById('tlc-adm-btn')) return;
  const s = document.createElement('style');
  s.textContent = `#tlc-adm-btn{white-space:nowrap}
#tlc-adm{margin:auto;width:min(1360px,96vw);height:94vh;max-width:none;max-height:none;padding:0;border:1px solid #334155;border-radius:12px;background:#0f172a;color:#f1f5f9;overflow:hidden}
#tlc-adm[open]{display:flex;flex-direction:column}#tlc-adm::backdrop{background:rgba(2,6,23,.75)}
#tlc-adm>div{display:flex;justify-content:space-between;align-items:center;padding:8px 14px;border-bottom:1px solid #334155;font:600 15px system-ui,sans-serif}
#tlc-adm>div button{font:inherit;color:inherit;background:#1e293b;border:1px solid #475569;border-radius:8px;padding:7px 16px;cursor:pointer}
#tlc-adm iframe{flex:1;width:100%;border:0}
@media(max-width:700px){#tlc-adm{width:100vw;height:100dvh;margin:0;border:0;border-radius:0}#tlc-adm-btn .largo{display:none}}`;
  document.head.append(s);
  const b = document.createElement('button'); b.type = 'button'; b.id = 'tlc-adm-btn'; b.className = 'btn-logout'; b.title = 'Administración'; b.onclick = abrir;
  b.innerHTML = 'Admin<span class="largo">istración</span>'; b.setAttribute('aria-label', 'Administración');
  salir.before(b);
}

// Al salir del HUB se cierra también la administración en ese ordenador
if (typeof window.logout === 'function') { const antes = window.logout; window.logout = function () { try { localStorage.removeItem(GUARDA); } catch (e) {} return antes.apply(this, arguments); }; }

// Se mira cuando el HUB ya está abierto (después de entrar), una sola vez
let veces = 0;
const reloj = setInterval(async () => {
  const c = document.getElementById('app-container');
  if (++veces > 1200) return clearInterval(reloj);
  if (!c || c.style.display === 'none' || !(window.administracionServidor || localStorage.getItem('cm_auth') === 'supabase' || localStorage.getItem('hub_supabase_jwt'))) return;
  clearInterval(reloj);
  try { if (await esAdministracion()) poner(); } catch (e) { console.warn('[Administración]', e); }
}, 1500);
})();
