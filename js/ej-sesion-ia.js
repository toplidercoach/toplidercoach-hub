// ========== EJ-SESION-IA.JS — «Preparar sesión completa» en el planificador ==========
// El entrenador escribe un objetivo general, elige a sus jugadores y los minutos, y recibe la sesión entera:
// calentamiento, parte principal y parte final, con sus dibujos. Al aceptarla se rellena la ficha de siempre.
// Se carga después de ej-crear-ia.js, del que usa la ventana, el dibujo y el paso a la pizarra del HUB.
(function () {
'use strict';
const A = window.ejAnimarIA, K = window.ejCrearIA; if (!A || !K) return;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n1 = v => String(Math.round(v * 10) / 10).replace('.', ',');
const de = id => { const e = document.getElementById(id); return e ? String(e.value).trim() : ''; };
const PARTES = { calentamiento: ['Calentamiento', 'calentamiento', '#d97706'], principal: ['Parte principal', 'principal', '#7c3aed'], final: ['Parte final', 'enfriamiento', '#0891b2'] };
const PAUSA = 2; // minutos entre una tarea y la siguiente, los mismos que se piden al servidor
const EJEMPLOS = ['Mejorar la presión tras pérdida', 'Salida de balón desde el portero', 'Ataque por bandas y llegada al área'];
// Tipos de tarea para que las sesiones no se parezcan. En «Variado» se proponen dos por tarea, dejando fuera los de las últimas veces.
// trabajo: primeras tareas de la parte principal; juego: la última, la más parecida al partido
const TIPOS = {
  calentamiento: ['rueda de pases con movimiento', 'rondo', 'juego lúdico de persecución con balón', 'circuito de estaciones con balón y coordinación', 'duelos suaves de uno contra uno', 'juego con las manos que termina con el pie', 'posesión con cambio de zona', 'técnica por parejas o tríos', 'fútbol-tenis', 'reacción y salidas cortas con balón', 'secuencia de pases por puestos', 'conducciones con señales del entrenador'],
  trabajo: ['juego de posición por zonas', 'oleadas seguidas de ataque y defensa', 'estaciones a la vez con rotación', 'superioridades que crecen: 2 contra 1, 3 contra 2, 4 contra 3', 'juego de tres equipos', 'automatismos por puestos con poca oposición', 'ataque contra defensa en su zona real del campo', 'posesión con dirección hacia dos fondos', 'duelos y finalización', 'juego de cambio de campo al robar', 'secuencias que empiezan desde un saque o un envío del entrenador', 'defensa en inferioridad con repliegue'],
  juego: ['partido por zonas o carriles', 'torneo de campos pequeños', 'partido con cuatro porterías', 'partido con superioridad que cambia de lado', 'ataque contra defensa por líneas completas', 'partido de tres equipos con relevo', 'partido con marcador y minuto simulados', 'partido con una regla distinta en cada serie', 'partido en campo muy largo o muy ancho', 'partido con porteros y apoyos por fuera'],
  final: ['balón parado', 'concurso de finalización', 'torneo corto', 'retos por equipos con puntos', 'centros y remate', 'duelos con portería', 'partido libre corto', 'contraataques cronometrados', 'uno contra uno con el portero', 'juego de precisión y vuelta a la calma'],
};
// Tipos variados, no repetir y 3 opciones: abierto a todos el 30/12/2026. Para volver a ocultarlo: false
const NUEVO = true;
const mayus = x => x[0].toUpperCase() + x.slice(1);
const LT = () => 'ej_sesion_tipos_' + K.quien();
const usados = () => { try { return JSON.parse(localStorage.getItem(LT()) || '{}') || {}; } catch (e) { return {}; } };
// Dos tipos al azar de una lista, sin los recientes
function sortea(k, u) {
  const l = TIPOS[k], rec = (u[k] || []).filter(x => l.includes(x)).slice(-Math.floor(l.length / 2)), libres = l.filter(x => !rec.includes(x)), r = [];
  while (r.length < 2 && libres.length) r.push(libres.splice(Math.floor(Math.random() * libres.length), 1)[0]);
  u[k] = rec.concat(r); return r;
}
// Objetivo del entrenador, tipos de tarea y lo hecho hace poco, sin pasar de lo que admite el servidor
const TOPE = 1200;
function conVariedad(objetivo, partes, elegido, hechas) {
  const u = usados(), l = [], di = (t, k, e) => l.push(`${t}: ${e ? e + ' (lo pide el entrenador)' : sortea(k, u).join(', o ')}`);
  for (let i = 1; i <= partes.calentamiento; i++) di('Calentamiento' + (partes.calentamiento > 1 ? ' ' + i : ''), 'calentamiento', i === 1 && elegido.calentamiento);
  for (let i = 1; i <= partes.principal; i++) di('Principal ' + i, i === partes.principal ? 'juego' : 'trabajo', (TIPOS.juego.includes(elegido.principal) ? i === partes.principal : i === 1) && elegido.principal);
  if (partes.final) di('Final', 'final', elegido.final);
  let x = objetivo; const t = ` /// TIPO DE CADA TAREA. Manda el objetivo: si un tipo no encaja con él, con el día o con los jugadores, usa otro distinto. Las tareas de la sesión no se parecen entre sí. ${l.join('. ')}.`;
  if (x.length + t.length <= TOPE) x += t;
  const cab = ' /// YA HECHO HACE POCO. No repitas estas tareas ni su mecánica: '; let h = '';
  for (const y of hechas) { if (x.length + cab.length + h.length + y.length + 3 > TOPE) break; h += (h ? '; ' : '') + y; }
  return { texto: h ? x + cab + h + '.' : x, usados: u };
}
// Tareas de las últimas sesiones guardadas del equipo antes de esa fecha. Se quita la que lleve el nombre de un jugador
async function hechasAntes(fecha) {
  if (typeof clubId === 'undefined' || !clubId || typeof supabaseClient === 'undefined') return { sesiones: 0, tareas: [] };
  try {
    let q = supabaseClient.from('training_sessions').select('session_date, warm_up, main_part, cool_down').eq('club_id', clubId); if (fecha) q = q.lt('session_date', fecha);
    const { data, error } = await q.order('session_date', { ascending: false }).limit(6); if (error || !Array.isArray(data)) return { sesiones: 0, tareas: [] };
    const nombres = plantilla().flatMap(g => g.jugadores).map(sp => String(sp.players && sp.players.name || '').trim().toLowerCase()).filter(x => x.length > 2);
    const t = data.flatMap(s => ['main_part', 'warm_up', 'cool_down'].flatMap(k => (Array.isArray(s[k]) ? s[k] : []).map(e => String(e && e.titulo || '').trim().slice(0, 70)))).filter(x => x && !nombres.some(n => x.toLowerCase().includes(n)));
    return { sesiones: data.length, tareas: [...new Set(t)] };
  } catch (e) { return { sesiones: 0, tareas: [] }; }
}
const LS = () => 'ej_sesion_ia_' + K.quien();
const leer = () => { try { return JSON.parse(localStorage.getItem(LS()) || 'null'); } catch (e) { return null; } };

const CSS = `#eia .q input{min-width:0;color-scheme:dark}#eia .q label{min-width:0}#eia .eis-j{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 12px}#eia .eis-j button{min-height:38px;padding:6px 11px;font-size:14px;background:#0f172a;color:#a9b6c9}#eia .eis-j button[aria-pressed=true]{background:#5b21b6;border-color:#a78bfa;color:#fff}#eia .eis-j small{opacity:.8;margin-left:5px;font-size:12px}
#eia .eis-g{display:flex;align-items:center;gap:10px;margin:0;font-size:13px;font-weight:700;color:#c4b5fd}#eia .eis-g button{min-height:30px;padding:2px 10px;font-size:13px}
#eia .eis-cab{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:0 0 14px;padding:0}#eia .eis-cab div{background:#1b2639;border-radius:10px;padding:12px 14px}#eia .eis-cab dd{margin:0;font-size:24px;font-weight:700;color:#fff;line-height:1.2}#eia .eis-cab dt{font-size:13px;color:#a9b6c9}
#eia .eis-l{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}#eia .eis-t{display:flex;flex-direction:column;text-align:left;padding:0;overflow:hidden;background:#1b2639;border-radius:12px}#eia .eis-t:hover{border-color:#a78bfa;background:#223049}#eia .eis-t svg{display:block;width:100%;height:auto;aspect-ratio:8/5}#eia .eis-t>span{display:grid;gap:6px;padding:12px 14px 14px}#eia .eis-t b{font-size:17px;color:#fff;line-height:1.25}#eia .eis-t small{font-size:14px;color:#a9b6c9}
#eia .eis-p{justify-self:start;font-style:normal;font-size:13px;font-weight:700;color:#fff;border-radius:6px;padding:3px 9px}#eia .eis-chk{display:flex;gap:9px;align-items:flex-start;margin:0 0 12px;font-size:14px;cursor:pointer}#eia .eis-chk input{width:20px;min-height:20px;height:20px;margin:0;flex:none}#eia .eis-l.tres{grid-template-columns:repeat(3,minmax(0,1fr))}#eia .eis-ti{grid-template-columns:repeat(3,minmax(0,1fr));margin-top:12px}#eia .eis-ti select{width:100%;text-overflow:ellipsis}#eia textarea{color-scheme:dark}#eia .eis-m{justify-self:start;margin-top:4px;font-style:normal;font-size:14px;font-weight:700;color:#c4b5fd;border:1px solid #7c5cd6;border-radius:8px;padding:7px 12px}#eia .eis-chk[hidden]{display:none}#eia .c textarea{margin:4px 0 12px}
#eis-entrada{display:flex;align-items:center;gap:14px;flex-wrap:wrap;background:#f5f3ff;border:1px solid #ddd6fe;border-radius:12px;padding:12px 16px;margin:0 0 16px}#eis-entrada p{margin:0;flex:1 1 260px;font:14px/1.4 Inter,system-ui,sans-serif;color:#4c1d95}#eis-entrada button{min-height:44px;border:0;border-radius:9px;background:#7c3aed;color:#fff;font:700 15px Inter,system-ui,sans-serif;padding:0 18px;cursor:pointer}#eis-entrada button:hover{background:#6d28d9}#eis-entrada button:focus-visible{outline:3px solid #c4b5fd;outline-offset:2px}
@media (max-width:900px){#eia .eis-l,#eia .eis-l.tres{grid-template-columns:1fr}}@media (max-width:599px){#eia .eis-ti{grid-template-columns:1fr}#eia .eis-cab{grid-template-columns:1fr 1fr}#eis-entrada button{width:100%}}`;
function estilos() { if (document.getElementById('eis-css')) return; const s = document.createElement('style'); s.id = 'eis-css'; s.textContent = CSS; document.head.appendChild(s); }

// Plantilla del equipo por puestos, como en la ficha. Los lesionados salen, pero sin marcar
const plantilla = () => (typeof planAgruparPorPosicion === 'function' && typeof planPlantillaActiva === 'function' && typeof jugadoresPlantilla !== 'undefined' ? planAgruparPorPosicion(planPlantillaActiva()) : []);
const lesionado = sp => !!sp.players && sp.players.status === 'injured';
// Día de partido y microciclo de una fecha, con la misma regla de la ficha, sin tocar lo que ya hay escrito en ella
async function diaDe(fecha) {
  const ids = ['sesion-fecha', 'sesion-md', 'sesion-microciclo'], antes = ids.map(i => (document.getElementById(i) || {}).value); let r = { md: '', micro: '' };
  if (typeof pdzAutoRellenar !== 'function' || antes.includes(undefined)) return r;
  const pon = l => ids.forEach((i, k) => document.getElementById(i).value = l[k]);
  try { pon([fecha, '', '']); await pdzAutoRellenar(); r = { md: de('sesion-md'), micro: de('sesion-microciclo') }; } finally { pon(antes); } return r;
}

// Guarda las tareas en Mis ejercicios y las deja listas para los bloques de la ficha: [[bloque, ejercicio], ...]
async function aBloques(ses, guarda) {
  const nuevas = [];
  for (const q of ses.tareas) { // primero se guardan todas; si una falla, no se toca nada y al repetir no se duplican
    const f = K.aFicha(q.tarea); f.thumbnail_svg = await K.miniatura(f.board_data); if (q.grupos > 1) f.description += `\nSe monta ${q.grupos} veces a la vez.`;
    if (!q.id) { const r = await supabaseClient.from('custom_exercises').insert([f]).select('id'); if (r.error) throw r.error; q.id = r.data[0].id; guarda(); }
    const e = { id: q.id, titulo: f.name, duracion: f.duration_min, imagen: await K.imagen(f.thumbnail_svg), objetivo: f.objectives + '\n\n' + f.description, entrenador: '', equipo: '', jugadores: f.players_count * q.grupos, espacio: f.field_width + 'x' + f.field_length + ' m', tema: f.tema, material: f.materials };
    Object.assign(e, K.ritmo(q.tarea)); if (q.equipos) e.equipos = q.equipos; if (nuevas.length) e.pausaAntes = PAUSA; nuevas.push([PARTES[q.parte][1], e]);
  }
  return nuevas;
}

// op: una sesión de la semana (ej-semana-ia.js) para revisarla y cambiarla aquí. { titulo, ses, datos, ctx, F, guarda, volver }
async function abrir(op) {
  op = op && op.ses ? op : null; estilos(); const v = K.ventana(op ? op.titulo : 'Preparar sesión completa'); if (!v) return;
  if (!(await K.arrancar(v))) return;
  const C = v.cuerpo, $ = v.$, grupos = plantilla(), todos = grupos.flatMap(g => g.jugadores), previo = leer();
  const enFicha = typeof jugadoresSeleccionados !== 'undefined' ? jugadoresSeleccionados.map(String) : [];
  const van = new Set(enFicha.length ? enFicha : todos.filter(sp => !lesionado(sp)).map(sp => String(sp.id)));
  const F = { objetivo: de('sesion-objetivo'), fecha: de('sesion-fecha'), hora: de('sesion-hora'), md: de('sesion-md'), micro: de('sesion-microciclo'), cat: de('sesion-categoria'), rpe: de('sesion-rpe'), min: '80', medios: '', jug: '', por: '', cal: '1', pri: '2', fin: '1', tcal: '', tpri: '', tfin: '' };
  let antes = { sesiones: 0, tareas: [] }, seguir = true; const mirar = async () => { const f = F.fecha, r = await hechasAntes(f); if (f === F.fecha) { antes = r; const e = $('#eis-ant'); if (e) { e.hidden = !r.tareas.length; e.querySelector('span').textContent = textoAntes(); } } }, textoAntes = () => `No repetir lo que ya hiciste en ${antes.sesiones === 1 ? 'tu última sesión' : `tus últimas ${antes.sesiones} sesiones`} (${K.cuantos(antes.tareas.length, 'tarea', 'tareas')}).`;
  let ses = null, datos = null, ctx = '', cambio = '', quitar = false; const atras = new Map(); // versiones anteriores de cada tarea
  const guarda = () => { if (op) return op.guarda(); try { localStorage.setItem(LS(), JSON.stringify({ ses, datos, ctx, F })); } catch (e) { /* sin almacenamiento */ } };
  const av = e => (e ? `<div class="av" role="alert">${e}</div>` : '');
  const elegidos = () => todos.filter(sp => van.has(String(sp.id)));
  const reparto = () => { if (!todos.length) return { campo: +F.jug || 0, por: +F.por || 0, puestos: '' }; const e = elegidos(), por = e.filter(s => s._posCode === 'POR').length; return { campo: e.length - por, por, puestos: grupos.map(g => { const n = g.jugadores.filter(s => van.has(String(s.id))).length; return n && g.nombre.toLowerCase() + ' ' + n; }).filter(Boolean).join(', ') }; };
  const dura = q => K.total(q.tarea), suma = () => ses.tareas.reduce((a, q) => a + dura(q), 0), pausas = () => PAUSA * (ses.tareas.length - 1);

  function pedir(error) {
    v.alVolver = () => pedir(); const c = K.saldo().costes.sesion, cab = grupos.map((g, i) => `<p class="eis-g">${esc(g.nombre)} <span data-n="${i}"></span><button type="button" data-g="${i}">Todos</button></p><div class="eis-j">${g.jugadores.map(sp => `<button type="button" data-j="${esc(sp.id)}">${esc(sp.players && sp.players.name || 'Sin nombre')}<small>${esc(sp._posCode || '')}${lesionado(sp) ? ' · lesión' : ''}</small></button>`).join('')}</div>`).join('');
    const campo = (k, t, x) => `<label>${t}<input data-f="${k}" ${x} value="${esc(F[k])}"></label>`, nu = (k, t, a, b) => `<label>${t}<select data-f="${k}">${Array.from({ length: b - a + 1 }, (_, i) => a + i).map(n => `<option${String(n) === F[k] ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`, ti = (k, t, l) => `<label>${t}<select data-f="${k}"><option value="">Variado</option>${l.map(x => `<option value="${esc(x)}"${x === F[k] ? ' selected' : ''}>${esc(mayus(x))}</option>`).join('')}</select></label>`;
    C.innerHTML = `<div class="g"><div class="c"><label for="eis-o">¿Qué quieres trabajar en esta sesión?</label><textarea id="eis-o" rows="3" maxlength="1200" placeholder="El objetivo general, con tus palabras">${esc(F.objetivo)}</textarea><div class="ej">${EJEMPLOS.map(x => `<button type="button">${esc(x)}</button>`).join('')}</div>
      <h3>La sesión</h3><div class="q">${campo('fecha', 'Fecha', 'type="date"')}${campo('hora', 'Hora', 'type="time"')}${campo('md', 'Día (MD)', 'maxlength="8" placeholder="MD-3"')}${campo('min', 'Minutos en total', 'type="number" min="20" max="180"')}${campo('cat', 'Equipo o categoría', 'maxlength="40" placeholder="Juvenil A"')}${campo('rpe', 'RPE buscado', 'type="number" min="1" max="10" step="0.5" placeholder="Lo propone"')}</div>
      <h3 style="margin-top:18px">Las partes</h3><div class="q">${nu('cal', 'Tareas de calentamiento', 1, 2)}${nu('pri', 'Tareas de parte principal', 1, 3)}${nu('fin', 'Tareas de parte final', 0, 1)}</div>
      ${NUEVO ? `<div class="q eis-ti">${ti('tcal', 'Tipo de calentamiento', TIPOS.calentamiento)}${ti('tpri', 'Tipo de parte principal', TIPOS.trabajo.concat(TIPOS.juego))}${ti('tfin', 'Tipo de parte final', TIPOS.final)}</div><p class="t" style="margin:8px 0 0">«Variado» cambia el tipo de tarea en cada sesión para que no se parezcan.</p><label class="eis-chk" id="eis-ant" style="margin-top:12px"${antes.tareas.length ? '' : ' hidden'}><input type="checkbox"${seguir ? ' checked' : ''}><span>${textoAntes()}</span></label>` : ''}
      <label for="eis-m" style="display:block;margin-top:14px">Espacio y material que tienes (si quieres)</label><textarea id="eis-m" rows="2" maxlength="300" placeholder="Por ejemplo: medio campo, 2 porterías grandes y 4 pequeñas">${esc(F.medios)}</textarea>
      <h3>Jugadores que entrenan: <span id="eis-n"></span></h3>${todos.length ? cab : `<div class="q">${campo('jug', 'Jugadores de campo', 'type="number" min="1" max="40"')}${campo('por', 'Porteros', 'type="number" min="0" max="6"')}</div>`}</div>
      <div class="c">${av(error)}<h3>La sesión entera, lista para revisar</h3><p>El planificador encadena las tareas hacia tu objetivo, las dibuja en tu pizarra y rellena la ficha. Tú la revisas, cambias lo que quieras y la guardas.</p>${K.falta(c) ? `<p>Tienes ${K.cred(K.saldo().saldo)} y preparar una sesión gasta ${c}.</p>${A.htmlComprar(K.saldo())}` : `<button type="button" class="pri" data-x="ir">Preparar la sesión (${K.cred(c)})</button><p class="t" style="margin:10px 0 0">Si no sale, los créditos se devuelven.</p>`}${ses || previo && previo.ses ? '<hr><button type="button" class="dos" data-x="prev">Ver mi última sesión preparada</button>' : ''}</div></div>`;
    if (NUEVO) $('#eis-ant input').onchange = e => seguir = e.target.checked;
    const o = $('#eis-o'); o.oninput = () => F.objetivo = o.value; $('#eis-m').oninput = e => F.medios = e.target.value;
    C.querySelectorAll('.ej button').forEach((b, i) => b.onclick = () => { o.value = F.objetivo = EJEMPLOS[i]; o.focus(); });
    const pinta = () => { const r = reparto(); $('#eis-n').textContent = `${r.campo}${r.por ? ` + ${K.cuantos(r.por, 'portero', 'porteros')}` : ''}`; C.querySelectorAll('[data-j]').forEach(b => b.setAttribute('aria-pressed', van.has(b.dataset.j))); grupos.forEach((g, i) => { const n = g.jugadores.filter(s => van.has(String(s.id))).length; $(`[data-n="${i}"]`).textContent = `${n} de ${g.jugadores.length}`; $(`[data-g="${i}"]`).textContent = n === g.jugadores.length ? 'Ninguno' : 'Todos'; }); };
    C.querySelectorAll('[data-f]').forEach(i => i.oninput = i.onchange = () => { F[i.dataset.f] = i.value; pinta(); });
    $('[data-f=fecha]').onchange = async e => { const f = F.fecha = e.target.value; if (NUEVO) mirar(); if (!f) return; const d = await diaDe(f); if (F.fecha !== f || !v.vivo) return; F.md = d.md; F.micro = d.micro; const m = $('[data-f=md]'); if (m) m.value = F.md; };
    C.querySelectorAll('[data-j]').forEach(b => b.onclick = () => { const id = b.dataset.j; if (!van.delete(id)) van.add(id); pinta(); });
    C.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { const l = grupos[+b.dataset.g].jugadores.map(s => String(s.id)), ya = l.every(i => van.has(i)); l.forEach(i => ya ? van.delete(i) : van.add(i)); pinta(); }); pinta();
    const pr = $('[data-x=prev]'); if (pr) pr.onclick = () => { if (!ses) { ({ ses, datos, ctx } = previo); Object.assign(F, previo.F); } resumen(); };
    const ir = $('[data-x=ir]'); if (ir) ir.onclick = () => {
      if (F.objetivo.trim().length < 8) { o.focus(); return A.avisa('Escribe qué quieres trabajar.', 'warning'); }
      const r = reparto(), min = +F.min; if (r.campo < 1) return A.avisa('Elige a los jugadores que entrenan.', 'warning'); if (!(min >= 20 && min <= 180)) { $('[data-f=min]').focus(); return A.avisa('Pon los minutos, entre 20 y 180.', 'warning'); }
      const d = { jugadores: r.campo, porteros: r.por, puestos: r.puestos, minutos: min, dia: F.md, edad: F.cat, rpe: F.rpe, medios: F.medios, partes: { calentamiento: +F.cal, principal: +F.pri, final: +F.fin } }; // de los jugadores solo salen cantidades, nunca nombres
      const previas = ses ? ses.tareas.map(q => q.tarea.titulo) : [], va = !NUEVO ? { texto: F.objetivo.trim(), usados: usados() } : conVariedad(F.objetivo.trim(), d.partes, { calentamiento: F.tcal, principal: F.tpri, final: F.tfin }, [...new Set(previas.concat(seguir ? antes.tareas : []))]);
      K.trabajar(v, { accion: 'sesion', objetivo: va.texto, datos: d }, 'Preparando tu sesión', x => {
        ses = x.sesion; datos = d; atras.clear(); try { localStorage.setItem(LT(), JSON.stringify(va.usados)); } catch (e) { /* sin almacenamiento */ } quitar = false; ctx = `Tarea de una sesión con este objetivo: ${F.objetivo.trim()}. Jugadores de campo: ${d.jugadores}. Porteros: ${d.porteros}.${d.dia ? ` Día: ${d.dia}.` : ''}${d.edad ? ` Edad o categoría: ${d.edad}.` : ''}`; guarda(); resumen();
      }, pedir, 'Son varias tareas con sus dibujos: puede tardar dos o tres minutos.');
    };
  }

  const cuadra = q => { const c = K.cuenta(q.tarea); return (c.campo + c.gk) * q.grupos === datos.jugadores + datos.porteros || c.campo * q.grupos === datos.jugadores; };
  const aviso = q => { if (cuadra(q)) return ''; const c = K.cuenta(q.tarea); return `Entrenan ${datos.jugadores}${datos.porteros ? ' + ' + K.cuantos(datos.porteros, 'portero', 'porteros') : ''} y aquí salen ${c.txt}${q.grupos > 1 ? ', montada ' + q.grupos + ' veces' : ''}.`; };
  const quienes = q => K.cuenta(q.tarea).txt + (q.grupos > 1 ? ` · se monta ${q.grupos} veces a la vez` : '');
  const chapa = (q, ini) => `<i class="eis-p" style="background:${PARTES[q.parte][2]}">${PARTES[q.parte][0]}${ini == null ? '' : ` · ${ini}–${ini + dura(q)}′`}</i>`;

  function resumen(error) {
    v.alVolver = null; const tot = suma() + pausas(), hay = Object.values(PARTES).reduce((a, p) => a + ((typeof sesion !== 'undefined' && sesion && sesion[p[1]] || []).length), 0); let ini = 0;
    C.innerHTML = `<dl class="eis-cab"><div><dd>${tot}′</dd><dt>${suma()} de tareas y ${pausas()} de pausas</dt></div><div><dd>${ses.tareas.length}</dd><dt>${ses.tareas.length === 1 ? 'Tarea' : 'Tareas'}</dt></div><div><dd>${esc(datos.jugadores + (datos.porteros ? ' + ' + datos.porteros : ''))}</dd><dt>${datos.porteros ? 'Jugadores + porteros' : 'Jugadores'}</dt></div><div><dd>${n1(+F.rpe || ses.rpe)}</dd><dt>RPE buscado</dt></div></dl>
      <div class="g"><div><div class="eis-l">${ses.tareas.map(q => { const h = `<button type="button" class="eis-t">${K.svg(q.tarea)}<span>${chapa(q, ini)}<b>${esc(q.tarea.titulo)}</b><small>${esc(q.tarea.resumen)}</small><small>${esc(quienes(q))}</small><small>${n1(K.espacio(q.tarea)[1])} x ${n1(K.espacio(q.tarea)[0])} m · ${esc(K.tiempo(q.tarea))}</small>${aviso(q) ? `<small style="color:#fde68a">${esc(aviso(q))}</small>` : ''}${NUEVO ? '<em class="eis-m">Verla, cambiarla o pedir 3 opciones</em>' : ''}</span></button>`; ini += dura(q) + PAUSA; return h; }).join('')}</div>
        <div class="c" style="margin-top:14px"><h3>Si faltan jugadores</h3><p>${esc(ses.si_faltan)}</p><h3>Para el entrenador</h3><ul>${ses.notas.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></div>
      <div class="c">${av(error)}${Math.abs(tot - datos.minutos) > 5 ? `<div class="av">Pediste ${datos.minutos} minutos y salen ${tot}. Puedes ajustar series y minutos en la ficha.</div>` : ''}<label for="eis-nom">Nombre de la sesión</label><input id="eis-nom" maxlength="90" value="${esc(ses.nombre)}" style="margin:4px 0 12px"><label for="eis-obj">Objetivo</label><textarea id="eis-obj" rows="3" maxlength="500">${esc(ses.objetivo)}</textarea><label for="eis-mat">Material</label><textarea id="eis-mat" rows="3">${esc(ses.material.join(', '))}</textarea>
      ${hay && !op ? `<label class="eis-chk"><input type="checkbox" id="eis-q"${quitar ? ' checked' : ''}><span>Quitar ${hay === 1 ? 'la tarea que ya hay' : `las ${hay} tareas que ya hay`} en la ficha. Si no lo marcas, estas se añaden detrás.</span></label>` : ''}${op ? '<button type="button" class="ok" data-x="usar">Volver a la semana</button><p class="t" style="margin:8px 0 0">Los cambios se quedan guardados. Toca una tarea para verla entera y cambiarla.</p>' : '<button type="button" class="ok" data-x="usar">Pasar a mi ficha</button><p class="t" style="margin:8px 0 0">No gasta créditos. Toca una tarea para verla entera y cambiarla antes. Las tareas también quedan en Mis ejercicios.</p><hr><button type="button" class="dos" data-x="otra">Preparar otra sesión</button>'}</div></div>`;
    C.querySelectorAll('.eis-t').forEach((b, i) => b.onclick = () => { cambio = ''; ver(ses.tareas[i]); }); if (!op) $('[data-x=otra]').onclick = () => pedir();
    $('#eis-nom').oninput = e => { ses.nombre = e.target.value; guarda(); }; $('#eis-obj').oninput = e => { ses.objetivo = e.target.value; guarda(); }; $('#eis-mat').oninput = e => { ses.material = [e.target.value]; guarda(); };
    const q = $('#eis-q'); if (q) q.onchange = () => quitar = q.checked; $('[data-x=usar]').onclick = e => op ? (v.cerrar(), op.volver()) : usar(e.currentTarget); v.el.scrollTop = 0; $('[data-x=usar]').focus({ preventScroll: true });
  }

  function ver(q, error) {
    v.alVolver = () => ver(q); const t = q.tarea, [a, l] = K.espacio(t), c = K.saldo().costes.ajustar, li = x => x.map(y => `<li>${esc(y)}</li>`).join(''), ant = atras.get(q) || [];
    C.innerHTML = `<div class="g"><div><div class="esc">${K.svg(t)}</div><dl class="dat"><div><dt>Parte</dt><dd>${PARTES[q.parte][0]}</dd></div><div><dt>Jugadores</dt><dd>${esc(quienes(q))}</dd></div><div><dt>Espacio</dt><dd>${n1(l)} x ${n1(a)} m</dd></div><div><dt>Tiempo</dt><dd>${esc(K.tiempo(t))}</dd></div><div><dt>Total</dt><dd>${dura(q)} min</dd></div></dl>
      <div class="fi"><div><h3>Objetivo</h3><p>${esc(t.objetivo)}</p><h3>Cómo se juega</h3><ol>${li(t.reglas)}</ol></div><div>${t.claves.length ? `<h3>En qué fijarse</h3><ul>${li(t.claves)}</ul>` : ''}${t.variantes.length ? `<h3>Variantes</h3><ul>${li(t.variantes)}</ul>` : ''}</div></div>${op && op.equipos ? '<div id="eis-eq"></div>' : ''}</div>
      <div class="c">${av(error)}${aviso(q) ? `<div class="av">${esc(aviso(q))}</div>` : ''}<label for="eis-tn">Nombre de la tarea</label><input id="eis-tn" maxlength="90" value="${esc(t.titulo)}" style="margin:4px 0 12px"><button type="button" class="pri" data-x="lista">Volver a la sesión</button><hr><label for="eis-c">Pedir un cambio</label><textarea id="eis-c" rows="3" maxlength="600" placeholder="Por ejemplo: que dure 15 minutos y con dos porterías">${esc(cambio)}</textarea>${K.falta(c) ? `<p>Cada cambio gasta ${K.cred(c)} y tienes ${K.cred(K.saldo().saldo)}.</p>${A.htmlComprar(K.saldo())}` : `<button type="button" style="width:100%" data-x="cambia">Cambiar la tarea (${K.cred(c)})</button>`}${!NUEVO || K.falta(K.saldo().costes.crear) ? '' : `<hr><h3>¿No te convence?</h3><p>El planificador te da tres tareas de otro tipo para esta parte y eliges.</p><button type="button" style="width:100%" data-x="ops">Ver 3 opciones distintas (${K.cred(K.saldo().costes.crear)})</button>`}${q.ops ? '<button type="button" class="dos" data-x="vops">Volver a las 3 opciones que ya tienes</button>' : ''}${ant.length ? '<button type="button" class="dos" data-x="des">Volver a la versión anterior</button>' : ''}${ses.tareas.length > 1 ? '<button type="button" class="dos" data-x="fuera">Quitar esta tarea de la sesión</button>' : ''}</div></div>`;
    if (op && op.equipos) op.equipos(q, $('#eis-eq')); $('#eis-tn').oninput = e => { t.titulo = e.target.value; delete q.id; guarda(); }; $('#eis-c').oninput = e => cambio = e.target.value; $('[data-x=lista]').onclick = () => resumen();
    const d = $('[data-x=des]'); if (d) d.onclick = () => { q.tarea = ant.pop(); delete q.id; guarda(); ver(q); }; const x = $('[data-x=fuera]'); if (x) x.onclick = () => { ses.tareas.splice(ses.tareas.indexOf(q), 1); guarda(); resumen(); };
    const k = $('[data-x=cambia]'); if (k) k.onclick = () => { if (!cambio.trim()) { $('#eis-c').focus(); return A.avisa('Escribe qué quieres cambiar.', 'warning'); }
      K.trabajar(v, { accion: 'ajustar', pedido: ctx + (q.grupos > 1 ? ` El dibujo es un grupo y se monta ${q.grupos} veces a la vez.` : ''), tarea: t, cambio }, 'Cambiando la tarea', r => { atras.set(q, ant.concat(t)); q.tarea = r.tareas[0]; delete q.id; cambio = ''; guarda(); ver(q); }, e => ver(q, e)); };
    const tres = $('[data-x=ops]'); if (tres) tres.onclick = () => {
      const e = K.cuenta(t), u = usados(), k = q.parte === 'principal' ? (ses.tareas.filter(x => x.parte === 'principal').pop() === q ? 'juego' : 'trabajo') : q.parte, tipos = sortea(k, u).concat(sortea(k, u));
      const p = `${ctx} Esta tarea es de la parte: ${PARTES[q.parte][0].toLowerCase()}. En el dibujo: ${e.txt}.${q.grupos > 1 ? ` Es un grupo y se monta ${q.grupos} veces a la vez.` : ''} Dura ${dura(q)} minutos en total, con descansos. Las tres son de tipos distintos entre sí, por ejemplo: ${[...new Set(tipos)].join('; ')}. No repitas estas tareas ni su mecánica: ${ses.tareas.map(x => x.tarea.titulo).join('; ')}.`;
      K.trabajar(v, { accion: 'crear', pedido: p.slice(0, 1500) }, 'Buscando tres opciones distintas', r => { try { localStorage.setItem(LT(), JSON.stringify(u)); } catch (x) { /* sin almacenamiento */ } q.ops = r.tareas; guarda(); opciones(q); }, x => ver(q, x)); };
    const vo = $('[data-x=vops]'); if (vo) vo.onclick = () => opciones(q);
    v.el.scrollTop = 0; $('[data-x=lista]').focus({ preventScroll: true });
  }

  // Tres tareas para el mismo hueco. La que había se guarda y se puede recuperar
  function opciones(q) {
    v.alVolver = () => opciones(q);
    C.innerHTML = `<h3>${PARTES[q.parte][0]}: elige una</h3><p>Ahora tienes «${esc(q.tarea.titulo)}». Si la cambias, podrás volver a ella.</p><div class="eis-l tres">${q.ops.map(t => `<button type="button" class="eis-t">${K.svg(t)}<span><b>${esc(t.titulo)}</b><small>${esc(t.resumen)}</small><small>${esc(K.cuenta(t).txt)}</small><small>${n1(K.espacio(t)[1])} x ${n1(K.espacio(t)[0])} m · ${esc(K.tiempo(t))}</small></span></button>`).join('')}</div><button type="button" class="dos" data-x="deja" style="margin-top:14px">Dejar la que tengo</button>`;
    C.querySelectorAll('.eis-t').forEach((b, i) => b.onclick = () => { atras.set(q, (atras.get(q) || []).concat(q.tarea)); q.tarea = q.ops[i]; q.ops = null; delete q.id; guarda(); ver(q); });
    $('[data-x=deja]').onclick = () => ver(q); v.el.scrollTop = 0; $('.eis-t').focus({ preventScroll: true });
  }

  async function usar(b) {
    if (!ses.nombre.trim()) { $('#eis-nom').focus(); return A.avisa('Ponle un nombre a la sesión.', 'warning'); }
    if (ses.tareas.some(q => !q.tarea.titulo.trim())) return A.avisa('Hay una tarea sin nombre. Tócala y ponle uno.', 'warning');
    b.disabled = true; b.textContent = 'Pasando a tu ficha…';
    try {
      const nuevas = await aBloques(ses, guarda);
      if (quitar) Object.values(PARTES).forEach(p => sesion[p[1]] = []); nuevas.forEach(([s, e]) => (sesion[s] = sesion[s] || []).push(e));
      const pon = (id, x) => { const e = document.getElementById(id); if (e && x !== '' && x != null) e.value = x; };
      pon('sesion-nombre', ses.nombre.trim()); pon('sesion-fecha', F.fecha); pon('sesion-hora', F.hora); pon('sesion-md', F.md); pon('sesion-microciclo', F.micro); pon('sesion-categoria', F.cat); pon('sesion-rpe', F.rpe || ses.rpe); pon('sesion-objetivo', ses.objetivo.trim()); pon('sesion-material', ses.material.join(', '));
      const notas = ses.notas.concat(ses.si_faltan ? 'Si faltan jugadores: ' + ses.si_faltan : []).join('\n'), ya = de('sesion-notas'); if (!ya.includes(notas)) pon('sesion-notas', (ya ? ya + '\n\n' : '') + notas);
      if (todos.length) { jugadoresSeleccionados = elegidos().map(s => s.id); renderizarJugadoresSesion(); } else pon('sesion-jugadores', datos.jugadores + datos.porteros);
      renderizarSesion(); v.cerrar(); const z = document.getElementById('sesion-nombre'); if (z) z.scrollIntoView({ block: 'center' });
      A.avisa('Ficha rellena. Revísala y pulsa «Guardar Sesión».', 'success');
    } catch (e) { if (v.vivo) resumen('No se ha podido pasar a la ficha: ' + esc(e && e.message || e)); }
  }
  if (op) { ({ ses, datos, ctx } = op); Object.assign(F, op.F); return resumen(); }
  pedir(); if (NUEVO) mirar();
}

function poner() {
  if (document.getElementById('eis-entrada')) return; const c = document.querySelector('#planificador-crear > .card'); if (!c) return;
  estilos(); const d = document.createElement('div'); d.id = 'eis-entrada'; d.innerHTML = '<p><b>¿Sin tiempo para montarla?</b> Di qué quieres trabajar y quién entrena, y el planificador te prepara la sesión entera para revisarla.</p><button type="button">Preparar sesión completa</button>'; d.querySelector('button').onclick = () => abrir(); c.before(d);
}
window.ejSesionIA = { abrir, conVariedad, aBloques, hechasAntes, plantilla, lesionado, estilos, PARTES, PAUSA };
const init = () => { if (A.activo()) poner(); };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
