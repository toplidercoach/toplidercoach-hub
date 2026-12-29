// Los desplegables del sistema salían con la letra enorme y cuatro líneas por opción.
// Aquí se abren en una hoja nuestra: una opción por fila, letra pequeña y buscador si hay muchas.
const FIN = { win: 'Ganado', draw: 'Empatado', loss: 'Perdido' };
const DIA = /^((?:Dom|Lun|Mar|Mi[eé]|Jue|Vie|S[aá]b)\s\d+\/\d+(?:\s\d+:\d+)?) — (.+)$/;
let abierta = null;
export const cerrarLista = () => { if (!abierta) return false; abierta(); return true; };

// «Jue 31/12 19:00 — vs Rival · Liga (win)» se lee mejor en dos partes: el rival y, en pequeño, el día y la competición
function partes(texto) {
  const m = texto.match(DIA); if (!m) return [texto, ''];
  const fin = m[2].match(/ \((win|draw|loss)\)$/), resto = fin ? m[2].slice(0, -fin[0].length) : m[2], i = resto.indexOf(' · ');
  return [i < 0 ? resto : resto.slice(0, i), [m[1].replace('Mie', 'Mié').replace('Sab', 'Sáb'), i < 0 ? '' : resto.slice(i + 3), fin ? FIN[fin[1]] : ''].filter(Boolean).join(', ')];
}
const el = (tag, clase, texto) => { const e = document.createElement(tag); if (clase) e.className = clase; if (texto != null) e.textContent = texto; return e; };
function titulo(s) {
  const l = s.labels && s.labels[0], t = (l && l.textContent) || s.getAttribute('aria-label') || s.title || (s.previousElementSibling && s.previousElementSibling.tagName === 'LABEL' && s.previousElementSibling.textContent) || '';
  return t.replace(/\s+/g, ' ').replace(/[:*\s]+$/, '').trim() || 'Elegir';
}
function abrir(s) {
  if (abierta) abierta();
  const hoja = el('div'), caja = el('div'), cab = el('div', 'cab'), lista = el('div', 'lista'), foco = document.activeElement;
  hoja.id = 'app-lista'; hoja.setAttribute('role', 'dialog'); hoja.setAttribute('aria-label', titulo(s));
  const x = el('button', 'x', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Cerrar'); x.onclick = () => abierta();
  cab.append(el('b', '', titulo(s)), x); caja.append(cab);
  abierta = () => { hoja.remove(); abierta = null; if (foco && foco.isConnected) foco.focus({ preventScroll: true }); };
  const fila = o => {
    if (o.hidden || o.style.display === 'none') return;
    const b = el('button', o.selected ? 'on' : ''), [a, c] = partes(o.textContent.replace(/\s+/g, ' ').replace(/^[\s—-]+|[\s—-]+$/g, '')); b.type = 'button';
    b.append(el('span', '', a || '—')); if (c) b.append(el('small', '', c));
    b.disabled = o.disabled || (o.parentElement.tagName === 'OPTGROUP' && o.parentElement.disabled);
    if (o.selected) b.setAttribute('aria-current', 'true');
    b.onclick = () => {
      abierta();
      if (s.selectedIndex === o.index) return;
      s.selectedIndex = o.index;
      s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true }));
    };
    lista.append(b);
  };
  for (const h of s.children) if (h.tagName === 'OPTGROUP') { lista.append(el('p', '', h.label)); [...h.children].forEach(fila); } else if (h.tagName === 'OPTION') fila(h);
  if (s.options.length > 14) {
    const q = el('input'); q.type = 'search'; q.placeholder = 'Buscar'; q.setAttribute('aria-label', 'Buscar');
    const llano = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    q.oninput = () => { const v = llano(q.value.trim()); lista.querySelectorAll('button').forEach(b => { b.hidden = !!v && !llano(b.textContent).includes(v); }); lista.querySelectorAll('p').forEach(p => { p.hidden = !!v; }); };
    caja.append(q);
  }
  caja.append(lista); hoja.append(caja);
  hoja.onclick = e => { if (e.target === hoja) abierta(); };
  hoja.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); abierta(); } });
  // Dentro de una ventana <dialog> hay que ponerla dentro, o quedaría detrás
  (s.closest('dialog[open]') || document.body).appendChild(hoja);
  const on = lista.querySelector('.on');
  if (on) { lista.scrollTop = on.offsetTop - lista.offsetTop - 80; on.focus({ preventScroll: true }); } else x.focus({ preventScroll: true });
}
const vale = e => { const s = e.target.closest && e.target.closest('select'); return s && !s.multiple && s.size < 2 && !s.disabled ? s : null; };
export function montarListas() {
  let y = null, ultima = 0;
  addEventListener('touchstart', e => { y = vale(e) && e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { capture: true, passive: true });
  addEventListener('touchmove', e => { if (y && Math.hypot(e.touches[0].clientX - y[0], e.touches[0].clientY - y[1]) > 9) y = null; }, { capture: true, passive: true });
  addEventListener('touchend', e => { const s = y && vale(e); y = null; if (!s || !e.cancelable) return; e.preventDefault(); ultima = Date.now(); abrir(s); }, { capture: true, passive: false });
  addEventListener('mousedown', e => { const s = vale(e); if (!s || e.button) return; e.preventDefault(); if (Date.now() - ultima > 600) abrir(s); }, true);
  addEventListener('keydown', e => { const s = vale(e); if (s && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); abrir(s); } }, true);
}
