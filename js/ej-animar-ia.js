// ========== EJ-ANIMAR-IA.JS — «Animar con IA» en la pizarra y en el planificador ==========
// La IA devuelve dónde está cada jugador y el balón al final de cada fase; aquí se convierte en los fotogramas
// de la pizarra (animFrames), así que se puede corregir a mano, guardar y descargar en vídeo como cualquier otra.
// Los créditos los lleva la función taller-ia de Supabase; aquí solo se enseñan.
(function () {
'use strict';
// Mientras PARA_TODOS sea false, los botones solo salen en el navegador donde se haya abierto el HUB
// una vez con ?animaria=1 al final de la dirección (con ?animaria=0 se vuelven a quitar).
const PARA_TODOS = false;
const RUEDA = 14; // radio de una ficha a escala 1
const OBST = { manikin: 11, cone: 8, marker: 0, hurdle: 14, bench: 16, stickRed: 5, stickYellow: 5, smallGoal: 20, goalSmall: 20, goalMedium: 28, goalLarge: 34, wall: 20 }; // hueco que ocupa cada material
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const copia = o => JSON.parse(JSON.stringify(o));
const avisa = (t, tipo) => (typeof ejToast === 'function' ? ejToast(t, tipo) : showToast(t, tipo));

/* ---------- 1. Hablar con el servidor ---------- */
async function llamar(cuerpo) {
  let jwt = null;
  if (localStorage.getItem('cm_auth') === 'supabase') { const s = await supabaseClient.auth.getSession(); jwt = s.data.session && s.data.session.access_token; }
  else jwt = localStorage.getItem('hub_supabase_jwt'); // sesion-jwt.js lo renueva si está caducado
  if (!jwt) return { error: 'sesion' };
  const r = await fetch(SUPABASE_URL + '/functions/v1/taller-ia', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY, Authorization: 'Bearer ' + jwt }, body: JSON.stringify(cuerpo) });
  return JSON.parse(await r.text());
}
const FALLO = {
  sesion: 'Tu sesión ha caducado. Sal del HUB, vuelve a entrar e inténtalo otra vez.',
  cerrado: 'Esta función todavía no está disponible en tu cuenta.',
  sin_saldo: 'No te quedan créditos suficientes.',
  sin_jugadores: 'Coloca primero a los jugadores en la pizarra.',
  tope: 'Hoy se ha llegado al límite diario del HUB. Mañana vuelve a estar disponible. No se te ha cobrado nada.',
  ocupada: 'El planificador está saturado en este momento. No se te ha cobrado nada; prueba en unos minutos.',
  en_curso: 'Tienes otra petición en marcha. Espera a que termine.',
  devuelto: 'No se terminó y se te han devuelto los créditos. Vuelve a intentarlo.',
  no_posible: 'Con este dibujo y este texto no queda claro qué tiene que pasar. No se te ha cobrado nada.'
};
const fallo = e => FALLO[e] || 'No ha salido bien y no se te ha cobrado nada. Vuelve a intentarlo.';

const htmlComprar = S => S.comprar ? `<a class="bt pri" target="_blank" rel="noopener" href="${esc(S.comprar)}">Comprar ${S.paquete} créditos por ${esc(S.precio)}</a><p class="t" style="margin-top:8px">Se abre en otra pestaña. Al volver aquí verás el saldo nuevo.</p>` : '<p class="t">La compra de créditos todavía no está abierta.</p>';

/* ---------- 2. Del dibujo a los datos que lee la IA ---------- */
// Los colores se mandan con su nombre, porque los textos hablan de «los rojos» o «las flechas azules»
function nombreColor(c) {
  const pal = EJ_TEAM_COLORS[c], m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(pal ? pal.fill : c || ''); if (!m) return '';
  const [r, g, b] = m.slice(1).map(v => parseInt(v, 16)), M = Math.max(r, g, b), d = M - Math.min(r, g, b);
  if (d < 40) return M > 200 ? 'blanco' : M > 80 ? 'gris' : 'negro';
  const h = (M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
  return h < 15 || h >= 345 ? 'rojo' : h < 42 ? 'naranja' : h < 68 ? 'amarillo' : h < 165 ? 'verde' : h < 195 ? 'azul claro' : h < 255 ? 'azul' : h < 290 ? 'morado' : 'rosa';
}
function datosPizarra(bd) {
  const color = p => { const q = ejColoresResolver([{ ...p }])[0]; return nombreColor(q.hasVest && q.vestColor ? q.vestColor : ejFichaColores(q, q.color).fill); }; // el mismo color con el que la pinta la pizarra
  // En los dibujos de «tarea» el rol solo elige la camiseta (hay quien usa la de portero para un equipo entero): manda el color
  const eq = p => { const c = color(p), con = t => (c ? `${t} (${c})` : t); return p.team === 'my' ? con('mi equipo') : p.team === 'rival' ? con('rival') : p.porteroApoyo ? con('portero, apoya a todos') : p.rol === 'comodin' ? con('comodín o portero') : 'color ' + (c || p.color); };
  const dorsal = p => p.showNumber !== false && p.number > 0;
  const flechas = [], lineas = [];
  (bd.lines || []).forEach(l => {
    const pt = l.points && l.points.length > 1 ? l.points : null, a = pt ? pt[0] : { x: l.x1, y: l.y1 }, b = pt ? pt[pt.length - 1] : { x: l.x2, y: l.y2 };
    if (a.x == null || b.x == null) return;
    if (l.hasArrow || l.type === 'curved' || l.type === 'dribble') flechas.push({ color: nombreColor(l.color), tipo: l.type === 'dribble' ? 'conduccion' : l.type === 'curved' ? 'curva' : 'recta', discontinua: !!l.dashed, desde: [a.x, a.y], hasta: [b.x, b.y] });
    else lineas.push({ desde: [a.x, a.y], hasta: [b.x, b.y] });
  });
  return {
    campo: bd.fieldType || 'full', flechas, lineas,
    jugadores: (bd.players || []).map(p => ({ id: p.id, equipo: eq(p), numero: dorsal(p) ? p.number : '', portero: dorsal(p) && p.number == 1 && (p.team !== 'tarea' || !!p.porteroApoyo), x: p.x, y: p.y })),
    material: (bd.equipment || []).map(m => ({ id: m.id, tipo: m.eqType, x: m.x, y: m.y, giro: m.rotation || 0 })),
    zonas: (bd.shapes || []).map(s => s.type === 'rect' ? { forma: 'rectangulo', x: s.x, y: s.y, ancho: s.w, alto: s.h } : { forma: 'elipse', x: s.cx - s.rx, y: s.cy - s.ry, ancho: 2 * s.rx, alto: 2 * s.ry }).filter(z => isFinite(z.x) && isFinite(z.ancho)),
    textos: (bd.texts || []).map(t => ({ texto: t.text, x: t.x, y: t.y }))
  };
}

/* ---------- 3. De las fases de la IA a los fotogramas de la pizarra ---------- */
// Si la recta de un jugador pasa por encima de un material, lo rodea
function rodeo(a, b, obs) {
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy); if (L < 6) return null;
  const ux = dx / L, uy = dy / L, via = [];
  obs.forEach(o => {
    const t = (o.x - a.x) * ux + (o.y - a.y) * uy; if (t < 4 || t > L - 4) return;
    const d = (o.x - a.x) * -uy + (o.y - a.y) * ux; if (Math.abs(d) >= o.r) return;
    const lado = d >= 0 ? -1 : 1, s = (o.r + 4) * lado; via.push({ t, x: o.x - uy * s, y: o.y + ux * s });
  });
  if (!via.length) return null;
  const P = [a, ...via.sort((p, q) => p.t - q.t), b], pts = [], n = 24; let tot = 0; const c = [0];
  for (let i = 1; i < P.length; i++) { tot += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y); c.push(tot); }
  for (let k = 0; k <= n; k++) { const s = tot * k / n; let i = 1; while (i < P.length - 1 && c[i] < s) i++; const f = (s - c[i - 1]) / ((c[i] - c[i - 1]) || 1); pts.push({ x: +(P[i - 1].x + (P[i].x - P[i - 1].x) * f).toFixed(1), y: +(P[i - 1].y + (P[i].y - P[i - 1].y) * f).toFixed(1) }); }
  for (let v = 0; v < 2; v++) for (let k = 1; k < n; k++) { pts[k].x = +((pts[k - 1].x + 2 * pts[k].x + pts[k + 1].x) / 4).toFixed(1); pts[k].y = +((pts[k - 1].y + 2 * pts[k].y + pts[k + 1].y) / 4).toFixed(1); }
  return pts;
}
function aFotogramas(bd, fases) {
  bd = copia(bd); bd.equipment = bd.equipment || [];
  const J = bd.players, esc0 = J.map(p => p.scale || 1).sort((a, b) => a - b)[J.length >> 1] || 1, r = RUEDA * esc0;
  let balones = bd.equipment.filter(e => e.eqType === 'ball'), nuevo = null;
  if (!balones.length && fases.some(f => f.balones.length)) { // el dibujo no traía balón
    const id = [].concat(J, bd.lines || [], bd.shapes || [], bd.texts || [], bd.equipment, bd.connections || []).reduce((m, e) => Math.max(m, e.id || 0), 0) + 1;
    const p0 = fases.find(f => f.balones.length).balones[0], q = J.find(p => p.id === p0.jugador) || p0;
    nuevo = { id, x: q.x + r, y: q.y + r * .8, color: null, scale: +(.42 * esc0).toFixed(2), eqType: 'ball', rotation: 0 }; bd.equipment.push(nuevo); balones = [nuevo];
  }
  const obs = bd.equipment.filter(e => OBST[e.eqType]).map(e => ({ x: e.x, y: e.y, r: OBST[e.eqType] * (e.scale || 1) + r * .85 }));
  const pos = {}, bal = {}, dueno = {}; J.forEach(p => pos[p.id] = { x: p.x, y: p.y });
  const pie = id => { const p = pos[id]; return { x: +(p.x + r * (p.x > 760 ? -.9 : .9)).toFixed(1), y: +(p.y + r * (p.y > 470 ? -.8 : .8)).toFixed(1) }; };
  balones.forEach(b => { bal[b.id] = { x: b.x, y: b.y }; let m = r + 16; J.forEach(p => { const d = Math.hypot(p.x - b.x, p.y - b.y); if (d < m) { m = d; dueno[b.id] = p.id; } }); });
  const foto = () => ({ players: J.map(p => ({ id: p.id, ...pos[p.id] })), equipment: bd.equipment.map(e => ({ id: e.id, x: bal[e.id] ? bal[e.id].x : e.x, y: bal[e.id] ? bal[e.id].y : e.y })), trajectories: [] });
  const F = [foto()]; let tid = 9e8;
  const textos = ['Posición inicial'];
  fases.forEach(f => {
    const antes = F[F.length - 1], de = {}, camino = {};
    antes.players.forEach(p => de[p.id] = { x: p.x, y: p.y });
    f.mov.forEach(m => { if (!pos[m.id]) return; const q = { x: m.x, y: m.y };
      obs.forEach(o => { const d = Math.hypot(q.x - o.x, q.y - o.y); if (d < o.r) { const a = d > .5 ? Math.atan2(q.y - o.y, q.x - o.x) : Math.PI / 2; q.x = +(o.x + Math.cos(a) * o.r).toFixed(1); q.y = +(o.y + Math.sin(a) * o.r).toFixed(1); } });
      pos[m.id] = q; const c = rodeo(de[m.id], q, obs); if (c) camino[m.id] = c; });
    const llevaba = { ...dueno };
    f.balones.forEach(b => { const id = b.id === 0 && nuevo ? nuevo.id : b.id; if (!bal[id]) return; if (b.jugador != null && pos[b.jugador]) dueno[id] = b.jugador; else { delete dueno[id]; bal[id] = { x: b.x, y: b.y }; } });
    Object.keys(bal).forEach(id => { if (dueno[id] != null) bal[id] = pie(dueno[id]); });
    const mete = (id, pts) => antes.trajectories.push({ id: ++tid, type: 'freehand', isMovement: true, linkedId: +id, points: pts, color: 'transparent', strokeWidth: 0 });
    Object.keys(camino).forEach(id => { mete(id, camino[id]); Object.keys(bal).forEach(b => { if (dueno[b] == id && llevaba[b] == id) { const a = antes.equipment.find(e => e.id == b), z = bal[b], c = camino[id], n = c.length - 1; mete(b, c.map((p, k) => { const t = k / n; return { x: +(p.x + (a.x - c[0].x) * (1 - t) + (z.x - c[n].x) * t).toFixed(1), y: +(p.y + (a.y - c[0].y) * (1 - t) + (z.y - c[n].y) * t).toFixed(1) }; })); } }); });
    F.push(foto()); textos.push(f.texto);
  });
  bd.animFrames = F; bd.animMode = true;
  return { bd, textos };
}

/* ---------- 4. Vista previa: el dibujo lo hace la propia pizarra ---------- */
function dibujo(bd) { // pinta estos datos con ejRenderSVG y deja la pizarra como estaba
  let svg = document.getElementById('ej-svg'), mio = null;
  if (!svg) { mio = svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.id = 'ej-svg'; svg.style.display = 'none'; document.body.appendChild(svg); }
  const K = ['players', 'lines', 'shapes', 'texts', 'equipment', 'connections', 'fieldType', 'fieldFondo', 'fieldColor', 'showCarriles', 'showZonas', 'showRejilla', 'showEII', 'selectedId', 'multiSel', '_exporting', 'animMode', 'miKit', 'myGkColor', 'rivalGkColor'], antes = {};
  K.forEach(k => antes[k] = ejP[k]);
  const c = copia(bd); let html = '';
  try {
    if (c.teamColors) { ejP.myGkColor = c.teamColors.myGk || ejP.myGkColor; ejP.rivalGkColor = c.teamColors.rivalGk || ejP.rivalGkColor; }
    ejP.players = ejColoresResolver(c.players || []); ['lines', 'shapes', 'texts', 'equipment', 'connections'].forEach(k => ejP[k] = c[k] || []);
    ejP.fieldType = c.fieldType || 'full'; ejFondoCargar(c); ejP.showCarriles = !!c.showCarriles; ejP.showZonas = !!c.showZonas; ejP.showRejilla = !!c.showRejilla;
    ejP.showEII = false; ejP.selectedId = null; ejP.multiSel = []; ejP._exporting = true; ejP.animMode = false;
    ejRenderSVG(); html = svg.innerHTML;
  } finally { K.forEach(k => ejP[k] = antes[k]); if (mio) mio.remove(); else ejRenderSVG(); }
  return html.replace(/(\s)id="([^"]+)"/g, '$1id="ia-$2"').replace(/url\(#([^)]+)\)/g, 'url(#ia-$1)').replace(/href="#([^"]+)"/g, 'href="#ia-$1"');
}
function visor(caja, alCambiar) {
  let F = null, P = [], n = 0, t = 0, id = 0, ult = 0;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 800 500'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Vista previa del ejercicio'); caja.appendChild(svg);
  const pinta = () => { if (!F) return; const s = Math.min(Math.floor(t), F.length - 2), f = t - s;
    P.forEach(o => { const a = o.a[s], b = o.a[s + 1], tr = o.tr[s]; let x, y;
      if (tr) { const k = f * (tr.length - 1), i = Math.min(Math.floor(k), tr.length - 2), g = k - i; x = tr[i].x + (tr[i + 1].x - tr[i].x) * g; y = tr[i].y + (tr[i + 1].y - tr[i].y) * g; } else { x = a.x + (b.x - a.x) * f; y = a.y + (b.y - a.y) * f; }
      o.g.setAttribute('transform', o.jug ? `translate(${x},${y})` : `translate(${x - o.x0},${y - o.y0}) ${o.base}`); });
    const v = Math.min(F.length - 1, Math.ceil(t - .02)); if (v !== n) { n = v; alCambiar(n, !!id); } };
  const paso = ahora => { t += Math.max(0, ahora - ult) / 960; ult = ahora; if (t >= F.length - 1) { t = F.length - 1; pinta(); id = 0; alCambiar(n, false); return; } pinta(); id = requestAnimationFrame(paso); };
  const api = {
    poner(bd) { api.parar(); svg.innerHTML = dibujo(bd); F = bd.animFrames && bd.animFrames.length > 1 ? bd.animFrames : null; t = 0; n = 0; P = [];
      if (F) { [['players', 'player'], ['equipment', 'equipment']].forEach(([k, tipo]) => bd[k].forEach(e => { const g = svg.querySelector(`g[data-type="${tipo}"][data-id="${e.id}"]`), a = F.map(f => f[k].find(q => q.id === e.id) || e); if (!g || !a.some(q => q.x !== a[0].x || q.y !== a[0].y)) return;
        P.push({ g, a, jug: tipo === 'player', x0: e.x, y0: e.y, base: g.getAttribute('transform') || '', tr: F.map(f => { const w = (f.trajectories || []).find(q => q.linkedId === e.id); return w && w.points; }) }); })); pinta(); } },
    jugar() { if (!F) return; if (t >= F.length - 1) t = 0; ult = performance.now(); id = requestAnimationFrame(paso); alCambiar(n, true); },
    parar() { if (id) cancelAnimationFrame(id); id = 0; }, ir(i) { api.parar(); t = i; n = -1; pinta(); }, get juega() { return !!id; }
  };
  return api;
}

/* ---------- 5. Ventana ---------- */
const CSS = `#eia{position:fixed;inset:0;z-index:99000;background:#0f172a;color:#e2e8f0;overflow:auto;font:15px/1.45 Inter,system-ui,sans-serif}#eia *{box-sizing:border-box}#eia .in{max-width:1280px;margin:0 auto;padding:14px 18px 40px}
#eia header{display:flex;gap:12px;align-items:center;margin-bottom:12px;flex-wrap:wrap}#eia h2{font-size:20px;margin:0;color:#fff;flex:1;min-width:180px;overflow-wrap:anywhere}#eia h3{font-size:16px;margin:0 0 8px;color:#fff}#eia p{margin:0 0 10px}
#eia button,#eia a.bt{font:inherit;color:#e2e8f0;background:#1e293b;border:1px solid #3b4a63;border-radius:8px;min-height:42px;padding:8px 14px;cursor:pointer;text-decoration:none;display:inline-block;text-align:center}#eia button:hover{background:#2a3a55}#eia button:disabled{opacity:.5;cursor:default}#eia :focus-visible{outline:3px solid #c4b5fd;outline-offset:2px}
#eia .pri,#eia a.bt.pri{background:#7c3aed;border-color:#7c3aed;color:#fff;font-weight:700;width:100%}#eia button.pri:hover,#eia a.pri:hover{background:#6d28d9}#eia .ok{background:#16a34a;border-color:#16a34a;color:#fff;font-weight:700;width:100%}#eia button.ok:hover{background:#15803d}
#eia .g{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:16px;align-items:start}#eia .c{background:#1b2639;border-radius:12px;padding:16px}#eia .esc{border-radius:12px;overflow:hidden;background:#0a1120}#eia .esc svg{display:block;width:100%;height:auto}
#eia .cr{background:#2e1065;color:#ddd6fe;border-radius:8px;padding:8px 12px;font-weight:600;font-variant-numeric:tabular-nums}#eia textarea{width:100%;font:inherit;background:#0f172a;color:#fff;border:1px solid #475569;border-radius:8px;padding:9px 11px;resize:vertical;margin:4px 0 12px}#eia label{font-weight:600;color:#fff}
#eia .m{display:flex;gap:8px;align-items:center;margin-top:10px;flex-wrap:wrap}#eia .m .n{min-width:42px;padding:8px}#eia .m .n[aria-current=true]{background:#7c3aed;border-color:#7c3aed;color:#fff}#eia .fase{margin-top:10px;font-size:17px;color:#fff;min-height:50px}#eia .av{background:#422006;color:#fde68a;border-radius:8px;padding:10px 12px;margin-bottom:12px}#eia .av ul{margin:4px 0 0;padding-left:18px}#eia .t{color:#a9b6c9}#eia hr{border:0;border-top:1px solid #334155;margin:16px 0}
#eia .bar{height:6px;border-radius:3px;background:#334155;overflow:hidden;margin:12px 0}#eia .bar i{display:block;height:100%;width:35%;background:#a78bfa;border-radius:3px;animation:eia 1.6s ease-in-out infinite alternate}@keyframes eia{from{transform:translateX(0)}to{transform:translateX(186%)}}@media (prefers-reduced-motion:reduce){#eia .bar i{animation:none;width:100%}}
@media (max-width:900px){#eia .g{grid-template-columns:1fr}#eia .in{padding:12px 12px 30px}}
.eia-b{background:#7c3aed!important;color:#fff!important;border-color:#7c3aed!important}#eia-piz{position:absolute;right:12px;bottom:12px;z-index:6;background:#7c3aed;color:#fff;border:0;border-radius:9px;padding:9px 14px;font:700 14px Inter,system-ui,sans-serif;cursor:pointer;box-shadow:0 2px 10px #0007}#eia-piz:hover{background:#6d28d9}`;
function css() { if (document.getElementById('eia-css')) return; const s = document.createElement('style'); s.id = 'eia-css'; s.textContent = CSS; document.head.appendChild(s); }

// op.usar(bd): qué hacer con la animación elegida; op.texto: letra del botón
function abrir(bd0, ej, op) {
  if (document.getElementById('eia')) return;
  css(); const base = copia(bd0), f0 = base.animFrames && base.animFrames[0]; // siempre se parte de la posición inicial
  if (f0) { [['players'], ['equipment']].forEach(([k]) => (base[k] || []).forEach(e => { const q = (f0[k] || []).find(z => z.id === e.id); if (q) { e.x = q.x; e.y = q.y; } })); }
  delete base.animFrames; base.animMode = false;
  const el = document.createElement('div'); el.id = 'eia'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Animar ejercicio');
  el.innerHTML = `<div class="in"><header><h2>Animar: ${esc(ej.nombre || 'ejercicio de la pizarra')}</h2><span class="cr" aria-live="polite">Créditos: …</span><button type="button" data-x="cerrar">Cerrar</button></header><div class="g"><div><div class="esc"></div><div class="m" hidden></div><div class="fase" aria-live="polite"></div></div><div class="c" data-x="panel"></div></div></div>`;
  const antesFoco = document.activeElement, desb = document.body.style.overflow; document.body.style.overflow = 'hidden'; document.body.appendChild(el);
  const $ = s => el.querySelector(s), panel = $('[data-x=panel]'), mandos = $('.m'), texto = $('.fase');
  let S = null, res = null, vivo = true, ocupado = false, indic = '', cambio = '', textos = [];
  const v = visor($('.esc'), (i, j) => { if (!res) return; texto.textContent = (i ? i + '. ' : '') + textos[i]; mandos.querySelectorAll('.n').forEach((b, k) => b.setAttribute('aria-current', k === i)); mandos.firstChild.textContent = j ? 'Parar' : 'Reproducir'; });
  v.poner(base);
  const cerrar = () => { if (res && !res.usada && !confirmado) { confirmado = true; $('[data-x=cerrar]').textContent = 'Cerrar sin guardar'; avisa('Todavía no has guardado la animación. Pulsa «Cerrar sin guardar» si no la quieres.', 'warning'); return; } vivo = false; v.parar(); el.remove(); document.body.style.overflow = desb; document.removeEventListener('keydown', tecla); window.removeEventListener('focus', saldo); if (antesFoco && antesFoco.focus) antesFoco.focus(); };
  let confirmado = false;
  const tecla = e => { if (e.key === 'Escape') { e.stopPropagation(); cerrar(); } };
  document.addEventListener('keydown', tecla); $('[data-x=cerrar]').onclick = cerrar;
  const pon = n => { if (S && n != null) S.saldo = n; $('.cr').textContent = S ? `Créditos: ${S.saldo}` : 'Créditos: –'; };
  async function saldo() { if (ocupado) return; let r; try { r = await llamar({ accion: 'saldo' }); } catch (e) { r = { error: 'red' }; } if (!vivo || ocupado) return; if (r.error) { if (!S) { pon(); panel.innerHTML = `<div class="av">${esc(r.error === 'red' ? 'No hay conexión con el servidor. Cierra la ventana y vuelve a intentarlo.' : fallo(r.error))}</div>`; } return; } const primera = !S, tenia = S && S.saldo; S = r; pon(); if (primera || (tenia < r.coste) !== (r.saldo < r.coste)) pinta(); }
  const cuesta = () => `${S.coste} créditos`;
  const comprar = () => htmlComprar(S);
  const sinPistas = !(ej.descripcion || '').trim() && !(base.lines || []).some(l => l.hasArrow || l.type === 'curved' || l.type === 'dribble');
  function pinta(error) {
    const pobre = S.saldo < S.coste, av = error ? `<div class="av" role="alert">${error}</div>` : '';
    if (!res) {
      panel.innerHTML = `${av}<h3>Qué va a pasar</h3><p>El planificador lee tu dibujo, las flechas y la explicación de la ficha, y mueve a los jugadores y el balón.</p>${sinPistas ? '<div class="av">Este ejercicio no tiene explicación ni flechas. Escribe abajo qué tiene que pasar.</div>' : ''}<label for="eia-i">${sinPistas ? 'Qué tiene que pasar' : '¿Algo que deba salir? (opcional)'}</label><textarea id="eia-i" rows="4" maxlength="600" placeholder="Por ejemplo: el 6 recibe, abre a banda y el 9 remata el centro">${esc(indic)}</textarea>${pobre ? `<p>Tienes ${S.saldo} ${S.saldo === 1 ? "crédito" : "créditos"} y cada animación gasta ${S.coste}.</p>${comprar()}` : `<button type="button" class="pri" data-x="ir">Animar (${cuesta()})</button><p class="t" style="margin:10px 0 0">Si no sale, los créditos se devuelven.</p>`}`;
      const i = $('#eia-i'); i.oninput = () => indic = i.value;
    } else {
      panel.innerHTML = `${av}${res.dudas.length ? `<div class="av"><b>Revisa estos puntos:</b><ul>${res.dudas.map(d => `<li>${esc(d)}</li>`).join('')}</ul></div>` : ''}<h3>Revisa la jugada</h3><p>Reprodúcela y comprueba que cumple las reglas de tu ejercicio.</p><button type="button" class="ok" data-x="usar">${esc(op.texto)}</button><p class="t" style="margin:8px 0 0">${esc(op.nota)}</p><hr><label for="eia-c">Pedir un cambio</label><textarea id="eia-c" rows="3" maxlength="600" placeholder="Por ejemplo: el defensa tiene que salir a presionar antes">${esc(cambio)}</textarea>${pobre ? comprar() : `<button type="button" style="width:100%" data-x="ir">Rehacer con el cambio (${cuesta()})</button>`}`;
      const c = $('#eia-c'); c.oninput = () => cambio = c.value;
      $('[data-x=usar]').onclick = async e => { const b = e.currentTarget; b.disabled = true; try { if (await op.usar(res.bd) === false) { b.disabled = false; return; } res.usada = true; cerrar(); } catch (x) { b.disabled = false; pinta('No se ha podido guardar: ' + esc(x && x.message || x)); } };
    }
    const ir = $('[data-x=ir]'); if (ir) ir.onclick = () => { if (res ? !cambio.trim() : sinPistas && !indic.trim()) { (res ? $('#eia-c') : $('#eia-i')).focus(); avisa(res ? 'Escribe qué quieres cambiar.' : 'Escribe qué tiene que pasar en el ejercicio.', 'warning'); return; } animar(); };
  }
  async function animar() {
    ocupado = true; v.parar(); const cuerpo = { accion: 'animar', peticion: crypto.randomUUID(), ej, piz: datosPizarra(base), indicacion: res ? cambio : indic }; if (res) cuerpo.anterior = res.fases;
    panel.innerHTML = '<h3>Preparando la jugada</h3><div class="bar"><i></i></div><p role="status">Puede tardar uno o dos minutos. No cierres esta ventana.</p>';
    let r = null;
    for (let k = 0; k < 20 && vivo; k++) { // si se corta la conexión, se vuelve a preguntar por la misma petición: no se cobra dos veces
      try { r = await llamar(cuerpo); } catch (e) { r = null; }
      if (r && !(k && r.error === 'en_curso')) break;
      await new Promise(f => setTimeout(f, 8000));
    }
    ocupado = false; if (!vivo) return;
    if (r && r.saldo != null) pon(r.saldo);
    if (!r) { saldo(); return pinta('Se ha cortado la conexión. Si la animación no se termina, tus créditos vuelven solos en unos minutos.'); }
    if (r.error) return pinta(esc(fallo(r.error)) + (r.dudas && r.dudas.length ? `<ul>${r.dudas.map(d => `<li>${esc(d)}</li>`).join('')}</ul>` : ''));
    const h = aFotogramas(base, r.fases); textos = h.textos; res = { bd: h.bd, fases: r.fases, dudas: r.dudas || [] }; cambio = ''; confirmado = false; $('[data-x=cerrar]').textContent = 'Cerrar';
    mandos.hidden = false; mandos.innerHTML = '<button type="button" style="min-width:112px">Reproducir</button>' + textos.map((t, i) => `<button type="button" class="n" title="${esc(t)}" aria-label="Fase ${i}: ${esc(t)}">${i}</button>`).join('');
    mandos.firstChild.onclick = () => { if (v.juega) { v.parar(); mandos.firstChild.textContent = 'Reproducir'; } else v.jugar(); };
    mandos.querySelectorAll('.n').forEach((b, i) => b.onclick = () => v.ir(i));
    v.poner(h.bd); v.ir(0); pinta(); v.jugar();
  }
  window.addEventListener('focus', saldo); panel.innerHTML = '<p class="t">Consultando tus créditos…</p>'; saldo(); $('[data-x=cerrar]').focus();
}

/* ---------- 6. Desde la pizarra ---------- */
const val = id => { const e = document.getElementById(id); return e ? e.value : ''; };
function desdePizarra() {
  if (!ejP.players.length) return avisa('Coloca primero a los jugadores en la pizarra.', 'warning');
  if (ejP.isPlaying) ejFrameStop();
  if (ejP.animMode) ejFrameSaveCurrent();
  const suya = ejEditandoId && ejPizarraDeId === ejEditandoId; // la ficha abierta es la de este dibujo
  const nueva = !ejEditandoId, usa = suya || nueva, medidas = usa && val('ej-largo') ? `${val('ej-largo')} x ${val('ej-ancho')} m` : '';
  const ej = usa ? { nombre: val('ej-nombre'), objetivo: val('ej-objetivos'), descripcion: val('ej-descripcion'), variantes: val('ej-variantes'), notas: val('ej-notas'), medidas } : { nombre: '' };
  abrir(ejProyBoardDataActual(), ej, { texto: 'Usar en la pizarra', nota: 'Podrás corregirla a mano, guardarla y descargar el vídeo.', usar: bd => {
    ejSaveHistory();
    bd.equipment.forEach(e => { if (!ejP.equipment.some(q => q.id === e.id)) { ejP.equipment.push(e); ejP.nextId = Math.max(ejP.nextId, e.id + 1); } });
    ejP.frames = bd.animFrames; ejP.currentFrame = 0; ejP.animMode = true; ejP.activeTool = 'select'; ejP._videoDesactualizado = true; ejFrameRestore(ejP.frames[0]);
    const tl = document.getElementById('ej-timeline-bar'); if (tl) tl.style.display = 'block'; ejRenderToolbar(); ejRenderSVG(); ejRenderTimeline();
    avisa('Animación puesta en la pizarra. Guarda el ejercicio para no perderla.', 'success');
  } });
}

/* ---------- 7. Desde el planificador ---------- */
async function desdeSesion(id) {
  try {
    const r = await supabaseClient.from('custom_exercises').select('id, club_id, coach_id, name, objectives, description, variants, coach_notes, field_width, field_length, board_data').eq('id', id).single();
    if (r.error) throw r.error; const d = r.data;
    if (!d.board_data || !(d.board_data.players || []).length) return avisa('Este ejercicio no tiene jugadores dibujados en la pizarra, así que no se puede animar.', 'warning');
    // Los de un entrenador autónomo no llevan club; en Modo Club valen también los del club
    const mio = [window.ejCoachId, typeof usuario !== 'undefined' && usuario && usuario.id].some(x => x != null && String(x) === String(d.coach_id));
    const delClub = d.club_id && typeof cmState !== 'undefined' && cmState.activo && String(d.club_id) === String(clubId);
    if (!mio && !delClub) return avisa('Este ejercicio es de otro entrenador. Cópialo a tu banco para animarlo.', 'warning');
    const tenia = (d.board_data.animFrames || []).length > 1;
    abrir(d.board_data, { nombre: d.name, objetivo: d.objectives, descripcion: d.description, variantes: d.variants, notas: d.coach_notes, medidas: d.field_length ? `${d.field_length} x ${d.field_width} m` : '' }, {
      texto: 'Guardar en el ejercicio', nota: tenia ? 'Sustituye la animación que ya tenía.' : 'Se guarda en tu banco. En la pizarra podrás corregirla y descargar el vídeo.', usar: async bd => {
        const w = await supabaseClient.from('custom_exercises').update({ board_data: bd }).eq('id', id).select('id'); if (w.error) throw w.error; if (!w.data || !w.data.length) throw new Error('el ejercicio ya no existe');
        avisa('Animación guardada en el ejercicio.', 'success');
      } });
  } catch (e) { avisa('No se pudo abrir el ejercicio: ' + (e && e.message || e), 'error'); }
}

/* ---------- 8. Botones ---------- */
const propio = id => typeof id === 'string' && id.indexOf('-') > 0; // los de la biblioteca TopLiderCoach llevan número y no tienen dibujo editable
function boton(clase, txt, alPulsar) { const b = document.createElement('button'); b.type = 'button'; b.className = clase; b.textContent = txt; b.title = 'Pone en movimiento a los jugadores y el balón'; b.onclick = e => { e.stopPropagation(); alPulsar(); }; return b; }
function poner() {
  const a = document.getElementById('ej-canvas-area'); if (a && !document.getElementById('eia-piz')) { const b = boton('', 'Animación automática', desdePizarra); b.id = 'eia-piz'; a.appendChild(b); }
  document.querySelectorAll('.tarea-card[data-ejid]').forEach(c => { const id = c.getAttribute('data-ejid'), z = c.querySelector('.tarea-acciones'); if (z && propio(id) && !z.querySelector('.eia-b')) z.insertBefore(boton('eia-b', 'Animar', () => desdeSesion(id)), z.firstChild); });
}
async function vueltaDePago() { // Stripe devuelve al HUB con ?ia_pago=cs_...
  const q = new URLSearchParams(location.search), id = q.get('ia_pago'); if (!id) return;
  q.delete('ia_pago'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
  try { const r = await llamar({ accion: 'pago', session_id: id }); if (r.estado === 'listo') avisa(`Pago recibido. Tienes ${r.saldo} créditos.`, 'success'); else if (r.estado === 'pendiente') avisa('El pago se está confirmando. Los créditos aparecerán en unos minutos.', 'info'); else avisa('No hemos podido comprobar el pago. Si se te ha cobrado, escríbenos.', 'warning'); }
  catch (e) { avisa('No hemos podido comprobar el pago ahora. Los créditos se sumarán solos en unos minutos.', 'warning'); }
}
function activo() { let v = null; try { const q = new URLSearchParams(location.search).get('animaria'); if (q !== null) localStorage.setItem('ej_animaria', q === '1' ? '1' : '0'); v = localStorage.getItem('ej_animaria'); } catch (e) {} return PARA_TODOS || v === '1'; }
function init() { vueltaDePago(); if (!activo()) return; css(); let p = false; const rev = () => { p = false; poner(); }; new MutationObserver(() => { if (!p) { p = true; setTimeout(rev, 60); } }).observe(document.body, { childList: true, subtree: true }); rev(); }
window.ejAnimarIA = { abrir, desdePizarra, desdeSesion, aFotogramas, datosPizarra, llamar, fallo, dibujo, css, htmlComprar, avisa, activo };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
