// ========== RD-LECTOR.JS — lee actas de la federación en PDF y calcula los números del rival ==========
// Todo pasa en el navegador y no gasta créditos: el PDF que se guarda desde la web de la federación lleva el texto dentro.
// Lo usan js/rellenar-datos.js y js/rd-informe.js.
(function () {
'use strict';
const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
let cargando = null;
function pdfjs() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  if (!cargando) cargando = new Promise((bien, mal) => {
    const s = document.createElement('script'); s.src = PDFJS + 'pdf.min.js';
    s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js'; bien(window.pdfjsLib); };
    s.onerror = () => { cargando = null; s.remove(); mal(new Error('No se ha podido cargar el lector de PDF. Revisa la conexión.')); };
    document.head.appendChild(s);
  });
  return cargando;
}

/* ---------- 1. Nombres ---------- */
const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\./g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const RUIDO = new Set(['cf', 'cd', 'ud', 'sd', 'ad', 'fc', 'sad', 'rcd', 'cda', 'club', 'de', 'del', 'la', 'el', 'los', 'las', 'futbol', 'f', 'c', 'd', 'u', 's', 'a']);
const claveEquipo = t => { const p = norm(t).split(' ').filter(Boolean), q = p.filter(x => !RUIDO.has(x)); return (q.length ? q : p).slice().sort().join(' '); };
const mismoEquipo = (a, b) => !!a && !!b && claveEquipo(a) === claveEquipo(b);
// «PEREZ GIL, JUAN» pasa a «Juan Perez Gil»; los apodos se dejan como están
function nombreBonito(t) {
  let s = String(t || '').replace(/\s+/g, ' ').replace(/[,\s]+$/, '').trim();
  const k = s.indexOf(','); if (k > 0) s = s.slice(k + 1).trim() + ' ' + s.slice(0, k).trim();
  if (s === s.toUpperCase()) s = s.toLowerCase().replace(/(^|[\s'\-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/\s(De|Del|La|Las|Los|Y|Da|Do|Dos)(?=\s)/g, m => m.toLowerCase());
  return s;
}
// Primer apellido o apodo, para los cuadros
function nombreCorto(t) { const s = String(t || ''), k = s.indexOf(','); if (k < 0) return nombreBonito(s); const ap = nombreBonito(s.slice(0, k)).split(' '); return ap.length > 1 && /^(de|del|la|los|las|da)$/i.test(ap[0]) ? ap.slice(0, ap[1] && /^(la|los|las)$/i.test(ap[1]) ? 3 : 2).join(' ') : ap[0]; }
const parecido = (a, b) => { // letras de diferencia entre dos nombres, para juntar una lectura con su jugador
  if (Math.abs(a.length - b.length) > 3) return 9;
  let f = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const g = [i]; for (let j = 1; j <= b.length; j++) g[j] = Math.min(f[j] + 1, g[j - 1] + 1, f[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); f = g; }
  return f[b.length];
};

/* ---------- 2. Del PDF al acta ---------- */
const PUA = /[\ue000-\uf8ff←→⚽]/g, MIN = /\(\s*(\d{1,3})\s*'?\s*(?:\+\s*\d+)?\s*'?\s*\)/;
// Un PDF puede traer un acta o varias seguidas: cada una empieza en la página que tiene las dos listas de titulares.
async function leerPdf(archivo) {
  const lib = await pdfjs(), doc = await lib.getDocument({ data: new Uint8Array(await archivo.arrayBuffer()), verbosity: 0 }).promise;
  try {
    const todo = [], pags = [], alto = [];
    for (let n = 1; n <= Math.min(doc.numPages, 160); n++) {
      const p = await doc.getPage(n), v = p.getViewport({ scale: 1 }), t = await p.getTextContent(); pags.push(p); alto.push(v.height);
      t.items.forEach(i => { const y = v.height - i.transform[5]; if (i.str.trim()) todo.push({ s: i.str, x: i.transform[4], w: i.width, y, p: n - 1, Y: (n - 1) * v.height + y }); });
    }
    const tit = todo.filter(i => /^titulares$/i.test(i.s.trim())), ini = pags.map((_, n) => n).filter(n => tit.filter(i => i.p === n).length === 2);
    if (!ini.length && tit.length === 2) ini.push(Math.min(tit[0].p, tit[1].p));
    const actas = [];
    for (let k = 0; k < ini.length; k++) {
      const a = ini[k], z = Math.min(k + 1 < ini.length ? ini[k + 1] : pags.length, a + 6), mios = todo.filter(i => i.p >= a && i.p < z), dos = tit.filter(i => i.p >= a && i.p < z).sort((m, o) => m.x - o.x);
      const rfef = mios.some(i => /^[áa]rbitros:?$/i.test(i.s.trim()) && i.x > dos[0].x + 100 && i.x < dos[1].x), fin = rfef ? mios.find(i => i.s.trim() === 'INCIDENCIAS') : null;
      const lienzos = {}; for (let n = a; n < Math.min(z, a + 4, fin ? fin.p + 1 : z); n++) { const v = pags[n].getViewport({ scale: 2 }), c = document.createElement('canvas'); c.width = v.width; c.height = v.height; await pags[n].render({ canvasContext: c.getContext('2d', { willReadFrequently: true }), viewport: v }).promise; lienzos[n] = c; }
      actas.push(rfef ? actaRfef(mios, dos, fin, lienzos) : actaWeb(mios.filter(i => i.y > 30 && i.y < alto[i.p] - 24), dos, lienzos));
      Object.values(lienzos).forEach(c => { c.width = c.height = 0; }); // libera memoria: puede haber 40 actas
    }
    return actas.length ? { acta: actas[0], actas } : { error: 'no_acta', doc, pags };
  } finally { setTimeout(() => doc.destroy(), 60000); }
}
function cierra(d, avisos, fotos) { comprobar(d, avisos); [d.local, d.visitante].forEach(e => [...e.titulares, ...e.suplentes].forEach(j => delete j.pos)); return { clave: claveActa(d), datos: Object.assign(d, { avisos, origen: 'pdf' }), fotos }; }
// Página de la federación guardada como PDF: tres columnas, con el resultado a la izquierda y los dos equipos a su derecha
function actaWeb(items, tit, lienzos) {
  const b2 = tit[0].x - 20, b3 = tit[1].x - 20, y0 = Math.min(tit[0].Y, tit[1].Y);
  const col = [items.filter(i => i.x < b2), items.filter(i => i.x >= b2 && i.x < b3), items.filter(i => i.x >= b3)];
  const avisos = [], d = cabecera(items, col[0], y0, lienzos, avisos);
  d.local = equipo(col[1], lienzos, avisos); d.visitante = equipo(col[2], lienzos, avisos);
  const f = { l: fotos(d.local, lienzos), v: fotos(d.visitante, lienzos) }, m = d.marcador;
  if (m) { const mitad = m.x + m.w / 2, eq = lado => { const q = col[0].filter(i => i.p === m.p && i.Y < m.Y - 20 && i.Y > m.Y - 110 && i.Y > y0 - 70 && (lado ? i.x > mitad : i.x + i.w < mitad) && i.s.replace(PUA, '').trim()); return q.length ? q.reduce((a, i) => a + i.x + i.w / 2, 0) / q.length : mitad + (lado ? 64 : -64); };
    f.el = recorte(lienzos[m.p], eq(0) - 38, m.y - 45, 76, 76, 110, true); f.ev = recorte(lienzos[m.p], eq(1) - 38, m.y - 45, 76, 76, 110, true); }
  delete d.marcador; return cierra(d, avisos, f);
}
// «Ficha del Partido» de la RFEF: el local a la izquierda, el visitante a la derecha y el resultado en medio. No trae fotos ni dice si un gol es de penalti.
function actaRfef(todo, tit, fin, lienzos) {
  const it = todo.filter(i => !fin || i.Y < fin.Y - 2), a = tit[0].p, y0 = Math.min(tit[0].Y, tit[1].Y), yt = Math.max(tit[0].Y, tit[1].Y), b2 = tit[0].x + (tit[1].x - tit[0].x) * .41, b3 = tit[1].x - 10;
  const cab = lineas(it.filter(i => i.p === a && i.Y < y0)), lin = re => cab.find(l => re.test(l.txt)), lf = lin(/^Fecha:/i), lj = lin(/Jornada\s+\d+/i), yf = lf ? lf.Y + 3 : y0 - 42;
  const cen = i => i.x + i.w / 2, arriba = i => i.p === a && i.Y < yt - 3, izq = i => (arriba(i) ? cen(i) < b2 : i.x < b2), der = i => (arriba(i) ? cen(i) > b3 : i.x >= b3), cuerpo = it.filter(i => i.p > a || i.Y > yf);
  const medio = lineas(cuerpo.filter(i => !izq(i) && !der(i))), avisos = [], d = {}, T = cab.map(l => l.txt).join(' | '), f = T.match(/(\d\d)[-/](\d\d)[-/](\d{4})/), j = T.match(/Jornada\s+(\d+)/i);
  d.fecha = f ? `${f[3]}-${f[2]}-${f[1]}` : null; d.jornada = j ? +j[1] : null; d.competicion = lj ? lj.txt.replace(/\s*Jornada\s+\d+.*$/i, '').trim() || null : null;
  const ia = medio.findIndex(l => /^[áa]rbitros:?$/i.test(l.txt)), ig = medio.findIndex(l => /^goles:?$/i.test(l.txt)), mk = medio.slice(0, ia).find(l => /^\d+\s*-\s*\d+$/.test(l.txt)), r = mk && mk.txt.match(/(\d+)\s*-\s*(\d+)/);
  if (r) { d.goles_local = +r[1]; d.goles_visitante = +r[2]; } else avisos.push('No se lee el resultado.');
  d.goles = []; d.sin_penaltis = true;
  if (ig >= 0) for (const l of medio.slice(ig + 1)) {
    if (/^(estadio|ciudad)/i.test(l.txt)) break; const g = l.txt.match(/^(\d+)\s*-\s*(\d+)\s*(.*)$/), m = l.txt.match(MIN), u = d.goles[d.goles.length - 1];
    if (g) d.goles.push({ local: +g[1], visitante: +g[2], minuto: m ? +m[1] : null, nombre: g[3].replace(MIN, '').trim(), clase: 'normal' }); else if (u) { if (u.minuto === null && m) u.minuto = +m[1]; u.nombre = (u.nombre + ' ' + l.txt.replace(MIN, '')).trim(); }
  }
  const es = medio.find(l => /^estadio/i.test(l.txt)); d.estadio = es ? es.txt.replace(/^estadio:?\s*/i, '') : null;
  d.local = equipo(cuerpo.filter(izq), lienzos, avisos, true); d.visitante = equipo(cuerpo.filter(i => !izq(i) && der(i)), lienzos, avisos, true);
  // Las expulsiones se confirman con el texto de las incidencias
  const inc = fin ? lineas(todo.filter(i => i.Y > fin.Y)).map(l => l.txt).join(' ') : '';
  for (const m of inc.matchAll(/-\s+([^:]{2,90}?)\s*:\s*En el minuto (\d{1,3}) el jugador \((\d{1,2})\)\s+([^()]{3,80}?)\s+fue expulsado/gi)) {
    const e = [d.local, d.visitante].find(x => mismoEquipo(x.nombre, m[1])), t = e && e.tarjetas.filter(x => x.dorsal === +m[3]); if (!e || t.some(x => x.color === 'roja')) continue;
    const u = t.filter(x => x.minuto === +m[2]).pop(); if (u) u.color = 'roja'; else e.tarjetas.push({ minuto: +m[2], nombre: m[4], color: 'roja', dorsal: +m[3] });
  }
  [d.local, d.visitante].forEach(dobles);
  let pl = 0; const esta = (e, n) => [...e.titulares, ...e.suplentes].some(x => norm(x.nombre) === n); // en propia puerta: marca uno del otro equipo
  d.goles.forEach(g => { const L = g.local > pl, n = norm(g.nombre); pl = g.local; if (!esta(L ? d.local : d.visitante, n) && esta(L ? d.visitante : d.local, n)) g.clase = 'propia'; });
  const esc = mk ? [0, 1].map(k => { const c = mk.it[0].x + (mk.it[mk.it.length - 1].x + mk.it[mk.it.length - 1].w - mk.it[0].x) / 2 + (k ? 61 : -61); return escudo(lienzos[a], c - 29, mk.y - 32, 58); }) : [];
  return cierra(d, avisos, { l: {}, v: {}, el: esc[0] || null, ev: esc[1] || null });
}
function escudo(c, x, y, l) { // recorta el escudo y pasa a blanco el fondo gris punteado de la ficha
  if (!c) return null;
  try {
    const N = l * 2, g = c.getContext('2d').getImageData(Math.round(x * 2), Math.round(y * 2), N, N), p = g.data, v = new Uint8Array(N * N), q = [], gris = k => { const i = k * 4, a = Math.max(p[i], p[i + 1], p[i + 2]), b = Math.min(p[i], p[i + 1], p[i + 2]); return b > 185 && a - b < 12; };
    for (let k = 0; k < N; k++) q.push(k, N * (N - 1) + k, k * N, k * N + N - 1);
    while (q.length) { const k = q.pop(); if (v[k] || !gris(k)) continue; v[k] = 1; p[k * 4] = p[k * 4 + 1] = p[k * 4 + 2] = 255; const X = k % N; if (X) q.push(k - 1); if (X < N - 1) q.push(k + 1); if (k >= N) q.push(k - N); if (k < N * (N - 1)) q.push(k + N); }
    const o = document.createElement('canvas'); o.width = o.height = N; o.getContext('2d').putImageData(g, 0, 0); return o.toDataURL('image/jpeg', .85);
  } catch (e) { return null; }
}
const claveActa = d => [d.fecha || 'sin-fecha' + (d.jornada || ''), claveEquipo(d.local.nombre), claveEquipo(d.visitante.nombre)].join('|').slice(0, 160);

function lineas(it) {
  const out = [];
  it.slice().sort((a, b) => a.Y - b.Y || a.x - b.x).forEach(i => { let l = out.find(o => Math.abs(o.Y - i.Y) < 3); if (!l) out.push(l = { Y: i.Y, y: i.y, p: i.p, it: [] }); l.it.push(i); });
  out.forEach(l => { l.it.sort((a, b) => a.x - b.x); l.x = l.it[0].x; l.txt = l.it.reduce((t, i, k) => t + (k && i.x - (l.it[k - 1].x + l.it[k - 1].w) > 1 ? ' ' : '') + i.s.replace(PUA, ''), '').replace(/\s+/g, ' ').trim(); });
  return out.sort((a, b) => a.Y - b.Y).filter(l => l.txt);
}
function cabecera(items, c1, y0, lienzos, avisos) {
  const todo = lineas(items).map(l => l.txt).join(' | '), L1 = lineas(c1), d = {};
  const f = todo.match(/(\d\d)[-/](\d\d)[-/](\d{4})/); d.fecha = f ? `${f[3]}-${f[2]}-${f[1]}` : null;
  const j = todo.match(/Jornada\s+(\d+)/i); d.jornada = j ? +j[1] : null;
  const arriba = lineas(items).filter(l => l.Y < y0 && l.Y > y0 - 150 && !/Ficha de Partido|Temporada/.test(l.txt)), com = arriba.find(l => l.x < 200 && l.Y < y0 - 55); d.competicion = com ? com.txt : null;
  const ia = L1.findIndex(l => /^[ÁA]rbitros/.test(l.txt)), ig = L1.findIndex(l => l.txt === 'Goles');
  const mk = L1.slice(0, ia < 0 ? undefined : ia).find(l => /(^|\s)\d+\s*-\s*\d+($|\s)/.test(l.txt) && l.Y > y0 - 60), r = mk && mk.txt.match(/(\d+)\s*-\s*(\d+)/);
  if (r) { d.goles_local = +r[1]; d.goles_visitante = +r[2]; const q = mk.it.filter(i => /[\d-]/.test(i.s)); d.marcador = { x: q[0].x, w: q[q.length - 1].x + q[q.length - 1].w - q[0].x, y: mk.y, Y: mk.Y, p: mk.p }; } else avisos.push('No se lee el resultado.');
  d.goles = [];
  if (ig >= 0) for (const l of L1.slice(ig + 1)) {
    if (/Penalti|^Estadio|^Ciudad/.test(l.txt) || /^Gol\b/.test(l.txt)) break;
    const g = l.txt.match(/^(\d+)\s*-\s*(\d+)\s*(.*)$/), m = l.txt.match(MIN);
    if (g) { const b = l.it.find(i => /[\ue000-\uf8ff⚽]/.test(i.s)) || { x: l.x, w: 10 }; d.goles.push({ local: +g[1], visitante: +g[2], minuto: m ? +m[1] : null, nombre: g[3].replace(MIN, '').trim(), clase: colorBalon(lienzos[l.p], b.x, l.y, b.w || 10) }); }
    else if (d.goles.length) { const u = d.goles[d.goles.length - 1]; if (u.minuto === null && m) u.minuto = +m[1]; u.nombre = (u.nombre + ' ' + l.txt.replace(MIN, '')).trim(); }
  }
  const es = L1.find(l => /^Estadio/.test(l.txt)); d.estadio = es ? es.txt.replace(/^Estadio:?\s*/, '') : null;
  return d;
}
function pixeles(c, x, y, w, h) { try { return c.getContext('2d').getImageData(Math.max(0, x * 2), Math.max(0, y * 2), w * 2, h * 2).data; } catch (e) { return []; } }
function colorBalon(c, x, y, w) { let v = 0, a = 0, r = 0; const p = pixeles(c, x, y - 11, w + 2, 14); for (let i = 0; i < p.length; i += 4) { const [R, G, B] = [p[i], p[i + 1], p[i + 2]]; if (Math.max(R, G, B) - Math.min(R, G, B) < 70) continue; if (B > R && B >= G) a++; else if (R > G && R > B) r++; else v++; } return a > v && a > r ? 'penalti' : r > v && r > a ? 'propia' : 'normal'; }
function colorTarjeta(c, x, y, sube = 13, alto = 18) { let am = 0, ro = 0; const p = pixeles(c, x, y - sube, 20, alto); for (let i = 0; i < p.length; i += 4) { const [R, G, B] = [p[i], p[i + 1], p[i + 2]]; if (R > 170 && G > 130 && B < 120) am++; else if (R > 150 && G < 90 && B < 110) ro++; } return ro > 12 ? 'roja' : 'amarilla'; }
function equipo(it, lienzos, avisos, rfef) {
  const L = lineas(it), ix = re => { const k = L.findIndex(l => re.test(l.txt)); return k < 0 ? L.length : k; };
  const a = ix(/^Titulares$/i), b = ix(/^Suplentes$/i), c = ix(/^Cuerpo T/i), s = ix(/^Sustituciones/i), t = ix(/^Tarjetas/i), fin = (...q) => Math.min(...q.filter(x => x > -1));
  const e = { nombre: L.slice(0, a).filter(l => l.Y > L[a].Y - 62).map(l => l.txt).join(' ') };
  const plantel = (i, f) => {
    const f0 = [], z = L.slice(i + 1, f); // cada nombre va con el dorsal que tiene más cerca en altura
    z.forEach(l => { const q = l.it[0]; if (/^\d{1,2}$/.test(q.s.trim())) f0.push({ dorsal: +q.s, Y: l.Y, partes: [] }); });
    z.forEach(l => l.it.forEach((q, k) => { const x = q.s.replace(PUA, '').trim(); if (!x || !k && /^\d{1,2}$/.test(x)) return; const n = f0.slice().sort((m, o) => Math.abs(m.Y - l.Y) - Math.abs(o.Y - l.Y))[0]; if (n && Math.abs(n.Y - l.Y) < 22) { n.partes.push(q); n.nx = Math.min(n.nx || 9999, q.x); n.y = n.y || L.find(o => o.Y === n.Y).y; n.p = L.find(o => o.Y === n.Y).p; } }));
    return f0.filter(n => n.partes.length).map(n => ({ dorsal: n.dorsal, nombre: n.partes.sort((m, o) => m.Y - o.Y || m.x - o.x).map(q => q.s.trim()).join(' '), pos: { x: n.nx, y: n.y, p: n.p } }));
  };
  e.titulares = plantel(a, b); e.suplentes = plantel(b, fin(c, s, t));
  const jc = L.slice(s + 1, t > s ? t : undefined).map(l => l.txt).join(' '); e.cambios = [];
  const re = rfef ? /(\d{1,2}) [^\d(]+ (\d{1,2}) [^\d(]+\(\s*(\d{1,3})\s*'?\s*(?:\+\s*\d+)?\s*'?\s*\)/g : /(\d{1,2}) [^\d(]+ (\d{1,2}) \(\s*(\d{1,3})\s*'?\s*(?:\+\s*\d+)?\s*'?\s*\)/g;
  for (const m of jc.matchAll(re)) e.cambios.push({ entra: +m[1], sale: +m[2], minuto: +m[3] });
  const nMin = (jc.match(new RegExp(MIN.source, 'g')) || []).length; if (nMin !== e.cambios.length) avisos.push(`${e.nombre}: hay ${nMin} cambios y se leen ${e.cambios.length}.`);
  e.tarjetas = [];
  L.slice(t + 1).forEach(l => { const m = l.txt.match(MIN); if (m) e.tarjetas.push({ minuto: +m[1], nombre: l.txt.replace(MIN, '').trim(), color: rfef ? colorTarjeta(lienzos[l.p], l.x - 20, l.y, 7, 9) : colorTarjeta(lienzos[l.p], l.x - 21, l.y) }); else if (e.tarjetas.length && /^[\p{L} ,.'’\-ªº]+$/u.test(l.txt)) { const u = e.tarjetas[e.tarjetas.length - 1]; if (/,$/.test(u.nombre) || !u.nombre.includes(',')) u.nombre += ' ' + l.txt; } });
  ligarTarjetas(e); return e;
}
function ligarTarjetas(e) { const pl = [...e.titulares, ...e.suplentes]; e.tarjetas.forEach(t => { if (t.dorsal != null) return; const n = norm(t.nombre), j = pl.find(p => norm(p.nombre) === n) || pl.find(p => parecido(norm(p.nombre), n) <= 2); t.dorsal = j ? j.dorsal : null; }); } // sin dorsal: es del cuerpo técnico
// La ficha de la RFEF pinta la segunda amarilla como amarilla: el jugador se va igual
function dobles(e) { const n = {}; e.tarjetas.forEach(t => { if (t.dorsal == null || t.color !== 'amarilla') return; n[t.dorsal] = (n[t.dorsal] || 0) + 1; if (n[t.dorsal] === 2 && !e.tarjetas.some(x => x.dorsal === t.dorsal && x.color === 'roja')) t.color = 'roja'; }); }
function comprobar(d, avisos) {
  [d.local, d.visitante].forEach(e => {
    if (e.titulares.length !== 11) avisos.push(`${e.nombre}: se leen ${e.titulares.length} titulares.`);
    const en = new Set(e.titulares.map(j => j.dorsal)), ban = new Set(e.suplentes.map(j => j.dorsal));
    e.cambios.slice().sort((a, b) => a.minuto - b.minuto).forEach(c => { if (!en.has(c.sale) || !ban.has(c.entra)) avisos.push(`${e.nombre}: no cuadra el cambio del ${c.minuto}' (entra el ${c.entra}, sale el ${c.sale}).`); en.delete(c.sale); en.add(c.entra); });
  });
  const u = d.goles[d.goles.length - 1];
  if (d.goles_local != null && (d.goles_local + d.goles_visitante !== d.goles.length || u && (u.local !== d.goles_local || u.visitante !== d.goles_visitante))) avisos.push('Los goles no cuadran con el resultado.');
}
function recorte(c, x, y, w, h, ancho, png) { if (!c) return null; try { const o = document.createElement('canvas'); o.width = ancho; o.height = Math.round(ancho * h / w); const g = o.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, o.width, o.height); g.drawImage(c, x * 2, y * 2, w * 2, h * 2, 0, 0, o.width, o.height); return o.toDataURL('image/jpeg', png ? .85 : .8); } catch (e) { return null; } }
function fotos(e, L) { const f = {}; [...e.titulares, ...e.suplentes].forEach(j => { if (j.pos && j.pos.y != null) { const r = recorte(L[j.pos.p], j.pos.x - 40.5, j.pos.y - 20.5, 26, 33, 72); if (r) f[j.dorsal] = r; } }); return f; }

/* ---------- 3. Pantallazos ---------- */
async function aJpeg(fuente) { // imagen lista para enviar; las capturas pequeñas se amplían para que los números se lean mejor
  let img = fuente, w, h, url;
  if (fuente instanceof Blob) { url = URL.createObjectURL(fuente); img = new Image(); await new Promise((a, b) => { img.onload = a; img.onerror = () => b(new Error('imagen')); img.src = url; }); w = img.naturalWidth; h = img.naturalHeight; } else { w = img.width; h = img.height; }
  const k = Math.min(1800 / Math.max(w, h), Math.max(w, h) < 1300 ? 2 : 1), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height); if (url) URL.revokeObjectURL(url);
  // 15 pantallazos tienen que caber en un solo envío: cada uno se queda por debajo de 1.000.000 de caracteres
  let q = .86, b64 = c.toDataURL('image/jpeg', q).split(',')[1];
  while (b64.length > 1e6 && q > .45) { q -= .1; b64 = c.toDataURL('image/jpeg', q).split(',')[1]; }
  if (b64.length > 1e6) { const m = document.createElement('canvas'); m.width = Math.round(c.width * .6); m.height = Math.round(c.height * .6); m.getContext('2d').drawImage(c, 0, 0, m.width, m.height); b64 = m.toDataURL('image/jpeg', .6).split(',')[1]; }
  return { b64, w, h };
}
async function paginasAImagen(r) { const out = []; for (const [k, p] of r.pags.slice(0, 2).entries()) { if (k) { const t = (await p.getTextContent()).items.map(i => i.str).join(' '); if (t.trim().length > 40 && !/titulares|suplentes|sustituciones|goles|alineaci|clasificaci|plantilla/i.test(t)) continue; } /* la hoja de incidencias no trae nada que leer */ const v = p.getViewport({ scale: 2 }), c = document.createElement('canvas'); c.width = v.width; c.height = v.height; await p.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; out.push(await aJpeg(c)); } return out; }
function actaDeLectura(a) { // la misma forma que un acta en PDF
  const d = JSON.parse(JSON.stringify(a)), avisos = []; d.origen = 'imagen';
  [d.local, d.visitante].forEach(e => { ['titulares', 'suplentes'].forEach(k => e[k] = e[k].filter(j => j.dorsal != null)); e.cambios = e.cambios.filter(c => c.entra != null && c.sale != null); ligarTarjetas(e); dobles(e); });
  comprobar(d, avisos); d.avisos = avisos; return { clave: claveActa(d), datos: d, fotos: {} };
}

/* ---------- 4. Los números del rival ---------- */
function analizar(actas, rival, dur = 90, clasif) {
  const A = actas.filter(a => mismoEquipo(a.datos.local.nombre, rival) || mismoEquipo(a.datos.visitante.nombre, rival)).sort((a, b) => (a.datos.fecha || '').localeCompare(b.datos.fecha || '') || (a.datos.jornada || 0) - (b.datos.jornada || 0));
  const J = new Map(), partidos = [], avisos = [], conocidos = [];
  A.forEach(a => { if (a.datos.origen !== 'pdf') return; const e = mismoEquipo(a.datos.local.nombre, rival) ? a.datos.local : a.datos.visitante; [...e.titulares, ...e.suplentes].forEach(j => { const n = norm(j.nombre); if (!conocidos.includes(n)) conocidos.push(n); }); });
  const quien = (j, img) => { let n = norm(j.nombre); if (img && !conocidos.includes(n)) { const c = conocidos.find(k => parecido(k, n) <= 2); if (c) n = c; } return n; };
  A.forEach((a, i) => {
    const d = a.datos, casa = mismoEquipo(d.local.nombre, rival), e = casa ? d.local : d.visitante, o = casa ? d.visitante : d.local, F = (casa ? a.fotos.l : a.fotos.v) || {}, img = d.origen !== 'pdf';
    const ids = {}; [...e.titulares, ...e.suplentes].forEach(j => {
      const id = quien(j, img); ids[j.dorsal] = id;
      if (!J.has(id)) J.set(id, { id, nombre: j.nombre, dorsal: j.dorsal, foto: null, min: {}, tit: [], entra: 0, sale: 0, goles: 0, penaltis: 0, golesSup: 0, am: 0, ro: 0, gol: {}, tar: {} });
      const q = J.get(id); if (img && q.dorsal !== j.dorsal && Object.keys(q.min).length) avisos.push({ i, texto: `${nombreBonito(q.nombre)} sale con el ${j.dorsal} en una captura y con el ${q.dorsal} en las demás.` }); else q.dorsal = j.dorsal;
      if (!img) q.nombre = j.nombre; if (F[j.dorsal]) q.foto = F[j.dorsal]; q.min[i] = 0;
    });
    const desde = {}, tit = e.titulares.map(j => ids[j.dorsal]), M = m => Math.min(dur, m === dur / 2 + 1 ? dur / 2 : m); tit.forEach(x => { desde[x] = 0; J.get(x).tit.push(i); });
    const fuera = (x, m) => { if (x in desde) { J.get(x).min[i] += Math.max(0, M(m) - desde[x]); delete desde[x]; } };
    const ev = e.cambios.map(c => ({ m: c.minuto, c })).concat(e.tarjetas.filter(t => t.color === 'roja' && t.dorsal != null).map(t => ({ m: t.minuto, r: t }))).sort((x, y) => x.m - y.m);
    ev.forEach(({ m, c, r }) => { if (r) return fuera(ids[r.dorsal], m); const en = ids[c.entra], sa = ids[c.sale]; if (sa) { fuera(sa, m); J.get(sa).sale++; } if (en) { desde[en] = M(m); J.get(en).entra++; } });
    Object.keys(desde).forEach(x => fuera(x, dur));
    let pr = 0; const todos = [...e.titulares, ...e.suplentes], goles = d.goles.map(g => {
      const mios = casa ? g.local : g.visitante, mio = mios > pr; pr = mios; let id = null;
      if (mio && g.clase !== 'propia') { const n = norm(g.nombre), j = todos.find(p => norm(p.nombre) === n) || todos.find(p => parecido(norm(p.nombre), n) <= 2); if (j) { id = ids[j.dorsal]; const q = J.get(id); q.goles++; if (g.clase === 'penalti') q.penaltis++; if (!tit.includes(id)) q.golesSup++; q.gol[i] = (q.gol[i] || 0) + 1; } }
      return { m: g.minuto, mio, id, clase: g.clase, a: mios, b: casa ? g.visitante : g.local };
    });
    const tarjetas = e.tarjetas.map(t => ({ m: t.minuto, color: t.color, id: t.dorsal != null ? ids[t.dorsal] : null })); tarjetas.forEach(t => { if (t.id) { const q = J.get(t.id); q[t.color === 'roja' ? 'ro' : 'am']++; (q.tar[i] = q.tar[i] || []).push(t.color); } });
    const gf = casa ? d.goles_local : d.goles_visitante, gc = casa ? d.goles_visitante : d.goles_local;
    partidos.push({ i, j: d.jornada, fecha: d.fecha, casa, contra: o.nombre, gf, gc, local: d.goles_local, visitante: d.goles_visitante, res: gf > gc ? 'V' : gf < gc ? 'D' : 'E', escudo: casa ? a.fotos.ev : a.fotos.el, mio: casa ? a.fotos.el : a.fotos.ev, goles, tarjetas, cambios: e.cambios.map(c => ({ m: c.minuto, entra: ids[c.entra], sale: ids[c.sale] })).filter(c => c.entra && c.sale), once: tit, portero: tit[0], competicion: d.competicion, estadio: casa ? d.estadio : null, sinPen: !!d.sin_penaltis });
  });
  const L = [...J.values()]; L.forEach(q => { q.total = Object.values(q.min).reduce((x, y) => x + y, 0); q.pj = Object.values(q.min).filter(Boolean).length; q.conv = Object.keys(q.min).length; });
  L.sort((a, b) => b.total - a.total || b.conv - a.conv); const us = new Set(); L.forEach((q, k) => { q.n = us.has(q.dorsal) ? 100 + k : q.dorsal; us.add(q.n); });
  const cl = (clasif || []).find(c => mismoEquipo(c.equipo, rival)) || null;
  return { rival, dur, partidos, jugadores: L, avisos, clasif: cl, escudo: (partidos.slice().reverse().find(p => p.mio) || {}).mio || null };
}
const cuenta = ps => ({ v: ps.filter(p => p.res === 'V').length, e: ps.filter(p => p.res === 'E').length, d: ps.filter(p => p.res === 'D').length, gf: ps.reduce((a, p) => a + p.gf, 0), gc: ps.reduce((a, p) => a + p.gc, 0), pj: ps.length });
const tramos = dur => Array.from({ length: 6 }, (_, k) => [Math.round(dur / 6 * k) + 1, Math.round(dur / 6 * (k + 1))]);
const primero = p => (p.goles.length ? (p.goles[0].mio ? 'marca' : 'encaja') : 'nadie');
function resumen(R) { // todo lo que se puede afirmar con las actas; lo usan el informe y sus claves
  const P = R.partidos, T = tramos(R.dur), en = (mio, [a, b], k) => P.reduce((s, p) => s + p.goles.filter(g => g.mio === mio && g.m >= a && (g.m <= b || k === 5)).length, 0);
  const primerCambio = P.filter(p => p.cambios.length).map(p => Math.min(...p.cambios.map(c => c.m))), once = P.map(p => new Set(p.once));
  return { total: cuenta(P), casa: cuenta(P.filter(p => p.casa)), fuera: cuenta(P.filter(p => !p.casa)), ult5: cuenta(P.slice(-5)), tramos: T.map((t, k) => ({ de: t[0], a: t[1], f: en(true, t, k), c: en(false, t, k) })),
    marca: cuenta(P.filter(p => primero(p) === 'marca')), encaja: cuenta(P.filter(p => primero(p) === 'encaja')), cero: P.filter(p => p.gc === 0), sinMarcar: P.filter(p => p.gf === 0),
    penF: P.reduce((s, p) => s + p.goles.filter(g => g.mio && g.clase === 'penalti').length, 0), penC: P.reduce((s, p) => s + p.goles.filter(g => !g.mio && g.clase === 'penalti').length, 0),
    sinPen: P.some(p => p.sinPen), golesSup: R.jugadores.reduce((s, q) => s + q.golesSup, 0), am: P.reduce((s, p) => s + p.tarjetas.filter(t => t.color === 'amarilla' && t.id).length, 0), ro: P.reduce((s, p) => s + p.tarjetas.filter(t => t.color === 'roja' && t.id).length, 0),
    cambios: P.reduce((s, p) => s + p.cambios.length, 0), primerCambio: primerCambio.length ? Math.round(primerCambio.reduce((a, b) => a + b, 0) / primerCambio.length) : null,
    fijos: R.jugadores.filter(q => q.tit.length === P.length), novedades: once.length > 1 ? { entran: P[P.length - 1].once.filter(x => !once[once.length - 2].has(x)), salen: P[P.length - 2].once.filter(x => !once[once.length - 1].has(x)) } : null };
}
function hechos(R) { // lo que se manda a redactar: números y dorsales, sin nombres de jugadores
  const S = resumen(R), N = R.partidos.length, id = {}; R.jugadores.forEach(q => id[q.id] = q.n); const t = c => `${c.v} ganados, ${c.e} empatados, ${c.d} perdidos, ${c.gf} a favor, ${c.gc} en contra`;
  return { partidos_analizados: N, duracion: R.dur, balance: t(S.total), en_casa: t(S.casa), fuera: t(S.fuera), ultimos_5: t(S.ult5), si_marca_primero: t(S.marca), si_encaja_primero: t(S.encaja), porterias_a_cero: S.cero.length, partidos_sin_marcar: S.sinMarcar.length, ...(S.sinPen ? {} : { penaltis_a_favor: S.penF, penaltis_en_contra: S.penC }), goles_de_suplentes: S.golesSup, amarillas: S.am, rojas: S.ro, cambios_total: S.cambios, minuto_medio_primer_cambio: S.primerCambio,
    goles_por_tramo: S.tramos.map(x => `${x.de}-${x.a}: ${x.f} a favor, ${x.c} en contra`), clasificacion: R.clasif ? { puesto: R.clasif.puesto, puntos: R.clasif.puntos, jugados: R.clasif.jugados } : null,
    partidos: R.partidos.map((p, k) => ({ n: k + 1, jornada: p.j, donde: p.casa ? 'casa' : 'fuera', marcador_del_rival: `${p.gf}-${p.gc}`, goles: p.goles.map(g => `${g.m}' ${g.mio ? 'a favor' : 'en contra'}${g.id ? ` {${id[g.id]}}` : ''}${g.clase !== 'normal' ? ' de ' + (g.clase === 'penalti' ? 'penalti' : 'propia puerta') : ''} (${g.a}-${g.b})`), cambios: p.cambios.map(c => `${c.m}' entra {${id[c.entra]}} por {${id[c.sale]}}`), once: p.once.map(x => id[x]) })),
    jugadores: R.jugadores.filter(q => q.total || q.conv > 1).map(q => ({ dorsal: q.n, minutos: q.total, jugados: q.pj, titular: q.tit.length, convocado: q.conv, entra: q.entra, sustituido: q.sale, goles: q.goles, ...(S.sinPen ? {} : { de_penalti: q.penaltis }), amarillas: q.am, rojas: q.ro, minutos_ultimos_3: R.partidos.slice(-3).map(p => q.min[p.i] ?? null) })) };
}
window.rdLector = { leerPdf, aJpeg, paginasAImagen, actaDeLectura, analizar, resumen, hechos, tramos, norm, claveEquipo, mismoEquipo, nombreBonito, nombreCorto, parecido, claveActa };
})();
