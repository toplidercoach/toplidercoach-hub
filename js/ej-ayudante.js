// ========== EJ-AYUDANTE.JS — sección «Ayudante» del menú lateral ==========
// Reúne en un sitio todo lo que el planificador hace por el entrenador con créditos. No tiene lista propia: la lee de
// FUNCIONES, en ej-crear-ia.js. Una función nueva puesta allí aparece aquí sola, con su precio y su botón.
(function () {
'use strict';
const A = window.ejAnimarIA, C = window.ejCrearIA; if (!A || !C) return;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CSS = `#modulo-ayudante{padding:20px}#modulo-ayudante>div{max-width:1400px;margin:0 auto}#modulo-ayudante{color:#0f172a;font:15px/1.45 Inter,system-ui,sans-serif}#modulo-ayudante *{box-sizing:border-box}#modulo-ayudante h2{margin:0 0 4px;font-size:22px}#modulo-ayudante h3{margin:22px 0 10px;font-size:17px}#modulo-ayudante p{margin:0}
.eay-c{display:flex;flex-wrap:wrap;gap:12px 24px;align-items:center;justify-content:space-between;background:#f5f3ff;border:1px solid #ddd6fe;border-radius:12px;padding:16px;color:#4c1d95}.eay-c>div:first-child{flex:1 1 320px}.eay-s{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.eay-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}.eay-t{display:flex;flex-direction:column;gap:8px;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:16px}.eay-t b{font-size:16px;line-height:1.3}.eay-t p{color:#475569;flex:1}.eay-t i{font-style:normal;align-self:flex-start;padding:3px 9px;border-radius:99px;background:#fef3c7;color:#78350f;font-size:13px;font-weight:700}.eay-t small{color:#64748b;font-size:14px;min-height:44px;display:flex;align-items:center}
#modulo-ayudante button{min-height:44px;border:0;border-radius:9px;background:#7c3aed;color:#fff;font:700 15px Inter,system-ui,sans-serif;padding:0 16px;cursor:pointer}#modulo-ayudante button:hover{background:#6d28d9}#modulo-ayudante button.dos{background:#fff;color:#6d28d9;border:2px solid #7c3aed}#modulo-ayudante button.dos:hover{background:#ede9fe}#modulo-ayudante button:focus-visible{outline:3px solid #a78bfa;outline-offset:2px}`;
let D = null, caja = null, L = [];
function pinta() {
  const S = C.saldo(); if (!S) return; L = C.funciones(D); const g = {}; L.forEach((f, i) => { const k = (f[5] && f[5].grupo) || 'Otras'; (g[k] = g[k] || []).push(i); });
  caja.innerHTML = `<div class="eay-c"><div><h2>Ayudante</h2><p>Todo lo que el planificador puede preparar por ti. Tú lo revisas y cambias lo que quieras.</p></div><div class="eay-s"><span>${S.saldo === 1 ? 'Te queda' : 'Te quedan'} <b>${C.cred(S.saldo)}</b></span><button type="button" class="dos" data-x="comprar">Comprar créditos</button></div></div>
    ${Object.keys(g).map(k => `<h3>${esc(k)}</h3><div class="eay-g">${g[k].map(i => { const [n, donde, t, d, , o = {}] = L[i]; return `<div class="eay-t"><b>${esc(o.nombre || t)}</b><i>${esc(o.precio || C.cred(n))}</i><p>${esc(d)}</p>${o.abre ? `<button type="button" data-i="${i}">${esc(o.boton || 'Abrir')}</button>` : `<small>${esc(o.nota || donde)}</small>`}</div>`; }).join('')}</div>`).join('')}
    <p style="margin-top:18px;color:#475569">Abrir cualquiera no gasta: siempre ves el precio y confirmas antes. Si algo no sale, los créditos vuelven.</p>`;
}
async function abrir() {
  if (!C.saldo()) caja.innerHTML = '<p role="status">Cargando…</p>'; else pinta();
  const [s, d] = await Promise.all([C.pedirSaldo(), D || C.pedirConsumo().catch(() => null)]); D = d;
  if (C.saldo()) pinta(); else caja.innerHTML = `<p role="alert">${esc(s && s.error && s.error !== 'red' ? A.fallo(s.error) : 'No hay conexión con el servidor. Vuelve a abrir la pestaña.')}</p>`;
}
function init() {
  const antes = document.querySelector('.main-tabs > .main-tab.creditos') || document.querySelector('.main-tabs > .main-tab.config'), ref = document.getElementById('modulo-planificador'); if (!C.ayudante || !A.activo() || !antes || !ref || caja) return;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const t = document.createElement('button'); t.type = 'button'; t.className = 'main-tab ayudante'; t.textContent = 'Ayudante'; t.setAttribute('onclick', "cambiarModulo('ayudante', this)"); antes.before(t); // el menú lateral y el del móvil copian estas pestañas
  const m = document.createElement('div'); m.id = 'modulo-ayudante'; m.className = 'vista-modulo'; caja = document.createElement('div'); m.appendChild(caja); ref.after(m);
  caja.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.x) return C.creditos('comprar'); const f = L[+b.dataset.i]; if (f) f[5].abre(); });
  document.addEventListener('ia-saldo', () => { if (m.classList.contains('active')) pinta(); });
  registrarModulo('ayudante', abrir);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
