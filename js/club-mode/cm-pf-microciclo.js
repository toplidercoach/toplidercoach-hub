// ========== CM-PF-MICROCICLO.JS (v1) - Informe de cierre de microciclo GPS en PDF ==========
// Boton "Informe microciclo" de la vista de sesion (cm-prepfisica-sesion.js). Necesita cm-pf-informe.js y cm-prepfisica.js.
// El microciclo va del PARTIDO ANTERIOR a la vispera del partido siguiente (decision del 12 dic 2026):
// el partido ya jugado es el que se recupera o compensa, y el siguiente todavia no tiene datos.
// Paso 1 (este archivo): portada, resumen, plan contra real y grupos por minutos jugados.
// Pendiente: carga interna, comparativa entre microciclos, curva de la temporada y ficha por jugador.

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
        cmPfInfPortada(doc, D);
        doc.setFillColor.apply(doc, CMPFINF_MORADO); doc.rect(60, 194, 180, 10, 'F');
        doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(255, 255, 255);
        doc.text('Informe de cierre de microciclo GPS · TopLiderCoach', 148.5, 200, { align: 'center' });
        cmPfMicResumen(doc, D, M);
        cmPfMicPlan(doc, D, M);
        cmPfMicMinutos(doc, D, M);
        var n = doc.internal.getNumberOfPages();
        for (var i = 2; i <= n; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(6); doc.setTextColor.apply(doc, CMPFINF_GRIS); doc.text(i + ' / ' + n, 289, 207, { align: 'right' }); }
        doc.save('microciclo_' + M.ini + '_a_' + M.fin + '.pdf');
        aviso('Informe del microciclo descargado');
    } catch (e) {
        console.error('[Microciclo] Error:', e);
        aviso('No se pudo generar el informe del microciclo: ' + (e.message || e), 'error');
    }
}

console.log('[PrepFisica] cm-pf-microciclo.js v1 cargado (informe de cierre de microciclo, paso 1)');
