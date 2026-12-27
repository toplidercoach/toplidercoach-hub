// ========== PDZ-CARGA.JS - TopLiderCoach HUB ==========
// Panel de carga del microciclo dentro de Periodizacion.
// Carga INTERNA: sRPE = RPE x minutos (sesiones: asistencia_sesiones; partidos: asistencia_partidos o match_player_stats).
// Carga EXTERNA: GPS de Preparacion Fisica (cm_pf_gps_sessions + cm_pf_gps_player_data). Si no hay GPS, solo se muestra la interna.
// Entrega 1: matriz jugador x dia con la metrica elegida, total del periodo y % respecto al partido del jugador.
// Entrega 2: referencia de equipo para el % (partido completo >= 60 min) y perfiles gemelos (tabla pdz_gemelos).
// Entrega 3: % contra el perfil de partido a 90' (vista cm_pf_perfil_partido), etiqueta MD por dia, bandas por dia
//            (cm_pf_gps_config.md_bands) con semaforo por celda / equipo y acumulado SEMANA (MD-4..MD-1).
// Se pinta en #pdz-carga-periodo (lo crea periodizacion.js) al abrir el detalle de un periodo.

var pdzCg = { periodo: null, datos: null, metrica: 'srpe' };

var PDZ_CG_METRICAS = {
    srpe:   { label: 'sRPE (UA)',        tipo: 'interna', color: '#f59e0b', dec: 0 },
    td:     { label: 'Distancia (m)',    tipo: 'externa', color: '#3b82f6', dec: 0 },
    hsr:    { label: 'HSR >19 (m)',      tipo: 'externa', color: '#06b6d4', dec: 0 },
    hsr21:  { label: '>21 km/h (m)',     tipo: 'externa', color: '#0ea5e9', dec: 0 },
    sprint: { label: 'Sprint >24 (m)',   tipo: 'externa', color: '#a855f7', dec: 0 },
    nspr:   { label: 'N. sprints',       tipo: 'externa', color: '#8b5cf6', dec: 1 },
    accdec: { label: 'Acel + Fren >3',   tipo: 'externa', color: '#ec4899', dec: 0 },
    acc4:   { label: 'Acel >4',          tipo: 'externa', color: '#f97316', dec: 0 },
    dec4:   { label: 'Fren >4',          tipo: 'externa', color: '#ef4444', dec: 0 },
    pl:     { label: 'Player Load',      tipo: 'externa', color: '#10b981', dec: 0 }
};

// Datos con fila "Planificado" (los que tienen ritmo medido por ejercicio)
var PDZ_CG_CON_PLAN = { td: 1, hsr: 1, sprint: 1, accdec: 1, hsr21: 1, nspr: 1, acc4: 1, dec4: 1 };

function pdzCgISO(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function pdzCgDias(desde, hasta) {
    var out = [];
    var d = new Date(desde + 'T12:00:00');
    var fin = new Date(hasta + 'T12:00:00');
    while (d <= fin) { out.push(pdzCgISO(d)); d.setDate(d.getDate() + 1); }
    return out;
}

// ---------- Carga de datos ----------
async function pdzCargaMicro(periodo) {
    var cont = document.getElementById('pdz-carga-periodo');
    if (!cont || !periodo) return;
    pdzCg.periodo = periodo;
    pdzCg.datos = null;

    var dias = pdzCgDias(periodo.date_start, periodo.date_end);
    if (dias.length > 21) {
        cont.innerHTML = '<div style="padding:10px 14px;background:#1e293b;border-radius:8px;font-size:12px;color:#94a3b8">La carga jugador a jugador se muestra en periodos de hasta 21 dias (microciclos). Abre un microciclo para verla.</div>';
        return;
    }

    cont.innerHTML = '<div style="color:#64748b;font-size:12px">Calculando carga del periodo...</div>';

    try {
        // 1. Plantilla de la temporada
        var idTemporada = (typeof seasonId !== 'undefined' && seasonId) ? seasonId : null;
        if (!idTemporada) {
            var { data: temp } = await supabaseClient.from('seasons').select('id').eq('club_id', clubId).eq('is_active', true).single();
            idTemporada = temp ? temp.id : null;
        }
        var { data: plantilla, error: errPl } = await supabaseClient
            .from('season_players')
            .select('player_id, players(id, name, status, fecha_baja)')
            .eq('season_id', idTemporada);
        if (errPl) console.error('Plantilla carga micro:', errPl);
        var jugadores = (plantilla || []).filter(function(sp) {
            if (!sp.players) return false;
            // Fuera los jugadores en baja anterior al inicio del micro
            if (sp.players.status === 'baja' && sp.players.fecha_baja && sp.players.fecha_baja <= periodo.date_start) return false;
            return true;
        }).map(function(sp) {
            return { id: sp.player_id, nombre: sp.players.name, dorsal: '', pos: '' };
        }).sort(function(a, b) { return (a.nombre || '').localeCompare(b.nombre || '', 'es'); });

        // 2. Sesiones y RPE de jugadores
        var { data: sesiones } = await supabaseClient
            .from('training_sessions')
            .select('id, session_date, duration_minutes, warm_up, main_part, cool_down, pre_field_work, post_field_work')
            .eq('club_id', clubId)
            .gte('session_date', periodo.date_start)
            .lte('session_date', periodo.date_end);
        sesiones = sesiones || [];
        var sesMap = {};
        sesiones.forEach(function(s) { sesMap[s.id] = s; });

        var asisSes = [];
        if (sesiones.length > 0) {
            var { data: a1 } = await supabaseClient
                .from('asistencia_sesiones')
                .select('sesion_id, jugador_id, asistio, rpe, duracion_real')
                .in('sesion_id', sesiones.map(function(s) { return s.id; }));
            asisSes = a1 || [];
        }

        // 3. Partidos y RPE de partido (jugador > staff)
        var { data: partidos } = await supabaseClient
            .from('matches')
            .select('id, match_date, opponent')
            .eq('club_id', clubId)
            .gte('match_date', periodo.date_start)
            .lte('match_date', periodo.date_end);
        partidos = partidos || [];
        var parMap = {};
        partidos.forEach(function(p) { parMap[p.id] = p; });

        var asisPar = [], mps = [];
        if (partidos.length > 0) {
            var idsP = partidos.map(function(p) { return p.id; });
            var { data: a2 } = await supabaseClient
                .from('asistencia_partidos')
                .select('partido_id, jugador_id, rpe, duracion_real')
                .in('partido_id', idsP);
            asisPar = a2 || [];
            var { data: a3 } = await supabaseClient
                .from('match_player_stats')
                .select('match_id, player_id, minutes_played, rpe')
                .in('match_id', idsP);
            mps = a3 || [];
        }

        // 4. GPS (Preparacion Fisica). Si las tablas no existen o no hay datos, hayGps = false
        var gpsSes = [], gpsRows = [];
        try {
            var { data: g1, error: eG1 } = await supabaseClient
                .from('cm_pf_gps_sessions')
                .select('id, session_date, session_type, opponent')
                .eq('club_id', clubId)
                .gte('session_date', periodo.date_start)
                .lte('session_date', periodo.date_end)
                .or('archived.is.null,archived.eq.false');
            if (!eG1 && g1 && g1.length > 0) {
                gpsSes = g1;
                var { data: g2 } = await supabaseClient
                    .from('cm_pf_gps_player_data')
                    .select('session_id, player_id, segment_name, duration_min, total_distance_m, hsr_distance_m, sprint_distance_m, sprint_count, accel_count, decel_count, player_load, extra_metrics')
                    .in('session_id', gpsSes.map(function(s) { return s.id; }))
                    .or('archived.is.null,archived.eq.false');
                gpsRows = g2 || [];
            }
        } catch (eGps) { console.warn('GPS no disponible:', eGps); }

        // Puente club_players (Club Mode) -> players (HUB): por legacy_player_id y, si no, por nombre
        var cps = [];
        var puente = {};
        var idsPlantilla = {}, porNombre = {};
        jugadores.forEach(function(j) { idsPlantilla[j.id] = true; porNombre[pdzCgNorm(j.nombre)] = j.id; });
        try {
            var { data: cpsData } = await supabaseClient.from('club_players').select('id, name, legacy_player_id, positions_main, position_detail').eq('club_id', clubId);
            cps = cpsData || [];
            cps.forEach(function(cp) {
                var hubId = null;
                if (cp.legacy_player_id && idsPlantilla[cp.legacy_player_id]) hubId = cp.legacy_player_id;
                else if (porNombre[pdzCgNorm(cp.name)]) hubId = porNombre[pdzCgNorm(cp.name)];
                if (hubId) {
                    puente[cp.id] = hubId;
                    var j = jugadores.find(function(x) { return x.id === hubId; });
                    if (j) j.pos = cp.position_detail || (Array.isArray(cp.positions_main) ? cp.positions_main[0] : '') || '';
                }
            });
        } catch (eCp) { console.warn('club_players no disponible:', eCp); }
        if (gpsRows.length > 0) {
            gpsRows.forEach(function(r) { if (!idsPlantilla[r.player_id] && puente[r.player_id]) r.player_id = puente[r.player_id]; });
        }

        // Entrega 3: perfil de rendimiento en partido (proyectado a 90') y bandas MD de la config
        var perfil = {}, perfilEquipo = null, bandas = null, tolerancia = 10, minRec = 45;
        try {
            var { data: pf } = await supabaseClient.from('cm_pf_perfil_partido').select('*').eq('club_id', clubId);
            var acc = { td: [], hsr: [], sprint: [], accdec: [], pl: [], hsr21: [], nspr: [], acc4: [], dec4: [] };
            (pf || []).forEach(function(p) {
                var hubId = idsPlantilla[p.player_id] ? p.player_id : puente[p.player_id];
                if (!hubId) return;
                var fila = {
                    td: parseFloat(p.total_distance_90) || 0,
                    hsr: parseFloat(p.hsr_90) || 0,
                    sprint: parseFloat(p.sprint_90) || 0,
                    accdec: (parseFloat(p.accel_90) || 0) + (parseFloat(p.decel_90) || 0),
                    pl: parseFloat(p.player_load_90) || 0, hsr21: parseFloat(p.hid21_90) || 0, nspr: parseFloat(p.sprint_count_90) || 0, acc4: parseFloat(p.acc40_90) || 0, dec4: parseFloat(p.dec40_90) || 0,
                    n: p.n_partidos, nReales: p.n_reales, pctReal: parseFloat(p.pct_real) || 0
                };
                perfil[hubId] = fila;
                Object.keys(acc).forEach(function(k) { if (fila[k] > 0) acc[k].push(fila[k]); });
            });
            perfilEquipo = {};
            Object.keys(acc).forEach(function(k) { perfilEquipo[k] = acc[k].length ? acc[k].reduce(function(a, b) { return a + b; }, 0) / acc[k].length : 0; });
        } catch (ePf) { console.warn('Perfil de partido no disponible:', ePf); }
        try {
            var { data: cfg } = await supabaseClient.from('cm_pf_gps_config').select('md_bands, md_tolerancia, md_min_recuperacion').eq('club_id', clubId).maybeSingle();
            if (cfg && cfg.md_bands) { bandas = cfg.md_bands; tolerancia = cfg.md_tolerancia || 10; minRec = cfg.md_min_recuperacion || 45; }
        } catch (eCfg) { console.warn('Config GPS no disponible:', eCfg); }

        // Etiqueta MD de cada dia: MD (partido), MD+1 (dia despues), MD-n (dias antes del siguiente partido)
        var fechasMatch = partidos.map(function(p) { return p.match_date; });
        var fechaPrevia = null;
        var minPartido = {};
        try {
            var { data: ant } = await supabaseClient.from('matches').select('id, match_date').eq('club_id', clubId).lt('match_date', periodo.date_start).order('match_date', { ascending: false }).limit(1);
            if (ant && ant.length) {
                fechaPrevia = ant[0].match_date;
                fechasMatch.push(fechaPrevia);
                var { data: mpsAnt } = await supabaseClient.from('match_player_stats').select('player_id, minutes_played').eq('match_id', ant[0].id);
                (mpsAnt || []).forEach(function(x) { if (x.minutes_played !== null && x.minutes_played !== undefined) { if (!minPartido[x.player_id]) minPartido[x.player_id] = {}; minPartido[x.player_id][fechaPrevia] = x.minutes_played; } });
            }
        } catch (eAnt) {}
        // Minutos del partido anterior desde el GPS, para quien no los tenga en las estadisticas.
        // Si el partido tiene GPS y nadie tiene minutos en estadisticas, quien no lleva GPS en el partido cuenta como "no jugo".
        var minFuente = {};
        try {
            if (fechaPrevia) {
                var rGm = await supabaseClient.from('cm_pf_gps_sessions').select('id').eq('club_id', clubId).eq('session_type', 'match').eq('session_date', fechaPrevia).or('archived.is.null,archived.eq.false');
                var idsGm = (rGm.data || []).map(function(x) { return x.id; });
                if (idsGm.length) {
                    var rGd = await supabaseClient.from('cm_pf_gps_player_data').select('player_id, segment_name, duration_min, extra_metrics').in('session_id', idsGm).or('archived.is.null,archived.eq.false');
                    var minGps = {};
                    (rGd.data || []).forEach(function(r) {
                        if (r.segment_name && String(r.segment_name).trim().toUpperCase() !== 'TOTAL') return;
                        var hub = idsPlantilla[r.player_id] ? r.player_id : puente[r.player_id];
                        if (!hub) return;
                        var mn = parseFloat((r.extra_metrics || {}).duration_exact_min) || parseFloat(r.duration_min) || 0;
                        if (mn > 0) minGps[hub] = Math.max(minGps[hub] || 0, mn);
                    });
                    if (Object.keys(minGps).length) {
                        var hayStats = jugadores.some(function(j) { return minPartido[j.id] && minPartido[j.id][fechaPrevia] !== undefined; });
                        jugadores.forEach(function(j) {
                            if (minPartido[j.id] && minPartido[j.id][fechaPrevia] !== undefined) return;
                            var fuente = null, mn = null;
                            if (minGps[j.id]) { mn = Math.round(minGps[j.id]); fuente = 'gps'; }
                            else if (!hayStats) { mn = 0; fuente = 'singps'; }
                            if (fuente === null) return;
                            if (!minPartido[j.id]) minPartido[j.id] = {};
                            minPartido[j.id][fechaPrevia] = mn;
                            if (!minFuente[j.id]) minFuente[j.id] = {};
                            minFuente[j.id][fechaPrevia] = fuente;
                        });
                    }
                }
            }
        } catch (eGm) { console.warn('Minutos del partido desde GPS no disponibles:', eGm); }
        try {
            var { data: sig } = await supabaseClient.from('matches').select('match_date').eq('club_id', clubId).gt('match_date', periodo.date_end).order('match_date', { ascending: true }).limit(1);
            if (sig && sig.length) fechasMatch.push(sig[0].match_date);
        } catch (eSig) {}
        fechasMatch.sort();
        var mdLabel = {};
        dias.forEach(function(f) {
            var t = new Date(f + 'T12:00:00').getTime();
            var prev = null, next = null;
            fechasMatch.forEach(function(fm) {
                var tm = new Date(fm + 'T12:00:00').getTime();
                if (tm === t) { prev = 0; next = 0; }
                else if (tm < t && (prev === null || t - tm < prev)) prev = t - tm;
                else if (tm > t && (next === null || tm - t < next)) next = tm - t;
            });
            var dPrev = prev === null ? null : Math.round(prev / 864e5);
            var dNext = next === null ? null : Math.round(next / 864e5);
            if (dPrev === 0) mdLabel[f] = 'MD';
            else if (dPrev === 1) mdLabel[f] = 'MD+1';
            else if (dPrev === 2) mdLabel[f] = 'MD+2';
            else if (dNext !== null && dNext <= 6) mdLabel[f] = 'MD-' + dNext;
            else if (dPrev !== null && dPrev <= 3) mdLabel[f] = 'MD+' + dPrev;
            else mdLabel[f] = '';
        });

        // Gemelos configurados (jugador sin GPS -> jugador con GPS del que estimar)
        var gemelos = {};
        try {
            var { data: gm } = await supabaseClient.from('pdz_gemelos').select('player_id, gemelo_id').eq('club_id', clubId);
            (gm || []).forEach(function(g) { gemelos[g.player_id] = g.gemelo_id; });
        } catch (eGm) { console.warn('pdz_gemelos no disponible:', eGm); }

        // ---------- Calculo por jugador y dia ----------
        var fechasPartido = {};
        partidos.forEach(function(p) { fechasPartido[p.match_date] = p.opponent || 'Partido'; });
        var gpsSesMap = {};
        gpsSes.forEach(function(s) { gpsSesMap[s.id] = s; });

        // Estructura: datos[jugadorId][fecha] = { srpe, td, hsr, sprint, accdec, pl, gpsReal }
        var datos = {};
        function celda(jid, fecha) {
            if (!datos[jid]) datos[jid] = {};
            if (!datos[jid][fecha]) datos[jid][fecha] = { srpe: 0, td: 0, hsr: 0, sprint: 0, accdec: 0, pl: 0, hsr21: 0, nspr: 0, acc4: 0, dec4: 0, gpsReal: false, rpe: null };
            return datos[jid][fecha];
        }

        // Interna: sesiones
        asisSes.forEach(function(a) {
            var s = sesMap[a.sesion_id];
            if (!s || a.asistio === false || a.rpe === null || a.rpe === undefined) return;
            var min = a.duracion_real || (typeof pdzDuracionSesion === 'function' ? pdzDuracionSesion(s) : (s.duration_minutes || 0));
            var c = celda(a.jugador_id, s.session_date);
            c.srpe += a.rpe * min;
            c.rpe = a.rpe;
        });

        // Interna: partidos. Minutos: match_player_stats > duracion_real > 90. RPE: jugador > staff
        var mpsMap = {};
        mps.forEach(function(m) {
            mpsMap[m.match_id + '|' + m.player_id] = m;
            var p = parMap[m.match_id];
            if (p && m.minutes_played) { if (!minPartido[m.player_id]) minPartido[m.player_id] = {}; minPartido[m.player_id][p.match_date] = m.minutes_played; }
        });
        var vistos = {};
        asisPar.forEach(function(a) {
            var p = parMap[a.partido_id]; if (!p) return;
            var st = mpsMap[a.partido_id + '|' + a.jugador_id] || {};
            var rpe = (a.rpe !== null && a.rpe !== undefined) ? a.rpe : st.rpe;
            if (rpe === null || rpe === undefined) return;
            var min = st.minutes_played || a.duracion_real || 90;
            var c = celda(a.jugador_id, p.match_date);
            c.srpe += rpe * min; c.rpe = rpe;
            vistos[a.partido_id + '|' + a.jugador_id] = true;
        });
        mps.forEach(function(m) {
            var p = parMap[m.match_id]; if (!p || vistos[m.match_id + '|' + m.player_id]) return;
            if (m.rpe === null || m.rpe === undefined) return;
            var min = m.minutes_played || 90;
            var c = celda(m.player_id, p.match_date);
            c.srpe += m.rpe * min; c.rpe = m.rpe;
        });

        // Externa: GPS. Si hay filas con segmento y una fila total (sin segmento), se usa la total.
        var porSesJug = {};
        gpsRows.forEach(function(r) {
            var k = r.session_id + '|' + r.player_id;
            if (!porSesJug[k]) porSesJug[k] = { total: null, segs: [] };
            if (!r.segment_name || String(r.segment_name).trim().toUpperCase() === 'TOTAL') porSesJug[k].total = r; else porSesJug[k].segs.push(r);
        });
        Object.keys(porSesJug).forEach(function(k) {
            var partes = k.split('|');
            var s = gpsSesMap[partes[0]]; if (!s) return;
            var filas = porSesJug[k].total ? [porSesJug[k].total] : porSesJug[k].segs;
            var c = celda(partes[1], s.session_date);
            filas.forEach(function(r) {
                c.td += r.total_distance_m || 0;
                c.hsr += r.hsr_distance_m || 0;
                c.sprint += r.sprint_distance_m || 0;
                c.accdec += (r.accel_count || 0) + (r.decel_count || 0);
                c.pl += parseFloat(r.player_load) || 0;
                var xm = r.extra_metrics || {};
                c.hsr21 += parseFloat(xm.hid21_m) || 0;
                c.nspr += r.sprint_count || 0;
                c.acc4 += parseFloat(xm.acc_40) || 0;
                c.dec4 += parseFloat(xm.dec_40) || 0;
            });
            c.gpsReal = true;
        });

        // ---------- Carga interna/externa: historico de UA/km (28 dias antes del micro + dias del micro) ----------
        var histIE = {};   // jid -> [{fecha, uakm}]
        function addIE(jid, fecha, uakm) { if (!histIE[jid]) histIE[jid] = []; histIE[jid].push({ fecha: fecha, uakm: uakm }); }
        try {
            var d28 = new Date(periodo.date_start + 'T12:00:00'); d28.setDate(d28.getDate() - 28);
            var desde28 = pdzCgISO(d28);
            var { data: gsA } = await supabaseClient.from('cm_pf_gps_sessions').select('id, session_date').eq('club_id', clubId).eq('session_type', 'training').gte('session_date', desde28).lt('session_date', periodo.date_start).or('archived.is.null,archived.eq.false');
            var fechaGpsA = {}; (gsA || []).forEach(function(s) { fechaGpsA[s.id] = s.session_date; });
            var sidsA = Object.keys(fechaGpsA);
            if (sidsA.length) {
                var { data: gdA } = await supabaseClient.from('cm_pf_gps_player_data').select('session_id, player_id, total_distance_m, duration_min').in('session_id', sidsA).eq('segment_name', 'TOTAL').or('archived.is.null,archived.eq.false');
                var { data: tsA } = await supabaseClient.from('training_sessions').select('id, session_date, duration_minutes').eq('club_id', clubId).gte('session_date', desde28).lt('session_date', periodo.date_start);
                var tsInfoA = {}; (tsA || []).forEach(function(t) { tsInfoA[t.id] = t; });
                var rpeA = {};
                if (Object.keys(tsInfoA).length) {
                    var { data: asA } = await supabaseClient.from('asistencia_sesiones').select('sesion_id, jugador_id, asistio, rpe, duracion_real').in('sesion_id', Object.keys(tsInfoA));
                    (asA || []).forEach(function(a) {
                        if (a.asistio === false || a.rpe === null || a.rpe === undefined) return;
                        var t = tsInfoA[a.sesion_id]; if (!t) return;
                        rpeA[t.session_date + '|' + a.jugador_id] = { rpe: a.rpe, durReal: a.duracion_real || null, durSes: t.duration_minutes || null };
                    });
                }
                (gdA || []).forEach(function(g) {
                    var jid = idsPlantilla[g.player_id] ? g.player_id : puente[g.player_id];
                    var td = parseFloat(g.total_distance_m) || 0;
                    if (!jid || !td) return;
                    var r = rpeA[fechaGpsA[g.session_id] + '|' + jid]; if (!r) return;
                    var min = r.durReal || parseFloat(g.duration_min) || r.durSes; if (!min) return;
                    addIE(jid, fechaGpsA[g.session_id], (r.rpe * min) / (td / 1000));
                });
            }
        } catch (eIE) { console.warn('Historico I/E no disponible:', eIE); }
        // Dias del propio micro (solo entrenos con GPS real y RPE)
        Object.keys(datos).forEach(function(jid) {
            Object.keys(datos[jid]).forEach(function(f) {
                var c = datos[jid][f];
                if (fechasPartido[f] || !c.gpsReal || !(c.srpe > 0) || !(c.td > 0)) return;
                c.uakm = c.srpe / (c.td / 1000);
                addIE(jid, f, c.uakm);
            });
        });
        Object.keys(histIE).forEach(function(jid) { histIE[jid].sort(function(a, b) { return a.fecha < b.fecha ? -1 : 1; }); });

        pdzCg.datos = { histIE: histIE, dias: dias, jugadores: jugadores, datos: datos, fechasPartido: fechasPartido, hayGps: gpsRows.length > 0, minPartido: minPartido, gemelos: gemelos, perfil: perfil, perfilEquipo: perfilEquipo, bandas: bandas, tolerancia: tolerancia, minRec: minRec, mdLabel: mdLabel, fechaPrevia: fechaPrevia, minFuente: minFuente };
        // El club trabaja con GPS (tiene perfil de partido) aunque ESTA semana aun no tenga datos:
        // asi se pueden ver objetivos y carga planificada de semanas futuras.
        pdzCg.datos.gpsClub = pdzCg.datos.hayGps || !!(perfilEquipo && perfilEquipo.td > 0);
        if (!pdzCg.datos.hayGps && pdzCg.datos.gpsClub && pdzCg.metrica === 'srpe') { pdzCg.metrica = 'td'; pdzCg._autoTd = true; }
        else if (pdzCg.datos.hayGps && pdzCg._autoTd) { pdzCg.metrica = 'srpe'; pdzCg._autoTd = false; }
        // ---- Entrega 6: carga PLANIFICADA por dia (ejercicios de la sesion x ritmo GPS del banco) ----
        try {
            pdzCg.datos.plan = await pdzCgCalcularPlan(sesiones);
        } catch (ePlan) { console.warn('Carga planificada no disponible:', ePlan); pdzCg.datos.plan = null; }
        // ---- Entrega 7: objetivos propios de esta semana (training_periods.md_bands), si los hay ----
        pdzCg.datos.bandasDia = null;
        try {
            if (periodo && periodo.id) {
                var rOv = await supabaseClient.from('training_periods').select('md_bands').eq('id', periodo.id).maybeSingle();
                if (rOv && !rOv.error && rOv.data && rOv.data.md_bands) pdzCg.datos.bandasDia = rOv.data.md_bands;
            }
        } catch (eOv) { console.warn('Objetivos de la semana no disponibles:', eOv); }
        pdzCgRender();
    } catch (err) {
        console.error('Error carga micro:', err);
        cont.innerHTML = '<div style="color:#ef4444;font-size:12px">Error al calcular la carga: ' + err.message + '</div>';
    }
}

function pdzCgCambiarMetrica(m) { pdzCg.metrica = m; pdzCg._autoTd = false; pdzCgRender(); }

// ---------- Carga planificada ----------
// Para cada dia suma, de los ejercicios de sus sesiones, ritmo GPS medio del ejercicio
// (vista cm_pf_ej_gps_resumen) x minutos planificados. Devuelve
// { 'YYYY-MM-DD': { td, hsr, sprint, accdec, nCon, nSin, minCon, minSin } } (media por jugador).
async function pdzCgCalcularPlan(sesiones) {
    var plan = {};
    if (!sesiones || !sesiones.length) return plan;
    var r = await supabaseClient.from('cm_pf_ej_gps_resumen')
        .select('*')
        .eq('club_id', clubId);
    if (r.error) throw r.error;
    var ritmo = {};
    (r.data || []).forEach(function(x) { ritmo[x.activity_ref] = x; });
    var num = function(v) { var n = parseFloat(v); return isNaN(n) ? 0 : n; };
    // Ritmo por minuto de un dato: la columna de la vista y, si la vista aun no la trae, media del ejercicio / sus minutos medios
    var ritmoDe = function(x, colMin, colTot) {
        if (x[colMin] !== null && x[colMin] !== undefined) return num(x[colMin]);
        return num(x.min_medios) > 0 ? num(x[colTot]) / num(x.min_medios) : 0;
    };
    var lista = function(v) {
        if (!v) return [];
        if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e) { return []; } }
        return Array.isArray(v) ? v : [];
    };
    sesiones.forEach(function(s) {
        var f = s.session_date;
        if (!f) return;
        // Totales del dia = grupo que jugo (ejercicios de todos + los suyos). comp = grupo que compensa (los de todos + los suyos).
        if (!plan[f]) plan[f] = { td: 0, hsr: 0, sprint: 0, accdec: 0, hsr21: 0, nspr: 0, acc4: 0, dec4: 0, nCon: 0, nSin: 0, minCon: 0, minSin: 0, hayGrupos: false,
                                  comp: { td: 0, hsr: 0, sprint: 0, accdec: 0, hsr21: 0, nspr: 0, acc4: 0, dec4: 0 } };
        var p = plan[f];
        ['pre_field_work', 'warm_up', 'main_part', 'cool_down', 'post_field_work'].forEach(function(sec) {
            lista(s[sec]).forEach(function(ej) {
                if (!ej) return;
                var min = num(ej.duracion);
                var x = (ej.id !== null && ej.id !== undefined) ? ritmo[String(ej.id)] : null;
                var grp = (ej.grupo === 'jugo' || ej.grupo === 'comp') ? ej.grupo : 'todos';
                if (grp !== 'todos') p.hayGrupos = true;
                if (x) {
                    var ap = { td: num(x.td_min) * min, hsr: num(x.hsr19_min) * min, sprint: num(x.hsr24_min) * min, accdec: (num(x.acc30_min) + num(x.dec30_min)) * min,
                               hsr21: ritmoDe(x, 'hsr21_min', 'hsr21_m') * min, nspr: ritmoDe(x, 'sprints_min', 'sprints') * min, acc4: ritmoDe(x, 'acc40_min', 'acc40') * min, dec4: ritmoDe(x, 'dec40_min', 'dec40') * min };
                    Object.keys(ap).forEach(function(kk) { if (grp !== 'comp') p[kk] += ap[kk]; if (grp !== 'jugo') p.comp[kk] += ap[kk]; });
                    p.nCon++; p.minCon += min;
                } else {
                    p.nSin++; p.minSin += min;
                }
            });
        });
    });
    return plan;
}

// ---------- Render ----------
function pdzCgRender() {
    var cont = document.getElementById('pdz-carga-periodo');
    var D = pdzCg.datos;
    if (!cont || !D) return;

    if (!D.gpsClub && PDZ_CG_METRICAS[pdzCg.metrica].tipo === 'externa') pdzCg.metrica = 'srpe';
    var m = pdzCg.metrica;
    var conf = PDZ_CG_METRICAS[m];
    var esExterna = conf.tipo === 'externa';
    var MIN_PARTIDO_COMPLETO = 60;
    var hayPerfil = esExterna && D.perfilEquipo && D.perfilEquipo[m] > 0;
    var bandas = D.bandas || null;
    var tol = D.tolerancia || 10;

    // ---- Valor de una celda, con estimacion por gemelo si el jugador no tiene GPS ese dia ----
    function valor(jid, f) {
        var c = (D.datos[jid] || {})[f];
        if (c && c[m] > 0) return { v: c[m], est: false, rpe: c.rpe };
        if (esExterna && D.gemelos[jid]) {
            var g = (D.datos[D.gemelos[jid]] || {})[f];
            if (g && g[m] > 0) return { v: g[m], est: true, rpe: null };
        }
        return { v: 0, est: false, rpe: null };
    }

    // ---- Referencia de partido ----
    // Externa: perfil de rendimiento en partido proyectado a 90' (Preparacion Fisica > Perfil partido).
    //          Si el jugador no tiene perfil, media del equipo (en morado con ≈).
    // Interna (sRPE): media de sus partidos con >= 60 min; si no, media del equipo.
    var refPropia = {}, refEquipo = 0, refPerfilSolido = {};
    if (hayPerfil) {
        D.jugadores.forEach(function(j) {
            var p = D.perfil[j.id];
            if (p && p[m] > 0) { refPropia[j.id] = p[m]; refPerfilSolido[j.id] = (p.nReales >= 2 || p.pctReal >= 60); }
        });
        refEquipo = D.perfilEquipo[m];
    } else {
        var refEquipoVals = [];
        D.jugadores.forEach(function(j) {
            var vals = [];
            D.dias.forEach(function(f) {
                if (!D.fechasPartido[f]) return;
                var c = (D.datos[j.id] || {})[f];
                if (!c || !(c[m] > 0)) return;
                var min = (D.minPartido[j.id] || {})[f];
                var completo = (min === undefined) ? true : min >= MIN_PARTIDO_COMPLETO;
                if (completo) { vals.push(c[m]); refEquipoVals.push(c[m]); }
            });
            if (vals.length > 0) refPropia[j.id] = vals.reduce(function(a, b) { return a + b; }, 0) / vals.length;
        });
        refEquipo = refEquipoVals.length > 0 ? refEquipoVals.reduce(function(a, b) { return a + b; }, 0) / refEquipoVals.length : 0;
    }

    // ---- Banda y semaforo ----
    // Devuelve la banda [min,max] para un dia y jugador (MD+1: recuperacion si jugo >= 60', compensatorio si no)
    // Banda del dia post-partido para un grupo ('R' recuperacion / 'C' compensatorio): ajuste de la semana o valor del club
    function bandaPost(f, grupo) {
        var ovP = D.bandasDia || {};
        var kOv = grupo === 'C' ? f + '#C' : f;
        if (ovP[kOv] && ovP[kOv][m]) return ovP[kOv][m];
        var kClub = grupo === 'C' ? 'MD+1C' : pdzCgClavePost(D, f);
        return (bandas && bandas[kClub]) ? (bandas[kClub][m] || null) : null;
    }
    function bandaDe(f, jid) {
        if (!bandas || !esExterna) return null;
        var lab = D.mdLabel[f] || '';
        if (lab === 'MD' || D.fechasPartido[f]) return null;
        if (f === diaPost) {
            if (!jid) return null;
            var gp = grupoPost(jid, f);
            if (gp === 'R' || gp === 'C') return bandaPost(f, gp);
            return null;
        }
        if (lab === 'MD+1' || lab === 'MD+2') return null;
        var ovD = D.bandasDia || {};
        if (ovD[f] && ovD[f][m]) return ovD[f][m];     // objetivo propio de esta semana
        if (!lab) return null;
        var b = bandas[lab];
        return b ? (b[m] || null) : null;
    }
    // Objetivo semanal = suma de las bandas de los dias con sesion (se adapta a semanas de 4, 5 o 6 entrenos)
    function semanaBanda(jid) {
        var lo = 0, hi = 0, n = 0;
        D.dias.forEach(function(f) {
            if (D.fechasPartido[f]) return;
            var haySesion = !D.plan || !!D.plan[f] || D.jugadores.some(function(j) { var c = (D.datos[j.id] || {})[f]; return c && c[m] > 0; });
            if (!haySesion) return;
            var b = (f === diaPost && !jid) ? bandaPost(f, 'R') : bandaDe(f, jid);
            if (!b) return;
            lo += b[0]; hi += b[1]; n++;
        });
        return n ? [Math.round(lo), Math.round(hi)] : null;
    }
    // 'ok' | 'ambar' | 'rojo' | null
    function semaforo(pct, banda) {
        if (!banda || pct === null) return null;
        if (pct >= banda[0] && pct <= banda[1]) return 'ok';
        if (pct >= banda[0] - tol && pct <= banda[1] + tol) return 'ambar';
        return 'rojo';
    }
    var SEM_COLOR = { ok: '#22c55e', ambar: '#f59e0b', rojo: '#ef4444' };
    // Dia post-partido: la PRIMERA sesion tras el partido anterior, caiga el dia que caiga (ver pdzCgDiaPost)
    var diaPost = pdzCgDiaPost(D);
    function fechaPartidoPrevio(f) {
        var fp = D.fechaPrevia || null;
        D.dias.forEach(function(x) { if (D.fechasPartido[x] && x < f) fp = x; });
        return fp;
    }
    // 'R' (recuperacion), 'C' (compensatorio) o null si no hay minutos registrados
    function grupoPost(jid, f) {
        var fp = fechaPartidoPrevio(f);
        if (!fp) return null;
        var min = (D.minPartido[jid] || {})[fp];
        if (min === undefined || min === null) return null;
        return min >= (D.minRec || 45) ? 'R' : 'C';
    }
    // Objetivo en unidades reales: [min,max] = banda% x referencia. Delta = 0 dentro de banda, negativo si falta, positivo si sobra.
    function objetivo(banda, ref) { return (banda && ref > 0) ? [banda[0] / 100 * ref, banda[1] / 100 * ref] : null; }
    function delta(v, obj) { if (!obj) return null; if (v < obj[0]) return v - obj[0]; if (v > obj[1]) return v - obj[1]; return 0; }
    function fmtDelta(d) { return (d > 0 ? '+' : (d < 0 ? '−' : '')) + pdzCgFmt(Math.abs(d), conf.dec); }
    function pctHtml(pct, sem, esEquipo, banda, v, ref) {
        var col = sem ? SEM_COLOR[sem] : (esEquipo ? '#a78bfa' : '#94a3b8');
        var obj = objetivo(banda, ref);
        var d = obj ? delta(v, obj) : null;
        var tit = obj ? 'Objetivo: ' + pdzCgFmt(obj[0], conf.dec) + ' - ' + pdzCgFmt(obj[1], conf.dec) + ' (' + banda[0] + '-' + banda[1] + '% de ' + pdzCgFmt(ref, conf.dec) + ')' : '';
        var h = '<div style="font-size:9px;color:' + col + ';font-weight:' + (sem === 'rojo' ? '700' : '400') + '" title="' + tit + '">' + (esEquipo ? '≈' : '') + Math.round(pct) + '%' + (sem ? ' ●' : '') + '</div>';
        if (d !== null) h += '<div style="font-size:9px;color:' + (d === 0 ? '#22c55e' : (d < 0 ? '#f87171' : '#fbbf24')) + '" title="' + tit + '">' + (d === 0 ? 'ok' : fmtDelta(d)) + '</div>';
        return h;
    }
    function diaSemana(f) { return !D.fechasPartido[f]; }

    // ---- Carga interna/externa: UA/km del dia contra la media del propio jugador (28 dias previos, min 3) ----
    var IE_ICO = { fatiga: ['⚠', '#f87171', 'Posible fatiga: le costo mas de lo normal para lo que corrio'], sobrado: ['⚡', '#60a5fa', 'Va sobrado: corrio lo suyo y lo percibio facil (o infravalora el RPE)'], ok: ['✓', '#4ade80', 'Carga interna y externa concuerdan'] };
    var hayIE = false;
    function estadoIE(jid, f) {
        var c = (D.datos[jid] || {})[f];
        if (!c || !(c.uakm > 0)) return null;
        hayIE = true;
        var lim = new Date(f + 'T12:00:00'); lim.setDate(lim.getDate() - 28);
        var desde = pdzCgISO(lim);
        var prev = (D.histIE[jid] || []).filter(function(x) { return x.fecha < f && x.fecha >= desde; }).map(function(x) { return x.uakm; });
        if (prev.length < 3) return { tipo: null, n: prev.length, uakm: c.uakm };
        var media = prev.reduce(function(a, b) { return a + b; }, 0) / prev.length;
        var sd = Math.sqrt(prev.reduce(function(a, b) { return a + Math.pow(b - media, 2); }, 0) / prev.length);
        sd = Math.max(sd, media * 0.08);
        var z = (c.uakm - media) / sd;
        return { tipo: z >= 1 ? 'fatiga' : (z <= -1 ? 'sobrado' : 'ok'), n: prev.length, uakm: c.uakm, media: media, pct: Math.round((c.uakm / media - 1) * 100) };
    }
    function iconoIE(e) {
        if (!e) return '';
        if (!e.tipo) return '<span style="position:absolute;top:1px;right:3px;font-size:10px;color:#475569;cursor:help" title="UA/km ' + Math.round(e.uakm) + ' · sin linea base (' + e.n + ' de 3 entrenos previos con GPS y RPE)">·</span>';
        var ic = IE_ICO[e.tipo];
        return '<span style="position:absolute;top:1px;right:3px;font-size:10px;color:' + ic[1] + ';cursor:help" title="' + ic[2] + '. UA/km ' + Math.round(e.uakm) + ' vs su media ' + Math.round(e.media) + ' (' + (e.pct >= 0 ? '+' : '') + e.pct + '%, ' + e.n + ' sesiones)">' + ic[0] + '</span>';
    }

    // ---- Cabecera: metricas + boton gemelos ----
    var html = '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px">';
    html += '<div style="font-size:11px;color:#9ca3af;text-transform:uppercase;letter-spacing:0.5px">Carga por jugador y dia</div>';
    html += '<div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center">';
    Object.keys(PDZ_CG_METRICAS).forEach(function(k) {
        var c = PDZ_CG_METRICAS[k];
        if (c.tipo === 'externa' && !D.gpsClub) return;
        var activo = (k === m);
        html += '<button onclick="pdzCgCambiarMetrica(\'' + k + '\')" style="padding:4px 10px;border-radius:6px;font-size:11px;cursor:pointer;border:1px solid ' + (activo ? c.color : '#334155') + ';background:' + (activo ? c.color : '#1e293b') + ';color:' + (activo ? '#0f172a' : '#94a3b8') + ';font-weight:' + (activo ? '700' : '400') + '">' + c.label + '</button>';
    });
    if (D.hayGps) {
        var nGem = Object.keys(D.gemelos).length;
        html += '<button onclick="pdzCgAbrirGemelos()" style="margin-left:6px;padding:4px 10px;border-radius:6px;font-size:11px;cursor:pointer;border:1px solid #475569;background:#0f172a;color:#cbd5e1">👥 Gemelos' + (nGem ? ' (' + nGem + ')' : '') + '</button>';
    }
    html += '<button onclick="ejUsosAbrir()" title="Ejercicios usados en las sesiones y en cuales" style="padding:4px 10px;border-radius:6px;font-size:11px;cursor:pointer;border:1px solid #475569;background:#0f172a;color:#cbd5e1">📚 Historial</button>';
    if (D.gpsClub && D.bandas) {
        html += '<button onclick="pdzCgAbrirObjetivos()" title="Objetivos de carga por dia: ajustalos para esta semana o cambia los valores del club" style="padding:4px 10px;border-radius:6px;font-size:11px;cursor:pointer;border:1px solid ' + (D.bandasDia ? '#38bdf8' : '#475569') + ';background:#0f172a;color:' + (D.bandasDia ? '#38bdf8' : '#cbd5e1') + '">🎯 Objetivos' + (D.bandasDia ? ' (semana propia)' : '') + '</button>';
    }
    if (D.gpsClub && D.bandas && D.hayGps) {
        html += '<button onclick="pdzCgAbrirBalance()" title="Balance por jugador: objetivo, real y lo que le falta o le sobra a cada uno, dia a dia" style="padding:4px 10px;border-radius:6px;font-size:11px;cursor:pointer;border:1px solid #475569;background:#0f172a;color:#cbd5e1">⚖️ Balance</button>';
    }
    html += '</div></div>';

    if (!D.hayGps && D.gpsClub) {
        html += '<div style="padding:8px 12px;background:#0f2a1f;border-radius:8px;margin-bottom:10px;font-size:11px;color:#a7f3d0;border-left:3px solid #22c55e">Esta semana todavia no tiene datos GPS: se muestran los <strong>objetivos</strong> de cada dia y la <strong>carga planificada</strong> de tus sesiones. Pulsa una celda de la fila <strong>Planificado</strong> para planificar ese dia.</div>';
    } else if (!D.hayGps) {
        html += '<div style="padding:8px 12px;background:#1e293b;border-radius:8px;margin-bottom:10px;font-size:11px;color:#94a3b8;border-left:3px solid #475569">Sin datos GPS en este periodo: se muestra solo la carga interna (RPE x minutos). Los datos GPS se cargan en Preparacion Fisica.</div>';
    }

    // ---- Tabla ----
    var maxVal = 0;
    D.jugadores.forEach(function(j) { D.dias.forEach(function(f) { var r = valor(j.id, f); if (r.v > maxVal) maxVal = r.v; }); });
    if (maxVal === 0) maxVal = 1;
    if (esExterna && bandas) {
        var semEquipoB = semanaBanda(null);
        bandas = Object.assign({}, bandas);
        bandas.SEMANA = {};
        if (semEquipoB) bandas.SEMANA[m] = semEquipoB;
    }
    pdzCg._diaPost = diaPost;
    var conSemana = esExterna && bandas && bandas.SEMANA && bandas.SEMANA[m] && refEquipo > 0;

    html += '<div style="overflow-x:auto;border:1px solid #1e3a5f;border-radius:8px"><table style="border-collapse:collapse;width:100%;min-width:' + (220 + D.dias.length * 62) + 'px;font-size:12px">';
    html += '<thead><tr style="background:#1e293b">';
    html += '<th style="text-align:left;padding:8px 10px;color:#94a3b8;font-weight:600;position:sticky;left:0;background:#1e293b">Jugador</th>';
    D.dias.forEach(function(f) {
        var d = new Date(f + 'T12:00:00');
        var diaSem = ['DOM','LUN','MAR','MIE','JUE','VIE','SAB'][d.getDay()];
        var esPartido = !!D.fechasPartido[f];
        var lab = D.mdLabel[f] || '';
        html += '<th style="padding:6px 4px;text-align:center;color:' + (esPartido ? '#fbbf24' : '#94a3b8') + ';font-weight:600" title="' + (esPartido ? 'Partido vs ' + D.fechasPartido[f] : '') + '">' + (esPartido ? '⚽ ' : '') + diaSem
            + '<div style="font-size:10px;color:#64748b;font-weight:400">' + d.getDate() + '/' + (d.getMonth() + 1) + '</div>'
            + (lab && !esPartido ? '<div style="font-size:9px;color:#38bdf8;font-weight:700;margin-top:1px">' + lab + '</div>' : '') + '</th>';
    });
    html += '<th style="padding:6px 8px;text-align:center;color:#e2e8f0;font-weight:700">Total' + (conSemana ? '<div style="font-size:9px;color:#38bdf8;font-weight:700">SEMANA</div>' : '') + '</th>';
    html += '</tr></thead><tbody>';

    // Fila de objetivo del equipo (banda del dia x referencia de equipo)
    if (esExterna && bandas && refEquipo > 0) {
        html += '<tr style="background:#0b2a3a;border-top:1px solid #1e3a5f">';
        html += '<td style="padding:5px 10px;color:#38bdf8;font-size:10px;font-weight:600;position:sticky;left:0;background:#0b2a3a">Objetivo equipo</td>';
        D.dias.forEach(function(f) {
            var cel = '';
            if (f === diaPost) {
                var oR = objetivo(bandaPost(f, 'R'), refEquipo);
                var oC = objetivo(bandaPost(f, 'C'), refEquipo);
                if (oR) cel += '<span title="Jugaron ' + (D.minRec || 45) + ' min o mas">J ' + pdzCgFmt(oR[0], conf.dec) + '-' + pdzCgFmt(oR[1], conf.dec) + '</span><br>';
                if (oC) cel += '<span style="color:#fbbf24" title="Compensan (jugaron menos de ' + (D.minRec || 45) + ' min)">C ' + pdzCgFmt(oC[0], conf.dec) + '-' + pdzCgFmt(oC[1], conf.dec) + '</span>';
            } else {
                var obj = objetivo(bandaDe(f, null), refEquipo);
                if (obj) cel = pdzCgFmt(obj[0], conf.dec) + '<br>' + pdzCgFmt(obj[1], conf.dec);
            }
            html += '<td style="padding:4px 4px;text-align:center;font-size:9px;color:#38bdf8;white-space:nowrap">' + cel + '</td>';
        });
        var objSem = bandas.SEMANA && bandas.SEMANA[m] ? objetivo(bandas.SEMANA[m], refEquipo) : null;
        html += '<td style="padding:4px 8px;text-align:center;font-size:9px;color:#38bdf8">' + (objSem ? pdzCgFmt(objSem[0], conf.dec) + '<br>' + pdzCgFmt(objSem[1], conf.dec) : '') + '</td>';
        html += '</tr>';
    }

    // Fila de carga planificada (ejercicios de la sesion x ritmo GPS medido de cada ejercicio)
    if (esExterna && D.plan && PDZ_CG_CON_PLAN[m]) {
        var hayPlan = D.dias.some(function(f) { return !!D.plan[f]; });
        var puedePlanificar = typeof pdzPlanDiaAbrir === 'function';
        if (hayPlan) {
            var planSemana = 0, planSemanaSin = 0;
            html += '<tr style="background:#0f2a1f;border-top:1px solid #1e3a5f">';
            html += '<td style="padding:5px 10px;color:#4ade80;font-size:10px;font-weight:600;position:sticky;left:0;background:#0f2a1f" title="Suma de los ejercicios planificados en la sesion de cada dia: ritmo GPS medido del ejercicio x sus minutos. Media por jugador. No incluye pausas ni ejercicios sin datos GPS.">Planificado</td>';
            D.dias.forEach(function(f) {
                var p = D.plan[f], cel = '';
                var clicable = p && !D.fechasPartido[f] && puedePlanificar;
                if (p && (p.nCon + p.nSin) === 0 && !D.fechasPartido[f]) {
                    cel = '<span style="color:#64748b">' + (puedePlanificar ? '+ planificar' : 'sesion vacia') + '</span>';
                } else if (p && !D.fechasPartido[f]) {
                    var vP = p[m] || 0;
                    planSemana += vP; planSemanaSin += p.nSin;
                    var tip = p.nCon + ' ejercicio(s) con datos GPS (' + Math.round(p.minCon) + ' min)' + (p.nSin ? ' - ' + p.nSin + ' sin datos (' + Math.round(p.minSin) + ' min, no cuentan)' : '');
                    if (!p.nCon) {
                        cel = '<span style="color:#64748b" title="' + tip + '">sin datos</span>';
                    } else {
                        var objP = (f === diaPost) ? objetivo(bandaPost(f, 'R'), refEquipo) : objetivo(bandaDe(f, null), refEquipo);
                        var colP = '#e2e8f0', notaP = '';
                        if (objP) {
                            var dP = delta(vP, objP);
                            if (dP === 0) { colP = '#4ade80'; notaP = 'ok'; }
                            else if (dP < 0) { colP = '#fbbf24'; notaP = fmtDelta(dP); }
                            else { colP = '#f87171'; notaP = fmtDelta(dP); }
                        }
                        cel = '<span style="color:' + colP + ';font-weight:700;font-size:11px" title="' + tip + '">' + (f === diaPost ? 'J ' : '') + pdzCgFmt(vP, conf.dec) + (p.nSin ? '<span style="color:#fbbf24">*</span>' : '') + '</span>'
                            + (notaP ? '<br><span style="color:' + colP + '">' + notaP + '</span>' : '');
                        if (f === diaPost && p.comp) {
                            var vC = p.comp[m] || 0, objC = objetivo(bandaPost(f, 'C'), refEquipo), colC = '#e2e8f0', notaC = '';
                            if (objC) { var dC = delta(vC, objC); if (dC === 0) { colC = '#4ade80'; notaC = 'ok'; } else if (dC < 0) { colC = '#fbbf24'; notaC = fmtDelta(dC); } else { colC = '#f87171'; notaC = fmtDelta(dC); } }
                            cel += '<br><span style="color:' + colC + ';font-weight:700;font-size:11px" title="Grupo que compensa: ejercicios de todos + los suyos">C ' + pdzCgFmt(vC, conf.dec) + '</span>' + (notaC ? '<br><span style="color:' + colC + '">' + notaC + '</span>' : '');
                        }
                    }
                }
                html += '<td' + (clicable ? ' onclick="pdzPlanDiaAbrir(\'' + f + '\')" title="Pulsa para planificar este dia"' : '') + ' style="padding:4px 4px;text-align:center;font-size:9px;white-space:nowrap' + (clicable ? ';cursor:pointer' : '') + '">' + cel + '</td>';
            });
            var objSemP = (bandas && bandas.SEMANA && bandas.SEMANA[m] && refEquipo > 0) ? objetivo(bandas.SEMANA[m], refEquipo) : null;
            var colS = '#e2e8f0', notaS = '';
            if (objSemP) {
                var dS = delta(planSemana, objSemP);
                if (dS === 0) { colS = '#4ade80'; notaS = 'ok'; }
                else if (dS < 0) { colS = '#fbbf24'; notaS = fmtDelta(dS); }
                else { colS = '#f87171'; notaS = fmtDelta(dS); }
            }
            html += '<td style="padding:4px 8px;text-align:center;font-size:9px;white-space:nowrap"><span style="color:' + colS + ';font-weight:700;font-size:11px">' + pdzCgFmt(planSemana, conf.dec) + (planSemanaSin ? '<span style="color:#fbbf24">*</span>' : '') + '</span>' + (notaS ? '<br><span style="color:' + colS + '">' + notaS + '</span>' : '') + '</td>';
            html += '</tr>';
        }
    }

    var totalesDia = {}, cuentaDia = {}, semanaEquipoPct = [];
    D.jugadores.forEach(function(j) {
        var total = 0, diasConDato = 0, algunEst = false, semanaPct = 0, semanaDias = 0, semanaVal = 0, nFatiga = 0;
        var gemelo = D.gemelos[j.id] ? D.jugadores.find(function(x) { return x.id === D.gemelos[j.id]; }) : null;
        var ref = refPropia[j.id] || 0;
        var refEs = ref > 0 ? 'propia' : (refEquipo > 0 ? 'equipo' : '');
        if (!ref) ref = refEquipo;
        var perfilNota = '';
        if (hayPerfil) {
            var p = D.perfil[j.id];
            if (!p) perfilNota = '<div style="font-size:9px;color:#a78bfa">≈ sin perfil (ref. equipo)</div>';
            else if (!refPerfilSolido[j.id]) perfilNota = '<div style="font-size:9px;color:#f59e0b" title="Perfil con ' + p.nReales + ' partido(s) completo(s), ' + Math.round(p.pctReal) + '% min reales">perfil ≈ (' + p.n + ' PJ)</div>';
        }

        html += '<tr style="border-top:1px solid #1e293b">';
        html += '<td style="padding:6px 10px;color:#e2e8f0;white-space:nowrap;position:sticky;left:0;background:#0f172a">' + j.nombre
            + (j.pos ? '<span style="color:#64748b;font-size:10px;margin-left:6px">' + j.pos + '</span>' : '')
            + (esExterna && gemelo ? '<div style="font-size:9px;color:#a78bfa">≈ ' + gemelo.nombre + '</div>' : '')
            + perfilNota
            + '</td>';
        D.dias.forEach(function(f) {
            var r = valor(j.id, f);
            var v = r.v;
            if (v > 0) {
                total += v; diasConDato++;
                if (r.est) algunEst = true;
                else { totalesDia[f] = (totalesDia[f] || 0) + v; cuentaDia[f] = (cuentaDia[f] || 0) + 1; }
            }
            var intensidad = v > 0 ? Math.max(0.12, v / maxVal) : 0;
            var pct = '';
            var sem = null;
            if (v > 0 && ref > 0 && !D.fechasPartido[f]) {
                var pctV = v / ref * 100;
                var banda = bandaDe(f, j.id);
                sem = semaforo(pctV, banda);
                pct = pctHtml(pctV, sem, refEs !== 'propia', banda, v, ref);
                if (f === diaPost) { var gp = grupoPost(j.id, f); var fpG = fechaPartidoPrevio(f); var mnG = (D.minPartido[j.id] || {})[fpG]; var fuG = ((D.minFuente || {})[j.id] || {})[fpG]; var titG = gp ? ('Minutos en el partido anterior: ' + mnG + (fuG === 'gps' ? ' (del GPS)' : (fuG === 'singps' ? ' (sin GPS en el partido: se cuenta como que no jugo)' : ' (de las estadisticas)'))) : 'Sin minutos del partido anterior'; pct = '<div title="' + titG + '" style="font-size:8px;color:' + (gp === 'C' ? '#fbbf24' : (gp === 'R' ? '#38bdf8' : '#64748b')) + '">' + (gp === 'C' ? 'COMP.' : (gp === 'R' ? 'JUGO' : 'sin min.')) + (fuG === 'singps' ? '?' : '') + '</div>' + pct; }
                if (diaSemana(f) && !r.est) { semanaPct += pctV; semanaDias++; semanaVal += v; }
            }
            var ie = (D.fechasPartido[f] || r.est) ? null : estadoIE(j.id, f);
            if (ie && ie.tipo === 'fatiga') nFatiga++;
            var titulo = r.est ? 'Estimado por gemelo (' + (gemelo ? gemelo.nombre : '') + ')' : (!esExterna && r.rpe !== null ? 'RPE ' + r.rpe : '');
            var estiloEst = r.est ? 'opacity:0.65;font-style:italic;outline:1px dashed #7c3aed;outline-offset:-2px;' : '';
            var borde = sem === 'rojo' ? 'box-shadow:inset 0 0 0 2px ' + SEM_COLOR.rojo + ';' : (sem === 'ambar' ? 'box-shadow:inset 0 0 0 1px ' + SEM_COLOR.ambar + ';' : '');
            html += '<td style="position:relative;padding:5px 4px;text-align:center;' + estiloEst + borde + 'color:' + (v > 0 ? '#e2e8f0' : '#334155') + ';background:' + (v > 0 ? pdzCgHex(conf.color, intensidad) : 'transparent') + '" title="' + titulo + '">' + iconoIE(ie) + (v > 0 ? (r.est ? '≈' : '') + pdzCgFmt(v, conf.dec) : '—') + pct + '</td>';
        });
        var semanaHtml = '';
        if (conSemana && semanaDias > 0) {
            var sbJ = semanaBanda(j.id) || bandas.SEMANA[m];
            var semSemana = semaforo(semanaPct, sbJ);
            if (refEs === 'propia') semanaEquipoPct.push(semanaPct);
            var objS = objetivo(sbJ, ref);
            var dS = delta(semanaVal, objS);
            semanaHtml = '<div style="font-size:9px;color:' + (semSemana ? SEM_COLOR[semSemana] : '#94a3b8') + ';font-weight:' + (semSemana === 'rojo' ? '700' : '400') + '" title="Suma de los dias de entrenamiento antes del partido (' + semanaDias + '). Objetivo semanal: ' + pdzCgFmt(objS[0], conf.dec) + ' - ' + pdzCgFmt(objS[1], conf.dec) + ' (' + sbJ[0] + '-' + sbJ[1] + '%)">' + Math.round(semanaPct) + '%' + (semSemana ? ' ●' : '') + '</div>'
                + '<div style="font-size:9px;color:' + (dS === 0 ? '#22c55e' : (dS < 0 ? '#f87171' : '#fbbf24')) + '">' + (dS === 0 ? 'ok' : fmtDelta(dS)) + '</div>';
        }
        html += '<td style="padding:5px 8px;text-align:center;color:#e2e8f0;font-weight:700;' + (algunEst ? 'font-style:italic;opacity:0.75' : '') + '">' + (total > 0 ? (algunEst ? '≈' : '') + pdzCgFmt(total, conf.dec) : '—') + (diasConDato > 0 ? '<div style="font-size:9px;color:#64748b;font-weight:400">' + diasConDato + ' d</div>' : '') + (nFatiga > 0 ? '<div style="font-size:9px;color:' + (nFatiga >= 2 ? '#f87171' : '#fbbf24') + ';font-weight:700" title="Dias del micro con coste percibido por encima de su media">⚠ ' + nFatiga + ' fatiga</div>' : '') + semanaHtml + '</td>';
        html += '</tr>';
    });

    // Media del equipo (solo datos reales, nunca estimados) con semaforo contra la banda del dia
    html += '<tr style="border-top:2px solid #334155;background:#1e293b">';
    html += '<td style="padding:6px 10px;color:#94a3b8;font-weight:600;position:sticky;left:0;background:#1e293b">Media equipo</td>';
    var totalMedia = 0, semanaEq = 0, semanaEqDias = 0, semanaEqVal = 0;
    D.dias.forEach(function(f) {
        var media = cuentaDia[f] ? totalesDia[f] / cuentaDia[f] : 0;
        totalMedia += media;
        var pct = '', sem = null;
        if (media > 0 && refEquipo > 0 && !D.fechasPartido[f]) {
            var pctV = media / refEquipo * 100;
            var banda = bandaDe(f, null);
            sem = semaforo(pctV, banda);
            pct = pctHtml(pctV, sem, false, banda, media, refEquipo);
            if (diaSemana(f)) { semanaEq += pctV; semanaEqDias++; semanaEqVal += media; }
        }
        var borde = sem === 'rojo' ? 'box-shadow:inset 0 0 0 2px ' + SEM_COLOR.rojo + ';' : (sem === 'ambar' ? 'box-shadow:inset 0 0 0 1px ' + SEM_COLOR.ambar + ';' : '');
        html += '<td style="padding:5px 4px;text-align:center;' + borde + 'color:' + (media > 0 ? '#e2e8f0' : '#334155') + ';font-weight:600">' + (media > 0 ? pdzCgFmt(media, conf.dec) : '—') + (cuentaDia[f] ? '<div style="font-size:9px;color:#64748b;font-weight:400">' + cuentaDia[f] + ' jug</div>' : '') + pct + '</td>';
    });
    var semanaEqHtml = '';
    if (conSemana && semanaEqDias > 0) {
        var semEq = semaforo(semanaEq, bandas.SEMANA[m]);
        var objEqS = objetivo(bandas.SEMANA[m], refEquipo);
        var dEqS = delta(semanaEqVal, objEqS);
        semanaEqHtml = '<div style="font-size:9px;color:' + (semEq ? SEM_COLOR[semEq] : '#94a3b8') + ';font-weight:' + (semEq === 'rojo' ? '700' : '400') + '" title="Banda semanal ' + bandas.SEMANA[m][0] + '-' + bandas.SEMANA[m][1] + '%">' + Math.round(semanaEq) + '%' + (semEq ? ' ●' : '') + '</div>'
            + '<div style="font-size:9px;color:' + (dEqS === 0 ? '#22c55e' : (dEqS < 0 ? '#f87171' : '#fbbf24')) + '">' + (dEqS === 0 ? 'ok' : fmtDelta(dEqS)) + '</div>';
    }
    html += '<td style="padding:5px 8px;text-align:center;color:#e2e8f0;font-weight:700">' + (totalMedia > 0 ? pdzCgFmt(totalMedia, conf.dec) : '—') + semanaEqHtml + '</td>';
    html += '</tr></tbody></table></div>';

    // ---- Leyenda ----
    var leyenda = '';
    if (esExterna) {
        leyenda += 'Datos GPS de Preparacion Fisica. Las celdas con <span style="color:#a78bfa">≈</span> son estimaciones tomadas del gemelo asignado (no son datos reales y no entran en la media del equipo). ';
        if (hayPerfil) {
            leyenda += 'El % es respecto al <strong style="color:#cbd5e1">perfil de partido a 90\'</strong> de cada jugador (Preparacion Fisica &rsaquo; Perfil partido); si no tiene perfil, respecto a la media del equipo (<span style="color:#a78bfa">≈morado</span>). Referencia de equipo: <strong style="color:#cbd5e1">' + pdzCgFmt(refEquipo, conf.dec) + '</strong>. ';
        } else {
            leyenda += 'El % es respecto al partido del propio jugador (>= ' + MIN_PARTIDO_COMPLETO + ' min) o a la media del equipo (<span style="color:#a78bfa">≈morado</span>). ';
        }
        if (bandas) {
            var bl = [];
            ['MD-6','MD-5','MD-4','MD-3','MD-2','MD-1','MD+1','MD+1C','SEMANA'].forEach(function(k) { if (bandas[k] && bandas[k][m]) bl.push('<span style="color:#38bdf8">' + (k === 'MD+1C' ? 'MD+1 comp.' : k) + '</span> ' + bandas[k][m][0] + '-' + bandas[k][m][1] + '%'); });
            leyenda += '<br>Semaforo: <span style="color:' + SEM_COLOR.ok + '">●</span> dentro de la banda del dia &middot; <span style="color:' + SEM_COLOR.ambar + '">●</span> hasta ' + tol + ' puntos fuera &middot; <span style="color:' + SEM_COLOR.rojo + '">●</span> mas alla. Bandas (' + conf.label + '): ' + bl.join(' &middot; ') + '. Primera sesion tras el partido (caiga el dia que caiga): JUGO si jugo >= ' + (D.minRec || 45) + '\' (objetivo del dia), COMP. si jugo menos (objetivo de compensacion), sin semaforo si no hay minutos (de las estadisticas o, si faltan, del GPS del partido); ese dia la media del equipo no lleva semaforo porque mezcla los dos grupos. Debajo del %: <span style="color:#f87171">−</span> lo que falta / <span style="color:#fbbf24">+</span> lo que sobra respecto al objetivo del dia (pasa el raton para ver el objetivo). SEMANA = suma de todos los dias de entrenamiento antes del partido.';
        }
    } else {
        leyenda += 'sRPE = RPE del jugador x minutos (sesion: duracion real; partido: minutos jugados). Pasa el raton por una celda para ver el RPE. El % es respecto al partido del propio jugador (>= ' + MIN_PARTIDO_COMPLETO + ' min); si no lo tiene, respecto a la media del equipo (<span style="color:#a78bfa">≈morado</span>).'
            + (refEquipo > 0 ? ' Referencia del equipo en partido: <strong style="color:#cbd5e1">' + pdzCgFmt(refEquipo, conf.dec) + '</strong>.' : ' Sin partido completo en este periodo: no hay referencia para el %.');
    }
    if (hayIE) leyenda += '<br>Esquina de la celda (carga interna/externa): <span style="color:#f87171">⚠</span> posible fatiga &middot; <span style="color:#60a5fa">⚡</span> va sobrado &middot; <span style="color:#4ade80">✓</span> concuerdan &middot; <span style="color:#475569">·</span> sin linea base. Compara el UA/km (sRPE por km) del dia con la media del propio jugador en sus entrenos con GPS y RPE de los 28 dias previos (minimo 3). Pasa el raton por el icono para ver el calculo.';
    if (esExterna && bandas) leyenda += '<br>El objetivo de la SEMANA es la suma de los objetivos de los dias con sesion.' + (D.bandasDia ? ' <span style="color:#38bdf8">Esta semana tiene objetivos propios</span> (boton Objetivos).' : ' Con el boton Objetivos puedes ajustarlos para esta semana.');
    if (esExterna && D.plan && PDZ_CG_CON_PLAN[m]) leyenda += '<br><span style="color:#4ade80">Planificado</span>: suma de los ejercicios de la sesion de cada dia (ritmo GPS medido de cada ejercicio x sus minutos), media por jugador. <span style="color:#fbbf24">*</span> = hay ejercicios sin datos GPS que no cuentan (pasa el raton para ver cuantos). No incluye pausas ni desplazamientos entre tareas. Pulsa la celda de un dia para ver sus ejercicios y anadir otros del banco.';
    html += '<div style="font-size:10px;color:#64748b;margin-top:6px;line-height:1.5">' + leyenda + '</div>';

    cont.innerHTML = html;
}

// ---------- Objetivos por dia (editor) ----------
// Filas: dias de entrenamiento del micro (el dia post-partido lleva dos: recuperacion y compensatorio).
// "Guardar para esta semana" -> training_periods.md_bands (por fecha). "Guardar como valores del club" -> cm_pf_gps_config.md_bands (por etiqueta MD).
var PDZ_CG_OBJ_MET = [['td', 'Distancia'], ['hsr', 'HSR >19'], ['hsr21', '>21 km/h'], ['sprint', 'Sprint >24'], ['nspr', 'N. sprints'], ['accdec', 'Acel+Fren >3'], ['acc4', 'Acel >4'], ['dec4', 'Fren >4'], ['pl', 'Player Load']];

// Primera sesion tras el partido anterior: primer dia del periodo, antes de cualquier partido del periodo, con datos GPS
// o con sesion creada, y a 4 dias como mucho del partido. Ese dia separa dos grupos: los que jugaron y los que compensan.
function pdzCgDiaPost(D) {
    if (!D || !D.fechaPrevia) return null;
    var out = null, cortado = false;
    D.dias.forEach(function(f) {
        if (out || cortado) return;
        if (D.fechasPartido[f]) { cortado = true; return; }
        var hay = !!(D.plan && D.plan[f]) || D.jugadores.some(function(j) { var c = (D.datos[j.id] || {})[f]; return c && c.td > 0; });
        if (!hay) return;
        var dd = Math.round((new Date(f + 'T12:00:00') - new Date(D.fechaPrevia + 'T12:00:00')) / 864e5);
        if (dd >= 1 && dd <= 4) out = f; else cortado = true;
    });
    return out;
}
// Clave de los valores del club para el grupo que jugo ese dia: recuperacion si es MD+1/MD+2, si no la del dia (MD-5...)
function pdzCgClavePost(D, f) {
    var lab = (D.mdLabel && D.mdLabel[f]) || '';
    return (lab === 'MD+1' || lab === 'MD+2' || !lab) ? 'MD+1' : lab;
}
// Recuento de los dos grupos segun los minutos del partido anterior
function pdzCgGrupos(D) {
    var fp = D.fechaPrevia, minRec = D.minRec || 45, r = { jugo: 0, comp: 0, sin: 0, gps: 0, singps: [] };
    D.jugadores.forEach(function(j) {
        var mn = (D.minPartido[j.id] || {})[fp];
        if (mn === undefined || mn === null) { r.sin++; return; }
        if (mn >= minRec) r.jugo++; else r.comp++;
        var fu = ((D.minFuente || {})[j.id] || {})[fp];
        if (fu === 'gps') r.gps++;
        if (fu === 'singps') r.singps.push(j.name || j.nombre || '');
    });
    return r;
}

function pdzCgObjFilas() {
    var D = pdzCg.datos, filas = [];
    var ov = D.bandasDia || {}, club = D.bandas || {};
    var DS = ['DOM', 'LUN', 'MAR', 'MIE', 'JUE', 'VIE', 'SAB'];
    var diaPostF = pdzCgDiaPost(D);
    D.dias.forEach(function(f) {
        if (D.fechasPartido[f]) return;
        var lab = D.mdLabel[f] || '';
        if (lab === 'MD') return;
        var d = new Date(f + 'T12:00:00');
        var nombre = DS[d.getDay()] + ' ' + d.getDate() + '/' + (d.getMonth() + 1);
        var haySesion = !!(D.plan && D.plan[f]);
        if (D.plan && !haySesion) return;   // solo dias con sesion creada
        var esPost = (f === diaPostF);
        if (esPost) {
            var kR = pdzCgClavePost(D, f), mr = D.minRec || 45;
            filas.push({ key: f, nombre: nombre, lab: lab, tipo: 'Recuperacion', tipoTxt: 'Jugaron ' + mr + '\' o mas', clubKey: kR, val: ov[f] || club[kR] || {}, propio: !!ov[f], haySesion: haySesion });
            filas.push({ key: f + '#C', nombre: nombre, lab: lab, tipo: 'Compensatorio', tipoTxt: 'Compensan (menos de ' + mr + '\')', clubKey: 'MD+1C', val: ov[f + '#C'] || club['MD+1C'] || {}, propio: !!ov[f + '#C'], haySesion: haySesion });
        } else {
            filas.push({ key: f, nombre: nombre, lab: lab, tipo: '', clubKey: lab || null, val: ov[f] || (lab ? club[lab] : null) || {}, propio: !!ov[f], haySesion: haySesion });
        }
    });
    return filas;
}

function pdzCgAbrirObjetivos() {
    var D = pdzCg.datos;
    if (!D) return;
    var prev = document.getElementById('pdzob-overlay');
    if (prev) prev.remove();
    var filas = pdzCgObjFilas();
    pdzCg._obFilas = filas;
    var inp = 'width:36px;padding:3px 2px;background:#0f172a;border:1px solid #475569;color:#e2e8f0;border-radius:5px;font-size:11px;text-align:center';

    var h = '<div style="background:#0f172a;border:1px solid #38bdf8;border-radius:14px;width:100%;max-width:1340px;padding:20px;color:#e2e8f0">';
    h += '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px"><div><div style="font-size:16px;font-weight:700">Objetivos de carga por dia</div>';
    h += '<div style="font-size:11px;color:#94a3b8;margin-top:3px">En % del perfil de partido a 90 min (minimo - maximo). ' + (D.bandasDia ? '<span style="color:#38bdf8">Esta semana tiene objetivos propios.</span>' : 'Ahora se usan los valores generales del club.') + '</div></div>';
    h += '<button onclick="document.getElementById(\'pdzob-overlay\').remove()" style="background:#334155;border:none;color:#94a3b8;width:30px;height:30px;border-radius:50%;cursor:pointer">x</button></div>';
    if (filas.some(function(fl) { return fl.tipo === 'Compensatorio'; })) {
        var G = pdzCgGrupos(D), pfp = String(D.fechaPrevia || '').split('-');
        var fTxt = pfp.length === 3 ? parseInt(pfp[2], 10) + '/' + parseInt(pfp[1], 10) : '';
        var gTxt = (G.jugo + G.comp) ? ('<b>' + G.jugo + '</b> jugaron ' + (D.minRec || 45) + '\' o mas y <b style="color:#fbbf24">' + G.comp + ' compensan</b>' + (G.gps || G.singps.length ? ', con los minutos del GPS del partido' : ', con los minutos de las estadisticas') + '.' +
            (G.singps.length ? ' Sin GPS en el partido (cuentan como que no jugaron): ' + G.singps.join(', ') + '.' : '') + (G.sin ? ' ' + G.sin + ' sin minutos.' : ''))
            : '<span style="color:#fbbf24">Todavia no hay minutos del partido del ' + fTxt + ' (ni estadisticas ni GPS del partido): no se puede saber quien compensa.</span>';
        h += '<div style="font-size:11px;color:#cbd5e1;background:#0c1f33;border-left:3px solid #38bdf8;border-radius:6px;padding:7px 10px;margin-top:10px;line-height:1.5">Primera sesion tras el partido del ' + fTxt + ': dos grupos con objetivo propio. ' + gTxt + ' El grupo que compensa tiene que llegar, sumando toda la sesion, al objetivo de su fila.</div>';
    }

    h += '<div style="overflow-x:auto;margin-top:14px"><table style="border-collapse:collapse;width:100%;font-size:12px"><thead><tr>';
    h += '<th style="text-align:left;padding:6px 8px;color:#94a3b8;font-size:10px;text-transform:uppercase;border-bottom:1px solid #334155">Dia</th>';
    PDZ_CG_OBJ_MET.forEach(function(mm) {
        var ref = D.perfilEquipo ? D.perfilEquipo[mm[0]] : 0;
        h += '<th style="padding:6px 6px;color:#94a3b8;font-size:10px;text-transform:uppercase;border-bottom:1px solid #334155;text-align:center;white-space:nowrap">' + mm[1] + '<div style="font-weight:400;color:#64748b;text-transform:none">' + (ref > 0 ? '100% = ' + pdzCgFmt(ref, ref < 100 ? 1 : 0) : 'sin perfil') + '</div></th>';
    });
    h += '</tr></thead><tbody>';
    filas.forEach(function(fl, i) {
        h += '<tr style="border-bottom:1px solid #1e293b"><td style="padding:6px 8px;white-space:nowrap"><b>' + fl.nombre + '</b> <span style="color:#38bdf8;font-size:10px;font-weight:700">' + fl.lab + '</span>' +
            (fl.tipo ? '<div style="font-size:10px;font-weight:700;color:' + (fl.tipo === 'Compensatorio' ? '#fbbf24' : '#38bdf8') + '">' + (fl.tipoTxt || fl.tipo) + '</div>' : '') +
            (fl.haySesion ? '' : '<div style="font-size:9px;color:#64748b">sin sesion</div>') + pdzCgObjPlanDia(fl) + '</td>';
        PDZ_CG_OBJ_MET.forEach(function(mm) {
            var b = fl.val[mm[0]] || ['', ''];
            h += '<td style="padding:5px 6px;text-align:center;white-space:nowrap"><input type="number" min="0" max="300" id="pdzob-' + i + '-' + mm[0] + '-0" value="' + b[0] + '" oninput="pdzCgObjProy()" style="' + inp + '"> - <input type="number" min="0" max="300" id="pdzob-' + i + '-' + mm[0] + '-1" value="' + b[1] + '" oninput="pdzCgObjProy()" style="' + inp + '"><div id="pdzob-eq-' + i + '-' + mm[0] + '" style="font-size:9px;color:#64748b;line-height:1.35;margin-top:2px;min-height:36px"></div></td>';
        });
        h += '</tr>';
    });
    if (!filas.length) h += '<tr><td colspan="10" style="padding:14px;color:#64748b;text-align:center">Este periodo no tiene dias de entrenamiento.</td></tr>';
    h += '</tbody><tfoot id="pdzob-proy"></tfoot></table></div>';

    h += '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:16px;align-items:center">';
    h += '<button onclick="pdzCgGuardarObjetivos(\'semana\')" style="padding:8px 14px;border-radius:8px;border:none;background:#0ea5e9;color:#fff;font-weight:700;font-size:12px;cursor:pointer">Guardar para esta semana</button>';
    if (D.bandasDia) h += '<button onclick="pdzCgGuardarObjetivos(\'reset\')" style="padding:8px 14px;border-radius:8px;border:1px solid #475569;background:transparent;color:#cbd5e1;font-size:12px;cursor:pointer">Volver a los valores del club</button>';
    h += '<button onclick="pdzCgGuardarObjetivos(\'club\')" style="padding:8px 14px;border-radius:8px;border:1px solid #475569;background:transparent;color:#cbd5e1;font-size:12px;cursor:pointer;margin-left:auto">Guardar como valores del club</button>';
    h += '</div>';
    h += '<div style="font-size:10px;color:#64748b;margin-top:10px;line-height:1.5">"Para esta semana" solo cambia este microciclo. "Como valores del club" cambia el objetivo general de cada tipo de dia (MD-5, MD-4...) para todas las semanas que no tengan objetivos propios. Deja vacio un parametro para no fijarle objetivo ese dia.</div>';
    h += '</div>';

    var ov = document.createElement('div');
    ov.id = 'pdzob-overlay';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.8);z-index:10040;display:flex;justify-content:center;align-items:flex-start;padding:22px;overflow-y:auto';
    ov.onclick = function(e) { if (e.target === ov) ov.remove(); };
    ov.innerHTML = h;
    document.body.appendChild(ov);
    pdzCgObjProy();
    pdzCgObjHist();
}

// ---------- Proyeccion de la semana (pie del editor de objetivos) ----------
// Suma los objetivos de los dias y los expresa "en partidos" (1,00 = un partido de 90 min del perfil).
// Solo entrenamientos: el partido no se suma. Se recalcula al escribir.
var PDZ_CG_OBJ_UNI = { td: ' m', hsr: ' m', hsr21: ' m', sprint: ' m' };
var PDZ_CG_OBJ_CEROS = { hsr21: 1, nspr: 1, acc4: 1, dec4: 1 };   // medias de equipo que cuentan los ceros

function pdzCgObjNum(v, dec) {
    var p = Number(v).toFixed(dec).split('.');
    p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return p.join(',');
}

// Suma de la columna k para las filas que cumplen incluir(fila). Devuelve { lo, hi, n } en % o null.
function pdzCgObjSuma(k, incluir) {
    var filas = pdzCg._obFilas || [], lo = 0, hi = 0, n = 0;
    filas.forEach(function(fl, i) {
        if (!incluir(fl)) return;
        var a = document.getElementById('pdzob-' + i + '-' + k + '-0'), b = document.getElementById('pdzob-' + i + '-' + k + '-1');
        var va = a ? parseFloat(a.value) : NaN, vb = b ? parseFloat(b.value) : NaN;
        if (isNaN(va) || isNaN(vb)) return;
        lo += va; hi += vb; n++;
    });
    return n ? { lo: lo, hi: hi, n: n } : null;
}

// Plan del dia de una fila del editor (ejercicios de su sesion x ritmo GPS medido), o null
function pdzCgObjPlanDe(fl) {
    var D = pdzCg.datos;
    if (!D || !D.plan) return null;
    return D.plan[String(fl.key).split('#')[0]] || null;
}

// Texto bajo el nombre del dia: minutos medidos de la sesion y acceso para planificarla
function pdzCgObjPlanDia(fl) {
    var p = pdzCgObjPlanDe(fl), f = String(fl.key).split('#')[0], h = '';
    if (!p) return '';
    var tot = Math.round(p.minCon + p.minSin);
    if (!tot) h += '<div style="font-size:9px;color:#64748b">sesion sin ejercicios</div>';
    else h += '<div style="font-size:9px;color:' + (p.minSin > 0 ? '#fbbf24' : '#4ade80') + '" title="Minutos de ejercicios con datos GPS medidos. Los ejercicios sin medir no cuentan en lo planificado.">' + Math.round(p.minCon) + ' de ' + tot + ' min medidos</div>';
    if (typeof pdzPlanDiaAbrir === 'function') h += '<div style="font-size:9px;color:#38bdf8;cursor:pointer;text-decoration:underline" title="Cierra esta ventana y abre la sesion de ese dia. Guarda antes si has cambiado objetivos." onclick="document.getElementById(\'pdzob-overlay\').remove();pdzPlanDiaAbrir(\'' + f + '\')">planificar sesion</div>';
    return h;
}

// Bajo cada casilla: lo que supone la horquilla en valor real y en partidos (media del equipo; cada jugador usa su propio perfil).
function pdzCgObjEquiv() {
    var D = pdzCg.datos, filas = pdzCg._obFilas || [];
    if (!D) return;
    filas.forEach(function(fl, i) {
        PDZ_CG_OBJ_MET.forEach(function(mm) {
            var k = mm[0], el = document.getElementById('pdzob-eq-' + i + '-' + k);
            if (!el) return;
            var a = document.getElementById('pdzob-' + i + '-' + k + '-0'), b = document.getElementById('pdzob-' + i + '-' + k + '-1');
            var va = a ? parseFloat(a.value) : NaN, vb = b ? parseFloat(b.value) : NaN;
            if (isNaN(va) || isNaN(vb)) { el.innerHTML = ''; return; }
            var ref = D.perfilEquipo ? D.perfilEquipo[k] : 0, h = '';
            if (ref > 0) {
                var dec = (vb * ref / 100) < 100 ? 1 : 0;
                h += '<div style="color:#94a3b8">' + pdzCgObjNum(va * ref / 100, dec) + ' - ' + pdzCgObjNum(vb * ref / 100, dec) + (PDZ_CG_OBJ_UNI[k] || '') + '</div>';
            }
            h += '<div>' + pdzCgObjNum(va / 100, 2) + ' - ' + pdzCgObjNum(vb / 100, 2) + ' part.</div>';
            var p = pdzCgObjPlanDe(fl);
            if (p && p.nCon > 0 && ref > 0 && PDZ_CG_CON_PLAN[k]) {
                var vp = ((fl.tipo === 'Compensatorio' && p.comp) ? p.comp[k] : p[k]) || 0, pc = vp / ref * 100;
                var col = pc < va ? '#fbbf24' : (pc > vb ? '#f87171' : '#4ade80');
                h += '<div style="color:' + col + ';font-weight:700" title="Planificado en la sesion de ese dia' + (p.nSin ? ' (hay ' + Math.round(p.minSin) + ' min sin medir que no cuentan)' : '') + '">plan ' + pdzCgObjNum(vp, vp < 100 ? 1 : 0) + ' = ' + pdzCgObjNum(pc / 100, 2) + (p.nSin ? '*' : '') + '</div>';
            }
            el.innerHTML = h;
        });
    });
}

function pdzCgObjProy() {
    pdzCgObjEquiv();
    var pie = document.getElementById('pdzob-proy');
    var D = pdzCg.datos, filas = pdzCg._obFilas || [];
    if (!pie || !D || !filas.length) return;
    var hayPost = filas.some(function(fl) { return fl.tipo === 'Compensatorio'; });
    var minRec = D.minRec || 45;
    var grupos = hayPost
        ? [{ nombre: 'Semana proyectada', sub: 'jugo ' + minRec + '\' o mas', inc: function(fl) { return fl.tipo !== 'Compensatorio'; } },
           { nombre: 'Semana proyectada', sub: 'jugo menos de ' + minRec + '\'', inc: function(fl) { return fl.tipo !== 'Recuperacion'; } }]
        : [{ nombre: 'Semana proyectada', sub: 'solo entrenamientos', inc: function() { return true; } }];
    var td0 = 'padding:7px 6px;text-align:center;white-space:nowrap;vertical-align:top';
    var corta2 = function(f) { var p = String(f).split('-'); return parseInt(p[2], 10) + '/' + parseInt(p[1], 10); };
    var h = '', centro0 = {}, porSes0 = {};

    grupos.forEach(function(g, gi) {
        var nDias = 0; PDZ_CG_OBJ_MET.forEach(function(mm) { var sx = pdzCgObjSuma(mm[0], g.inc); if (sx && sx.n > nDias) nDias = sx.n; });
        h += '<tr style="background:#0c1f33;border-top:' + (gi === 0 ? '2px solid #38bdf8' : '1px solid #1e293b') + '"><td style="padding:7px 8px;white-space:nowrap;vertical-align:top"><b style="color:#38bdf8">' + g.nombre + '</b><div style="font-size:10px;color:#94a3b8">' + g.sub + '</div><div style="font-size:10px;color:#e2e8f0;font-weight:700">' + nDias + (nDias === 1 ? ' sesion' : ' sesiones') + '</div></td>';
        PDZ_CG_OBJ_MET.forEach(function(mm) {
            var k = mm[0], s = pdzCgObjSuma(k, g.inc);
            if (!s) { h += '<td style="' + td0 + ';color:#475569">-</td>'; return; }
            var c = (s.lo + s.hi) / 200;
            if (gi === 0) { centro0[k] = c; porSes0[k] = c / s.n; }
            var ref = D.perfilEquipo ? D.perfilEquipo[k] : 0;
            var abs = ref > 0 ? c * ref : 0;
            h += '<td style="' + td0 + '" title="Suma de ' + s.n + ' dias: ' + Math.round(s.lo) + '-' + Math.round(s.hi) + '% del partido">' +
                '<div style="font-size:15px;font-weight:700;color:#e2e8f0">' + pdzCgObjNum(c, 2) + '</div>' +
                '<div style="font-size:10px;color:#94a3b8">' + pdzCgObjNum(s.lo / 100, 2) + ' - ' + pdzCgObjNum(s.hi / 100, 2) + '</div>' +
                (abs > 0 ? '<div style="font-size:10px;color:#64748b">= ' + pdzCgObjNum(abs, abs < 100 ? 1 : 0) + (PDZ_CG_OBJ_UNI[k] || '') + '</div>' : '') +
                '<div style="font-size:10px;color:#38bdf8">por sesion ' + pdzCgObjNum(c / s.n, 2) + '</div></td>';
        });
        h += '</tr>';
    });

    // Semana planificada: suma de lo planificado en las sesiones (cada dia una vez)
    if (D.plan) {
        var vistos = {}, dPlan = [], minCon = 0, minSin = 0;
        filas.forEach(function(fl) {
            var f = String(fl.key).split('#')[0];
            if (vistos[f]) return; vistos[f] = 1;
            var p = D.plan[f];
            if (p) { minCon += p.minCon; minSin += p.minSin; if (p.nCon > 0) dPlan.push(p); }
        });
        var nDiasT = Object.keys(vistos).length;
        if (!dPlan.length) {
            h += '<tr style="background:#0f2a1f;border-top:1px solid #1e293b"><td colspan="10" style="padding:7px 8px;font-size:11px;color:#86efac"><b>Semana planificada:</b> las sesiones de esta semana aun no tienen ejercicios con datos GPS. Pulsa "planificar sesion" en un dia.</td></tr>';
        } else {
          var diaPostP = pdzCgDiaPost(D);
          grupos.forEach(function(gPl, giPl) {
            h += '<tr style="background:#0f2a1f;border-top:1px solid #1e293b"><td style="padding:7px 8px;white-space:nowrap;vertical-align:top"><b style="color:#4ade80">Semana planificada</b><div style="font-size:10px;color:#94a3b8">' + (hayPost ? gPl.sub : 'ejercicios de las sesiones') + '</div>' + (giPl === 0 ? '<div style="font-size:10px;color:#e2e8f0;font-weight:700">' + dPlan.length + ' de ' + nDiasT + ' sesiones con ejercicios</div><div style="font-size:10px;color:' + (minSin > 0 ? '#fbbf24' : '#4ade80') + '">' + Math.round(minCon) + ' de ' + Math.round(minCon + minSin) + ' min medidos</div>' : '') + '</td>';
            PDZ_CG_OBJ_MET.forEach(function(mm) {
                var k = mm[0], ref = D.perfilEquipo ? D.perfilEquipo[k] : 0;
                if (!PDZ_CG_CON_PLAN[k] || !(ref > 0)) { h += '<td style="' + td0 + ';color:#475569">-</td>'; return; }
                var tot = 0;
                Object.keys(vistos).forEach(function(fx) { var px = D.plan[fx]; if (!px || !(px.nCon > 0)) return; tot += ((giPl === 1 && fx === diaPostP && px.comp) ? px.comp[k] : px[k]) || 0; });
                var c = tot / ref;
                var s0 = pdzCgObjSuma(k, gPl.inc), nota = '', col = '#e2e8f0';
                if (s0) {
                    if (c < s0.lo / 100) { col = '#fbbf24'; nota = 'faltan ' + pdzCgObjNum(s0.lo / 100 - c, 2); }
                    else if (c > s0.hi / 100) { col = '#f87171'; nota = 'sobran ' + pdzCgObjNum(c - s0.hi / 100, 2); }
                    else { col = '#4ade80'; nota = 'dentro del objetivo'; }
                }
                h += '<td style="' + td0 + '"><div style="font-size:15px;font-weight:700;color:' + col + '">' + pdzCgObjNum(c, 2) + '</div>' +
                    '<div style="font-size:10px;color:#64748b">= ' + pdzCgObjNum(tot, tot < 100 ? 1 : 0) + (PDZ_CG_OBJ_UNI[k] || '') + '</div>' +
                    (nota ? '<div style="font-size:10px;color:' + col + '">' + nota + '</div>' : '') + '</td>';
            });
            h += '</tr>';
          });
        }
    }

    // Media real de las semanas anteriores (se carga aparte)
    var H = pdzCg._obHist;
    var pid = pdzCg.periodo ? pdzCg.periodo.id : null;
    if (H && H.pid === pid && H.semanas && H.semanas.length) {
        var ns = H.semanas.length;
        var detalle = H.semanas.map(function(w) { return w.desde + ' a ' + w.hasta + ' (' + w.n + ' ses.)'; }).join(' | ');
        var medias = {}, mediasSes = {};
        var totSes = H.semanas.reduce(function(a, w) { return a + w.n; }, 0);
        var lista = H.semanas.map(function(w) { return w.n; }).join(', ');
        var rango = H.semanas[ns - 1].desde + ' al ' + H.semanas[0].hasta;
        h += '<tr style="background:#0f172a;border-top:1px solid #1e293b"><td style="padding:7px 8px;white-space:nowrap;vertical-align:top" title="' + detalle + '"><b style="color:#cbd5e1">Real, media de ' + ns + (ns === 1 ? ' semana' : ' semanas') + '</b><div style="font-size:10px;color:#94a3b8">completas, solo entrenamientos</div><div style="font-size:10px;color:#94a3b8">(' + rango + ')</div><div style="font-size:10px;color:#e2e8f0;font-weight:700">' + pdzCgObjNum(totSes / ns, 1) + ' sesiones de media</div><div style="font-size:10px;color:#64748b">por semana: ' + lista + '</div></td>';
        PDZ_CG_OBJ_MET.forEach(function(mm) {
            var k = mm[0], vs = H.semanas.map(function(w) { return w.v[k]; }).filter(function(x) { return x !== null && x !== undefined; });
            if (!vs.length) { h += '<td style="' + td0 + ';color:#475569">-</td>'; return; }
            var med = vs.reduce(function(a, b) { return a + b; }, 0) / vs.length;
            medias[k] = med;
            var sumV = 0, sumN = 0;
            H.semanas.forEach(function(w) { if (w.v[k] !== null && w.v[k] !== undefined) { sumV += w.v[k]; sumN += w.n; } });
            mediasSes[k] = sumN ? sumV / sumN : 0;
            h += '<td style="' + td0 + '"><div style="font-size:13px;font-weight:700;color:#cbd5e1">' + pdzCgObjNum(med, 2) + '</div>' +
                '<div style="font-size:10px;color:#64748b">' + pdzCgObjNum(Math.min.apply(null, vs), 2) + ' - ' + pdzCgObjNum(Math.max.apply(null, vs), 2) + '</div>' +
                '<div style="font-size:10px;color:#38bdf8">por sesion ' + pdzCgObjNum(mediasSes[k], 2) + '</div></td>';
        });
        h += '</tr>';
        h += '<tr style="background:#0f172a"><td style="padding:5px 8px 8px;white-space:nowrap;font-size:11px;color:#94a3b8;vertical-align:top">Proyectado frente a esa media<div style="font-size:10px;color:#64748b">la semana entera / por sesion</div></td>';
        PDZ_CG_OBJ_MET.forEach(function(mm) {
            var k = mm[0];
            if (centro0[k] === undefined || !(medias[k] > 0)) { h += '<td style="' + td0 + ';color:#475569">-</td>'; return; }
            var d = (centro0[k] - medias[k]) / medias[k] * 100;
            var col = d > 30 ? '#ef4444' : (d < -30 ? '#f59e0b' : '#94a3b8');
            var ds = mediasSes[k] > 0 ? (porSes0[k] - mediasSes[k]) / mediasSes[k] * 100 : null;
            var colS = ds === null ? '#475569' : (ds > 30 ? '#ef4444' : (ds < -30 ? '#f59e0b' : '#22c55e'));
            h += '<td style="' + td0 + '"><div style="font-size:12px;font-weight:700;color:' + col + '">' + (d >= 0 ? '+' : '') + Math.round(d) + ' %</div>' +
                '<div style="font-size:10px;font-weight:700;color:' + colS + '">por sesion ' + (ds === null ? '-' : (ds >= 0 ? '+' : '') + Math.round(ds) + ' %') + '</div></td>';
        });
        h += '</tr>';
    } else if (H && H.pid === pid && H.cargando) {
        h += '<tr style="background:#0f172a"><td colspan="10" style="padding:7px 8px;font-size:11px;color:#64748b">Cargando la media real de las semanas anteriores...</td></tr>';
    } else if (H && H.pid === pid) {
        h += '<tr style="background:#0f172a"><td colspan="10" style="padding:7px 8px;font-size:11px;color:#64748b">No hay semanas anteriores con el GPS completo para comparar.</td></tr>';
    }
    if (H && H.pid === pid && H.descartadas && H.descartadas.length) {
        h += '<tr style="background:#0f172a"><td colspan="10" style="padding:7px 8px;font-size:11px;color:#fbbf24;line-height:1.6;border-top:1px solid #1e293b"><b>Semanas que no cuentan porque les falta GPS:</b> ' +
            H.descartadas.map(function(x) { return corta2(x.desde) + ' al ' + corta2(x.hasta) + ' (' + x.gps + ' de ' + x.total + ' sesiones; falta ' + x.faltan.join(', ') + ')'; }).join(' &middot; ') +
            '. <span style="color:#94a3b8">Si cargas esos dias, entran solas en la media.</span></td></tr>';
    }
    h += '<tr><td colspan="10" style="padding:7px 8px 0;font-size:10px;color:#64748b;line-height:1.5">En partidos: 1,00 = un partido de 90 minutos. Numero grande = centro de la horquilla; debajo, minimo - maximo y su equivalente en valor real. No incluye el partido: quien juegue 90 minutos suma 1,00 mas. La media real solo usa semanas con GPS en todas las sesiones del planificador. En rojo si lo proyectado supera en mas de un 30 % esa media. Si la semana sale en rojo y "por sesion" en verde, la diferencia viene del numero de sesiones, no de los porcentajes. Bajo cada casilla: lo que supone esa horquilla para la media del equipo; cada jugador se mide con su propio perfil. "plan" y "Semana planificada" salen de los ejercicios de cada sesion (ritmo GPS medido x minutos); los ejercicios sin medir no cuentan (*), asi que lo real saldra algo mas alto.</td></tr>';
    pie.innerHTML = h;
}

// Carga la carga real (GPS, media del equipo) de las 4 semanas anteriores con datos, solo entrenamientos.
// Semana = sesiones entre dos partidos consecutivos. Cada sesion: media del equipo / perfil del equipo.
async function pdzCgObjHist() {
    var D = pdzCg.datos, filas = pdzCg._obFilas || [];
    var pid = pdzCg.periodo ? pdzCg.periodo.id : null;
    if (!D || !filas.length || !D.perfilEquipo || !pid) return;
    if (pdzCg._obHist && pdzCg._obHist.pid === pid && !pdzCg._obHist.cargando) return;
    pdzCg._obHist = { pid: pid, cargando: true };
    pdzCgObjProy();
    var semanas = [], descartadas = [];
    var corta = function(f) { var p = String(f).split('-'); return parseInt(p[2], 10) + '/' + parseInt(p[1], 10); };
    try {
        var primer = String(filas[0].key).split('#')[0];
        var rM = await supabaseClient.from('matches').select('match_date').eq('club_id', clubId).lt('match_date', primer).order('match_date', { ascending: false }).limit(16);
        var ms = (rM.data || []).map(function(x) { return x.match_date; });
        if (ms.length >= 2) {
            var rS = await supabaseClient.from('cm_pf_gps_sessions').select('id, session_date').eq('club_id', clubId).eq('session_type', 'training').gt('session_date', ms[ms.length - 1]).lt('session_date', ms[0]).or('archived.is.null,archived.eq.false');
            var ses = rS.data || [], porSes = {};
            // Sesiones entrenadas segun el planificador: sirven para saber si a una semana le falta GPS
            var plani = [];
            try {
                var rT = await supabaseClient.from('training_sessions').select('session_date').eq('club_id', clubId).gt('session_date', ms[ms.length - 1]).lt('session_date', ms[0]);
                plani = (rT.data || []).map(function(t) { return t.session_date; });
            } catch (eT) {}
            for (var i = 0; i < ses.length; i += 20) {
                var ids = ses.slice(i, i + 20).map(function(s) { return s.id; });
                var rD = await supabaseClient.from('cm_pf_gps_player_data').select('session_id, total_distance_m, hsr_distance_m, sprint_distance_m, sprint_count, accel_count, decel_count, player_load, extra_metrics').in('session_id', ids).eq('segment_name', 'TOTAL').or('archived.is.null,archived.eq.false');
                (rD.data || []).forEach(function(r) { (porSes[r.session_id] = porSes[r.session_id] || []).push(r); });
            }
            var valDe = function(r, k) {
                var xm = r.extra_metrics || {};
                if (k === 'td') return r.total_distance_m || 0;
                if (k === 'hsr') return r.hsr_distance_m || 0;
                if (k === 'sprint') return r.sprint_distance_m || 0;
                if (k === 'accdec') return (r.accel_count || 0) + (r.decel_count || 0);
                if (k === 'pl') return parseFloat(r.player_load) || 0;
                if (k === 'hsr21') return parseFloat(xm.hid21_m) || 0;
                if (k === 'nspr') return r.sprint_count || 0;
                if (k === 'acc4') return parseFloat(xm.acc_40) || 0;
                if (k === 'dec4') return parseFloat(xm.dec_40) || 0;
                return 0;
            };
            for (var w = 0; w < ms.length - 1 && semanas.length < 4; w++) {
                var hasta = ms[w], desde = ms[w + 1];
                var sw = ses.filter(function(s) { return s.session_date > desde && s.session_date < hasta && porSes[s.id]; });
                var conGps = {}; sw.forEach(function(s) { conGps[s.session_date] = 1; });
                var entrenadas = {}; plani.forEach(function(f) { if (f > desde && f < hasta) entrenadas[f] = 1; });
                var faltan = Object.keys(entrenadas).filter(function(f) { return !conGps[f]; }).sort();
                if (faltan.length) {
                    descartadas.push({ desde: desde, hasta: hasta, gps: Object.keys(entrenadas).length - faltan.length, total: Object.keys(entrenadas).length, faltan: faltan.map(corta) });
                    continue;
                }
                if (!sw.length) continue;
                var v = {};
                PDZ_CG_OBJ_MET.forEach(function(mm) {
                    var k = mm[0], ref = D.perfilEquipo[k], tot = 0, hay = false;
                    if (!(ref > 0)) { v[k] = null; return; }
                    sw.forEach(function(s) {
                        var filasS = porSes[s.id].filter(function(r) { return (r.total_distance_m || 0) > 0; });
                        var xs = filasS.map(function(r) { return valDe(r, k); });
                        if (!PDZ_CG_OBJ_CEROS[k]) xs = xs.filter(function(x) { return x > 0; });
                        if (!xs.length) return;
                        tot += xs.reduce(function(a, b) { return a + b; }, 0) / xs.length; hay = true;
                    });
                    v[k] = hay ? tot / ref : null;
                });
                semanas.push({ desde: corta(desde), hasta: corta(hasta), n: Object.keys(conGps).length, v: v });
            }
        }
    } catch (e) { console.warn('Media de semanas anteriores no disponible:', e); }
    pdzCg._obHist = { pid: pid, semanas: semanas, descartadas: descartadas };
    pdzCgObjProy();
}

// Lee la tabla del editor: { key: { td:[min,max], ... } }. Devuelve null si hay un minimo mayor que su maximo.
function pdzCgLeerObjetivos() {
    var filas = pdzCg._obFilas || [], out = {}, error = null;
    filas.forEach(function(fl, i) {
        var o = {};
        PDZ_CG_OBJ_MET.forEach(function(mm) {
            var a = document.getElementById('pdzob-' + i + '-' + mm[0] + '-0'), b = document.getElementById('pdzob-' + i + '-' + mm[0] + '-1');
            var va = a ? parseFloat(a.value) : NaN, vb = b ? parseFloat(b.value) : NaN;
            if (isNaN(va) || isNaN(vb)) return;
            if (va > vb) { error = fl.nombre + ' (' + mm[1] + '): el minimo es mayor que el maximo'; return; }
            o[mm[0]] = [va, vb];
        });
        if (Object.keys(o).length) out[fl.key] = o;
    });
    if (error) { if (typeof showToast === 'function') showToast(error, 'error'); else alert(error); return null; }
    return out;
}

async function pdzCgGuardarObjetivos(modo) {
    var D = pdzCg.datos;
    if (!D) return;
    var aviso = function(t, tipo) { if (typeof showToast === 'function') showToast(t, tipo || 'success'); };
    try {
        if (modo === 'reset') {
            var r0 = await supabaseClient.from('training_periods').update({ md_bands: null }).eq('id', pdzCg.periodo.id);
            if (r0.error) throw r0.error;
            D.bandasDia = null;
            aviso('Esta semana vuelve a usar los valores del club');
        } else {
            var leido = pdzCgLeerObjetivos();
            if (!leido) return;
            if (modo === 'semana') {
                var r1 = await supabaseClient.from('training_periods').update({ md_bands: leido }).eq('id', pdzCg.periodo.id);
                if (r1.error) throw r1.error;
                D.bandasDia = leido;
                aviso('Objetivos guardados para esta semana');
            } else if (modo === 'club') {
                var nuevo = Object.assign({}, D.bandas || {});
                var cambiados = [];
                (pdzCg._obFilas || []).forEach(function(fl) {
                    if (!fl.clubKey || !leido[fl.key]) return;
                    nuevo[fl.clubKey] = Object.assign({}, nuevo[fl.clubKey] || {}, leido[fl.key]);
                    if (cambiados.indexOf(fl.clubKey) === -1) cambiados.push(fl.clubKey);
                });
                if (!cambiados.length) { aviso('No hay dias con etiqueta MD para guardar', 'error'); return; }
                if (!confirm('Vas a cambiar los valores generales del club para: ' + cambiados.join(', ') + '. Afecta a todas las semanas sin objetivos propios. Continuar?')) return;
                var r2 = await supabaseClient.from('cm_pf_gps_config').update({ md_bands: nuevo }).eq('club_id', clubId);
                if (r2.error) throw r2.error;
                D.bandas = nuevo;
                aviso('Valores del club actualizados');
            }
        }
        var ovEl = document.getElementById('pdzob-overlay');
        if (ovEl) ovEl.remove();
        pdzCgRender();
    } catch (e) {
        console.error('Guardar objetivos:', e);
        var msg = 'No se pudo guardar: ' + (e.message || e);
        if (typeof showToast === 'function') showToast(msg, 'error'); else alert(msg);
    }
}

// ---------- Balance por jugador ----------
// Para cada jugador y cada dia de entrenamiento con GPS: objetivo del dia (horquilla x SU perfil; el dia de la primera
// sesion tras el partido, la de su grupo), lo que hizo y la diferencia (negativa = le falta para el minimo, positiva =
// se pasa del maximo, 0 = dentro). "Arrastra" = suma de las diferencias de los dias anteriores de la semana.
var PDZ_CG_BAL_MET = [['td', 'Distancia', 0, ' m'], ['hsr', 'HSR >19', 0, ' m'], ['hsr21', '>21 km/h', 0, ' m'], ['sprint', 'Sprint >24', 0, ' m'], ['nspr', 'N. sprints', 1, ''], ['accdec', 'Acel+Fren >3', 0, ''], ['acc4', 'Acel >4', 1, ''], ['dec4', 'Fren >4', 1, '']];
var pdzCgBal = { fecha: null, orden: null };

// Horquilla [min,max] en % de un jugador un dia para un dato, y su grupo si es la primera sesion ('R' jugo / 'C' compensa)
function pdzCgBalBanda(D, f, jid, k, diaPost) {
    var ov = D.bandasDia || {}, club = D.bandas || {}, lab = (D.mdLabel && D.mdLabel[f]) || '';
    if (f === diaPost) {
        var mn = (D.minPartido[jid] || {})[D.fechaPrevia];
        if (mn === undefined || mn === null) return { banda: null, grupo: null };
        if (mn >= (D.minRec || 45)) { var kR = pdzCgClavePost(D, f); return { banda: (ov[f] && ov[f][k]) || (club[kR] && club[kR][k]) || null, grupo: 'R' }; }
        return { banda: (ov[f + '#C'] && ov[f + '#C'][k]) || (club['MD+1C'] && club['MD+1C'][k]) || null, grupo: 'C' };
    }
    if (ov[f] && ov[f][k]) return { banda: ov[f][k], grupo: null };
    if (!lab || lab === 'MD' || lab.indexOf('MD+') === 0) return { banda: null, grupo: null };
    return { banda: (club[lab] && club[lab][k]) || null, grupo: null };
}

// Dias de entrenamiento del periodo con GPS real de algun jugador
function pdzCgBalDias(D) {
    return D.dias.filter(function(f) {
        if (D.fechasPartido[f]) return false;
        return D.jugadores.some(function(j) { var c = (D.datos[j.id] || {})[f]; return c && c.td > 0; });
    });
}

// Calculo completo: { dias, filas: [{ j, grupo, perfilEquipo, c: { k: { real, lo, hi, dif, arr, acu, sinDato } } }] }
function pdzCgBalCalc(D, fechaSel) {
    var dias = pdzCgBalDias(D), diaPost = pdzCgDiaPost(D), filas = [];
    D.jugadores.forEach(function(j) {
        var pf = D.perfil[j.id] || null, fila = { j: j, grupo: null, perfilEquipo: false, tiene: false, c: {} };
        PDZ_CG_BAL_MET.forEach(function(mm) {
            var k = mm[0], escala = Math.pow(10, mm[2] || 0);
            var ref = (pf && pf[k] > 0) ? pf[k] : 0;
            if (!(ref > 0)) { ref = (D.perfilEquipo && D.perfilEquipo[k]) || 0; if (k === 'td') fila.perfilEquipo = true; }
            var cel = { real: null, lo: null, hi: null, dif: null, arr: 0, acu: 0, sinDato: true, nArr: 0 };
            dias.forEach(function(f) {
                if (f > fechaSel) return;
                var c = (D.datos[j.id] || {})[f];
                var hay = !!(c && c.td > 0);
                var bg = pdzCgBalBanda(D, f, j.id, k, diaPost);
                if (f === fechaSel && bg.grupo) fila.grupo = bg.grupo;
                if (!hay || !bg.banda || !(ref > 0)) { if (f === fechaSel && hay) { cel.real = c[k] || 0; cel.sinDato = false; fila.tiene = true; } return; }
                var lo = bg.banda[0] / 100 * ref, hi = bg.banda[1] / 100 * ref, real = c[k] || 0;
                var dif = real < lo ? real - lo : (real > hi ? real - hi : 0);
                // Una diferencia menor que lo que se ensena (0,0) cuenta como dentro del objetivo
                dif = Math.round(dif * escala) / escala;
                if (f === fechaSel) { cel.real = real; cel.lo = lo; cel.hi = hi; cel.dif = dif; cel.sinDato = false; fila.tiene = true; }
                else { cel.arr += dif; cel.nArr++; }
            });
            cel.arr = Math.round(cel.arr * escala) / escala;
            cel.acu = Math.round((cel.arr + (cel.dif || 0)) * escala) / escala;
            fila.c[k] = cel;
        });
        filas.push(fila);
    });
    return { dias: dias, filas: filas, diaPost: diaPost };
}

function pdzCgAbrirBalance(fecha) {
    var D = pdzCg.datos;
    if (!D) return;
    var prev = document.getElementById('pdzbal-overlay');
    if (prev) prev.remove();
    var dias = pdzCgBalDias(D);
    if (fecha) pdzCgBal.fecha = fecha;
    if (!pdzCgBal.fecha || dias.indexOf(pdzCgBal.fecha) === -1) pdzCgBal.fecha = dias.length ? dias[dias.length - 1] : null;
    var fSel = pdzCgBal.fecha;
    var DS = ['DOM', 'LUN', 'MAR', 'MIE', 'JUE', 'VIE', 'SAB'];
    var nomDia = function(f) { var d = new Date(f + 'T12:00:00'); return DS[d.getDay()] + ' ' + d.getDate() + '/' + (d.getMonth() + 1); };
    var sig = function(v, dec) { var a = pdzCgObjNum(Math.abs(v), dec); return (v > 0 ? '+' : (v < 0 ? '-' : '')) + a; };
    var colDe = function(v) { return v < 0 ? '#fbbf24' : (v > 0 ? '#f87171' : '#4ade80'); };

    var h = '<div style="background:#0f172a;border:1px solid #a78bfa;border-radius:14px;width:100%;max-width:1380px;padding:20px;color:#e2e8f0">';
    h += '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px"><div><div style="font-size:16px;font-weight:700">Balance por jugador</div>';
    h += '<div style="font-size:11px;color:#94a3b8;margin-top:3px">Objetivo de cada jugador (horquilla del dia x su perfil de partido), lo que hizo segun el GPS y lo que le falta o le sobra.</div></div>';
    h += '<button onclick="document.getElementById(\'pdzbal-overlay\').remove()" style="background:#334155;border:none;color:#94a3b8;width:30px;height:30px;border-radius:50%;cursor:pointer">x</button></div>';

    if (!fSel) {
        h += '<p style="color:#94a3b8;font-size:13px;margin-top:16px">Esta semana todavia no tiene ningun entrenamiento con GPS. El balance aparece en cuanto cargues el GPS del primer dia.</p></div>';
    } else {
        var R = pdzCgBalCalc(D, fSel);
        h += '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:12px"><span style="font-size:11px;color:#94a3b8">Dia:</span>';
        R.dias.forEach(function(f) {
            var on = f === fSel;
            h += '<button onclick="pdzCgAbrirBalance(\'' + f + '\')" style="padding:5px 11px;border-radius:7px;font-size:12px;font-weight:700;cursor:pointer;border:1px solid #a78bfa;background:' + (on ? '#a78bfa' : 'transparent') + ';color:' + (on ? '#0f172a' : '#c4b5fd') + '">' + nomDia(f) + ' <span style="font-weight:400">' + ((D.mdLabel && D.mdLabel[f]) || '') + '</span></button>';
        });
        h += '</div>';
        var nPrev = R.dias.filter(function(f) { return f < fSel; }).length;
        if (fSel === R.diaPost) h += '<div style="font-size:11px;color:#cbd5e1;background:#0c1f33;border-left:3px solid #38bdf8;border-radius:6px;padding:6px 10px;margin-top:10px">Primera sesion tras el partido: cada jugador se mide con el objetivo de su grupo (JUGO o COMP.).</div>';

        // Orden
        var filas = R.filas.filter(function(x) { return x.tiene; });
        var sinGps = R.filas.filter(function(x) { return !x.tiene; }).map(function(x) { return x.j.nombre; });
        var ord = pdzCgBal.orden;
        if (ord) filas.sort(function(a, b) { return a.c[ord].acu - b.c[ord].acu; });
        else filas.sort(function(a, b) { return String(a.j.nombre).localeCompare(String(b.j.nombre), 'es'); });

        h += '<div style="overflow-x:auto;margin-top:12px"><table style="border-collapse:collapse;width:100%;font-size:12px"><thead><tr>';
        h += '<th onclick="pdzCgBalOrdenar(null)" title="Ordenar por nombre" style="cursor:pointer;text-align:left;padding:6px 8px;color:#94a3b8;font-size:10px;text-transform:uppercase;border-bottom:1px solid #334155">Jugador' + (ord ? '' : ' &#8595;') + '</th>';
        PDZ_CG_BAL_MET.forEach(function(mm) {
            h += '<th onclick="pdzCgBalOrdenar(\'' + mm[0] + '\')" title="Ordenar: primero a quien mas le falta" style="cursor:pointer;padding:6px 6px;color:' + (ord === mm[0] ? '#c4b5fd' : '#94a3b8') + ';font-size:10px;text-transform:uppercase;border-bottom:1px solid #334155;text-align:center;white-space:nowrap">' + mm[1] + (ord === mm[0] ? ' &#8595;' : '') + '</th>';
        });
        h += '</tr></thead><tbody>';

        // Fila resumen del equipo
        h += '<tr style="background:#1e1b4b;border-bottom:1px solid #334155"><td style="padding:6px 8px;font-weight:700;color:#c4b5fd;white-space:nowrap">Equipo<div style="font-size:10px;font-weight:400;color:#94a3b8">' + filas.length + ' con GPS este dia</div></td>';
        PDZ_CG_BAL_MET.forEach(function(mm) {
            var k = mm[0], cortos = 0, pasados = 0, dentro = 0;
            filas.forEach(function(x) { var d = x.c[k].dif; if (d === null) return; if (d < 0) cortos++; else if (d > 0) pasados++; else dentro++; });
            h += '<td style="padding:6px 6px;text-align:center;white-space:nowrap;font-size:11px"><span style="color:#4ade80">' + dentro + ' dentro</span><br><span style="color:#fbbf24">' + cortos + ' cortos</span> &middot; <span style="color:#f87171">' + pasados + ' pasados</span></td>';
        });
        h += '</tr>';

        filas.forEach(function(x) {
            h += '<tr style="border-bottom:1px solid #1e293b"><td style="padding:6px 8px;white-space:nowrap;vertical-align:top"><b>' + x.j.nombre + '</b>' +
                (x.grupo ? ' <span style="font-size:9px;font-weight:700;color:' + (x.grupo === 'C' ? '#fbbf24' : '#38bdf8') + '">' + (x.grupo === 'C' ? 'COMP.' : 'JUGO') + '</span>' : '') +
                (x.perfilEquipo ? '<div style="font-size:9px;color:#a78bfa" title="No tiene perfil de partido propio: se usa la media del equipo">perfil del equipo</div>' : '') + '</td>';
            PDZ_CG_BAL_MET.forEach(function(mm) {
                var k = mm[0], dec = mm[2], uni = mm[3], c = x.c[k];
                if (c.dif === null) {
                    h += '<td style="padding:6px 6px;text-align:center;vertical-align:top;white-space:nowrap"><div style="font-weight:700;color:#94a3b8">' + (c.real !== null ? pdzCgObjNum(c.real, dec) : '-') + '</div><div style="font-size:9px;color:#475569">sin objetivo</div>' +
                        (c.nArr ? '<div style="font-size:9px;color:' + colDe(c.arr) + '">arrastra ' + sig(c.arr, dec) + '</div>' : '') + '</td>';
                    return;
                }
                var col = colDe(c.dif);
                h += '<td style="padding:6px 6px;text-align:center;vertical-align:top;white-space:nowrap">' +
                    '<div style="font-size:13px;font-weight:700;color:' + col + '">' + pdzCgObjNum(c.real, dec) + '</div>' +
                    '<div style="font-size:9px;color:#64748b">obj ' + pdzCgObjNum(c.lo, dec) + ' - ' + pdzCgObjNum(c.hi, dec) + '</div>' +
                    '<div style="font-size:10px;font-weight:700;color:' + col + '">' + (c.dif === 0 ? 'dentro' : (c.dif < 0 ? 'faltan ' : 'sobran ') + pdzCgObjNum(Math.abs(c.dif), dec) + uni) + '</div>' +
                    (nPrev ? '<div style="font-size:9px;color:' + (c.nArr ? colDe(c.arr) : '#475569') + '" title="Suma de lo que le falto o le sobro los dias anteriores de esta semana">arrastra ' + (c.nArr ? sig(c.arr, dec) : '-') + '</div>' +
                             '<div style="font-size:10px;font-weight:700;color:' + colDe(c.acu) + ';border-top:1px solid #1e293b;margin-top:2px;padding-top:2px" title="Pendiente acumulado en la semana hasta este dia">semana ' + sig(c.acu, dec) + '</div>' : '') +
                    '</td>';
            });
            h += '</tr>';
        });
        if (!filas.length) h += '<tr><td colspan="9" style="padding:14px;color:#64748b;text-align:center">Ningun jugador tiene GPS este dia.</td></tr>';
        h += '</tbody></table></div>';
        if (sinGps.length) h += '<div style="font-size:11px;color:#94a3b8;margin-top:10px">Sin GPS este dia (no entran en el balance): ' + sinGps.join(', ') + '.</div>';
        h += '<div style="font-size:10px;color:#64748b;margin-top:10px;line-height:1.5"><span style="color:#fbbf24">Ambar</span>: le falta para el minimo. <span style="color:#f87171">Rojo</span>: se pasa del maximo. <span style="color:#4ade80">Verde</span>: dentro de su horquilla. ' +
            '"Arrastra" suma lo que le falto (-) o le sobro (+) los dias anteriores de esta semana; "semana" anade el dia que estas viendo. El pendiente no se suma solo al objetivo del dia siguiente: tu decides cuanto compensar y cuando. Pulsa el nombre de un dato para ordenar por quien mas arrastra. Los jugadores sin GPS un dia no suman ni restan ese dia.</div>';
        h += '</div>';
    }

    var ov = document.createElement('div');
    ov.id = 'pdzbal-overlay';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.8);z-index:10040;display:flex;justify-content:center;align-items:flex-start;padding:22px;overflow-y:auto';
    ov.onclick = function(e) { if (e.target === ov) ov.remove(); };
    ov.innerHTML = h;
    document.body.appendChild(ov);
}
function pdzCgBalOrdenar(k) { pdzCgBal.orden = k || null; pdzCgAbrirBalance(); }

// ---------- Gemelos ----------
function pdzCgAbrirGemelos() {
    var D = pdzCg.datos; if (!D) return;
    var viejo = document.getElementById('pdz-cg-modal-gemelos'); if (viejo) viejo.remove();

    // Jugadores CON algun dato GPS real en el periodo (candidatos a gemelo)
    var conGps = D.jugadores.filter(function(j) {
        var fila = D.datos[j.id] || {};
        return Object.keys(fila).some(function(f) { return fila[f].gpsReal; });
    });
    var sinGps = D.jugadores.filter(function(j) { return conGps.indexOf(j) === -1; });

    var html = '<div id="pdz-cg-modal-gemelos" style="position:fixed;inset:0;background:rgba(0,0,0,0.7);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px" onclick="if(event.target===this)this.remove()">';
    html += '<div style="background:#0f172a;border:1px solid #334155;border-radius:12px;max-width:640px;width:100%;max-height:85vh;overflow:auto;padding:20px;color:#e2e8f0">';
    html += '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><div style="font-size:16px;font-weight:700">👥 Perfiles gemelos</div><button onclick="document.getElementById(\'pdz-cg-modal-gemelos\').remove()" style="background:none;border:none;color:#94a3b8;font-size:20px;cursor:pointer">×</button></div>';
    html += '<div style="font-size:12px;color:#94a3b8;margin-bottom:14px;line-height:1.5">A cada jugador sin dispositivo GPS le asignas un gemelo (misma posicion y perfil) que si lo lleva. Su carga externa se mostrara como estimacion (≈), siempre marcada y sin entrar en la media del equipo. La asignacion se guarda para el club y vale para todos los microciclos.</div>';

    if (conGps.length === 0) {
        html += '<div style="color:#94a3b8;font-size:12px">No hay jugadores con GPS en este periodo para usar como gemelo.</div>';
    } else if (sinGps.length === 0) {
        html += '<div style="color:#94a3b8;font-size:12px">Todos los jugadores de la plantilla tienen datos GPS en este periodo.</div>';
    } else {
        html += '<table style="width:100%;border-collapse:collapse;font-size:12px">';
        html += '<thead><tr style="color:#94a3b8"><th style="text-align:left;padding:6px">Sin GPS</th><th style="text-align:left;padding:6px">Gemelo (con GPS)</th></tr></thead><tbody>';
        sinGps.forEach(function(j) {
            html += '<tr style="border-top:1px solid #1e293b"><td style="padding:6px">' + j.nombre + (j.pos ? ' <span style="color:#64748b;font-size:10px">' + j.pos + '</span>' : '') + '</td><td style="padding:6px">';
            html += '<select data-jid="' + j.id + '" style="width:100%;background:#1e293b;color:#e2e8f0;border:1px solid #334155;border-radius:6px;padding:5px"><option value="">— Sin gemelo —</option>';
            conGps.forEach(function(g) {
                var sel = D.gemelos[j.id] === g.id ? ' selected' : '';
                var mismaPos = j.pos && g.pos && pdzCgNorm(j.pos) === pdzCgNorm(g.pos);
                html += '<option value="' + g.id + '"' + sel + '>' + g.nombre + (g.pos ? ' (' + g.pos + ')' : '') + (mismaPos ? ' ★' : '') + '</option>';
            });
            html += '</select></td></tr>';
        });
        html += '</tbody></table>';
        html += '<div style="font-size:10px;color:#64748b;margin-top:6px">★ = misma posicion que el jugador.</div>';
        html += '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px"><button onclick="document.getElementById(\'pdz-cg-modal-gemelos\').remove()" style="padding:8px 14px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#cbd5e1;cursor:pointer">Cancelar</button><button onclick="pdzCgGuardarGemelos()" style="padding:8px 14px;border-radius:8px;border:none;background:#7c3aed;color:#fff;font-weight:700;cursor:pointer">Guardar</button></div>';
    }
    html += '</div></div>';
    document.body.insertAdjacentHTML('beforeend', html);
}

async function pdzCgGuardarGemelos() {
    var D = pdzCg.datos; if (!D) return;
    var selects = document.querySelectorAll('#pdz-cg-modal-gemelos select[data-jid]');
    var filas = [], quitar = [];
    selects.forEach(function(s) {
        var jid = s.getAttribute('data-jid');
        if (s.value) filas.push({ club_id: clubId, player_id: jid, gemelo_id: s.value });
        else quitar.push(jid);
    });
    try {
        if (quitar.length > 0) {
            var r1 = await supabaseClient.from('pdz_gemelos').delete().eq('club_id', clubId).in('player_id', quitar);
            if (r1.error) throw r1.error;
        }
        if (filas.length > 0) {
            var r2 = await supabaseClient.from('pdz_gemelos').upsert(filas, { onConflict: 'club_id,player_id' });
            if (r2.error) throw r2.error;
        }
        D.gemelos = {};
        filas.forEach(function(f) { D.gemelos[f.player_id] = f.gemelo_id; });
        var modal = document.getElementById('pdz-cg-modal-gemelos'); if (modal) modal.remove();
        showToast('Gemelos guardados', 'success');
        pdzCgRender();
    } catch (e) {
        console.error('Error guardando gemelos:', e);
        showToast('Error al guardar gemelos: ' + e.message, 'error');
    }
}

function pdzCgNorm(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function pdzCgFmt(v, dec) {
    var n = Number(v).toFixed(dec);
    return n.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

// Color hex + intensidad (0-1) -> rgba
function pdzCgHex(hex, alpha) {
    var r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + (alpha * 0.55).toFixed(2) + ')';
}
