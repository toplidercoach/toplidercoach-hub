// ========== CM-PF-MICROCICLO.JS (v3) - Informe de cierre de microciclo GPS en PDF ==========
// Boton "Informe microciclo" de la vista de sesion (cm-prepfisica-sesion.js). Necesita cm-pf-informe.js y cm-prepfisica.js.
// El microciclo va del PARTIDO ANTERIOR a la vispera del partido siguiente (decision del 12 dic 2026):
// el partido ya jugado es el que se recupera o compensa, y el siguiente todavia no tiene datos.
// Hecho: portada, resumen, plan contra real, grupos por minutos jugados, carga interna (sRPE, monotonia, strain),
// comparativa entre microciclos y curva de la temporada.
// Pendiente: ficha por jugador.

// clave, nombre, decimales, unidad, si un 0 cuenta en la media del equipo (igual que el informe diario)
var CMPFMIC_MET = [['td', 'Distancia', 0, ' m', false], ['hsr', '> 19 km/h', 0, ' m', false], ['hsr21', '> 21 km/h', 0, ' m', true], ['sprint', '> 24 km/h', 0, ' m', false],
    ['nspr', 'Nº de sprints', 1, '', true], ['accdec', 'Acel. + fren. > 3', 1, '', false], ['acc4', 'Acel. > 4', 1, '', true], ['dec4', 'Fren. > 4', 1, '', true]];
var CMPFMIC_PARTIDO = [254, 249, 195];

function cmPfMicMas(iso, n) { var d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return cmPfInfIso(d); }
function cmPfMicDia(iso) { var d = new Date(iso + 'T12:00:00'); return ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'][d.getDay()] + ' ' + d.getDate(); }
function cmPfMicMes(iso) { return ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][new Date(iso + 'T12:00:00').getMonth()]; }
function cmPfMicPuesto(p) { var t = Array.isArray(p) ? p[0] : p; if (!t) return ''; t = String(t).replace(/_/g, ' '); return t.charAt(0).toUpperCase() + t.slice(1); }
function cmPfMicSigno(v, dec, u) { return (v > 0 ? '+' : (v < 0 ? '-' : '')) + cmPfInfFmt(Math.abs(v), dec) + u; }

// ---------- Datos del microciclo ----------
async function cmPfMicCargar(ses) {
    var f0 = ses.session_date;
    var mio = function (x) { return !x.team_id || !ses.team_id || x.team_id === ses.team_id; };
    var rm = await supabaseClient.from('matches').select('id, match_date, team_id, opponent').eq('club_id', clubId)
        .gte('match_date', cmPfMicMas(f0, -21)).lte('match_date', cmPfMicMas(f0, 21)).order('match_date');
    var partidos = (rm.data || []).filter(function (m) { return m.match_date && mio(m); }).sort(function (a, b) { return a.match_date < b.match_date ? -1 : 1; });
    var prev = null, next = null;
    partidos.forEach(function (m) { if (m.match_date <= f0) prev = m; });
    if (!prev) return { error: 'No hay un partido anterior a esta sesión en el calendario: el microciclo empieza en el partido anterior.' };
    partidos.forEach(function (m) { if (!next && m.match_date > prev.match_date) next = m; });
    var ini = prev.match_date, fin = next ? cmPfMicMas(next.match_date, -1) : cmPfMicMas(ini, 6);

    var r = await Promise.all([
        supabaseClient.from('cm_pf_gps_sessions').select('id, session_date, session_type, title, team_id, duration_min').eq('club_id', clubId).eq('archived', false).gte('session_date', ini).lte('session_date', fin).order('session_date'),
        cmPfSesCargarObjetivos(ini, fin),
        supabaseClient.from('cm_pf_perfil_partido').select('*').eq('club_id', clubId),
        supabaseClient.from('club_players').select('id, name, positions_main, legacy_player_id').eq('club_id', clubId),
        supabaseClient.from('match_player_stats').select('match_id, player_id, minutes_played').eq('match_id', prev.id)
    ]);
    var O = r[1];
    var sesiones = (r[0].data || []).filter(function (s) { return s.session_date >= ini && s.session_date <= fin && mio(s); });
    var sesPartido = sesiones.filter(function (s) { return s.session_type === 'match' && s.session_date === ini; })[0] || null;
    var entrenos = sesiones.filter(function (s) { return s.session_type !== 'match'; });
    var ids = sesiones.map(function (s) { return s.id; });
    if (!ids.length) return { error: 'El microciclo no tiene sesiones con GPS.' };
    var tot = await cmPfInfTodo(function () {
        return supabaseClient.from('cm_pf_gps_player_data')
            .select('session_id, player_id, duration_min, total_distance_m, hsr_distance_m, sprint_distance_m, sprint_count, accel_count, decel_count, extra_metrics')
            .in('session_id', ids).eq('segment_name', 'TOTAL').eq('archived', false).order('session_id').order('player_id');
    });
    var porSes = {};
    tot.forEach(function (d) { if (ids.indexOf(d.session_id) < 0) return; if (!porSes[d.session_id]) porSes[d.session_id] = []; porSes[d.session_id].push(d); });

    var K = CMPFMIC_MET.map(function (m) { return m[0]; });
    var perfil = {};
    (r[2].data || []).forEach(function (p) {
        perfil[p.player_id] = { td: cmPfInfNum(p.total_distance_90) || 0, hsr: cmPfInfNum(p.hsr_90) || 0, sprint: cmPfInfNum(p.sprint_90) || 0, accdec: (cmPfInfNum(p.accel_90) || 0) + (cmPfInfNum(p.decel_90) || 0),
            hsr21: cmPfInfNum(p.hid21_90) || 0, nspr: cmPfInfNum(p.sprint_count_90) || 0, acc4: cmPfInfNum(p.acc40_90) || 0, dec4: cmPfInfNum(p.dec40_90) || 0 };
    });
    var info = {};
    (r[3].data || []).forEach(function (c) { info[c.id] = c; });
    var minutos = {}, hayMin = false;
    (r[4].data || []).forEach(function (x) { if (x.match_id !== prev.id || x.minutes_played === null || x.minutes_played === undefined) return; minutos[x.player_id] = x.minutes_played; hayMin = true; });

    var media = function (filas, m) { return cmPfInfMedia(filas.map(function (f) { return cmPfInfVal(f, m[0]); }), !m[4]); };
    var fechasPartido = partidos.map(function (m) { return m.match_date; });
    var refEq = (O && O.refDe) ? O.refDe(ini) : {};

    // Dias de entrenamiento con datos
    var dias = [];
    entrenos.forEach(function (s) {
        var filas = porSes[s.id] || [];
        if (!filas.length) return;
        var md = cmPfSesEtiquetaMD(s.session_date, fechasPartido);
        var post = md === 'MD+1' || md === 'MD+2';
        var conPlan = !!(O && O.bandas && md && md !== 'MD' && !post);
        var ref = (O && O.refDe) ? O.refDe(s.session_date) : {};
        var d = { fecha: s.session_date, titulo: s.title || 'Sesión', dur: cmPfInfNum(s.duration_min) || 0, md: md, post: post, conPlan: conPlan, n: filas.length, real: {}, ref: {}, banda: {}, estado: {} };
        CMPFMIC_MET.forEach(function (m) {
            var k = m[0], v = media(filas, m);
            d.real[k] = v; d.ref[k] = ref[k] || 0;
            var b = conPlan ? O.bandaDia(s.session_date, md, k) : null;
            if (b && d.ref[k] > 0 && v !== null) { d.banda[k] = b; d.estado[k] = cmPfInfEstado(v / d.ref[k] * 100, b, O.tol || 10); }
        });
        dias.push(d);
    });

    // Partido: media de los que jugaron (con GPS)
    var filasP = sesPartido ? (porSes[sesPartido.id] || []) : [];
    var partido = { n: filasP.length, real: {} };
    CMPFMIC_MET.forEach(function (m) { partido.real[m[0]] = filasP.length ? cmPfInfMedia(filasP.map(function (f) { return cmPfInfVal(f, m[0]); }), false) : null; });

    // Jugadores: partido, entrenamientos, perfil y minutos
    var jug = {};
    var de = function (pid) {
        if (!jug[pid]) { var c = info[pid] || {}; jug[pid] = { id: pid, nombre: c.name || 'Jugador', puesto: cmPfMicPuesto(c.positions_main), hub: c.legacy_player_id || (O && O.hub ? O.hub[pid] : null) || pid, p: null, e: {}, nEnt: 0, min: null }; K.forEach(function (k) { jug[pid].e[k] = 0; }); }
        return jug[pid];
    };
    entrenos.forEach(function (s) { (porSes[s.id] || []).forEach(function (f) { var j = de(f.player_id); j.nEnt++; K.forEach(function (k) { j.e[k] += cmPfInfVal(f, k) || 0; }); }); });
    filasP.forEach(function (f) { var j = de(f.player_id); j.p = {}; K.forEach(function (k) { j.p[k] = cmPfInfVal(f, k) || 0; }); j.gpsMin = cmPfInfNum((f.extra_metrics || {}).duration_exact_min) || cmPfInfNum(f.duration_min); });
    var lista = Object.keys(jug).map(function (id) { return jug[id]; }).sort(function (a, b) { return a.nombre.localeCompare(b.nombre); });
    lista.forEach(function (j) {
        if (minutos[j.hub] !== undefined) j.min = minutos[j.hub];
        else if (j.p && j.gpsMin) j.min = Math.round(j.gpsMin);
        else if (hayMin || filasP.length) j.min = 0;
        j.enp = {};
        K.forEach(function (k) { var pf = (perfil[j.id] || {})[k] || 0; j.enp[k] = pf > 0 ? ((j.p ? j.p[k] : 0) + j.e[k]) / pf : null; });
    });

    // Equipo en "partidos": partido (media de todos, jugaran o no) + entrenamientos (media del equipo cada dia)
    var eq = {};
    CMPFMIC_MET.forEach(function (m) {
        var k = m[0], rf = refEq[k] || 0;
        var sumaP = lista.reduce(function (a, j) { return a + (j.p ? j.p[k] : 0); }, 0);
        var ent = 0; dias.forEach(function (d) { if (d.real[k] !== null && d.ref[k] > 0) ent += d.real[k] / d.ref[k]; });
        eq[k] = { partido: (rf > 0 && lista.length && filasP.length) ? sumaP / lista.length / rf : null, entrenos: ent, ref: rf };
    });
    return { ses: ses, prev: prev, next: next, ini: ini, fin: fin, O: O, dias: dias, partido: partido, jugadores: lista, eq: eq, minRec: (O && O.minRec) || 45, tol: (O && O.tol) || 10, hayMin: hayMin,
        minTotal: dias.reduce(function (a, d) { return a + d.dur; }, 0) };
}


// ---------- Portada ----------
function cmPfMicPortada(doc, D) {
    doc.setFillColor.apply(doc, CMPFINF_MORADO); doc.rect(0, 0, 297, 210, 'F');
    var hay = cmPfInfPintar(doc, D.escudo, 28, 45, 80, 105, true) > 0;
    var cx = hay ? 198 : 148.5;
    var club = (typeof clubData !== 'undefined' && clubData && clubData.name) ? String(clubData.name) : '';
    doc.setFont('helvetica', 'bold'); doc.setTextColor(255, 255, 255); doc.setFontSize(20);
    if (club) doc.text(club.toUpperCase(), cx, 48, { align: 'center' });
    doc.setTextColor.apply(doc, CMPFINF_ORO); doc.setFontSize(hay ? 40 : 46);
    doc.text('INFORME DE', cx, 82, { align: 'center' });
    doc.text('MICROCICLO', cx, 102, { align: 'center' });
    doc.setFontSize(22); var t = D.rango.toUpperCase(); doc.text(t, cx, 126, { align: 'center' });
    var wt = doc.getTextWidth(t);
    doc.setDrawColor.apply(doc, CMPFINF_ORO); doc.setLineWidth(0.6); doc.line(cx - wt / 2, 128.5, cx + wt / 2, 128.5);
    doc.setFont('helvetica', 'normal'); doc.setTextColor(255, 255, 255); doc.setFontSize(hay ? 10 : 12);
    doc.text('Temporada ' + D.temporada, cx, 139, { align: 'center' });
    doc.text(doc.splitTextToSize(D.sub, hay ? 170 : 250), cx, 147, { align: 'center' });
    doc.setFontSize(8); doc.text('Informe de cierre de microciclo GPS · TopLiderCoach', 148.5, 200, { align: 'center' });
}

// ---------- Carga interna: sRPE = RPE x minutos (mismas tablas y reglas que Periodizacion) ----------
// Entrenamientos: asistencia_sesiones (RPE del jugador) x duracion_real; si falta, la duracion de la sesion.
// Partido: RPE de asistencia_partidos (o el del staff en match_player_stats) x minutos jugados.
async function cmPfMicInterna(M) {
    var fechas = []; for (var f = M.ini; f <= M.fin; f = cmPfMicMas(f, 1)) fechas.push(f);
    var r = await Promise.all([
        supabaseClient.from('training_sessions').select('id, session_date, duration_minutes').eq('club_id', clubId).gte('session_date', M.ini).lte('session_date', M.fin),
        supabaseClient.from('asistencia_partidos').select('partido_id, jugador_id, rpe, duracion_real').eq('partido_id', M.prev.id),
        supabaseClient.from('match_player_stats').select('match_id, player_id, minutes_played, rpe').eq('match_id', M.prev.id)
    ]);
    var ts = (r[0].data || []).filter(function (s) { return s.session_date >= M.ini && s.session_date <= M.fin; });
    var tsMap = {}; ts.forEach(function (s) { tsMap[s.id] = s; });
    var asis = [];
    if (ts.length) {
        var a = await supabaseClient.from('asistencia_sesiones').select('sesion_id, jugador_id, asistio, rpe, duracion_real').in('sesion_id', ts.map(function (s) { return s.id; }));
        asis = (a.data || []).filter(function (x) { return tsMap[x.sesion_id]; });
    }
    var durGps = {}; M.dias.forEach(function (d) { durGps[d.fecha] = d.dur; });
    var jug = {}, de = function (id) { return jug[id] || (jug[id] = { id: id, dia: {}, rpe: {} }); };
    var poner = function (id, fecha, rpe, min) { var j = de(id); j.dia[fecha] = (j.dia[fecha] || 0) + rpe * min; j.rpe[fecha] = rpe; j.min = j.min || {}; j.min[fecha] = (j.min[fecha] || 0) + min; };
    asis.forEach(function (x) {
        if (x.asistio === false || x.rpe === null || x.rpe === undefined) return;
        var s = tsMap[x.sesion_id];
        var min = cmPfInfNum(x.duracion_real) || cmPfInfNum(s.duration_minutes) || durGps[s.session_date] || 0;
        if (min > 0) poner(x.jugador_id, s.session_date, cmPfInfNum(x.rpe), min);
    });
    var mps = {}; (r[2].data || []).forEach(function (x) { if (x.match_id === M.prev.id) mps[x.player_id] = x; });
    var visto = {};
    (r[1].data || []).forEach(function (x) {
        if (x.partido_id !== M.prev.id) return;
        var st = mps[x.jugador_id] || {}, rpe = (x.rpe !== null && x.rpe !== undefined) ? x.rpe : st.rpe;
        if (rpe === null || rpe === undefined) return;
        poner(x.jugador_id, M.ini, cmPfInfNum(rpe), cmPfInfNum(st.minutes_played) || cmPfInfNum(x.duracion_real) || 90); visto[x.jugador_id] = true;
    });
    Object.keys(mps).forEach(function (id) { var x = mps[id]; if (visto[id] || x.rpe === null || x.rpe === undefined) return; poner(id, M.ini, cmPfInfNum(x.rpe), cmPfInfNum(x.minutes_played) || 90); });

    var ids = Object.keys(jug);
    if (!ids.length) return { vacio: true, fechas: fechas };
    var nombres = {};
    M.jugadores.forEach(function (j) { nombres[j.hub] = j.nombre; });
    var faltan = ids.filter(function (id) { return !nombres[id]; });
    if (faltan.length) { try { var pl = await supabaseClient.from('players').select('id, name').in('id', faltan); (pl.data || []).forEach(function (x) { if (faltan.indexOf(x.id) >= 0) nombres[x.id] = x.name; }); } catch (e) {} }
    // Monotonia = media diaria / desviacion tipica de los dias del microciclo (los dias sin carga cuentan 0). Strain = carga x monotonia
    var indices = function (vals) {
        var n = vals.length, tot = vals.reduce(function (a, b) { return a + b; }, 0), med = tot / n;
        var sd = n > 1 ? Math.sqrt(vals.reduce(function (a, b) { return a + (b - med) * (b - med); }, 0) / (n - 1)) : 0;
        var mon = sd > 0 ? med / sd : null;
        return { total: tot, mon: mon, strain: mon === null ? null : tot * mon };
    };
    var lista = ids.map(function (id) {
        var j = jug[id]; j.nombre = nombres[id] || 'Jugador';
        j.ind = indices(fechas.map(function (f) { return j.dia[f] || 0; }));
        return j;
    }).sort(function (a, b) { return a.nombre.localeCompare(b.nombre); });
    var dias = fechas.map(function (f) {
        var con = lista.filter(function (j) { return j.dia[f] > 0; });
        return { fecha: f, n: con.length, partido: f === M.ini, srpe: con.length ? cmPfInfMedia(con.map(function (j) { return j.dia[f]; }), false) : 0,
            rpe: con.length ? cmPfInfMedia(con.map(function (j) { return j.rpe[f]; }), false) : null, min: con.length ? cmPfInfMedia(con.map(function (j) { return j.min[f]; }), false) : null };
    });
    var eq = indices(dias.map(function (d) { return d.srpe; }));
    var e = M.eq.td, dist = (e.partido || 0) * e.ref; M.dias.forEach(function (d) { dist += d.real.td || 0; });
    return { fechas: fechas, dias: dias, jugadores: lista, eq: eq, porMetro: dist > 0 ? eq.total / dist : null, dist: dist };
}

function cmPfMicPagInterna(doc, D, M, I) {
    doc.addPage(); cmPfInfCabecera(doc, D, 'Carga interna' + (I.vacio ? '' : ' (1 de 2)'));
    var titulo = function (t, x, y) { doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor.apply(doc, CMPFINF_MORADO); doc.text(t, x, y); };
    var gris = function (t, x, y, tam, op, ancho) { doc.setFont('helvetica', 'normal'); doc.setFontSize(tam || 7.5); doc.setTextColor.apply(doc, CMPFINF_GRIS); doc.text(ancho ? doc.splitTextToSize(t, ancho) : t, x, y, op || {}); };
    if (I.vacio) {
        titulo('CARGA INTERNA', 10, 22);
        gris('Ningún jugador ha rellenado el RPE de este microciclo (ni de los entrenamientos ni del partido): no hay carga interna que mostrar.', 10, 29, 9);
        return;
    }
    titulo('sRPE POR DÍA (MEDIA DEL EQUIPO)', 10, 20);
    gris('sRPE = RPE del jugador x minutos. Media de los jugadores que rellenaron el RPE cada día. Dorado: el partido.', 10, 25);
    var x0 = 14, base = 100, alto = 58, n = I.dias.length, paso = 150 / n, mx = Math.max.apply(null, I.dias.map(function (d) { return d.srpe; })) || 1;
    doc.setDrawColor(203, 213, 225); doc.setLineWidth(0.2); doc.line(x0 - 2, base, x0 + 150, base);
    I.dias.forEach(function (d, i) {
        var x = x0 + i * paso + paso * 0.18, w = paso * 0.64, h = d.srpe / mx * alto;
        if (d.srpe > 0) {
            doc.setFillColor.apply(doc, d.partido ? CMPFINF_ORO : CMPFINF_MORADO); doc.rect(x, base - h, w, h, 'F');
            doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor.apply(doc, CMPFINF_TXT); doc.text(cmPfInfFmt(d.srpe, 0), x + w / 2, base - h - 1.5, { align: 'center' });
        }
        doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor.apply(doc, CMPFINF_TXT); doc.text(cmPfMicDia(d.fecha) + (d.partido ? ' · partido' : ''), x + w / 2, base + 4.5, { align: 'center' });
        gris(d.srpe > 0 ? 'RPE ' + cmPfInfFmt(d.rpe, 1) + ' · ' + cmPfInfFmt(d.min, 0) + ' min' : 'sin carga', x + w / 2, base + 8.5, 6.5, { align: 'center' });
        if (d.srpe > 0) gris(d.n + (d.n === 1 ? ' respuesta' : ' respuestas'), x + w / 2, base + 12, 6.5, { align: 'center' });
    });
    titulo('ÍNDICES DEL MICROCICLO', 176, 20);
    var part = I.dias[0].partido ? I.dias[0].srpe : 0;
    [['sRPE del microciclo', cmPfInfFmt(I.eq.total, 0) + ' UA', 'partido ' + cmPfInfFmt(part, 0) + ' + entrenos ' + cmPfInfFmt(I.eq.total - part, 0)],
     ['Monotonía', I.eq.mon === null ? '-' : cmPfInfFmt(I.eq.mon, 2), 'media diaria ÷ desviación típica (' + n + ' días)'],
     ['Strain', I.eq.strain === null ? '-' : cmPfInfFmt(I.eq.strain, 0) + ' UA', 'sRPE del microciclo x monotonía'],
     ['Interna / externa', I.porMetro === null ? '-' : cmPfInfFmt(I.porMetro * 1000, 0) + ' UA por km', 'sRPE ÷ distancia del microciclo (' + cmPfInfFmt(I.dist / 1000, 1) + ' km)']].forEach(function (c, i) {
        var x = 176 + (i % 2) * 57, y = 24 + Math.floor(i / 2) * 26;
        doc.setDrawColor(226, 232, 240); doc.setLineWidth(0.3); doc.roundedRect(x, y, 54, 23, 1.5, 1.5, 'S');
        gris(c[0], x + 3, y + 5.5);
        doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor.apply(doc, CMPFINF_TXT); doc.text(c[1], x + 3, y + 13);
        gris(c[2], x + 3, y + 17.5, 6, null, 48);
    });
    gris('Monotonía baja = días duros y suaves bien separados. Los días sin carga cuentan como 0. Son datos descriptivos, para comparar con otros microciclos: no hay un umbral validado en fútbol.', 176, 82, 7, null, 111);

    doc.addPage();
    titulo('sRPE JUGADOR A JUGADOR', 10, 19);
    gris('En cada casilla: sRPE del día y, debajo, el RPE que marcó el jugador. "-": sin RPE ese día.', 70, 19);
    var head = ['Jugador'].concat(I.dias.map(function (d) { return cmPfMicDia(d.fecha) + (d.partido ? '\nPARTIDO' : ''); })).concat(['sRPE\nmicrociclo', 'Monotonía', 'Strain']);
    var body = I.jugadores.map(function (j) {
        return [String(j.nombre).toUpperCase()].concat(I.fechas.map(function (f) { return j.dia[f] > 0 ? cmPfInfFmt(j.dia[f], 0) + '\nRPE ' + cmPfInfFmt(j.rpe[f], 0) : '-'; }))
            .concat([cmPfInfFmt(j.ind.total, 0), j.ind.mon === null ? '-' : cmPfInfFmt(j.ind.mon, 2), j.ind.strain === null ? '-' : cmPfInfFmt(j.ind.strain, 0)]);
    });
    doc.autoTable({
        startY: 22, margin: { left: 8, right: 8, top: 16, bottom: 12 }, head: [head], body: body, theme: 'grid', rowPageBreak: 'avoid',
        styles: { font: 'helvetica', fontSize: 7, cellPadding: 0.7, halign: 'center', valign: 'middle', textColor: CMPFINF_TXT, lineColor: [203, 213, 225], lineWidth: 0.15 },
        headStyles: { fillColor: CMPFINF_MORADO, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.5 },
        columnStyles: { 0: { halign: 'left', fontStyle: 'bold', cellWidth: 46 } },
        didParseCell: function (h) {
            if (h.section !== 'body') return;
            var i = h.column.index;
            if (i === 1 && I.dias[0].partido) h.cell.styles.fillColor = CMPFMIC_PARTIDO;
            if (i === n + 1) { h.cell.styles.fontStyle = 'bold'; h.cell.styles.fillColor = [243, 232, 255]; }
        },
        didDrawPage: function () { cmPfInfCabecera(doc, D, 'Carga interna (2 de 2)'); }
    });
}


// ---------- Temporada: todos los microciclos (partido + entrenamientos hasta la vispera del siguiente) ----------
async function cmPfMicEnTrozos(ids, crear) {
    var out = [];
    for (var i = 0; i < ids.length; i += 60) {
        var trozo = ids.slice(i, i + 60);
        out = out.concat(await cmPfInfTodo(function () { return crear(trozo); }));
    }
    return out;
}
async function cmPfMicTemporada(M) {
    var O = M.O, ses = M.ses;
    var d0 = new Date(M.ini + 'T12:00:00'), a0 = d0.getMonth() >= 6 ? d0.getFullYear() : d0.getFullYear() - 1, desde = a0 + '-07-01';
    var mio = function (x) { return !x.team_id || !ses.team_id || x.team_id === ses.team_id; };
    var rm = await supabaseClient.from('matches').select('id, match_date, team_id, opponent, result').eq('club_id', clubId).gte('match_date', desde).lte('match_date', cmPfMicMas(M.fin, 30)).order('match_date');
    var partidos = (rm.data || []).filter(function (m) { return m.match_date && m.match_date >= desde && mio(m); }).sort(function (a, b) { return a.match_date < b.match_date ? -1 : 1; });
    var micros = [];
    partidos.forEach(function (m, i) {
        if (m.match_date > M.ini) return;
        var sig = null; for (var k = i + 1; k < partidos.length; k++) { if (partidos[k].match_date > m.match_date) { sig = partidos[k]; break; } }
        micros.push({ partido: m, ini: m.match_date, fin: sig ? cmPfMicMas(sig.match_date, -1) : cmPfMicMas(m.match_date, 6), actual: m.match_date === M.ini });
    });
    if (!micros.length) return { micros: [] };
    var fMin = micros[0].ini;
    var r = await Promise.all([
        supabaseClient.from('cm_pf_gps_sessions').select('id, session_date, session_type, team_id').eq('club_id', clubId).eq('archived', false).gte('session_date', fMin).lte('session_date', M.fin).order('session_date'),
        supabaseClient.from('training_sessions').select('id, session_date, duration_minutes').eq('club_id', clubId).gte('session_date', fMin).lte('session_date', M.fin)
    ]);
    var sesiones = (r[0].data || []).filter(function (s) { return s.session_date >= fMin && s.session_date <= M.fin && mio(s); });
    var ids = sesiones.map(function (s) { return s.id; });
    var tot = ids.length ? await cmPfMicEnTrozos(ids, function (t) {
        return supabaseClient.from('cm_pf_gps_player_data').select('session_id, player_id, duration_min, total_distance_m, hsr_distance_m, sprint_distance_m, sprint_count, accel_count, decel_count, extra_metrics')
            .in('session_id', t).eq('segment_name', 'TOTAL').eq('archived', false).order('session_id').order('player_id');
    }) : [];
    var porSes = {};
    tot.forEach(function (d) { if (!porSes[d.session_id]) porSes[d.session_id] = []; porSes[d.session_id].push(d); });

    // Carga interna de toda la temporada
    var ts = (r[1].data || []).filter(function (s) { return s.session_date >= fMin && s.session_date <= M.fin; }), tsMap = {};
    ts.forEach(function (s) { tsMap[s.id] = s; });
    var durGps = {}; sesiones.forEach(function (s) { if (s.session_type !== 'match') { var f = porSes[s.id] || []; var m = cmPfInfMedia(f.map(function (x) { return cmPfInfNum(x.duration_min); }), true); if (m) durGps[s.session_date] = m; } });
    var interna = {};   // fecha -> { jugador -> sRPE }
    var sumar = function (fecha, id, v) { if (!interna[fecha]) interna[fecha] = {}; interna[fecha][id] = (interna[fecha][id] || 0) + v; };
    try {
        var asis = ts.length ? await cmPfMicEnTrozos(ts.map(function (s) { return s.id; }), function (t) {
            return supabaseClient.from('asistencia_sesiones').select('sesion_id, jugador_id, asistio, rpe, duracion_real').in('sesion_id', t).order('sesion_id').order('jugador_id');
        }) : [];
        asis.forEach(function (x) {
            var s = tsMap[x.sesion_id]; if (!s || x.asistio === false || x.rpe === null || x.rpe === undefined) return;
            var min = cmPfInfNum(x.duracion_real) || cmPfInfNum(s.duration_minutes) || durGps[s.session_date] || 0;
            if (min > 0) sumar(s.session_date, x.jugador_id, cmPfInfNum(x.rpe) * min);
        });
        var idsP = micros.map(function (m) { return m.partido.id; }), fechaP = {}; micros.forEach(function (m) { fechaP[m.partido.id] = m.ini; });
        var ap = await cmPfMicEnTrozos(idsP, function (t) { return supabaseClient.from('asistencia_partidos').select('partido_id, jugador_id, rpe, duracion_real').in('partido_id', t).order('partido_id').order('jugador_id'); });
        var mp = await cmPfMicEnTrozos(idsP, function (t) { return supabaseClient.from('match_player_stats').select('match_id, player_id, minutes_played, rpe').in('match_id', t).order('match_id').order('player_id'); });
        var mps = {}; mp.forEach(function (x) { mps[x.match_id + '|' + x.player_id] = x; });
        var visto = {};
        ap.forEach(function (x) {
            if (!fechaP[x.partido_id]) return;
            var st = mps[x.partido_id + '|' + x.jugador_id] || {}, rpe = (x.rpe !== null && x.rpe !== undefined) ? x.rpe : st.rpe;
            if (rpe === null || rpe === undefined) return;
            sumar(fechaP[x.partido_id], x.jugador_id, cmPfInfNum(rpe) * (cmPfInfNum(st.minutes_played) || cmPfInfNum(x.duracion_real) || 90)); visto[x.partido_id + '|' + x.jugador_id] = true;
        });
        mp.forEach(function (x) { if (!fechaP[x.match_id] || visto[x.match_id + '|' + x.player_id] || x.rpe === null || x.rpe === undefined) return; sumar(fechaP[x.match_id], x.player_id, cmPfInfNum(x.rpe) * (cmPfInfNum(x.minutes_played) || 90)); });
    } catch (e) { console.warn('[Microciclo] Carga interna de la temporada no disponible:', e); }

    micros.forEach(function (mc) {
        var ss = sesiones.filter(function (s) { return s.session_date >= mc.ini && s.session_date <= mc.fin; });
        var sp = ss.filter(function (s) { return s.session_type === 'match' && s.session_date === mc.ini; })[0];
        var filasP = sp ? (porSes[sp.id] || []) : [];
        var ent = ss.filter(function (s) { return s.session_type !== 'match' && (porSes[s.id] || []).length; });
        var plantel = {}; filasP.forEach(function (f) { plantel[f.player_id] = 1; }); ent.forEach(function (s) { porSes[s.id].forEach(function (f) { plantel[f.player_id] = 1; }); });
        var nJ = Object.keys(plantel).length, refIni = O.refDe(mc.ini);
        mc.nEnt = ent.length; mc.gpsPartido = filasP.length; mc.v = {};
        CMPFMIC_MET.forEach(function (m) {
            var k = m[0], e = 0;
            ent.forEach(function (s) { var v = cmPfInfMedia(porSes[s.id].map(function (f) { return cmPfInfVal(f, k); }), !m[4]), rf = O.refDe(s.session_date)[k] || 0; if (v !== null && rf > 0) e += v / rf; });
            var pa = (filasP.length && nJ && refIni[k] > 0) ? filasP.reduce(function (a, f) { return a + (cmPfInfVal(f, k) || 0); }, 0) / nJ / refIni[k] : null;
            mc.v[k] = (ent.length || filasP.length) ? { partido: pa, entrenos: e, total: (pa || 0) + e } : null;
        });
        if (mc.actual) CMPFMIC_MET.forEach(function (m) { var e = M.eq[m[0]]; mc.v[m[0]] = { partido: e.partido, entrenos: e.entrenos, total: (e.partido || 0) + e.entrenos }; });
        var tI = 0, hayI = false, pI = 0;
        for (var f = mc.ini; f <= mc.fin; f = cmPfMicMas(f, 1)) {
            var dia = interna[f]; if (!dia) continue;
            var vals = Object.keys(dia).map(function (id) { return dia[id]; }).filter(function (x) { return x > 0; });
            if (!vals.length) continue;
            var med = vals.reduce(function (a, b) { return a + b; }, 0) / vals.length; tI += med; hayI = true; if (f === mc.ini) pI = med;
        }
        mc.v.srpe = hayI ? { partido: pI, entrenos: tI - pI, total: tI } : null;
        var a = new Date(mc.ini + 'T12:00:00'), b = new Date(mc.fin + 'T12:00:00');
        mc.etiqueta = a.getDate() + '/' + (a.getMonth() + 1) + ' - ' + b.getDate() + '/' + (b.getMonth() + 1);
        mc.res = { win: 'G', draw: 'E', loss: 'P' }[String(mc.partido.result || '').toLowerCase()] || '';
    });
    return { micros: micros };
}
var CMPFMIC_FILAS = CMPFMIC_MET.map(function (m) { return [m[0], m[1], 2, '']; }).concat([['srpe', 'sRPE (carga interna)', 0, ' UA']]);

// ---------- Comparativa con otros microciclos ----------
function cmPfMicComparativa(doc, D, T) {
    doc.addPage(); cmPfInfCabecera(doc, D, 'Comparativa');
    var con = T.micros.filter(function (m) { return m.nEnt > 0 || m.gpsPartido > 0 || m.actual; });
    var ult = con.slice(-6), iAct = con.length - 1;
    var tabla = function (campo, titulo, y) {
        doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor.apply(doc, CMPFINF_MORADO); doc.text(titulo, 8, y);
        var rojo = {};
        var body = CMPFMIC_FILAS.map(function (fl, fila) {
            var val = function (m) { return m.v[fl[0]] ? m.v[fl[0]][campo] : null; };
            var prev = con.slice(Math.max(0, iAct - 4), iAct).map(val).filter(function (x) { return x !== null; });
            var todos = con.map(val).filter(function (x) { return x !== null; });
            var act = val(con[iAct]), m4 = prev.length ? prev.reduce(function (a, b) { return a + b; }, 0) / prev.length : null;
            var dv = (act !== null && m4) ? (act - m4) / m4 * 100 : null;
            if (dv !== null && Math.abs(dv) > 30) rojo[fila] = true;
            return [fl[1]].concat(ult.map(function (m) { var v = val(m); return v === null ? '-' : cmPfInfFmt(v, fl[2]); }))
                .concat([m4 === null ? '-' : cmPfInfFmt(m4, fl[2]), dv === null ? '-' : (dv > 0 ? '+' : (dv < 0 ? '-' : '')) + cmPfInfFmt(Math.abs(dv), 0) + ' %', todos.length ? cmPfInfFmt(todos.reduce(function (a, b) { return a + b; }, 0) / todos.length, fl[2]) : '-']);
        });
        doc.autoTable({
            startY: y + 2, margin: { left: 8, right: 8 }, theme: 'grid',
            head: [['Dato'].concat(ult.map(function (m) { return m.etiqueta + (m.res ? '\n' + m.res : '') + (m.actual ? '\nESTE' : ''); })).concat(['Media 4\nanteriores', 'Este vs\nmedia', 'Media\ntemporada'])], body: body,
            styles: { font: 'helvetica', fontSize: 7.5, cellPadding: 1.1, halign: 'center', valign: 'middle', textColor: CMPFINF_TXT, lineColor: [203, 213, 225], lineWidth: 0.15 },
            headStyles: { fillColor: CMPFINF_MORADO, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7 },
            columnStyles: { 0: { halign: 'left', fontStyle: 'bold', cellWidth: 42 } },
            didParseCell: function (h) {
                if (h.section !== 'body') return;
                var i = h.column.index;
                if (i === ult.length) { h.cell.styles.fillColor = [243, 232, 255]; h.cell.styles.fontStyle = 'bold'; }
                if (i === ult.length + 2) { h.cell.styles.fontStyle = 'bold'; if (rojo[h.row.index]) h.cell.styles.textColor = [185, 28, 28]; }
            }
        });
        return doc.lastAutoTable.finalY;
    };
    var y = tabla('total', 'MICROCICLO COMPLETO (PARTIDO + ENTRENAMIENTOS)', 19);
    y = tabla('entrenos', 'SOLO ENTRENAMIENTOS', y + 8);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor.apply(doc, CMPFINF_GRIS);
    doc.text('Carga del equipo en partidos (1,00 = un partido medio); el sRPE, en unidades arbitrarias. Bajo cada microciclo, el resultado del partido que lo abre (G, E, P). "Este vs media" en rojo si se aparta más de un 30 %.', 8, y + 5);
    doc.text('La comparación con los cuatro microciclos anteriores es descriptiva: dice cuánto más o menos se ha cargado, no predice lesiones. Los microciclos no duran lo mismo: uno más largo acumula más.', 8, y + 9);
}

// ---------- Curva de la temporada ----------
function cmPfMicCurva(doc, D, T) {
    doc.addPage(); cmPfInfCabecera(doc, D, 'Curva de la temporada');
    var mic = T.micros, n = mic.length;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor.apply(doc, CMPFINF_GRIS);
    doc.text('Cada punto es un microciclo (partido + entrenamientos hasta la víspera del siguiente). Línea morada: microciclo completo. Línea gris: solo entrenamientos. Línea dorada: media de la temporada. Punto grande: este microciclo.', 8, 17);
    var w = 91, h = 50, gx = 4, gy = 9;
    CMPFMIC_FILAS.forEach(function (fl, i) {
        var x0 = 8 + (i % 3) * (w + gx), y0 = 22 + Math.floor(i / 3) * (h + gy), px = x0 + 9, pw = w - 13, py = y0 + 6, ph = h - 14;
        doc.setDrawColor(226, 232, 240); doc.setLineWidth(0.3); doc.roundedRect(x0, y0, w, h, 1.5, 1.5, 'S');
        doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor.apply(doc, CMPFINF_MORADO); doc.text(fl[1], x0 + 3, y0 + 4.5);
        var tot = mic.map(function (m) { return m.v[fl[0]] ? m.v[fl[0]].total : null; }), ent = mic.map(function (m) { return m.v[fl[0]] ? m.v[fl[0]].entrenos : null; });
        var vals = tot.filter(function (v) { return v !== null; });
        if (!vals.length) { doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor.apply(doc, CMPFINF_GRIS); doc.text('Sin datos', x0 + w / 2, y0 + h / 2, { align: 'center' }); return; }
        var mx = Math.max.apply(null, vals) * 1.1 || 1, media = vals.reduce(function (a, b) { return a + b; }, 0) / vals.length;
        var X = function (k) { return n > 1 ? px + k * pw / (n - 1) : px + pw / 2; }, Y = function (v) { return py + ph - v / mx * ph; };
        doc.setFont('helvetica', 'normal'); doc.setFontSize(5.5); doc.setTextColor.apply(doc, CMPFINF_GRIS);
        [0, 0.5, 1].forEach(function (t) { var v = mx * t; doc.setDrawColor(236, 240, 244); doc.setLineWidth(0.15); doc.line(px, Y(v), px + pw, Y(v)); doc.text(cmPfInfFmt(v, fl[2] ? 1 : 0), px - 1, Y(v) + 0.8, { align: 'right' }); });
        doc.setDrawColor.apply(doc, CMPFINF_ORO); doc.setLineWidth(0.3); doc.setLineDashPattern([1, 1], 0); doc.line(px, Y(media), px + pw, Y(media)); doc.setLineDashPattern([], 0);
        var linea = function (serie, color, grosor) {
            doc.setDrawColor.apply(doc, color); doc.setLineWidth(grosor);
            var ant = null; serie.forEach(function (v, k) { if (v === null) { ant = null; return; } if (ant) doc.line(ant[0], ant[1], X(k), Y(v)); ant = [X(k), Y(v)]; });
        };
        linea(ent, [148, 163, 184], 0.3); linea(tot, CMPFINF_MORADO, 0.6);
        tot.forEach(function (v, k) { if (v === null) return; doc.setFillColor.apply(doc, CMPFINF_MORADO); doc.circle(X(k), Y(v), mic[k].actual ? 1.3 : 0.6, 'F'); });
        mic.forEach(function (m, k) {
            if (m.res) { doc.setFont('helvetica', 'bold'); doc.setFontSize(5); doc.setTextColor.apply(doc, m.res === 'G' ? [21, 128, 61] : (m.res === 'P' ? [185, 28, 28] : CMPFINF_GRIS)); doc.text(m.res, X(k), py + ph + 3, { align: 'center' }); }
            if (k === 0 || k === n - 1 || (n > 8 && k % Math.ceil(n / 5) === 0 && k < n - 2)) { doc.setFont('helvetica', 'normal'); doc.setFontSize(5); doc.setTextColor.apply(doc, CMPFINF_GRIS); doc.text(m.etiqueta.split(' - ')[0], X(k), py + ph + 6, { align: k === 0 ? 'left' : (k === n - 1 ? 'right' : 'center') }); }
        });
        var act = tot[n - 1];
        if (act !== null && act !== undefined) { doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.setTextColor.apply(doc, CMPFINF_TXT); doc.text(cmPfInfFmt(act, fl[2]) + fl[3], x0 + w - 3, y0 + 4.5, { align: 'right' }); }
    });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor.apply(doc, CMPFINF_GRIS);
    doc.text('Los ocho datos GPS, en partidos (1,00 = un partido medio del equipo); el sRPE, en unidades arbitrarias. Bajo cada punto, el resultado del partido que abre el microciclo (G, E, P) y, en algunos, la fecha de ese partido.', 8, 201);
}

// ---------- Pagina 2: resumen ----------
function cmPfMicResumen(doc, D, M) {
    doc.addPage(); cmPfInfCabecera(doc, D, 'Resumen');
    var titulo = function (t, y) { doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor.apply(doc, CMPFINF_MORADO); doc.text(t, 10, y); };
    var nota = function (t, y) { doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor.apply(doc, CMPFINF_GRIS); doc.text(t, 10, y); };
    titulo('EL MICROCICLO EN "PARTIDOS"', 20);
    nota('Cuántas veces el partido medio del equipo se ha acumulado. Dorado: el partido que abre el microciclo (media de todos los jugadores, hayan jugado o no). Morado: los entrenamientos.', 25);
    var w = 66, h = 26, gx = 4.3;
    CMPFMIC_MET.forEach(function (m, i) {
        var e = M.eq[m[0]], x = 10 + (i % 4) * (w + gx), y = 29 + Math.floor(i / 4) * (h + 4);
        doc.setDrawColor(226, 232, 240); doc.setLineWidth(0.3); doc.roundedRect(x, y, w, h, 1.5, 1.5, 'S');
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor.apply(doc, CMPFINF_GRIS); doc.text(m[1], x + 3, y + 5.5);
        var pa = e.partido || 0, total = pa + e.entrenos;
        doc.setFont('helvetica', 'bold'); doc.setFontSize(17); doc.setTextColor.apply(doc, CMPFINF_TXT); doc.text(cmPfInfFmt(total, 2), x + 3, y + 14);
        var bw = w - 6, esc = Math.max(4, Math.ceil(total));
        doc.setFillColor(226, 232, 240); doc.rect(x + 3, y + 16.5, bw, 2.2, 'F');
        doc.setFillColor.apply(doc, CMPFINF_ORO); doc.rect(x + 3, y + 16.5, bw * pa / esc, 2.2, 'F');
        doc.setFillColor.apply(doc, CMPFINF_MORADO); doc.rect(x + 3 + bw * pa / esc, y + 16.5, bw * e.entrenos / esc, 2.2, 'F');
        doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); doc.setTextColor.apply(doc, CMPFINF_GRIS);
        doc.text((e.partido === null ? 'partido sin datos GPS' : 'partido ' + cmPfInfFmt(pa, 2)) + ' + entrenos ' + cmPfInfFmt(e.entrenos, 2), x + 3, y + 23);
    });
    // Cumplimiento del plan
    var n = { ok: 0, ambar: 0, rojo: 0 }, casillas = 0;
    M.dias.forEach(function (d) { CMPFMIC_MET.forEach(function (m) { var s = d.estado[m[0]]; if (s) { n[s]++; casillas++; } }); });
    titulo('CUMPLIMIENTO DEL PLAN', 97);
    var conPlan = M.dias.filter(function (d) { return d.conPlan; }).length;
    [['Dentro del objetivo', n.ok, [21, 128, 61]], ['Hasta ' + M.tol + ' puntos fuera', n.ambar, [180, 83, 9]], ['Más de ' + M.tol + ' puntos fuera', n.rojo, [185, 28, 28]]].forEach(function (c, i) {
        var x = 10 + i * 93.5; doc.setDrawColor(226, 232, 240); doc.roundedRect(x, 100, 89.5, 20, 1.5, 1.5, 'S');
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor.apply(doc, CMPFINF_GRIS); doc.text(c[0], x + 3, 105.5);
        doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor.apply(doc, c[2]); doc.text(casillas ? c[1] + ' de ' + casillas : 'sin objetivos', x + 3, 114);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); doc.setTextColor.apply(doc, CMPFINF_GRIS);
        if (i === 0) doc.text('8 datos x ' + conPlan + (conPlan === 1 ? ' día' : ' días') + ' con objetivo de equipo', x + 3, 118);
    });
    // Lectura rapida: solo hechos contados
    titulo('LECTURA RÁPIDA', 130);
    var lineas = [];
    M.dias.forEach(function (d) {
        if (!d.conPlan) return;
        var alto = [], bajo = [];
        CMPFMIC_MET.forEach(function (m) { var k = m[0]; if (!d.estado[k] || d.estado[k] === 'ok') return; (d.real[k] / d.ref[k] * 100 > d.banda[k][1] ? alto : bajo).push(m[1]); });
        if (!alto.length && !bajo.length) { lineas.push(cmPfMicDia(d.fecha) + ' (' + d.md + '): los ocho datos dentro del objetivo.'); return; }
        var t = cmPfMicDia(d.fecha) + ' (' + d.md + '): ';
        if (alto.length) t += 'por encima del objetivo en ' + alto.join(', ');
        if (bajo.length) t += (alto.length ? '; ' : '') + 'por debajo en ' + bajo.join(', ');
        lineas.push(t + '.');
    });
    var post = M.dias.filter(function (d) { return d.post; });
    if (post.length) lineas.push(post.map(function (d) { return cmPfMicDia(d.fecha); }).join(' y ') + ': día post-partido, sin objetivo de equipo (unos recuperan y otros compensan).');
    if (!lineas.length) lineas.push('El microciclo no tiene días con objetivo de equipo.');
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor.apply(doc, CMPFINF_TXT);
    var y = 136;
    lineas.forEach(function (l) { var p = doc.splitTextToSize('•  ' + l, 275); doc.text(p, 10, y); y += p.length * 4.2 + 1.2; });
}

// ---------- Pagina 3: plan contra real ----------
function cmPfMicPlan(doc, D, M) {
    doc.addPage(); cmPfInfCabecera(doc, D, 'Plan contra real');
    var head = ['Dato', cmPfMicDia(M.ini) + '\nPARTIDO'].concat(M.dias.map(function (d) { return cmPfMicDia(d.fecha) + '\n' + (d.md || 'Entreno'); })).concat(['Total\nentrenos', 'Total\nplan', 'Diferencia', 'Entrenos\nen partidos']);
    var fill = {}, body = [];
    CMPFMIC_MET.forEach(function (m, fila) {
        var k = m[0], dec = m[2], u = m[3], real = 0, plan = 0, realPlan = 0, hayPlan = false;
        var row = [m[1], M.partido.real[k] === null ? '-' : cmPfInfFmt(M.partido.real[k], dec) + u];
        M.dias.forEach(function (d, i) {
            var v = d.real[k];
            if (v === null) { row.push('-'); return; }
            real += v;
            if (d.banda[k]) {
                var o0 = d.banda[k][0] / 100 * d.ref[k], o1 = d.banda[k][1] / 100 * d.ref[k];
                plan += (o0 + o1) / 2; realPlan += v; hayPlan = true;
                row.push(cmPfInfFmt(v, dec) + u + '\nobjetivo ' + cmPfInfFmt(o0, dec) + ' - ' + cmPfInfFmt(o1, dec));
                fill[fila + '|' + (i + 2)] = CMPFINF_FILL[d.estado[k]];
            } else row.push(cmPfInfFmt(v, dec) + u + (d.post ? '\npost-partido' : ''));
        });
        row.push(cmPfInfFmt(real, dec) + u, hayPlan ? cmPfInfFmt(plan, dec) + u : '-', hayPlan ? cmPfMicSigno(realPlan - plan, dec, u) : '-', cmPfInfFmt(M.eq[k].entrenos, 2));
        body.push(row);
    });
    var nD = M.dias.length;
    doc.autoTable({
        startY: 22, margin: { left: 8, right: 8 }, head: [head], body: body, theme: 'grid',
        styles: { font: 'helvetica', fontSize: 8, cellPadding: 1.8, halign: 'center', valign: 'middle', textColor: CMPFINF_TXT, lineColor: [203, 213, 225], lineWidth: 0.15 },
        headStyles: { fillColor: CMPFINF_MORADO, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
        columnStyles: { 0: { halign: 'left', fontStyle: 'bold', cellWidth: 34 } },
        didParseCell: function (h) {
            if (h.section !== 'body') return;
            var i = h.column.index;
            if (i === 1) { h.cell.styles.fillColor = CMPFMIC_PARTIDO; h.cell.styles.fontStyle = 'bold'; }
            if (fill[h.row.index + '|' + i]) h.cell.styles.fillColor = fill[h.row.index + '|' + i];
            if (i === nD + 2 || i === nD + 5) h.cell.styles.fontStyle = 'bold';
            if (i === nD + 5) h.cell.styles.fillColor = [243, 232, 255];
        }
    });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor.apply(doc, CMPFINF_GRIS);
    var y = doc.lastAutoTable.finalY + 5;
    doc.text('Partido: media de los ' + M.partido.n + ' jugadores con GPS que jugaron. Entrenamientos: media del equipo. Verde = dentro del objetivo del día; ámbar = hasta ' + M.tol + ' puntos fuera; rojo = más allá.', 8, y);
    doc.text('"Total plan" y "Diferencia" cuentan solo los días con objetivo de equipo. "Entrenos en partidos": suma de los entrenamientos sobre el partido medio del equipo (1,00 = un partido).', 8, y + 4);
}

// ---------- Pagina 4: por minutos jugados ----------
function cmPfMicMinutos(doc, D, M) {
    doc.addPage(); cmPfInfCabecera(doc, D, 'Titulares y no titulares');
    var mr = M.minRec;
    var G = [[mr + ' min o más', M.jugadores.filter(function (j) { return j.min !== null && j.min >= mr; })],
        ['Menos de ' + mr + ' min', M.jugadores.filter(function (j) { return j.min !== null && j.min > 0 && j.min < mr; })],
        ['No jugaron', M.jugadores.filter(function (j) { return j.min === 0; })],
        ['Sin minutos registrados', M.jugadores.filter(function (j) { return j.min === null; })]].filter(function (g) { return g[1].length; });
    var estilos = { font: 'helvetica', fontSize: 8.5, cellPadding: 1.8, halign: 'center', valign: 'middle', textColor: CMPFINF_TXT, lineColor: [203, 213, 225], lineWidth: 0.15 };
    var cab = { fillColor: CMPFINF_MORADO, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 };
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor.apply(doc, CMPFINF_GRIS);
    doc.text('Carga del microciclo en partidos (partido + entrenamientos), cada jugador sobre su propio partido medio a 90 min; la tabla da la media de cada grupo. El corte de ' + mr + ' minutos es el del día post-partido.', 8, 18);
    doc.autoTable({
        startY: 21, margin: { left: 8, right: 8 }, theme: 'grid', styles: estilos, headStyles: cab, columnStyles: { 0: { halign: 'left', fontStyle: 'bold', cellWidth: 46 } },
        head: [['Grupo', 'Jugadores'].concat(CMPFMIC_MET.map(function (m) { return m[1]; }))],
        body: G.map(function (g) {
            return [g[0], String(g[1].length)].concat(CMPFMIC_MET.map(function (m) { var v = cmPfInfMedia(g[1].map(function (j) { return j.enp[m[0]]; }), false); return v === null ? '-' : cmPfInfFmt(v, 2); }));
        })
    });
    var y = doc.lastAutoTable.finalY + 9;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor.apply(doc, CMPFINF_MORADO);
    doc.text('JUGADOR A JUGADOR', 8, y);
    var rojo = {}, orden = M.jugadores.slice().sort(function (a, b) { return (b.min === null ? -1 : b.min) - (a.min === null ? -1 : a.min) || a.nombre.localeCompare(b.nombre); });
    var body = orden.map(function (j, fila) {
        var ofensivo = j.puesto && !/central|medio|pivote|portero/i.test(j.puesto);
        var pocos = j.min !== null && j.min < mr;
        return [j.nombre.toUpperCase(), j.puesto || '-', j.min === null ? 'sin dato' : String(j.min), String(j.nEnt)].concat(CMPFMIC_MET.map(function (m, c) {
            var v = j.enp[m[0]];
            if (v === null) return '-';
            if (pocos && ofensivo && v < 1 && (m[0] === 'hsr' || m[0] === 'hsr21' || m[0] === 'sprint' || m[0] === 'acc4')) rojo[fila + '|' + (c + 4)] = true;
            return cmPfInfFmt(v, 2);
        }));
    });
    doc.autoTable({
        startY: y + 2, margin: { left: 8, right: 8, bottom: 14 }, theme: 'grid', styles: Object.assign({}, estilos, { fontSize: 7.5, cellPadding: 1.3 }), headStyles: cab,
        columnStyles: { 0: { halign: 'left', fontStyle: 'bold', cellWidth: 40 }, 1: { halign: 'left', cellWidth: 32 } },
        head: [['Jugador', 'Puesto', 'Min. partido', 'Entrenos'].concat(CMPFMIC_MET.map(function (m) { return m[1]; }))], body: body,
        didParseCell: function (h) { if (h.section === 'body' && rojo[h.row.index + '|' + h.column.index]) { h.cell.styles.fillColor = CMPFINF_FILL.rojo; h.cell.styles.fontStyle = 'bold'; } }
    });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor.apply(doc, CMPFINF_GRIS);
    var yf = Math.min(doc.lastAutoTable.finalY + 5, 200);
    doc.text('En rojo: laterales, extremos, mediapuntas y delanteros que jugaron menos de ' + mr + ' minutos y acumulan menos de un partido de > 19, > 21, > 24 km/h o aceleraciones > 4 en el microciclo.', 8, yf);
    doc.text('"-": el jugador no tiene todavía perfil de partido. Un valor muy alto en un jugador indica un partido medio muy bajo en ese dato.', 8, yf + 4);
}

// ---------- Boton ----------
async function cmPfInformeMicrociclo() {
    var aviso = function (t, tipo) { if (typeof showToast === 'function') showToast(t, tipo); };
    if (!window.jspdf || !window.jspdf.jsPDF) { aviso('jsPDF no está disponible', 'error'); return; }
    if (typeof cmPfInfCabecera !== 'function' || typeof cmPfSesCargarObjetivos !== 'function') { aviso('Falta cargar el informe diario (cm-pf-informe.js)', 'error'); return; }
    if (typeof cmPfSes2 === 'undefined' || !cmPfSes2.ses) { aviso('Abre primero una sesión del microciclo', 'warning'); return; }
    try {
        aviso('Preparando el informe del microciclo...');
        var ses = cmPfSes2.ses, M = await cmPfMicCargar(ses);
        if (!M || M.error) { aviso(M ? M.error : 'No se pudo cargar el microciclo', 'warning'); return; }
        if (!M.dias.length && !M.partido.n) { aviso('El microciclo no tiene datos GPS', 'warning'); return; }
        var d = new Date(M.ini + 'T12:00:00'), a0 = d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1;
        var rango = new Date(M.ini + 'T12:00:00').getDate() + (cmPfMicMes(M.ini) !== cmPfMicMes(M.fin) ? ' ' + cmPfMicMes(M.ini) : '') + ' - ' + new Date(M.fin + 'T12:00:00').getDate() + ' ' + cmPfMicMes(M.fin);
        var D = {
            titulo: 'Microciclo ' + rango, temporada: a0 + '-' + (a0 + 1),
            sub: 'Partido del ' + cmPfMicDia(M.ini).toLowerCase() + (M.prev.opponent ? ' (' + M.prev.opponent + ')' : '') + ' + ' + M.dias.length + (M.dias.length === 1 ? ' entrenamiento' : ' entrenamientos') + ' · ' + Math.round(M.minTotal) + ' min' + (M.next ? ' · Siguiente partido: ' + cmPfMicDia(M.next.match_date).toLowerCase() : '')
        };
        D.escudo = await cmPfInfEscudo();
        var doc = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
        D.rango = rango;
        cmPfMicPortada(doc, D);
        cmPfMicResumen(doc, D, M);
        cmPfMicPlan(doc, D, M);
        cmPfMicMinutos(doc, D, M);
        var I = null;
        try { I = await cmPfMicInterna(M); } catch (eI) { console.warn('[Microciclo] Carga interna no disponible:', eI); I = { vacio: true }; }
        cmPfMicPagInterna(doc, D, M, I);
        var T = null;
        try { T = await cmPfMicTemporada(M); } catch (eT) { console.warn('[Microciclo] Temporada no disponible:', eT); }
        if (T && T.micros.length) { cmPfMicComparativa(doc, D, T); cmPfMicCurva(doc, D, T); }
        var n = doc.internal.getNumberOfPages();
        for (var i = 2; i <= n; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(6); doc.setTextColor.apply(doc, CMPFINF_GRIS); doc.text(i + ' / ' + n, 289, 207, { align: 'right' }); }
        doc.save('microciclo_' + M.ini + '_a_' + M.fin + '.pdf');
        aviso('Informe del microciclo descargado');
    } catch (e) {
        console.error('[Microciclo] Error:', e);
        aviso('No se pudo generar el informe del microciclo: ' + (e.message || e), 'error');
    }
}

console.log('[PrepFisica] cm-pf-microciclo.js v3 cargado (informe de cierre de microciclo, pasos 1 a 3)');
