// ========== CM-PF-HOY.JS (v1.1) - Portada "Hoy" del preparador fisico ==========
// Primera pantalla de Preparacion Fisica: la sesion del dia paso a paso, lo que hay pendiente
// y las ultimas sesiones con lo que le falta a cada una. Solo lee datos, no guarda nada.
// Necesita cm-prepfisica.js (vista "hoy" y contenedor #cmpf-hoy-contenido).

var cmPfPort = { datos: null, cargando: false, error: '', turno: 0, ultimo: 0 };
var CMPFHOY_DIAS = 30;   // dias hacia atras que se revisan

function cmPfPortEsc(t) { return String(t === null || t === undefined ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function cmPfPortIso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function cmPfPortDia(iso, largo) {
    var d = new Date(iso + 'T12:00:00');
    var n = largo ? ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'] : ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    var mes = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    return n[d.getDay()] + ' ' + d.getDate() + (largo ? ' de ' + mes[d.getMonth()] : '');
}
function cmPfPortFechaCorta(iso) { var p = String(iso || '').split('-'); return p.length === 3 ? parseInt(p[2], 10) + '/' + parseInt(p[1], 10) : ''; }

// Supabase devuelve como mucho 1000 filas por consulta: se pide por paginas
async function cmPfPortTodo(construir) {
    var todo = [], desde = 0, paso = 1000;
    while (true) {
        var r = await construir().range(desde, desde + paso - 1);
        if (r.error) throw r.error;
        var filas = r.data || [];
        todo = todo.concat(filas);
        if (filas.length < paso) break;
        desde += paso;
    }
    return todo;
}

// ---------- Datos ----------
async function cmPfPortLeer() {
    var hoy = cmPfPortIso(new Date());
    var lim = new Date(); lim.setDate(lim.getDate() - CMPFHOY_DIAS);
    var desde = cmPfPortIso(lim);

    var ts = await cmPfPortTodo(function () { return supabaseClient.from('training_sessions').select('id,name,session_date,match_day').eq('club_id', clubId).gte('session_date', desde).lte('session_date', hoy).order('session_date', { ascending: false }); });
    var gs = await cmPfPortTodo(function () { return supabaseClient.from('cm_pf_gps_sessions').select('id,session_date,session_type,title,opponent').eq('club_id', clubId).eq('archived', false).gte('session_date', desde).lte('session_date', hoy).order('session_date', { ascending: false }); });
    var gsIds = gs.map(function (s) { return s.id; });
    var pd = gsIds.length ? await cmPfPortTodo(function () { return supabaseClient.from('cm_pf_gps_player_data').select('session_id,player_id,segment_name,activity_ref').in('session_id', gsIds).eq('archived', false).order('session_id').order('segment_name').order('player_id'); }) : [];
    var tsIds = ts.map(function (s) { return s.id; });
    var asis = tsIds.length ? await cmPfPortTodo(function () { return supabaseClient.from('asistencia_sesiones').select('sesion_id,jugador_id,asistio,rpe').in('sesion_id', tsIds).order('sesion_id').order('jugador_id'); }) : [];

    // Tareas medidas sin vincular, de cualquier fecha
    var sueltas = await cmPfPortTodo(function () { return supabaseClient.from('cm_pf_gps_player_data').select('session_id,segment_name').eq('club_id', clubId).eq('archived', false).neq('segment_name', 'TOTAL').is('activity_ref', null).order('session_id').order('segment_name'); });
    var sueltasIds = [];
    sueltas.forEach(function (x) { if (sueltasIds.indexOf(x.session_id) === -1) sueltasIds.push(x.session_id); });
    var sesSueltas = {};
    gs.forEach(function (s) { sesSueltas[s.id] = s; });
    var faltan = sueltasIds.filter(function (id) { return !sesSueltas[id]; });
    if (faltan.length) {
        var r = await supabaseClient.from('cm_pf_gps_sessions').select('id,session_date,session_type,title,opponent,archived').in('id', faltan);
        (r.data || []).forEach(function (s) { if (!s.archived) sesSueltas[s.id] = s; });
    }

    // Plantilla: jugadores de Club Mode, su ficha del HUB (estado) y gemelos
    var cp = (await supabaseClient.from('club_players').select('id,name,legacy_player_id').eq('club_id', clubId).eq('active', true).order('name')).data || [];
    var hubIds = cp.map(function (p) { return p.legacy_player_id; }).filter(function (x) { return x; });
    var estado = {};
    if (hubIds.length) ((await supabaseClient.from('players').select('id,status').in('id', hubIds)).data || []).forEach(function (p) { estado[p.id] = p.status; });
    var gemelos = {};
    try { ((await supabaseClient.from('pdz_gemelos').select('player_id').eq('club_id', clubId)).data || []).forEach(function (g) { gemelos[g.player_id] = true; }); } catch (e) { }

    return cmPfPortCalcular({ hoy: hoy, ts: ts, gs: gs, pd: pd, asis: asis, sueltas: sueltas, sesSueltas: sesSueltas, cp: cp, estado: estado, gemelos: gemelos });
}

function cmPfPortCalcular(B) {
    var hoy = B.hoy;
    var nombre = {}, nombreHub = {};
    B.cp.forEach(function (p) { nombre[p.id] = p.name; if (p.legacy_player_id) nombreHub[p.legacy_player_id] = p.name; });

    // GPS por sesion GPS: jugadores con TOTAL y tareas (segmentos) con o sin ejercicio vinculado
    var gps = {};
    B.gs.forEach(function (s) { gps[s.id] = { ses: s, jug: {}, tareas: {} }; });
    B.pd.forEach(function (d) {
        var g = gps[d.session_id]; if (!g) return;
        if (d.segment_name === 'TOTAL') g.jug[d.player_id] = true;
        else { if (!g.tareas[d.segment_name]) g.tareas[d.segment_name] = false; if (d.activity_ref) g.tareas[d.segment_name] = true; }
    });
    // GPS de entrenamiento agrupado por fecha (una fecha puede tener mas de un archivo)
    var gpsDia = {}, conGpsEntreno = {};
    B.gs.forEach(function (s) {
        if (s.session_type === 'match') return;
        var g = gps[s.id];
        var d = gpsDia[s.session_date] || (gpsDia[s.session_date] = { jug: {}, tareas: 0, vinc: 0, sinVinc: [] });
        Object.keys(g.jug).forEach(function (j) { d.jug[j] = true; conGpsEntreno[j] = true; });
        Object.keys(g.tareas).forEach(function (t) { d.tareas++; if (g.tareas[t]) d.vinc++; else d.sinVinc.push(t); });
    });

    // Esfuerzo (RPE) por sesion del planificador
    var rpe = {};
    B.asis.forEach(function (a) {
        if (a.asistio === false) return;
        var r = rpe[a.sesion_id] || (rpe[a.sesion_id] = { n: 0, con: 0, sin: [] });
        r.n++;
        if (a.rpe !== null && a.rpe !== undefined) r.con++; else r.sin.push(nombreHub[a.jugador_id] || 'Jugador');
    });

    // Filas: sesiones del planificador + partidos con GPS
    var filas = B.ts.map(function (s) {
        var d = gpsDia[s.session_date] || null, r = rpe[s.id] || null;
        return { tipo: 'entreno', id: s.id, fecha: s.session_date, nombre: s.name || 'Sesión', md: s.match_day || '',
            nJug: d ? Object.keys(d.jug).length : 0, tareas: d ? d.tareas : 0, vinc: d ? d.vinc : 0, sinVinc: d ? d.sinVinc : [],
            rpeN: r ? r.n : 0, rpeCon: r ? r.con : 0, rpeSin: r ? r.sin : [] };
    });
    B.gs.forEach(function (s) {
        if (s.session_type !== 'match') return;
        filas.push({ tipo: 'partido', id: s.id, fecha: s.session_date, nombre: 'Partido' + (s.opponent ? ' · ' + s.opponent : ''), md: 'Partido', nJug: Object.keys(gps[s.id].jug).length, tareas: 0, vinc: 0, sinVinc: [], rpeN: 0, rpeCon: 0, rpeSin: [] });
    });
    filas.sort(function (a, b) { return a.fecha < b.fecha ? 1 : (a.fecha > b.fecha ? -1 : 0); });

    // Sesion de referencia: la de hoy o, si hoy no hay, la ultima
    var entrenos = filas.filter(function (f) { return f.tipo === 'entreno'; });
    var ref = entrenos.filter(function (f) { return f.fecha === hoy; })[0] || entrenos[0] || null;

    // Pendientes
    var sinGps = entrenos.filter(function (f) { return f.fecha < hoy && !f.nJug; });
    var tareasSueltas = [], visto = {};
    B.sueltas.forEach(function (x) {
        var s = B.sesSueltas[x.session_id]; if (!s) return;
        var k = x.session_id + '|' + x.segment_name; if (visto[k]) return; visto[k] = true;
        tareasSueltas.push({ fecha: s.session_date, tarea: x.segment_name });
    });
    tareasSueltas.sort(function (a, b) { return a.fecha < b.fecha ? 1 : (a.fecha > b.fecha ? -1 : a.tarea.localeCompare(b.tarea, 'es')); });
    var sinGemelo = [];
    B.cp.forEach(function (p) {
        if (!p.legacy_player_id) return;
        var st = B.estado[p.legacy_player_id];
        if (st === 'baja') return;
        if (conGpsEntreno[p.id] || B.gemelos[p.legacy_player_id]) return;
        sinGemelo.push(p.name + (st === 'injured' ? ' (lesionado)' : ''));
    });
    var ultRpe = entrenos.filter(function (f) { return f.fecha < hoy && f.rpeN > 0; })[0] || null;

    return { hoy: hoy, ref: ref, filas: filas, sinGps: sinGps, tareasSueltas: tareasSueltas, sinGemelo: sinGemelo, ultRpe: ultRpe };
}

// ---------- Pintar ----------
function cmPfPortInit() { cmPfPortSync(); }

// Muestra u oculta la portada segun la pestaña marcada. No depende de cmPfCambiarVista, porque otros
// archivos de Preparacion Fisica la redefinen y no conocen la vista "hoy".
function cmPfPortSync() {
    var vh = document.getElementById('cmpf-vista-hoy');
    if (!vh) return;
    var b = document.querySelector('.cmpf-vista-btn.active');
    var esHoy = !!b && b.getAttribute('data-vista') === 'hoy';
    var visible = vh.style.display !== 'none';
    if (esHoy && !visible) vh.style.display = 'block';
    if (!esHoy && visible) vh.style.display = 'none';
    var c = document.getElementById('cmpf-hoy-contenido');
    if (esHoy && c && (!c.innerHTML || Date.now() - cmPfPort.ultimo > 120000) && !cmPfPort.cargando) cmPfPortCargar();
}
document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('.cmpf-vista-btn') : null;
    if (t) setTimeout(cmPfPortSync, 0);
}, true);
setInterval(cmPfPortSync, 500);

async function cmPfPortCargar() {
    if (typeof clubId === 'undefined' || !clubId || typeof supabaseClient === 'undefined') return;
    var turno = ++cmPfPort.turno;
    cmPfPort.cargando = true; cmPfPort.error = ''; cmPfPort.ultimo = Date.now();
    cmPfPortRender();
    try {
        var d = await cmPfPortLeer();
        if (turno !== cmPfPort.turno) return;
        cmPfPort.datos = d;
    } catch (e) {
        if (turno !== cmPfPort.turno) return;
        console.error('[PF Hoy]', e);
        cmPfPort.error = 'No se pudo cargar la portada: ' + (e.message || e);
    }
    cmPfPort.cargando = false;
    cmPfPortRender();
}

function cmPfPortPasos(ref, hoy) {
    var p = [];
    var gpsOk = ref.nJug > 0;
    p.push({ titulo: 'Importar el GPS', texto: 'Sube el archivo del dispositivo en «Sesiones GPS».', hecho: gpsOk,
        estado: gpsOk ? 'Hecho · ' + ref.nJug + ' jugadores' : 'Pendiente', boton: gpsOk ? '' : 'sesiones' });
    var tOk = gpsOk && ref.tareas > 0 && ref.vinc === ref.tareas;
    p.push({ titulo: 'Cortar y vincular tareas', texto: 'Cada tarea se enlaza con su ejercicio del banco para que quede medido y sirva para planificar.', hecho: tOk,
        estado: !gpsOk ? 'Después de importar' : (ref.tareas === 0 ? 'Sin tareas cortadas' : (tOk ? 'Hecho · ' + ref.vinc + ' de ' + ref.tareas + ' vinculadas' : 'En curso · ' + ref.vinc + ' de ' + ref.tareas + ' vinculadas')),
        detalle: (gpsOk && ref.sinVinc.length) ? 'Sin vincular: ' + ref.sinVinc.join(', ') : '', boton: (gpsOk && !tOk) ? 'sesiones' : '' });
    var rOk = ref.rpeN > 0 && ref.rpeCon === ref.rpeN;
    p.push({ titulo: 'Revisar el esfuerzo (RPE)', texto: 'Sin el esfuerzo de cada jugador no hay aviso de fatiga para el entrenador.', hecho: rOk,
        estado: ref.rpeN === 0 ? 'Sin asistencia registrada todavía' : (rOk ? 'Hecho · ' + ref.rpeCon + ' de ' + ref.rpeN : ref.rpeCon + ' de ' + ref.rpeN + ' lo han rellenado'),
        detalle: ref.rpeSin.length ? 'Faltan: ' + ref.rpeSin.join(', ') : '', boton: 'cargas' });
    var actual = -1;
    p.forEach(function (x, i) { if (actual === -1 && !x.hecho) actual = i; });
    p.forEach(function (x, i) { x.n = i + 1; x.actual = i === actual; });
    return p;
}

function cmPfPortRender() {
    var c = document.getElementById('cmpf-hoy-contenido');
    if (!c) return;
    var css = '<style>' +
        '.cmpfh{color:#e2e8f0}.cmpfh *{box-sizing:border-box}' +
        '.cmpfh-caja{background:#1e293b;border:1px solid #334155;border-radius:12px;padding:16px 18px;margin-bottom:16px}' +
        '.cmpfh-h{font-size:15px;font-weight:700;color:#e2e8f0;margin:0 0 12px 0}' +
        '.cmpfh-pasos{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px}' +
        '.cmpfh-paso{background:#0f172a;border:1px solid #334155;border-radius:10px;padding:14px;display:flex;flex-direction:column;gap:6px}' +
        '.cmpfh-paso.hecho{border-color:#166534}.cmpfh-paso.actual{border:2px solid #14b8a6}' +
        '.cmpfh-num{width:26px;height:26px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;background:#334155;color:#e2e8f0;flex-shrink:0}' +
        '.cmpfh-paso.hecho .cmpfh-num{background:#16a34a;color:#fff}.cmpfh-paso.actual .cmpfh-num{background:#14b8a6;color:#0f172a}' +
        '.cmpfh-pend{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px}' +
        '.cmpfh-pend details{background:#0f172a;border:1px solid #334155;border-radius:10px;padding:14px}' +
        '.cmpfh-pend summary{cursor:pointer;list-style:none}.cmpfh-pend summary::-webkit-details-marker{display:none}' +
        '.cmpfh-lista{margin:10px 0 0 0;padding:10px 0 0 16px;border-top:1px solid #334155;font-size:12px;color:#cbd5e1;line-height:1.7;max-height:220px;overflow-y:auto}' +
        '.cmpfh-btn{border:1px solid #475569;background:#1e293b;color:#e2e8f0;font-size:12px;font-weight:600;padding:7px 12px;border-radius:7px;cursor:pointer;font-family:inherit;align-self:flex-start}' +
        '.cmpfh-btn:hover{border-color:#14b8a6}' +
        '.cmpfh-t{width:100%;border-collapse:collapse;font-size:13px}.cmpfh-t th{text-align:left;padding:8px 10px;color:#94a3b8;font-size:11px;font-weight:600;text-transform:uppercase;border-bottom:1px solid #334155;white-space:nowrap}' +
        '.cmpfh-t td{color:#e2e8f0;padding:8px 10px;border-bottom:1px solid #334155;white-space:nowrap}' +
        '</style>';
    var D = cmPfPort.datos;
    if (cmPfPort.error) { c.innerHTML = css + '<div class="cmpfh"><div class="cmpfh-caja" style="color:#fca5a5;font-size:13px">' + cmPfPortEsc(cmPfPort.error) + '</div></div>'; return; }
    if (!D) { c.innerHTML = css + '<div class="cmpfh"><div class="cmpfh-caja" style="color:#94a3b8;font-size:13px">Cargando la portada…</div></div>'; return; }

    var OK = '#4ade80', MAL = '#fbbf24', GRIS = '#94a3b8';
    var h = '<div class="cmpfh"' + (cmPfPort.cargando ? ' style="opacity:.55"' : '') + '>';
    h += '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px"><div style="flex:1;min-width:220px"><div style="font-size:18px;font-weight:700">Hoy, ' + cmPfPortDia(D.hoy, true) + '</div>' +
        '<div style="font-size:12px;color:#94a3b8;margin-top:2px">Lo que queda por hacer para que el entrenador tenga sus datos. Se revisan los últimos ' + CMPFHOY_DIAS + ' días.</div></div>' +
        '<button class="cmpfh-btn" onclick="cmPfPortCargar()">Actualizar</button></div>';

    // --- La sesion, paso a paso ---
    var ref = D.ref;
    if (!ref) h += '<div class="cmpfh-caja" style="color:#94a3b8;font-size:13px">No hay sesiones de entrenamiento en los últimos ' + CMPFHOY_DIAS + ' días.</div>';
    else {
        var esHoy = ref.fecha === D.hoy;
        h += '<div class="cmpfh-caja"><div class="cmpfh-h">' + (esHoy ? 'La sesión de hoy, paso a paso' : 'Hoy no hay sesión. La última, paso a paso') +
            '<span style="font-weight:400;color:#94a3b8;font-size:12px"> · ' + cmPfPortEsc(ref.nombre) + ' · ' + cmPfPortDia(ref.fecha) + (ref.md ? ' · ' + cmPfPortEsc(ref.md) : '') + '</span></div><div class="cmpfh-pasos">';
        cmPfPortPasos(ref, D.hoy).forEach(function (p) {
            h += '<div class="cmpfh-paso' + (p.hecho ? ' hecho' : '') + (p.actual ? ' actual' : '') + '">' +
                '<div style="display:flex;align-items:center;gap:8px"><span class="cmpfh-num">' + (p.hecho ? '✓' : p.n) + '</span><span style="font-size:14px;font-weight:700">' + p.titulo + '</span></div>' +
                '<div style="font-size:12px;color:#94a3b8;line-height:1.5">' + p.texto + '</div>' +
                '<div style="font-size:13px;font-weight:700;color:' + (p.hecho ? OK : (p.actual ? '#2dd4bf' : GRIS)) + '">' + cmPfPortEsc(p.estado) + '</div>' +
                (p.detalle ? '<div style="font-size:12px;color:#fbbf24;line-height:1.5;white-space:normal">' + cmPfPortEsc(p.detalle) + '</div>' : '') +
                (p.boton ? '<button class="cmpfh-btn" style="margin-top:auto" onclick="cmPfCambiarVista(\'' + p.boton + '\')">' + (p.boton === 'cargas' ? 'Abrir Cargas RPE' : 'Abrir Sesiones GPS') + '</button>' : '') + '</div>';
        });
        h += '</div></div>';
    }

    // --- Pendientes ---
    var pend = function (n, titulo, texto, lineas, boton) {
        var col = n > 0 ? MAL : OK;
        var s = '<details' + '><summary><div style="display:flex;align-items:baseline;gap:10px"><span style="font-size:28px;font-weight:700;color:' + col + '">' + n + '</span><span style="font-size:14px;font-weight:700">' + titulo + '</span></div>' +
            '<div style="font-size:12px;color:#94a3b8;line-height:1.5;margin-top:4px">' + texto + '</div>' +
            (n > 0 ? '<div style="font-size:12px;color:#2dd4bf;font-weight:600;margin-top:8px">Ver cuáles ▾</div>' : '<div style="font-size:12px;color:' + OK + ';font-weight:600;margin-top:8px">Al día</div>') + '</summary>';
        if (n > 0) s += '<ul class="cmpfh-lista">' + lineas.map(function (l) { return '<li>' + cmPfPortEsc(l) + '</li>'; }).join('') + '</ul>' +
            (boton ? '<button class="cmpfh-btn" style="margin-top:10px" onclick="cmPfCambiarVista(\'' + boton + '\')">' + (boton === 'cargas' ? 'Abrir Cargas RPE' : 'Abrir Sesiones GPS') + '</button>' : '');
        return s + '</details>';
    };
    h += '<div class="cmpfh-caja"><div class="cmpfh-h">Pendientes</div><div class="cmpfh-pend">';
    h += pend(D.sinGps.length, 'Sesiones sin GPS', 'Entrenamientos de los últimos ' + CMPFHOY_DIAS + ' días sin archivo importado. Dejan días en blanco en la semana del entrenador.',
        D.sinGps.map(function (f) { return cmPfPortDia(f.fecha, true) + ' · ' + f.nombre + (f.md ? ' · ' + f.md : ''); }), 'sesiones');
    h += pend(D.tareasSueltas.length, 'Tareas sin vincular', 'Medidas con GPS pero sin ejercicio del banco: no sirven para planificar ni salen en el buscador por carga.',
        D.tareasSueltas.map(function (t) { return cmPfPortFechaCorta(t.fecha) + ' · ' + t.tarea; }), 'sesiones');
    h += pend(D.sinGemelo.length, 'Jugadores sin GPS ni gemelo', 'No tienen ningún dato GPS de entrenamiento en ' + CMPFHOY_DIAS + ' días ni un gemelo asignado para estimar su carga. Los gemelos se asignan en Periodización, al abrir un microciclo.',
        D.sinGemelo, '');
    var u = D.ultRpe;
    h += pend(u ? u.rpeSin.length : 0, 'Sin esfuerzo (RPE)' + (u ? ' del ' + cmPfPortDia(u.fecha, true) : ''), 'Jugadores que asistieron a la última sesión y no lo han rellenado.',
        u ? u.rpeSin : [], 'cargas');
    h += '</div></div>';

    // --- Ultimas sesiones ---
    h += '<div class="cmpfh-caja"><div class="cmpfh-h">Últimas sesiones</div><div style="overflow-x:auto"><table class="cmpfh-t"><thead><tr><th>Sesión</th><th>Día</th><th>GPS</th><th>Tareas vinculadas</th><th>Esfuerzo (RPE)</th></tr></thead><tbody>';
    D.filas.slice(0, 10).forEach(function (f) {
        var esHoyF = f.fecha === D.hoy;
        var gpsT = f.nJug ? f.nJug + ' jugadores' : (esHoyF ? 'Pendiente' : 'Sin GPS');
        var tarT, tarC;
        if (f.tipo === 'partido' || !f.nJug) { tarT = '—'; tarC = GRIS; }
        else if (!f.tareas) { tarT = 'Sin cortar'; tarC = MAL; }
        else { tarT = f.vinc + ' de ' + f.tareas; tarC = f.vinc === f.tareas ? OK : MAL; }
        var rpeT, rpeC;
        if (f.tipo === 'partido' || !f.rpeN) { rpeT = '—'; rpeC = GRIS; }
        else { rpeT = f.rpeCon + ' de ' + f.rpeN; rpeC = f.rpeCon === f.rpeN ? OK : MAL; }
        h += '<tr><td style="font-weight:600">' + cmPfPortEsc(f.nombre) + '<span style="color:#94a3b8;font-weight:400"> · ' + cmPfPortDia(f.fecha) + (esHoyF ? ' · hoy' : '') + '</span></td>' +
            '<td style="color:#c4b5fd">' + cmPfPortEsc(f.md) + '</td>' +
            '<td style="font-weight:600;color:' + (f.nJug ? OK : MAL) + '">' + gpsT + '</td>' +
            '<td style="font-weight:600;color:' + tarC + '"' + (f.sinVinc.length ? ' title="Sin vincular: ' + cmPfPortEsc(f.sinVinc.join(', ')) + '"' : '') + '>' + tarT + '</td>' +
            '<td style="font-weight:600;color:' + rpeC + '"' + (f.rpeSin.length ? ' title="Faltan: ' + cmPfPortEsc(f.rpeSin.join(', ')) + '"' : '') + '>' + rpeT + '</td></tr>';
    });
    h += '</tbody></table></div><div style="font-size:11px;color:#94a3b8;margin-top:8px">Pasa el ratón por «Tareas vinculadas» o «Esfuerzo (RPE)» para ver qué falta. El GPS de un entrenamiento se asocia a la sesión por la fecha.</div></div>';

    c.innerHTML = css + h + '</div>';
}

console.log('[PF Hoy] cm-pf-hoy.js v1.1 cargado');
