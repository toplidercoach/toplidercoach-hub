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
const LS = () => 'ej_sesion_ia_' + K.quien();
const leer = () => { try { return JSON.parse(localStorage.getItem(LS()) || 'null'); } catch (e) { return null; } };

const CSS = `#eia .q input{min-width:0;color-scheme:dark}#eia .q label{min-width:0}#eia .eis-j{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 12px}#eia .eis-j button{min-height:38px;padding:6px 11px;font-size:14px;background:#0f172a;color:#a9b6c9}#eia .eis-j button[aria-pressed=true]{background:#5b21b6;border-color:#a78bfa;color:#fff}#eia .eis-j small{opacity:.8;margin-left:5px;font-size:12px}
#eia .eis-g{display:flex;align-items:center;gap:10px;margin:0;font-size:13px;font-weight:700;color:#c4b5fd}#eia .eis-g button{min-height:30px;padding:2px 10px;font-size:13px}
#eia .eis-cab{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:0 0 14px;padding:0}#eia .eis-cab div{background:#1b2639;border-radius:10px;padding:12px 14px}#eia .eis-cab dd{margin:0;font-size:24px;font-weight:700;color:#fff;line-height:1.2}#eia .eis-cab dt{font-size:13px;color:#a9b6c9}
#eia .eis-l{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}#eia .eis-t{display:flex;flex-direction:column;text-align:left;padding:0;overflow:hidden;background:#1b2639;border-radius:12px}#eia .eis-t:hover{border-color:#a78bfa;background:#223049}#eia .eis-t svg{display:block;width:100%;height:auto;aspect-ratio:8/5}#eia .eis-t>span{display:grid;gap:6px;padding:12px 14px 14px}#eia .eis-t b{font-size:17px;color:#fff;line-height:1.25}#eia .eis-t small{font-size:14px;color:#a9b6c9}
#eia .eis-p{justify-self:start;font-style:normal;font-size:13px;font-weight:700;color:#fff;border-radius:6px;padding:3px 9px}#eia .eis-chk{display:flex;gap:9px;align-items:flex-start;margin:0 0 12px;font-size:14px;cursor:pointer}#eia .eis-chk input{width:20px;min-height:20px;height:20px;margin:0;flex:none}#eia .c textarea{margin:4px 0 12px}
#eis-entrada{display:flex;align-items:center;gap:14px;flex-wrap:wrap;background:#f5f3ff;border:1px solid #ddd6fe;border-radius:12px;padding:12px 16px;margin:0 0 16px}#eis-entrada p{margin:0;flex:1 1 260px;font:14px/1.4 Inter,system-ui,sans-serif;color:#4c1d95}#eis-entrada button{min-height:44px;border:0;border-radius:9px;background:#7c3aed;color:#fff;font:700 15px Inter,system-ui,sans-serif;padding:0 18px;cursor:pointer}#eis-entrada button:hover{background:#6d28d9}#eis-entrada button:focus-visible{outline:3px solid #c4b5fd;outline-offset:2px}
@media (max-width:900px){#eia .eis-l{grid-template-columns:1fr}}@media (max-width:599px){#eia .eis-cab{grid-template-columns:1fr 1fr}#eis-entrada button{width:100%}}`;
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

async function abrir() {
  estilos(); const v = K.ventana('Preparar sesión completa'); if (!v) return;
  if (!(await K.arrancar(v))) return;
  const C = v.cuerpo, $ = v.$, grupos = plantilla(), todos = grupos.flatMap(g => g.jugadores), previo = leer();
  const enFicha = typeof jugadoresSeleccionados !== 'undefined' ? jugadoresSeleccionados.map(String) : [];
  const van = new Set(enFicha.length ? enFicha : todos.filter(sp => !lesionado(sp)).map(sp => String(sp.id)));
  const F = { objetivo: de('sesion-objetivo'), fecha: de('sesion-fecha'), hora: de('sesion-hora'), md: de('sesion-md'), micro: de('sesion-microciclo'), cat: de('sesion-categoria'), rpe: de('sesion-rpe'), min: '80', medios: '', jug: '', por: '', cal: '1', pri: '2', fin: '1' };
  let ses = null, datos = null, ctx = '', cambio = '', quitar = false; const atras = new Map(); // versiones anteriores de cada tarea
  const guarda = () => { try { localStorage.setItem(LS(), JSON.stringify({ ses, datos, ctx, F })); } catch (e) { /* sin almacenamiento */ } };
  const av = e => (e ? `<div class="av" role="alert">${e}</div>` : '');
  const elegidos = () => todos.filter(sp => van.has(String(sp.id)));
  const reparto = () => { if (!todos.length) return { campo: +F.jug || 0, por: +F.por || 0, puestos: '' }; const e = elegidos(), por = e.filter(s => s._posCode === 'POR').length; return { campo: e.length - por, por, puestos: grupos.map(g => { const n = g.jugadores.filter(s => van.has(String(s.id))).length; return n && g.nombre.toLowerCase() + ' ' + n; }).filter(Boolean).join(', ') }; };
  const dura = q => K.total(q.tarea), suma = () => ses.tareas.reduce((a, q) => a + dura(q), 0), pausas = () => PAUSA * (ses.tareas.length - 1);

  function pedir(error) {
    v.alVolver = () => pedir(); const c = K.saldo().costes.sesion, cab = grupos.map((g, i) => `<p class="eis-g">${esc(g.nombre)} <span data-n="${i}"></span><button type="button" data-g="${i}">Todos</button></p><div class="eis-j">${g.jugadores.map(sp => `<button type="button" data-j="${esc(sp.id)}">${esc(sp.players && sp.players.name || 'Sin nombre')}<small>${esc(sp._posCode || '')}${lesionado(sp) ? ' · lesión' : ''}</small></button>`).join('')}</div>`).join('');
    const campo = (k, t, x) => `<label>${t}<input data-f="${k}" ${x} value="${esc(F[k])}"></label>`, nu = (k, t, a, b) => `<label>${t}<select data-f="${k}">${Array.from({ length: b - a + 1 }, (_, i) => a + i).map(n => `<option${String(n) === F[k] ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`;
    C.innerHTML = `<div class="g"><div class="c"><label for="eis-o">¿Qué quieres trabajar en esta sesión?</label><textarea id="eis-o" rows="3" maxlength="1200" placeholder="El objetivo general, con tus palabras">${esc(F.objetivo)}</textarea><div class="ej">${EJEMPLOS.map(x => `<button type="button">${esc(x)}</button>`).join('')}</div>
      <h3>La sesión</h3><div class="q">${campo('fecha', 'Fecha', 'type="date"')}${campo('hora', 'Hora', 'type="time"')}${campo('md', 'Día (MD)', 'maxlength="8" placeholder="MD-3"')}${campo('min', 'Minutos en total', 'type="number" min="20" max="180"')}${campo('cat', 'Equipo o categoría', 'maxlength="40" placeholder="Juvenil A"')}${campo('rpe', 'RPE buscado', 'type="number" min="1" max="10" step="0.5" placeholder="Lo propone"')}</div>
      <h3 style="margin-top:18px">Las partes</h3><div class="q">${nu('cal', 'Tareas de calentamiento', 1, 2)}${nu('pri', 'Tareas de parte principal', 1, 3)}${nu('fin', 'Tareas de parte final', 0, 1)}</div>
      <label for="eis-m" style="display:block;margin-top:14px">Espacio y material que tienes (si quieres)</label><textarea id="eis-m" rows="2" maxlength="300" placeholder="Por ejemplo: medio campo, 2 porterías grandes y 4 pequeñas">${esc(F.medios)}</textarea>
      <h3>Jugadores que entrenan: <span id="eis-n"></span></h3>${todos.length ? cab : `<div class="q">${campo('jug', 'Jugadores de campo', 'type="number" min="1" max="40"')}${campo('por', 'Porteros', 'type="number" min="0" max="6"')}</div>`}</div>
      <div class="c">${av(error)}<h3>La sesión entera, lista para revisar</h3><p>El planificador encadena las tareas hacia tu objetivo, las dibuja en tu pizarra y rellena la ficha. Tú la revisas, cambias lo que quieras y la guardas.</p>${K.falta(c) ? `<p>Tienes ${K.cred(K.saldo().saldo)} y preparar una sesión gasta ${c}.</p>${A.htmlComprar(K.saldo())}` : `<button type="button" class="pri" data-x="ir">Preparar la sesión (${K.cred(c)})</button><p class="t" style="margin:10px 0 0">Si no sale, los créditos se devuelven.</p>`}${ses || previo && previo.ses ? '<hr><button type="button" class="dos" data-x="prev">Ver mi última sesión preparada</button>' : ''}</div></div>`;
    const o = $('#eis-o'); o.oninput = () => F.objetivo = o.value; $('#eis-m').oninput = e => F.medios = e.target.value;
    C.querySelectorAll('.ej button').forEach((b, i) => b.onclick = () => { o.value = F.objetivo = EJEMPLOS[i]; o.focus(); });
    const pinta = () => { const r = reparto(); $('#eis-n').textContent = `${r.campo}${r.por ? ` + ${K.cuantos(r.por, 'portero', 'porteros')}` : ''}`; C.querySelectorAll('[data-j]').forEach(b => b.setAttribute('aria-pressed', van.has(b.dataset.j))); grupos.forEach((g, i) => { const n = g.jugadores.filter(s => van.has(String(s.id))).length; $(`[data-n="${i}"]`).textContent = `${n} de ${g.jugadores.length}`; $(`[data-g="${i}"]`).textContent = n === g.jugadores.length ? 'Ninguno' : 'Todos'; }); };
    C.querySelectorAll('[data-f]').forEach(i => i.oninput = i.onchange = () => { F[i.dataset.f] = i.value; pinta(); });
    $('[data-f=fecha]').onchange = async e => { const f = F.fecha = e.target.value; if (!f) return; const d = await diaDe(f); if (F.fecha !== f || !v.vivo) return; F.md = d.md; F.micro = d.micro; const m = $('[data-f=md]'); if (m) m.value = F.md; };
    C.querySelectorAll('[data-j]').forEach(b => b.onclick = () => { const id = b.dataset.j; if (!van.delete(id)) van.add(id); pinta(); });
    C.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { const l = grupos[+b.dataset.g].jugadores.map(s => String(s.id)), ya = l.every(i => van.has(i)); l.forEach(i => ya ? van.delete(i) : van.add(i)); pinta(); }); pinta();
    const pr = $('[data-x=prev]'); if (pr) pr.onclick = () => { if (!ses) { ({ ses, datos, ctx } = previo); Object.assign(F, previo.F); } resumen(); };
    const ir = $('[data-x=ir]'); if (ir) ir.onclick = () => {
      if (F.objetivo.trim().length < 8) { o.focus(); return A.avisa('Escribe qué quieres trabajar.', 'warning'); }
      const r = reparto(), min = +F.min; if (r.campo < 1) return A.avisa('Elige a los jugadores que entrenan.', 'warning'); if (!(min >= 20 && min <= 180)) { $('[data-f=min]').focus(); return A.avisa('Pon los minutos, entre 20 y 180.', 'warning'); }
      const d = { jugadores: r.campo, porteros: r.por, puestos: r.puestos, minutos: min, dia: F.md, edad: F.cat, rpe: F.rpe, medios: F.medios, partes: { calentamiento: +F.cal, principal: +F.pri, final: +F.fin } }; // de los jugadores solo salen cantidades, nunca nombres
      K.trabajar(v, { accion: 'sesion', objetivo: F.objetivo.trim(), datos: d }, 'Preparando tu sesión', x => {
        ses = x.sesion; datos = d; atras.clear(); quitar = false; ctx = `Tarea de una sesión con este objetivo: ${F.objetivo.trim()}. Jugadores de campo: ${d.jugadores}. Porteros: ${d.porteros}.${d.dia ? ` Día: ${d.dia}.` : ''}${d.edad ? ` Edad o categoría: ${d.edad}.` : ''}`; guarda(); resumen();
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
      <div class="g"><div><div class="eis-l">${ses.tareas.map(q => { const h = `<button type="button" class="eis-t">${K.svg(q.tarea)}<span>${chapa(q, ini)}<b>${esc(q.tarea.titulo)}</b><small>${esc(q.tarea.resumen)}</small><small>${esc(quienes(q))}</small><small>${n1(K.espacio(q.tarea)[1])} x ${n1(K.espacio(q.tarea)[0])} m · ${esc(K.tiempo(q.tarea))}</small>${aviso(q) ? `<small style="color:#fde68a">${esc(aviso(q))}</small>` : ''}</span></button>`; ini += dura(q) + PAUSA; return h; }).join('')}</div>
        <div class="c" style="margin-top:14px"><h3>Si faltan jugadores</h3><p>${esc(ses.si_faltan)}</p><h3>Para el entrenador</h3><ul>${ses.notas.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></div>
      <div class="c">${av(error)}${Math.abs(tot - datos.minutos) > 5 ? `<div class="av">Pediste ${datos.minutos} minutos y salen ${tot}. Puedes ajustar series y minutos en la ficha.</div>` : ''}<label for="eis-nom">Nombre de la sesión</label><input id="eis-nom" maxlength="90" value="${esc(ses.nombre)}" style="margin:4px 0 12px"><label for="eis-obj">Objetivo</label><textarea id="eis-obj" rows="3" maxlength="500">${esc(ses.objetivo)}</textarea><label for="eis-mat">Material</label><textarea id="eis-mat" rows="3">${esc(ses.material.join(', '))}</textarea>
      ${hay ? `<label class="eis-chk"><input type="checkbox" id="eis-q"${quitar ? ' checked' : ''}><span>Quitar ${hay === 1 ? 'la tarea que ya hay' : `las ${hay} tareas que ya hay`} en la ficha. Si no lo marcas, estas se añaden detrás.</span></label>` : ''}<button type="button" class="ok" data-x="usar">Pasar a mi ficha</button><p class="t" style="margin:8px 0 0">No gasta créditos. Toca una tarea para verla entera y cambiarla antes. Las tareas también quedan en Mis ejercicios.</p><hr><button type="button" class="dos" data-x="otra">Preparar otra sesión</button></div></div>`;
    C.querySelectorAll('.eis-t').forEach((b, i) => b.onclick = () => { cambio = ''; ver(ses.tareas[i]); }); $('[data-x=otra]').onclick = () => pedir();
    $('#eis-nom').oninput = e => { ses.nombre = e.target.value; guarda(); }; $('#eis-obj').oninput = e => { ses.objetivo = e.target.value; guarda(); }; $('#eis-mat').oninput = e => { ses.material = [e.target.value]; guarda(); };
    const q = $('#eis-q'); if (q) q.onchange = () => quitar = q.checked; $('[data-x=usar]').onclick = e => usar(e.currentTarget); v.el.scrollTop = 0; $('[data-x=usar]').focus({ preventScroll: true });
  }

  function ver(q, error) {
    v.alVolver = () => ver(q); const t = q.tarea, [a, l] = K.espacio(t), c = K.saldo().costes.ajustar, li = x => x.map(y => `<li>${esc(y)}</li>`).join(''), ant = atras.get(q) || [];
    C.innerHTML = `<div class="g"><div><div class="esc">${K.svg(t)}</div><dl class="dat"><div><dt>Parte</dt><dd>${PARTES[q.parte][0]}</dd></div><div><dt>Jugadores</dt><dd>${esc(quienes(q))}</dd></div><div><dt>Espacio</dt><dd>${n1(l)} x ${n1(a)} m</dd></div><div><dt>Tiempo</dt><dd>${esc(K.tiempo(t))}</dd></div><div><dt>Total</dt><dd>${dura(q)} min</dd></div></dl>
      <div class="fi"><div><h3>Objetivo</h3><p>${esc(t.objetivo)}</p><h3>Cómo se juega</h3><ol>${li(t.reglas)}</ol></div><div>${t.claves.length ? `<h3>En qué fijarse</h3><ul>${li(t.claves)}</ul>` : ''}${t.variantes.length ? `<h3>Variantes</h3><ul>${li(t.variantes)}</ul>` : ''}</div></div></div>
      <div class="c">${av(error)}${aviso(q) ? `<div class="av">${esc(aviso(q))}</div>` : ''}<label for="eis-tn">Nombre de la tarea</label><input id="eis-tn" maxlength="90" value="${esc(t.titulo)}" style="margin:4px 0 12px"><button type="button" class="pri" data-x="lista">Volver a la sesión</button><hr><label for="eis-c">Pedir un cambio</label><textarea id="eis-c" rows="3" maxlength="600" placeholder="Por ejemplo: que dure 15 minutos y con dos porterías">${esc(cambio)}</textarea>${K.falta(c) ? `<p>Cada cambio gasta ${K.cred(c)} y tienes ${K.cred(K.saldo().saldo)}.</p>${A.htmlComprar(K.saldo())}` : `<button type="button" style="width:100%" data-x="cambia">Cambiar la tarea (${K.cred(c)})</button>`}${ant.length ? '<button type="button" class="dos" data-x="des">Volver a la versión anterior</button>' : ''}${ses.tareas.length > 1 ? '<button type="button" class="dos" data-x="fuera">Quitar esta tarea de la sesión</button>' : ''}</div></div>`;
    $('#eis-tn').oninput = e => { t.titulo = e.target.value; delete q.id; guarda(); }; $('#eis-c').oninput = e => cambio = e.target.value; $('[data-x=lista]').onclick = () => resumen();
    const d = $('[data-x=des]'); if (d) d.onclick = () => { q.tarea = ant.pop(); delete q.id; guarda(); ver(q); }; const x = $('[data-x=fuera]'); if (x) x.onclick = () => { ses.tareas.splice(ses.tareas.indexOf(q), 1); guarda(); resumen(); };
    const k = $('[data-x=cambia]'); if (k) k.onclick = () => { if (!cambio.trim()) { $('#eis-c').focus(); return A.avisa('Escribe qué quieres cambiar.', 'warning'); }
      K.trabajar(v, { accion: 'ajustar', pedido: ctx + (q.grupos > 1 ? ` El dibujo es un grupo y se monta ${q.grupos} veces a la vez.` : ''), tarea: t, cambio }, 'Cambiando la tarea', r => { atras.set(q, ant.concat(t)); q.tarea = r.tareas[0]; delete q.id; cambio = ''; guarda(); ver(q); }, e => ver(q, e)); };
    v.el.scrollTop = 0; $('[data-x=lista]').focus({ preventScroll: true });
  }

  async function usar(b) {
    if (!ses.nombre.trim()) { $('#eis-nom').focus(); return A.avisa('Ponle un nombre a la sesión.', 'warning'); }
    if (ses.tareas.some(q => !q.tarea.titulo.trim())) return A.avisa('Hay una tarea sin nombre. Tócala y ponle uno.', 'warning');
    b.disabled = true; b.textContent = 'Pasando a tu ficha…';
    try {
      const nuevas = [];
      for (const q of ses.tareas) { // primero se guardan todas; si una falla, la ficha no se toca y al repetir no se duplican
        const f = K.aFicha(q.tarea); f.thumbnail_svg = await K.miniatura(f.board_data); if (q.grupos > 1) f.description += `\nSe monta ${q.grupos} veces a la vez.`;
        if (!q.id) { const r = await supabaseClient.from('custom_exercises').insert([f]).select('id'); if (r.error) throw r.error; q.id = r.data[0].id; guarda(); }
        const e = { id: q.id, titulo: f.name, duracion: f.duration_min, imagen: await K.imagen(f.thumbnail_svg), objetivo: f.objectives + '\n\n' + f.description, entrenador: '', equipo: '', jugadores: f.players_count * q.grupos, espacio: f.field_width + 'x' + f.field_length + ' m', tema: f.tema, material: f.materials };
        if (q.tarea.series > 1 && !q.tarea.descanso && q.tarea.series * q.tarea.minutos === f.duration_min) { e.nSeries = q.tarea.series; e.minSerie = q.tarea.minutos; } nuevas.push([PARTES[q.parte][1], e]);
      }
      if (quitar) Object.values(PARTES).forEach(p => sesion[p[1]] = []); nuevas.forEach(([s, e]) => (sesion[s] = sesion[s] || []).push(e));
      const pon = (id, x) => { const e = document.getElementById(id); if (e && x !== '' && x != null) e.value = x; };
      pon('sesion-nombre', ses.nombre.trim()); pon('sesion-fecha', F.fecha); pon('sesion-hora', F.hora); pon('sesion-md', F.md); pon('sesion-microciclo', F.micro); pon('sesion-categoria', F.cat); pon('sesion-rpe', F.rpe || ses.rpe); pon('sesion-objetivo', ses.objetivo.trim()); pon('sesion-material', ses.material.join(', '));
      const notas = ses.notas.concat(ses.si_faltan ? 'Si faltan jugadores: ' + ses.si_faltan : []).join('\n'), ya = de('sesion-notas'); if (!ya.includes(notas)) pon('sesion-notas', (ya ? ya + '\n\n' : '') + notas);
      if (todos.length) { jugadoresSeleccionados = elegidos().map(s => s.id); renderizarJugadoresSesion(); } else pon('sesion-jugadores', datos.jugadores + datos.porteros);
      renderizarSesion(); v.cerrar(); const z = document.getElementById('sesion-nombre'); if (z) z.scrollIntoView({ block: 'center' });
      A.avisa('Ficha rellena. Revísala y pulsa «Guardar Sesión».', 'success');
    } catch (e) { if (v.vivo) resumen('No se ha podido pasar a la ficha: ' + esc(e && e.message || e)); }
  }
  pedir();
}

function poner() {
  if (document.getElementById('eis-entrada')) return; const c = document.querySelector('#planificador-crear > .card'); if (!c) return;
  estilos(); const d = document.createElement('div'); d.id = 'eis-entrada'; d.innerHTML = '<p><b>¿Sin tiempo para montarla?</b> Di qué quieres trabajar y quién entrena, y el planificador te prepara la sesión entera para revisarla.</p><button type="button">Preparar sesión completa</button>'; d.querySelector('button').onclick = abrir; c.before(d);
}
window.ejSesionIA = { abrir };
const init = () => { if (A.activo()) poner(); };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
