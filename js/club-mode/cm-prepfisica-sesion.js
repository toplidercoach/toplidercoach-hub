// ========== CM-PREPFISICA-SESION.JS (v4) - Informe de sesion GPS mejorado ==========
// Sobrescribe cmPfRenderSesionCompleta (misma firma, mismos datos). Incluye:
// - Vista TABLA: metricas relativas, %Vmax individual (sesiones anteriores),
//   ordenacion, coloreado por desviacion, chips de destacados y alertas.
// - Vista GRAFICAS (Chart.js): barras por metrica, zonas apiladas, radar.
// - v3: comparacion de cada jugador con SU media de las ultimas 4 semanas
//   (mismo tipo de sesion), interruptor "vs 4 sem" en la tabla, alertas de
//   picos de carga (+30% sobre su media) y filas de media por posicion.
// - v4: exportacion del informe a PDF (jsPDF + autoTable, sin emojis) y a CSV
//   compatible con Excel es-ES (separador ';', decimales con coma, BOM).
// - v5: columnas segun la marca del GPS. Las sesiones importadas de SoccerLab muestran sus
//   propias columnas (HI>25, ACC/DEC>2, P.Load, pulso, TRIMP) en tabla, graficas, PDF y CSV.
//   El resto de sesiones se ve exactamente igual que antes.
// - v6: porteros con otro GPS (UBIKO). Sus datos se meten a mano desde el boton "+ Porteros" con los
//   mismos campos que da la plataforma de UBIKO, se muestran en una tabla aparte y no entran en las
//   medias ni en los colores de los jugadores de campo. La ventana de sesion de la ficha del jugador
//   (pestana GPS) usa las etiquetas de su marca y ensena lo que esa marca trae de mas.
// - v7: SoccerLab: "Min" es la duracion de la sesion (antes, tiempo activo) y el numero de sprints se
//   oculta si el archivo no lo trae (el Excel de sesion de SoccerLab no lo incluye).
// No modifica cm-prepfisica.js. Cargar DESPUES de cm-prepfisica.js.

var cmPfSes2 = {
    ses: null, allData: [], playerMap: {}, segmentos: [],
    segmento: 'TOTAL',
    vista: 'tabla',            // 'tabla' | 'graficas'
    metrica: 'td',
    jugadorRadar: null,
    sortCol: 'td', sortDir: -1,
    vmaxRef: {},               // player_id -> vmax historica (sesiones anteriores)
    refsCargadas: false,
    vsHist: false,             // interruptor comparacion 4 semanas
    hist: {},                  // player_id -> {n, td, mmin, hsr, hsrmin, spr, nspr, vmax, acc, dec}
    histCargado: false,
        charts: [],
    rpe: {},                   // player_id (club_players) -> {rpe, min}
       rpeCargado: false,
    puente: {},                // club_players.id -> players.id
    base: {},                  // player_id -> {n, media, sd} de UA/km en entrenos de 28 dias
    baseCargado: false
};

// ---------- RPE de la sesion (asistencia_sesiones / asistencia_partidos, cruce por fecha) ----------
function cmPfSes2Norm(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
}
async function cmPfSes2CargarRpe() {
    try {
        var ses = cmPfSes2.ses;
        var pids = [];
        cmPfSes2.allData.forEach(function (d) { if (pids.indexOf(d.player_id) === -1) pids.push(d.player_id); });
        var esPartido = ses.session_type === 'match';
        var asis = [];
        if (esPartido) {
            var mr = await supabaseClient.from('matches').select('id').eq('club_id', clubId).eq('match_date', ses.session_date);
            var mids = (mr.data || []).map(function (m) { return m.id; });
            if (mids.length) {
                var ar = await supabaseClient.from('asistencia_partidos').select('jugador_id, asistio, rpe, duracion_real').in('partido_id', mids);
                (ar.data || []).forEach(function (a) { a.dur_ses = 90; asis.push(a); });
            }
        } else {
            var tr = await supabaseClient.from('training_sessions').select('id, duration_minutes').eq('club_id', clubId).eq('session_date', ses.session_date);
            var tsMap = {};
            (tr.data || []).forEach(function (t) { tsMap[t.id] = t.duration_minutes; });
            var tids = Object.keys(tsMap);
            if (tids.length) {
                var as = await supabaseClient.from('asistencia_sesiones').select('sesion_id, jugador_id, asistio, rpe, duracion_real').in('sesion_id', tids);
                (as.data || []).forEach(function (a) { a.dur_ses = tsMap[a.sesion_id] || null; asis.push(a); });
            }
        }
        cmPfSes2.rpeCargado = true;
        if (!asis.length) { cmPfSes2Render(); return; }

        // Puente club_players -> players (legacy_player_id, respaldo por nombre)
        var cp = await supabaseClient.from('club_players').select('id, name, legacy_player_id').in('id', pids);
        var jugIds = [];
        asis.forEach(function (a) { if (jugIds.indexOf(a.jugador_id) === -1) jugIds.push(a.jugador_id); });
        var pr = await supabaseClient.from('players').select('id, name').in('id', jugIds);
        var porNombre = {};
        (pr.data || []).forEach(function (p) { porNombre[cmPfSes2Norm(p.name)] = p.id; });
                         var puente = cmPfSes2.puente = {};   // club_players.id -> players.id
        (cp.data || []).forEach(function (c) {
            puente[c.id] = c.legacy_player_id || porNombre[cmPfSes2Norm(c.name)] || null;
        });
        var porJugador = {};
        asis.forEach(function (a) {
            if (!a.asistio || a.rpe === null || a.rpe === undefined) return;
            porJugador[a.jugador_id] = { rpe: parseFloat(a.rpe), min: a.duracion_real || a.dur_ses || null };
        });
        cmPfSes2.rpe = {};
        pids.forEach(function (pid) {
            var pj = puente[pid];
            if (pj && porJugador[pj]) cmPfSes2.rpe[pid] = porJugador[pj];
        });
        cmPfSes2Render();
        cmPfSes2CargarBaseRpe();
    } catch (e) { cmPfSes2.rpeCargado = true; console.warn('[PrepFisica] RPE no disponible:', e); }
}

// ---------- Linea base individual de UA/km (entrenos con GPS + RPE, 28 dias previos) ----------
async function cmPfSes2CargarBaseRpe() {
    try {
        var ses = cmPfSes2.ses;
        if (ses.session_type === 'match') { cmPfSes2.baseCargado = true; return; }
        var pids = Object.keys(cmPfSes2.puente);
        if (!pids.length) { cmPfSes2.baseCargado = true; return; }
        var d0 = new Date(ses.session_date + 'T12:00:00');
        d0.setDate(d0.getDate() - 28);
        var desde = d0.getFullYear() + '-' + ('0' + (d0.getMonth() + 1)).slice(-2) + '-' + ('0' + d0.getDate()).slice(-2);

        var gs = await supabaseClient.from('cm_pf_gps_sessions').select('id, session_date')
            .eq('club_id', clubId).eq('session_type', 'training').gte('session_date', desde).lt('session_date', ses.session_date);
        var fechaGps = {};
        (gs.data || []).forEach(function (s) { fechaGps[s.id] = s.session_date; });
        var sids = Object.keys(fechaGps);
        if (!sids.length) { cmPfSes2.baseCargado = true; cmPfSes2Render(); return; }

        var gd = await supabaseClient.from('cm_pf_gps_player_data').select('player_id, session_id, total_distance_m, duration_min')
            .in('session_id', sids).in('player_id', pids).eq('segment_name', 'TOTAL').eq('archived', false);
        var ts = await supabaseClient.from('training_sessions').select('id, session_date, duration_minutes')
            .eq('club_id', clubId).gte('session_date', desde).lt('session_date', ses.session_date);
        var tsInfo = {};
        (ts.data || []).forEach(function (t) { tsInfo[t.id] = t; });
        var tids = Object.keys(tsInfo);
        var rpePorFechaJug = {};   // fecha|players.id -> {rpe, durReal, durSes}
        if (tids.length) {
            var as = await supabaseClient.from('asistencia_sesiones').select('sesion_id, jugador_id, asistio, rpe, duracion_real').in('sesion_id', tids);
            (as.data || []).forEach(function (a) {
                if (!a.asistio || a.rpe === null || a.rpe === undefined) return;
                var t = tsInfo[a.sesion_id];
                if (!t) return;
                rpePorFechaJug[t.session_date + '|' + a.jugador_id] = { rpe: parseFloat(a.rpe), durReal: a.duracion_real || null, durSes: t.duration_minutes || null };
            });
        }
        var acum = {};
        (gd.data || []).forEach(function (g) {
            var pj = cmPfSes2.puente[g.player_id];
            var td = g.total_distance_m !== null ? parseFloat(g.total_distance_m) : null;
            if (!pj || !td) return;
            var r = rpePorFechaJug[fechaGps[g.session_id] + '|' + pj];
            if (!r) return;
            var min = r.durReal || (g.duration_min ? parseFloat(g.duration_min) : null) || r.durSes;
            if (!min) return;
            var uakm = (r.rpe * min) / (td / 1000);
            if (!acum[g.player_id]) acum[g.player_id] = [];
            acum[g.player_id].push(uakm);
        });
        cmPfSes2.base = {};
        Object.keys(acum).forEach(function (pid) {
            var v = acum[pid];
            var media = v.reduce(function (a, b) { return a + b; }, 0) / v.length;
            var sd = Math.sqrt(v.reduce(function (a, b) { return a + Math.pow(b - media, 2); }, 0) / v.length);
            cmPfSes2.base[pid] = { n: v.length, media: media, sd: sd };
        });
        cmPfSes2.baseCargado = true;
        cmPfSes2Render();
    } catch (e) { cmPfSes2.baseCargado = true; console.warn('[PrepFisica] Linea base UA/km:', e); }
}

// ---------- Estado interna/externa de un jugador ----------
// Devuelve {tipo:'fatiga'|'sobrado'|'ok'|null, ind:true|false, txt}
function cmPfSes2EstadoIE(f, stats) {
    if (f.srpekm === null || f.srpekm === undefined) return { tipo: null };
    var b = cmPfSes2.base[f.pid];
    if (b && b.n >= 3) {
        var sd = Math.max(b.sd, b.media * 0.08);
        var z = (f.srpekm - b.media) / sd;
        var pct = Math.round((f.srpekm / b.media - 1) * 100);
        var txt = 'UA/km hoy ' + (Math.round(f.srpekm * 10) / 10) + ' vs su media ' + (Math.round(b.media * 10) / 10) + ' (' + (pct >= 0 ? '+' : '') + pct + '%, ' + b.n + ' sesiones)';
        return { tipo: z >= 1 ? 'fatiga' : (z <= -1 ? 'sobrado' : 'ok'), ind: true, pct: pct, txt: txt };
    }
    var s = stats && stats['srpekm'];
    if (!s || !(s.sd > 0)) return { tipo: null };
    var zg = (f.srpekm - s.media) / s.sd;
    return { tipo: zg >= 0.75 ? 'fatiga' : (zg <= -0.75 ? 'sobrado' : 'ok'), ind: false, pct: null,
        txt: 'Provisional: comparado con el grupo de hoy (aun sin linea base propia, minimo 3 entrenos con RPE y GPS en 28 dias)' };
}
function cmPfSes2CeldaIE(f, stats) {
    var e = cmPfSes2EstadoIE(f, stats);
    if (!e.tipo) return '<td style="text-align:center;color:#475569">-</td>';
    var ic = { fatiga: ['&#9888;', '#f87171', 'Posible fatiga: le costo mas de lo normal para lo que corrio'],
               sobrado: ['&#9889;', '#60a5fa', 'Va sobrado: corrio lo suyo y lo percibio facil (o infravalora el RPE)'],
               ok: ['&#10003;', '#4ade80', 'Carga interna y externa concuerdan'] }[e.tipo];
    return '<td style="text-align:center;font-size:15px;color:' + ic[1] + ';opacity:' + (e.ind ? '1' : '.45') + ';cursor:help" title="' + ic[2] + '. ' + e.txt + '">' + ic[0] + '</td>';
}
function cmPfSes2Noop() {
}

// ---------- Sincronizar minutos GPS -> asistencia_sesiones.duracion_real ----------
async function cmPfSes2SincronizarMinutos(sessionId, silencioso) {
    try {
        var sr = await supabaseClient.from('cm_pf_gps_sessions').select('id, session_date, session_type').eq('id', sessionId).single();
        var ses = sr.data;
        if (!ses) return;
        if (ses.session_type === 'match') { if (!silencioso) showToast('En partidos los minutos van por las estadisticas del partido'); return; }

        var tr = await supabaseClient.from('training_sessions').select('id').eq('club_id', clubId).eq('session_date', ses.session_date);
        var tids = (tr.data || []).map(function (t) { return t.id; });
        if (!tids.length) { if (!silencioso) showToast('No hay sesion del planificador el ' + cmPfFormatFecha(ses.session_date), 'warning'); return; }

        var gr = await supabaseClient.from('cm_pf_gps_player_data').select('player_id, duration_min')
            .eq('session_id', sessionId).eq('segment_name', 'TOTAL').eq('archived', false).not('duration_min', 'is', null);
        var gps = gr.data || [];
        if (!gps.length) return;
        var pids = gps.map(function (g) { return g.player_id; });

        var cp = await supabaseClient.from('club_players').select('id, name, legacy_player_id').in('id', pids);
        var ar = await supabaseClient.from('asistencia_sesiones').select('sesion_id, jugador_id, duracion_real').in('sesion_id', tids);
        var asis = ar.data || [];
        var jugIds = [];
        asis.forEach(function (a) { if (jugIds.indexOf(a.jugador_id) === -1) jugIds.push(a.jugador_id); });
        var porNombre = {};
        if (jugIds.length) {
            var pr = await supabaseClient.from('players').select('id, name').in('id', jugIds);
            (pr.data || []).forEach(function (p) { porNombre[cmPfSes2Norm(p.name)] = p.id; });
        }
        var puente = {};
        (cp.data || []).forEach(function (c) { puente[c.id] = c.legacy_player_id || porNombre[cmPfSes2Norm(c.name)] || null; });

        var actualizados = 0, sinFicha = 0, iguales = 0;
        for (var i = 0; i < gps.length; i++) {
            var pj = puente[gps[i].player_id];
            var min = Math.round(parseFloat(gps[i].duration_min));
            if (!pj || !min) { sinFicha++; continue; }
            var fila = null;
            asis.forEach(function (a) { if (a.jugador_id === pj) fila = a; });
            if (!fila) { sinFicha++; continue; }
            if (fila.duracion_real === min) { iguales++; continue; }
            var up = await supabaseClient.from('asistencia_sesiones').update({ duracion_real: min })
                .eq('sesion_id', fila.sesion_id).eq('jugador_id', pj);
            if (!up.error) actualizados++;
        }
        if (!silencioso || actualizados > 0) {
            showToast('Minutos GPS -> asistencia: ' + actualizados + ' actualizados' + (iguales ? ', ' + iguales + ' ya estaban' : '') + (sinFicha ? ', ' + sinFicha + ' sin ficha de asistencia aun' : ''));
        }
        if (!silencioso && typeof cmPfSes2CargarRpe === 'function' && cmPfSes2.ses && cmPfSes2.ses.id === sessionId) cmPfSes2CargarRpe();
    } catch (e) { console.warn('[PrepFisica] Sincronizar minutos:', e); if (!silencioso) showToast('Error sincronizando minutos', 'error'); }
}

var CMPFSES2_HISTKEYS = ['td', 'mmin', 'hsr', 'hsrmin', 'spr', 'nspr', 'vmax', 'acc', 'dec'];

// ---------- Override del render ----------
(function () {
    var intentos = 0;
    var t = setInterval(function () {
        intentos++;
        if (typeof cmPfRenderSesionCompleta === 'function' || intentos > 600) {
            clearInterval(t);
            if (typeof cmPfRenderSesionCompleta === 'function') {
                cmPfRenderSesionCompleta = function (ses, allData, playerMap, segmentos) {
                    cmPfSes2.ses = ses;
                    cmPfSes2.allData = allData;
                    cmPfSes2.playerMap = playerMap;
                    cmPfSes2.segmentos = segmentos;
                    cmPfSes2.segmento = segmentos.indexOf('TOTAL') !== -1 ? 'TOTAL' : segmentos[0];
                    cmPfSes2.vista = 'tabla';
                    cmPfSes2.metrica = 'td';
                    cmPfSes2.jugadorRadar = null;
                    cmPfSes2.sortCol = 'td';
                    cmPfSes2.sortDir = -1;
                    cmPfSes2.refsCargadas = false;
                    cmPfSes2.vsHist = false;
                    cmPfSes2.hist = {};
                    cmPfSes2.histCargado = false;
                    cmPfSes2.rpe = {};
                    cmPfSes2.rpeCargado = false;
                    cmPfSes2.base = {};
                    cmPfSes2.baseCargado = false;
                    cmPfSes2Render();
                    cmPfSes2CargarReferencias();
                    cmPfSes2CargarHistorico();
                    cmPfSes2CargarRpe();
                };
                console.log('[PrepFisica] Informe de sesion mejorado activo (v3 con historico)');
            }
        }
    }, 300);
})();

// ---------- Vmax historica (sesiones anteriores a la actual) ----------
async function cmPfSes2CargarReferencias() {
    try {
        var pids = [];
        cmPfSes2.allData.forEach(function (d) { if (pids.indexOf(d.player_id) === -1) pids.push(d.player_id); });
        var todas = [], desde = 0, r; do { r = await supabaseClient.from('cm_pf_gps_player_data')
            .select('player_id, max_speed_kmh')
            .in('player_id', pids).eq('archived', false).not('max_speed_kmh', 'is', null)
            .neq('session_id', cmPfSes2.ses.id).order('session_id').order('player_id').order('segment_name').range(desde, desde + 999); todas = todas.concat(r.data || []); desde += 1000; } while (r.data && r.data.length === 1000);
        cmPfSes2.vmaxRef = {};
        todas.forEach(function (d) {
            var v = parseFloat(d.max_speed_kmh);
            if (!isNaN(v) && v <= 45 && (!cmPfSes2.vmaxRef[d.player_id] || v > cmPfSes2.vmaxRef[d.player_id])) {
                cmPfSes2.vmaxRef[d.player_id] = v;
            }
        });
        cmPfSes2.refsCargadas = true;
        cmPfSes2Render();
    } catch (e) { /* el informe funciona igual sin referencias */ }
}

// ---------- Media 4 semanas por jugador (mismo tipo de sesion) ----------
async function cmPfSes2CargarHistorico() {
    try {
        var ses = cmPfSes2.ses;
        var pids = [];
        cmPfSes2.allData.forEach(function (d) { if (pids.indexOf(d.player_id) === -1) pids.push(d.player_id); });

        var hasta = ses.session_date;                       // exclusivo
        var d0 = new Date(ses.session_date + 'T12:00:00');
        d0.setDate(d0.getDate() - 28);
        var desde = d0.getFullYear() + '-' + ('0' + (d0.getMonth() + 1)).slice(-2) + '-' + ('0' + d0.getDate()).slice(-2);

        // 1) Sesiones del mismo tipo en la ventana (dos consultas simples, sin joins)
        var sr = await supabaseClient.from('cm_pf_gps_sessions')
            .select('id')
            .eq('club_id', clubId).eq('session_type', ses.session_type)
            .gte('session_date', desde).lt('session_date', hasta);
        var sids = (sr.data || []).map(function (s) { return s.id; });
        cmPfSes2.histCargado = true;
        if (sids.length === 0) { cmPfSes2Render(); return; }

        // 2) Datos TOTAL de esas sesiones para los jugadores presentes
        var pr = await supabaseClient.from('cm_pf_gps_player_data')
            .select('player_id, total_distance_m, hsr_distance_m, sprint_distance_m, sprint_count, max_speed_kmh, accel_count, decel_count, duration_min, extra_metrics')
            .in('session_id', sids).in('player_id', pids)
            .eq('segment_name', 'TOTAL').eq('archived', false);

        var acum = {};
        (pr.data || []).forEach(function (d) {
            var min = d.duration_min !== null && d.duration_min !== undefined ? parseFloat(d.duration_min) : null;
            var td = d.total_distance_m !== null ? parseFloat(d.total_distance_m) : null;
            var hsr = d.hsr_distance_m !== null ? parseFloat(d.hsr_distance_m) : null;
            var ex = d.extra_metrics || {};
            var vals = {
                td: td,
                mmin: ex.distance_per_min !== undefined && ex.distance_per_min !== null ? parseFloat(ex.distance_per_min)
                    : (td !== null && min ? td / min : null),
                hsr: hsr,
                hsrmin: (hsr !== null && min) ? hsr / min : null,
                spr: d.sprint_distance_m !== null ? parseFloat(d.sprint_distance_m) : null,
                nspr: d.sprint_count !== null ? parseFloat(d.sprint_count) : null,
                vmax: d.max_speed_kmh !== null ? parseFloat(d.max_speed_kmh) : null,
                acc: d.accel_count !== null ? parseFloat(d.accel_count) : null,
                dec: d.decel_count !== null ? parseFloat(d.decel_count) : null
            };
            if (!acum[d.player_id]) { acum[d.player_id] = { n: 0, sum: {}, cnt: {} }; }
            acum[d.player_id].n++;
            CMPFSES2_HISTKEYS.forEach(function (k) {
                if (vals[k] !== null && !isNaN(vals[k])) {
                    acum[d.player_id].sum[k] = (acum[d.player_id].sum[k] || 0) + vals[k];
                    acum[d.player_id].cnt[k] = (acum[d.player_id].cnt[k] || 0) + 1;
                }
            });
        });

        cmPfSes2.hist = {};
        Object.keys(acum).forEach(function (pid) {
            var a = acum[pid];
            var h = { n: a.n };
            CMPFSES2_HISTKEYS.forEach(function (k) {
                h[k] = a.cnt[k] ? a.sum[k] / a.cnt[k] : null;
            });
            cmPfSes2.hist[pid] = h;
        });
        cmPfSes2Render();
    } catch (e) { cmPfSes2.histCargado = true; }
}

// ---------- Datos ----------
var CMPFSES2_COLS_SES = [
    { k: 'min',    lbl: 'Min',      dec: 0 },
    { k: 'td',     lbl: 'TD(m)',    dec: 0 },
    { k: 'mmin',   lbl: 'm/min',    dec: 1 },
    { k: 'hsr',    lbl: 'HSR(m)',   dec: 0 },
    { k: 'hsrmin', lbl: 'HSR/min',  dec: 1 },
    { k: 'spr',    lbl: 'Spr(m)',   dec: 0 },
    { k: 'nspr',   lbl: 'N.Spr',    dec: 0 },
    { k: 'vmax',   lbl: 'Vmax',     dec: 1 },
    { k: 'pvmax',  lbl: '%VmaxInd', dec: 0 },
    { k: 'acc',    lbl: 'ACC',      dec: 0 },
    { k: 'dec',    lbl: 'DEC',      dec: 0 },
    { k: 'rpe',    lbl: 'RPE',      dec: 0 },
    { k: 'srpe',   lbl: 'sRPE(UA)', dec: 0 },
    { k: 'srpekm', lbl: 'UA/km',    dec: 1 }
];
// Columnas de la vista de EJERCICIO (segmento distinto de TOTAL): sin RPE/sRPE/UA-km
// (el RPE es de la sesion entera) y con todos los umbrales que da el GPS.
var CMPFSES2_COLS_EJ = [
    { k: 'min',    lbl: 'Min',      dec: 1 },
    { k: 'td',     lbl: 'TD(m)',    dec: 0 },
    { k: 'mmin',   lbl: 'm/min',    dec: 1 },
    { k: 'hsr',    lbl: 'HSR>19',   dec: 0 },
    { k: 'hsrmin', lbl: 'HSR/min',  dec: 1 },
    { k: 'hsr21',  lbl: 'HSR>21',   dec: 0 },
    { k: 'spr',    lbl: 'HSR>24',   dec: 0 },
    { k: 'nspr',   lbl: 'N.Spr',    dec: 0 },
    { k: 'vmax',   lbl: 'Vmax',     dec: 1 },
    { k: 'pvmax',  lbl: '%VmaxInd', dec: 0 },
    { k: 'acc25',  lbl: 'ACC>2.5',  dec: 0 },
    { k: 'acc',    lbl: 'ACC>3',    dec: 0 },
    { k: 'acc40',  lbl: 'ACC>4',    dec: 0 },
    { k: 'dec25',  lbl: 'DEC>2.5',  dec: 0 },
    { k: 'dec',    lbl: 'DEC>3',    dec: 0 },
    { k: 'dec40',  lbl: 'DEC>4',    dec: 0 }
];
// Columnas de la sesion cuando los datos vienen de SoccerLab (extra_metrics.gps_brand = 'soccerlab'):
// primero lo que mira el cuerpo tecnico (TD, Vmax, alta intensidad, acc/dec totales) y despues lo que
// esa marca trae de mas. Las marcadas con opc:true se ocultan si ningun jugador tiene dato (p. ej. sin banda de pulso).
var CMPFSES2_COLS_SOCCERLAB = [
    { k: 'min',    lbl: 'Min',       dec: 0 },
    { k: 'td',     lbl: 'TD(m)',     dec: 0 },
    { k: 'mmin',   lbl: 'm/min',     dec: 1 },
    { k: 'vmax',   lbl: 'Vmax',      dec: 1 },
    { k: 'pvmax',  lbl: '%VmaxInd',  dec: 0 },
    { k: 'spr',    lbl: 'HI>25',   dec: 0 },
    { k: 'acc',    lbl: 'ACC>2',     dec: 0 },
    { k: 'dec',    lbl: 'DEC>2',     dec: 0 },
    { k: 'hsr',    lbl: 'HSR>20,1',  dec: 0 },
    { k: 'nspr',   lbl: 'N.Spr',     dec: 0, opc: true },
    { k: 'pl',     lbl: 'P.Load',    dec: 1, opc: true },
    { k: 'fcmed',  lbl: 'FC med',    dec: 0, opc: true },
    { k: 'fcmax',  lbl: 'FC max',    dec: 0, opc: true },
    { k: 'trimp',  lbl: 'TRIMP',     dec: 0, opc: true },
    { k: 'rpe',    lbl: 'RPE',       dec: 0 },
    { k: 'srpe',   lbl: 'sRPE(UA)',  dec: 0 },
    { k: 'srpekm', lbl: 'UA/km',     dec: 1 }
];
// Columnas de los porteros con GPS UBIKO (extra_metrics.gps_brand = 'ubiko'): las de su plataforma
var CMPFSES2_COLS_UBIKO = [
    { k: 'min',    lbl: 'Min',      dec: 0 },
    { k: 'td',     lbl: 'TD(m)',    dec: 0 },
    { k: 'mmin',   lbl: 'm/min',    dec: 1 },
    { k: 'vmax',   lbl: 'Vmax',     dec: 1 },
    { k: 'hsr',    lbl: 'HSR(m)',   dec: 0, opc: true },
    { k: 'spr',    lbl: 'Spr(m)',   dec: 0, opc: true },
    { k: 'nspr',   lbl: 'N.Spr',    dec: 0, opc: true },
    { k: 'acc',    lbl: 'ACC exp',  dec: 0, opc: true },
    { k: 'dec',    lbl: 'DEC exp',  dec: 0, opc: true },
    { k: 'fcmed',  lbl: 'FC med',   dec: 0, opc: true },
    { k: 'fcmax',  lbl: 'FC max',   dec: 0, opc: true }
];
var CMPFSES2_COLS = CMPFSES2_COLS_SES;   // columnas activas (se cambian en cmPfSes2Render)

// Marca de GPS de las filas mostradas: la mas repetida ('dispositivo' si no viene indicada)
function cmPfSes2Marca(filas) {
    var cuenta = {}, mejor = 'dispositivo', max = 0;
    filas.forEach(function (f) {
        var m = f.marca || 'dispositivo';
        cuenta[m] = (cuenta[m] || 0) + 1;
        if (cuenta[m] > max) { max = cuenta[m]; mejor = m; }
    });
    return mejor;
}

// Columnas que tocan segun segmento y marca; las opcionales sin ningun dato no se muestran
function cmPfSes2ColsActivas(esEj, filas) {
    if (esEj) return CMPFSES2_COLS_EJ;
    var marca = cmPfSes2Marca(filas);
    if (marca !== 'soccerlab' && marca !== 'ubiko') return CMPFSES2_COLS_SES;
    return (marca === 'ubiko' ? CMPFSES2_COLS_UBIKO : CMPFSES2_COLS_SOCCERLAB).filter(function (c) {
        if (!c.opc) return true;
        return filas.some(function (f) { return f[c.k] !== null && f[c.k] !== undefined && !isNaN(f[c.k]); });
    });
}

function cmPfSes2FilasTodas() {
    var filas = [];
    cmPfSes2.allData.forEach(function (d) {
        if (d.segment_name !== cmPfSes2.segmento) return;
        var p = cmPfSes2.playerMap[d.player_id] || {};
        var ex = d.extra_metrics || {};
        var esEj = cmPfSes2.segmento !== 'TOTAL';
        var exNum = function (v) { return v !== null && v !== undefined && !isNaN(parseFloat(v)) ? parseFloat(v) : null; };
        var min = d.duration_min !== null && d.duration_min !== undefined ? parseFloat(d.duration_min) : null;
        if (esEj && exNum(ex.duration_exact_min)) min = exNum(ex.duration_exact_min);
        var td = d.total_distance_m !== null ? parseFloat(d.total_distance_m) : null;
        var hsr = d.hsr_distance_m !== null ? parseFloat(d.hsr_distance_m) : null;
        var mmin = ex.distance_per_min !== undefined && ex.distance_per_min !== null ? parseFloat(ex.distance_per_min)
                 : (td !== null && min ? Math.round(td / min * 10) / 10 : null);
        var hsrmin = (hsr !== null && min) ? Math.round(hsr / min * 10) / 10 : null;
        var vmax = d.max_speed_kmh !== null ? parseFloat(d.max_speed_kmh) : null;
        var ref = cmPfSes2.vmaxRef[d.player_id] || null;
        var pvmax = (vmax !== null && ref) ? Math.round(vmax / ref * 100) : null;
        var rpeInfo = esEj ? null : (cmPfSes2.rpe[d.player_id] || null);
        var minRpe = rpeInfo ? (rpeInfo.min || min || (cmPfSes2.ses && cmPfSes2.ses.duration_min) || null) : null;
        var srpe = (rpeInfo && minRpe) ? Math.round(rpeInfo.rpe * minRpe) : null;

        filas.push({
            pid: d.player_id,
            nombre: p.name || 'Jugador',
            pos: (p.positions_main && p.positions_main[0]) || '',
            min: min, td: td, mmin: mmin,
            hsr: hsr, hsrmin: hsrmin,
            spr: d.sprint_distance_m !== null ? parseFloat(d.sprint_distance_m) : null,
            nspr: d.sprint_count !== null ? parseFloat(d.sprint_count) : null,
            vmax: vmax, pvmax: pvmax,
            rpe: rpeInfo ? rpeInfo.rpe : null,
            srpe: srpe,
            srpekm: (srpe !== null && td) ? Math.round(srpe / (td / 1000) * 10) / 10 : null,
            acc: d.accel_count !== null ? parseFloat(d.accel_count) : null,
            dec: d.decel_count !== null ? parseFloat(d.decel_count) : null,
            hsr21: exNum(ex.hid21_m),
            acc25: exNum(ex.acc_25), acc40: exNum(ex.acc_40),
            dec25: exNum(ex.dec_25), dec40: exNum(ex.dec_40),
            marca: ex.gps_brand || 'dispositivo',
            pl: exNum(d.player_load),
            fcmed: exNum(d.hr_avg), fcmax: exNum(d.hr_max),
            trimp: exNum(ex.hr_trimp),
            ref: d.activity_ref || null,
            z: [d.z1_distance_m, d.z2_distance_m, d.z3_distance_m, d.z4_distance_m, d.z5_distance_m]
                .map(function (v) { return v !== null && v !== undefined ? parseFloat(v) : 0; })
        });
    });
    return filas;
}

// Los porteros con GPS UBIKO van en tabla aparte: no entran en medias, colores ni avisos del resto.
// Si en la sesion solo hay datos de UBIKO, se muestran como tabla principal.
function cmPfSes2Partir() {
    var todas = cmPfSes2FilasTodas();
    var porteros = todas.filter(function (f) { return f.marca === 'ubiko'; });
    var campo = todas.filter(function (f) { return f.marca !== 'ubiko'; });
    if (!campo.length || cmPfSes2.segmento !== 'TOTAL') return { filas: todas, porteros: [] };
    return { filas: campo, porteros: porteros };
}
function cmPfSes2Filas() { return cmPfSes2Partir().filas; }
function cmPfSes2FilasPorteros() { return cmPfSes2Partir().porteros; }

function cmPfSes2ColsPorteros(porteros) {
    return CMPFSES2_COLS_UBIKO.filter(function (c) {
        if (!c.opc) return true;
        return porteros.some(function (f) { return f[c.k] !== null && f[c.k] !== undefined && !isNaN(f[c.k]); });
    });
}

function cmPfSes2Stats(filas, campo) {
    var vals = filas.map(function (f) { return f[campo]; }).filter(function (v) { return v !== null && !isNaN(v); });
    if (vals.length === 0) return null;
    var media = vals.reduce(function (a, b) { return a + b; }, 0) / vals.length;
    var sd = Math.sqrt(vals.reduce(function (a, b) { return a + Math.pow(b - media, 2); }, 0) / vals.length);
    return { media: media, sd: sd, max: Math.max.apply(null, vals), min: Math.min.apply(null, vals) };
}

function cmPfSes2Delta(f, k) {
    // % de diferencia del valor de hoy respecto a la media 4 sem del jugador
    if (cmPfSes2.segmento !== 'TOTAL') return null;   // la media 4 sem es de sesiones completas
    var h = cmPfSes2.hist[f.pid];
    if (!h || h.n < 2 || h[k] === null || h[k] === 0 || f[k] === null) return null;
    return Math.round((f[k] / h[k] - 1) * 100);
}

// ---------- Chips de destacados y alertas (texto plano para PDF, html para pantalla) ----------
function cmPfSes2Chips(filas, stats) {
    var chips = [];
    if (filas.length <= 1) return chips;
    var top = function (campo) {
        var mejor = null;
        filas.forEach(function (f) { if (f[campo] !== null && (mejor === null || f[campo] > mejor[campo])) mejor = f; });
        return mejor;
    };
    var add = function (tipo, texto, html) { chips.push({ tipo: tipo, texto: texto, html: html || texto }); };

    var tVmax = top('vmax'), tTd = top('td'), tMmin = top('mmin');
    if (tVmax && tVmax.vmax !== null) {
        var nueva = cmPfSes2.refsCargadas && tVmax.pvmax !== null && tVmax.pvmax >= 100;
        var extra = nueva ? ' (record personal)' : '';
        add('info', 'Vmax del dia: ' + tVmax.nombre + ' ' + tVmax.vmax + extra,
            'Vmax del dia: <b>' + tVmax.nombre + ' ' + tVmax.vmax + '</b>' + extra);
    }
    if (tTd && tTd.td !== null) {
        add('info', 'Mas volumen: ' + tTd.nombre + ' ' + Math.round(tTd.td) + 'm',
            'Mas volumen: <b>' + tTd.nombre + ' ' + Math.round(tTd.td) + 'm</b>');
    }
    if (tMmin && tMmin.mmin !== null) {
        add('info', 'Mayor ritmo: ' + tMmin.nombre + ' ' + tMmin.mmin + ' m/min',
            'Mayor ritmo: <b>' + tMmin.nombre + ' ' + tMmin.mmin + ' m/min</b>');
    }
    var sMmin = stats['mmin'];
    filas.forEach(function (f) {
        if (sMmin && sMmin.sd > 0 && f.mmin !== null && (f.mmin - sMmin.media) / sMmin.sd <= -1.5) {
            add('alerta', f.nombre + ': ritmo muy por debajo del grupo (' + f.mmin + ' m/min)');
        }
        if (f.pvmax !== null && f.pvmax >= 95) {
            add('aviso', f.nombre + ': exposicion a velocidad maxima (' + f.pvmax + '% de su Vmax)');
        }
        var ie = cmPfSes2EstadoIE(f, stats);
        if (ie.ind && ie.tipo === 'fatiga') add('alerta', f.nombre + ': posible fatiga, coste percibido +' + ie.pct + '% sobre su media');
        if (ie.ind && ie.tipo === 'sobrado') add('info', f.nombre + ': va sobrado (' + ie.pct + '% respecto a su media)');
        if (cmPfSes2.segmento === 'TOTAL' && cmPfSes2.rpeCargado && f.rpe === null && f.td !== null) {
            add('alerta', f.nombre + ': GPS sin RPE registrado');
        }
        var dTd = cmPfSes2Delta(f, 'td');
        if (dTd !== null && dTd >= 30) {
            add('aviso', f.nombre + ': volumen +' + dTd + '% sobre su media de 4 sem.');
        }
    });
    return chips;
}

// ---------- Interaccion ----------
function cmPfSes2Orden(col) {
    if (cmPfSes2.sortCol === col) cmPfSes2.sortDir = -cmPfSes2.sortDir;
    else { cmPfSes2.sortCol = col; cmPfSes2.sortDir = -1; }
    cmPfSes2Render();
}

function cmPfSes2CambiarSeg(s) { cmPfSes2.segmento = s; cmPfSes2.metrica = 'td'; cmPfSes2.sortCol = 'td'; cmPfSes2.sortDir = -1; cmPfSes2Render(); }
function cmPfSes2CambiarVista(v) { cmPfSes2.vista = v; cmPfSes2Render(); }
function cmPfSes2CambiarMetrica(m) { cmPfSes2.metrica = m; cmPfSes2Render(); }
function cmPfSes2CambiarRadar(pid) { cmPfSes2.jugadorRadar = pid; cmPfSes2Render(); }
function cmPfSes2ToggleHist() { cmPfSes2.vsHist = !cmPfSes2.vsHist; cmPfSes2Render(); }

function cmPfSes2Cerrar() {
    cmPfSes2.charts.forEach(function (c) { try { c.destroy(); } catch (e) {} });
    cmPfSes2.charts = [];
    var ov = document.getElementById('cmpfses2-overlay');
    if (ov) ov.remove();
}

// ---------- Render principal ----------
function cmPfSes2Render() {
    cmPfSes2Cerrar();
    var ses = cmPfSes2.ses;
    var esEj = cmPfSes2.segmento !== 'TOTAL';
    var filas = cmPfSes2Filas();
    CMPFSES2_COLS = cmPfSes2ColsActivas(esEj, filas);
    if (cmPfSes2.sortCol !== 'nombre' && !CMPFSES2_COLS.some(function (c) { return c.k === cmPfSes2.sortCol; })) { cmPfSes2.sortCol = 'td'; cmPfSes2.sortDir = -1; }
    if (!CMPFSES2_COLS.some(function (c) { return c.k === cmPfSes2.metrica; })) cmPfSes2.metrica = 'td';

    var col = cmPfSes2.sortCol, dir = cmPfSes2.sortDir;
    filas.sort(function (a, b) {
        var va = a[col], vb = b[col];
        if (va === null || va === undefined || (typeof va === 'number' && isNaN(va))) return 1;
        if (vb === null || vb === undefined || (typeof vb === 'number' && isNaN(vb))) return -1;
        if (typeof va === 'string') return va.localeCompare(vb) * dir;
        return (va - vb) * dir;
    });

    var stats = {};
    CMPFSES2_COLS.forEach(function (c) { stats[c.k] = cmPfSes2Stats(filas, c.k); });

    // Destacados y alertas
    var chips = cmPfSes2Chips(filas, stats);
    var cabEj = esEj ? cmPfSes2HtmlCabEj(filas, stats) : '';
    var destacados = '';
    if (chips.length) {
        destacados = '<div class="cmpfses2-chips">' + chips.map(function (c) {
            var cls = c.tipo === 'info' ? '' : ' ' + c.tipo;
            return '<span class="cmpfses2-chip' + cls + '">' + c.html + '</span>';
        }).join('') + '</div>';
    }

    var segSel = '';
    if (cmPfSes2.segmentos.length > 1) {
        segSel = '<select onchange="cmPfSes2CambiarSeg(this.value)" class="cmpfses2-sel">';
        cmPfSes2.segmentos.forEach(function (s) {
            segSel += '<option value="' + s + '"' + (s === cmPfSes2.segmento ? ' selected' : '') + '>' + s + '</option>';
        });
        segSel += '</select>';
    }

    var tipo = ses.session_type === 'match' ? 'Partido' : 'Entrenamiento';
    var tit = ses.title || (ses.opponent ? 'vs ' + ses.opponent : 'Sesion');
    var fechaFmt = typeof cmPfFormatFecha === 'function' ? cmPfFormatFecha(ses.session_date) : ses.session_date;

    var porteros = cmPfSes2FilasPorteros();
    var cuerpo = cmPfSes2.vista === 'tabla'
        ? cmPfSes2HtmlTabla(filas, stats) + cmPfSes2HtmlPorteros(porteros)
        : cmPfSes2HtmlGraficas(filas);
    // El alta manual de porteros se ofrece a los clubs que trabajan con un GPS de otra marca
    var conPorteros = !esEj && (porteros.length > 0 || cmPfSes2Marca(filas) !== 'dispositivo');

    var ov = document.createElement('div');
    ov.id = 'cmpfses2-overlay';
    ov.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,.75);z-index:9400;display:flex;justify-content:center;align-items:flex-start;padding:25px;overflow-y:auto';
    ov.onclick = function (e) { if (e.target === ov) cmPfSes2Cerrar(); };
    ov.innerHTML =
    '<style>' +
        '.cmpfses2-modal{background:#0f172a;border-radius:14px;width:100%;max-width:1200px;max-height:92vh;overflow:auto;border:1px solid #fbbf24;padding:20px}' +
        '.cmpfses2-modal h3{color:#e2e8f0;font-size:17px;margin:0}' +
        '.cmpfses2-sel{background:#1e293b;border:1px solid #334155;color:#e2e8f0;padding:5px 8px;border-radius:6px;font-size:12px}' +
        '.cmpfses2-vistas{display:flex;gap:6px;margin-top:12px;align-items:center;flex-wrap:wrap}' +
        '.cmpfses2-vbtn{background:#1e293b;border:1px solid #334155;color:#94a3b8;padding:6px 16px;border-radius:8px;cursor:pointer;font-size:12px;font-weight:600}' +
        '.cmpfses2-vbtn.act{background:#0f3d3e;border-color:#14b8a6;color:#14b8a6}' +
        '.cmpfses2-hbtn{background:#1e293b;border:1px solid #334155;color:#94a3b8;padding:6px 12px;border-radius:8px;cursor:pointer;font-size:11px}' +
        '.cmpfses2-hbtn.act{background:#172554;border-color:#3b82f6;color:#93c5fd}' +
        '.cmpfses2-chips{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0 0}' +
        '.cmpfses2-chip{background:#1e293b;color:#cbd5e1;padding:5px 12px;border-radius:14px;font-size:11px}' +
        '.cmpfses2-chip b{color:#4ade80}' +
        '.cmpfses2-chip.alerta{background:#450a0a;color:#fca5a5}' +
        '.cmpfses2-chip.aviso{background:#451a03;color:#fcd34d}' +
        '.cmpfses2-tabla{width:100%;border-collapse:collapse;font-size:12px;margin-top:8px}' +
        '.cmpfses2-tabla th{color:#94a3b8;padding:7px 8px;border-bottom:1px solid #334155;font-size:10px;text-transform:uppercase;letter-spacing:.4px;white-space:nowrap;user-select:none}' +
        '.cmpfses2-tabla td{color:#e2e8f0;padding:6px 8px;border-bottom:1px solid #1e293b;text-align:right;white-space:nowrap;vertical-align:top}' +
        '.cmpfses2-tabla td:first-child,.cmpfses2-tabla th:first-child{text-align:left}' +
        '.cmpfses2-tabla td:nth-child(2){text-align:left}' +
        '.cmpfses2-tabla tbody tr:hover{background:#16213a}' +
        '.cmpfses2-resumen td{border-bottom:none;font-size:11px;padding:4px 8px}' +
        '.cmpfses2-delta{display:block;font-size:9px;margin-top:1px}' +
        '.cmpfses2-delta.up{color:#5eead4}' +
        '.cmpfses2-delta.down{color:#fdba74}' +
        '.cmpfses2-delta.pico{color:#facc15;font-weight:700}' +
        '.cmpfses2-leyenda{color:#64748b;font-size:10px;margin-top:10px}' +
        '.cmpfses2-gbox{background:#1e293b;border-radius:10px;padding:14px;margin-top:14px}' +
        '.cmpfses2-gbox h4{color:#e2e8f0;font-size:13px;margin:0 0 10px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}' +
        '.cmpfses2-gwrap{position:relative;width:100%}' +
        '.cmpfses2-ej{display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap;background:#1e293b;border-radius:10px;padding:14px;margin-top:14px}' +
        '.cmpfses2-ejimg{width:230px;max-width:100%;background:#0f172a;border:1px solid #334155;border-radius:8px;overflow:hidden;flex-shrink:0}' +
        '.cmpfses2-ejimg svg,.cmpfses2-ejimg img{display:block;width:100%;height:auto}' +
        '.cmpfses2-ejinfo{flex:1;min-width:260px}' +
        '.cmpfses2-ejnom{color:#e2e8f0;font-size:15px;font-weight:700}' +
        '.cmpfses2-ejsub{color:#94a3b8;font-size:11px;margin-top:3px}' +
        '.cmpfses2-ejkpis{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}' +
        '.cmpfses2-ejkpi{background:#0f172a;border:1px solid #334155;border-radius:8px;padding:7px 12px;min-width:78px}' +
        '.cmpfses2-ejkpi b{display:block;color:#5eead4;font-size:16px}' +
        '.cmpfses2-ejkpi span{color:#94a3b8;font-size:10px;text-transform:uppercase;letter-spacing:.3px}' +
    '</style>' +
    '<div class="cmpfses2-modal">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">' +
            '<h3>' + fechaFmt + ' &middot; ' + tipo + ' &middot; ' + tit + '</h3>' +
            '<div style="display:flex;gap:8px;align-items:center">' + segSel +
                '<button style="background:none;border:none;color:#94a3b8;font-size:20px;cursor:pointer" onclick="cmPfSes2Cerrar()">x</button>' +
            '</div>' +
        '</div>' +
        (ses.duration_min ? '<div style="color:#94a3b8;font-size:12px;margin-top:2px">' + ses.duration_min + ' min</div>' : '') +
        '<div class="cmpfses2-vistas">' +
            '<button class="cmpfses2-vbtn' + (cmPfSes2.vista === 'tabla' ? ' act' : '') + '" onclick="cmPfSes2CambiarVista(\'tabla\')">Tabla</button>' +
            '<button class="cmpfses2-vbtn' + (cmPfSes2.vista === 'graficas' ? ' act' : '') + '" onclick="cmPfSes2CambiarVista(\'graficas\')">Graficas</button>' +
            (cmPfSes2.vista === 'tabla' && !esEj ? '<button class="cmpfses2-hbtn' + (cmPfSes2.vsHist ? ' act' : '') + '" onclick="cmPfSes2ToggleHist()" title="Mostrar bajo cada valor la diferencia con la media del jugador en las ultimas 4 semanas (mismo tipo de sesion)">vs 4 sem: ' + (cmPfSes2.vsHist ? 'ON' : 'OFF') + '</button>' : '') +
            '<div style="display:flex;gap:6px;margin-left:auto">' +
                (conPorteros ? '<button class="cmpfses2-vbtn" onclick="cmPfSes2PorterosAbrir()" title="Meter o corregir a mano los datos de los porteros que llevan el GPS UBIKO">+ Porteros</button>' : '') +
                '<button class="cmpfses2-vbtn" onclick="cmPfSes2SincronizarMinutos(cmPfSes2.ses.id,false)" title="Copiar los minutos del GPS de cada jugador a su ficha de asistencia (duracion real)">Sync min.</button>' +
                '<button class="cmpfses2-vbtn" onclick="cmPfSes2ExportPdf()">PDF</button>' + '<button class="cmpfses2-vbtn act" onclick="cmPfInformeSesion()" title="Informe diario completo: portada, datos por tarea, barras, real contra plan, fichas por jugador y hoja semanal">Informe PDF</button>' + '<button class="cmpfses2-vbtn act" onclick="cmPfInformeMicrociclo()" title="Informe del microciclo: partido anterior + entrenamientos hasta la víspera del siguiente">Informe microciclo</button>' +
                '<button class="cmpfses2-vbtn" onclick="cmPfSes2ExportCsv()">CSV</button>' +
            '</div>' +
        '</div>' +
        cabEj +
        destacados +
        cuerpo +
    '</div>';
    document.body.appendChild(ov);

    if (cmPfSes2.vista === 'graficas') cmPfSes2PintarGraficas(filas);
}

// ---------- Cabecera de EJERCICIO: imagen y datos del banco + resumen fisico ----------
async function cmPfSes2CargarEjercicio(ref) {
    if (!cmPfSes2.ej) cmPfSes2.ej = {};
    if (cmPfSes2.ej[ref] !== undefined) return;
    cmPfSes2.ej[ref] = null;   // cargando
    var dato = false;
    try {
        if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ref)) {
            var r = await supabaseClient.from('custom_exercises')
                .select('id, name, category, duration_min, players_count, field_width, field_length, thumbnail_svg')
                .eq('id', ref).limit(1);
            if (!r.error && r.data && r.data.length) dato = r.data[0];
        }
    } catch (e) { console.warn('[PrepFisica] Ejercicio del banco:', e); }
    cmPfSes2.ej[ref] = dato;
    if (document.getElementById('cmpfses2-overlay')) cmPfSes2Render();
}

function cmPfSes2HtmlCabEj(filas, stats) {
    var esc = function (t) { return String(t === null || t === undefined ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
    var ref = null;
    filas.forEach(function (f) { if (!ref && f.ref) ref = f.ref; });

    var kpi = function (k, lbl, dec, campo) {
        var s = stats[k];
        if (!s) return '';
        var v = s[campo || 'media'];
        var txt = dec ? (Math.round(v * 10) / 10) : Math.round(v);
        return '<div class="cmpfses2-ejkpi"><b>' + txt + '</b><span>' + lbl + '</span></div>';
    };
    var kpis = '<div class="cmpfses2-ejkpis">' +
        kpi('min', 'Minutos', 1) + kpi('td', 'Distancia m', 0) + kpi('mmin', 'm/min', 1) +
        kpi('hsr', 'HSR &gt;19', 0) + kpi('spr', 'HSR &gt;24', 0) + kpi('nspr', 'Sprints', 1) +
        kpi('acc', 'Acel &gt;3', 1) + kpi('dec', 'Decel &gt;3', 1) + kpi('vmax', 'Vmax pico', 1, 'max') +
        '</div><div class="cmpfses2-ejsub" style="margin-top:6px">Media por jugador en esta tarea (' + filas.length + ' jugadores)</div>';

    var img = '', nombre = esc(cmPfSes2.segmento), sub = '';
    if (!ref) {
        sub = '<span style="color:#fcd34d">Actividad sin vincular al banco de ejercicios</span>';
    } else {
        var e = cmPfSes2.ej ? cmPfSes2.ej[ref] : undefined;
        if (e === undefined) { cmPfSes2CargarEjercicio(ref); e = null; }
        if (e === null) sub = 'Cargando ejercicio del banco...';
        else if (e === false) sub = '<span style="color:#fcd34d">Ejercicio de la sesion planificada que no esta en tu banco</span>';
        else {
            nombre = esc(e.name || cmPfSes2.segmento);
            var partes = [];
            if (e.category) partes.push(esc(e.category));
            if (e.players_count) partes.push(e.players_count + ' jugadores');
            if (e.field_width && e.field_length) partes.push(e.field_width + ' x ' + e.field_length + ' m');
            if (e.duration_min) partes.push(e.duration_min + ' min previstos');
            sub = '<span style="color:#5eead4">Vinculado al banco</span>' + (partes.length ? ' &middot; ' + partes.join(' &middot; ') : '');
            var t = e.thumbnail_svg ? String(e.thumbnail_svg).trim() : '';
            if (t.indexOf('<svg') !== -1) img = '<div class="cmpfses2-ejimg">' + t.substring(t.indexOf('<svg')) + '</div>';
            else if (/^(data:image|https?:)/i.test(t)) img = '<div class="cmpfses2-ejimg"><img src="' + t + '" alt=""></div>';
        }
    }
    return '<div class="cmpfses2-ej">' + img +
        '<div class="cmpfses2-ejinfo"><div class="cmpfses2-ejnom">' + nombre + '</div><div class="cmpfses2-ejsub">' + sub + '</div>' + kpis + '</div></div>';
}

// ---------- Vista TABLA ----------
function cmPfSes2HtmlTabla(filas, stats) {
    var celda = function (f, c) {
        var v = f[c.k];
        if (v === null || v === undefined || isNaN(v)) return '<td style="color:#475569">-</td>';
        var s = stats[c.k];
        var estilo = '';
        if (s && s.sd > 0 && c.k !== 'min') {
            var z = (v - s.media) / s.sd;
            if (z >= 0.75) estilo = 'color:#4ade80;font-weight:600';
            else if (z <= -0.75) estilo = 'color:#f87171';
        }
        if (c.k === 'pvmax') {
            if (v >= 95) estilo = 'color:#facc15;font-weight:700';
            else if (v >= 90) estilo = 'color:#4ade80;font-weight:600';
            else estilo = '';
        }
        var txt = c.dec === 0 ? Math.round(v) : (Math.round(v * 10) / 10);
        if (c.k === 'pvmax') txt += '%';

        // Delta vs media 4 semanas del propio jugador
        var deltaHtml = '';
        if (cmPfSes2.vsHist && CMPFSES2_HISTKEYS.indexOf(c.k) !== -1) {
            var d = cmPfSes2Delta(f, c.k);
            if (d === null) deltaHtml = '<span class="cmpfses2-delta" style="color:#475569">&middot;</span>';
            else {
                var cls = Math.abs(d) >= 30 ? 'pico' : (d >= 0 ? 'up' : 'down');
                deltaHtml = '<span class="cmpfses2-delta ' + cls + '">' + (d >= 0 ? '+' : '') + d + '%</span>';
            }
        }
        return '<td style="' + estilo + '">' + txt + deltaHtml + '</td>';
    };

    var zcolors = ['#3b82f6', '#22c55e', '#eab308', '#f97316', '#ef4444'];
    var zn = (typeof cmPfGpsConfig !== 'undefined' && cmPfGpsConfig && cmPfGpsConfig.zone_names) || ['Z1', 'Z2', 'Z3', 'Z4', 'Z5'];
    var barraZonas = function (z) {
        var tot = z.reduce(function (a, b) { return a + b; }, 0);
        if (tot <= 0) return '<td>-</td>';
        var h = '<td><div style="display:flex;width:110px;height:10px;border-radius:5px;overflow:hidden" title="';
        z.forEach(function (v, i) { h += zn[i] + ': ' + Math.round(v) + 'm  '; });
        h += '">';
        z.forEach(function (v, i) {
            var pct = v / tot * 100;
            if (pct > 0) h += '<div style="width:' + pct + '%;background:' + zcolors[i] + '"></div>';
        });
        return h + '</div></td>';
    };

    var flecha = function (k) { return cmPfSes2.sortCol === k ? (cmPfSes2.sortDir === -1 ? ' &#9660;' : ' &#9650;') : ''; };
    var thead = '<tr><th onclick="cmPfSes2Orden(\'nombre\')" style="cursor:pointer">Jugador' + flecha('nombre') + '</th><th>Pos</th>';
    CMPFSES2_COLS.forEach(function (c) {
        thead += '<th onclick="cmPfSes2Orden(\'' + c.k + '\')" style="cursor:pointer;text-align:right">' + c.lbl + flecha(c.k) + '</th>';
    });
    var conIE = cmPfSes2.segmento === 'TOTAL';
    thead += (conIE ? '<th style="text-align:center" title="Interna/externa: UA/km de hoy contra la media del propio jugador">I/E</th>' : '') + '<th>Zonas</th></tr>';

    var tbody = '';
    filas.forEach(function (f) {
        tbody += '<tr><td style="font-weight:600">' + f.nombre + '</td><td style="color:#94a3b8;font-size:11px">' + f.pos + '</td>';
        CMPFSES2_COLS.forEach(function (c) { tbody += celda(f, c); });
        tbody += (conIE ? cmPfSes2CeldaIE(f, stats) : '') + barraZonas(f.z) + '</tr>';
    });

    // Medias por posicion (si hay mas de una posicion con datos)
    var posiciones = {};
    filas.forEach(function (f) {
        var p = f.pos || 'sin posicion';
        if (!posiciones[p]) posiciones[p] = [];
        posiciones[p].push(f);
    });
    var posKeys = Object.keys(posiciones);
    var filasPos = '';
    if (posKeys.length > 1) {
        posKeys.sort();
        posKeys.forEach(function (p) {
            var grupo = posiciones[p];
            filasPos += '<tr class="cmpfses2-resumen" style="color:#38bdf8"><td>MEDIA ' + p.toUpperCase() + '</td><td>(' + grupo.length + ')</td>';
            CMPFSES2_COLS.forEach(function (c) {
                var st = cmPfSes2Stats(grupo, c.k);
                filasPos += '<td style="text-align:right">' + (st ? (Math.round(st.media * 10) / 10) : '-') + '</td>';
            });
            filasPos += '<td></td><td></td></tr>';
        });
    }

    var resumen = '';
    ['media', 'sd', 'max', 'min'].forEach(function (tipo) {
        var lbl = { media: 'MEDIA', sd: 'DESV.TIP', max: 'MAX', min: 'MIN' }[tipo];
        var color = { media: '#4ade80', sd: '#64748b', max: '#4ade80', min: '#f87171' }[tipo];
        resumen += '<tr class="cmpfses2-resumen" style="color:' + color + '"><td>' + lbl + '</td><td></td>';
        CMPFSES2_COLS.forEach(function (c) {
            var s = stats[c.k];
            var v = s ? (tipo === 'sd' ? s.sd : s[tipo === 'media' ? 'media' : tipo]) : null;
            resumen += '<td style="text-align:right">' + (v !== null ? (Math.round(v * 10) / 10) : '-') + '</td>';
        });
        resumen += '<td></td><td></td></tr>';
    });

    var notaHist = '';
    if (cmPfSes2.vsHist) {
        notaHist = cmPfSes2.histCargado
            ? ' &middot; vs 4 sem: diferencia con la media del jugador en sesiones de este tipo en los 28 dias previos (amarillo: &plusmn;30% o mas; "&middot;": sin historial suficiente, minimo 2 sesiones)'
            : ' &middot; cargando historico...';
    }

    return '<div style="overflow-x:auto"><table class="cmpfses2-tabla"><thead>' + thead + '</thead><tbody>' + tbody + resumen + filasPos + '</tbody></table></div>' +
        (!conIE ? '<div class="cmpfses2-leyenda">Vista de ejercicio: datos solo de esta tarea. Verde/rojo: por encima/debajo de la media del grupo (&plusmn;0,75 desv.tip.) &middot; HSR&gt;19 / &gt;21 / &gt;24: metros por encima de esa velocidad (km/h) &middot; ACC y DEC: numero de acciones por encima de 2,5 / 3 / 4 m/s&sup2; &middot; El RPE no se muestra aqui porque es de la sesion completa &middot; ' + filas.length + ' jugadores</div>' :
        '<div class="cmpfses2-leyenda">' + (cmPfSes2Marca(filas) === 'soccerlab' ? 'GPS SoccerLab &middot; HI&gt;25: metros a mas de 25 km/h (alta intensidad) &middot; HSR&gt;20,1: metros a mas de 20,1 km/h &middot; ACC&gt;2 / DEC&gt;2: numero total de aceleraciones y deceleraciones por encima de 2 m/s&sup2; &middot; Min: duracion de la sesion (en partidos, minutos jugados) &middot; P.Load: Player Load 3D &middot; TRIMP: carga interna por pulso &middot; ' : '') + 'Verde/rojo: por encima/debajo de la media del grupo (&plusmn;0,75 desv.tip.) &middot; %VmaxInd: velocidad del dia respecto a la maxima historica del jugador en sesiones anteriores (amarillo &ge;95%; "-" si aun no hay historial previo) &middot; Clic en una cabecera para ordenar &middot; sRPE = RPE &times; min (Foster) &middot; UA/km = coste percibido por km recorrido:  alto = corri&oacute; poco para lo que le cost&oacute; &middot; I/E: &#9888; posible fatiga, &#9889; va sobrado, &#10003; concuerdan (contra la media del propio jugador en 28 d&iacute;as; atenuado = provisional, comparado con el grupo)' + notaHist + ' &middot; ' + filas.length + ' jugadores en segmento ' + cmPfSes2.segmento + '</div>');
}

// ---------- Porteros con GPS UBIKO: tabla aparte ----------
function cmPfSes2HtmlPorteros(porteros) {
    if (!porteros || !porteros.length) return '';
    var cols = cmPfSes2ColsPorteros(porteros);
    var h = '<div class="cmpfses2-gbox"><h4>Porteros &middot; GPS UBIKO (' + porteros.length + ')</h4>' +
        '<div style="overflow-x:auto"><table class="cmpfses2-tabla"><thead><tr><th>Jugador</th><th>Pos</th>';
    cols.forEach(function (c) { h += '<th style="text-align:right">' + c.lbl + '</th>'; });
    h += '</tr></thead><tbody>';
    porteros.forEach(function (f) {
        h += '<tr><td style="font-weight:600">' + f.nombre + '</td><td style="color:#94a3b8;font-size:11px">' + f.pos + '</td>';
        cols.forEach(function (c) {
            var v = f[c.k];
            if (v === null || v === undefined || isNaN(v)) h += '<td style="color:#475569">-</td>';
            else h += '<td>' + (c.dec === 0 ? Math.round(v) : (Math.round(v * 10) / 10)) + '</td>';
        });
        h += '</tr>';
    });
    h += '</tbody></table></div>' +
        '<div class="cmpfses2-leyenda">Los porteros llevan otro GPS (UBIKO): sus datos no entran en las medias, los colores ni los avisos de la tabla de jugadores de campo. HSR, Spr y ACC/DEC exp son los que calcula la plataforma de UBIKO. Para corregirlos, boton "+ Porteros".</div></div>';
    return h;
}

// ---------- Porteros con GPS UBIKO: alta manual ----------
// Campos y unidades iguales a los de la tabla "Resumen de la sesion" de UBIKO (distancias en km).
var CMPFSES2_POR_CAMPOS = [
    { k: 'min',  lbl: 'Tiempo (min)',        ph: '84:05' },
    { k: 'td',   lbl: 'Distancia total (km)', ph: '3,95' },
    { k: 'vmax', lbl: 'Velocidad max (km/h)', ph: '21,42' },
    { k: 'hsr',  lbl: 'HSR (km)',            ph: '0,01' },
    { k: 'spr',  lbl: 'Sprint (km)',         ph: '0,00' },
    { k: 'nspr', lbl: '# sprints',           ph: '0' },
    { k: 'acc',  lbl: '# Acc exp',           ph: '88' },
    { k: 'dec',  lbl: '# Des exp',           ph: '90' },
    { k: 'fcmax', lbl: 'HR max',             ph: '203' },
    { k: 'fcmed', lbl: 'HR media',           ph: '130' }
];
var cmPfSes2Por = { jugadores: [] };

// "3,95" -> 3.95 ; '' -> null
function cmPfSes2NumEs(v) {
    if (v === null || v === undefined) return null;
    var t = String(v).trim().replace(/\s/g, '').replace(',', '.');
    if (t === '') return null;
    var n = parseFloat(t);
    return isNaN(n) ? null : n;
}
// "84:05" -> 84.08 min ; "1:24:05" -> 84.08 ; "84" o "84,5" -> minutos
function cmPfSes2Tiempo(v) {
    if (v === null || v === undefined) return null;
    var t = String(v).trim();
    if (t === '') return null;
    if (t.indexOf(':') === -1) return cmPfSes2NumEs(t);
    var p = t.split(':').map(function (x) { return parseFloat(x); });
    if (p.some(function (x) { return isNaN(x); })) return null;
    if (p.length === 3) return p[0] * 60 + p[1] + p[2] / 60;
    return p[0] + p[1] / 60;
}

// Fila para cm_pf_gps_player_data a partir de lo tecleado (null si no hay distancia ni tiempo)
function cmPfSes2PorteroFila(pid, val) {
    var km = function (k) { var n = cmPfSes2NumEs(val[k]); return n === null ? null : Math.round(n * 1000); };
    var ent = function (k) { var n = cmPfSes2NumEs(val[k]); return n === null ? null : Math.round(n); };
    var min = cmPfSes2Tiempo(val.min);
    var td = km('td');
    if (td === null && min === null) return null;
    var vmax = cmPfSes2NumEs(val.vmax);
    return {
        club_id: clubId, session_id: cmPfSes2.ses.id, player_id: pid, segment_name: 'TOTAL', archived: false, archived_at: null,
        total_distance_m: td,
        hsr_distance_m: km('hsr'),
        sprint_distance_m: km('spr'),
        max_speed_kmh: vmax === null ? null : Math.round(vmax * 100) / 100,
        sprint_count: ent('nspr'),
        accel_count: ent('acc'),
        decel_count: ent('dec'),
        player_load: null,
        hr_avg: ent('fcmed'),
        hr_max: ent('fcmax'),
        duration_min: min === null ? null : Math.round(min),
        extra_metrics: {
            distance_per_min: (td !== null && min) ? Math.round(td / min * 10) / 10 : null,
            gps_brand: 'ubiko',
            entrada: 'manual'
        },
        notes: null
    };
}

function cmPfSes2PorterosCerrar() {
    var ov = document.getElementById('cmpfses2-por-overlay');
    if (ov) ov.remove();
}

async function cmPfSes2PorterosAbrir() {
    cmPfSes2PorterosCerrar();
    try {
        var r = await supabaseClient.from('club_players').select('id, name, positions_main')
            .eq('club_id', clubId).eq('active', true).order('name');
        var todos = r.data || [];
        var esPortero = function (p) {
            return (p.positions_main || []).some(function (x) { return String(x).toLowerCase().indexOf('portero') !== -1; });
        };
        var lista = todos.filter(esPortero);
        // Tambien quien ya tenga datos UBIKO en esta sesion, aunque su ficha no diga "portero"
        var yaUbiko = {};
        cmPfSes2.allData.forEach(function (d) {
            if (d.segment_name === 'TOTAL' && d.extra_metrics && d.extra_metrics.gps_brand === 'ubiko') yaUbiko[d.player_id] = d;
        });
        todos.forEach(function (p) { if (yaUbiko[p.id] && lista.indexOf(p) === -1) lista.push(p); });
        if (!lista.length) { showToast('No hay ningun jugador con posicion "portero" en la plantilla', 'warning'); return; }
        cmPfSes2Por.jugadores = lista;

        var actual = function (d, k) {
            if (!d) return '';
            var es = function (n, dec) { return n === null || n === undefined ? '' : String(Math.round(parseFloat(n) * Math.pow(10, dec)) / Math.pow(10, dec)).replace('.', ','); };
            if (k === 'min') return es(d.duration_min, 0);
            if (k === 'td') return d.total_distance_m === null ? '' : es(d.total_distance_m / 1000, 2);
            if (k === 'hsr') return d.hsr_distance_m === null ? '' : es(d.hsr_distance_m / 1000, 2);
            if (k === 'spr') return d.sprint_distance_m === null ? '' : es(d.sprint_distance_m / 1000, 2);
            if (k === 'vmax') return es(d.max_speed_kmh, 2);
            if (k === 'nspr') return es(d.sprint_count, 0);
            if (k === 'acc') return es(d.accel_count, 0);
            if (k === 'dec') return es(d.decel_count, 0);
            if (k === 'fcmax') return es(d.hr_max, 0);
            if (k === 'fcmed') return es(d.hr_avg, 0);
            return '';
        };

        var inp = 'width:100%;padding:6px 8px;background:#0f172a;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px;box-sizing:border-box';
        var h = '<div style="background:#0f172a;border:1px solid #fbbf24;border-radius:14px;max-width:760px;width:100%;padding:20px;color:#e2e8f0;max-height:90vh;overflow-y:auto">' +
            '<div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0;font-size:16px">Porteros &middot; GPS UBIKO</h3>' +
            '<button style="background:none;border:none;color:#94a3b8;font-size:20px;cursor:pointer" onclick="cmPfSes2PorterosCerrar()">x</button></div>' +
            '<p style="color:#94a3b8;font-size:12px;margin:6px 0 14px">Copia los datos de la tabla "Resumen de la sesion" de UBIKO tal como salen alli (distancias en km, con coma). Deja en blanco al portero que no haya entrenado. Si un portero ya tenia datos, aparecen para corregirlos.</p>';
        lista.forEach(function (p, i) {
            var d = yaUbiko[p.id] || null;
            h += '<div style="background:#1e293b;border-radius:10px;padding:12px;margin-bottom:10px">' +
                '<div style="font-weight:700;margin-bottom:8px">' + p.name + (d ? ' <span style="color:#5eead4;font-size:11px;font-weight:500">(con datos)</span>' : '') + '</div>' +
                '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px">';
            CMPFSES2_POR_CAMPOS.forEach(function (c) {
                h += '<div><label style="display:block;font-size:10px;color:#94a3b8;margin-bottom:3px">' + c.lbl + '</label>' +
                    '<input type="text" inputmode="decimal" id="cmpfses2-por-' + i + '-' + c.k + '" placeholder="' + c.ph + '" value="' + actual(d, c.k) + '" style="' + inp + '"></div>';
            });
            h += '</div></div>';
        });
        h += '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:6px">' +
            '<button class="cmpfses2-vbtn" onclick="cmPfSes2PorterosCerrar()">Cancelar</button>' +
            '<button class="cmpfses2-vbtn act" id="cmpfses2-por-guardar" onclick="cmPfSes2PorterosGuardar()">Guardar porteros</button></div></div>';

        var ov = document.createElement('div');
        ov.id = 'cmpfses2-por-overlay';
        ov.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,.75);z-index:9600;display:flex;justify-content:center;align-items:flex-start;padding:25px;overflow-y:auto';
        ov.onclick = function (e) { if (e.target === ov) cmPfSes2PorterosCerrar(); };
        ov.innerHTML = h;
        document.body.appendChild(ov);
    } catch (e) { showToast('Error: ' + (e.message || e), 'error'); }
}

async function cmPfSes2PorterosGuardar() {
    var rows = [], aviso = null;
    cmPfSes2Por.jugadores.forEach(function (p, i) {
        var val = {};
        CMPFSES2_POR_CAMPOS.forEach(function (c) {
            var el = document.getElementById('cmpfses2-por-' + i + '-' + c.k);
            val[c.k] = el ? el.value : '';
        });
        var fila = cmPfSes2PorteroFila(p.id, val);
        if (!fila) return;
        // Avisos de unidades: la distancia va en km, no en metros
        if (fila.total_distance_m !== null && fila.total_distance_m > 30000) aviso = p.name + ': la distancia va en km (por ejemplo 3,95), no en metros';
        if (fila.max_speed_kmh !== null && fila.max_speed_kmh > 45) aviso = p.name + ': revisa la velocidad maxima';
        rows.push(fila);
    });
    if (aviso) { showToast(aviso, 'error'); return; }
    if (!rows.length) { showToast('No has metido datos de ningun portero'); return; }

    var btn = document.getElementById('cmpfses2-por-guardar');
    if (btn) { btn.disabled = true; btn.textContent = 'Guardando...'; }
    try {
        var res = await supabaseClient.from('cm_pf_gps_player_data').upsert(rows, { onConflict: 'session_id,player_id,segment_name' });
        if (res.error) throw res.error;
        showToast(rows.length + (rows.length === 1 ? ' portero guardado' : ' porteros guardados'));
        var sid = cmPfSes2.ses.id;
        cmPfSes2PorterosCerrar();
        if (typeof cmPfVerSesionCompleta === 'function') cmPfVerSesionCompleta(sid);
        if (typeof cmPfCargarSesiones === 'function') cmPfCargarSesiones();
    } catch (e) {
        showToast('Error guardando: ' + (e.message || e), 'error');
        if (btn) { btn.disabled = false; btn.textContent = 'Guardar porteros'; }
    }
}

// ---------- Ficha del jugador (pestana GPS): ventana de una sesion segun la marca del GPS ----------
// Solo cambia para datos de otra marca (SoccerLab, UBIKO). Los del dispositivo propio abren la ventana de siempre.
function cmPfSes2EtiquetasMarca(marca) {
    if (marca === 'soccerlab') return { hsr: 'HSR>20,1', spr: 'HI>25', acc: 'ACC>2', dec: 'DEC>2', nombre: 'SoccerLab' };
    if (marca === 'ubiko') return { hsr: 'HSR', spr: 'Sprint', acc: 'ACC exp', dec: 'DEC exp', nombre: 'UBIKO' };
    return { hsr: 'HSR', spr: 'Sprint', acc: 'AccHI', dec: 'DecHI', nombre: '' };
}

function cmPfSes2MetricasJugador(s) {
    var ex = s.extra_metrics || {};
    var et = cmPfSes2EtiquetasMarca(ex.gps_brand);
    var lista = [
        { l: 'Min', v: s.duration_min, u: "'" },
        { l: 'TD', v: s.total_distance_m, u: 'm' },
        { l: 'm/min', v: ex.distance_per_min, u: '' },
        { l: 'Vmax', v: s.max_speed_kmh, u: 'km/h' },
        { l: et.spr, v: s.sprint_distance_m, u: 'm' },
        { l: et.hsr, v: s.hsr_distance_m, u: 'm' },
        { l: 'N.Sprint', v: s.sprint_count, u: '' },
        { l: et.acc, v: s.accel_count, u: '' },
        { l: et.dec, v: s.decel_count, u: '' },
        { l: 'P.Load', v: s.player_load, u: '' },
        { l: 'FC med', v: s.hr_avg, u: '' },
        { l: 'FC max', v: s.hr_max, u: '' },
        { l: 'TRIMP', v: ex.hr_trimp, u: '' },
        { l: 'HMLD', v: ex.hmld_m, u: 'm' },
        { l: 'P.Met', v: ex.avg_metabolic_power, u: 'W/kg' },
        { l: 'Spr. repetidos', v: ex.repeated_sprints, u: '' },
        { l: 'Acc altas', v: ex.acc_high, u: '' },
        { l: 'Dec altas', v: ex.dec_high, u: '' },
        { l: 'Cambios dir.', v: ex.cod, u: '' },
        { l: 'Impactos', v: ex.impacts_total, u: '' }
    ];
    return lista.filter(function (m) { return m.v !== null && m.v !== undefined && m.v !== ''; });
}

async function cmPfSes2VerSesionJugador(sessionId, original) {
    try {
        var sg = await supabaseClient.from('cm_pf_gps_player_data').select('*')
            .eq('session_id', sessionId).eq('player_id', cmPfJugadorActual.id).eq('archived', false).order('segment_name');
        var segs = sg.data || [];
        var otraMarca = segs.some(function (s) { return s.extra_metrics && s.extra_metrics.gps_brand; });
        if (!otraMarca) { original(sessionId); return; }

        var sr = await supabaseClient.from('cm_pf_gps_sessions').select('*').eq('id', sessionId).single();
        var ses = sr.data;
        if (!ses) return;
        var tipo = ses.session_type === 'match' ? 'Partido' : 'Entreno';
        var tit = ses.title || (ses.opponent ? 'vs ' + ses.opponent : 'Sesion');
        var zn = (cmPfGpsConfig && cmPfGpsConfig.zone_names) || ['Z1', 'Z2', 'Z3', 'Z4', 'Z5'];
        var colors = ['#3b82f6', '#22c55e', '#eab308', '#f97316', '#ef4444'];
        var marca = '';
        segs.forEach(function (s) { if (!marca && s.extra_metrics && s.extra_metrics.gps_brand) marca = cmPfSes2EtiquetasMarca(s.extra_metrics.gps_brand).nombre; });

        var html = '<div style="background:#0f172a;border:1px solid #fbbf24;border-radius:12px;padding:24px;max-width:600px;width:100%;max-height:80vh;overflow-y:auto"><div style="display:flex;justify-content:space-between;margin-bottom:6px"><h4 style="margin:0;color:#e2e8f0">' + cmPfFormatFecha(ses.session_date) + ' &middot; ' + tipo + ' &middot; ' + tit + '</h4><button style="background:none;border:none;color:#94a3b8;font-size:20px;cursor:pointer" onclick="this.closest(\'div[style*=fixed]\').remove()">&times;</button></div>';
        if (marca) html += '<div style="color:#93c5fd;font-size:11px;margin-bottom:12px">GPS ' + marca + '</div>';
        if (segs.length > 1) {
            html += '<div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:16px">';
            segs.forEach(function (s, i) { html += '<button class="cmpf-seg-btn' + (i === 0 ? ' active' : '') + '" onclick="cmPfSelSeg(this,' + i + ')" data-idx="' + i + '">' + s.segment_name + '</button>'; });
            html += '</div>';
        }
        segs.forEach(function (s, i) {
            html += '<div class="cmpf-seg-detail" style="' + (i > 0 ? 'display:none' : '') + '"><div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px">';
            cmPfSes2MetricasJugador(s).forEach(function (m) { html += '<span class="cmpf-metric-mini">' + m.l + ': <span>' + m.v + m.u + '</span></span>'; });
            html += '</div>';
            var zz = [s.z1_distance_m || 0, s.z2_distance_m || 0, s.z3_distance_m || 0, s.z4_distance_m || 0, s.z5_distance_m || 0].map(function (z) { return parseFloat(z) || 0; });
            var zt = zz.reduce(function (a, b) { return a + b; }, 0);
            if (zt > 0) {
                html += '<div style="margin-top:8px"><div style="color:#94a3b8;font-size:11px;margin-bottom:4px">Zonas de velocidad</div><div class="cmpf-zone-bar">';
                zz.forEach(function (z, j) { var pct = Math.round(z / zt * 100); if (pct > 0) html += '<div style="width:' + pct + '%;background:' + colors[j] + '">' + pct + '%</div>'; });
                html += '</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">';
                zz.forEach(function (z, j) { if (z > 0) html += '<span style="font-size:10px;color:' + colors[j] + '">' + zn[j] + ': ' + Math.round(z) + 'm</span>'; });
                html += '</div></div>';
            }
            if (s.notes) html += '<div style="color:#64748b;font-size:12px;margin-top:8px">' + s.notes + '</div>';
            html += '</div>';
        });
        html += '</div>';
        var ov = document.createElement('div');
        ov.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,.6);z-index:9500;display:flex;justify-content:center;align-items:center;padding:20px';
        ov.onclick = function (e) { if (e.target === ov) document.body.removeChild(ov); };
        ov.innerHTML = html;
        document.body.appendChild(ov);
    } catch (e) { showToast('Error cargando sesion'); }
}

(function () {
    var intentos = 0;
    var t = setInterval(function () {
        intentos++;
        if (typeof cmPfVerSesionGps === 'function' || intentos > 600) {
            clearInterval(t);
            if (typeof cmPfVerSesionGps === 'function') {
                var original = cmPfVerSesionGps;
                cmPfVerSesionGps = function (sessionId) { return cmPfSes2VerSesionJugador(sessionId, original); };
            }
        }
    }, 300);
})();

// ---------- Vista GRAFICAS ----------
function cmPfSes2HtmlGraficas(filas) {
    if (typeof Chart === 'undefined') {
        return '<div style="color:#fca5a5;padding:30px;text-align:center">Chart.js no esta disponible</div>';
    }
    var metricaOpts = '';
    CMPFSES2_COLS.forEach(function (c) {
        if (c.k === 'min') return;
        metricaOpts += '<option value="' + c.k + '"' + (cmPfSes2.metrica === c.k ? ' selected' : '') + '>' + c.lbl + '</option>';
    });

    if (!cmPfSes2.jugadorRadar && filas.length) cmPfSes2.jugadorRadar = filas[0].pid;
    var radarOpts = '';
    filas.forEach(function (f) {
        radarOpts += '<option value="' + f.pid + '"' + (cmPfSes2.jugadorRadar === f.pid ? ' selected' : '') + '>' + f.nombre + '</option>';
    });

    var altura = Math.max(220, filas.length * 26 + 60);

    return '<div class="cmpfses2-gbox">' +
            '<h4>Comparativa por metrica' +
                '<select class="cmpfses2-sel" onchange="cmPfSes2CambiarMetrica(this.value)">' + metricaOpts + '</select>' +
            '</h4>' +
            '<div class="cmpfses2-gwrap" style="height:' + altura + 'px"><canvas id="cmpfses2-cbar"></canvas></div>' +
        '</div>' +
        '<div class="cmpfses2-gbox">' +
            '<h4>Distancia por zonas de velocidad</h4>' +
            '<div class="cmpfses2-gwrap" style="height:' + altura + 'px"><canvas id="cmpfses2-czonas"></canvas></div>' +
        '</div>' +
        '<div class="cmpfses2-gbox">' +
            '<h4>Perfil del jugador vs media del equipo' +
                '<select class="cmpfses2-sel" onchange="cmPfSes2CambiarRadar(this.value)">' + radarOpts + '</select>' +
            '</h4>' +
            '<div class="cmpfses2-gwrap" style="height:340px;max-width:520px;margin:0 auto"><canvas id="cmpfses2-cradar"></canvas></div>' +
            '<div class="cmpfses2-leyenda" style="text-align:center">Cada eje se expresa como % del maximo del grupo en esta sesion</div>' +
        '</div>';
}

function cmPfSes2PintarGraficas(filas) {
    if (typeof Chart === 'undefined' || !filas.length) return;
    var gris = '#94a3b8', reja = '#1e293b';

    var mk = cmPfSes2.metrica;
    var mcol = null;
    CMPFSES2_COLS.forEach(function (c) { if (c.k === mk) mcol = c; });
    var ordenadas = filas.slice().sort(function (a, b) {
        var va = a[mk] === null ? -Infinity : a[mk], vb = b[mk] === null ? -Infinity : b[mk];
        return vb - va;
    });
    var s = cmPfSes2Stats(filas, mk);
    var colores = ordenadas.map(function (f) {
        if (f[mk] === null || !s || s.sd === 0) return '#3b82f6';
        var z = (f[mk] - s.media) / s.sd;
        return z >= 0.75 ? '#4ade80' : (z <= -0.75 ? '#f87171' : '#3b82f6');
    });
    var elBar = document.getElementById('cmpfses2-cbar');
    if (elBar) {
        cmPfSes2.charts.push(new Chart(elBar, {
            type: 'bar',
            data: {
                labels: ordenadas.map(function (f) { return f.nombre; }),
                datasets: [{ label: mcol ? mcol.lbl : mk, data: ordenadas.map(function (f) { return f[mk]; }), backgroundColor: colores, borderRadius: 4 }]
            },
            options: {
                indexAxis: 'y', responsive: true, maintainAspectRatio: false,
                plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (ctx) { return (mcol ? mcol.lbl : mk) + ': ' + ctx.raw + (s ? '  (media ' + (Math.round(s.media * 10) / 10) + ')' : ''); } } } },
                scales: {
                    x: { ticks: { color: gris }, grid: { color: reja } },
                    y: { ticks: { color: '#e2e8f0', font: { size: 11 } }, grid: { display: false } }
                }
            }
        }));
    }

    var zn = (typeof cmPfGpsConfig !== 'undefined' && cmPfGpsConfig && cmPfGpsConfig.zone_names) || ['Z1', 'Z2', 'Z3', 'Z4', 'Z5'];
    var zcolors = ['#3b82f6', '#22c55e', '#eab308', '#f97316', '#ef4444'];
    var porTd = filas.slice().sort(function (a, b) { return (b.td || 0) - (a.td || 0); });
    var dsZonas = [];
    for (var zi = 0; zi < 5; zi++) {
        dsZonas.push({
            label: zn[zi] || ('Z' + (zi + 1)),
            data: porTd.map(function (f) { return Math.round(f.z[zi] || 0); }),
            backgroundColor: zcolors[zi], borderRadius: 2
        });
    }
    var elZ = document.getElementById('cmpfses2-czonas');
    if (elZ) {
        cmPfSes2.charts.push(new Chart(elZ, {
            type: 'bar',
            data: { labels: porTd.map(function (f) { return f.nombre; }), datasets: dsZonas },
            options: {
                indexAxis: 'y', responsive: true, maintainAspectRatio: false,
                plugins: { legend: { labels: { color: gris, boxWidth: 12, font: { size: 10 } } } },
                scales: {
                    x: { stacked: true, ticks: { color: gris }, grid: { color: reja }, title: { display: true, text: 'metros', color: gris, font: { size: 10 } } },
                    y: { stacked: true, ticks: { color: '#e2e8f0', font: { size: 11 } }, grid: { display: false } }
                }
            }
        }));
    }

    var ejes = [
        { k: 'mmin',   lbl: 'm/min' },
        { k: 'hsrmin', lbl: 'HSR/min' },
        { k: 'spr',    lbl: 'Sprint(m)' },
        { k: 'nspr',   lbl: 'N.Sprints' },
        { k: 'vmax',   lbl: 'Vmax' },
        { k: 'acc',    lbl: 'ACC' },
        { k: 'dec',    lbl: 'DEC' }
    ];
    var jug = null;
    filas.forEach(function (f) { if (f.pid === cmPfSes2.jugadorRadar) jug = f; });
    if (!jug) jug = filas[0];
    var norm = function (v, k) {
        var st = cmPfSes2Stats(filas, k);
        if (v === null || !st || st.max <= 0) return 0;
        return Math.round(v / st.max * 100);
    };
    var dJug = ejes.map(function (e) { return norm(jug[e.k], e.k); });
    var dMed = ejes.map(function (e) {
        var st = cmPfSes2Stats(filas, e.k);
        return st && st.max > 0 ? Math.round(st.media / st.max * 100) : 0;
    });
    var elR = document.getElementById('cmpfses2-cradar');
    if (elR) {
        cmPfSes2.charts.push(new Chart(elR, {
            type: 'radar',
            data: {
                labels: ejes.map(function (e) { return e.lbl; }),
                datasets: [
                    { label: jug.nombre, data: dJug, borderColor: '#14b8a6', backgroundColor: 'rgba(20,184,166,.25)', pointBackgroundColor: '#14b8a6' },
                    { label: 'Media equipo', data: dMed, borderColor: '#94a3b8', backgroundColor: 'rgba(148,163,184,.12)', pointBackgroundColor: '#94a3b8', borderDash: [5, 4] }
                ]
            },
            options: {
                responsive: true, maintainAspectRatio: false,
                plugins: { legend: { labels: { color: gris, boxWidth: 12, font: { size: 11 } } } },
                scales: { r: {
                    min: 0, max: 100,
                    ticks: { display: false },
                    grid: { color: reja }, angleLines: { color: reja },
                    pointLabels: { color: '#e2e8f0', font: { size: 11 } }
                } }
            }
        }));
    }
}

// ---------- Exportacion ----------
function cmPfSes2NombreArchivo(ext) {
    var ses = cmPfSes2.ses;
    var tit = (ses.title || (ses.opponent ? 'vs ' + ses.opponent : 'sesion'))
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').toLowerCase();
    return 'gps_' + ses.session_date + '_' + (tit || 'sesion') + '.' + ext;
}

function cmPfSes2ExportCsv() {
    var filas = cmPfSes2Filas();
    var col = cmPfSes2.sortCol, dir = cmPfSes2.sortDir;
    filas.sort(function (a, b) {
        var va = a[col], vb = b[col];
        if (va === null || va === undefined) return 1;
        if (vb === null || vb === undefined) return -1;
        if (typeof va === 'string') return va.localeCompare(vb) * dir;
        return (va - vb) * dir;
    });

    var conHist = cmPfSes2.histCargado && Object.keys(cmPfSes2.hist).length > 0;
    var zn = (typeof cmPfGpsConfig !== 'undefined' && cmPfGpsConfig && cmPfGpsConfig.zone_names) || ['Z1', 'Z2', 'Z3', 'Z4', 'Z5'];

    // Numero con coma decimal para Excel es-ES
    var num = function (v, dec) {
        if (v === null || v === undefined || isNaN(v)) return '';
        var n = dec === 0 ? Math.round(v) : Math.round(v * 10) / 10;
        return String(n).replace('.', ',');
    };

    var cab = ['Jugador', 'Posicion'];
    CMPFSES2_COLS.forEach(function (c) { cab.push(c.lbl); });
    zn.forEach(function (z, i) { cab.push((z || ('Z' + (i + 1))) + ' (m)'); });
    if (conHist) CMPFSES2_HISTKEYS.forEach(function (k) { cab.push('vs4sem ' + k + ' (%)'); });

    var lineas = [cab.join(';')];
    filas.forEach(function (f) {
        var l = ['"' + f.nombre.replace(/"/g, '""') + '"', '"' + (f.pos || '') + '"'];
        CMPFSES2_COLS.forEach(function (c) { l.push(num(f[c.k], c.dec)); });
        f.z.forEach(function (v) { l.push(num(v, 1)); });
        if (conHist) CMPFSES2_HISTKEYS.forEach(function (k) {
            var d = cmPfSes2Delta(f, k);
            l.push(d === null ? '' : String(d));
        });
        lineas.push(l.join(';'));
    });

    var porteros = cmPfSes2FilasPorteros();
    if (porteros.length) {
        var colsP = cmPfSes2ColsPorteros(porteros);
        lineas.push('');
        lineas.push('Porteros (GPS UBIKO)');
        lineas.push(['Jugador', 'Posicion'].concat(colsP.map(function (c) { return c.lbl; })).join(';'));
        porteros.forEach(function (f) {
            var l = ['"' + f.nombre.replace(/"/g, '""') + '"', '"' + (f.pos || '') + '"'];
            colsP.forEach(function (c) { l.push(num(f[c.k], c.dec)); });
            lineas.push(l.join(';'));
        });
    }

    // BOM para que Excel abra el CSV con la codificacion correcta
    var blob = new Blob(['\uFEFF' + lineas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = cmPfSes2NombreArchivo('csv');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(a.href);
    if (typeof showToast === 'function') showToast('CSV descargado');
}

function cmPfSes2ExportPdf() {
    if (!window.jspdf || !window.jspdf.jsPDF) {
        if (typeof showToast === 'function') showToast('jsPDF no esta disponible', 'error');
        return;
    }
    var ses = cmPfSes2.ses;
    var filas = cmPfSes2Filas();
    var col = cmPfSes2.sortCol, dir = cmPfSes2.sortDir;
    filas.sort(function (a, b) {
        var va = a[col], vb = b[col];
        if (va === null || va === undefined) return 1;
        if (vb === null || vb === undefined) return -1;
        if (typeof va === 'string') return va.localeCompare(vb) * dir;
        return (va - vb) * dir;
    });
    var stats = {};
    CMPFSES2_COLS.forEach(function (c) { stats[c.k] = cmPfSes2Stats(filas, c.k); });

    var doc = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    var tipo = ses.session_type === 'match' ? 'Partido' : 'Entrenamiento';
    var tit = ses.title || (ses.opponent ? 'vs ' + ses.opponent : 'Sesion');
    var fechaFmt = typeof cmPfFormatFecha === 'function' ? cmPfFormatFecha(ses.session_date) : ses.session_date;

    // Cabecera
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, 297, 22, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(14);
    doc.setFont(undefined, 'bold');
    doc.text('Informe GPS - ' + tipo, 12, 9);
    doc.setFontSize(10);
    doc.setFont(undefined, 'normal');
    doc.text(fechaFmt + '  |  ' + tit + (ses.duration_min ? '  |  ' + ses.duration_min + ' min' : '') + '  |  Segmento ' + cmPfSes2.segmento, 12, 16);

    // Chips de destacados como lineas de texto
    var chips = cmPfSes2Chips(filas, stats);
    var y = 28;
    doc.setFontSize(8);
    chips.forEach(function (c) {
        if (y > 45) return; // limitar espacio de cabecera
        if (c.tipo === 'alerta') doc.setTextColor(180, 30, 30);
        else if (c.tipo === 'aviso') doc.setTextColor(180, 120, 0);
        else doc.setTextColor(60, 60, 60);
        doc.text('- ' + c.texto, 12, y);
        y += 4;
    });
    doc.setTextColor(0, 0, 0);

    // Tabla principal
    var zn = (typeof cmPfGpsConfig !== 'undefined' && cmPfGpsConfig && cmPfGpsConfig.zone_names) || ['Z1', 'Z2', 'Z3', 'Z4', 'Z5'];
    var head = ['Jugador', 'Pos'];
    CMPFSES2_COLS.forEach(function (c) { head.push(c.lbl); });
    head.push('Zonas ' + zn.map(function (z, i) { return z || ('Z' + (i + 1)); }).join('/') + ' (m)');

    var fmt = function (v, dec) {
        if (v === null || v === undefined || isNaN(v)) return '-';
        return String(dec === 0 ? Math.round(v) : Math.round(v * 10) / 10);
    };
    var body = filas.map(function (f) {
        var l = [f.nombre, f.pos || ''];
        CMPFSES2_COLS.forEach(function (c) {
            var t = fmt(f[c.k], c.dec);
            if (c.k === 'pvmax' && t !== '-') t += '%';
            l.push(t);
        });
        l.push(f.z.map(function (v) { return Math.round(v); }).join('/'));
        return l;
    });

    // Filas de resumen
    var foot = [];
    ['media', 'sd', 'max', 'min'].forEach(function (tipoR) {
        var lbl = { media: 'MEDIA', sd: 'DESV.TIP', max: 'MAX', min: 'MIN' }[tipoR];
        var l = [lbl, ''];
        CMPFSES2_COLS.forEach(function (c) {
            var s = stats[c.k];
            var v = s ? (tipoR === 'sd' ? s.sd : s[tipoR === 'media' ? 'media' : tipoR]) : null;
            l.push(v !== null ? String(Math.round(v * 10) / 10) : '-');
        });
        l.push('');
        foot.push(l);
    });
    // Medias por posicion
    var posiciones = {};
    filas.forEach(function (f) {
        var p = f.pos || 'sin posicion';
        if (!posiciones[p]) posiciones[p] = [];
        posiciones[p].push(f);
    });
    var posKeys = Object.keys(posiciones);
    if (posKeys.length > 1) {
        posKeys.sort();
        posKeys.forEach(function (p) {
            var l = ['MEDIA ' + p.toUpperCase(), '(' + posiciones[p].length + ')'];
            CMPFSES2_COLS.forEach(function (c) {
                var st = cmPfSes2Stats(posiciones[p], c.k);
                l.push(st ? String(Math.round(st.media * 10) / 10) : '-');
            });
            l.push('');
            foot.push(l);
        });
    }

    doc.autoTable({
        startY: Math.max(y + 2, 32),
        head: [head],
        body: body,
        foot: foot,
        styles: { fontSize: 7, cellPadding: 1.5, halign: 'right' },
        columnStyles: { 0: { halign: 'left', fontStyle: 'bold' }, 1: { halign: 'left' } },
        headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 6.5, halign: 'right' },
        footStyles: { fillColor: [240, 240, 240], textColor: [60, 60, 60], fontSize: 6.5, halign: 'right' },
        theme: 'grid'
    });

    // Porteros con GPS UBIKO: tabla aparte
    var porteros = cmPfSes2FilasPorteros();
    if (porteros.length) {
        var colsP = cmPfSes2ColsPorteros(porteros);
        doc.autoTable({
            startY: doc.lastAutoTable.finalY + 6,
            head: [['Porteros (GPS UBIKO)', 'Pos'].concat(colsP.map(function (c) { return c.lbl; }))],
            body: porteros.map(function (f) {
                return [f.nombre, f.pos || ''].concat(colsP.map(function (c) { return fmt(f[c.k], c.dec); }));
            }),
            styles: { fontSize: 7, cellPadding: 1.5, halign: 'right' },
            columnStyles: { 0: { halign: 'left', fontStyle: 'bold' }, 1: { halign: 'left' } },
            headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 6.5, halign: 'right' },
            theme: 'grid',
            tableWidth: 'wrap'
        });
    }

    // Pie
    var yFin = doc.lastAutoTable.finalY + 6;
    doc.setFontSize(7);
    doc.setTextColor(120, 120, 120);
    doc.text('%VmaxInd: velocidad del dia respecto a la maxima historica del jugador en sesiones anteriores. Zonas: ' +
        zn.join(' / ') + ' km/h segun configuracion del club.', 12, Math.min(yFin, 200));
    doc.text('Generado con TopLiderCoach el ' + new Date().toLocaleDateString('es-ES') + ' a las ' + new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }), 12, Math.min(yFin + 4, 204));

    doc.save(cmPfSes2NombreArchivo('pdf'));
    if (typeof showToast === 'function') showToast('PDF descargado');
}

console.log('[PrepFisica] cm-prepfisica-sesion.js v7 cargado (tabla + graficas + historico + PDF/CSV + marcas de GPS + porteros)');
