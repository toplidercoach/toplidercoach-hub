// ========== EJ-DIBUJO.JS — «Del dibujo a la pizarra» ==========
// El entrenador sube la foto de un ejercicio dibujado a mano (cuaderno o pizarra del vestuario) y lo explica; el planificador
// lo dibuja en la pizarra del HUB, pregunta lo que no está claro y lo guarda en Mis ejercicios.
// EN PRUEBAS Y OCULTO: el botón solo sale en el navegador donde se haya abierto el HUB con ?dibujo=1 (con ?dibujo=0 se quita)
// y la función dibujo-pizarra de Supabase solo contesta a la cuenta de administración.
// Se carga después de ej-animar-ia.js y ej-crear-ia.js, de los que usa la ventana, el dibujo, la miniatura y «Animar».
(function () {
'use strict';
const A = window.ejAnimarIA, C = window.ejCrearIA; if (!A || !C) return;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r1 = v => +v.toFixed(1), lim = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- 1. De la lectura (píxeles de la foto) a la pizarra de 800 x 500 ---------- */
// Lleva las 4 esquinas del campo de la foto, aunque esté torcida, al cuadrado de 0 a 1
function enderezar(q) {
  const [a, b, c, d] = q, sx = a.x - b.x + c.x - d.x, sy = a.y - b.y + c.y - d.y, dx1 = b.x - c.x, dx2 = d.x - c.x, dy1 = b.y - c.y, dy2 = d.y - c.y, D = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / D, h = (dx1 * sy - sx * dy1) / D, m = [b.x - a.x + g * b.x, d.x - a.x + h * d.x, a.x, b.y - a.y + g * b.y, d.y - a.y + h * d.y, a.y, g, h, 1];
  const i = [m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4], m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5], m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3]];
  return p => { const w = i[6] * p.x + i[7] * p.y + i[8]; return { x: (i[0] * p.x + i[1] * p.y + i[2]) / w, y: (i[3] * p.x + i[4] * p.y + i[5]) / w }; };
}
// Las esquinas sirven si forman un cuadrilátero sin cruces y con tamaño
function valen(q) {
  if (!q || q.length !== 4) return false; let s = 0;
  for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4], z = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x); if (z < 2000) return false; s += a.x * b.y - b.x * a.y; }
  return s / 2 > 15000;
}
function mapa(L) { // devuelve el campo de la pizarra y la función que coloca un punto
  const K = L.campo, esq = valen(K.esquinas), puntos = L.jugadores.concat(L.balon || [], L.material, L.porterias, ...L.zonas.map(z => [{ x: z.x1, y: z.y1 }, { x: z.x2, y: z.y2 }]));
  if (K.tipo !== 'espacio_libre' && esq) {
    const H = enderezar(K.esquinas), completo = K.tipo === 'completo';
    // El campo entero va tumbado y el medio campo con la portería arriba: se gira, nunca se refleja, para no cambiar izquierda por derecha
    const G = completo ? (K.porteria === 'arriba' || K.porteria === 'abajo' ? p => ({ x: 1 - p.y, y: p.x }) : p => p)
      : { abajo: p => ({ x: 1 - p.x, y: 1 - p.y }), izquierda: p => ({ x: 1 - p.y, y: p.x }), derecha: p => ({ x: p.y, y: 1 - p.x }) }[K.porteria] || (p => p);
    const giro = completo ? (K.porteria === 'arriba' || K.porteria === 'abajo' ? 90 : 0) : { abajo: 180, izquierda: 90, derecha: 270 }[K.porteria] || 0, uv = p => G(H(p));
    const U = puntos.map(uv), u0 = Math.min(0, ...U.map(p => p.x)), u1 = Math.max(1, ...U.map(p => p.x)), v0 = completo ? Math.min(0, ...U.map(p => p.y)) : 0, vm = Math.max(1, ...U.map(p => p.y + (completo ? 0 : .06)));
    let area = null; if (!completo && K.area_grande) { const a = K.area_grande, q = [uv({ x: a.x1, y: a.y1 }), uv({ x: a.x2, y: a.y2 })]; area = Math.max(q[0].y, q[1].y); if (area < .1 || area > .6) area = null; }
    return { tipo: completo ? 'full' : 'half', giro, escala: null, M: p => { const q = uv(p); return { x: 20 + (q.x - u0) / (u1 - u0) * 760, y: area ? (q.y <= area ? 15 + q.y / area * 148 : 163 + (q.y - area) / (vm - area) * 322) : 15 + (q.y - v0) / (vm - v0) * 470 }; } };
  }
  // Espacio libre: se encaja entero, sin deformar. Si el dibujo es muy alto, se tumba para aprovechar la pizarra
  const P = puntos.concat(L.zonas.length || !esq ? [] : K.esquinas), mn = k => Math.min(...P.map(p => p[k])), mx = k => Math.max(...P.map(p => p[k])), x0 = mn('x'), y0 = mn('y'), an = Math.max(60, mx('x') - x0), al = Math.max(60, mx('y') - y0), alto = al > an * 1.25;
  const w = alto ? al : an, h = alto ? an : al, k = Math.min(700 / w, 410 / h), ox = 400 - w * k / 2, oy = 250 - h * k / 2;
  return { tipo: 'blank', giro: alto ? 90 : 0, escala: k, M: alto ? p => ({ x: ox + (al - (p.y - y0)) * k, y: oy + (p.x - x0) * k }) : p => ({ x: ox + (p.x - x0) * k, y: oy + (p.y - y0) * k }) };
}
const colorComodin = () => ['white', 'purple', 'green', 'black'].find(c => ![ejP.myColor, ejP.rivalColor, ejP.myGkColor, ejP.rivalGkColor].includes(c)) || 'white'; // uno que no lleve nadie, como en «Diseñar tarea»
const MAT = { cono: ['cone', .5], pica: ['stickYellow', .7], muneco: ['manikin', .75], valla: ['hurdle', .6], aro: ['ringRed', .5], escalera: ['ladder', .8] };
const FLECHA = { pase: ['line', '#fde047', false], tiro: ['line', '#fde047', false], movimiento: ['line', '#7dd3fc', true], conduccion: ['dribble', '#ffffff', false] };
function aPizarra(L) {
  const m = mapa(L), M = m.M; let id = 1;
  const caja = z => { const a = M({ x: z.x1, y: z.y1 }), b = M({ x: z.x2, y: z.y2 }); return { x1: Math.min(a.x, b.x), y1: Math.min(a.y, b.y), x2: Math.max(a.x, b.x), y2: Math.max(a.y, b.y) }; };
  let Z = L.zonas.map(z => ({ ...caja(z), dis: z.discontinua }));
  if (!Z.length && m.tipo === 'blank' && valen(L.campo.esquinas)) { const q = L.campo.esquinas, c = i => (q[i[0]].x + q[i[1]].x) / 2, f = i => (q[i[0]].y + q[i[1]].y) / 2; Z = [{ ...caja({ x1: c([0, 3]), y1: f([0, 1]), x2: c([1, 2]), y2: f([2, 3]) }), dis: false }]; }
  Z.forEach(z => { // lo que casi toca la banda o la línea de fondo se lleva a la línea
    if (m.tipo !== 'blank') { if (Math.abs(z.x1 - 20) < 28) z.x1 = 20; if (Math.abs(z.x2 - 780) < 28) z.x2 = 780; if (Math.abs(z.y1 - 15) < 18) z.y1 = 15; if (Math.abs(z.y2 - 485) < 18) z.y2 = 485; }
    ['x1', 'y1', 'x2', 'y2'].forEach((k, i) => z[k] = lim(z[k], i % 2 ? 6 : 8, i % 2 ? 494 : 792));
  });
  Z = Z.filter(z => z.x2 - z.x1 > 12 && z.y2 - z.y1 > 12);
  // Tamaño de las fichas según lo juntas que estén, y nadie encima de otro ni sobre la línea de su zona
  const J = L.jugadores.map(j => ({ j, ...M(j) })); let cerca = 60;
  J.forEach((a, i) => J.slice(i + 1).forEach(b => cerca = Math.min(cerca, Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)))));
  const E = +lim(cerca / 34, .68, 1).toFixed(2), r = 14 * E;
  const dentro = p => { if (!p.j.dentro_de_la_zona || p.j.portero || !Z.length) return; const d = z => Math.hypot(Math.max(z.x1 - p.x, 0, p.x - z.x2), Math.max(z.y1 - p.y, 0, p.y - z.y2)), z = Z.slice().sort((a, b) => d(a) - d(b) || (a.x2 - a.x1) * (a.y2 - a.y1) - (b.x2 - b.x1) * (b.y2 - b.y1))[0], g = r + 3; if (z.x2 - z.x1 > 2 * g) p.x = lim(p.x, z.x1 + g, z.x2 - g); if (z.y2 - z.y1 > 2 * g) p.y = lim(p.y, z.y1 + g, z.y2 - g); };
  const fuera = p => { if (p.j.dentro_de_la_zona || p.j.portero) return; Z.forEach(z => { const g = r + 2, h = [p.x - (z.x1 - g), z.x2 + g - p.x, p.y - (z.y1 - g), z.y2 + g - p.y], k = Math.min(...h); if (k <= 0 || k > g * 1.8) return; const i = h.indexOf(k); if (i === 0) p.x = z.x1 - g; else if (i === 1) p.x = z.x2 + g; else if (i === 2) p.y = z.y1 - g; else p.y = z.y2 + g; }); };
  for (let v = 0; v < 30; v++) {
    let toca = false;
    J.forEach((a, i) => J.slice(i + 1).forEach(b => { let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); const min = 2 * r + 3; if (d >= min - .1) return; toca = true; if (d < .01) { dx = 1; dy = 0; d = 1; } const s = (min - d) / 2 + .1; a.x -= dx / d * s; a.y -= dy / d * s; b.x += dx / d * s; b.y += dy / d * s; }));
    J.forEach(p => { dentro(p); fuera(p); p.x = lim(p.x, r + 2, 798 - r); p.y = lim(p.y, m.tipo === 'half' && p.j.portero ? 15 + r : r + 2, 498 - r); });
    if (!toca) break;
  }
  const com = colorComodin(), quien = {};
  const players = J.map(p => {
    const { j } = p, G = j.portero, N = j.equipo === 'C', R = j.equipo === 'B', et = String(j.etiqueta || '').trim().toUpperCase(), n = /^\d{1,2}$/.test(et) ? +et : et;
    const q = { id: id++, x: r1(p.x), y: r1(p.y), color: N && !G ? com : (R ? '@rival' : '@mi') + (G ? 'Gk' : ''), team: N ? 'tarea' : R ? 'rival' : 'my', number: G ? 1 : N ? 'C' : n === 1 ? 0 : n || 0, scale: E, showNumber: G || N || !!n && n !== 1, showName: false, name: '', estilo: 'circulo', hasVest: false }; // el 1 es solo del portero
    if (N) { if (G) q.porteroApoyo = true; else q.rol = 'comodin'; } quien[j.id] = { q, antes: M(j) }; return q;
  });
  const shapes = Z.map(z => ({ id: id++, type: 'rect', x: r1(z.x1), y: r1(z.y1), w: r1(z.x2 - z.x1), h: r1(z.y2 - z.y1), color: '#ffffff', strokeWidth: 3, dashed: !!z.dis, fill: 'none' }));
  const lines = L.lineas.map(l => {
    const a = M({ x: l.x1, y: l.y1 }), b = M({ x: l.x2, y: l.y2 }), v = Math.abs(a.x - b.x) < Math.abs(a.y - b.y), k = v ? 'x' : 'y', o = v ? 'y' : 'x', des = Math.abs(a[k] - b[k]);
    if (des < 40) { // casi recta: se endereza, se centra en su zona si le falta poco y se remata en los bordes
      let c = (a[k] + b[k]) / 2; const z = Z.find(z => c > z[k + 1] && c < z[k + 2] && Math.min(a[o], b[o]) > z[o + 1] - 30 && Math.max(a[o], b[o]) < z[o + 2] + 30);
      if (z) { const h = (z[k + 1] + z[k + 2]) / 2; if (Math.abs(c - h) < 28) c = h; [a, b].forEach(p => { if (Math.abs(p[o] - z[o + 1]) < 30) p[o] = z[o + 1]; else if (Math.abs(p[o] - z[o + 2]) < 30) p[o] = z[o + 2]; }); }
      a[k] = b[k] = c;
    }
    return { id: id++, type: 'line', x1: r1(a.x), y1: r1(a.y), x2: r1(b.x), y2: r1(b.y), color: '#ffffff', strokeWidth: 3, dashed: !!l.discontinua, hasArrow: false };
  });
  L.flechas.forEach(f => { // si al colocar las fichas alguna se ha movido, su flecha se mueve con ella
    const a = M({ x: f.x1, y: f.y1 }), b = M({ x: f.x2, y: f.y2 }), [tipo, color, dis] = FLECHA[f.tipo], s = [[a, f.de], [b, f.a]];
    s.forEach(([p, k]) => { const w = k && quien[k]; if (w) { p.x += w.q.x - w.antes.x; p.y += w.q.y - w.antes.y; } });
    if (Math.hypot(b.x - a.x, b.y - a.y) < 10) return;
    lines.push({ id: id++, type: tipo, x1: r1(lim(a.x, 4, 796)), y1: r1(lim(a.y, 4, 496)), x2: r1(lim(b.x, 4, 796)), y2: r1(lim(b.y, 4, 496)), color, strokeWidth: 3, dashed: dis, hasArrow: true });
  });
  const equipment = [];
  if (L.balon) { // junto a quien lo tiene
    const p = M(L.balon), d = players.map(q => ({ q, d: Math.hypot(q.x - p.x, q.y - p.y) })).sort((a, b) => a.d - b.d)[0];
    if (d && d.d < 3 * r) { const w = L.jugadores[players.indexOf(d.q)], a = M(w), t = Math.atan2(p.y - a.y, p.x - a.x); p.x = d.q.x + Math.cos(t) * r * 1.25; p.y = d.q.y + Math.sin(t) * r * 1.25; }
    equipment.push({ id: id++, x: r1(p.x), y: r1(p.y), eqType: 'ball', scale: +(.42 * E).toFixed(2), rotation: 0, color: null });
  }
  L.porterias.forEach(p => { // rectas, con los postes sobre la línea y la red por fuera, como en «Diseñar tarea»
    const g0 = { arriba: 0, derecha: 90, abajo: 180, izquierda: 270 }[p.lado], g = (g0 + m.giro) % 360, [nx, ny] = { 0: [0, -1], 90: [1, 0], 180: [0, 1], 270: [-1, 0] }[g], q = M(p), v = p.lado === 'izquierda' || p.lado === 'derecha', a = M({ x: p.x - (v ? 0 : p.ancho / 2), y: p.y - (v ? p.ancho / 2 : 0) }), b = M({ x: p.x + (v ? 0 : p.ancho / 2), y: p.y + (v ? p.ancho / 2 : 0) });
    const e = +lim(Math.hypot(a.x - b.x, a.y - b.y) / 44.6, .5, 2.4).toFixed(2); Z.forEach(z => { if (nx) { const l = nx < 0 ? z.x1 : z.x2; if (Math.abs(q.x - l) < 30) q.x = l; } else { const l = ny < 0 ? z.y1 : z.y2; if (Math.abs(q.y - l) < 30) q.y = l; } });
    equipment.push({ id: id++, x: r1(q.x + nx * 7.8 * e), y: r1(q.y + ny * 7.8 * e), eqType: 'goalSmall', scale: e, rotation: g, color: null });
  });
  L.material.forEach(t => { const p = M(t); equipment.push({ id: id++, x: r1(lim(p.x, 8, 792)), y: r1(lim(p.y, 8, 492)), eqType: MAT[t.tipo][0], scale: MAT[t.tipo][1], rotation: 0, color: null }); });
  return { players, lines, shapes, texts: [], equipment, connections: [], fieldType: m.tipo, fondo: 'rombos', fondoColor: '#1a8540', animFrames: [], animMode: false };
}
function aFicha(L, nombre, descripcion) {
  const f = L.ficha, a = f.ancho_m, l = f.largo_m, j = L.jugadores.length, ok = a && l;
  return { club_id: typeof cmState !== 'undefined' && cmState.activo && typeof clubId !== 'undefined' ? clubId : null, coach_id: C.quien() || null, name: nombre, category: f.categoria, tema: f.tema, game_phase: f.fase, duration_min: f.minutos, players_count: j, num_goalkeepers: L.jugadores.filter(x => x.portero).length || null,
    objectives: f.objetivo || null, description: descripcion, materials: f.materiales || null, ...(ok ? { field_width: a, field_length: l, field_area: +(a * l).toFixed(1), eii: +(a * l / j).toFixed(2), eii_analysis: typeof ejTextoAnalisisEII === 'function' ? ejTextoAnalisisEII(a, l, j) : null } : {}), board_data: aPizarra(L), source: 'custom' };
}
// Al animar, las flechas se ven solo en el primer paso; después el balón se mueve libre
function flechasAlPrincipio(bd) {
  const es = l => l.hasArrow || l.type === 'dribble', F = bd.lines.filter(es); if (!F.length || !bd.animFrames || !bd.animFrames.length) return bd;
  bd.lines = bd.lines.filter(l => !es(l)); const t = bd.animFrames[0].trajectories = bd.animFrames[0].trajectories || []; F.forEach((l, i) => t.push({ ...l, type: 'line', id: 8e8 + i })); return bd;
}

/* ---------- 2. Servidor y foto ---------- */
async function llamar(cuerpo) {
  let jwt; if (localStorage.getItem('cm_auth') === 'supabase') { const s = await supabaseClient.auth.getSession(); jwt = s.data.session && s.data.session.access_token; } else jwt = localStorage.getItem('hub_supabase_jwt');
  if (!jwt) return { error: 'sesion' };
  const r = await fetch(SUPABASE_URL + '/functions/v1/dibujo-pizarra', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY, Authorization: 'Bearer ' + jwt }, body: JSON.stringify(cuerpo) });
  return JSON.parse(await r.text());
}
const FALLO = { cambios: 'Ya has usado todos los cambios que incluye esta foto. Lo que falte puedes moverlo a mano en la pizarra.', en_curso: 'Tienes otra petición en marcha. Espera a que termine.', sin_saldo: 'No te quedan créditos suficientes.', no_ejercicio: 'No se distingue un ejercicio en la foto y no se te ha cobrado nada. Prueba con otra más de frente, con luz y con el dibujo ocupando casi toda la imagen.', grande: 'La foto pesa demasiado. Prueba con otra.', tope: 'Hoy se ha llegado al límite de fotos de esta prueba. Mañana vuelve a estar disponible.', ocupada: 'El planificador está saturado en este momento. No se te ha cobrado nada; prueba en unos minutos.', devuelto: 'No se terminó y se te han devuelto los créditos. Vuelve a intentarlo.' };
const fallo = e => FALLO[e] || (e === 'sesion' || e === 'cerrado' ? A.fallo(e) : 'No ha salido bien y no se te ha cobrado nada. Vuelve a intentarlo.');
// La foto se endereza según el móvil, se reduce y se convierte a JPEG antes de enviarla
async function preparar(archivo) {
  const url = URL.createObjectURL(archivo);
  try { const im = new Image(); im.src = url; await im.decode(); const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); return c; }
  finally { URL.revokeObjectURL(url); }
}
function girar(c) { const d = document.createElement('canvas'); d.width = c.height; d.height = c.width; const x = d.getContext('2d'); x.translate(d.width, 0); x.rotate(Math.PI / 2); x.drawImage(c, 0, 0); return d; }

/* ---------- 3. Ventana ---------- */
const CSS = `#eia.dibu .fo{display:grid;gap:10px;justify-items:center;border:2px dashed #475569;border-radius:12px;padding:18px;margin:4px 0 16px;background:#0f172a}#eia.dibu .fo.si{border-style:solid;padding:10px}#eia.dibu .fo.enc{border-color:#a78bfa}#eia.dibu .fo img{max-width:100%;max-height:46vh;border-radius:8px;display:block}#eia.dibu .fo .m{margin:0;justify-content:center}#eia.dibu .fo p{margin:0;text-align:center}
#eia.dibu .esc svg{aspect-ratio:8/5}#eia.dibu .mi{margin-top:14px}#eia.dibu .mi summary{cursor:pointer;font-weight:600;min-height:32px}#eia.dibu .mi img{max-width:100%;max-height:70vh;border-radius:8px;display:block;margin-top:8px}#eia.dibu .c+.c{margin-top:14px}#eia.dibu .du label{display:block;font-weight:600}#eia.dibu .du input{margin:4px 0 12px}#eia.dibu ol{margin:0 0 14px;padding-left:20px}`;
const LS = () => 'ej_dibujo_' + C.quien(), leer = () => { try { return JSON.parse(localStorage.getItem(LS()) || 'null'); } catch (e) { return null; } };
async function abrir() {
  const v = C.ventana('Del dibujo a la pizarra'); if (!v) return; v.el.classList.add('dibu');
  if (!document.getElementById('dibu-css')) { const s = document.createElement('style'); s.id = 'dibu-css'; s.textContent = CSS; document.head.appendChild(s); }
  if (!(await C.arrancar(v))) return;
  let E; try { E = await llamar({ accion: 'estado' }); } catch (e) { E = { error: 'red' }; } if (!v.vivo) return;
  if (!E.coste) { v.cuerpo.innerHTML = `<div class="av">${esc(E.error === 'red' ? 'No hay conexión con el servidor. Cierra la ventana y vuelve a intentarlo.' : fallo(E.error))}</div>`; return; }
  const K = v.cuerpo, $ = v.$; let previo = leer(), lienzo = null, foto = '', texto = '', L = null, atras = [], nombre = '', desc = '', tocado = false, cambio = '', resp = [], ref = '', quedan = 0; // ref: la foto cobrada; quedan: cambios que aún incluye
  const av = e => (e ? `<div class="av" role="alert">${esc(e)}</div>` : ''), poner = l => { L = l; resp = L.preguntas.map(() => ''); cambio = ''; nombre = L.ficha.titulo; desc = L.ficha.descripcion.join('\n'); tocado = false; };
  const guarda = () => { try { localStorage.setItem(LS(), JSON.stringify({ L, texto, ref, quedan })); } catch (e) { /* sin almacenamiento */ } };

  function pedir(error) {
    v.alVolver = () => pedir(); const sin = C.falta(E.coste);
    K.innerHTML = `<div class="g"><div class="c"><label>1. La foto del dibujo</label><div class="fo${lienzo ? ' si' : ''}">${lienzo ? `<img alt="Foto del ejercicio dibujado a mano" src="${foto}">` : '<p>Vale una hoja del cuaderno o la pizarra del vestuario. Hazla de frente, con luz y con el dibujo entero.</p>'}
        <div class="m"><button type="button" data-x="elige">${lienzo ? 'Cambiar foto' : 'Elegir foto'}</button><button type="button" data-x="hace">Hacer foto</button>${lienzo ? '<button type="button" data-x="gira">Girar</button>' : ''}</div></div>
        <input type="file" accept="image/*" data-x="f1" hidden><input type="file" accept="image/*" capture="environment" data-x="f2" hidden>
        <label for="dibu-t">2. Explica el ejercicio</label><textarea id="dibu-t" rows="6" maxlength="3500" placeholder="Como se lo contarías a tu ayudante: quién ataca, quién defiende, qué se puede hacer y cómo se puntúa. En el móvil puedes dictarlo con el micrófono del teclado.">${esc(texto)}</textarea></div>
      <div class="c">${av(error)}<h3>Tu dibujo, en la pizarra</h3><p>El planificador coloca a los jugadores, las zonas y las flechas, y prepara la ficha. Si algo no está claro, te lo pregunta antes de guardar.</p>${sin ? `<p>Tienes ${C.cred(C.saldo().saldo)} y cada foto gasta ${E.coste}.</p>${A.htmlComprar(C.saldo())}` : `<button type="button" class="pri" data-x="ir">Pasar a la pizarra (${C.cred(E.coste)})</button><p class="t" style="margin:10px 0 0">Incluye hasta ${E.cambios} cambios. Si no sale, los créditos se devuelven.</p>`}${previo && previo.L ? '<hr><button type="button" class="dos" data-x="prev">Ver mi último dibujo</button>' : ''}</div></div>`;
    const t = $('#dibu-t'); t.oninput = () => texto = t.value;
    const coger = async f => { if (!f) return; try { lienzo = await preparar(f); foto = lienzo.toDataURL('image/jpeg', .85); if (v.vivo) pedir(); } catch (e) { A.avisa('No se ha podido abrir esa foto. Prueba con una en JPG o PNG.', 'error'); } };
    [['elige', 'f1'], ['hace', 'f2']].forEach(([b, i]) => { const e = $(`[data-x=${i}]`); e.onchange = () => coger(e.files[0]); $(`[data-x=${b}]`).onclick = () => e.click(); });
    const g = $('[data-x=gira]'); if (g) g.onclick = () => { lienzo = girar(lienzo); foto = lienzo.toDataURL('image/jpeg', .85); pedir(); $('[data-x=gira]').focus(); };
    const z = $('.fo'); z.ondragover = e => { e.preventDefault(); z.classList.add('enc'); }; z.ondragleave = () => z.classList.remove('enc'); z.ondrop = e => { e.preventDefault(); z.classList.remove('enc'); coger(e.dataTransfer.files[0]); };
    const p = $('[data-x=prev]'); if (p) p.onclick = () => { texto = previo.texto || ''; ref = previo.ref || ''; quedan = ref ? +previo.quedan || 0 : 0; atras = []; poner(previo.L); ver(); };
    const ir = $('[data-x=ir]'); if (ir) ir.onclick = () => {
      if (!lienzo) { $('[data-x=elige]').focus(); return A.avisa('Elige primero la foto del dibujo.', 'warning'); }
      if (texto.trim().length < 15) { t.focus(); return A.avisa('Explica el ejercicio en una o dos frases.', 'warning'); }
      const id = crypto.randomUUID();
      trabajar({ accion: 'leer', peticion: id, foto: foto.split(',')[1], ancho: lienzo.width, alto: lienzo.height, texto }, 'Pasando tu dibujo a la pizarra', r => { atras = []; ref = id; quedan = r.quedan; poner(r.lectura); guarda(); previo = { L, texto, ref, quedan }; ver(); }, pedir);
    };
  }
  async function trabajar(cuerpo, titulo, bien, mal) {
    v.alVolver = null; K.innerHTML = `<div class="c" style="max-width:560px;margin:8vh auto 0"><h3>${esc(titulo)}</h3><div class="bar"><i></i></div><p role="status">Suele tardar menos de medio minuto. No cierres esta ventana.</p></div>`;
    let r = null;
    for (let k = 0; k < (cuerpo.accion === 'leer' ? 12 : 1) && v.vivo; k++) { // si se corta, se repite la misma petición, que no se cobra dos veces
      try { r = await llamar(cuerpo); } catch (e) { r = null; } if (r && !(k && r.error === 'en_curso')) break; if (cuerpo.accion === 'leer') await new Promise(f => setTimeout(f, 6000));
    }
    if (r && r.saldo != null) A.avisaSaldo(r.saldo);
    if (!v.vivo) { // cerró la ventana mientras se leía: la foto ya está pagada, así que se guarda para «el último dibujo»
      if (r && r.lectura && cuerpo.accion === 'leer') try { localStorage.setItem(LS(), JSON.stringify({ L: r.lectura, texto: cuerpo.texto, ref: cuerpo.peticion, quedan: r.quedan })); } catch (e) { /* sin almacenamiento */ }
      return;
    } v.pon(); if (r && r.quedan != null && cuerpo.accion !== 'leer') { quedan = r.quedan; guarda(); }
    if (!r) return mal(cuerpo.accion === 'leer' ? 'Se ha cortado la conexión. Si no se termina, tus créditos vuelven solos en unos minutos.' : 'Se ha cortado la conexión. Vuelve a intentarlo.'); if (r.error) return mal(fallo(r.error));
    try { bien(r); } catch (e) { console.error('[dibujo]', e); mal('No se ha podido dibujar en la pizarra. Vuelve a intentarlo.'); }
  }
  const dibujo = () => `<svg viewBox="0 0 800 500" role="img" aria-label="Dibujo de ${esc(nombre)}">${A.dibujo(aPizarra(L))}</svg>`;

  function ver(error) {
    v.alVolver = null; const n = q => L.jugadores.filter(q).length, gk = n(j => j.portero), a = n(j => j.equipo === 'A' && !j.portero), b = n(j => j.equipo === 'B' && !j.portero), c = n(j => j.equipo === 'C' && !j.portero), S = C.saldo();
    const cuenta = [b ? `${a} contra ${b}` : C.cuantos(a, 'jugador', 'jugadores'), c && C.cuantos(c, 'comodín', 'comodines'), gk && C.cuantos(gk, 'portero', 'porteros')].filter(Boolean).join(' + ');
    K.innerHTML = `<div class="g"><div><div class="esc">${dibujo()}</div><dl class="dat"><div><dt>Jugadores</dt><dd>${esc(cuenta)}</dd></div><div><dt>Tema</dt><dd>${esc(L.ficha.tema)}</dd></div>${L.ficha.largo_m && L.ficha.ancho_m ? `<div><dt>Espacio</dt><dd>${esc(L.ficha.largo_m)} x ${esc(L.ficha.ancho_m)} m</dd></div>` : ''}${L.ficha.minutos ? `<div><dt>Tiempo</dt><dd>${esc(L.ficha.minutos)} min</dd></div>` : ''}</dl>${foto ? `<details class="mi"${window.innerWidth > 900 ? ' open' : ''}><summary>Tu foto, para comparar</summary><img alt="Foto del ejercicio dibujado a mano" src="${foto}"></details>` : ''}</div>
      <div>${av(error)}<div class="c du">${quedan < 1 ? '<h3>¿Hay algo que corregir?</h3><p>Ya no quedan cambios incluidos en esta foto. Puedes corregir la ficha aquí abajo y mover los jugadores a mano en la pizarra.</p>' : `<h3>${L.preguntas.length ? 'Esto no ha quedado claro' : '¿Hay algo que corregir?'}</h3>${L.preguntas.length ? '<p>Contesta solo a lo que quieras.</p>' : ''}${L.preguntas.map((q, i) => `<label for="dibu-p${i}">${esc(q)}</label><input id="dibu-p${i}" data-p="${i}" maxlength="500" value="${esc(resp[i])}">`).join('')}
        <label for="dibu-c">${L.preguntas.length ? 'Otra corrección (opcional)' : 'Escribe el cambio'}</label><textarea id="dibu-c" rows="2" maxlength="800" placeholder="Por ejemplo: falta un defensa a la derecha">${esc(cambio)}</textarea><button type="button" class="pri" data-x="corrige">Aplicar al dibujo y a la ficha</button><p class="t" style="margin:8px 0 0">Sin gastar más créditos. ${quedan === 1 ? 'Te queda 1 cambio' : `Te quedan ${quedan} cambios`} con esta foto.</p>`}${atras.length ? '<button type="button" class="dos" data-x="des">Volver a la versión anterior</button>' : ''}</div>
      <div class="c"><label for="dibu-n">Nombre del ejercicio</label><input id="dibu-n" maxlength="90" value="${esc(nombre)}" style="margin:4px 0 12px"><label for="dibu-d">Explicación de la ficha</label><textarea id="dibu-d" rows="7" maxlength="4000">${esc(desc)}</textarea>
        <button type="button" class="ok" data-x="pizarra">Guardar y abrir en la pizarra</button><button type="button" class="dos" data-x="banco">Guardar solo en Mis ejercicios</button>${S && S.costes ? `<button type="button" class="dos" data-x="anima">Guardar y animar (${C.cred(S.costes.animar)})</button>` : ''}<p class="t" style="margin:8px 0 0">En la pizarra puedes mover cualquier ficha a mano.</p><hr><button type="button" class="dos" data-x="otra">Empezar con otra foto</button></div></div></div>`;
    K.querySelectorAll('[data-p]').forEach(i => i.oninput = () => resp[+i.dataset.p] = i.value); if ($('#dibu-c')) $('#dibu-c').oninput = e => cambio = e.target.value; $('#dibu-n').oninput = e => { nombre = e.target.value; tocado = true; }; $('#dibu-d').oninput = e => { desc = e.target.value; tocado = true; };
    const d = $('[data-x=des]'); if (d) d.onclick = () => { poner(atras.pop()); guarda(); ver(); };
    const co = $('[data-x=corrige]'); if (co) co.onclick = () => {
      if (!cambio.trim() && !resp.some(x => x.trim())) { (K.querySelector('[data-p]') || $('#dibu-c')).focus(); return A.avisa(L.preguntas.length ? 'Contesta alguna pregunta o escribe el cambio.' : 'Escribe qué quieres cambiar.', 'warning'); }
      const l = tocado ? { ...L, ficha: { ...L.ficha, titulo: nombre, descripcion: desc.split('\n').map(x => x.trim()).filter(Boolean) } } : L; // lo que haya escrito a mano en la ficha también cuenta
      trabajar({ accion: 'corregir', peticion: ref, lectura: l, texto, respuestas: L.preguntas.map((q, i) => ({ pregunta: q, respuesta: resp[i] })), cambio }, 'Aplicando tus cambios', r => { atras.push(l); poner(r.lectura); guarda(); ver(); }, ver);
    };
    ['pizarra', 'banco', 'anima'].forEach(q => { const e = $(`[data-x=${q}]`); if (e) e.onclick = () => guardar(q, e); });
    $('[data-x=otra]').onclick = () => { lienzo = null; foto = ''; texto = ''; pedir(); }; v.el.scrollTop = 0;
  }
  async function guardar(donde, b) {
    if (!nombre.trim()) { $('#dibu-n').focus(); return A.avisa('Ponle un nombre al ejercicio.', 'warning'); }
    const letra = b.textContent; K.querySelectorAll('button').forEach(x => x.disabled = true); b.textContent = 'Guardando…';
    try {
      const f = aFicha(L, nombre.trim(), desc.trim()); f.thumbnail_svg = await C.miniatura(f.board_data);
      const r = await supabaseClient.from('custom_exercises').insert([f]).select('id'); if (r.error) throw r.error; const id = r.data[0].id;
      try { localStorage.removeItem(LS()); } catch (e) { /* sin almacenamiento */ }
      v.cerrar(); if (donde === 'banco') return A.avisa('Guardado en Mis ejercicios.', 'success');
      await ejBancoCargar(id); ejSaveHistory(); if (typeof ejShowTab === 'function') ejShowTab('pizarra', document.querySelector('.ej-nav-btn[title=Pizarra]'));
      if (donde === 'anima') return animar(id, f);
      A.avisa('Tu dibujo ya está en la pizarra y guardado en Mis ejercicios.', 'success');
    } catch (e) { K.querySelectorAll('button').forEach(x => x.disabled = false); b.textContent = letra; if (v.vivo) ver('No se ha podido guardar: ' + (e && e.message || e)); else A.avisa('No se ha podido abrir en la pizarra: ' + (e && e.message || e), 'error'); }
  }
  pedir();
}
// La animación es la de siempre, con sus créditos. Cambian dos cosas: pide pases libres después de las flechas y las flechas solo salen al principio
function animar(id, f) {
  A.abrir(f.board_data, { nombre: f.name, objetivo: f.objectives, descripcion: f.description, notas: 'En la animación: primero la jugada de las flechas; después el balón se mueve libre, de 8 a 10 pases en total, cumpliendo siempre las reglas del ejercicio.', medidas: f.field_length ? `${f.field_length} x ${f.field_width} m` : '' }, {
    texto: 'Guardar y abrir en la pizarra', nota: 'En la pizarra, las flechas se ven solo en el primer paso.', usar: async bd => {
      bd = flechasAlPrincipio(bd); const w = await supabaseClient.from('custom_exercises').update({ board_data: bd }).eq('id', id).select('id'); if (w.error) throw w.error; if (!w.data || !w.data.length) throw new Error('el ejercicio ya no existe');
      await ejBancoCargar(id); A.avisa('Animación guardada en el ejercicio.', 'success');
    } });
}

/* ---------- 4. Botón, en la fila de arriba de la Pizarra ---------- */
function activo() { try { const q = new URLSearchParams(location.search).get('dibujo'); if (q !== null) localStorage.setItem('ej_dibujo', q === '1' ? '1' : '0'); return localStorage.getItem('ej_dibujo') === '1'; } catch (e) { return false; } }
function boton() {
  const g = document.getElementById('eic-barra'); if (!g || document.getElementById('dibu-piz')) return; const b = document.createElement('button');
  b.type = 'button'; b.id = 'dibu-piz'; b.title = 'Sube la foto de un ejercicio dibujado a mano y pásalo a la pizarra'; b.textContent = 'Desde foto'; b.onclick = abrir; g.insertBefore(b, g.children[1] || null); if (typeof ejFranjaAjustar === 'function') ejFranjaAjustar();
}
window.ejDibujo = { aPizarra, aFicha, flechasAlPrincipio };
function init() { if (!activo()) return; window.ejDibujo.abrir = abrir; let p = false; new MutationObserver(() => { if (!p) { p = true; setTimeout(() => { p = false; boton(); }, 60); } }).observe(document.body, { childList: true, subtree: true }); boton(); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
