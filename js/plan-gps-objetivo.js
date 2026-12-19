// ========== PLAN-GPS-OBJETIVO.JS (v7) - Carga estimada de la sesion con datos GPS ==========
// En el editor de sesion (Planificador > Mi Sesion) pinta un panel con la carga fisica
// estimada: ritmo GPS de cada ejercicio del banco (vista cm_pf_ej_gps_resumen) x minutos.
// v2: el objetivo del dia se carga SOLO desde Periodizacion (bandas MD del club o los
//     objetivos propios de la semana x perfil de partido del equipo), segun la fecha de la
//     sesion. Se puede seguir poniendo un objetivo manual, que manda sobre el automatico.
// v3: buscador de ejercicios por carga ("que aporte X sin aportar Y") con boton para anadirlos a la sesion.
// v5: los 8 datos de carga (antes 5), su equivalente en partidos y como queda la SEMANA con esta sesion.
// v6: en la primera sesion tras el partido cada tarea dice quien la hace (todos / jugaron / compensan) y hay un total por grupo.
// v7: el panel aparece siempre cerrado; lo abre el usuario. Se vuelve a cerrar al cargar otra sesion o al empezar una nueva.
// Tambien anade una etiqueta con el ritmo GPS en las tarjetas de "Mis ejercicios".
// No modifica planificador.js. Cargar DESPUES de planificador.js.

var planGps = { mapa: null, mapaClub: null, cargando: false, ultimaCarga: 0, obj: {}, abierto: false, detalle: false, sesId: null,
                auto: null, autoClave: null, autoCargando: null,
                buscaAbierto: false, quiero: null, evitar: null, verAltos: false, banco: null, bancoCargando: false, grupoVer: 'J' };

// kObj = clave del parametro en las bandas de Periodizacion (null = sin objetivo automatico)
var PLANGPS_MET = [
    { k: 'td',     kObj: 'td',     lbl: 'Distancia',           uni: 'm', dec: 0, ritmo: function (r) { return parseFloat(r.td_min); } },
    { k: 'hsr19',  kObj: 'hsr',    lbl: 'HSR >19 km/h',        uni: 'm', dec: 0, ritmo: function (r) { return parseFloat(r.hsr19_min); } },
    { k: 'hsr21',  kObj: 'hsr21',  lbl: '>21 km/h',            uni: 'm', dec: 0, ritmo: function (r) { return parseFloat(r.hsr21_min); } },
    { k: 'hsr24',  kObj: 'sprint', lbl: 'Sprint >24 km/h',     uni: 'm', dec: 0, ritmo: function (r) { return parseFloat(r.hsr24_min); } },
    { k: 'spr',    kObj: 'nspr',   lbl: 'N. de sprints',       uni: '',  dec: 1, ritmo: function (r) { return parseFloat(r.sprints_min); } },
    { k: 'accdec', kObj: 'accdec', lbl: 'Acel + Fren >3',      uni: '',  dec: 0, ritmo: function (r) { return (parseFloat(r.acc30_min) || 0) + (parseFloat(r.dec30_min) || 0); } },
    { k: 'acc4',   kObj: 'acc4',   lbl: 'Acel >4',             uni: '',  dec: 1, ritmo: function (r) { return parseFloat(r.acc40_min); } },
    { k: 'dec4',   kObj: 'dec4',   lbl: 'Fren >4',             uni: '',  dec: 1, ritmo: function (r) { return parseFloat(r.dec40_min); } }
];
var PLANGPS_COLS_BD = ['pre_field_work', 'warm_up', 'main_part', 'cool_down', 'post_field_work'];   // partes de la sesion guardada
function planGpsDec2(v) { return (Math.round(v * 100) / 100).toFixed(2).replace('.', ','); }
function planGpsLista(v) {
    if (!v) return [];
    if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e) { return []; } }
    return Array.isArray(v) ? v : [];
}
var PLANGPS_SECCIONES = ['previo', 'calentamiento', 'principal', 'enfriamiento', 'postcampo'];   // porteros no suma, igual que la duracion total

function planGpsEsc(t) {
    return String(t === null || t === undefined ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function planGpsFmt(v, dec) {
    if (v === null || v === undefined || isNaN(v)) return '-';
    var p = Math.pow(10, dec || 0);
    var n = Math.round(v * p) / p;
    var partes = String(n).split('.');
    partes[0] = partes[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return partes.join(',');
}
function planGpsNorm(s) { return (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim(); }
function planGpsFechaSesion() {
    var el = document.getElementById('sesion-fecha');
    var f = el && el.value ? el.value : ((typeof sesion !== 'undefined' && sesion && sesion.fecha) ? sesion.fecha : '');
    return /^\d{4}-\d{2}-\d{2}$/.test(f || '') ? f : '';
}

// ---------- Ritmos GPS de los ejercicios del club ----------
async function planGpsCargarMapa(forzar) {
    if (typeof clubId === 'undefined' || !clubId || typeof supabaseClient === 'undefined') return;
    if (planGps.cargando) return;
    if (!forzar && planGps.mapa && planGps.mapaClub === clubId && Date.now() - planGps.ultimaCarga < 120000) return;
    planGps.cargando = true;
    try {
        var r = await supabaseClient.from('cm_pf_ej_gps_resumen')
            .select('*')
            .eq('club_id', clubId);
        if (!r.error) {
            var m = {};
            (r.data || []).forEach(function (x) { m[x.activity_ref] = x; });
            planGps.mapa = m;
            planGps.mapaClub = clubId;
            planGps.ultimaCarga = Date.now();
            planGpsRender();
        }
    } catch (e) { /* sin datos GPS el planificador funciona igual */ }
    planGps.cargando = false;
}

// ---------- Objetivo automatico del dia (mismo criterio que Periodizacion > Carga por jugador y dia) ----------
// Devuelve { lab, rangos: { td:[min,max], hsr:[..], ... los 8 datos }, refs, semana, propio, post } o { lab:'', rangos:null, motivo }
async function planGpsCalcularObjetivo(fecha) {
    var out = { lab: '', rangos: null, rangosC: null, refs: null, semana: null, propio: false, post: false, primera: false, minRec: 45, motivo: '' };

    // 1) Bandas del club
    var rc = await supabaseClient.from('cm_pf_gps_config').select('md_bands, md_min_recuperacion').eq('club_id', clubId).maybeSingle();
    var bandas = rc && rc.data ? rc.data.md_bands : null;
    if (rc && rc.data && rc.data.md_min_recuperacion) out.minRec = rc.data.md_min_recuperacion;
    if (!bandas) { out.motivo = 'no hay bandas de carga configuradas'; return out; }

    // 2) Etiqueta MD del dia: partido anterior (o del mismo dia) y siguiente
    var dPrev = null, dNext = null;
    var t = new Date(fecha + 'T12:00:00').getTime();
    var ra = await supabaseClient.from('matches').select('match_date').eq('club_id', clubId).lte('match_date', fecha).order('match_date', { ascending: false }).limit(1);
    if (ra.data && ra.data.length) dPrev = Math.round((t - new Date(ra.data[0].match_date + 'T12:00:00').getTime()) / 864e5);
    var rs = await supabaseClient.from('matches').select('match_date').eq('club_id', clubId).gt('match_date', fecha).order('match_date', { ascending: true }).limit(1);
    if (rs.data && rs.data.length) dNext = Math.round((new Date(rs.data[0].match_date + 'T12:00:00').getTime() - t) / 864e5);
    var lab = '';
    if (dPrev === 0) lab = 'MD';
    else if (dPrev === 1) lab = 'MD+1';
    else if (dPrev === 2) lab = 'MD+2';
    else if (dNext !== null && dNext <= 6) lab = 'MD-' + dNext;
    else if (dPrev !== null && dPrev <= 3) lab = 'MD+' + dPrev;
    out.lab = lab;
    if (lab === 'MD') { out.motivo = 'es dia de partido'; return out; }
    // Primera sesion tras el partido (a 4 dias como mucho y sin otra sesion antes): ese dia hay dos grupos
    try {
        if (dPrev !== null && dPrev >= 1 && dPrev <= 4) {
            var rAntes = await supabaseClient.from('training_sessions').select('id').eq('club_id', clubId).gt('session_date', ra.data[0].match_date).lt('session_date', fecha).limit(1);
            out.primera = !(rAntes.data && rAntes.data.length);
        }
    } catch (ePri) { /* sin ese dato no se separan grupos */ }

    // 3) Objetivos propios de la semana (microciclo que contiene la fecha), si los hay
    var banda = null, bandaC = null;
    try {
        var rp = await supabaseClient.from('training_periods').select('date_start, date_end, md_bands')
            .eq('club_id', clubId).lte('date_start', fecha).gte('date_end', fecha).not('md_bands', 'is', null);
        if (!rp.error && rp.data && rp.data.length) {
            var per = rp.data.slice().sort(function (a, b) {
                return (new Date(a.date_end) - new Date(a.date_start)) - (new Date(b.date_end) - new Date(b.date_start));
            })[0];
            if (per.md_bands && per.md_bands[fecha]) { banda = per.md_bands[fecha]; out.propio = true; }
            if (per.md_bands && per.md_bands[fecha + '#C']) bandaC = per.md_bands[fecha + '#C'];
        }
    } catch (ePer) { /* sin objetivos propios se usan los del club */ }

    // 4) Si no, la banda del club para esa etiqueta (post-partido: la de recuperacion)
    if (lab === 'MD+1' || lab === 'MD+2') out.post = true;
    if (!banda) {
        if (!lab) { out.motivo = 'no hay partido cercano en el calendario'; return out; }
        banda = out.post ? bandas['MD+1'] : bandas[lab];
    }
    if (!banda) { out.motivo = 'no hay banda definida para ' + lab; return out; }
    if (out.primera && !bandaC) bandaC = bandas['MD+1C'] || null;

    // 5) Perfil de partido del equipo: media de los jugadores de la plantilla con perfil (igual que Periodizacion)
    var idTemporada = (typeof seasonId !== 'undefined' && seasonId) ? seasonId : null;
    if (!idTemporada) {
        var rt = await supabaseClient.from('seasons').select('id').eq('club_id', clubId).eq('is_active', true).maybeSingle();
        idTemporada = rt && rt.data ? rt.data.id : null;
    }
    var idsPlantilla = {}, porNombre = {}, puente = {};
    var rpl = await supabaseClient.from('season_players').select('player_id, players(id, name, status, fecha_baja)').eq('season_id', idTemporada);
    (rpl.data || []).forEach(function (sp) {
        if (!sp.players) return;
        if (sp.players.status === 'baja' && sp.players.fecha_baja && sp.players.fecha_baja <= fecha) return;
        idsPlantilla[sp.player_id] = true;
        porNombre[planGpsNorm(sp.players.name)] = sp.player_id;
    });
    var rcp = await supabaseClient.from('club_players').select('id, name, legacy_player_id').eq('club_id', clubId);
    (rcp.data || []).forEach(function (cp) {
        if (cp.legacy_player_id && idsPlantilla[cp.legacy_player_id]) puente[cp.id] = cp.legacy_player_id;
        else if (porNombre[planGpsNorm(cp.name)]) puente[cp.id] = porNombre[planGpsNorm(cp.name)];
    });
    var rpf = await supabaseClient.from('cm_pf_perfil_partido').select('*').eq('club_id', clubId);
    var acc = { td: [], hsr: [], sprint: [], accdec: [], hsr21: [], nspr: [], acc4: [], dec4: [] };
    (rpf.data || []).forEach(function (p) {
        if (!(idsPlantilla[p.player_id] || puente[p.player_id])) return;
        var fila = {
            td: parseFloat(p.total_distance_90) || 0, hsr: parseFloat(p.hsr_90) || 0, sprint: parseFloat(p.sprint_90) || 0,
            accdec: (parseFloat(p.accel_90) || 0) + (parseFloat(p.decel_90) || 0),
            hsr21: parseFloat(p.hid21_90) || 0, nspr: parseFloat(p.sprint_count_90) || 0, acc4: parseFloat(p.acc40_90) || 0, dec4: parseFloat(p.dec40_90) || 0
        };
        Object.keys(acc).forEach(function (k) { if (fila[k] > 0) acc[k].push(fila[k]); });
    });
    var rangos = {}, rangosC = {}, refs = {}, alguno = false;
    Object.keys(acc).forEach(function (k) {
        var ref = acc[k].length ? acc[k].reduce(function (a, b) { return a + b; }, 0) / acc[k].length : 0;
        if (ref > 0) refs[k] = ref;
        if (ref > 0 && bandaC && bandaC[k]) rangosC[k] = [bandaC[k][0] / 100 * ref, bandaC[k][1] / 100 * ref];
        if (ref > 0 && banda[k]) { rangos[k] = [banda[k][0] / 100 * ref, banda[k][1] / 100 * ref]; alguno = true; }
    });
    if (!alguno) { out.motivo = 'todavia no hay perfil de partido del equipo'; return out; }
    out.rangos = rangos;
    out.rangosC = (out.primera && Object.keys(rangosC).length) ? rangosC : null;
    out.refs = refs;
    try { out.semana = await planGpsCargarSemana(fecha, bandas); } catch (eSem) { console.warn('[PlanGps] semana:', eSem); }
    return out;
}

// La semana (microciclo de Periodizacion que contiene la fecha): por cada dia con sesion, su horquilla y los
// ejercicios guardados. Devuelve { dias: [{ fecha, banda, ejs: [{id, min}] }] } o null si no hay microciclo.
async function planGpsCargarSemana(fecha, bandasClub) {
    var rp = await supabaseClient.from('training_periods').select('date_start, date_end, md_bands').eq('club_id', clubId).lte('date_start', fecha).gte('date_end', fecha);
    if (rp.error || !rp.data || !rp.data.length) return null;
    var per = rp.data.slice().sort(function (a, b) { return (new Date(a.date_end) - new Date(a.date_start)) - (new Date(b.date_end) - new Date(b.date_start)); })[0];
    var dur = Math.round((new Date(per.date_end + 'T12:00:00') - new Date(per.date_start + 'T12:00:00')) / 864e5);
    if (dur > 13) return null;   // no es un microciclo
    var iso = function (d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    var a = new Date(per.date_start + 'T12:00:00'); a.setDate(a.getDate() - 8);
    var b = new Date(per.date_end + 'T12:00:00'); b.setDate(b.getDate() + 8);
    var rm = await supabaseClient.from('matches').select('match_date').eq('club_id', clubId).gte('match_date', iso(a)).lte('match_date', iso(b));
    var partidos = (rm.data || []).map(function (x) { return x.match_date; });
    var rs = await supabaseClient.from('training_sessions').select('session_date, ' + PLANGPS_COLS_BD.join(', ')).eq('club_id', clubId).gte('session_date', per.date_start).lte('session_date', per.date_end);
    var porDia = {};
    (rs.data || []).forEach(function (t) {
        if (!porDia[t.session_date]) porDia[t.session_date] = [];
        PLANGPS_COLS_BD.forEach(function (col) { planGpsLista(t[col]).forEach(function (ej) { if (ej) porDia[t.session_date].push({ id: ej.id, min: parseFloat(ej.duracion) || 0, grupo: ej.grupo || '' }); }); });
    });
    if (!porDia[fecha]) porDia[fecha] = [];   // el dia de la sesion abierta cuenta aunque aun no este guardada
    var ov = per.md_bands || {}, dias = [];
    Object.keys(porDia).sort().forEach(function (f) {
        if (partidos.indexOf(f) !== -1) return;
        var t = new Date(f + 'T12:00:00').getTime(), dPrev = null, dNext = null;
        partidos.forEach(function (pm) {
            var d = Math.round((t - new Date(pm + 'T12:00:00').getTime()) / 864e5);
            if (d > 0 && (dPrev === null || d < dPrev)) dPrev = d;
            if (d < 0 && (dNext === null || -d < dNext)) dNext = -d;
        });
        var lab = '';
        if (dPrev === 1) lab = 'MD+1'; else if (dPrev === 2) lab = 'MD+2';
        else if (dNext !== null && dNext <= 6) lab = 'MD-' + dNext;
        else if (dPrev !== null && dPrev <= 3) lab = 'MD+' + dPrev;
        var banda = ov[f] || null;
        if (!banda && lab) banda = (lab === 'MD+1' || lab === 'MD+2') ? bandasClub['MD+1'] : bandasClub[lab];
        dias.push({ fecha: f, banda: banda || null, bandaC: ov[f + '#C'] || bandasClub['MD+1C'] || null, ejs: porDia[f] });
    });
    return { dias: dias };
}
// Semana en partidos para un dato: lo planificado (los otros dias, lo guardado; este dia, lo que hay en el editor)
// y la suma de las horquillas de los dias. Devuelve { plan, lo, hi, dias, conPlan } o null.
function planGpsSemana(m, estHoy, auto, mapa, fecha, grupo) {
    if (!auto || !auto.semana || !auto.refs || !m.kObj || !(auto.refs[m.kObj] > 0) || !mapa) return null;
    var ref = auto.refs[m.kObj], plan = 0, lo = 0, hi = 0, conPlan = 0, hayObj = false;
    auto.semana.dias.forEach(function (d) {
        var v = 0, medido = false;
        if (d.fecha === fecha) { v = estHoy; medido = estHoy > 0; }
        else d.ejs.forEach(function (ej) {
            if (ej.grupo === 'comp') return;   // en otros dias cuenta el grupo que jugo
            var r = (ej.id !== null && ej.id !== undefined) ? mapa[String(ej.id)] : null;
            if (!r) return;
            medido = true;
            var ritmo = m.ritmo(r);
            if (!isNaN(ritmo)) v += ritmo * ej.min;
        });
        if (medido) conPlan++;
        plan += v;
        var bd = (grupo === 'C' && d.fecha === fecha && d.bandaC) ? d.bandaC : d.banda;
        if (bd && bd[m.kObj]) { lo += parseFloat(bd[m.kObj][0]) || 0; hi += parseFloat(bd[m.kObj][1]) || 0; hayObj = true; }
    });
    return { plan: plan / ref, lo: hayObj ? lo / 100 : null, hi: hayObj ? hi / 100 : null, dias: auto.semana.dias.length, conPlan: conPlan };
}

function planGpsPedirObjetivo() {
    if (typeof clubId === 'undefined' || !clubId || typeof supabaseClient === 'undefined') return;
    var fecha = planGpsFechaSesion();
    var clave = fecha ? clubId + '|' + fecha : '';
    if (clave === planGps.autoCargando) return;
    if (clave === planGps.autoClave && Date.now() - (planGps.autoHora || 0) < 60000) return;
    planGps.autoHora = Date.now();
    if (!fecha) { planGps.auto = null; planGps.autoClave = ''; return; }
    planGps.autoCargando = clave;
    planGpsCalcularObjetivo(fecha).then(function (res) {
        if (planGps.autoCargando !== clave) return;
        planGps.auto = res; planGps.autoClave = clave; planGps.autoCargando = null;
        planGpsRender();
    }).catch(function (e) {
        console.warn('[PlanGps] objetivo del dia:', e);
        if (planGps.autoCargando !== clave) return;
        planGps.auto = { lab: '', rangos: null, motivo: 'no se pudo leer la periodizacion' }; planGps.autoClave = clave; planGps.autoCargando = null;
        planGpsRender();
    });
}

// ---------- Calculo ----------
function planGpsCalcular(ses, mapa) {
    // tot = grupo que jugo (tareas de todos + las suyas); totC = grupo que compensa (las de todos + las suyas)
    var out = { tot: {}, totC: {}, items: [], minCon: 0, minSin: 0, nSin: 0, nCon: 0, minJ: 0, minC: 0, hayGrupos: false };
    PLANGPS_MET.forEach(function (m) { out.tot[m.k] = 0; out.totC[m.k] = 0; });
    PLANGPS_SECCIONES.forEach(function (sec) {
        (ses && ses[sec] ? ses[sec] : []).forEach(function (ej) {
            var min = parseFloat(ej.duracion) || 0;
            var r = (ej.id !== null && ej.id !== undefined && mapa) ? mapa[String(ej.id)] : null;
            var g = (ej.grupo === 'jugo' || ej.grupo === 'comp') ? ej.grupo : 'todos';
            if (g !== 'todos') out.hayGrupos = true;
            if (g !== 'comp') out.minJ += min;
            if (g !== 'jugo') out.minC += min;
            var it = { titulo: ej.titulo || 'Ejercicio', min: min, datos: !!r, n: r ? r.n_sesiones : 0, v: {}, grupo: g };
            if (r) {
                PLANGPS_MET.forEach(function (m) {
                    var ritmo = m.ritmo(r);
                    var val = isNaN(ritmo) ? null : ritmo * min;
                    it.v[m.k] = val;
                    if (val !== null && g !== 'comp') out.tot[m.k] += val;
                    if (val !== null && g !== 'jugo') out.totC[m.k] += val;
                });
                out.minCon += min; out.nCon++;
            } else {
                out.minSin += min; out.nSin++;
            }
            out.items.push(it);
        });
    });
    return out;
}

// ---------- HTML del panel ----------
function planGpsHtml(ses, mapa, obj, abierto, detalle, auto) {
    var c = planGpsCalcular(ses, mapa);
    var cab = '<div onclick="planGpsToggle()" style="display:flex;justify-content:space-between;align-items:center;cursor:pointer;padding:9px 12px;background:linear-gradient(135deg,#0f766e,#115e59);color:#fff;border-radius:8px 8px ' + (abierto ? '0 0' : '8px 8px') + ';font-size:13px;font-weight:600">' +
        '<span>Carga estimada (GPS)' + (auto && auto.lab ? ' <span style="font-weight:400;font-size:11px;background:rgba(255,255,255,.18);border-radius:10px;padding:1px 8px;margin-left:4px">' + planGpsEsc(auto.lab) + '</span>' : '') + '</span><span style="font-size:11px;font-weight:400">' +
        (c.nCon ? planGpsFmt(c.tot.td, 0) + ' m &middot; ' : '') + (abierto ? '&#9650;' : '&#9660;') + '</span></div>';
    if (!abierto) return cab;

    var cuerpo = '<div style="border:1px solid #99f6e4;border-top:none;border-radius:0 0 8px 8px;padding:10px 12px;background:#f0fdfa">';
    if (!mapa) {
        cuerpo += '<div style="color:#64748b;font-size:12px">Cargando datos GPS de tus ejercicios...</div></div>';
        return cab + cuerpo;
    }

    // De donde sale el objetivo
    var origen = '';
    if (auto && auto.rangos) {
        origen = 'Objetivo del d&iacute;a <b>' + planGpsEsc(auto.lab || '') + '</b> cargado de Periodizaci&oacute;n' +
            (auto.propio ? ' (objetivos propios de esta semana)' : '') +
            (auto.post && !auto.propio ? '. D&iacute;a post-partido: se muestra el objetivo de recuperaci&oacute;n; los que jugaron poco tienen el compensatorio' : '') + '.';
    } else if (auto) {
        origen = 'Sin objetivo autom&aacute;tico: ' + planGpsEsc(auto.motivo || 'no disponible') + '. Puedes escribir uno a mano.';
    } else {
        origen = 'Pon la fecha de la sesi&oacute;n para cargar el objetivo del d&iacute;a desde Periodizaci&oacute;n.';
    }
    cuerpo += '<div style="font-size:11px;color:#0f766e;background:#ccfbf1;border-radius:6px;padding:5px 8px;margin-bottom:10px;line-height:1.4">' + origen + '</div>';
    var esPrimera = !!(auto && auto.primera);
    var gVer = (esPrimera && planGps.grupoVer === 'C') ? 'C' : 'J';
    var totVer = gVer === 'C' ? c.totC : c.tot;
    var rangosVer = (auto && gVer === 'C') ? auto.rangosC : (auto ? auto.rangos : null);
    if (esPrimera) {
        var btnG = function (g, txt, min, col) {
            var on = gVer === g;
            return '<button type="button" onclick="event.stopPropagation(); planGpsVerGrupo(\'' + g + '\')" style="padding:5px 12px;border-radius:7px;font-size:12px;font-weight:700;cursor:pointer;border:1.5px solid ' + col + ';background:' + (on ? col : '#fff') + ';color:' + (on ? '#fff' : col) + '">' + txt + ' &middot; ' + planGpsFmt(min, 0) + ' min</button>';
        };
        cuerpo += '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px"><span style="font-size:11px;color:#134e4a">Primera sesi&oacute;n tras el partido. Ver la carga de:</span>' +
            btnG('J', 'Jugaron ' + (auto.minRec || 45) + '\' o m&aacute;s', c.minJ, '#0369a1') + btnG('C', 'Compensan', c.minC, '#b45309') +
            '<span style="font-size:11px;color:#64748b">En cada tarea eliges qui&eacute;n la hace.</span></div>';
    }

    var fechaSes = planGpsFechaSesion(), infoSem = null;
    PLANGPS_MET.forEach(function (m) {
        var est = totVer[m.k];
        var uni = m.uni ? ' ' + m.uni : '';
        var refM = (auto && auto.refs && m.kObj) ? auto.refs[m.kObj] : 0;
        var enPart = refM > 0 ? ' <span style="font-weight:400;font-size:11px;color:#0f766e">= ' + planGpsDec2(est / refM) + ' part.</span>' : '';
        var sem = planGpsSemana(m, est, auto, mapa, fechaSes, gVer), semHtml = '';
        if (sem) {
            if (!infoSem) infoSem = sem;
            var colS = '#475569', notaS = '';
            if (sem.lo !== null) {
                if (sem.plan < sem.lo) { colS = '#b45309'; notaS = 'faltan ' + planGpsDec2(sem.lo - sem.plan); }
                else if (sem.plan > sem.hi) { colS = '#dc2626'; notaS = 'sobran ' + planGpsDec2(sem.plan - sem.hi); }
                else { colS = '#15803d'; notaS = 'dentro'; }
            }
            semHtml = '<div style="font-size:11px;color:#475569;margin-top:2px" title="Suma de lo planificado en las sesiones de la semana, en partidos, frente a la suma de los objetivos de los dias">Semana: <b style="color:' + colS + '">' + planGpsDec2(sem.plan) + '</b>' +
                (sem.lo !== null ? ' de ' + planGpsDec2(sem.lo) + ' - ' + planGpsDec2(sem.hi) + ' <span style="color:' + colS + '">(' + notaS + ')</span>' : '') + '</div>';
        }
        var manual = parseFloat(obj[m.k]);
        var hayManual = !isNaN(manual) && manual > 0;
        var rango = (!hayManual && rangosVer && m.kObj && rangosVer[m.kObj]) ? rangosVer[m.kObj] : null;
        var color = '#14b8a6', txt = '', pct = 0, marca = '';
        if (hayManual) {
            pct = est / manual * 100;
            var dif = manual - est;
            if (pct < 90) { color = '#f59e0b'; txt = Math.round(pct) + '% &middot; faltan ' + planGpsFmt(dif, m.dec) + uni; }
            else if (pct <= 110) { color = '#22c55e'; txt = Math.round(pct) + '% &middot; objetivo cumplido'; }
            else { color = '#ef4444'; txt = Math.round(pct) + '% &middot; sobran ' + planGpsFmt(-dif, m.dec) + uni; }
        } else if (rango) {
            var q = Math.pow(10, m.dec || 0);
            var lo = Math.round(rango[0] * q) / q, hi = Math.round(rango[1] * q) / q, e = Math.round(est * q) / q;
            pct = hi > 0 ? est / hi * 100 : 0;
            if (e < lo) { color = '#f59e0b'; txt = 'faltan ' + planGpsFmt(lo - e, m.dec) + uni + ' para el m&iacute;nimo'; }
            else if (e > hi) { color = '#ef4444'; txt = 'sobran ' + planGpsFmt(e - hi, m.dec) + uni; }
            else { color = '#22c55e'; txt = 'dentro del objetivo'; }
            marca = '<div style="position:absolute;top:0;bottom:0;left:' + (hi > 0 ? Math.round(lo / hi * 100) : 0) + '%;width:2px;background:#0f766e" title="minimo"></div>';
        }
        var hayObj = hayManual || !!rango;
        cuerpo += '<div style="margin-bottom:9px">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12px;color:#134e4a">' +
                '<span style="font-weight:600">' + m.lbl + '</span>' +
                '<span style="display:flex;align-items:center;gap:6px"><b>' + planGpsFmt(est, m.dec) + uni + '</b>' + enPart +
                (rango ? '<span style="color:#0f766e;font-size:11px">de ' + planGpsFmt(rango[0], m.dec) + ' - ' + planGpsFmt(rango[1], m.dec) + '</span>' : '<span style="color:#64748b">/</span>') +
                '<input type="number" min="0" step="any" value="' + (hayManual ? manual : '') + '" placeholder="' + (rango ? 'manual' : 'objetivo') + '" title="Objetivo manual: si lo rellenas, manda sobre el de Periodizacion" onclick="event.stopPropagation()" onchange="planGpsSetObj(\'' + m.k + '\', this.value)" ' +
                    'style="width:' + (rango ? 58 : 78) + 'px;padding:3px 6px;border:1px solid #99f6e4;border-radius:5px;font-size:11px;text-align:right;background:#fff;color:#134e4a"></span>' +
            '</div>' +
            (hayObj
                ? '<div style="height:8px;background:#ccfbf1;border-radius:4px;overflow:hidden;margin-top:4px;position:relative"><div style="height:100%;width:' + Math.min(100, Math.round(pct)) + '%;background:' + color + '"></div>' + marca + '</div>' +
                  '<div style="font-size:11px;color:' + color + ';margin-top:2px;font-weight:600">' + txt + '</div>'
                : '') + semHtml +
        '</div>';
    });
    if (infoSem) cuerpo += '<div style="font-size:11px;color:#0f766e;background:#ccfbf1;border-radius:6px;padding:5px 8px;margin-bottom:8px;line-height:1.4">Semana: ' + infoSem.conPlan + ' de ' + infoSem.dias + ' sesiones con ejercicios medidos. En partidos: 1,00 = un partido de 90 minutos del perfil del equipo. De los otros d&iacute;as cuenta lo guardado; de este, lo que ves ahora. Solo entrenamientos.</div>';

    if (!c.items.length) {
        cuerpo += '<div style="color:#64748b;font-size:12px">A&ntilde;ade ejercicios a la sesi&oacute;n para ver cu&aacute;nto llevas.</div>';
    }
    if (c.nSin) {
        cuerpo += '<div style="font-size:11px;color:#b45309;background:#fef3c7;border-radius:6px;padding:5px 8px;margin-top:6px">' +
            c.nSin + (c.nSin === 1 ? ' ejercicio' : ' ejercicios') + ' sin datos GPS (' + planGpsFmt(c.minSin, 0) + ' min): la estimaci&oacute;n no los cuenta.</div>';
    }

    if (c.items.length) {
        cuerpo += '<div style="margin-top:8px"><a href="#" onclick="planGpsToggleDetalle();return false" style="font-size:11px;color:#0f766e">' + (detalle ? 'Ocultar' : 'Ver') + ' desglose por ejercicio</a></div>';
    }
    if (detalle && c.items.length) {
        var th = 'style="text-align:right;padding:3px 4px;border-bottom:1px solid #99f6e4"';
        cuerpo += '<table style="width:100%;border-collapse:collapse;font-size:11px;margin-top:6px;color:#134e4a"><thead><tr>' +
            '<th style="text-align:left;padding:3px 4px;border-bottom:1px solid #99f6e4">Ejercicio</th><th ' + th + '>Min</th>' +
            '<th ' + th + '>Dist.</th><th ' + th + '>HSR19</th><th ' + th + '>&gt;21</th><th ' + th + '>Spr24</th><th ' + th + '>N.spr</th><th ' + th + '>Acc+Fr3</th><th ' + th + '>Acc4</th><th ' + th + '>Fr4</th></tr></thead><tbody>';
        c.items.forEach(function (it) {
            var fuera = esPrimera && ((gVer === 'J' && it.grupo === 'comp') || (gVer === 'C' && it.grupo === 'jugo'));
            var td = function (v, dec) { return '<td style="text-align:right;padding:3px 4px;border-bottom:1px solid #ccfbf1' + (fuera ? ';text-decoration:line-through;color:#94a3b8' : '') + '">' + (it.datos ? planGpsFmt(v, dec) : '-') + '</td>'; };
            cuerpo += '<tr' + (it.datos ? '' : ' style="color:#94a3b8"') + '><td style="padding:3px 4px;border-bottom:1px solid #ccfbf1;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="' + planGpsEsc(it.titulo) + (it.datos ? ' (medido en ' + it.n + (it.n === 1 ? ' sesion)' : ' sesiones)') : ' (sin datos GPS)') + '">' + planGpsEsc(it.titulo) + '</td>' +
                '<td style="text-align:right;padding:3px 4px;border-bottom:1px solid #ccfbf1">' + planGpsFmt(it.min, 0) + '</td>' +
                PLANGPS_MET.map(function (m) { return td(it.v[m.k], m.dec); }).join('') + '</tr>';
        });
        cuerpo += '</tbody></table>';
    }
    cuerpo += planGpsHtmlBuscador(c, mapa, obj, auto);
    cuerpo += '<div style="font-size:10px;color:#64748b;margin-top:8px;line-height:1.4">Media por jugador: ritmo GPS del ejercicio &times; minutos en esta sesi&oacute;n. No incluye porteros.</div>';
    return cab + cuerpo + '</div>';
}

// ---------- Buscador de ejercicios por carga ----------
var PLANGPS_BUSCA = [
    { k: 'td',     kObj: 'td',     lbl: 'Distancia',      corto: 'Dist.' },
    { k: 'hsr19',  kObj: 'hsr',    lbl: 'HSR >19',        corto: 'HSR19' },
    { k: 'hsr24',  kObj: 'sprint', lbl: 'Sprint >24',     corto: 'Spr24' },
    { k: 'accdec', kObj: 'accdec', lbl: 'Acel + Desacel', corto: 'Acc+Dec' }
];
function planGpsRitmoDe(r, k) {
    var m = PLANGPS_MET.filter(function (x) { return x.k === k; })[0];
    var v = m ? m.ritmo(r) : NaN;
    return isNaN(v) ? 0 : v;
}
// Rango objetivo efectivo [min, max] de un parametro (manual o de Periodizacion), o null
function planGpsRangoDe(k, obj, auto) {
    var manual = parseFloat(obj[k]);
    if (!isNaN(manual) && manual > 0) return [manual * 0.9, manual * 1.1];
    var def = PLANGPS_BUSCA.filter(function (x) { return x.k === k; })[0];
    if (auto && auto.rangos && def && auto.rangos[def.kObj]) return auto.rangos[def.kObj];
    return null;
}
// Sugerencia automatica: subir lo que mas lejos esta del minimo, evitar lo que ya llega al maximo
function planGpsSugerencia(c, obj, auto) {
    var quiero = null, peor = 1, evitar = null;
    PLANGPS_BUSCA.forEach(function (b) {
        var r = planGpsRangoDe(b.k, obj, auto);
        if (!r || !(r[0] > 0)) return;
        var ratio = c.tot[b.k] / r[0];
        if (ratio < peor) { peor = ratio; quiero = b.k; }
        if (!evitar && Math.round(c.tot[b.k]) >= Math.round(r[1] * 0.9)) evitar = b.k;
    });
    return { quiero: quiero || 'td', evitar: evitar };
}
async function planGpsCargarBanco() {
    if (planGps.banco || planGps.bancoCargando || !planGps.mapa) return;
    var ids = Object.keys(planGps.mapa).filter(function (id) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id); });
    if (!ids.length) { planGps.banco = []; return; }
    planGps.bancoCargando = true;
    try {
        var r = await supabaseClient.from('custom_exercises')
            .select('id, name, category, tema, duration_min, players_count, field_width, field_length, materials, objectives, description')
            .in('id', ids).order('name');
        planGps.banco = r.error ? [] : (r.data || []);
    } catch (e) { planGps.banco = []; }
    planGps.bancoCargando = false;
    planGpsRender();
}
function planGpsHtmlBuscador(c, mapa, obj, auto) {
    var h = '<div style="margin-top:10px;border-top:1px dashed #99f6e4;padding-top:8px">' +
        '<a href="#" onclick="planGpsToggleBusca();return false" style="font-size:12px;color:#0f766e;font-weight:600">' + (planGps.buscaAbierto ? '&#9660;' : '&#9654;') + ' Buscar ejercicios por carga</a>';
    if (!planGps.buscaAbierto) return h + '</div>';
    if (!planGps.banco) return h + '<div style="font-size:11px;color:#64748b;margin-top:6px">Cargando ejercicios con datos GPS...</div></div>';
    if (!planGps.banco.length) return h + '<div style="font-size:11px;color:#64748b;margin-top:6px">Todavia no hay ejercicios del banco con datos GPS.</div></div>';

    var sug = planGpsSugerencia(c, obj, auto);
    var quiero = planGps.quiero || sug.quiero;
    var evitar = planGps.evitar === null ? (sug.evitar && sug.evitar !== quiero ? sug.evitar : '') : planGps.evitar;
    if (evitar === quiero) evitar = '';
    var sel = 'padding:3px 5px;border:1px solid #99f6e4;border-radius:5px;font-size:11px;background:#fff;color:#134e4a';
    h += '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:11px;color:#134e4a;margin-top:7px">' +
        '<span>Que aporte</span><select style="' + sel + '" onchange="planGpsSetBusca(\'quiero\', this.value)">' +
        PLANGPS_BUSCA.map(function (b) { return '<option value="' + b.k + '"' + (b.k === quiero ? ' selected' : '') + '>' + b.lbl + '</option>'; }).join('') + '</select>' +
        '<span>sin aportar</span><select style="' + sel + '" onchange="planGpsSetBusca(\'evitar\', this.value)"><option value="">(nada en concreto)</option>' +
        PLANGPS_BUSCA.filter(function (b) { return b.k !== quiero; }).map(function (b) { return '<option value="' + b.k + '"' + (b.k === evitar ? ' selected' : '') + '>' + b.lbl + '</option>'; }).join('') + '</select></div>';

    // Filas: ritmo por 10 minutos. "Alto" en el parametro a evitar: con objetivo del dia, si 10 min aportan mas del 15% del
    // maximo de ese dia; sin objetivo, si aporta bastante mas que la mediana de los ejercicios medidos.
    var filas = planGps.banco.map(function (e) {
        var r = mapa[e.id];
        if (!r) return null;
        var v = {};
        PLANGPS_BUSCA.forEach(function (b) { v[b.k] = planGpsRitmoDe(r, b.k) * 10; });
        return { e: e, r: r, v: v };
    }).filter(function (x) { return x; });
    var umbral = null;
    if (evitar) {
        var rEv = planGpsRangoDe(evitar, obj, auto);
        if (rEv && rEv[1] > 0) umbral = rEv[1] * 0.15;
        else {
            var vals = filas.map(function (f) { return f.v[evitar]; }).sort(function (a, b) { return a - b; });
            umbral = vals.length ? vals[Math.floor((vals.length - 1) / 2)] * 1.5 : 0;
        }
    }
    filas.forEach(function (f) { f.alto = !!(evitar && umbral !== null && f.v[evitar] > umbral); });
    filas.sort(function (a, b) { return b.v[quiero] - a.v[quiero]; });
    var visibles = filas.filter(function (f) { return planGps.verAltos || !f.alto; });
    var ocultos = filas.length - visibles.length;

    var th = 'style="text-align:right;padding:3px 3px;border-bottom:1px solid #99f6e4;font-size:10px;white-space:nowrap"';
    h += '<table style="width:100%;border-collapse:collapse;font-size:11px;margin-top:7px;color:#134e4a"><thead><tr><th style="text-align:left;padding:3px 3px;border-bottom:1px solid #99f6e4;font-size:10px">Por cada 10 min</th>' +
        PLANGPS_BUSCA.map(function (b) { return '<th ' + th + '>' + (b.k === quiero ? '&#9650; ' : (b.k === evitar ? '&#10005; ' : '')) + b.corto + '</th>'; }).join('') + '<th ' + th + '></th></tr></thead><tbody>';
    var optSec = '<option value="calentamiento">Calent.</option><option value="principal" selected>Principal</option><option value="enfriamiento">V. calma</option><option value="previo">Previo</option><option value="postcampo">Post</option>';
    visibles.forEach(function (f) {
        var minDef = Math.round(parseFloat(f.r.min_medios)) || f.e.duration_min || 10;
        h += '<tr><td style="padding:4px 3px;border-bottom:1px solid #ccfbf1"><b>' + planGpsEsc(f.e.name) + '</b>' +
            '<div style="margin-top:3px;display:flex;gap:4px;align-items:center"><input type="number" min="1" max="180" id="plangps-min-' + f.e.id + '" value="' + minDef + '" title="Minutos" style="width:44px;padding:2px 4px;border:1px solid #99f6e4;border-radius:4px;font-size:11px;text-align:right">' +
            '<span style="color:#64748b">min</span><select id="plangps-sec-' + f.e.id + '" style="padding:2px 3px;border:1px solid #99f6e4;border-radius:4px;font-size:11px;background:#fff">' + optSec + '</select>' +
            '<button onclick="planGpsAnadir(\'' + f.e.id + '\')" style="padding:2px 8px;border-radius:4px;border:none;background:#0f766e;color:#fff;font-size:11px;font-weight:600;cursor:pointer">+ A&ntilde;adir</button></div></td>';
        PLANGPS_BUSCA.forEach(function (b) {
            var st = 'text-align:right;padding:4px 3px;border-bottom:1px solid #ccfbf1;vertical-align:top;';
            if (b.k === quiero) st += 'font-weight:700;color:#0f766e;';
            else if (b.k === evitar) st += 'color:' + (f.alto ? '#dc2626' : '#16a34a') + ';font-weight:600;';
            h += '<td style="' + st + '">' + planGpsFmt(f.v[b.k], 0) + '</td>';
        });
        h += '<td style="border-bottom:1px solid #ccfbf1"></td></tr>';
    });
    if (!visibles.length) h += '<tr><td colspan="6" style="padding:8px;color:#64748b;text-align:center">Ningun ejercicio medido cumple esa combinacion.</td></tr>';
    h += '</tbody></table>';
    if (evitar && (ocultos > 0 || planGps.verAltos)) {
        var nomEv = PLANGPS_BUSCA.filter(function (b) { return b.k === evitar; })[0].lbl;
        h += '<div style="font-size:10px;color:#64748b;margin-top:5px">' + (planGps.verAltos ? 'Mostrando tambien los que aportan mucho ' + nomEv + ' (en rojo). ' : ocultos + ' ocultos por aportar mucho ' + nomEv + '. ') +
            '<a href="#" onclick="planGpsToggleAltos();return false" style="color:#0f766e">' + (planGps.verAltos ? 'Ocultarlos' : 'Mostrarlos') + '</a></div>';
    }
    return h + '</div>';
}
function planGpsToggleBusca() { if (typeof gpsBuscadorAbrirPlanificador === 'function') { gpsBuscadorAbrirPlanificador(); return; } planGps.buscaAbierto = !planGps.buscaAbierto; if (planGps.buscaAbierto) planGpsCargarBanco(); planGpsRender(); }
function planGpsSetBusca(campo, valor) { planGps[campo] = valor; if (campo === 'quiero' && planGps.evitar === valor) planGps.evitar = ''; planGpsRender(); }
function planGpsToggleAltos() { planGps.verAltos = !planGps.verAltos; planGpsRender(); }

// Anade el ejercicio a la sesion abierta en el editor, con el mismo formato que usa el Planificador
async function planGpsAnadir(id) {
    var e = (planGps.banco || []).filter(function (x) { return x.id === id; })[0];
    if (!e || typeof sesion === 'undefined' || !sesion) return;
    var inpMin = document.getElementById('plangps-min-' + id), selSec = document.getElementById('plangps-sec-' + id);
    var min = parseInt(inpMin ? inpMin.value : '', 10);
    var sec = selSec ? selSec.value : 'principal';
    if (!(min > 0)) { if (typeof showToast === 'function') showToast('Pon los minutos del ejercicio', 'error'); return; }
    if (!Array.isArray(sesion[sec])) sesion[sec] = [];
    var imagen = '';
    try {
        var rt = await supabaseClient.from('custom_exercises').select('thumbnail_svg').eq('id', id).single();
        if (rt.data && rt.data.thumbnail_svg && typeof ejSvgToPng === 'function') imagen = await ejSvgToPng(rt.data.thumbnail_svg);
    } catch (eImg) { console.warn('[PlanGps] imagen:', eImg); }
    sesion[sec].push({
        id: e.id, titulo: e.name, duracion: min, imagen: imagen || '',
        objetivo: (e.objectives ? e.objectives + '\n\n' : '') + (e.description || ''),
        entrenador: '', equipo: '',
        jugadores: e.players_count || '',
        espacio: (e.field_width && e.field_length) ? e.field_width + 'x' + e.field_length + ' m' : '',
        tema: e.tema || e.category || '',
        material: e.materials || ''
    });
    renderizarSesion();
    if (typeof showToast === 'function') showToast('Ejercicio anadido. Recuerda guardar la sesion.', 'success');
}

// ---------- Pintar en el editor ----------
// Dato GPS en cada tarjeta de tarea de la sesion: metros previstos (ritmo medido x minutos de la tarea)
// Etiqueta "quien la hace" en cada tarjeta de tarea (solo en la primera sesion tras el partido, o si la sesion ya trae grupos)
var PLANGPS_GRUPOS = [['todos', 'Todos', '#475569'], ['jugo', 'Solo los que jugaron', '#0369a1'], ['comp', 'Solo los que compensan', '#b45309']];
function planGpsMarcarGrupos(auto) {
    var cards = document.querySelectorAll('.tarea-card[data-sec][data-idx]');
    var ses = (typeof sesion !== 'undefined') ? sesion : null;
    var hayGrupos = false;
    if (ses) PLANGPS_SECCIONES.forEach(function (sec) { (ses[sec] || []).forEach(function (ej) { if (ej && (ej.grupo === 'jugo' || ej.grupo === 'comp')) hayGrupos = true; }); });
    var mostrar = !!(auto && auto.primera) || hayGrupos;
    for (var i = 0; i < cards.length; i++) {
        var card = cards[i];
        var viejo = card.querySelector('.tarea-grupo');
        if (viejo) viejo.parentNode.removeChild(viejo);
        var sec = card.getAttribute('data-sec'), idx = parseInt(card.getAttribute('data-idx'), 10);
        if (!mostrar || !ses || PLANGPS_SECCIONES.indexOf(sec) === -1 || !ses[sec] || !ses[sec][idx]) continue;
        var g = ses[sec][idx].grupo === 'jugo' || ses[sec][idx].grupo === 'comp' ? ses[sec][idx].grupo : 'todos';
        var col = PLANGPS_GRUPOS.filter(function (x) { return x[0] === g; })[0][2];
        var d = document.createElement('div');
        d.className = 'tarea-grupo';
        d.style.cssText = 'margin:3px 0';
        d.innerHTML = '<select title="Quien hace esta tarea" onclick="event.stopPropagation()" onchange="planGpsSetGrupo(\'' + sec + '\',' + idx + ',this.value)" style="width:100%;padding:3px 5px;border:1.5px solid ' + col + ';border-radius:6px;font-size:11px;font-weight:700;color:' + col + ';background:#fff;cursor:pointer">' +
            PLANGPS_GRUPOS.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === g ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>';
        var antes = card.querySelector('.tarea-tiempos');
        if (antes && antes.parentNode) antes.parentNode.insertBefore(d, antes);
    }
}
function planGpsSetGrupo(sec, idx, valor) {
    if (typeof sesion === 'undefined' || !sesion || !sesion[sec] || !sesion[sec][idx]) return;
    if (valor === 'jugo' || valor === 'comp') sesion[sec][idx].grupo = valor; else delete sesion[sec][idx].grupo;
    renderizarSesion();
}
function planGpsVerGrupo(g) { planGps.grupoVer = (g === 'C') ? 'C' : 'J'; planGpsRender(); }

function planGpsMarcarTareas() {
    var cards = document.querySelectorAll('.tarea-card[data-ejid]');
    for (var i = 0; i < cards.length; i++) {
        var card = cards[i];
        var viejo = card.querySelector('.tarea-gps');
        if (viejo) viejo.parentNode.removeChild(viejo);
        if (!planGps.mapa) continue;
        var r = planGps.mapa[card.getAttribute('data-ejid')];
        if (!r) continue;
        var td = parseFloat(r.td_min);
        if (isNaN(td)) continue;
        var min = parseFloat(card.getAttribute('data-min')) || 0;
        var hsr = parseFloat(r.hsr19_min);
        var d = document.createElement('div');
        d.className = 'tarea-gps';
        d.title = 'Media por jugador que suele dar esta tarea en ' + min + ' min, con el ritmo medido con GPS en ' + r.n_sesiones + (r.n_sesiones === 1 ? ' sesion.' : ' sesiones.');
        d.textContent = 'GPS \u2248 ' + planGpsFmt(td * min, 0) + ' m \u00b7 ' + planGpsFmt(td, 0) + ' m/min' + (hsr >= 0.5 ? ' \u00b7 alta vel. ' + planGpsFmt(hsr * min, 0) + ' m' : '');
        var antes = card.querySelector('.tarea-tiempos');
        if (antes && antes.parentNode) antes.parentNode.insertBefore(d, antes);
    }
}

function planGpsRender() {
    var ancla = document.getElementById('lista-previo');
    if (!ancla) return;
    try { planGpsMarcarTareas(); } catch (e) { console.warn('[PlanGps] tarjetas:', e); }
    var caja = document.getElementById('plan-gps-objetivo');
    if (!caja) {
        var seccion = ancla.closest ? ancla.closest('.seccion-ejercicios') : ancla.parentNode;
        if (!seccion || !seccion.parentNode) return;
        caja = document.createElement('div');
        caja.id = 'plan-gps-objetivo';
        caja.style.cssText = 'margin-bottom:12px';
        seccion.parentNode.insertBefore(caja, seccion);
    }
    // Al pasar a otra sesion (cargar una guardada o "Nueva Sesion") el panel vuelve a cerrado.
    // Guardar una sesion nueva (pasa de no tener id a tenerlo) no lo cierra.
    var idSes = (typeof sesionEditandoId !== 'undefined' && sesionEditandoId) ? String(sesionEditandoId) : null;
    if (idSes !== planGps.sesId) {
        if (planGps.sesId !== null) { planGps.abierto = false; planGps.detalle = false; }
        planGps.sesId = idSes;
    }
    var ses = (typeof sesion !== 'undefined') ? sesion : null;
    var fecha = planGpsFechaSesion();
    var claveActual = (fecha && typeof clubId !== 'undefined' && clubId) ? clubId + '|' + fecha : '';
    var auto = (planGps.autoClave === claveActual) ? planGps.auto : null;
    try { planGpsMarcarGrupos(auto); } catch (eG) { console.warn('[PlanGps] grupos:', eG); }
    caja.innerHTML = planGpsHtml(ses, planGps.mapa, planGps.obj, planGps.abierto, planGps.detalle, auto);
    if (typeof planBarraRender === 'function') { try { planBarraRender(); } catch (e) { console.warn('[PlanGps] barra:', e); } }
    planGpsCargarMapa(false);
    planGpsPedirObjetivo();
}
// Resumen para la barra fija de la sesion: distancia y alta velocidad previstas frente al objetivo del dia.
// Devuelve [] si todavia no hay datos GPS de ninguna tarea de la sesion.
function planGpsResumen() {
    var ses = (typeof sesion !== 'undefined') ? sesion : null;
    if (!ses || !planGps.mapa) return [];
    var c = planGpsCalcular(ses, planGps.mapa);
    if (!c.nCon) return [];
    var fecha = planGpsFechaSesion();
    var clave = (fecha && typeof clubId !== 'undefined' && clubId) ? clubId + '|' + fecha : '';
    var auto = (planGps.autoClave === clave) ? planGps.auto : null;
    var sinDatos = c.nSin ? ' Sin datos GPS de ' + c.nSin + (c.nSin === 1 ? ' tarea' : ' tareas') + ' (' + Math.round(c.minSin) + ' min): no cuentan.' : '';
    return [['td', 'Distancia prevista'], ['hsr19', 'Alta velocidad']].map(function (d) {
        var m = PLANGPS_MET.filter(function (x) { return x.k === d[0]; })[0];
        var est = Math.round(c.tot[d[0]]);
        var manual = parseFloat(planGps.obj[d[0]]);
        var r = (!isNaN(manual) && manual > 0) ? [manual * 0.9, manual * 1.1] : ((auto && auto.rangos && m.kObj && auto.rangos[m.kObj]) ? auto.rangos[m.kObj] : null);
        var color = '#94a3b8', nota = 'sin objetivo';
        if (r) {
            var lo = Math.round(r[0]), hi = Math.round(r[1]);
            if (est < lo) { color = '#f59e0b'; nota = 'faltan ' + planGpsFmt(lo - est, 0) + ' m'; }
            else if (est > hi) { color = '#ef4444'; nota = 'sobran ' + planGpsFmt(est - hi, 0) + ' m'; }
            else { color = '#22c55e'; nota = 'en el objetivo'; }
        }
        return { lbl: d[1], valor: planGpsFmt(est, 0) + ' m', nota: nota, color: color,
                 ayuda: 'Media por jugador, con el ritmo GPS medido de estas tareas.' + (r ? ' Objetivo del dia: ' + planGpsFmt(r[0], 0) + ' - ' + planGpsFmt(r[1], 0) + ' m.' : '') + sinDatos + ' Pulsa para ver el detalle.' };
    });
}
function planGpsSetObj(k, valor) {
    var n = parseFloat(String(valor).replace(',', '.'));
    if (isNaN(n) || n <= 0) delete planGps.obj[k]; else planGps.obj[k] = n;
    planGpsRender();
}
function planGpsToggle() { planGps.abierto = !planGps.abierto; planGpsRender(); }
function planGpsToggleDetalle() { planGps.detalle = !planGps.detalle; planGpsRender(); }

// ---------- Enganches: repintar cuando cambia la sesion o su fecha ----------
(function () {
    if (typeof renderizarSesion !== 'function') { console.warn('[PlanGps] renderizarSesion no encontrada'); return; }
    var original = renderizarSesion;
    renderizarSesion = function () {
        var r = original.apply(this, arguments);
        try { planGpsRender(); } catch (e) { console.warn('[PlanGps] render:', e); }
        return r;
    };
})();
if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('change', function (e) {
        if (e.target && e.target.id === 'sesion-fecha') { try { planGpsRender(); } catch (er) { console.warn('[PlanGps] fecha:', er); } }
    });
}

// ---------- Etiqueta de ritmo GPS en las tarjetas de "Mis ejercicios" ----------
function planGpsMarcarBiblioteca() {
    var lista = document.getElementById('lista-ejercicios');
    if (!lista) return;
    var imgs = lista.querySelectorAll('img[data-ejid]');
    if (!imgs.length) return;
    if (!planGps.mapa) { planGpsCargarMapa(false); return; }
    for (var i = 0; i < imgs.length; i++) {
        var id = imgs[i].getAttribute('data-ejid');
        var r = planGps.mapa[id];
        var card = imgs[i].parentNode;
        if (!r || !card || card.querySelector('.plangps-tag')) continue;
        var tags = card.querySelector('.tags');
        if (!tags) continue;
        var s = document.createElement('span');
        s.className = 'tag plangps-tag';
        s.style.cssText = 'background:#ccfbf1;color:#0f766e;font-weight:600';
        s.title = 'Ritmo medido con GPS en ' + r.n_sesiones + (r.n_sesiones === 1 ? ' sesion' : ' sesiones');
        s.textContent = 'GPS ' + planGpsFmt(parseFloat(r.td_min), 0) + ' m/min' + (parseFloat(r.hsr19_min) >= 0.5 ? ' · HSR ' + planGpsFmt(parseFloat(r.hsr19_min), 1) + '/min' : '');
        tags.appendChild(s);
    }
}
setInterval(planGpsMarcarBiblioteca, 1500);

console.log('[PlanGps] plan-gps-objetivo.js v7 cargado');
