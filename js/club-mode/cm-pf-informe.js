// ========== CM-PF-INFORME.JS (v6) - Informe diario de sesion GPS en PDF ==========
// Boton "Informe PDF" de la ventana de sesion GPS (Prep. Fisica > Sesiones GPS).
// Un unico PDF: portada · datos reales por tarea y jugador · los mismos datos por minuto · barras por tarea y jugador ·
//          equipo (real contra plan en la semana, 2 paginas) · una ficha de 2 paginas por jugador · hoja semanal de plan y real (2 paginas, los ocho datos).
// Usa los datos ya cargados de la sesion (cmPfSes2, en cm-prepfisica-sesion.js) y los objetivos del dia
// (cmPfSesCargarObjetivos, en cm-prepfisica.js): 100% = partido medio a 90 min, plan = centro del objetivo.
// No guarda nada en la base de datos. Cargar DESPUES de cm-prepfisica-sesion.js.

var CMPFINF_MORADO = [107, 47, 160], CMPFINF_ORO = [245, 197, 24], CMPFINF_TXT = [30, 41, 59], CMPFINF_GRIS = [100, 116, 139];
var CMPFINF_MET = [
    { l: 'Vel. máxima',     v: function (r) { return r.max_speed_kmh; },      dec: 1, pico: true },
    { l: 'Distancia',       v: function (r) { return r.total_distance_m; },   dec: 0 },
    { l: '> 19 km/h',       v: function (r) { return r.hsr_distance_m; },     dec: 0 },
    { l: '> 21 km/h',       v: function (r) { return (r.extra_metrics || {}).hid21_m; }, dec: 0 },
    { l: '> 24 km/h',       v: function (r) { return r.sprint_distance_m; },  dec: 0 },
    { l: 'Nº sprints',      v: function (r) { return r.sprint_count; },       dec: 0 },
    { l: 'Acel. > 3 m/s2',  v: function (r) { return r.accel_count; },        dec: 0 },
    { l: 'Fren. > 3 m/s2',  v: function (r) { return r.decel_count; },        dec: 0 }
];

function cmPfInfNum(v) { if (v === null || v === undefined || v === '') return null; var n = parseFloat(v); return isNaN(n) ? null : n; }
function cmPfInfFmt(v, dec) {
    if (v === null || v === undefined || isNaN(v)) return '-';
    var p = Number(v).toFixed(dec || 0).split('.');
    p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return p.join(',');
}
function cmPfInfMedia(vals, sinCeros) {
    vals = vals.filter(function (v) { return v !== null && !isNaN(v) && (!sinCeros || v > 0); });
    return vals.length ? vals.reduce(function (a, b) { return a + b; }, 0) / vals.length : null;
}
function cmPfInfIso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function cmPfInfFechaLarga(iso) {
    var d = new Date(iso + 'T12:00:00');
    var dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    var meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    return dias[d.getDay()] + ' ' + d.getDate() + ' de ' + meses[d.getMonth()] + ' de ' + d.getFullYear();
}
function cmPfInfDiaCorto(iso) {
    var d = new Date(iso + 'T12:00:00');
    return ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'][d.getDay()] + ' ' + d.getDate();
}
// Minutos de una fila: en tareas, la duracion exacta del corte; en la sesion, los del jugador o los de la sesion
function cmPfInfMin(r, ses) {
    var ex = r.extra_metrics || {};
    if (r.segment_name !== 'TOTAL' && cmPfInfNum(ex.duration_exact_min)) return cmPfInfNum(ex.duration_exact_min);
    return cmPfInfNum(r.duration_min) || cmPfInfNum(ses.duration_min) || null;
}
// Verde -> amarillo -> naranja -> rojo, de menos a mas (como el informe de referencia)
function cmPfInfRampa(t) {
    if (!(t > 0)) return [203, 213, 225];
    return [[127, 176, 105], [233, 196, 106], [233, 132, 74], [192, 57, 43]][Math.min(3, Math.floor(t * 4))];
}

// ---------- Datos de la sesion ordenados para el informe ----------
function cmPfInfPreparar() {
    var S = cmPfSes2, ses = S.ses;
    var filas = S.allData.filter(function (d) { return !(d.extra_metrics && d.extra_metrics.gps_brand === 'ubiko'); });
    var jug = {}, segs = [];
    filas.forEach(function (d) {
        if (!jug[d.player_id]) jug[d.player_id] = { id: d.player_id, nombre: (S.playerMap[d.player_id] || {}).name || 'Jugador' };
        if (segs.indexOf(d.segment_name) === -1) segs.push(d.segment_name);
    });
    segs.sort(function (a, b) { if (a === 'TOTAL') return -1; if (b === 'TOTAL') return 1; return 0; });
    var jugadores = Object.keys(jug).map(function (k) { return jug[k]; }).sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); });
    var idx = {};
    filas.forEach(function (d) { idx[d.player_id + '|' + d.segment_name] = d; });
    // Solo los datos que esta sesion trae
    var met = CMPFINF_MET.filter(function (m) { return filas.some(function (d) { return cmPfInfNum(m.v(d)) !== null; }); });
    var valor = function (pid, seg, m, porMin) {
        var r = idx[pid + '|' + seg]; if (!r) return null;
        var v = cmPfInfNum(m.v(r)); if (v === null) return null;
        if (!porMin) return v;
        var min = cmPfInfMin(r, ses); return min ? v / min : null;
    };
    var equipo = function (seg, m, porMin) {
        var vals = jugadores.map(function (j) { return valor(j.id, seg, m, porMin); }).filter(function (v) { return v !== null; });
        if (!vals.length) return null;
        if (m.pico && !porMin) return Math.max.apply(null, vals);
        return vals.reduce(function (a, b) { return a + b; }, 0) / vals.length;
    };
    var durSeg = function (seg) {
        if (seg === 'TOTAL') return cmPfInfNum(ses.duration_min);
        return cmPfInfMedia(jugadores.map(function (j) { var r = idx[j.id + '|' + seg]; return r ? cmPfInfMin(r, ses) : null; }));
    };
    return { ses: ses, jugadores: jugadores, segs: segs, met: met, valor: valor, equipo: equipo, durSeg: durSeg };
}

// ---------- Cabecera morada de las paginas interiores ----------
function cmPfInfCabecera(doc, D, derecha) {
    doc.setFillColor.apply(doc, CMPFINF_MORADO); doc.rect(0, 0, 297, 11, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor.apply(doc, CMPFINF_ORO);
    var t = D.titulo; doc.text(t, 8, 7.2);
    var w = doc.getTextWidth(t);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(255, 255, 255);
    doc.text('  ·  ' + D.sub, 8 + w, 7.2);
    doc.text(derecha, 289, 7.2, { align: 'right' });
    doc.setTextColor.apply(doc, CMPFINF_TXT);
}

// ---------- Pagina 1: portada ----------
function cmPfInfPortada(doc, D) {
    doc.setFillColor.apply(doc, CMPFINF_MORADO); doc.rect(0, 0, 297, 210, 'F');
    // Con escudo: a la izquierda, y el texto a la derecha (como el informe de referencia). Sin escudo: todo centrado
    var hay = cmPfInfPintar(doc, D.escudo, 28, 45, 80, 105, true) > 0;
    var cx = hay ? 198 : 148.5;
    var club = (typeof clubData !== 'undefined' && clubData && clubData.name) ? String(clubData.name) : '';
    doc.setFont('helvetica', 'bold'); doc.setTextColor(255, 255, 255); doc.setFontSize(20);
    if (club) doc.text(club.toUpperCase(), cx, 48, { align: 'center' });
    doc.setTextColor.apply(doc, CMPFINF_ORO); doc.setFontSize(hay ? 48 : 54);
    doc.text('TEMPORADA', cx, 84, { align: 'center' });
    doc.text(D.temporada, cx, 106, { align: 'center' });
    doc.setFontSize(22); doc.text(D.titulo.toUpperCase(), cx, 130, { align: 'center' });
    var wt = doc.getTextWidth(D.titulo.toUpperCase());
    doc.setDrawColor.apply(doc, CMPFINF_ORO); doc.setLineWidth(0.6); doc.line(cx - wt / 2, 132.5, cx + wt / 2, 132.5);
    doc.setFont('helvetica', 'normal'); doc.setTextColor(255, 255, 255); doc.setFontSize(hay ? 11 : 13);
    doc.text(D.sub, cx, 145, { align: 'center' });
    doc.setFontSize(8); doc.text('Informe diario de sesión GPS · TopLiderCoach', 148.5, 200, { align: 'center' });
}

// ---------- Paginas 2 y 3: tabla por tarea y jugador ----------
function cmPfInfTabla(doc, D, P, porMin) {
    var met = P.met.filter(function (m) { return !(porMin && m.pico); });
    var head = ['Parte', ''].concat(P.jugadores.map(function (j) { return j.nombre.toUpperCase(); })).concat(['EQUIPO']);
    var body = [], inicio = {};
    P.segs.forEach(function (seg) {
        var dur = P.durSeg(seg);
        met.forEach(function (m, k) {
            var fila = [];
            if (k === 0) {
                inicio[body.length] = true;
                fila.push({ content: (seg === 'TOTAL' ? 'Global' : seg) + (dur ? '\n' + cmPfInfFmt(dur, seg === 'TOTAL' ? 0 : 1) + ' min' : ''), rowSpan: met.length });
            }
            fila.push(m.l + (porMin ? ' / min' : ''));
            P.jugadores.forEach(function (j) { fila.push(cmPfInfFmt(P.valor(j.id, seg, m, porMin), porMin ? 1 : m.dec)); });
            fila.push(cmPfInfFmt(P.equipo(seg, m, porMin), (porMin || !m.pico) && (porMin || m.dec === 0 && /sprints|m\/s/.test(m.l)) ? 1 : m.dec));
            body.push(fila);
        });
    });
    var nCol = head.length;
    doc.autoTable({
        startY: 15, margin: { left: 6, right: 6, top: 15, bottom: 8 },
        head: [head], body: body, theme: 'plain', rowPageBreak: 'avoid',
        styles: { font: 'helvetica', fontSize: 6, cellPadding: { top: 0.55, bottom: 0.55, left: 0.8, right: 0.8 }, halign: 'center', valign: 'middle', textColor: CMPFINF_TXT, overflow: 'linebreak' },
        headStyles: { fontSize: 5, fontStyle: 'bolditalic', valign: 'bottom', textColor: CMPFINF_TXT },
        columnStyles: { 0: { cellWidth: 25, fontStyle: 'bold', fontSize: 6.5 }, 1: { cellWidth: 23, halign: 'left', textColor: CMPFINF_GRIS } },
        didParseCell: function (h) {
            if (h.section !== 'body') return;
            // en las filas que no abren bloque, la celda "Parte" no existe y los indices se desplazan una columna
            var ultima = h.column.index === nCol - 1;
            if (h.row.index % 2 === 1 && h.column.index >= 1) h.cell.styles.fillColor = [241, 245, 249];
            if (ultima) { h.cell.styles.fillColor = [243, 232, 255]; h.cell.styles.fontStyle = 'bold'; }
        },
        didDrawCell: function (h) {
            if (h.section === 'head' || (h.section === 'body' && inicio[h.row.index])) {
                doc.setDrawColor.apply(doc, CMPFINF_GRIS); doc.setLineWidth(h.section === 'head' ? 0.2 : 0.3);
                var y = h.section === 'head' ? h.cell.y + h.cell.height : h.cell.y;
                doc.line(h.cell.x, y, h.cell.x + h.cell.width, y);
            }
        },
        didDrawPage: function () { cmPfInfCabecera(doc, D, porMin ? 'Datos por minuto' : 'Datos reales'); }
    });
}

// ---------- Pagina 4: barras por tarea y jugador ----------
function cmPfInfBarras(doc, D, P) {
    var X0 = 8, wParte = 27, wJug = 25, met = P.met;
    var cw = (297 - 16 - wParte - wJug) / met.length, rh = 2.9, xCol = X0 + wParte + wJug;
    var y = 0;
    var nueva = function () {
        doc.addPage(); cmPfInfCabecera(doc, D, 'Comparativa visual');
        doc.setFont('helvetica', 'bold'); doc.setFontSize(6.5); doc.setTextColor.apply(doc, CMPFINF_TXT);
        met.forEach(function (m, i) { doc.text(m.l, xCol + i * cw + 1, 16.5); });
        doc.setDrawColor.apply(doc, CMPFINF_GRIS); doc.setLineWidth(0.3); doc.line(X0, 18, 289, 18);
        y = 19.5;
    };
    var gmax = met.map(function (m) {
        var mx = 0; P.segs.forEach(function (s) { P.jugadores.forEach(function (j) { var v = P.valor(j.id, s, m); if (v > mx) mx = v; }); }); return mx || 1;
    });
    nueva();
    P.segs.forEach(function (seg) {
        var conDato = P.jugadores.filter(function (j) { return met.some(function (m) { return P.valor(j.id, seg, m) !== null; }); });
        var alto = (conDato.length + 1) * rh + 3;
        if (y + alto > 203) nueva();
        var rango = met.map(function (m) {
            var vs = conDato.map(function (j) { return P.valor(j.id, seg, m); }).filter(function (v) { return v !== null; });
            return vs.length ? [Math.min.apply(null, vs), Math.max.apply(null, vs)] : [0, 0];
        });
        var tono = function (v, i) { var r = rango[i]; if (!(v > 0)) return 0; return r[1] > r[0] ? Math.max(0.01, (v - r[0]) / (r[1] - r[0]) * 0.999) : 0.5; };
        doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor.apply(doc, CMPFINF_TXT);
        doc.text(doc.splitTextToSize(seg === 'TOTAL' ? 'Global' : seg, wParte - 3), X0 + (wParte - 2) / 2, y + alto / 2 - 2, { align: 'center' });
        conDato.concat([null]).forEach(function (j, n) {
            var yy = y + n * rh;
            doc.setFont('helvetica', j ? 'bolditalic' : 'bold'); doc.setFontSize(5); doc.setTextColor.apply(doc, j ? CMPFINF_TXT : CMPFINF_MORADO);
            doc.text(j ? j.nombre.toUpperCase() : 'EQUIPO', xCol - 1.5, yy + 2.1, { align: 'right' });
            met.forEach(function (m, i) {
                var v = j ? P.valor(j.id, seg, m) : P.equipo(seg, m);
                if (v === null) return;
                var w = Math.max(0, Math.min(1, v / gmax[i])) * (cw - 10);
                var c = j ? cmPfInfRampa(tono(v, i)) : CMPFINF_MORADO;
                doc.setFillColor(c[0], c[1], c[2]);
                if (w > 0.1) doc.rect(xCol + i * cw + 1, yy + 0.5, w, rh - 1, 'F');
                doc.setFont('helvetica', 'normal'); doc.setFontSize(4.8); doc.setTextColor.apply(doc, CMPFINF_TXT);
                doc.text(cmPfInfFmt(v, (m.pico || (!j && m.dec === 0 && /sprints|m\/s/.test(m.l))) ? 1 : 0), xCol + i * cw + 1.6 + w, yy + 2.1);
            });
        });
        y += alto;
        doc.setDrawColor(203, 213, 225); doc.setLineWidth(0.2); doc.line(X0, y - 1.5, 289, y - 1.5);
    });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(6); doc.setTextColor.apply(doc, CMPFINF_GRIS);
    doc.text('Largo de la barra: respecto al máximo de la sesión. Color: del que menos (verde) al que más (rojo) dentro de cada tarea. Morado: media del equipo (en velocidad máxima, el pico).', X0, 207);
}

// ---------- Datos de la semana, perfiles, fotos e historico ----------
var CMPFINF_K = [['td', 'DISTANCIA TOTAL', 0, 'Distancia', ' m'], ['hsr', '> 19 KM/H', 0, '> 19 km/h', ' m'], ['sprint', '> 24 KM/H', 0, '> 24 km/h', ' m'], ['accdec', 'ACELERACIONES + FRENADAS > 3 M/S2', 1, 'Acel. + fren. > 3 m/s2', '']];
// Segunda pagina de cada ficha: velocidad alta y aceleraciones / frenadas de mas de 4 m/s2, cada una con su objetivo
var CMPFINF_K2 = [['hsr21', '> 21 KM/H', 0, '> 21 km/h', ' m'], ['nspr', 'Nº DE SPRINTS', 1, 'Nº sprints', ''], ['acc4', 'ACELERACIONES > 4 M/S2', 1, 'Acel. > 4 m/s2', ''], ['dec4', 'FRENADAS > 4 M/S2', 1, 'Fren. > 4 m/s2', '']];
function cmPfInfVal(f, k) {
    if (k === 'td') return cmPfInfNum(f.total_distance_m);
    if (k === 'hsr') return cmPfInfNum(f.hsr_distance_m);
    if (k === 'sprint') return cmPfInfNum(f.sprint_distance_m);
    if (k === 'accdec') { var a = cmPfInfNum(f.accel_count), d = cmPfInfNum(f.decel_count); return (a === null && d === null) ? null : (a || 0) + (d || 0); }
    if (k === 'nspr') return cmPfInfNum(f.sprint_count);
    if (k === 'hsr21') return cmPfInfNum((f.extra_metrics || {}).hid21_m);
    if (k === 'acc4') return cmPfInfNum((f.extra_metrics || {}).acc_40);
    if (k === 'dec4') return cmPfInfNum((f.extra_metrics || {}).dec_40);
    return cmPfInfNum((f.extra_metrics || {})[k]);
}
async function cmPfInfTodo(crear) {
    var out = [], desde = 0, r;
    do { r = await crear().range(desde, desde + 999); out = out.concat(r.data || []); desde += 1000; } while (r.data && r.data.length === 1000 && desde < 6000);
    return out;
}
// Carga una imagen (foto de la plantilla o escudo) y la reduce para que el PDF no pese: devuelve {data, w, h, fmt} o null
function cmPfInfImagen(url, lado, png) {
    return new Promise(function (ok) {
        if (!url || !/^https?:/i.test(url)) { ok(null); return; }
        var fin = false, cerrar = function (v) { if (!fin) { fin = true; clearTimeout(t); ok(v); } };
        var t = setTimeout(function () { cerrar(null); }, 7000);
        fetch(url).then(function (r) { return r.ok ? r.blob() : null; }).then(function (b) {
            if (!b) { cerrar(null); return; }
            var u = URL.createObjectURL(b), img = new Image();
            img.onload = function () {
                try {
                    var e = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
                    var c = document.createElement('canvas');
                    c.width = Math.max(1, Math.round(img.naturalWidth * e)); c.height = Math.max(1, Math.round(img.naturalHeight * e));
                    var x = c.getContext('2d');
                    if (!png) { x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height); }
                    x.drawImage(img, 0, 0, c.width, c.height);
                    cerrar({ data: c.toDataURL(png ? 'image/png' : 'image/jpeg', 0.88), w: c.width, h: c.height, fmt: png ? 'PNG' : 'JPEG' });
                } catch (err) { cerrar(null); }
                URL.revokeObjectURL(u);
            };
            img.onerror = function () { URL.revokeObjectURL(u); cerrar(null); };
            img.src = u;
        }).catch(function () { cerrar(null); });
    });
}
// Dibuja una imagen dentro de una caja, sin deformarla. Devuelve el ancho usado (0 si no se pudo)
function cmPfInfPintar(doc, im, x, y, maxW, maxH, centrar) {
    if (!im) return 0;
    try {
        var e = Math.min(maxW / im.w, maxH / im.h), w = im.w * e, h = im.h * e;
        doc.addImage(im.data, im.fmt, centrar ? x + (maxW - w) / 2 : x, y + (maxH - h) / 2, w, h);
        return w;
    } catch (err) { return 0; }
}
// Escudo del club: Mi Club > Datos del Club
async function cmPfInfEscudo() {
    try {
        var url = (typeof clubData !== 'undefined' && clubData && clubData.logo_url) ? clubData.logo_url : null;
        if (!url) { var r = await supabaseClient.from('clubs').select('logo_url').eq('id', clubId).maybeSingle(); url = r.data ? r.data.logo_url : null; }
        return await cmPfInfImagen(url, 500, true);
    } catch (e) { return null; }
}

async function cmPfInfCargarSemana(ses, P) {
    if (typeof cmPfSesCargarObjetivos !== 'function' || typeof cmPfSesEtiquetaMD !== 'function') return null;
    var lunes = new Date(ses.session_date + 'T12:00:00'); lunes.setDate(lunes.getDate() - ((lunes.getDay() + 6) % 7));
    var mas = function (d, n) { var x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; };
    var fMin = cmPfInfIso(lunes), fMax = cmPfInfIso(mas(lunes, 6)), fHist = cmPfInfIso(mas(lunes, -35));
    var pids = P.jugadores.map(function (j) { return j.id; });
    var r = await Promise.all([
        supabaseClient.from('cm_pf_gps_sessions').select('id, session_date, session_type, title, team_id, duration_min').eq('club_id', clubId).eq('archived', false).gte('session_date', fHist).lte('session_date', fMax).order('session_date'),
        supabaseClient.from('matches').select('id, match_date, team_id, opponent').eq('club_id', clubId).gte('match_date', cmPfInfIso(mas(lunes, -8))).lte('match_date', cmPfInfIso(mas(lunes, 14))).order('match_date'),
        cmPfSesCargarObjetivos(fMin, fMax),
        supabaseClient.from('cm_pf_perfil_partido').select('*').eq('club_id', clubId),
        supabaseClient.from('club_players').select('id, photo_url, positions_main, legacy_player_id').in('id', pids)
    ]);
    var O = r[2];
    if (!O || !O.bandas) return null;
    var mio = function (x) { return !x.team_id || !ses.team_id || x.team_id === ses.team_id; };
    var entrenos = (r[0].data || []).filter(function (s) { return s.session_type !== 'match' && mio(s); });
    var semana = entrenos.filter(function (s) { return s.session_date >= fMin; });
    if (!semana.length) return null;
    var partidos = (r[1].data || []).filter(function (m) { return m.match_date && mio(m); });
    var fechasPartido = partidos.map(function (m) { return m.match_date; });

    var ids = entrenos.map(function (s) { return s.id; });
    var tot = await cmPfInfTodo(function () {
        return supabaseClient.from('cm_pf_gps_player_data')
            .select('session_id, player_id, total_distance_m, hsr_distance_m, sprint_distance_m, sprint_count, accel_count, decel_count, extra_metrics')
            .in('session_id', ids).eq('segment_name', 'TOTAL').eq('archived', false).order('session_id').order('player_id');
    });
    var porSes = {};
    tot.forEach(function (d) { if (!porSes[d.session_id]) porSes[d.session_id] = []; porSes[d.session_id].push(d); });
    var segs = await cmPfInfTodo(function () {
        return supabaseClient.from('cm_pf_gps_player_data').select('session_id, player_id, segment_name, duration_min, extra_metrics')
            .in('session_id', semana.map(function (s) { return s.id; })).neq('segment_name', 'TOTAL').eq('archived', false).order('session_id').order('player_id');
    });
    var tareas = {};
    segs.forEach(function (d) {
        if (!tareas[d.session_id]) tareas[d.session_id] = {};
        var t = tareas[d.session_id][d.segment_name] || (tareas[d.session_id][d.segment_name] = []);
        var m = cmPfInfNum((d.extra_metrics || {}).duration_exact_min) || cmPfInfNum(d.duration_min);
        if (m) t.push(m);
    });

    // Perfil de partido a 90 min: propio de cada jugador y media del equipo
    var perfil = {};
    (r[3].data || []).forEach(function (p) {
        perfil[p.player_id] = { td: cmPfInfNum(p.total_distance_90) || 0, hsr: cmPfInfNum(p.hsr_90) || 0, sprint: cmPfInfNum(p.sprint_90) || 0, accdec: (cmPfInfNum(p.accel_90) || 0) + (cmPfInfNum(p.decel_90) || 0),
            hsr21: cmPfInfNum(p.hid21_90) || 0, nspr: cmPfInfNum(p.sprint_count_90) || 0, acc4: cmPfInfNum(p.acc40_90) || 0, dec4: cmPfInfNum(p.dec40_90) || 0 };
    });
    // Referencia de equipo para lo que no da cmPfSesCargarObjetivos: media del perfil de los jugadores de la plantilla
    var refEq = {};
    ['accdec', 'hsr21', 'nspr', 'acc4', 'dec4'].forEach(function (k) {
        refEq[k] = cmPfInfMedia((r[3].data || []).filter(function (p) { return O.hub[p.player_id]; }).map(function (p) { return perfil[p.player_id][k]; }), true) || 0;
    });

    var dias = [], previos = {};
    semana.forEach(function (s) {
        var filas = porSes[s.id] || [];
        if (!filas.length) return;
        var md = cmPfSesEtiquetaMD(s.session_date, fechasPartido);
        var ref = O.refDe(s.session_date);
        var post = md === 'MD+1' || md === 'MD+2', previo = null;
        if (post) { partidos.forEach(function (m) { if (m.match_date < s.session_date) previo = m; }); if (previo) previos[previo.id] = true; }
        var tt = tareas[s.id] || {};
        dias.push({
            id: s.id, fecha: s.session_date, titulo: s.title || 'Sesión', dur: cmPfInfNum(s.duration_min), md: md, actual: s.id === ses.id,
            conPlan: !!md && md !== 'MD' && !post, post: post, previoId: previo ? previo.id : null, filas: filas,
            tareas: Object.keys(tt).map(function (n) { return { nombre: n, min: cmPfInfMedia(tt[n]) }; }),
            ref: { td: ref.td, hsr: ref.hsr, sprint: ref.sprint, accdec: ref.accdec > 0 ? ref.accdec : refEq.accdec, hsr21: ref.hsr21 > 0 ? ref.hsr21 : refEq.hsr21, nspr: ref.nspr > 0 ? ref.nspr : refEq.nspr, acc4: ref.acc4 > 0 ? ref.acc4 : refEq.acc4, dec4: ref.dec4 > 0 ? ref.dec4 : refEq.dec4 }
        });
    });
    if (!dias.length) return null;
    var minutos = {};
    if (Object.keys(previos).length) {
        try {
            var ms = await supabaseClient.from('match_player_stats').select('match_id, player_id, minutes_played').in('match_id', Object.keys(previos));
            (ms.data || []).forEach(function (x) {
                if (x.minutes_played === null || x.minutes_played === undefined) return;
                if (!minutos[x.match_id]) minutos[x.match_id] = {};
                minutos[x.match_id][x.player_id] = x.minutes_played;
            });
        } catch (e) { console.warn('[Informe] Minutos del partido anterior:', e); }
    }
    // Historico: las 6 ultimas semanas (lunes a domingo), solo entrenamientos
    var hist = [];
    for (var i = 5; i >= 0; i--) {
        var ini = mas(lunes, -7 * i), a = cmPfInfIso(ini), b = cmPfInfIso(mas(ini, 6));
        hist.push({
            etiqueta: ini.getDate() + '/' + (ini.getMonth() + 1) + ' - ' + mas(ini, 6).getDate() + '/' + (mas(ini, 6).getMonth() + 1), actual: i === 0,
            ses: entrenos.filter(function (s) { return s.session_date >= a && s.session_date <= b && (porSes[s.id] || []).length; }).map(function (s) { return porSes[s.id]; })
        });
    }
    // Fotos: las de Mi Club > Plantilla (players.photo_url); si un jugador no tiene, la de su ficha de Club Mode.
    // Si alguna no carga, la ficha sale sin foto.
    var info = {};
    (r[4].data || []).forEach(function (c) { info[c.id] = c; });
    var fotos = {};
    try {
        var legacy = pids.map(function (id) { return info[id] ? info[id].legacy_player_id : null; }).filter(function (x) { return !!x; });
        var fotoPlantilla = {};
        if (legacy.length) {
            var pl = await supabaseClient.from('players').select('id, photo_url').in('id', legacy);
            (pl.data || []).forEach(function (x) { if (x.photo_url) fotoPlantilla[x.id] = x.photo_url; });
        }
        var res = await Promise.all(pids.map(function (id) {
            var c = info[id] || {};
            return cmPfInfImagen(fotoPlantilla[c.legacy_player_id] || c.photo_url || null, 320, false);
        }));
        pids.forEach(function (id, n) { fotos[id] = res[n]; });
    } catch (e) { console.warn('[Informe] Fotos:', e); }
    return { O: O, dias: dias, lunes: lunes, partidos: partidos, perfil: perfil, minutos: minutos, hist: hist, fotos: fotos, info: info,
        hoy: dias.filter(function (d) { return d.actual; })[0] || dias[dias.length - 1] };
}

// Equipo (jug = null) o un jugador: de donde sale lo real, la referencia y el objetivo
function cmPfInfSujeto(W, jug) {
    var p = jug ? W.perfil[jug.id] : null;
    var propio = !!(p && p.td > 0);
    return {
        jug: jug, nombre: jug ? jug.nombre : 'Equipo', propio: !jug || propio,
        ref: function (d, k) { return (jug && propio && p[k] > 0) ? p[k] : (d.ref[k] || 0); },
        real: function (filas, k) {
            if (!jug) {
                var vals = filas.map(function (f) { return cmPfInfVal(f, k); });
                var sinCeros = k === 'td' || k === 'hsr' || k === 'sprint' || k === 'accdec';
                var med = cmPfInfMedia(vals, sinCeros);
                // si todos hicieron 0 (p. ej. sprint en MD-1) el dato es 0, no "sin dato"
                return (med === null && sinCeros && vals.some(function (v) { return v !== null; })) ? 0 : med;
            }
            var f = null; filas.forEach(function (x) { if (x.player_id === jug.id) f = x; });
            return f ? cmPfInfVal(f, k) : null;
        },
        grupo: function (d) {
            if (!jug || !d.post || !d.previoId) return null;
            var mn = (W.minutos[d.previoId] || {})[W.O.hub[jug.id] || jug.id];
            if (mn === undefined) return null;
            return mn >= W.O.minRec ? 'R' : 'C';
        },
        banda: function (d, k) {
            if (d.conPlan) return W.O.bandaDia(d.fecha, d.md, k);
            var g = this.grupo(d);
            return g ? W.O.bandaPost(d.fecha, g, k) : null;
        }
    };
}
function cmPfInfEstado(pct, banda, tol) {
    if (pct >= banda[0] && pct <= banda[1]) return 'ok';
    return (pct >= banda[0] - tol && pct <= banda[1] + tol) ? 'ambar' : 'rojo';
}
var CMPFINF_FILL = { ok: [214, 240, 205], ambar: [253, 235, 190], rojo: [250, 210, 210] };

// ---------- Pagina de analisis: equipo o jugador, real contra plan en la semana ----------
function cmPfInfAnalisis(doc, D, W, S, K, pag) {
    K = K || CMPFINF_K;
    doc.addPage(); cmPfInfCabecera(doc, D, (S.jug ? 'Ficha del jugador' : 'Equipo') + (pag === 2 ? ' · velocidad alta y aceleraciones (2 de 2)' : ' · real contra plan (1 de 2)'));
    var O = W.O, dias = W.dias, hoy = W.hoy, x0 = 8;
    if (S.jug) { var wf = cmPfInfPintar(doc, W.fotos[S.jug.id], 8, 12.5, 16, 14.5, false); if (wf) x0 = 8 + wf + 3; }
    else { var we = cmPfInfPintar(doc, D.escudo, 8, 12.5, 14, 14.5, false); if (we) x0 = 8 + we + 3; }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor.apply(doc, CMPFINF_TXT);
    doc.text(S.nombre.toUpperCase(), x0, 19.5);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); doc.setTextColor.apply(doc, CMPFINF_GRIS);
    var pos = S.jug && W.info[S.jug.id] && W.info[S.jug.id].positions_main ? (W.info[S.jug.id].positions_main[0] || '') : '';
    pos = pos.replace(/_/g, ' '); pos = pos.charAt(0).toUpperCase() + pos.slice(1);
    doc.text(S.jug ? ((pos ? pos + ' · ' : '') + (S.propio ? '100% = su partido medio a 90 min' : 'Sin perfil de partido propio: 100% = partido medio del equipo')) : '100% = partido medio del equipo a 90 min', x0, 24);
    K.forEach(function (b, i) {
        var x = 128 + i * 46;
        doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); doc.setTextColor.apply(doc, CMPFINF_GRIS); doc.text(b[3], x, 18, { align: 'center' });
        doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor.apply(doc, CMPFINF_TXT); doc.text((S.ref(hoy, b[0]) > 0 ? cmPfInfFmt(S.ref(hoy, b[0]), b[2]) + b[4] : '-'), x, 23, { align: 'center' });
    });
    doc.setDrawColor(203, 213, 225); doc.setLineWidth(0.2); doc.line(8, 28, 289, 28);

    var cab = [''].concat(dias.map(function (d) {
        var g = S.grupo(d);
        return cmPfInfDiaCorto(d.fecha) + (d.md ? '\n' + d.md + (g ? (g === 'R' ? ' recup.' : ' comp.') : '') : '');
    })).concat(['Total']);
    var estilo = { font: 'helvetica', fontSize: 6.5, cellPadding: 1, halign: 'center', valign: 'middle', textColor: CMPFINF_TXT, lineColor: [203, 213, 225], lineWidth: 0.15 };
    var estiloCab = { fillColor: [255, 255, 255], textColor: CMPFINF_TXT, fontStyle: 'bold', fontSize: 6.5 };
    var yFin = 0, yFila2 = 0;
    K.forEach(function (b, bi) {
        var k = b[0], dec = b[2];
        var F = { pr: ['% real'], re: ['Real'], pp: ['% plan'], pl: ['Plan (centro del objetivo)'], ob: ['Objetivo (mín - máx)'], dp: ['Dif. %'], di: ['Dif.'], da: ['Dif. acumulada'] };
        var acum = 0, tRe = 0, tPr = 0, tPl = 0, tPp = 0, estado = {}, hayPlan = false;
        dias.forEach(function (d, i) {
            var v = S.real(d.filas, k), ref = S.ref(d, k);
            if (v === null) { F.re.push('-'); F.pr.push('-'); F.pp.push('sin dato'); ['pl', 'ob', 'dp', 'di', 'da'].forEach(function (x) { F[x].push(''); }); return; }
            var pr = ref > 0 ? v / ref : null;
            tRe += v; if (pr !== null) tPr += pr;
            F.re.push(cmPfInfFmt(v, dec)); F.pr.push(pr === null ? '-' : cmPfInfFmt(pr, 2));
            var banda = ref > 0 ? S.banda(d, k) : null;
            if (banda) {
                hayPlan = true;
                var c = (banda[0] + banda[1]) / 200, plan = c * ref;
                acum += v - plan; tPl += plan; tPp += c;
                F.pp.push(cmPfInfFmt(c, 2)); F.pl.push(cmPfInfFmt(plan, dec));
                F.ob.push(cmPfInfFmt(banda[0] / 100 * ref, dec) + ' - ' + cmPfInfFmt(banda[1] / 100 * ref, dec));
                F.dp.push(cmPfInfFmt(pr - c, 2)); F.di.push(cmPfInfFmt(v - plan, dec)); F.da.push(cmPfInfFmt(acum, dec));
                estado[i + 1] = cmPfInfEstado(pr * 100, banda, O.tol);
            } else {
                F.pp.push(d.post ? (S.jug ? 'sin minutos' : 'post-partido') : 'sin objetivo'); ['pl', 'ob', 'dp', 'di', 'da'].forEach(function (x) { F[x].push(''); });
            }
        });
        F.pr.push(cmPfInfFmt(tPr, 2)); F.re.push(cmPfInfFmt(tRe, dec));
        F.pp.push(hayPlan ? cmPfInfFmt(tPp, 2) : ''); F.pl.push(hayPlan ? cmPfInfFmt(tPl, dec) : '');
        F.ob.push(''); F.dp.push(''); F.di.push(''); F.da.push(hayPlan ? cmPfInfFmt(acum, dec) : '');
        var izq = bi % 2 === 0;
        if (bi === 2) yFila2 = yFin + 9;
        var y0 = bi < 2 ? 35 : yFila2, xL = izq ? 8 : 152.5;
        doc.setFont('helvetica', 'italic'); doc.setFontSize(8); doc.setTextColor.apply(doc, CMPFINF_TXT);
        doc.text('ANÁLISIS DEL MICROCICLO · ' + b[1], xL + 68.25, y0 - 1.8, { align: 'center' });
        doc.autoTable({
            startY: y0, margin: { left: xL, right: izq ? 152.5 : 8 }, tableWidth: 136.5, pageBreak: 'avoid',
            head: [cab], body: ['pr', 're', 'pp', 'pl', 'ob', 'dp', 'di', 'da'].map(function (x) { return F[x]; }), theme: 'grid',
            styles: estilo, headStyles: estiloCab, columnStyles: { 0: { halign: 'left', fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 34 } },
            didParseCell: function (h) {
                var i = h.column.index;
                if (i >= 1 && i <= dias.length && dias[i - 1].actual) h.cell.styles.fillColor = [250, 245, 255];
                if (h.section === 'body' && h.row.index === 6 && estado[i]) { h.cell.styles.fillColor = CMPFINF_FILL[estado[i]]; h.cell.styles.fontStyle = 'bold'; }
                if (h.section === 'body' && h.row.index === 2 && isNaN(parseFloat(h.cell.raw))) h.cell.styles.textColor = CMPFINF_GRIS;
                if (i === dias.length + 1) h.cell.styles.fontStyle = 'bold';
            }
        });
        yFin = Math.max(yFin, doc.lastAutoTable.finalY);
    });

    var y = yFin + 9;
    if (y < 172) {
        // Izquierda: historico de las 6 ultimas semanas (suma de entrenamientos en "partidos")
        doc.setFont('helvetica', 'italic'); doc.setFontSize(8); doc.setTextColor.apply(doc, CMPFINF_TXT);
        doc.text('CARGA SEMANAL DE ENTRENAMIENTOS (1,00 = UN PARTIDO)', 76.25, y - 1.8, { align: 'center' });
        var cuerpoH = K.map(function (b) {
            return [b[3]].concat(W.hist.map(function (w) {
                var suma = 0, n = 0;
                w.ses.forEach(function (filas) { var v = S.real(filas, b[0]); if (v !== null) { suma += v; n++; } });
                var ref = S.ref(hoy, b[0]);
                return (n && ref > 0) ? suma / ref : null;
            }));
        });
        var maxH = cuerpoH.map(function (f) { return Math.max.apply(null, f.slice(1).map(function (v) { return v || 0; })) || 1; });
        cuerpoH.push(['Sesiones con dato'].concat(W.hist.map(function (w) { return w.ses.filter(function (filas) { return S.real(filas, 'td') !== null; }).length; })));
        doc.autoTable({
            startY: y, margin: { left: 8, right: 152.5 }, tableWidth: 136.5, pageBreak: 'avoid',
            head: [['Semana'].concat(W.hist.map(function (w) { return w.etiqueta; }))],
            body: cuerpoH.map(function (f, fi) { return f.map(function (v, i) { return i === 0 ? v : (fi === 4 ? String(v) : (v === null ? '-' : cmPfInfFmt(v, 2))); }); }),
            theme: 'grid', styles: estilo, headStyles: estiloCab, columnStyles: { 0: { halign: 'left', fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 34 } },
            didParseCell: function (h) {
                if (h.section !== 'body' || h.column.index === 0 || h.row.index > 3) return;
                var v = cuerpoH[h.row.index][h.column.index];
                if (v) { var t = Math.min(1, v / maxH[h.row.index]); h.cell.styles.fillColor = [Math.round(255 - t * 70), Math.round(255 - t * 110), Math.round(255 - t * 30)]; }
                if (W.hist[h.column.index - 1].actual) h.cell.styles.fontStyle = 'bold';
            }
        });
    }
    doc.setFont('helvetica', 'normal'); doc.setFontSize(6); doc.setTextColor.apply(doc, CMPFINF_GRIS);
    doc.text('Fila "Dif.": verde = dentro del objetivo del día; ámbar = hasta ' + O.tol + ' puntos fuera; rojo = más allá. Plan = centro del objetivo de Periodización (botón Objetivos). En morado claro, la sesión de este informe.', 8, 203);
    doc.text(S.jug ? 'Día post-partido: objetivo de recuperación si jugó ' + O.minRec + ' min o más y de compensación si jugó menos; "sin minutos" si el partido anterior no tiene los minutos cargados.'
        : 'Los datos reales son la media del equipo. El día post-partido no lleva plan de equipo: unos recuperan y otros compensan (se ve en la ficha de cada jugador).', 8, 206.5);
}

// ---------- Hoja semanal: contenidos, plan y real de cada dia ----------
function cmPfInfHoja(doc, D, W, K, pag) {
    K = K || CMPFINF_K;
    doc.addPage(); cmPfInfCabecera(doc, D, 'Hoja semanal · plan y real del equipo' + (pag ? ' (' + pag + ' de 2)' : ''));
    var S = cmPfInfSujeto(W, null), O = W.O;
    var nombres = ['LUNES', 'MARTES', 'MIÉRCOLES', 'JUEVES', 'VIERNES', 'SÁBADO', 'DOMINGO'];
    var cols = [];
    for (var i = 0; i < 7; i++) {
        var f = new Date(W.lunes.getTime()); f.setDate(f.getDate() + i);
        var iso = cmPfInfIso(f), dia = null, par = null;
        W.dias.forEach(function (d) { if (d.fecha === iso) dia = d; });
        W.partidos.forEach(function (m) { if (m.match_date === iso) par = m; });
        cols.push({ nombre: nombres[i], iso: iso, txt: ('0' + f.getDate()).slice(-2) + '/' + ('0' + (f.getMonth() + 1)).slice(-2) + '/' + f.getFullYear(), dia: dia, partido: par });
    }
    var estado = {}, tot = {};
    var body = [
        ['FECHA'].concat(cols.map(function (c) { return c.txt; })).concat(['']),
        ['SESIÓN'].concat(cols.map(function (c) { return c.partido ? 'PARTIDO' + (c.partido.opponent ? '\n' + c.partido.opponent : '') : (c.dia ? c.dia.titulo + (c.dia.md ? '\n' + c.dia.md : '') : 'Sin sesión con GPS'); })).concat(['']),
        ['CONTENIDOS\n(tareas medidas)'].concat(cols.map(function (c) { return c.dia ? (c.dia.tareas.length ? c.dia.tareas.map(function (t) { return t.nombre + (t.min ? ' ' + Math.round(t.min) + "'" : ''); }).join('\n') : 'Tareas sin cortar') : ''; })).concat(['']),
        ['TIEMPO TOTAL'].concat(cols.map(function (c) { return c.dia && c.dia.dur ? Math.round(c.dia.dur) + ' min' : ''; })).concat([String(Math.round(cols.reduce(function (a, c) { return a + (c.dia && c.dia.dur ? c.dia.dur : 0); }, 0))) + ' min'])
    ];
    K.forEach(function (b) {
        var k = b[0], dec = b[2], tPl = 0, tPp = 0, tRe = 0, tPr = 0;
        var plan = [b[3] + '\nPLAN'], real = [b[3] + '\nREAL'];
        cols.forEach(function (c, i) {
            if (!c.dia) { plan.push(''); real.push(''); return; }
            var v = S.real(c.dia.filas, k), ref = S.ref(c.dia, k), banda = ref > 0 ? S.banda(c.dia, k) : null;
            if (banda) { var ce = (banda[0] + banda[1]) / 200; tPl += ce * ref; tPp += ce; plan.push(cmPfInfFmt(ce * ref, dec) + b[4] + '\n' + cmPfInfFmt(ce, 2)); }
            else plan.push(c.dia.post ? 'post-partido' : 'sin objetivo');
            if (v !== null) {
                tRe += v; if (ref > 0) tPr += v / ref;
                real.push(cmPfInfFmt(v, dec) + b[4] + (ref > 0 ? '\n' + cmPfInfFmt(v / ref, 2) : ''));
                if (banda) estado[(body.length + 1) + '|' + (i + 1)] = cmPfInfEstado(v / ref * 100, banda, O.tol);
            } else real.push('-');
        });
        plan.push(tPl ? cmPfInfFmt(tPl, dec) + b[4] + '\n' + cmPfInfFmt(tPp, 2) : ''); real.push(cmPfInfFmt(tRe, dec) + b[4] + '\n' + cmPfInfFmt(tPr, 2));
        body.push(plan); body.push(real);
    });
    doc.autoTable({
        startY: 15, margin: { left: 8, right: 8, top: 15, bottom: 10 },
        head: [['SEMANA'].concat(cols.map(function (c) { return c.nombre; })).concat(['TOTAL'])], body: body, theme: 'grid',
        styles: { font: 'helvetica', fontSize: 7, cellPadding: 1.3, halign: 'center', valign: 'middle', textColor: CMPFINF_TXT, lineColor: [120, 120, 120], lineWidth: 0.2, overflow: 'linebreak' },
        headStyles: { fillColor: CMPFINF_MORADO, textColor: [255, 255, 255], fontStyle: 'bolditalic', fontSize: 8.5 },
        columnStyles: { 0: { cellWidth: 34, fillColor: [201, 76, 224], textColor: [255, 255, 255], fontStyle: 'bold' }, 8: { cellWidth: 26, fontStyle: 'bold' } },
        didParseCell: function (h) {
            if (h.section !== 'body') return;
            var i = h.column.index, fila = h.row.index;
            if (fila === 0 && i >= 1 && i <= 7) h.cell.styles.fillColor = cols[i - 1].dia ? [112, 173, 71] : (cols[i - 1].partido ? [107, 47, 160] : [237, 125, 49]);
            if (fila === 0 && i >= 1 && i <= 7) { h.cell.styles.textColor = [255, 255, 255]; h.cell.styles.fontStyle = 'bold'; }
            if (fila === 1 && i >= 1 && i <= 7) h.cell.styles.fontStyle = 'bold';
            if (fila >= 4 && (fila - 4) % 2 === 0 && i >= 1) { h.cell.styles.textColor = CMPFINF_GRIS; }
            if (fila >= 4 && (fila - 4) % 2 === 1 && i >= 1) h.cell.styles.fontStyle = 'bold';
            if (estado[fila + '|' + i]) h.cell.styles.fillColor = CMPFINF_FILL[estado[fila + '|' + i]];
            if (i >= 1 && i <= 7 && cols[i - 1].dia && cols[i - 1].dia.actual && fila === 1) h.cell.styles.fillColor = [250, 245, 255];
        }
    });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(6); doc.setTextColor.apply(doc, CMPFINF_GRIS);
    doc.text('En cada casilla: metros (o acciones) y, debajo, la proporción sobre el partido medio del equipo a 90 min. Plan = centro del objetivo del día. Real en verde, ámbar o rojo según quede dentro o fuera del objetivo. Contenidos: tareas cortadas en el GPS, con sus minutos.', 8, 205);
}

// ---------- Boton ----------
async function cmPfInformeSesion() {
    var aviso = function (t, tipo) { if (typeof showToast === 'function') showToast(t, tipo); };
    if (!window.jspdf || !window.jspdf.jsPDF) { aviso('jsPDF no está disponible', 'error'); return; }
    if (typeof cmPfSes2 === 'undefined' || !cmPfSes2.ses) { aviso('Abre primero una sesión', 'warning'); return; }
    try {
        aviso('Preparando el informe...');
        var P = cmPfInfPreparar(), ses = P.ses;
        if (!P.jugadores.length) { aviso('La sesión no tiene datos GPS', 'warning'); return; }
        var W = null;
        if (ses.session_type !== 'match') { try { W = await cmPfInfCargarSemana(ses, P); } catch (e) { console.warn('[Informe] Semana no disponible:', e); } }
        var d = new Date(ses.session_date + 'T12:00:00');
        var a0 = d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1;
        var hoy = W ? W.hoy : null;
        var D = {
            titulo: ses.title || (ses.opponent ? 'vs ' + ses.opponent : (ses.session_type === 'match' ? 'Partido' : 'Sesión')),
            temporada: a0 + '-' + (a0 + 1),
            sub: cmPfInfFechaLarga(ses.session_date) + (hoy && hoy.actual && hoy.md ? ' · ' + hoy.md : '') + (ses.duration_min ? ' · ' + ses.duration_min + ' min' : '') + ' · ' + P.jugadores.length + ' jugadores'
        };
        D.escudo = await cmPfInfEscudo();
        var doc = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
        cmPfInfPortada(doc, D);
        doc.addPage(); cmPfInfTabla(doc, D, P, false);
        doc.addPage(); cmPfInfTabla(doc, D, P, true);
        cmPfInfBarras(doc, D, P);
        if (W) {
            // Segunda pagina solo si el GPS trae alguno de esos datos
            var hayK2 = W.dias.some(function (d) { return d.filas.some(function (f) { return CMPFINF_K2.some(function (b) { return b[0] !== 'nspr' && cmPfInfVal(f, b[0]) !== null; }); }); });
            var fichas = function (S) { cmPfInfAnalisis(doc, D, W, S, CMPFINF_K, 1); if (hayK2) cmPfInfAnalisis(doc, D, W, S, CMPFINF_K2, 2); };
            fichas(cmPfInfSujeto(W, null));
            P.jugadores.forEach(function (j) { fichas(cmPfInfSujeto(W, j)); });
            cmPfInfHoja(doc, D, W, CMPFINF_K, hayK2 ? 1 : 0);
            if (hayK2) cmPfInfHoja(doc, D, W, CMPFINF_K2, 2);
        }
        var n = doc.internal.getNumberOfPages();
        for (var i = 2; i <= n; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(6); doc.setTextColor.apply(doc, CMPFINF_GRIS); doc.text(i + ' / ' + n, 289, 207, { align: 'right' }); }
        var nombre = typeof cmPfSes2NombreArchivo === 'function' ? cmPfSes2NombreArchivo('pdf').replace(/^gps_/, 'informe_') : 'informe_' + ses.session_date + '.pdf';
        doc.save(nombre);
        aviso(W || ses.session_type === 'match' ? 'Informe descargado' : 'Informe descargado (sin las páginas de plan: no hay objetivos para esta semana)');
    } catch (e) {
        console.error('[Informe] Error:', e);
        aviso('No se pudo generar el informe: ' + (e.message || e), 'error');
    }
}

console.log('[PrepFisica] cm-pf-informe.js v6 cargado (informe diario de sesion en PDF)');
