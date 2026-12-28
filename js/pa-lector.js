// ========== PA-LECTOR.JS — GPS de nuestro partido: lee los archivos y calcula fases, picos, mapas y medias ==========
// Todo pasa en el navegador y no gasta créditos. Los formatos de GPS son los de js/club-mode/cm-prepfisica-gps.js
// (Excel y CSV) y cm-prepfisica-raw.js (JSON en bruto): si allí se añade una marca, aquí también entra.
// Lo usan js/partido-datos.js (pantalla) y js/pa-informe.js (informe).
(function () {
'use strict';
const NUDOS = 1.852, COLS = 42, FILAS = 28, RAPIDA = 19, MEDIA = 14;
const sum = a => a.reduce((x, y) => x + y, 0), med = a => (a.length ? sum(a) / a.length : null), red = (x, d = 0) => (x == null || !isFinite(x) ? null : Math.round(x * 10 ** d) / 10 ** d), num = v => (v == null || v === '' || !isFinite(+v) ? null : +v);
const mediana = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/* ---------- 1. Archivos ---------- */
// Excel o CSV de GPS -> { filas, fecha, titulo, formato }. Si la marca no está preparada, el error lleva sinMarca
async function leerTabla(f) {
  const b = await f.arrayBuffer();
  if (!/\.(xlsx|xls)$/i.test(f.name)) return cmPfDevParsear(cmPfDevDecodificar(b), f.name);
  await cmPfDevCargarXlsx(); const w = XLSX.read(new Uint8Array(b), { type: 'array' }), hojas = w.SheetNames.map(n => ({ nombre: n, rows: XLSX.utils.sheet_to_json(w.Sheets[n], { header: 1, defval: null }) }));
  if (cmPfDevEsExcelDispositivo(hojas)) return { ...cmPfDevParsearDispositivoExcel(hojas, f.name), formato: 'dispositivo_xlsx' };
  const e = cmPfDevParsearSoccerlabExcel(hojas, f.name); return { ...e[0], eventos: e, formato: 'soccerlab_xlsx' };
}
// JSON o CSV en bruto -> el análisis de siempre (viejo) y los puntos con su hora, para cortar el partido
async function leerCrudo(f) {
  let data; try { data = cmPfRawDatos(await f.text()); } catch (e) { if (e instanceof SyntaxError) throw cmPfDevSinMarca('No es un JSON de GPS'); throw e; }
  const viejo = cmPfRawProcesar(data), g = data.map(d => d && d.gnss).filter(g => g && g.latitude !== '' && g.latitude != null && g.longitude !== '' && g.longitude != null && isFinite(parseFloat(g.timestamp)));
  const n = g.length, p = { n, t: new Float64Array(n), la: new Float64Array(n), lo: new Float64Array(n), v: new Float32Array(n) };
  g.forEach((x, i) => { let t = parseFloat(x.timestamp); if (t > 1e12) t /= 1000; p.t[i] = t; p.la[i] = parseFloat(x.latitude); p.lo[i] = parseFloat(x.longitude); p.v[i] = parseFloat(x.speed || 0) * NUDOS; });
  const t0 = p.t[0], reloj = t0 > 1e9; return { viejo, p, fecha: reloj ? new Date(t0 * 1000).toISOString().slice(0, 10) : null, reloj };
}

/* ---------- 2. Cuándo empieza y acaba cada parte ---------- */
// Se mira el ritmo de los que juegan (el 30 % que más corre deja fuera a los suplentes) cada 10 segundos: el descanso es el parón largo, y el inicio, el salto de andar a jugar
// real: dur es lo que de verdad duró el partido, según la tabla del GPS, y las horas se ajustan a ello
function partes(L, dur = 94, real = false) {
  const T0 = Math.min(...L.map(x => x.p.t[0])), T1 = Math.max(...L.map(x => x.p.t[x.p.n - 1])); if (T1 - T0 > 6 * 3600) return null; // relojes distintos: no se pueden juntar
  const N = Math.ceil((T1 - T0) / 10) + 1, S = L.map(({ p }) => { const a = new Float32Array(N).fill(-1); for (let i = 0; i < p.n; i++) { const k = Math.floor((p.t[i] - T0) / 10); if (a[k] < 0) a[k] = 0; a[k] += paso(p, i); } return a; });
  const A = Array.from({ length: N }, (_, k) => { const v = S.map(a => a[k]).filter(x => x >= 0); return v.length ? v.sort((x, y) => x - y)[Math.floor(v.length * .7)] * 6 : 0; }), ac = [0]; A.forEach(v => ac.push(ac[ac.length - 1] + v));
  const m = (a, b) => { a = Math.max(0, Math.round(a)); b = Math.min(N, Math.round(b)); return b > a ? (ac[b] - ac[a]) / (b - a) : 0; }, liso = k => m(k - 3, k + 3), min = 6, ref = A.slice().sort((a, b) => a - b)[N >> 1]; // ref: el ritmo normal de este partido, que en un infantil no es el de un profesional
  let ini = -1, par = null; for (let k = 0; k <= N; k++) { const bajo = k < N && liso(k) < ref * .5; if (bajo && ini < 0) ini = k; if (!bajo && ini >= 0) { const l = k - ini; if (l >= 5 * min && ini > 18 * min && m(k + 2 * min, k + 15 * min) > ref * .65 && (!par || l > par[1] - par[0])) par = [ini, k]; ini = -1; } }
  const mejor = (a, b, f) => { let v = -1e9, r = a; for (let k = Math.max(0, Math.round(a)); k <= Math.min(N, b); k++) { const x = f(k); if (x > v) { v = x; r = k; } } return r; };
  const sube = (a, b) => mejor(a, b, k => m(k, k + 3 * min) - m(k - 1.5 * min, k)), baja = (a, b) => mejor(a, b, k => m(k - 2 * min, k) - m(k, k + 1.5 * min));
  let f1, i2, seguro = !!par; if (par) { f1 = baja(par[0] - 2 * min, par[0] + min); i2 = sube(par[1] - min, par[1] + 7 * min); } else { const c = mejor(0, N, k => m(k, k + 5 * min) - m(k - 2 * min, k)); f1 = c + dur / 2 * min; i2 = f1 + 15 * min; }
  let i1 = sube(f1 - (dur / 2 + 6) * min, f1 - (dur / 2 - 5) * min); let f2 = baja(i2 + (dur - (f1 - i1) / min - 6) * min, i2 + (dur - (f1 - i1) / min + 6) * min);
  if (f1 - i1 < 15 * min || f2 - i2 < 15 * min) seguro = false;
  // Salir del vestuario y calentar puede parecer el inicio. Sabiendo lo que duró, de los trozos que suman ese tiempo valen los que más se corrió
  const D = Math.round(dur * min), sobra = f1 - i1 + f2 - i2 - D;
  if (real && par && seguro && sobra && Math.abs(sobra) <= 6 * min) {
    const V = 4 * min, mejorDe = (a, b, desde, hasta) => { const o = new Map(); for (let x = Math.max(desde, a - V); x <= a + V; x++) for (let y = Math.max(x + 15 * min, b - V); y <= Math.min(hasta, b + V); y++) { const d = ac[y] - ac[x], q = o.get(y - x); if (!q || d > q[0]) o.set(y - x, [d, x, y]); } return o; };
    const c = Math.round((par[0] + par[1]) / 2), A1 = mejorDe(i1, f1, 0, c), A2 = mejorDe(i2, f2, c, N); let m0 = null; A1.forEach((p, l) => { const q = A2.get(D - l); if (q && (!m0 || p[0] + q[0] > m0[0])) m0 = [p[0] + q[0], p, q]; });
    if (m0) { [, i1, f1] = m0[1]; [, i2, f2] = m0[2]; }
  }
  return { h: [T0 + i1 * 10, T0 + f1 * 10, T0 + i2 * 10, T0 + Math.max(f2, i2 + 60) * 10], T0, seguro };
}
const paso = (p, i) => { const d = i ? p.t[i] - p.t[i - 1] : .1; return p.v[i] / 3.6 * (d > 0 && d < 1 ? d : .1); };

/* ---------- 3. Un partido entero, jugador a jugador ---------- */
// Minutos del marcador (52’) a minuto seguido de juego: el añadido de la primera parte va entre medias
const minutos = h => [Math.max(1, Math.round((h[1] - h[0]) / 60)), Math.max(1, Math.round((h[3] - h[2]) / 60))];
const aIndice = (m, n1, n2, medio = 45) => (m <= medio ? Math.min(m, n1) : Math.min(n1 + m - medio, n1 + n2));
const etiqueta = (i, n1, medio = 45) => (i <= n1 ? i : medio + i - n1);
// L: [{ p, gr, en, sa }] con gr = 'def' | 'med' | 'ata' | 'por' y los minutos en que entra y sale (sa null = hasta el final)
function cortar(L, h, medio = 45) {
  const [n1, n2] = minutos(h), N = n1 + n2, dentro = t => (t >= h[0] && t < h[1] ? 0 : t >= h[2] && t < h[3] ? 1 : -1), idx = (t, q) => (q ? n1 + Math.min(n2 - 1, Math.floor((t - h[2]) / 60)) : Math.min(n1 - 1, Math.floor((t - h[0]) / 60)));
  // Ejes del campo, los mismos para todos
  let la0 = 0, lo0 = 0, c = 0; L.forEach(({ p }) => { for (let i = 0; i < p.n; i += 10) if (dentro(p.t[i]) >= 0) { la0 += p.la[i]; lo0 += p.lo[i]; c++; } }); if (c < 50) return null; la0 /= c; lo0 /= c;
  const mx = 111320 * Math.cos(la0 * Math.PI / 180), my = 110540; let xx = 0, yy = 0, xy = 0; L.forEach(({ p }) => { for (let i = 0; i < p.n; i += 10) if (dentro(p.t[i]) >= 0) { const x = (p.lo[i] - lo0) * mx, y = (p.la[i] - la0) * my; if (Math.abs(x) > 200 || Math.abs(y) > 200) continue; xx += x * x; yy += y * y; xy += x * y; } });
  const an = .5 * Math.atan2(2 * xy, xx - yy), ca = Math.cos(an), sa = Math.sin(an);
  L.forEach(l => { const p = l.p; l.x = new Float32Array(p.n); l.y = new Float32Array(p.n); for (let i = 0; i < p.n; i++) { const x = (p.lo[i] - lo0) * mx, y = (p.la[i] - la0) * my; l.x[i] = x * ca + y * sa; l.y[i] = -x * sa + y * ca; } });
  // Cuándo está cada uno en el campo
  L.forEach(l => { l.a = l.en ? aIndice(l.en, n1, n2, medio) : 0; l.b = l.sa == null ? N : aIndice(l.sa, n1, n2, medio); if (l.b <= l.a) l.b = Math.min(N, l.a + 1); });
  const juega = (l, t) => { const q = dentro(t); if (q < 0) return -1; const k = idx(t, q); return k >= l.a && k < l.b ? k : -1; };
  // Hacia dónde se ataca: los atacantes van por delante de los defensas. En la otra parte es al revés
  const media = (q, g) => med(L.filter(l => l.gr === g).map(l => { let s = 0, n = 0; for (let i = 0; i < l.p.n; i += 10) { const k = juega(l, l.p.t[i]); if (k >= 0 && (k >= n1 ? 1 : 0) === q) { s += l.x[i]; n++; } } return n > 60 ? s / n : null; }).filter(v => v != null));
  const dif = [0, 1].map(q => { const d = media(q, 'def'), a = media(q, 'ata') ?? media(q, 'med'); return d == null || a == null ? 0 : a - d; }), neto = dif[0] - dif[1], dir = Math.abs(neto) > 4 ? (neto > 0 ? 1 : -1) : 0, giro = q => (dir || 1) * (q ? -1 : 1);
  // Límites del campo con los puntos de todos
  const X = [], Y = []; L.forEach(l => { for (let i = 0; i < l.p.n; i += 7) { const k = juega(l, l.p.t[i]); if (k >= 0) { const g = giro(k >= n1 ? 1 : 0); X.push(l.x[i] * g); Y.push(l.y[i] * g); } } }); X.sort((a, b) => a - b); Y.sort((a, b) => a - b); const pc = (a, q) => a[Math.floor(q * (a.length - 1))], x1 = pc(X, .004), x2 = pc(X, .996), y1 = pc(Y, .004), y2 = pc(Y, .996); if (!(x2 - x1 > 20 && y2 - y1 > 15)) return null;
  const J = L.map(l => {
    const p = l.p, min = Array(N).fill(null), hs = Array(N).fill(null), seg = Array(N).fill(0), porSeg = [new Float32Array(n1 * 60 + 90), new Float32Array(n2 * 60 + 90)], mapa = new Array(COLS * FILAS).fill(0), ter = [0, 0, 0]; let dist = 0, hsr = 0, medi = 0, z1 = 0, z2 = 0, spr24 = 0, ade = 0, atr = 0, vmax = 0, spr = 0, en = 0, bajo = 0, rapidos = 0;
    for (let i = 0; i < p.n; i++) {
      const k = juega(l, p.t[i]); if (k < 0) { en = 0; continue; } const q = k >= n1 ? 1 : 0, d = paso(p, i), v = p.v[i], dt = i && p.t[i] - p.t[i - 1] < 1 ? p.t[i] - p.t[i - 1] : .1; if (v > 42) continue;
      seg[k] += dt; min[k] = (min[k] || 0) + d; if (hs[k] == null) hs[k] = 0; dist += d; const s = Math.floor(p.t[i] - (q ? h[2] : h[0])); if (s < porSeg[q].length) porSeg[q][s] += d;
      if (v >= RAPIDA) { hs[k] += d; hsr += d; const j = Math.min(p.n - 1, i + 3), o = Math.max(0, i - 3); if ((l.x[j] - l.x[o]) * giro(q) >= 0) ade += d; else atr += d; } else if (v >= MEDIA) medi += d; else if (v >= 7) z2 += d; else z1 += d; if (v >= 24) spr24 += d;
      rapidos = v > vmax ? rapidos + 1 : 0; if (rapidos >= 3) vmax = v; // un pico suelto del GPS no cuenta
      if (!en) { if (v >= 24) { en = p.t[i]; bajo = 0; } } else { bajo = v < 22 ? bajo + 1 : 0; if (bajo >= 5) { if (p.t[i] - en - .5 >= 1) spr++; en = 0; } }
      const g = giro(q), fx = (l.x[i] * g - x1) / (x2 - x1), fy = 1 - (l.y[i] * g - y1) / (y2 - y1); if (fx >= 0 && fx < 1 && fy >= 0 && fy < 1) { mapa[Math.floor(fy * FILAS) * COLS + Math.floor(fx * COLS)]++; ter[Math.floor(fx * 3)]++; }
    }
    const total = sum(seg) / 60; if (total < 1) return null; for (let k = 0; k < N; k++) if (min[k] != null) { if (seg[k] < 20) min[k] = hs[k] = null; else { hs[k] = red(hs[k] * 60 / seg[k], 1); min[k] = red(min[k] * 60 / seg[k]); } }
    // Picos móviles de 1, 3 y 5 minutos, sin cruzar el descanso
    const pic = {}; [1, 3, 5].forEach(w => { let b = 0, at = 0; porSeg.forEach((a, q) => { let s = 0; const W = w * 60, n = q ? n2 : n1; for (let i = 0; i < n * 60; i++) { s += a[i]; if (i >= W) s -= a[i - W]; if (i >= W - 1 && s > b) { b = s; at = (q ? n1 : 0) + Math.floor((i - W + 1) / 60); } } }); pic[w] = [red(b / w), etiqueta(at, n1, medio)]; });
    const T = sum(ter) || 1, r = { min, hs, pic, rep: min.filter(v => v != null && v >= pic[1][0] * .85).length, ade: red(ade), atr: red(atr), ter: ter.map(v => red(v * 100 / T)), mapa, a: l.a, b: l.b, mins: red(total, 1), dist: red(dist), hsr: red(hsr), media: red(medi), z: [red(z1), red(z2), red(medi), red(hsr)], spr24: red(spr24), spr, vmax: red(vmax, 1) };
    if (!dir) { r.ade = r.atr = r.ter = null; } return r;
  });
  return { v: 1, n1, n2, medio, dir: !!dir, h: h.map(t => Math.round(t)), J };
}

/* ---------- 4. Fases: se cortan con los goles y los cambios ---------- */
function fases(n1, n2, medio, ev) { // ev: [{ m, t }] minuto del marcador y texto corto
  const N = n1 + n2, out = [], parte = (a, b, q) => {
    const E = []; ev.filter(e => (e.m <= medio ? 0 : 1) === q).sort((x, y) => x.m - y.m).forEach(e => { const i = aIndice(e.m, n1, n2, medio), u = E[E.length - 1]; if (u && i - u.i < 5) { u.t.push(e.t); return; } E.push({ i, t: [e.t] }); });
    const C = [{ i: a, t: [] }]; E.forEach(e => { if (e.i - C[C.length - 1].i < 8 || b - e.i < 7) { C[C.length - 1].t.push(...e.t); return; } C.push(e); });
    C.forEach((c, k) => { const f = k + 1 < C.length ? C[k + 1].i : b, l = f - c.i, n = l > 24 ? Math.max(2, Math.round(l / 15)) : 1; for (let z = 0; z < n; z++) out.push({ a: c.i + Math.round(l * z / n), b: c.i + Math.round(l * (z + 1) / n), t: z ? [] : [...new Set(c.t)] }); });
  }; parte(0, n1, 0); parte(n1, N, 1);
  return out.map(f => ({ ...f, e: `${f.a >= n1 ? medio + f.a - n1 : f.a}’–${f.b === n1 ? medio + '’' : f.b === N ? 'final' : etiqueta(f.b, n1, medio) + '’'}` }));
}
// Media de un tramo para un jugador: [m/min, carrera rápida por minuto]; null si casi no estuvo
function tramo(p, a, b) { if (!p.min) return null; const v = [], q = []; for (let i = a; i < b; i++) if (p.min[i] != null) { v.push(p.min[i]); q.push(p.hs[i] || 0); } return v.length >= Math.min(5, (b - a) / 2) ? [med(v), med(q)] : null; }

/* ---------- 5. Filas de Preparación Física ---------- */
// Un registro de cm_pf_gps_player_data -> los números del informe
function deFila(f) {
  const m = num(f.duration_min), e = f.extra_metrics || {}; if (!m || !num(f.total_distance_m)) return null; const x90 = v => (num(v) == null ? null : num(v) * 90 / m), xm = v => (num(v) == null ? null : num(v) / m);
  return { mins: m, dist: +f.total_distance_m, mm: f.total_distance_m / m, hsr: num(f.hsr_distance_m), hm: xm(f.hsr_distance_m), cm: xm(f.z3_distance_m), spr: num(f.sprint_count), spr90: x90(f.sprint_count), vmax: num(f.max_speed_kmh), ac: x90(f.accel_count), fr: x90(f.decel_count), z: [f.z1_distance_m, f.z2_distance_m, f.z3_distance_m].every(v => num(v) != null) ? [+f.z1_distance_m, +f.z2_distance_m, +f.z3_distance_m, Math.max(0, f.total_distance_m - f.z1_distance_m - f.z2_distance_m - f.z3_distance_m)] : null, crudo: e.raw || null };
}
const media = (l, k) => med(l.map(p => p[k]).filter(v => v != null));
// Solo se comparan entre sí los que juegan casi todo el partido
const completos = l => { const M = Math.max(0, ...l.map(p => p.mins)); return l.filter(p => p.mins >= M * .9); };
function equipo(l) { const c = completos(l); return { n: c.length, mm: media(c, 'mm'), hm: media(c, 'hm'), spr90: media(c, 'spr90'), vmax: Math.max(0, ...l.map(p => p.vmax || 0)) || null }; }
const GRUPO = pos => { const p = String(pos || '').toLowerCase(); return /porter/.test(p) ? 'por' : /lateral|central|defensa|carril/.test(p) ? 'def' : /extremo|delanter|punta(?!.*media)|atacante/.test(p) && !/mediapunta/.test(p) ? 'ata' : /medio|interior|mediapunta|pivote|centrocamp|volante|mc/.test(p) ? 'med' : ''; };
const CORTO = { por: 'POR', def: 'DEF', med: 'MED', ata: 'ATA' };
function puesto(pos) { const p = String(pos || '').toLowerCase(), l = /derech|dcho/.test(p) ? 'D' : /izq|izdo/.test(p) ? 'I' : ''; return /lateral|carril/.test(p) ? 'L' + l : /central/.test(p) ? 'DFC' : /extremo|^ext/.test(p) ? 'EXT' : /mediapunta/.test(p) ? 'MP' : /mediocentro|pivote/.test(p) ? 'MC' : /delanter|punta/.test(p) ? 'DEL' : CORTO[GRUPO(pos)] || ''; }

// ¿Es un CSV con los puntos en bruto, y no una tabla de jugadores? Basta con mirar la primera línea
const esCrudo = async f => /\.(csv|txt|tsv)$/i.test(f.name) && cmPfRawEsCsv(await f.slice(0, 2000).text());

window.paLector = { leerTabla, leerCrudo, esCrudo, partes, cortar, fases, tramo, deFila, equipo, completos, media, med, mediana, red, num, minutos, aIndice, etiqueta, GRUPO, puesto, COLS, FILAS };
})();
