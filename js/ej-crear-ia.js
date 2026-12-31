// ========== EJ-CREAR-IA.JS — «Crear tarea con IA» y créditos dentro del planificador ==========
// El entrenador escribe lo que quiere, elige una de tres propuestas dibujadas en la pizarra del HUB, la ajusta con
// una frase y la añade al bloque de la sesión. Se carga después de ej-animar-ia.js, del que usa el servidor,
// el dibujo, los estilos y el interruptor ?animaria=1.
(function () {
'use strict';
const A = window.ejAnimarIA; if (!A) return;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n1 = v => String(Math.round(v * 10) / 10).replace('.', ',');
const cred = n => n + (n === 1 ? ' crédito' : ' créditos');
const quien = () => (typeof usuario !== 'undefined' && usuario && usuario.id != null ? String(usuario.id) : window.ejCoachId ? String(window.ejCoachId) : '');
const BLOQUES = { previo: 'Trabajo previo a campo', calentamiento: 'Calentamiento', principal: 'Parte Principal', enfriamiento: 'Parte Final', postcampo: 'Trabajo post-campo', porteros: 'Porteros' };

/* ---------- 1. De la tarea de la IA (en metros) a la pizarra y la ficha del HUB ---------- */
// Si el club ha elegido color para los comodines en su equipación, la pizarra usa ese; si no, uno que nadie lleve
const colorComodin = () => ['white', 'purple', 'green', 'black'].find(c => ![ejP.myColor, ejP.rivalColor, ejP.myGkColor, ejP.rivalGkColor].includes(c)) || 'white';
function aPizarra(t) {
  const k = Math.min(760 / t.largo, 470 / t.ancho), x0 = 400 - t.largo * k / 2, y0 = 250 - t.ancho * k / 2;
  const X = x => +(x0 + x * k).toFixed(1), Y = y => +(y0 + y * k).toFixed(1), E = +Math.max(.62, Math.min(1.1, .82 * k / 14)).toFixed(2), r = 14 * E;
  let id = 1; const num = { mi: 1, rival: 1 }, com = colorComodin(); let bal = null;
  const players = t.jugadores.map(j => {
    const G = j.portero, N = j.equipo === 'comodin', R = j.equipo === 'rival'; // un portero de apoyo juega con los dos equipos, pero lleva el 1 y el color de portero
    const p = { id: id++, x: X(j.x), y: Y(j.y), color: N && !G ? com : (R ? '@rival' : '@mi') + (G ? 'Gk' : ''), team: N ? 'tarea' : R ? 'rival' : 'my', number: G ? 1 : N ? 0 : ++num[j.equipo], scale: E, showNumber: G || !N, showName: false, name: '', estilo: 'circulo', hasVest: false };
    if (N) { if (G) p.porteroApoyo = true; else p.rol = 'comodin'; } if (j.id === t.balon) bal = p; return p;
  });
  const shapes = t.zonas.map(z => ({ id: id++, type: 'rect', x: X(z.x), y: Y(z.y), w: +(z.largo * k).toFixed(1), h: +(z.ancho * k).toFixed(1), color: '#ffffff', strokeWidth: 3, dashed: false, fill: 'none' }));
  const lines = t.lineas.map(l => ({ id: id++, type: 'line', x1: X(l.x1), y1: Y(l.y1), x2: X(l.x2), y2: Y(l.y2), color: '#ffffff', strokeWidth: 2, dashed: true, hasArrow: false }));
  const equipment = [], pon = (eqType, x, y, scale, rotation) => equipment.push({ id: id++, x, y, eqType, scale, rotation: rotation || 0, color: null });
  const puestas = new Set();
  t.zonas.forEach(z => [[z.x, z.y], [z.x + z.largo, z.y], [z.x, z.y + z.ancho], [z.x + z.largo, z.y + z.ancho]].forEach(c => { const q = c.map(v => v.toFixed(1)).join(); if (!puestas.has(q)) { puestas.add(q); pon('cone', X(c[0]), Y(c[1]), .5); } }));
  t.porterias.forEach(p => { // siempre rectas: el dibujo goalSmall es el único visto desde arriba. Los postes van sobre la línea y la red, por fuera
    const e = +(p.metros * k / 44.6).toFixed(3), [g, nx, ny] = { izquierda: [270, -1, 0], derecha: [90, 1, 0], arriba: [0, 0, -1], abajo: [180, 0, 1] }[p.lado];
    pon('goalSmall', +(X(p.x) + nx * 7.8 * e).toFixed(1), +(Y(p.y) + ny * 7.8 * e).toFixed(1), e, g);
  });
  t.material.forEach(m => pon(m.tipo, X(m.x), Y(m.y), +Math.max(.5, E * .8).toFixed(2)));
  if (bal) pon('ball', +(bal.x + r * (bal.x > 760 ? -.95 : .95)).toFixed(1), +(bal.y + r * (bal.y > 470 ? -.8 : .8)).toFixed(1), +(.42 * E).toFixed(2));
  return { players, lines, shapes, texts: [], equipment, connections: [], fieldType: 'blank', animFrames: [], animMode: false, medidas: { largo: +(800 / k).toFixed(1), ancho: +(500 / k).toFixed(1) } };
}
const espacio = t => (t.zonas.length === 1 ? [t.zonas[0].ancho, t.zonas[0].largo] : [t.ancho, t.largo]);
// Series, minutos y descanso para la ficha de la sesión
const ritmo = t => (t.series > 1 ? Object.assign({ nSeries: t.series, minSerie: t.minutos }, t.descanso ? { descSerie: t.descanso } : {}) : {});
const total = t => Math.max(1, Math.round(t.series * t.minutos + (t.series - 1) * t.descanso));
const tiempo = t => (t.series > 1 ? `${t.series} series de ${n1(t.minutos)} min${t.descanso ? `, con ${n1(t.descanso)} min de descanso` : ''}` : `${n1(t.minutos)} min seguidos`);
function cuenta(t) {
  const c = { mi: 0, rival: 0, comodin: 0, gk: 0 }; t.jugadores.forEach(j => { if (j.portero) c.gk++; else c[j.equipo]++; }); c.campo = c.mi + c.rival + c.comodin;
  c.txt = [c.rival ? `${c.mi} contra ${c.rival}` : cuantos(c.mi, 'jugador', 'jugadores'), c.comodin && cuantos(c.comodin, 'comodín', 'comodines'), c.gk && cuantos(c.gk, 'portero', 'porteros')].filter(Boolean).join(' + '); return c;
}
const cuantos = (n, uno, mas) => n + ' ' + (n === 1 ? uno : mas);
function material(t) {
  const N = { cone: 'conos', marker: 'marcadores', manikin: 'muñecos', stickYellow: 'picas', hurdle: 'vallas', ladder: 'escaleras', ringRed: 'aros' };
  const s = new Set(['Balones']); if (t.zonas.length) s.add('conos'); if (t.jugadores.some(j => j.equipo !== 'mi')) s.add('petos');
  t.material.forEach(m => s.add(N[m.tipo])); if (t.porterias.length) s.add(cuantos(t.porterias.length, 'portería', 'porterías')); return [...s].join(', ');
}
function aFicha(t) {
  const [a, l] = espacio(t), c = cuenta(t), j = t.jugadores.length;
  return { club_id: typeof cmState !== 'undefined' && cmState.activo && typeof clubId !== 'undefined' ? clubId : null, coach_id: quien() || null, name: t.titulo, category: t.categoria, tema: t.tema, game_phase: t.fase, difficulty: t.dificultad,
    duration_min: total(t), players_count: j, num_goalkeepers: c.gk || null, objectives: t.objetivo, description: t.reglas.concat('Tiempo: ' + tiempo(t) + '.').join('\n'), variants: t.variantes.join('\n') || null, coach_notes: t.claves.join('\n') || null,
    field_width: a, field_length: l, field_area: +(a * l).toFixed(1), eii: +(a * l / j).toFixed(2), eii_analysis: typeof ejTextoAnalisisEII === 'function' ? ejTextoAnalisisEII(a, l, j) : null, materials: material(t), board_data: aPizarra(t), source: 'custom' };
}
// La miniatura la pinta la propia pizarra; si aún no se ha abierto, se le deja un lienzo provisional
async function miniatura(bd) {
  let tmp = null; if (!document.getElementById('ej-svg')) { tmp = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); tmp.id = 'ej-svg'; tmp.setAttribute('viewBox', '0 0 800 500'); tmp.style.display = 'none'; document.body.appendChild(tmp); }
  let svg; try { svg = ejMiniaturaDeDatos(bd); } finally { if (tmp) tmp.remove(); }
  if (svg) svg = svg.replace(/(<svg\b[^>]*?)\sstyle="[^"]*"/, '$1');
  return ejMiniaturaCompacta(svg);
}
const imagen = m => (!m ? '' : m.indexOf('data:') === 0 ? m : ejSvgToPng(m));

/* ---------- 2. Ventana ---------- */
const CSS = `[data-cr]::after{content:attr(data-cr);display:inline-block;margin-left:8px;padding:3px 8px;border-radius:99px;background:#fef3c7;color:#78350f;font:700 12px/1.2 Inter,system-ui,sans-serif;white-space:nowrap;vertical-align:middle}#eic-barra [data-cr]::after,.eia-b[data-cr]::after{margin-left:6px;padding:2px 6px;font-size:11px}#eic-barra [data-cr]{position:relative}.ej-module:is(.ej-fr3,.ej-fr4) #eic-barra [data-cr]::after{position:absolute;top:-8px;right:-3px;margin:0;padding:1px 5px;font-size:10px;z-index:1}#eis-entrada [data-cr]{padding-top:6px;padding-bottom:6px}
#eia.crea .g2{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}#eia.crea .prop{display:flex;flex-direction:column;text-align:left;padding:0;overflow:hidden;background:#1b2639;border-radius:12px}#eia.crea .prop:hover{border-color:#a78bfa;background:#223049}#eia.crea .prop svg,#eia.crea .esc svg{display:block;width:100%;height:auto;aspect-ratio:8/5}
#eia.crea .prop>span{padding:12px 14px 14px;display:grid;gap:6px}#eia.crea .prop b{font-size:17px;color:#fff;line-height:1.25}#eia.crea .prop small{font-size:14px;color:#a9b6c9}#eia.crea .prop em{font-style:normal;color:#c4b5fd;font-weight:600}
#eia.crea .q{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:12px;align-items:end}#eia.crea .q label{font-weight:600;font-size:14px;display:grid;gap:4px}#eia input,#eia select{width:100%;font:inherit;background:#0f172a;color:#fff;border:1px solid #475569;border-radius:8px;min-height:42px;padding:8px 10px}
#eia.crea .ej{display:flex;flex-wrap:wrap;gap:8px;margin:2px 0 18px}#eia.crea .ej button{font-size:14px;text-align:left}#eia.crea .dat{display:flex;flex-wrap:wrap;gap:6px 22px;margin:14px 0 4px;padding:0}#eia.crea .dat div{display:grid}#eia.crea .dat dt{font-size:13px;color:#a9b6c9}#eia.crea .dat dd{margin:0;color:#fff;font-weight:600}
#eia.crea .fi{display:grid;grid-template-columns:1fr 1fr;gap:4px 28px}#eia.crea .fi h3{margin-top:16px}#eia.crea ul,#eia.crea ol{margin:0;padding-left:20px}#eia.crea li{margin-bottom:5px}#eia.crea .dos{width:100%;margin-top:8px}#eia.crea .mov{list-style:none;padding:0;margin:0}#eia.crea .mov li{display:flex;justify-content:space-between;gap:14px;padding:9px 0;border-bottom:1px solid #334155;margin:0}#eia.crea .mov b{font-variant-numeric:tabular-nums;color:#fff}
#modulo-creditos{padding:20px}.tlc-cre,.tlc-cre .cu{display:grid;gap:14px;justify-items:start;color:#e2e8f0;font:15px/1.45 Inter,system-ui,sans-serif;max-width:860px;margin:0 auto;width:100%}.tlc-cre *{box-sizing:border-box}.tlc-cre.sec{background:#0f172a;border-radius:12px;padding:20px;max-width:900px}.tlc-cre h2{font-size:22px;margin:0;color:#fff}.tlc-cre h3{font-size:17px;margin:0 0 6px;color:#fff}.tlc-cre ul+h3{margin-top:24px}.tlc-cre p{margin:0 0 10px}.tlc-cre .ca>:last-child{margin-bottom:0}
.tlc-cre .ca{background:#1b2639;border-radius:12px;padding:16px;width:100%}.tlc-cre .avi{border:1px solid #3b4a63}.tlc-cre .sal{display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between}.tlc-cre .sal p{margin:0;font-size:22px;color:#fff}.tlc-cre b,.tlc-cre strong{color:#fff}.tlc-cre small,.tlc-cre .t,.tlc-cre .pie{color:#a9b6c9;font-size:13px}.tlc-cre .pie{margin:0}.tlc-cre .ojo{color:#fde68a}
.tlc-cre button,.tlc-cre a.bt{font:600 15px/1.2 Inter,system-ui,sans-serif;color:#e2e8f0;background:#1e293b;border:1px solid #3b4a63;border-radius:8px;min-height:42px;padding:8px 14px;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;text-align:center}.tlc-cre button:hover{background:#2a3a55}.tlc-cre .pri,.tlc-cre a.bt.pri{background:#7c3aed;border-color:#7c3aed;color:#fff;width:100%}.tlc-cre a.pri:hover{background:#6d28d9}.tlc-cre :focus-visible{outline:3px solid #c4b5fd;outline-offset:2px}.tlc-cre .ops{display:flex;flex-wrap:wrap;gap:8px}.tlc-cre .ops [aria-pressed=true]{background:#7c3aed;border-color:#7c3aed;color:#fff}
.tlc-cre ul,#eia.crea .tlc-cre ul{list-style:none;padding:0;margin:0}.tlc-cre li,#eia.crea .tlc-cre li{display:flex;justify-content:space-between;gap:14px;padding:10px 0;border-bottom:1px solid #334155;margin:0}.tlc-cre li>span:first-child{min-width:0;overflow-wrap:anywhere}.tlc-cre li b{white-space:nowrap;font-variant-numeric:tabular-nums}.tlc-cre .nu{flex:none;display:grid;justify-items:end;align-content:start}.tlc-cre .nu b{font-size:18px}
@media (max-width:520px){.tlc-cre .ops,.tlc-cre .ops button{flex:1 1 100%}.tlc-cre.sec{padding:14px 10px}}@media (max-width:900px){#eia.crea .g2{grid-template-columns:1fr}#eia.crea .fi{grid-template-columns:1fr}}
.eic-an{min-height:64px;border:2px solid #c4b5fd;background:#fff;color:#6d28d9;border-radius:10px;font:700 14px Inter,system-ui,sans-serif;cursor:pointer;padding:8px 14px}.eic-an:hover{background:#ede9fe;border-color:#7c3aed}.eic-fila{display:grid;grid-template-columns:1fr 1fr;gap:8px}.eic-fila .tarea-anadir{width:100%}.eic-cr{display:inline-flex;flex:none;border:1px solid #7c3aed;border-radius:8px;overflow:hidden}.eic-cr button{height:38px;padding:0 13px;border:0;background:#f5f3ff;color:#5b21b6;font:600 14px Inter,system-ui,sans-serif;cursor:pointer;white-space:nowrap}.eic-cr button:hover{background:#ede9fe}.eic-cr .com{background:#7c3aed;color:#fff}.eic-cr .com:hover{background:#6d28d9}.eic-cr .cor{display:none}.ej-module.ej-fr3 .eic-cr .cor{display:inline}
#eia button:focus-visible,.eic-an:focus-visible,.eic-cr button:focus-visible{outline:3px solid #c4b5fd;outline-offset:2px}@media (max-width:520px){.eic-fila{grid-template-columns:1fr}}
#eic-barra{display:flex;flex:none;align-items:center;align-self:center;gap:6px;margin:0 0 4px 12px}#eic-barra>button,#eic-barra .eic-cr button{height:32px;padding:0 12px;font:700 12.5px Inter,system-ui,sans-serif;white-space:nowrap}#eic-barra>button{border:0;border-radius:7px;background:#7c3aed;color:#fff;cursor:pointer}#eic-barra>button:hover{background:#6d28d9}#eic-barra .eic-cr button{height:30px}#eic-barra .eic-s{background:#1e1b4b;color:#e9e5ff}#eic-barra .eic-s:hover{background:#2e1065}
.ej-module:has(#ej-tab-pizarra[style*="display: none"]) #eia-piz{display:none}.ej-module.ej-fr3 #eic-barra{gap:4px;margin-left:6px}.ej-module.ej-fr3 #eic-barra button{padding:0 8px}.ej-module.ej-fr3 #eic-barra .lar,.ej-module.ej-fr4 #eic-barra .lar2{display:none}
@media (max-width:900px) and (orientation:portrait){#eic-barra{order:9;flex:1 0 100%;margin:0;padding:0 0 4px;box-sizing:border-box}#eic-barra .eic-cr{margin-left:auto}}@media (max-width:599px){.ej-nav{flex-wrap:wrap;row-gap:6px}#eic-barra>button{padding:0 10px}#eic-barra .lar{display:none}#eic-barra .cor{display:inline}}@media (max-width:599px){#eic-barra .com .lar2{display:none}#plan-barra .eic-cr{margin-left:auto}}@media (max-width:1700px){#plan-barra .com .lar2{display:none}#plan-barra:has(.eic-cr){gap:8px 14px}#plan-barra .eic-cr button{padding:0 10px}#plan-barra:has(.eic-cr) .pb-leyenda span{white-space:normal}}@media (min-width:1301px){#plan-barra:has(.eic-cr) .pb-acciones button{white-space:nowrap;flex:none}}@media (min-width:901px) and (max-width:1300px){#plan-barra:has(.eic-cr) .pb-reparto{min-width:80px}#plan-barra:has(.eic-cr){gap:10px}#plan-barra:has(.eic-cr) .pb-acciones button{padding-left:10px;padding-right:10px;font-size:13px}}@media (min-width:600px) and (max-width:1300px){#plan-barra .eic-cr .lar{display:none}#plan-barra .eic-cr .cor{display:inline}}@media (min-width:901px) and (max-width:1100px){#plan-barra:has(.eic-cr) .pb-leyenda{display:none}#plan-barra:has(.eic-cr) .pb-reparto{min-width:40px}}@media (min-width:600px) and (max-width:900px) and (orientation:portrait){.ej-module:has(#eic-barra) #ej-pizarra-topbar{top:-131px}}
#eic-barra button:focus-visible{outline:3px solid #c4b5fd;outline-offset:-2px}
#tlc-cred{flex:1 1 0;min-width:0;container-type:inline-size}#tlc-cred[hidden]{display:none}#tlc-cred>div{display:flex;align-items:center;gap:8px}#tlc-cred button{font:600 14px/1 Inter,system-ui,sans-serif;height:38px;padding:0 13px;border-radius:8px;border:1px solid #475569;background:#1e293b;color:#e2e8f0;cursor:pointer;white-space:nowrap}#tlc-cred button:hover{background:#334155}#tlc-cred .sal{border-color:transparent;background:none;font-size:15px;padding:0 6px}#tlc-cred .sal b{color:#fff}#tlc-cred .com{background:#7c3aed;border-color:#7c3aed;color:#fff}#tlc-cred .com:hover{background:#6d28d9}#tlc-cred .cor{display:none}#tlc-cred button:focus-visible{outline:3px solid #c4b5fd;outline-offset:2px}
@container (max-width:470px){#tlc-cred .con{display:none}}@container (max-width:335px){#tlc-cred .lar{display:none}}@container (max-width:195px){#tlc-cred .med{display:none}#tlc-cred .cor{display:inline}}
@media (min-width:901px){body.tlc-con-cred .app-header{position:sticky;top:0;z-index:900}html:has(body.tlc-con-cred){scroll-padding-top:90px}}
@media (max-width:900px){#tlc-current #tlc-cred{flex:none;margin-left:auto;container-type:normal}#tlc-current .lbl{min-width:0}}@media (max-width:600px){#tlc-cred .con,#tlc-cred .lar{display:none}#tlc-cred>div{gap:4px}#tlc-cred button{padding:0 10px}}@media (max-width:900px){body:has(#tlc-current #tlc-cred:not([hidden])) #eic-barra .eic-cr{display:none}}@media (max-width:420px){#tlc-cred .med{display:none}#tlc-cred .cor{display:inline}}`;
const EJEMPLOS = ['Transiciones tras pérdida para un MD-4', 'Rondo 5 contra 2 con cambio de zona para calentar', 'Finalización tras centro lateral, con portero y dos defensas'];
let S = null; // último saldo recibido del servidor
const LS = () => 'ej_crear_ia_' + quien();
const leer = () => { try { return JSON.parse(localStorage.getItem(LS()) || 'null'); } catch (e) { return null; } };
const pinSaldo = () => { pinArriba(); marcar(); document.querySelectorAll('.eic-s').forEach(b => { const h = S ? '<span class="lar">Créditos: </span>' + S.saldo + '<span class="cor"> cr.</span>' : 'Créditos'; if (b.innerHTML !== h) b.innerHTML = h; b.setAttribute('aria-label', S ? `Tienes ${cred(S.saldo)}. Ver detalle` : 'Ver tus créditos'); }); };
// Saldo y compra, siempre a la vista en el planificador y en la pizarra
function marcador() { const d = document.createElement('div'); d.className = 'eic-cr'; d.innerHTML = '<button type="button" class="eic-s" title="Ver tus créditos y en qué los has gastado"></button><button type="button" class="com" title="Comprar créditos" aria-label="Comprar créditos">Comprar<span class="lar2"> créditos</span></button>'; d.querySelector('.eic-s').onclick = () => creditos(); d.querySelector('.com').onclick = () => creditos('comprar'); return d; }
let pidiendo = false; const saldoInicial = () => { if (S || pidiendo || typeof usuario === 'undefined' || !usuario) return; pidiendo = true; pedirSaldo().then(() => pidiendo = false); };
async function pedirSaldo() { let r; try { r = await A.llamar({ accion: 'saldo' }); } catch (e) { r = { error: 'red' }; } if (!r.error) { S = r; pinSaldo(); } return r; }

function ventana(titulo) {
  if (document.getElementById('eia')) return null;
  A.css(); estilos();
  const el = document.createElement('div'); el.id = 'eia'; el.className = 'crea'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', titulo);
  el.innerHTML = `<div class="in"><header><h2>${esc(titulo)}</h2><span class="cr" aria-live="polite">Créditos: …</span><button type="button" data-x="cerrar">Cerrar</button></header><div data-x="todo"></div></div>`;
  const foco = document.activeElement, desb = document.body.style.overflow; document.body.style.overflow = 'hidden'; document.body.appendChild(el);
  const v = { el, vivo: true, $: s => el.querySelector(s), alVolver: null, cuerpo: el.querySelector('[data-x=todo]'),
    pon() { v.$('.cr').textContent = S ? 'Créditos: ' + S.saldo : 'Créditos: –'; pinSaldo(); },
    cerrar() { v.vivo = false; el.remove(); document.body.style.overflow = desb; document.removeEventListener('keydown', tecla, true); window.removeEventListener('focus', volver); if (foco && foco.focus && foco.isConnected) foco.focus(); } };
  const tecla = e => { if (e.key === 'Escape') { e.stopPropagation(); v.cerrar(); } };
  const volver = async () => { const antes = S && S.saldo; await pedirSaldo(); if (v.vivo) { v.pon(); if (S && S.saldo !== antes && v.alVolver) v.alVolver(); } };
  document.addEventListener('keydown', tecla, true); window.addEventListener('focus', volver); v.$('[data-x=cerrar]').onclick = v.cerrar; v.$('[data-x=cerrar]').focus();
  return v;
}
async function arrancar(v) { // saldo primero: si la cuenta no puede usar la IA, se dice y no se enseña nada más
  v.cuerpo.innerHTML = '<p class="t">Consultando tus créditos…</p>'; const r = await pedirSaldo(); if (!v.vivo) return false; v.pon();
  if (r.error) { v.cuerpo.innerHTML = `<div class="av">${esc(r.error === 'red' ? 'No hay conexión con el servidor. Cierra la ventana y vuelve a intentarlo.' : A.fallo(r.error))}</div>`; return false; }
  return true;
}

// Dibujo de una tarea, cada uno con sus propios identificadores
const svg = t => `<svg viewBox="0 0 800 500" role="img" aria-label="Dibujo de ${esc(t.titulo)}">${ids(A.dibujo(aPizarra(t)))}</svg>`;
let serie = 0; const ids = h => { const p = 'p' + (++serie) + '-'; return h.replace(/id="ia-/g, `id="${p}`).replace(/url\(#ia-/g, `url(#${p}`).replace(/href="#ia-/g, `href="#${p}`); }; // cada dibujo con sus propios identificadores
async function trabajar(v, cuerpo, titulo, bien, mal, espera) { // pide algo al servidor con la ventana en espera
  v.alVolver = null; const sigue = !!cuerpo.peticion; if (!sigue) cuerpo.peticion = crypto.randomUUID(); // con una petición ya hecha se recoge su resultado sin volver a cobrar
  v.cuerpo.innerHTML = `<div class="c" style="max-width:560px;margin:8vh auto 0"><h3>${esc(titulo)}</h3><div class="bar"><i></i></div><p role="status">${espera || 'Puede tardar uno o dos minutos.'} No cierres esta ventana.</p></div>`;
  let r = null;
  for (let k = 0; k < 20 && v.vivo; k++) { // si se corta la conexión se repite la misma petición, que no se cobra dos veces
    try { r = await A.llamar(cuerpo); } catch (e) { r = null; }
    if (r && !((k || sigue) && r.error === 'en_curso')) break;
    await new Promise(f => setTimeout(f, 8000));
  }
  if (r && r.saldo != null && S) S.saldo = r.saldo; pinSaldo(); cuerpo.fallo = r ? r.error || '' : 'corte'; if (!v.vivo) return; v.pon();
  if (!r) return mal('Se ha cortado la conexión. Si la petición no se termina, tus créditos vuelven solos en unos minutos.');
  if (r.error) return mal(esc(r.error === 'no_posible' ? 'No queda claro qué quieres entrenar. No se te ha cobrado nada. Cuéntalo con más detalle.' : A.fallo(r.error)));
  bien(r);
}

/* ---------- 3. Crear, elegir, ajustar y añadir ---------- */
// Desde la pizarra (op.pizarra) la tarea se abre dibujada en ella; desde el planificador se añade a un bloque
const conDibujo = () => ejP.players.length + ejP.lines.length + ejP.shapes.length + ejP.texts.length + ejP.equipment.length > 0;
async function crear(seccion, op = {}) {
  const v = ventana('Diseñar tarea'); if (!v) return;
  if (!(await arrancar(v))) return;
  const C = v.cuerpo, $ = v.$, previo = leer();
  const DIAS = ['MD-4', 'MD-3', 'MD-2', 'MD-1', 'MD+1', 'MD+2'], de = id => { const e = document.getElementById(id); return e ? e.value.trim() : ''; }; // lo que ya se haya puesto en la sesión no se vuelve a pedir
  const F = { texto: op.texto || '', jug: op.pizarra ? '' : de('sesion-jugadores'), por: '', min: '', dia: op.pizarra ? '' : DIAS.find(d => d === de('sesion-md').toUpperCase().replace(/\s/g, '')) || '', edad: '' };
  let pedido = '', pideJug = 0, tareas = null, sel = 0, atras = {}, bloque = BLOQUES[seccion] ? seccion : 'principal', cambio = '';
  const guarda = () => { try { localStorage.setItem(LS(), JSON.stringify({ pedido, pideJug, tareas })); } catch (e) { /* sin almacenamiento */ } };
  const av = e => (e ? `<div class="av" role="alert">${e}</div>` : '');
  const falta = coste => S.saldo < coste;
  const sinSaldo = (coste, que) => `<p>Tienes ${cred(S.saldo)} y ${que} gasta ${coste}.</p>${A.htmlComprar(S)}`;

  function pedir(error) {
    v.alVolver = () => pedir(); const c = S.costes.crear, op = (l, x) => l.map(o => `<option${o === x ? ' selected' : ''}>${esc(o)}</option>`).join('');
    C.innerHTML = `<div class="g"><div class="c"><label for="eic-t">¿Qué quieres entrenar?</label><textarea id="eic-t" rows="5" maxlength="1200" placeholder="Escríbelo como se lo contarías a tu ayudante: contenido, espacio, reglas que no pueden faltar…">${esc(F.texto)}</textarea><div class="ej">${EJEMPLOS.map(x => `<button type="button">${esc(x)}</button>`).join('')}</div>
      <div class="q"><label>Jugadores, con comodines<input type="number" min="1" max="30" data-f="jug" value="${esc(F.jug)}"></label><label>Porteros<input type="number" min="0" max="4" data-f="por" value="${esc(F.por)}"></label><label>Minutos en total<input type="number" min="3" max="60" data-f="min" value="${esc(F.min)}"></label><label>Día de la semana<select data-f="dia"><option value="">Sin indicar</option>${op(DIAS, F.dia)}</select></label><label>Edad<select data-f="edad"><option value="">Sin indicar</option>${op(typeof EJ_LISTAS !== 'undefined' ? EJ_LISTAS.edad : [], F.edad)}</select></label></div></div>
      <div class="c">${av(error)}<h3>Tres propuestas para elegir</h3><p>El planificador dibuja tres tareas en tu pizarra, con su ficha completa. Eliges una y la cambias a tu gusto.</p>${falta(c) ? sinSaldo(c, 'pedir tres propuestas') : `<button type="button" class="pri" data-x="ir">Proponer 3 tareas (${cred(c)})</button><p class="t" style="margin:10px 0 0">Si no sale, los créditos se devuelven.</p>`}${tareas || previo && previo.tareas ? '<hr><button type="button" class="dos" data-x="prev">Ver mis últimas propuestas</button>' : ''}</div></div>`;
    const t = $('#eic-t'); t.oninput = () => F.texto = t.value; C.querySelectorAll('[data-f]').forEach(i => i.oninput = i.onchange = () => F[i.dataset.f] = i.value);
    C.querySelectorAll('.ej button').forEach((b, i) => b.onclick = () => { t.value = F.texto = EJEMPLOS[i]; t.focus(); });
    const pr = $('[data-x=prev]'); if (pr) pr.onclick = () => { if (!tareas) ({ pedido, pideJug, tareas } = previo); elegir(); };
    const ir = $('[data-x=ir]'); if (ir) ir.onclick = () => {
      if (F.texto.trim().length < 8) { t.focus(); return A.avisa('Escribe qué quieres entrenar.', 'warning'); }
      const ed = [F.jug && `Jugadores de campo, contando comodines: ${+F.jug}.`, F.por !== '' && `Porteros: ${+F.por}.`, F.min && `Tiempo total con descansos: ${+F.min} minutos.`, F.dia && `Día: ${F.dia} (MD es el día de partido).`, F.edad && `Edad: ${F.edad}.`].filter(Boolean).join(' ');
      const p = F.texto.trim() + (ed ? '. DATOS: ' + ed : '');
      trabajar(v, { accion: 'crear', pedido: p }, 'Diseñando tus tres tareas', r => { pedido = p; pideJug = +F.jug || 0; tareas = r.tareas; atras = {}; sel = 0; guarda(); elegir(); }, pedir);
    };
    t.focus();
  }

  function avisoCuenta(t) { const { campo: c, gk } = cuenta(t); return pideJug && c !== pideJug && c + gk !== pideJug ? `Pediste ${cuantos(pideJug, 'jugador', 'jugadores')} y aquí salen ${c}.` : ''; }

  function elegir() {
    v.alVolver = null;
    C.innerHTML = `<div class="m" style="margin:0 0 14px"><h3 style="margin:0;flex:1">Elige una para verla entera y cambiarla</h3><button type="button" data-x="otra">Pedir otra cosa</button></div><div class="g2">${tareas.map(t => { const [a, l] = espacio(t), w = avisoCuenta(t); return `<button type="button" class="prop">${svg(t)}<span><b>${esc(t.titulo)}</b><small>${esc(t.resumen)}</small><em>${esc(cuenta(t).txt)}</em><small>${n1(l)} x ${n1(a)} m · ${total(t)} min</small>${w ? `<small style="color:#fde68a">${esc(w)}</small>` : ''}</span></button>`; }).join('')}</div>`;
    C.querySelectorAll('.prop').forEach((b, i) => b.onclick = () => { sel = i; cambio = ''; ver(); }); $('[data-x=otra]').onclick = () => pedir(); v.el.scrollTop = 0; C.querySelector('.prop').focus();
  }

  function ver(error) {
    v.alVolver = () => ver(); const t = tareas[sel], [a, l] = espacio(t), c = S.costes.ajustar, w = avisoCuenta(t), li = x => x.map(y => `<li>${esc(y)}</li>`).join('');
    const enPlan = !op.pizarra && !!document.getElementById('lista-principal');
    const yAnimar = (q, txt) => `<button type="button" class="pri" data-x="yanima" data-q="${q}" style="margin-top:8px">${txt} y animar (${cred(S.costes.animar)})</button>`;
    C.innerHTML = `<div class="g"><div><div class="esc">${svg(t)}</div><dl class="dat"><div><dt>Jugadores</dt><dd>${esc(cuenta(t).txt)}</dd></div><div><dt>Espacio</dt><dd>${n1(l)} x ${n1(a)} m</dd></div><div><dt>Por jugador</dt><dd>${Math.round(a * l / t.jugadores.length)} m²</dd></div><div><dt>Tiempo</dt><dd>${esc(tiempo(t))}</dd></div><div><dt>Total</dt><dd>${total(t)} min</dd></div><div><dt>Tema</dt><dd>${esc(t.tema)}</dd></div></dl>
      <div class="fi"><div><h3>Objetivo</h3><p>${esc(t.objetivo)}</p><h3>Cómo se juega</h3><ol>${li(t.reglas)}</ol></div><div>${t.claves.length ? `<h3>En qué fijarse</h3><ul>${li(t.claves)}</ul>` : ''}${t.variantes.length ? `<h3>Variantes</h3><ul>${li(t.variantes)}</ul>` : ''}</div></div></div>
      <div class="c">${av(error)}${w ? `<div class="av">${esc(w)} Puedes pedir el cambio aquí abajo.</div>` : ''}${t.supuestos.length ? `<div class="av"><b>Para completar la tarea se ha elegido:</b><ul>${li(t.supuestos)}</ul></div>` : ''}<label for="eic-n">Nombre de la tarea</label><input id="eic-n" maxlength="90" value="${esc(t.titulo)}" style="margin:4px 0 12px">
      ${enPlan ? `<label for="eic-b">Bloque de la sesión</label><select id="eic-b" style="margin:4px 0 12px">${Object.keys(BLOQUES).map(k => `<option value="${k}"${k === bloque ? ' selected' : ''}>${BLOQUES[k]}</option>`).join('')}</select><button type="button" class="ok" data-x="sesion">Añadir a la sesión</button>${yAnimar('sesion', 'Añadir')}<button type="button" class="dos" data-x="banco">Guardar solo en Mis ejercicios</button>` : op.pizarra ? `<button type="button" class="ok" data-x="pizarra">Abrir en la pizarra</button>${yAnimar('pizarra', 'Abrir')}<button type="button" class="dos" data-x="banco">Guardar solo en Mis ejercicios</button>` : `<button type="button" class="ok" data-x="banco">Guardar en Mis ejercicios</button>${yAnimar('banco', 'Guardar')}`}<p class="t" style="margin:8px 0 0">${op.pizarra ? 'Guardar no gasta créditos; animar, solo cuando lo confirmes en la pantalla siguiente. Se guarda en Mis ejercicios y puedes moverlo todo a mano.' + (conDibujo() ? ' <b>Sustituye lo que tienes dibujado ahora.</b>' : '') : 'Guardar no gasta créditos; animar, solo cuando lo confirmes en la pantalla siguiente. Después podrás corregir el dibujo en la pizarra.'}</p><hr>
      <label for="eic-c">Pedir un cambio</label><textarea id="eic-c" rows="3" maxlength="600" placeholder="Por ejemplo: hazlo 6 contra 6 y añade una portería">${esc(cambio)}</textarea>${falta(c) ? sinSaldo(c, 'cada cambio') : `<button type="button" style="width:100%" data-x="cambia">Cambiar la tarea (${cred(c)})</button>`}${(atras[sel] || []).length ? '<button type="button" class="dos" data-x="des">Volver a la versión anterior</button>' : ''}<button type="button" class="dos" data-x="lista">Ver las tres propuestas</button></div></div>`;
    $('#eic-n').oninput = e => { t.titulo = e.target.value; guarda(); }; const b = $('#eic-b'); if (b) b.onchange = () => bloque = b.value; $('#eic-c').oninput = e => cambio = e.target.value;
    $('[data-x=lista]').onclick = elegir; const d = $('[data-x=des]'); if (d) d.onclick = () => { tareas[sel] = atras[sel].pop(); guarda(); ver(); };
    const k = $('[data-x=cambia]'); if (k) k.onclick = () => { if (!cambio.trim()) { $('#eic-c').focus(); return A.avisa('Escribe qué quieres cambiar.', 'warning'); } trabajar(v, { accion: 'ajustar', pedido, tarea: t, cambio }, 'Cambiando la tarea', r => { (atras[sel] = atras[sel] || []).push(t); tareas[sel] = r.tareas[0]; cambio = ''; guarda(); ver(); }, ver); };
    ['sesion', 'banco', 'pizarra'].forEach(q => { const e = $(`[data-x=${q}]`); if (e) e.onclick = () => guardar(q, e); }); const y = $('[data-x=yanima]'); y.onclick = () => guardar(y.dataset.q, y, true); v.el.scrollTop = 0; $('[data-x=lista]').focus({ preventScroll: true });
  }

  async function guardar(donde, b, animar) {
    const enSesion = donde === 'sesion';
    const t = tareas[sel]; if (!t.titulo.trim()) { $('#eic-n').focus(); return A.avisa('Ponle un nombre a la tarea.', 'warning'); }
    const letra = b.textContent; b.disabled = true; b.textContent = 'Guardando…';
    try {
      const f = aFicha(t); f.thumbnail_svg = await miniatura(f.board_data);
      const r = await supabaseClient.from('custom_exercises').insert([f]).select('id'); if (r.error) throw r.error; const id = r.data[0].id;
      if (enSesion) {
        ejercicioSeleccionado = { id, titulo: f.name, duracion: f.duration_min, imagen: await imagen(f.thumbnail_svg), objetivo: f.objectives + '\n\n' + f.description, entrenador: '', equipo: '', fuente: 'custom', jugadores: f.players_count, espacio: f.field_width + 'x' + f.field_length + ' m', tema: f.tema, material: f.materials };
        const i = document.getElementById('ejercicio-duracion-input'); if (i) i.value = f.duration_min; seleccionarSeccion(bloque); const ult = (sesion[bloque] || []).slice(-1)[0]; if (ult && String(ult.id) === String(id)) { Object.assign(ult, ritmo(t)); renderizarSesion(); } if (typeof planBibCuenta === 'function') planBibCuenta();
      }
      if (donde === 'pizarra') {
        v.cerrar(); await ejBancoCargar(id); ejSaveHistory(); // así Deshacer devuelve lo que había dibujado
        if (animar) return A.desdePizarra();
        return A.avisa('Tarea en la pizarra y guardada en Mis ejercicios.', 'success');
      }
      if (animar && v.vivo) { v.cerrar(); A.avisa(enSesion ? 'Añadida a ' + BLOQUES[bloque] + '. Recuerda guardar la sesión al terminar.' : 'Guardada en Mis ejercicios.', 'success'); return A.desdeSesion(id); }
      if (v.vivo) hecho(id, t, enSesion);
    } catch (e) { b.disabled = false; b.textContent = letra; if (v.vivo) ver('No se ha podido guardar: ' + esc(e && e.message || e)); }
  }

  function hecho(id, t, enSesion) {
    v.alVolver = null;
    C.innerHTML = `<div class="g"><div class="esc">${svg(t)}</div><div class="c"><h3>${enSesion ? 'Añadida a ' + BLOQUES[bloque] : 'Guardada en Mis ejercicios'}</h3><p>${enSesion ? 'También la tienes en Mis ejercicios. Recuerda guardar la sesión al terminar.' : 'La encontrarás en el planificador y en el banco de la pizarra.'}</p><button type="button" class="pri" data-x="anima">Animar esta tarea</button><p class="t" style="margin:8px 0 0">Gasta ${cred(S.costes.animar)}. Antes de cobrarte te enseña qué va a hacer.</p><hr><button type="button" class="dos" data-x="lista">Ver las tres propuestas</button><button type="button" class="dos" data-x="fin">${enSesion ? 'Volver a la sesión' : op.pizarra ? 'Volver a la pizarra' : 'Cerrar'}</button></div></div>`;
    $('[data-x=lista]').onclick = elegir; $('[data-x=anima]').onclick = () => { v.cerrar(); A.desdeSesion(id); }; $('[data-x=fin]').onclick = () => { v.cerrar(); if (enSesion && typeof planBibCerrar === 'function' && document.body.classList.contains('bib-abierta')) planBibCerrar(); }; $('[data-x=fin]').focus();
  }
  pedir();
}

/* ---------- 4. Créditos ---------- */
// Lo que queda, en qué se ha gastado y cómo comprar más. El detalle sale de la función ia_consumo de Supabase
async function pedirConsumo() {
  let jwt; if (localStorage.getItem('cm_auth') === 'supabase') { const s = await supabaseClient.auth.getSession(); jwt = s.data.session && s.data.session.access_token; } else jwt = localStorage.getItem('hub_supabase_jwt');
  if (!jwt) throw new Error('sesion');
  const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/ia_consumo', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY, Authorization: 'Bearer ' + jwt }, body: '{}' });
  const d = await r.json(); if (!r.ok || d.error || !Array.isArray(d.movimientos)) throw new Error(d.error || d.message || 'consumo'); return d;
}
const USOS = { dibujo: ['Dibujo pasado a la pizarra', 'Dibujos pasados a la pizarra'], rival: ['Informe de rival', 'Informes de rival'], partido: ['Informe del partido', 'Informes de partido'], jugador: ['Informe de jugador', 'Informes de jugador'], sesion: ['Sesión completa', 'Sesiones completas'], crear: ['3 propuestas de tarea', 'Propuestas de tarea'], ajustar: ['Cambio en una tarea', 'Cambios en tareas'], animar: ['Animación de un ejercicio', 'Animaciones'] };
function cuando(f) {
  const d = new Date(f), dia = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), n = Math.round((dia(new Date()) - dia(d)) / 864e5);
  return (n === 0 ? 'Hoy' : n === 1 ? 'Ayer' : d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) })) + ', ' + d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}
// Compras: importe para todos; forma de pago y recibo solo llegan a quien pagó (los créditos de un club los ve todo su cuerpo técnico)
const euros = x => (x.eur == null ? '' : ' · ' + Math.abs(Number(x.eur)).toFixed(2).replace('.', ',') + ' €');
const fechaPago = f => { const d = new Date(f); return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }) + ', ' + d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }); };
function pagado(x) {
  const p = x.tipo === 'compra' && x.pago; if (!p || !p.forma) return '';
  if (p.fin) return `Pagado con ${{ visa: 'Visa', mastercard: 'Mastercard', amex: 'American Express' }[p.marca] || 'tarjeta'} acabada en ${p.fin}`;
  return 'Pagado con ' + ({ card: 'tarjeta', link: 'Link', sepa_debit: 'domiciliación bancaria', ideal: 'iDEAL', p24: 'Przelewy24', eps: 'EPS' }[p.forma] || p.forma.charAt(0).toUpperCase() + p.forma.slice(1));
}
const recibo = x => (x.tipo === 'compra' && x.pago && /^https:\/\/pay\.stripe\.com\//.test(x.pago.recibo || '') ? `<br><a href="${esc(x.pago.recibo)}" target="_blank" rel="noopener" style="color:#c4b5fd">Ver recibo</a>` : '');
function detalle(x) { // título y explicación de un movimiento
  if (x.tipo !== 'uso') return [x.tipo === 'regalo' ? 'Regalo de bienvenida' : x.tipo === 'compra' ? 'Compra de ' + cred(x.creditos) + euros(x) : x.tipo === 'reembolso' ? 'Reembolso de una compra' + euros(x) : 'Ajuste de saldo', pagado(x)];
  const r = x.resumen, t = (USOS[x.accion] || ['Uso del asistente'])[0] + (x.nombre ? ': ' + x.nombre : '');
  if (x.estado === 'devuelto') return [t, 'No salió bien y se te devolvieron los créditos.'];
  if (x.estado === 'en_curso') return [t, 'En marcha.'];
  if (r) return [t, `${r.partidos} ${r.partidos === 1 ? 'partido leído' : 'partidos leídos'}. ${r.deshecho ? 'Datos deshechos; el informe se conserva.' : r.sitios && r.sitios.length ? 'Rellenado: ' + r.sitios.join(', ') + '.' : ''}`];
  if (x.accion === 'partido') return [t, x.terminado ? '' : 'Pagado y sin terminar. Síguelo en Gestión de Competición > Rellenar datos > Nuestro partido.'];
  return [t, x.accion === 'rival' ? 'Pagado y sin terminar. Síguelo en Gestión de Competición > Rellenar datos.' : x.tareas ? x.tareas.filter(Boolean).join(' · ') : ''];
}
// LA LISTA ÚNICA de lo que gasta créditos. Lo que se añade aquí sale solo en la sección «Créditos», en el «Ayudante» del menú y,
// si lleva «en», con su etiqueta de precio en el botón.
// [precio, dónde está, nombre, para qué sirve, cómo se dice en plural, { grupo, boton, abre: qué abre desde el Ayudante, nombre y precio: si allí se dicen de otra forma, en: botones con etiqueta, eti: texto de la etiqueta }]
const FUNCIONES = D => { const c = S.costes; return [
  [window.ejSesionIA && c.sesion, 'Planificador > Crear Sesión', 'Preparar una sesión completa', 'Dices qué quieres trabajar y quién entrena, y te propone calentamiento, parte principal y final con sus dibujos.', 'sesiones completas', { grupo: 'Entrenamientos', boton: 'Preparar sesión', abre: () => irA('planificador', 'crear', () => window.ejSesionIA.abrir()), en: '#eis-entrada button:not(.ese-b)' }],
  [window.ejSemanaIA && window.ejSemanaIA.visible && c.semana, 'Planificador > Crear Sesión', 'Preparar la semana, por cada sesión', 'Reparte la semana según tus partidos y prepara todas las sesiones de una vez. Desde 2 sesiones, cada una sale más barata que suelta.', 'sesiones si preparas semanas enteras', { grupo: 'Entrenamientos', boton: 'Preparar la semana', abre: () => irA('planificador', 'crear', () => window.ejSemanaIA.abrir()), nombre: 'Preparar la semana', en: '#eis-entrada .ese-b', precio: cred(c.semana) + ' por sesión', eti: c.semana + ' por sesión' }],
  [c.crear, 'Planificador y Pizarra', 'Diseñar una tarea', 'Escribes lo que quieres entrenar y eliges entre tres tareas dibujadas.', 'tareas diseñadas', { grupo: 'Ejercicios', boton: 'Diseñar tarea', abre: () => irA('planificador', 'crear', () => crear('principal')), en: '.eic-an,#eic-piz' }],
  [c.ajustar, 'Planificador y Pizarra', 'Cambiar una tarea con una frase', 'Por ejemplo: «hazla más corta» o «añade un comodín».', '', { grupo: 'Ejercicios', nota: 'Sale al abrir una tarea que hayas diseñado.' }],
  [c.animar, 'Planificador y Pizarra', 'Animar un ejercicio', 'Pone en movimiento a los jugadores y el balón de tu dibujo.', 'animaciones', { grupo: 'Ejercicios', boton: 'Ir a la Pizarra', abre: () => irA('pizarra', '', () => (ejP.players.length ? A.desdePizarra() : A.avisa('Dibuja un ejercicio o abre uno tuyo y pulsa «Animar», en la fila de arriba.', 'info'))), en: '.eia-b,#eia-piz' }],
  [window.ejDibujo && window.ejDibujo.coste, 'Pizarra > Desde foto', 'Pasar un dibujo a la pizarra', 'Subes la foto de un ejercicio hecho a mano, lo explicas y sale dibujado con su ficha. Incluye 5 cambios.', 'dibujos pasados a la pizarra', { grupo: 'Ejercicios', boton: 'Subir una foto', abre: () => irA('pizarra', '', () => window.ejDibujo.abrir()), en: '#dibu-piz' }],
  [window.rdLector && D && D.coste_rival, 'Gestión de Competición > Rellenar datos', 'Informe de rival', 'Metes las actas y rellena Rivales, Análisis de Rivales y Plan de Partido. Incluye el informe para descargar.', 'informes de rival', { grupo: 'Partidos', boton: 'Preparar un rival', abre: () => irA('matchstats', 'rellenar', () => pulsa('.rd-que [data-que=rival]')) }],
  [window.paPartido && D && D.coste_partido, 'Gestión de Competición > Rellenar datos', 'Informe de nuestro partido', 'Metes los archivos del GPS y los pantallazos de estadísticas y sale el informe del partido, con sus gráficos.', 'informes de partido', { grupo: 'Partidos', boton: 'Preparar un partido', abre: () => irA('matchstats', 'rellenar', () => pulsa('.rd-que [data-que=partido]')) }],
  [window.paPartido && D && D.coste_jugador, 'Gestión de Competición > Rellenar datos', 'Informe GPS de un jugador', 'Sale del informe del partido: sus datos, su puesto en el equipo y sus partidos anteriores.', 'informes de jugador', { grupo: 'Partidos', nota: 'Sale al final del informe de nuestro partido.' }]].filter(x => x[0]); };
const pulsa = q => { const b = document.querySelector(q); if (b) b.click(); };
// Lleva a la sección donde vive la función y, cuando está puesta, la abre
function irA(modulo, sub, luego) {
  const pes = document.querySelector(`.main-tab[onclick*="cambiarModulo('${modulo}'"]`); if (!pes || pes.dataset.cmLocked === '1') return A.avisa('Tu club no te ha dado acceso a esa sección.', 'warning');
  pes.click(); if (sub) pulsa(`#modulo-${modulo} .sub-tab[onclick*="'${sub}'"]`);
  window.scrollTo(0, 0); let n = 0; const t = setInterval(() => { if (modulo !== 'pizarra' || document.getElementById('eic-barra') && document.getElementById('ej-svg') || ++n > 40) { clearInterval(t); luego(); } }, 100);
}
// Etiqueta con el precio en los botones que gastan créditos. Va por CSS (data-cr), así que no cambia el texto del botón
// El Ayudante y las etiquetas, en prueba: solo se ven con ?ayudante=1 (se quitan con ?ayudante=0). Para abrirlo a todos: const AYUDANTE = true
const AYUDANTE = (() => { try { const x = new URLSearchParams(location.search).get('ayudante'); if (x === '1') localStorage.setItem('ej_ayudante', '1'); if (x === '0') localStorage.removeItem('ej_ayudante'); return localStorage.getItem('ej_ayudante') === '1'; } catch (e) { return false; } })();
function marcar() {
  if (!AYUDANTE || !S || !S.costes) return; let piz = false; const pon = (b, t) => { if (b.dataset.cr !== t) { b.dataset.cr = t; if (b.closest('#eic-barra')) piz = true; } };
  FUNCIONES().forEach(([n, , , , , o]) => { if (o && o.en) document.querySelectorAll(o.en).forEach(b => pon(b, o.eti || (b.matches('#eic-barra button,.eia-b') ? n + ' cr.' : cred(n)))); });
  document.querySelectorAll('#modulo-matchstats .sub-tab[onclick*="\'rellenar\'"]').forEach(b => pon(b, 'créditos'));
  if (piz && typeof ejFranjaAjustar === 'function') ejFranjaAjustar();
}
// El panel de créditos, igual en la ventana y en la sección del menú
function panel(caja, ver, irControl) {
  let D = null, falla = false; const vive = () => caja.isConnected;
  const usos = () => `<h3>Extras que gastan créditos</h3><ul>${FUNCIONES(D).map(([n, donde, t, d]) => `<li><span><strong>${esc(t)}</strong><br>${esc(d)}<br><small>${esc(donde)}</small></span><b>${cred(n)}</b></li>`).join('')}</ul>
    <h3>Lo que nunca gasta</h3><p>Todo lo demás: crear sesiones a mano, dibujar en la Pizarra, la biblioteca, el calendario, la asistencia, las cargas, los partidos, las estadísticas y tu plantilla.</p><p>Tampoco gasta guardar, añadir a la sesión ni volver a descargar un informe. Si algo no sale bien, los créditos vuelven a tu saldo.</p>`;
  const consumo = () => {
    if (!D && !falla) return '<p role="status">Buscando tus movimientos…</p>';
    const m = D ? D.movimientos : S.movimientos || [], g = {}; let total = 0;
    m.forEach(x => { if (x.tipo === 'uso' && x.estado !== 'devuelto') { const k = USOS[x.accion] ? x.accion : 'otro', n = Math.abs(x.creditos); (g[k] = g[k] || { n: 0, c: 0 }).n++; g[k].c += n; total += n; } });
    return `${falla ? '<p class="ojo">Ahora no se puede cargar el detalle completo. Estos son los últimos movimientos.</p>' : ''}<h3>${total ? `Has gastado ${cred(total)}` : 'Todavía no has gastado créditos'}</h3>
      ${total ? `<ul>${Object.entries(g).sort((a, b) => b[1].c - a[1].c).map(([k, u]) => `<li><span>${(USOS[k] || ['', 'Otros usos'])[1]} <small>(${u.n})</small></span><b>${u.c}</b></li>`).join('')}</ul>` : ''}
      <h3>Movimiento a movimiento</h3><ul>${m.map(x => { const [t, d] = detalle(x), n = x.estado === 'devuelto' ? 0 : x.creditos; return `<li><span><strong>${esc(t)}</strong>${d ? `<br>${esc(d)}` : ''}${recibo(x)}<br><small>${esc(x.tipo === 'compra' ? fechaPago(x.creado) : cuando(x.creado))}</small></span><span class="nu"><b>${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}</b>${x.queda != null ? `<small>quedaron ${x.queda}</small>` : ''}</span></li>`; }).join('')}</ul>`;
  };
  const comprar = () => { const da = FUNCIONES(D).filter(x => x[4]).map(x => `${Math.floor(S.paquete / x[0])} ${x[4]}`); return `${A.htmlComprar(S)}${S.paquete && da.length > 1 ? `<p>${S.paquete} créditos dan para ${da.slice(0, -1).join(', ')} o ${da[da.length - 1]}.</p>` : ''}`; };
  const pinta = () => {
    caja.innerHTML = `<div class="ca sal"><p role="status">${S.saldo === 1 ? 'Te queda' : 'Te quedan'} <b>${cred(S.saldo)}</b></p><div class="ops">${[['usos', 'Para qué sirven'], ['consumo', 'Ver consumo'], ['comprar', 'Comprar créditos']].map(([k, t]) => `<button type="button" data-ver="${k}" aria-pressed="${ver === k}">${t}</button>`).join('')}</div></div>
      <div class="ca avi"><p><b>El planificador funciona entero sin créditos.</b> Solo los gastan unas pocas funciones extra, pensadas para ganar tiempo. Las usas si quieres.</p></div>
      <div class="ca">${{ usos, consumo, comprar }[ver]()}</div><p class="pie">Las propuestas, animaciones y claves de los informes se generan con inteligencia artificial. Revísalas antes de usarlas.</p>${S.admin && window.ejControlIA ? '<button type="button" data-x="control">Control del negocio (solo lo ves tú)</button>' : ''}`;
    caja.querySelectorAll('[data-ver]').forEach(b => b.onclick = () => { ver = b.dataset.ver; pinta(); caja.querySelector(`[data-ver=${ver}]`).focus(); });
    const k = caja.querySelector('[data-x=control]'); if (k) k.onclick = irControl;
  };
  const carga = async () => { try { D = await pedirConsumo(); falla = false; } catch (e) { console.error('[créditos]', e); falla = !D; } if (vive()) pinta(); };
  pinta(); return carga;
}
async function creditos(vista) {
  const v = ventana('Tus créditos'); if (!v) return; if (!(await arrancar(v))) return;
  v.$('.cr').hidden = true; v.cuerpo.className = 'tlc-cre'; // el saldo ya va en grande
  v.alVolver = panel(v.cuerpo, vista || 'consumo', () => { v.cerrar(); window.ejControlIA.abrir(); }); await v.alVolver();
}
// Sección «Créditos» del menú lateral (y del menú del móvil, que copian las pestañas de .main-tabs)
let recarga = null; const enSeccion = () => { const m = document.getElementById('modulo-creditos'); return !!m && m.classList.contains('active'); };
function ponerSeccion() {
  const antes = document.querySelector('.main-tabs > .main-tab.config'), ref = document.getElementById('modulo-config'); if (!antes || !ref || document.getElementById('modulo-creditos')) return;
  const b = document.createElement('button'), m = document.createElement('div'); b.type = 'button'; b.className = 'main-tab creditos'; b.textContent = 'Créditos'; b.style.display = 'none'; b.setAttribute('onclick', "cambiarModulo('creditos', this)"); antes.after(b);
  m.id = 'modulo-creditos'; m.className = 'vista-modulo'; m.innerHTML = '<div class="tlc-cre sec"><h2>Créditos</h2><div class="cu"></div></div>'; ref.after(m);
  registrarModulo('creditos', async () => { await pedirSaldo(); if (!S) return; recarga = panel(m.querySelector('.cu'), 'usos', () => window.ejControlIA.abrir()); recarga(); });
}

/* ---------- 5. Botones del planificador ---------- */
function estilos() { if (document.getElementById('eic-css')) return; const s = document.createElement('style'); s.id = 'eic-css'; s.textContent = CSS; document.head.appendChild(s); }
function poner() {
  document.querySelectorAll('.tareas-grid > .tarea-anadir').forEach(b => { // junto a «+ Añadir tarea» de cada bloque
    const m = /planBibAbrir\('(\w+)'\)/.exec(b.getAttribute('onclick') || ''); if (!m) return;
    const f = document.createElement('div'), n = document.createElement('button'); f.className = 'eic-fila'; n.type = 'button'; n.className = 'eic-an'; n.textContent = 'Diseñar tarea'; n.title = 'Escribe qué quieres entrenar y elige entre tres tareas'; n.onclick = () => crear(m[1]);
    b.replaceWith(f); f.append(b, n);
  });
  ponerPizarra(); ponerSeccion(); ponerArriba(); marcar();
  const bar = document.getElementById('plan-barra'); // la barra de abajo del planificador, que no se mueve al bajar
  if (bar && !document.getElementById('tlc-cred') && !document.getElementById('eic-saldo')) { const d = marcador(); d.id = 'eic-saldo'; bar.insertBefore(d, bar.children[2] || null); pinSaldo(); saldoInicial(); }
}
// Saldo y compra en la barra de arriba del HUB, que se queda fija al bajar. En móvil y tableta van junto al botón del menú
const ESTRECHA = window.matchMedia('(max-width:900px)');
function ponerArriba() {
  const cab = document.querySelector('.app-header'), mov = document.getElementById('tlc-current'), der = cab && cab.querySelector('.header-right'); if (!der) return;
  let d = document.getElementById('tlc-cred');
  if (!d) {
    d = document.createElement('div'); d.id = 'tlc-cred'; d.hidden = true;
    d.innerHTML = '<div><button type="button" class="sal" title="Ver en qué los has gastado"></button><button type="button" class="con">Ver consumo</button><button type="button" class="com" aria-label="Comprar créditos">Comprar<span class="lar"> créditos</span></button></div>';
    d.querySelector('.sal').onclick = d.querySelector('.con').onclick = () => creditos('consumo'); d.querySelector('.com').onclick = () => creditos('comprar'); document.body.classList.add('tlc-con-cred');
  }
  const sitio = ESTRECHA.matches && mov ? mov : cab; if (d.parentNode !== sitio) { sitio === cab ? cab.insertBefore(d, der) : sitio.appendChild(d); pinArriba(); }
  saldoInicial();
}
function pinArriba() {
  const d = document.getElementById('tlc-cred'); if (!d) return; d.hidden = !S; const t = document.querySelector('.main-tab.creditos'); if (t && t.style.display !== (S ? '' : 'none')) t.style.display = S ? '' : 'none'; if (!S) return;
  const h = `<span class="lar">${S.saldo === 1 ? 'Te queda' : 'Te quedan'} </span><b>${S.saldo}<span class="med"> ${S.saldo === 1 ? 'crédito' : 'créditos'}</span><span class="cor"> cr.</span></b>`, b = d.querySelector('.sal');
  if (b.innerHTML !== h) { b.innerHTML = h; b.setAttribute('aria-label', `${S.saldo === 1 ? 'Te queda' : 'Te quedan'} ${cred(S.saldo)}. Ver consumo`); }
}
// En la pizarra: todo junto en la fila de arriba, sin tapar el campo
function ponerPizarra() {
  const nav = document.querySelector('.ej-nav'); if (!nav || document.getElementById('eic-barra')) return;
  const g = document.createElement('div'); g.id = 'eic-barra';
  g.innerHTML = '<button type="button" id="eic-piz" title="Escribe qué quieres entrenar y elige entre tres tareas dibujadas">Diseñar<span class="lar2"> tarea</span></button><button type="button" id="eia-piz" title="Pone en movimiento a los jugadores y el balón de este dibujo">Animar</button>';
  g.children[0].onclick = () => crear('principal', { pizarra: true, texto: '' }); g.children[1].onclick = A.desdePizarra; g.appendChild(marcador());
  nav.insertBefore(g, nav.querySelector('#ej-jugbar')); pinSaldo(); saldoInicial(); if (typeof ejFranjaAjustar === 'function') ejFranjaAjustar();
}
function init() { if (!A.activo()) return; estilos();
  document.addEventListener('ia-saldo', e => { if (S) { S.saldo = e.detail; pinSaldo(); if (enSeccion() && recarga) recarga(); } }); ESTRECHA.addEventListener('change', ponerArriba);
  let ult = Date.now(); window.addEventListener('focus', () => { if (S && Date.now() - ult > 20000 && !document.getElementById('eia')) { ult = Date.now(); pedirSaldo().then(() => { if (enSeccion() && recarga) recarga(); }); } }); // al volver de pagar en otra pestaña
  let p = false; const rev = () => { p = false; poner(); }; new MutationObserver(() => { if (!p) { p = true; setTimeout(rev, 60); } }).observe(document.body, { childList: true, subtree: true }); rev(); document.addEventListener('hubReady', () => { if (document.querySelector('.eic-cr')) saldoInicial(); }); }
window.ejCrearIA = { crear, creditos, aPizarra, aFicha, ventana, arrancar, trabajar, svg, espacio, total, ritmo, tiempo, cuenta, cuantos, cred, miniatura, imagen, quien, falta: coste => S.saldo < coste, saldo: () => S, funciones: FUNCIONES, ayudante: AYUDANTE, pedirSaldo, pedirConsumo };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
