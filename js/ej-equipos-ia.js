// ========== EJ-EQUIPOS-IA.JS — Equipos automáticos de una tarea según el puesto de cada jugador ==========
// Todo se calcula aquí, en el navegador: los nombres de los jugadores no salen nunca.
// Tareas con portería de verdad: cada jugador va al hueco del dibujo más parecido a su puesto (principal o secundario).
// Rondos, posesiones y porterías pequeñas: equipos equilibrados, con defensas, medios y atacantes repartidos.
// Devuelve lo mismo que guarda equipos-ejercicio.js: { series: [{ nombre, equipos: [{ nombre, jugadores }], comodines }] }
(function () {
'use strict';
// Puesto -> [altura: 0 portería propia, 1 portería rival; lado: -1 izquierda, 1 derecha]
const P = { LD: [.25, .8], LI: [.25, -.8], CAD: [.35, .9], CAI: [.35, -.9], DCC: [.16, 0], DFC: [.16, 0], DCD: [.16, .3], DCI: [.16, -.3], PIV: [.36, 0], MC: [.47, 0], MCD: [.47, .3], MCI: [.47, -.3], MD: [.55, .8], MI: [.55, -.8], ID: [.58, .4], II: [.58, -.4], MP: [.68, 0], MPC: [.68, 0], MPD: [.68, .4], MPI: [.68, -.4], ED: [.82, .85], EI: [.82, -.85], DC: [.92, 0] };
const linea = c => (!P[c] ? 'med' : P[c][0] < .36 ? 'def' : P[c][0] < .7 ? 'med' : 'ata'), NOMBRE = { def: 'defensa', med: 'centrocampista', ata: 'atacante' };
const lin = j => (j.pos ? (j.pos[0] < .33 ? 'def' : j.pos[0] < .7 ? 'med' : 'ata') : linea(j.cod));
const mezcla = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };

// Asignación de menor coste (húngaro). a[i][j], filas <= columnas. Devuelve la columna de cada fila
function asigna(a) {
  const n = a.length, m = a[0].length, u = Array(n + 1).fill(0), v = Array(m + 1).fill(0), p = Array(m + 1).fill(0), w = Array(m + 1).fill(0);
  for (let i = 1; i <= n; i++) { p[0] = i; let j0 = 0; const mi = Array(m + 1).fill(Infinity), us = Array(m + 1).fill(false);
    do { us[j0] = true; const i0 = p[j0]; let d = Infinity, j1 = 0; for (let j = 1; j <= m; j++) if (!us[j]) { const c = a[i0 - 1][j - 1] - u[i0] - v[j]; if (c < mi[j]) { mi[j] = c; w[j] = j0; } if (mi[j] < d) { d = mi[j]; j1 = j; } } for (let j = 0; j <= m; j++) if (us[j]) { u[p[j]] += d; v[j] -= d; } else mi[j] -= d; j0 = j1; } while (p[j0]);
    do { const j1 = w[j0]; p[j0] = p[j1]; j0 = j1; } while (j0); }
  const r = Array(n); for (let j = 1; j <= m; j++) if (p[j]) r[p[j] - 1] = j - 1; return r;
}

// ---------- Sistemas ----------
const PUESTO = { POR: 'Portero', LD: 'Lateral derecho', LI: 'Lateral izquierdo', CAD: 'Carrilero derecho', CAI: 'Carrilero izquierdo', DCD: 'Central derecho', DCC: 'Central', DCI: 'Central izquierdo', PIV: 'Pivote', PVD: 'Pivote derecho', PVI: 'Pivote izquierdo', MC: 'Mediocentro', MCD: 'Mediocentro derecho', MCI: 'Mediocentro izquierdo', ID: 'Interior derecho', II: 'Interior izquierdo', MD: 'Medio derecho', MI: 'Medio izquierdo', MP: 'Mediapunta', MPD: 'Mediapunta derecho', MPI: 'Mediapunta izquierdo', ED: 'Extremo derecho', EI: 'Extremo izquierdo', DC: 'Delantero centro', DD: 'Delantero derecho', DI: 'Delantero izquierdo' };
// Puestos de un sistema escrito 1-4-3-3, 1-3-2-4-1… : [{ cod, nombre, linea, alto, lado }], de atrás adelante y de izquierda a derecha
function sistema(txt) {
  const l = String(txt || '').split('-').map(Number); if (l.length > 3 && l[0] === 1 && l.slice(1).reduce((a, b) => a + b, 0) === 10) l.shift(); if (l.length < 2 || l.some(n => !(n >= 1 && n <= 6)) || l.reduce((a, b) => a + b, 0) !== 10) return null;
  const def = l[0], ult = l.length - 1, r = [{ cod: 'POR', linea: 0, alto: 0, lado: 0 }], pon = (i, alto, cods) => { const n = cods.length, m = n > 3 ? .85 : n === 3 ? (/^[EC]A?[DI]$/.test(cods[0]) || cods[0] === 'EI' ? .85 : .5) : .35; cods.forEach((c, k) => r.push({ cod: c, linea: i + 1, alto: c === 'PIV' && n > 1 ? alto - .08 : i === 0 && /^(CA|L)/.test(c) ? .25 : alto, lado: n === 1 ? 0 : -m + 2 * m * k / (n - 1) })); };
  l.forEach((n, i) => {
    if (i === 0) return pon(0, .18, { 3: ['DCI', 'DCC', 'DCD'], 4: ['LI', 'DCI', 'DCD', 'LD'], 5: ['CAI', 'DCI', 'DCC', 'DCD', 'CAD'] }[n] || ['LI', 'DCI', 'DCC', 'DCC', 'DCD', 'LD'].slice(0, n));
    if (i === ult) return pon(i, .88, { 1: ['DC'], 2: ['DI', 'DD'], 3: ['EI', 'DC', 'ED'], 4: ['EI', 'DI', 'DD', 'ED'] }[n] || Array(n).fill('DC'));
    const k = ult - 1, alto = k === 1 ? .5 : .38 + .3 * (i - 1) / (k - 1), primera = i === 1 && k > 1, ultima = i === k && k > 1, tras2 = ultima && l[i - 1] === 2;
    pon(i, alto, n === 1 ? [primera ? 'PIV' : ultima ? 'MP' : 'MC'] : n === 2 ? (primera ? ['PVI', 'PVD'] : ultima ? ['MPI', 'MPD'] : ['MCI', 'MCD']) : n === 3 ? (ultima ? ['EI', 'MP', 'ED'] : ['II', 'PIV', 'ID']) : n === 4 ? (def === 3 ? ['CAI', ...(tras2 ? ['MPI', 'MPD'] : ['MCI', 'MCD']), 'CAD'] : ultima ? ['EI', 'II', 'ID', 'ED'] : ['MI', 'MCI', 'MCD', 'MD']) : def === 3 ? ['CAI', 'II', 'PIV', 'ID', 'CAD'] : ['MI', 'II', 'PIV', 'ID', 'MD']);
  });
  return r.map(x => ({ ...x, nombre: PUESTO[x.cod] }));
}
// Qué puestos puede hacer cada jugador, de mejor a peor (la barra separa los que valen igual)
const AFIN = { LD: 'LD CAD DCD MD LI ED', DCD: 'DCD DCC DCI LD PIV', DCC: 'DCC/DCD/DCI PIV', CAD: 'CAD LD MD ED', PIV: 'PIV PVD/PVI MC/MCD/MCI DCC ID/II', MC: 'MC/MCD/MCI/PVD/PVI ID/II PIV MPD/MPI MP', MCD: 'MCD/MC PVD ID MCI/PVI PIV II MPD', ID: 'ID MCD MC/MPD II/PVD MCI MP/MD', MP: 'MP MPD/MPI ID/II MC/MCD/MCI DC/DD/DI', MPD: 'MPD MP/MPI ID ED/MD II/MCD', MD: 'MD ED CAD ID/MPD', ED: 'ED MD MPD/EI CAD DD/MI MPI DI/DC', DC: 'DC DD/DI MP/MPD/MPI ED/EI' };
const espejo = c => ({ ED: 'EI', DD: 'DI' }[c] || (/^(LD|DCD|CAD|PVD|MCD|ID|MD|MPD)$/.test(c) ? (c === 'ID' ? 'II' : c.slice(0, -1) + 'I') : /^(LI|DCI|CAI|PVI|MCI|II|MI|MPI)$/.test(c) ? (c === 'II' ? 'ID' : c.slice(0, -1) + 'D') : { EI: 'ED', DI: 'DD' }[c] || c));
for (const c of ['LD', 'DCD', 'CAD', 'MCD', 'ID', 'MPD', 'MD', 'ED']) AFIN[espejo(c)] = AFIN[c].replace(/[A-Z]+/g, espejo);
AFIN.DFC = AFIN.DCC; AFIN.MPC = AFIN.MP;
const una = (c, h) => { if (!P[c]) return 9; const n = AFIN[c] ? AFIN[c].split(' ').findIndex(x => x.split('/').includes(h.cod)) : -1; return n >= 0 ? n * n * .06 + n * .04 : 1.2 + (P[c][0] - h.alto) ** 2 * 3 + (P[c][1] - h.lado) ** 2 * .3; };
const ajuste = (j, h) => { const a = Math.min(una(j.cod, h), j.sec && j.sec !== 'POR' ? una(j.sec, h) + .06 : 9); return a > 8 ? .9 : a; };
// Coloca la plantilla: una lista de jugadores por puesto, el primero es el titular. Respeta lo que ya estuviera puesto
function colocar(txt, jugadores, previo) {
  const H = sistema(txt); if (!H) return null; const ids = new Set(jugadores.map(j => String(j.id))), r = H.map((_, i) => ((previo || [])[i] || []).map(String).filter(x => ids.has(x))), ya = new Set(r.flat()), libres = jugadores.filter(j => !ya.has(String(j.id)));
  libres.filter(j => j.cod === 'POR').forEach(j => r[0].push(String(j.id))); const campo = libres.filter(j => j.cod !== 'POR'); if (!campo.length) return r;
  const S = []; for (let v = 0; S.length < campo.length || v < 4; v++) for (let i = 1; i < H.length; i++) S.push({ i, v: v + r[i].length }); // por vueltas: primero un jugador en cada puesto, luego el segundo…
  const m = asigna(campo.map(j => S.map(s => ajuste(j, H[s.i]) + [-1, .3, .7, 1.3][Math.min(s.v, 3)] + (s.v > 3 ? s.v : 0)))); campo.map((j, k) => ({ j, s: S[m[k]] })).sort((a, b) => ajuste(a.j, H[a.s.i]) - ajuste(b.j, H[b.s.i])).forEach(({ j, s }) => r[s.i].push(String(j.id))); return r;
}

const DIR = { izquierda: [-1, 0], derecha: [1, 0], arriba: [0, -1], abajo: [0, 1] };
// Altura y lado de cada hueco del dibujo, o null si la tarea no tiene una dirección de ataque clara
function huecos(t) {
  const campo = t.jugadores.filter(j => !j.portero && j.equipo !== 'comodin'), gk = t.jugadores.filter(j => j.portero), g = t.porterias.filter(q => q.metros >= 4.5), lejos = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  if (!g.length || campo.length < 4) return null;
  const media = (e, q) => { const l = campo.filter(j => j.equipo === e); return l.length ? l.reduce((s, j) => s + lejos(j, q), 0) / l.length : 1e9; };
  const suyo = q => { const p = gk.filter(j => j.equipo !== 'comodin' && lejos(j, q) < 12).sort((a, b) => lejos(a, q) - lejos(b, q))[0]; return p ? p.equipo : media('mi', q) < media('rival', q) ? 'mi' : 'rival'; };
  let m = g[0], dueno = suyo(m); const otra = g.find(q => q !== m && DIR[q.lado][0] === -DIR[m.lado][0] && DIR[q.lado][1] === -DIR[m.lado][1]);
  if (otra && !gk.length) return null; const d = DIR[m.lado], z = t.zonas[0], r = new Map(); // d: hacia dónde ataca el equipo contrario al dueño
  if (!campo.some(j => j.equipo !== dueno)) dueno = dueno === 'mi' ? 'rival' : 'mi'; // solo hay un equipo: ataca
  const W = d[0] ? t.ancho : t.largo, largo = otra ? Math.abs((m.x - otra.x) * d[0] + (m.y - otra.y) * d[1]) : 80;
  for (const j of t.jugadores) {
    const s = Math.max(0, (m.x - j.x) * d[0] + (m.y - j.y) * d[1]) / largo, suya = j.equipo === dueno, a = suya ? [-d[0], -d[1]] : d, fuera = z && (j.x < z.x - .5 || j.y < z.y - .5 || j.x > z.x + z.largo + .5 || j.y > z.y + z.ancho + .5);
    r.set(j, { alto: Math.min(1, suya ? s : 1 - s), lado: Math.max(-1, Math.min(1, ((j.x - t.largo / 2) * -a[1] + (j.y - t.ancho / 2) * a[0]) / (W / 2))), libre: !!fuera });
  }
  // En un partido a dos porterías cada equipo tiene sus tres líneas aunque el dibujo salga junto
  if (otra) for (const e of ['mi', 'rival']) { const l = campo.filter(j => j.equipo === e && !r.get(j).libre).sort((a, b) => r.get(a).alto - r.get(b).alto); if (l.length > 3) l.forEach((j, i) => { const h = r.get(j); h.alto = (h.alto + .18 + .72 * i / (l.length - 1)) / 2; }); }
  return r;
}

// jugadores: [{ id, cod, sec, nombre, pos }]. cod y sec son códigos de puesto; pos es [altura, lado] en el sistema del equipo, si se ha colocado
// suerte: true reparte al azar, sin mirar puestos; los porteros siguen en las porterías
function repartir(t, grupos, jugadores, suerte) {
  const campoDe = e => t.jugadores.filter(j => !j.portero && j.equipo === e).length, tercero = campoDe('comodin') >= 4 && campoDe('comodin') >= Math.max(campoDe('mi'), campoDe('rival')) - 1; // tres equipos: el tercero se dibuja como comodín
  const h = suerte ? null : huecos(t), azar = 0.03, G = Array.from({ length: grupos }, (_, i) => i), nombres = { mi: 'Mi equipo', rival: 'Rival', comodin: tercero ? 'Tercer equipo' : 'Comodines' }, tipos = [...new Set(t.jugadores.filter(j => !j.portero).map(j => j.equipo))], eq = new Map();
  const clave = (g, e) => g + e, nom = (g, e) => (grupos > 1 ? `Grupo ${g + 1}` + (tipos.length > 1 ? ' · ' + nombres[e].toLowerCase() : '') : tipos.length > 1 ? nombres[e] : 'Todos');
  for (const g of G) for (const e of ['mi', 'rival', 'comodin']) { const n = t.jugadores.filter(j => j.equipo === e).length; if (n) eq.set(clave(g, e), { nombre: nom(g, e), e, cabe: t.jugadores.filter(j => j.equipo === e && !j.portero).length, gk: t.jugadores.filter(j => j.equipo === e && j.portero).length, jugadores: [], n: { def: 0, med: 0, ata: 0 } }); }
  const E = [...eq.values()], por = mezcla(jugadores.filter(j => j.cod === 'POR')), campo = mezcla(jugadores.filter(j => j.cod !== 'POR')), lleno = x => (x.cabe ? x.campo / x.cabe : 9), raros = []; E.forEach(x => x.campo = 0);
  const mete = (x, j) => { x.jugadores.push(j.id); x.campo++; x.n[lin(j)]++; };
  const pg = E.flatMap(x => Array(x.gk).fill(x)); por.forEach((j, i) => { const x = pg[i] || E.slice().sort((a, b) => a.jugadores.length - b.jugadores.length)[0]; x.jugadores.unshift(j.id); });
  let sobran = campo;
  if (h && campo.length) {
    const S = G.flatMap(g => t.jugadores.filter(j => !j.portero).map(j => ({ x: eq.get(clave(g, j.equipo)), h: j.equipo === 'comodin' ? { alto: .5, lado: 0, libre: false } : h.get(j) })));
    const dist = (c, k) => { const q = Array.isArray(c) ? c : P[c]; return q ? ((q[0] - k.alto) * 1.6) ** 2 + ((q[1] - k.lado) * .45) ** 2 : .25; }, coste = (j, s) => (s.h.libre ? .12 : j.pos ? dist(j.pos, s.h) : Math.min(dist(j.cod, s.h), j.sec && j.sec !== 'POR' ? dist(j.sec, s.h) + .02 : 9)) + Math.random() * azar;
    const mas = campo.length > S.length, A = mas ? S.map(s => campo.map(j => coste(j, s))) : campo.map(j => S.map(s => coste(j, s))), r = asigna(A), pares = mas ? r.map((k, i) => [campo[k], S[i]]) : r.map((k, i) => [campo[i], S[k]]), dentro = new Set();
    for (const [j, s] of pares) { mete(s.x, j); dentro.add(j); if (tipos.length > 1 && !s.h.libre && s.x.e !== 'comodin') { const l = s.h.alto < .33 ? 'def' : s.h.alto < .7 ? 'med' : 'ata', suyas = [j.pos, P[j.cod], P[j.sec]].filter(Boolean); if (suyas.length && Math.min(...suyas.map(c => Math.abs(c[0] - s.h.alto))) > .36) raros.push(`${j.nombre} (${NOMBRE[lin(j)]}) hace de ${NOMBRE[l]}`); } }
    sobran = campo.filter(j => !dentro.has(j));
  } else if (suerte) {
    const c = tercero ? [] : E.filter(x => x.e === 'comodin'); for (const x of c) while (x.campo < x.cabe && sobran.length) mete(x, sobran.shift());
    for (let x; sobran.length && (x = E.filter(y => y.campo < y.cabe).sort((a, b) => lleno(a) - lleno(b))[0]);) mete(x, sobran.shift());
  } else { // comodines primero, mejor centrocampistas; después cada línea al equipo que menos tiene de ella
    const c = tercero ? [] : E.filter(x => x.e === 'comodin'); for (const x of c) while (x.campo < x.cabe && sobran.length) { const j = sobran.find(y => lin(y) === 'med') || sobran[0]; mete(x, j); sobran = sobran.filter(y => y !== j); }
    const resto = []; for (const l of ['def', 'ata', 'med']) for (const j of sobran.filter(y => lin(y) === l)) { const x = E.filter(y => (tercero || y.e !== 'comodin') && y.campo < y.cabe).sort((a, b) => a.n[l] / a.cabe - b.n[l] / b.cabe || lleno(a) - lleno(b))[0]; x ? mete(x, j) : resto.push(j); } sobran = resto;
  }
  for (const j of sobran) mete(E.filter(x => x.e !== 'comodin').sort((a, b) => lleno(a) - lleno(b))[0] || E[0], j);
  const com = grupos === 1 && !tercero ? E.filter(x => x.e === 'comodin').flatMap(x => x.jugadores) : [], fin = E.filter(x => (grupos > 1 || tercero || x.e !== 'comodin') && x.jugadores.length).map(x => ({ nombre: x.nombre, jugadores: x.jugadores }));
  return { equipos: { series: [{ nombre: '', equipos: fin, comodines: com }] }, raros, tactica: !!h };
}
window.ejEquiposIA = { repartir, sistema, colocar, ajuste, PUESTO, huecos, linea };
})();
