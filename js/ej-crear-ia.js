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
const CSS = `#eia.crea .g2{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}#eia.crea .prop{display:flex;flex-direction:column;text-align:left;padding:0;overflow:hidden;background:#1b2639;border-radius:12px}#eia.crea .prop:hover{border-color:#a78bfa;background:#223049}#eia.crea .prop svg,#eia.crea .esc svg{display:block;width:100%;height:auto;aspect-ratio:8/5}
#eia.crea .prop>span{padding:12px 14px 14px;display:grid;gap:6px}#eia.crea .prop b{font-size:17px;color:#fff;line-height:1.25}#eia.crea .prop small{font-size:14px;color:#a9b6c9}#eia.crea .prop em{font-style:normal;color:#c4b5fd;font-weight:600}
#eia.crea .q{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:12px;align-items:end}#eia.crea .q label{font-weight:600;font-size:14px;display:grid;gap:4px}#eia input,#eia select{width:100%;font:inherit;background:#0f172a;color:#fff;border:1px solid #475569;border-radius:8px;min-height:42px;padding:8px 10px}
#eia.crea .ej{display:flex;flex-wrap:wrap;gap:8px;margin:2px 0 18px}#eia.crea .ej button{font-size:14px;text-align:left}#eia.crea .dat{display:flex;flex-wrap:wrap;gap:6px 22px;margin:14px 0 4px;padding:0}#eia.crea .dat div{display:grid}#eia.crea .dat dt{font-size:13px;color:#a9b6c9}#eia.crea .dat dd{margin:0;color:#fff;font-weight:600}
#eia.crea .fi{display:grid;grid-template-columns:1fr 1fr;gap:4px 28px}#eia.crea .fi h3{margin-top:16px}#eia.crea ul,#eia.crea ol{margin:0;padding-left:20px}#eia.crea li{margin-bottom:5px}#eia.crea .dos{width:100%;margin-top:8px}#eia.crea .mov{list-style:none;padding:0;margin:0}#eia.crea .mov li{display:flex;justify-content:space-between;gap:14px;padding:9px 0;border-bottom:1px solid #334155;margin:0}#eia.crea .mov b{font-variant-numeric:tabular-nums;color:#fff}
@media (max-width:900px){#eia.crea .g2{grid-template-columns:1fr}#eia.crea .fi{grid-template-columns:1fr}}
.eic-an{min-height:64px;border:2px solid #c4b5fd;background:#fff;color:#6d28d9;border-radius:10px;font:700 14px Inter,system-ui,sans-serif;cursor:pointer;padding:8px 14px}.eic-an:hover{background:#ede9fe;border-color:#7c3aed}.eic-fila{display:grid;grid-template-columns:1fr 1fr;gap:8px}.eic-fila .tarea-anadir{width:100%}#eic-saldo{height:40px;padding:0 14px;border:1px solid #c4b5fd;background:#f5f3ff;color:#5b21b6;border-radius:8px;font:600 14px Inter,system-ui,sans-serif;cursor:pointer;white-space:nowrap}#eic-saldo:hover{background:#ede9fe}
#eia button:focus-visible,.eic-an:focus-visible,#eic-saldo:focus-visible{outline:3px solid #c4b5fd;outline-offset:2px}@media (max-width:520px){.eic-fila{grid-template-columns:1fr}}
#eic-piz{align-self:center;margin:0 0 4px 12px;min-height:32px;padding:0 14px;border:0;border-radius:7px;background:#7c3aed;color:#fff;font:700 13px Inter,system-ui,sans-serif;cursor:pointer;white-space:nowrap}#eic-piz:hover,#eic-tar .p:hover{background:#6d28d9}
#eic-tar{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:6;width:min(480px,calc(100% - 24px));box-sizing:border-box;display:grid;gap:8px;padding:18px 20px;background:#0f172a;border:1px solid #475569;border-radius:12px;color:#e2e8f0;font:14px/1.4 Inter,system-ui,sans-serif;box-shadow:0 10px 30px #0008}#eic-tar b{font-size:18px;color:#fff;padding-right:34px}#eic-tar div{display:flex;gap:8px}#eic-tar input{flex:1;min-width:0;box-sizing:border-box;min-height:42px;padding:8px 10px;font:inherit;font-size:16px;background:#1e293b;color:#fff;border:1px solid #64748b;border-radius:8px}#eic-tar small{font-size:13px;color:#a9b6c9}#eic-tar button{font:700 14px Inter,system-ui,sans-serif;cursor:pointer;border:0;border-radius:8px;color:#fff}#eic-tar .p{background:#7c3aed;padding:0 16px;white-space:nowrap}#eic-tar>button{position:absolute;right:8px;top:8px;width:36px;height:36px;background:none;font-size:22px;color:#cbd5e1}#eic-tar>button:hover{background:#1e293b}
#eic-piz:focus-visible,#eic-tar button:focus-visible,#eic-tar input:focus-visible{outline:3px solid #c4b5fd;outline-offset:2px}`;
const EJEMPLOS = ['Transiciones tras pérdida para un MD-4', 'Rondo 5 contra 2 con cambio de zona para calentar', 'Finalización tras centro lateral, con portero y dos defensas'];
let S = null; // último saldo recibido del servidor
const LS = () => 'ej_crear_ia_' + quien();
const leer = () => { try { return JSON.parse(localStorage.getItem(LS()) || 'null'); } catch (e) { return null; } };
const pinSaldo = () => { const b = document.getElementById('eic-saldo'); if (b) b.textContent = S ? 'Créditos: ' + S.saldo : 'Créditos'; };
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
      trabajar({ accion: 'crear', pedido: p }, 'Diseñando tus tres tareas', r => { pedido = p; pideJug = +F.jug || 0; tareas = r.tareas; atras = {}; sel = 0; guarda(); elegir(); }, pedir);
    };
    t.focus();
  }

  async function trabajar(cuerpo, titulo, bien, mal) {
    v.alVolver = null; cuerpo.peticion = crypto.randomUUID();
    C.innerHTML = `<div class="c" style="max-width:560px;margin:8vh auto 0"><h3>${esc(titulo)}</h3><div class="bar"><i></i></div><p role="status">Puede tardar uno o dos minutos. No cierres esta ventana.</p></div>`;
    let r = null;
    for (let k = 0; k < 20 && v.vivo; k++) { // si se corta la conexión se repite la misma petición, que no se cobra dos veces
      try { r = await A.llamar(cuerpo); } catch (e) { r = null; }
      if (r && !(k && r.error === 'en_curso')) break;
      await new Promise(f => setTimeout(f, 8000));
    }
    if (r && r.saldo != null && S) S.saldo = r.saldo; pinSaldo(); if (!v.vivo) return; v.pon();
    if (!r) return mal('Se ha cortado la conexión. Si la petición no se termina, tus créditos vuelven solos en unos minutos.');
    if (r.error) return mal(esc(r.error === 'no_posible' ? 'No queda claro qué tarea quieres. No se te ha cobrado nada. Cuéntalo con más detalle.' : A.fallo(r.error)));
    bien(r);
  }

  function avisoCuenta(t) { const { campo: c, gk } = cuenta(t); return pideJug && c !== pideJug && c + gk !== pideJug ? `Pediste ${cuantos(pideJug, 'jugador', 'jugadores')} y aquí salen ${c}.` : ''; }
  const svg = t => `<svg viewBox="0 0 800 500" role="img" aria-label="Dibujo de ${esc(t.titulo)}">${ids(A.dibujo(aPizarra(t)))}</svg>`;
  let serie = 0; const ids = h => { const p = 'p' + (++serie) + '-'; return h.replace(/id="ia-/g, `id="${p}`).replace(/url\(#ia-/g, `url(#${p}`).replace(/href="#ia-/g, `href="#${p}`); }; // cada dibujo con sus propios identificadores

  function elegir() {
    v.alVolver = null;
    C.innerHTML = `<div class="m" style="margin:0 0 14px"><h3 style="margin:0;flex:1">Elige una para verla entera y cambiarla</h3><button type="button" data-x="otra">Pedir otra cosa</button></div><div class="g2">${tareas.map(t => { const [a, l] = espacio(t), w = avisoCuenta(t); return `<button type="button" class="prop">${svg(t)}<span><b>${esc(t.titulo)}</b><small>${esc(t.resumen)}</small><em>${esc(cuenta(t).txt)}</em><small>${n1(l)} x ${n1(a)} m · ${total(t)} min</small>${w ? `<small style="color:#fde68a">${esc(w)}</small>` : ''}</span></button>`; }).join('')}</div>`;
    C.querySelectorAll('.prop').forEach((b, i) => b.onclick = () => { sel = i; cambio = ''; ver(); }); $('[data-x=otra]').onclick = () => pedir(); v.el.scrollTop = 0; C.querySelector('.prop').focus();
  }

  function ver(error) {
    v.alVolver = () => ver(); const t = tareas[sel], [a, l] = espacio(t), c = S.costes.ajustar, w = avisoCuenta(t), li = x => x.map(y => `<li>${esc(y)}</li>`).join('');
    const enPlan = !op.pizarra && !!document.getElementById('lista-principal');
    C.innerHTML = `<div class="g"><div><div class="esc">${svg(t)}</div><dl class="dat"><div><dt>Jugadores</dt><dd>${esc(cuenta(t).txt)}</dd></div><div><dt>Espacio</dt><dd>${n1(l)} x ${n1(a)} m</dd></div><div><dt>Por jugador</dt><dd>${Math.round(a * l / t.jugadores.length)} m²</dd></div><div><dt>Tiempo</dt><dd>${esc(tiempo(t))}</dd></div><div><dt>Total</dt><dd>${total(t)} min</dd></div><div><dt>Tema</dt><dd>${esc(t.tema)}</dd></div></dl>
      <div class="fi"><div><h3>Objetivo</h3><p>${esc(t.objetivo)}</p><h3>Cómo se juega</h3><ol>${li(t.reglas)}</ol></div><div>${t.claves.length ? `<h3>En qué fijarse</h3><ul>${li(t.claves)}</ul>` : ''}${t.variantes.length ? `<h3>Variantes</h3><ul>${li(t.variantes)}</ul>` : ''}</div></div></div>
      <div class="c">${av(error)}${w ? `<div class="av">${esc(w)} Puedes pedir el cambio aquí abajo.</div>` : ''}${t.supuestos.length ? `<div class="av"><b>Para completar la tarea se ha elegido:</b><ul>${li(t.supuestos)}</ul></div>` : ''}<label for="eic-n">Nombre de la tarea</label><input id="eic-n" maxlength="90" value="${esc(t.titulo)}" style="margin:4px 0 12px">
      ${enPlan ? `<label for="eic-b">Bloque de la sesión</label><select id="eic-b" style="margin:4px 0 12px">${Object.keys(BLOQUES).map(k => `<option value="${k}"${k === bloque ? ' selected' : ''}>${BLOQUES[k]}</option>`).join('')}</select><button type="button" class="ok" data-x="sesion">Añadir a la sesión</button><button type="button" class="dos" data-x="banco">Guardar solo en Mis ejercicios</button>` : op.pizarra ? '<button type="button" class="ok" data-x="pizarra">Abrir en la pizarra</button><button type="button" class="dos" data-x="banco">Guardar solo en Mis ejercicios</button>' : '<button type="button" class="ok" data-x="banco">Guardar en Mis ejercicios</button>'}<p class="t" style="margin:8px 0 0">${op.pizarra ? 'No gasta créditos. Se guarda en Mis ejercicios y puedes moverlo todo a mano.' + (conDibujo() ? ' <b>Sustituye lo que tienes dibujado ahora.</b>' : '') : 'No gasta créditos. Después podrás corregir el dibujo en la pizarra.'}</p><hr>
      <label for="eic-c">Pedir un cambio</label><textarea id="eic-c" rows="3" maxlength="600" placeholder="Por ejemplo: hazlo 6 contra 6 y añade una portería">${esc(cambio)}</textarea>${falta(c) ? sinSaldo(c, 'cada cambio') : `<button type="button" style="width:100%" data-x="cambia">Cambiar la tarea (${cred(c)})</button>`}${(atras[sel] || []).length ? '<button type="button" class="dos" data-x="des">Volver a la versión anterior</button>' : ''}<button type="button" class="dos" data-x="lista">Ver las tres propuestas</button></div></div>`;
    $('#eic-n').oninput = e => { t.titulo = e.target.value; guarda(); }; const b = $('#eic-b'); if (b) b.onchange = () => bloque = b.value; $('#eic-c').oninput = e => cambio = e.target.value;
    $('[data-x=lista]').onclick = elegir; const d = $('[data-x=des]'); if (d) d.onclick = () => { tareas[sel] = atras[sel].pop(); guarda(); ver(); };
    const k = $('[data-x=cambia]'); if (k) k.onclick = () => { if (!cambio.trim()) { $('#eic-c').focus(); return A.avisa('Escribe qué quieres cambiar.', 'warning'); } trabajar({ accion: 'ajustar', pedido, tarea: t, cambio }, 'Cambiando la tarea', r => { (atras[sel] = atras[sel] || []).push(t); tareas[sel] = r.tareas[0]; cambio = ''; guarda(); ver(); }, ver); };
    ['sesion', 'banco', 'pizarra'].forEach(q => { const e = $(`[data-x=${q}]`); if (e) e.onclick = () => guardar(q, e); }); v.el.scrollTop = 0; $('[data-x=lista]').focus({ preventScroll: true });
  }

  async function guardar(donde, b) {
    const enSesion = donde === 'sesion';
    const t = tareas[sel]; if (!t.titulo.trim()) { $('#eic-n').focus(); return A.avisa('Ponle un nombre a la tarea.', 'warning'); }
    const letra = b.textContent; b.disabled = true; b.textContent = 'Guardando…';
    try {
      const f = aFicha(t); f.thumbnail_svg = await miniatura(f.board_data);
      const r = await supabaseClient.from('custom_exercises').insert([f]).select('id'); if (r.error) throw r.error; const id = r.data[0].id;
      if (enSesion) {
        ejercicioSeleccionado = { id, titulo: f.name, duracion: f.duration_min, imagen: await imagen(f.thumbnail_svg), objetivo: f.objectives + '\n\n' + f.description, entrenador: '', equipo: '', fuente: 'custom', jugadores: f.players_count, espacio: f.field_width + 'x' + f.field_length + ' m', tema: f.tema, material: f.materials };
        const i = document.getElementById('ejercicio-duracion-input'); if (i) i.value = f.duration_min; seleccionarSeccion(bloque); if (typeof planBibCuenta === 'function') planBibCuenta();
      }
      if (donde === 'pizarra') {
        v.cerrar(); await ejBancoCargar(id); ejSaveHistory(); // así Deshacer devuelve lo que había dibujado
        return A.avisa('Tarea en la pizarra y guardada en Mis ejercicios.', 'success');
      }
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
async function creditos() {
  const v = ventana('Tus créditos'); if (!v) return; if (!(await arrancar(v))) return;
  const QUE = { crear: 'Tres propuestas de tarea', ajustar: 'Cambio en una tarea', animar: 'Animación' };
  const pinta = () => {
    const c = S.costes, m = S.movimientos || [], tareasCompletas = Math.floor(S.paquete / (c.crear + c.ajustar + c.animar));
    v.cuerpo.innerHTML = `<div class="g"><div class="c"><h3>Últimos movimientos</h3><ul class="mov">${m.map(x => `<li><span>${esc(x.tipo === 'regalo' ? 'Regalo de bienvenida' : x.tipo === 'compra' ? 'Compra de créditos' : QUE[x.accion] || 'Uso')}${x.estado === 'devuelto' ? ' (no salió, devueltos)' : x.estado === 'en_curso' ? ' (en marcha)' : ''}<br><small class="t">${esc(new Date(x.creado).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' }))}</small></span><b>${x.estado === 'devuelto' ? '0' : (x.creditos > 0 ? '+' : '−') + Math.abs(x.creditos)}</b></li>`).join('')}</ul></div>
      <div class="c"><h3>Tienes ${cred(S.saldo)}</h3><p>Para qué sirven:</p><ul class="mov" style="margin-bottom:16px"><li><span>Pedir 3 propuestas de tarea</span><b>${c.crear}</b></li><li><span>Cambiar una tarea con una frase</span><b>${c.ajustar}</b></li><li><span>Animar un ejercicio</span><b>${c.animar}</b></li></ul>${A.htmlComprar(S)}<p class="t">${S.paquete} créditos dan para unas ${tareasCompletas} tareas pedidas, cambiadas una vez y animadas. Dibujar, guardar y añadir a la sesión no gasta.</p><p class="t" style="font-size:13px;margin:0">Las propuestas y animaciones se generan con inteligencia artificial a partir de lo que escribes. Revísalas antes de llevarlas al campo.</p>${S.admin && window.ejControlIA ? '<hr><button type="button" class="dos" data-x="control">Control del negocio (solo lo ves tú)</button>' : ''}</div></div>`;
    const k = v.$('[data-x=control]'); if (k) k.onclick = () => { v.cerrar(); window.ejControlIA.abrir(); };
  };
  v.alVolver = pinta; pinta();
}

/* ---------- 5. Botones del planificador ---------- */
function estilos() { if (document.getElementById('eic-css')) return; const s = document.createElement('style'); s.id = 'eic-css'; s.textContent = CSS; document.head.appendChild(s); }
function poner() {
  document.querySelectorAll('.tareas-grid > .tarea-anadir').forEach(b => { // junto a «+ Añadir tarea» de cada bloque
    const m = /planBibAbrir\('(\w+)'\)/.exec(b.getAttribute('onclick') || ''); if (!m) return;
    const f = document.createElement('div'), n = document.createElement('button'); f.className = 'eic-fila'; n.type = 'button'; n.className = 'eic-an'; n.textContent = 'Diseñar tarea'; n.title = 'Escribe qué quieres entrenar y elige entre tres tareas'; n.onclick = () => crear(m[1]);
    b.replaceWith(f); f.append(b, n);
  });
  ponerPizarra();
  const cab = document.querySelector('#planificador-crear .section-header');
  if (cab && !document.getElementById('eic-saldo')) { const b = document.createElement('button'); b.type = 'button'; b.id = 'eic-saldo'; b.title = 'Ver tus créditos y comprar más'; b.onclick = creditos; cab.appendChild(b); pinSaldo(); if (typeof usuario !== 'undefined' && usuario) pedirSaldo(); }
}
// En la pizarra: botón fijo arriba y, con el campo vacío, una tarjeta que se quita al dibujar o al cerrarla
const LT = 'ej_crear_ia_tarjeta';
const enPizarra = texto => crear('principal', { pizarra: true, texto });
function ponerPizarra() {
  const nav = document.querySelector('.ej-nav'), a = document.getElementById('ej-canvas-area');
  if (nav && !document.getElementById('eic-piz')) { const n = document.createElement('button'); n.type = 'button'; n.id = 'eic-piz'; n.textContent = 'Diseñar tarea'; n.title = 'Escribe qué quieres entrenar y elige entre tres tareas dibujadas'; n.onclick = () => enPizarra(''); nav.insertBefore(n, nav.querySelector('#ej-jugbar')); }
  if (!a || typeof ejP === 'undefined') return;
  let t = document.getElementById('eic-tar'), cerrada = false; try { cerrada = localStorage.getItem(LT) === '1'; } catch (e) { /* sin almacenamiento */ }
  if (cerrada || conDibujo() || ejP.animMode) { if (t) t.remove(); return; }
  if (t) return;
  t = document.createElement('form'); t.id = 'eic-tar'; t.innerHTML = '<button type="button" aria-label="Quitar esta tarjeta" title="Quitar">×</button><b>Diseña un ejercicio con el planificador</b><label for="eic-tt">Escribe qué quieres entrenar y elige entre tres tareas ya dibujadas.</label><div><input id="eic-tt" maxlength="300" autocomplete="off" placeholder="Rondo 5 contra 2 para calentar"><button class="p">Diseñar tarea</button></div><small>O empieza a dibujar y esta tarjeta desaparece.</small>';
  t.onsubmit = e => { e.preventDefault(); enPizarra(t.querySelector('input').value.trim()); };
  t.querySelector('button').onclick = () => { try { localStorage.setItem(LT, '1'); } catch (e) { /* sin almacenamiento */ } t.remove(); };
  a.appendChild(t);
}
function init() { if (!A.activo()) return; estilos(); let p = false; const rev = () => { p = false; poner(); }; new MutationObserver(() => { if (!p) { p = true; setTimeout(rev, 60); } }).observe(document.body, { childList: true, subtree: true }); rev(); document.addEventListener('hubReady', () => { if (document.getElementById('eic-saldo')) pedirSaldo(); }); }
window.ejCrearIA = { crear, creditos, aPizarra, aFicha, ventana };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
