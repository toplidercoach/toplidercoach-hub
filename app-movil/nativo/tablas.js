// En el móvil una tabla de 15 columnas no se lee. Aquí cada tabla ancha pasa a ser una lista de jugadores:
// se elige el dato, salen ordenados con su barra, y al tocar a uno se abren todos sus números.
const ZONA = '.app-claro, #cargas-contenido, .gpssem-caja';
const RESUMEN = /^(media|desv|m[aá]x|m[ií]n|total)\b/i;
const guardado = new Map();   // dato elegido y orden de cada tabla, para cuando la pantalla se vuelve a pintar
const crea = (e, c, t) => { const x = document.createElement(e); if (c) x.className = c; if (t !== undefined) x.textContent = t; return x; };
const puesto = t => t.replace(/_/g, ' ');
const limpio = t => t.replace(/[▼▲▾▴]/g, '').replace(/\s+/g, ' ').trim();
const letras = e => { let t = ''; e.childNodes.forEach(n => { t += n.nodeType === 3 ? n.data : ' ' + letras(n) + ' '; }); return t; };
const suelto = c => { let t = ''; c.childNodes.forEach(n => { if (n.nodeType === 3) t += n.data; }); return limpio(t) || limpio(letras(c)); };
export function numero(t) {
  const m = /-?\d[\d.,]*/.exec(t); if (!m) return null;
  let s = m[0].replace(/[.,]$/, '');
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '');
  const n = parseFloat(s.replace(',', '.')); return isNaN(n) ? null : n;
}
function dato(c) {   // el valor y, aparte, lo pequeño que lleva debajo
  const v = crea('span', 'v'), k = c.cloneNode(true), st = c.getAttribute('style') || '', col = /(?:^|;)\s*color:\s*([^;]+)/.exec(st);
  k.querySelectorAll('[style*="position:absolute"],[style*="position: absolute"]').forEach(x => x.remove());
  k.childNodes.forEach(n => { if (n.nodeType === 3 && /[a-z]_[a-z]/.test(n.data)) n.data = puesto(n.data); });
  if (col) v.setAttribute('style', 'color:' + col[1].trim());
  while (k.firstChild) v.append(k.firstChild);
  return v;
}
function lista(t) {
  const cab = [...t.querySelectorAll('thead tr')].pop(); if (!cab) return null;
  const rot = [...cab.cells].map(c => limpio(letras(c))); if (rot.length < 4 || [...cab.cells].some(c => c.colSpan > 1)) return null;
  const filas = [...t.querySelectorAll('tbody tr, tfoot tr')].filter(r => r.cells.length === rot.length); if (t.tBodies[0] && !t.tBodies[0].rows.length) { const c = crea('div', 'app-fichas'); c.append(crea('div', 'vacia', 'Todavía no hay datos.')); return c; }
  if (!filas.length || t.querySelector('tbody input, tbody select, tbody textarea')) return null;
  const caja = crea('div', 'app-fichas'), clave = rot.join('|'), jugadores = /jugador|portero/i.test(rot[0]);
  const abrir = r => { if (!r.hasAttribute('onclick')) return null; const b = crea('button', 'ver', 'Ver con detalle'); b.type = 'button'; b.onclick = e => { e.preventDefault(); r.click(); }; return b; };
  const todos = (r, sin) => { const g = crea('div', 'datos'); rot.forEach((n, i) => { if (!i || i === sin || !n) return; const d = crea('div'); d.append(crea('small', '', n), dato(r.cells[i])); g.append(d); }); const b = abrir(r); if (b) g.append(b); return g; };
  if (!jugadores) {   // tablas que no comparan jugadores: una ficha por fila, con todo a la vista
    filas.forEach(r => { const f = crea('div', 'fila'), n = crea('div', 'nom'); n.append(...dato(r.cells[0]).childNodes); f.append(n, todos(r)); caja.append(f); });
    return caja;
  }
  const normales = filas.filter(r => !RESUMEN.test(limpio(letras(r.cells[0])))), resumen = filas.filter(r => !normales.includes(r));
  const valor = (r, i) => numero(suelto(r.cells[i])), util = rot.map((n, i) => i && n && normales.some(r => valor(r, i) !== null));
  const cols = rot.map((n, i) => i).filter(i => util[i]); if (!cols.length) return null;
  const flecha = [...cab.cells].findIndex(c => /[▼▲]/.test(c.textContent)), g = guardado.get(clave) || {};
  let i = cols.includes(g.i) ? g.i : cols.includes(flecha) ? flecha : cols.find(x => /^total/i.test(rot[x])) || cols.find(x => !/^(pos|min|fiab|pj)/i.test(rot[x])) || cols[0], baja = g.baja !== false;
  const sel = crea('select'), giro = crea('button', 'giro'), arriba = crea('div', 'arriba'), cuerpo = crea('div', 'cuerpo'); giro.type = 'button';
  sel.setAttribute('aria-label', 'Dato que se compara'); cols.forEach(x => { const o = crea('option', '', rot[x]); o.value = x; sel.append(o); }); sel.value = i;
  const pinta = () => {
    guardado.set(clave, { i, baja }); giro.textContent = baja ? 'De más a menos' : 'De menos a más'; cuerpo.textContent = '';
    const con = normales.filter(r => valor(r, i) !== null), sin = normales.filter(r => valor(r, i) === null), tope = Math.max(1e-9, ...con.map(r => Math.abs(valor(r, i))));
    const tira = crea('div', 'tira'), porPuesto = crea('details', 'puestos'), dp = crea('div', 'tira'); resumen.forEach(r => { const v = suelto(r.cells[i]); if (numero(v) === null) return; const s = crea('span'), n = puesto(limpio(letras(r.cells[0]))).toLowerCase(), de = /^media \S/.test(n) && !/^media (equipo|total|grupo)/.test(n), q = de ? n.slice(6) : n.replace('desv.tip', 'desviación').replace(/^max$/, 'máximo').replace(/^min$/, 'mínimo'); s.append(crea('small', '', q.replace(/^./, l => l.toUpperCase())), ' ' + v); (de ? dp : tira).append(s); });
    if (tira.firstChild) cuerpo.append(tira); if (dp.firstChild) { porPuesto.append(crea('summary', '', 'Media por puesto'), dp); cuerpo.append(porPuesto); }
    con.sort((a, b) => (valor(b, i) - valor(a, i)) * (baja ? 1 : -1)).forEach(r => {
      const d = crea('details', 'fila'), s = crea('summary'), n = crea('span', 'nom'), v = dato(r.cells[i]), pos = limpio(letras(r.cells[1]));
      n.append(...dato(r.cells[0]).childNodes); if (pos && numero(pos) === null && pos.length < 26 && pos !== '-' && pos !== '—') n.append(crea('small', '', puesto(pos)));
      const b = crea('span', 'barra'), x = crea('i'); x.style.width = Math.max(2, Math.abs(valor(r, i)) / tope * 100) + '%'; b.append(x);
      s.append(n, v, b); d.append(s); d.addEventListener('toggle', () => { if (d.open && !d.querySelector('.datos')) d.append(todos(r, i)); }); cuerpo.append(d);
    });
    if (sin.length) { const d = crea('details', 'sin'); d.append(crea('summary', '', sin.length + (sin.length === 1 ? ' jugador sin este dato' : ' jugadores sin este dato')), crea('p', '', sin.map(r => limpio(suelto(r.cells[0]))).join(', '))); cuerpo.append(d); }
  };
  sel.onchange = () => { i = +sel.value; pinta(); }; giro.onclick = () => { baja = !baja; pinta(); };
  arriba.append(sel, giro); caja.append(arriba, cuerpo); pinta(); return caja;
}
export function repasarTablas() {
  const movil = innerWidth <= 600;
  document.querySelectorAll('table').forEach(t => {
    if (!t.closest(ZONA) || t.closest('.app-fichas')) return;
    const p = t.parentElement, de = /auto|scroll/.test(p.style.overflowX || p.style.overflow || '') && p.children.length === 1 ? p : t;
    const firma = movil + ':' + t.rows.length + ':' + t.textContent.length + ':' + (t.querySelector('thead') || t).textContent;
    if (t._firma === firma && (!t._fichas || t._fichas.isConnected)) return;
    t._firma = firma; if (t._fichas) t._fichas.remove(); t._fichas = movil ? lista(t) : null;
    de.classList.toggle('app-tapada', !!t._fichas); if (t._fichas) de.after(t._fichas);
  });
}
