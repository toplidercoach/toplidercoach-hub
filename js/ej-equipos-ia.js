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
const mezcla = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };

// Asignación de menor coste (húngaro). a[i][j], filas <= columnas. Devuelve la columna de cada fila
function asigna(a) {
  const n = a.length, m = a[0].length, u = Array(n + 1).fill(0), v = Array(m + 1).fill(0), p = Array(m + 1).fill(0), w = Array(m + 1).fill(0);
  for (let i = 1; i <= n; i++) { p[0] = i; let j0 = 0; const mi = Array(m + 1).fill(Infinity), us = Array(m + 1).fill(false);
    do { us[j0] = true; const i0 = p[j0]; let d = Infinity, j1 = 0; for (let j = 1; j <= m; j++) if (!us[j]) { const c = a[i0 - 1][j - 1] - u[i0] - v[j]; if (c < mi[j]) { mi[j] = c; w[j] = j0; } if (mi[j] < d) { d = mi[j]; j1 = j; } } for (let j = 0; j <= m; j++) if (us[j]) { u[p[j]] += d; v[j] -= d; } else mi[j] -= d; j0 = j1; } while (p[j0]);
    do { const j1 = w[j0]; p[j0] = p[j1]; j0 = j1; } while (j0); }
  const r = Array(n); for (let j = 1; j <= m; j++) if (p[j]) r[p[j] - 1] = j - 1; return r;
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

// jugadores: [{ id, cod, sec, nombre }]. cod y sec son códigos de puesto
function repartir(t, grupos, jugadores) {
  const campoDe = e => t.jugadores.filter(j => !j.portero && j.equipo === e).length, tercero = campoDe('comodin') >= 4 && campoDe('comodin') >= Math.max(campoDe('mi'), campoDe('rival')) - 1; // tres equipos: el tercero se dibuja como comodín
  const h = huecos(t), azar = 0.03, G = Array.from({ length: grupos }, (_, i) => i), nombres = { mi: 'Mi equipo', rival: 'Rival', comodin: tercero ? 'Tercer equipo' : 'Comodines' }, tipos = [...new Set(t.jugadores.filter(j => !j.portero).map(j => j.equipo))], eq = new Map();
  const clave = (g, e) => g + e, nom = (g, e) => (grupos > 1 ? `Grupo ${g + 1}` + (tipos.length > 1 ? ' · ' + nombres[e].toLowerCase() : '') : tipos.length > 1 ? nombres[e] : 'Todos');
  for (const g of G) for (const e of ['mi', 'rival', 'comodin']) { const n = t.jugadores.filter(j => j.equipo === e).length; if (n) eq.set(clave(g, e), { nombre: nom(g, e), e, cabe: t.jugadores.filter(j => j.equipo === e && !j.portero).length, gk: t.jugadores.filter(j => j.equipo === e && j.portero).length, jugadores: [], n: { def: 0, med: 0, ata: 0 } }); }
  const E = [...eq.values()], por = mezcla(jugadores.filter(j => j.cod === 'POR')), campo = mezcla(jugadores.filter(j => j.cod !== 'POR')), lleno = x => (x.cabe ? x.campo / x.cabe : 9), raros = []; E.forEach(x => x.campo = 0);
  const mete = (x, j) => { x.jugadores.push(j.id); x.campo++; x.n[linea(j.cod)]++; };
  const pg = E.flatMap(x => Array(x.gk).fill(x)); por.forEach((j, i) => { const x = pg[i] || E.slice().sort((a, b) => a.jugadores.length - b.jugadores.length)[0]; x.jugadores.unshift(j.id); });
  let sobran = campo;
  if (h && campo.length) {
    const S = G.flatMap(g => t.jugadores.filter(j => !j.portero).map(j => ({ x: eq.get(clave(g, j.equipo)), h: j.equipo === 'comodin' ? { alto: .5, lado: 0, libre: false } : h.get(j) })));
    const dist = (c, k) => { const q = P[c]; return q ? ((q[0] - k.alto) * 1.6) ** 2 + ((q[1] - k.lado) * .45) ** 2 : .25; }, coste = (j, s) => (s.h.libre ? .12 : Math.min(dist(j.cod, s.h), j.sec && j.sec !== 'POR' ? dist(j.sec, s.h) + .02 : 9)) + Math.random() * azar;
    const mas = campo.length > S.length, A = mas ? S.map(s => campo.map(j => coste(j, s))) : campo.map(j => S.map(s => coste(j, s))), r = asigna(A), pares = mas ? r.map((k, i) => [campo[k], S[i]]) : r.map((k, i) => [campo[i], S[k]]), dentro = new Set();
    for (const [j, s] of pares) { mete(s.x, j); dentro.add(j); if (tipos.length > 1 && !s.h.libre && s.x.e !== 'comodin') { const l = s.h.alto < .33 ? 'def' : s.h.alto < .7 ? 'med' : 'ata', suyas = [j.cod, j.sec].filter(c => P[c]); if (suyas.length && Math.min(...suyas.map(c => Math.abs(P[c][0] - s.h.alto))) > .36) raros.push(`${j.nombre} (${NOMBRE[linea(j.cod)]}) hace de ${NOMBRE[l]}`); } }
    sobran = campo.filter(j => !dentro.has(j));
  } else { // comodines primero, mejor centrocampistas; después cada línea al equipo que menos tiene de ella
    const c = tercero ? [] : E.filter(x => x.e === 'comodin'); for (const x of c) while (x.campo < x.cabe && sobran.length) { const j = sobran.find(y => linea(y.cod) === 'med') || sobran[0]; mete(x, j); sobran = sobran.filter(y => y !== j); }
    const resto = []; for (const l of ['def', 'ata', 'med']) for (const j of sobran.filter(y => linea(y.cod) === l)) { const x = E.filter(y => (tercero || y.e !== 'comodin') && y.campo < y.cabe).sort((a, b) => a.n[l] / a.cabe - b.n[l] / b.cabe || lleno(a) - lleno(b))[0]; x ? mete(x, j) : resto.push(j); } sobran = resto;
  }
  for (const j of sobran) mete(E.filter(x => x.e !== 'comodin').sort((a, b) => lleno(a) - lleno(b))[0] || E[0], j);
  const com = grupos === 1 && !tercero ? E.filter(x => x.e === 'comodin').flatMap(x => x.jugadores) : [], fin = E.filter(x => (grupos > 1 || tercero || x.e !== 'comodin') && x.jugadores.length).map(x => ({ nombre: x.nombre, jugadores: x.jugadores }));
  return { equipos: { series: [{ nombre: '', equipos: fin, comodines: com }] }, raros, tactica: !!h };
}
window.ejEquiposIA = { repartir, huecos, linea };
})();
