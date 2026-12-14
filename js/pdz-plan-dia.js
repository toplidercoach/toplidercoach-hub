// ========== PDZ-PLAN-DIA.JS (v6) - Planificar la carga de un dia desde Periodizacion ==========
// Se abre al pulsar una celda de la fila "Planificado" del panel de carga del microciclo
// (pdz-carga.js). Muestra la sesion de ese dia con lo que aporta cada ejercicio (ritmo GPS
// medido x minutos), el objetivo del dia por parametro (bandas MD x perfil de partido) y
// permite anadir ejercicios del banco con datos GPS a la parte de la sesion que se elija,
// cambiar minutos o quitar ejercicios. Escribe directamente en training_sessions (solo la
// columna de la parte afectada), releyendo antes la sesion para no pisar cambios.
// v5: los 8 datos de carga (antes 4), su equivalente en partidos y como queda la SEMANA con esta sesion.
// v6: en la primera sesion tras el partido cada ejercicio dice quien lo hace (todos / jugaron / compensan) y hay un total por grupo.
// Cargar DESPUES de pdz-carga.js.

var pdzPD = { fecha: null, sesiones: [], idx: 0, ritmo: {}, banco: [], filtro: '', sucio: false, ocupado: false, quiero: null, evitar: null, verAltos: false, sesFiltro: '', sesGps: [], orden: null, grupoVer: 'J' };

var PDZPD_SEC = [
    { col: 'pre_field_work',  lbl: 'Trabajo previo' },
    { col: 'warm_up',         lbl: 'Calentamiento' },
    { col: 'main_part',       lbl: 'Parte principal' },
    { col: 'cool_down',       lbl: 'Vuelta a la calma' },
    { col: 'post_field_work', lbl: 'Post campo' }
];
var PDZPD_MET = [
    { k: 'td',     lbl: 'Distancia',      uni: 'm', dec: 0, ritmo: function (x) { return pdzPDNum(x.td_min); } },
    { k: 'hsr',    lbl: 'HSR >19',        uni: 'm', dec: 0, ritmo: function (x) { return pdzPDNum(x.hsr19_min); } },
    { k: 'hsr21',  lbl: '>21 km/h',       uni: 'm', dec: 0, ritmo: function (x) { return pdzPDRitmo(x, 'hsr21_min', 'hsr21_m'); } },
    { k: 'sprint', lbl: 'Sprint >24',     uni: 'm', dec: 0, ritmo: function (x) { return pdzPDNum(x.hsr24_min); } },
    { k: 'nspr',   lbl: 'N. sprints',     uni: '',  dec: 1, ritmo: function (x) { return pdzPDRitmo(x, 'sprints_min', 'sprints'); } },
    { k: 'accdec', lbl: 'Acel + Fren >3', uni: '',  dec: 0, ritmo: function (x) { return pdzPDNum(x.acc30_min) + pdzPDNum(x.dec30_min); } },
    { k: 'acc4',   lbl: 'Acel >4',        uni: '',  dec: 1, ritmo: function (x) { return pdzPDRitmo(x, 'acc40_min', 'acc40'); } },
    { k: 'dec4',   lbl: 'Fren >4',        uni: '',  dec: 1, ritmo: function (x) { return pdzPDRitmo(x, 'dec40_min', 'dec40'); } }
];
// Columnas de la vista de detalle (una sesion concreta) para cada dato
var PDZPD_DET = { td: ['td_m'], hsr: ['hsr19_m'], hsr21: ['hsr21_m'], sprint: ['hsr24_m'], nspr: ['sprints'], accdec: ['acc30', 'dec30'], acc4: ['acc40'], dec4: ['dec40'] };
// Ritmo por minuto: la columna de la vista y, si no viene, media del ejercicio / sus minutos medios
function pdzPDRitmo(x, colMin, colTot) {
    if (x[colMin] !== null && x[colMin] !== undefined) return pdzPDNum(x[colMin]);
    return pdzPDNum(x.min_medios) > 0 ? pdzPDNum(x[colTot]) / pdzPDNum(x.min_medios) : 0;
}

function pdzPDNum(v) { var n = parseFloat(v); return isNaN(n) ? 0 : n; }
function pdzPDEsc(t) { return String(t === null || t === undefined ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function pdzPDFmt(v, dec) {
    if (v === null || v === undefined || isNaN(v)) return '-';
    var p = Math.pow(10, dec || 0), n = Math.round(v * p) / p;
    var partes = String(n).split('.');
    partes[0] = partes[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return partes.join(',');
}
function pdzPDLista(v) {
    if (!v) return [];
    if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e) { return []; } }
    return Array.isArray(v) ? v : [];
}
function pdzPDAviso(msg, tipo) { if (typeof showToast === 'function') showToast(msg, tipo || 'success'); else if (tipo === 'error') alert(msg); }

// Objetivo del dia [min, max] para una metrica: banda MD del dia x perfil de partido del equipo
// Es la primera sesion tras el partido? (ese dia hay dos grupos: los que jugaron y los que compensan)
function pdzPDEsPost(fecha) {
    var D = (typeof pdzCg !== 'undefined') ? pdzCg.datos : null;
    return !!(D && typeof pdzCgDiaPost === 'function' && pdzCgDiaPost(D) === fecha);
}
// Banda [min,max] en % del grupo que compensa ese dia: la propia de la semana o la del club
function pdzPDBandaComp(fecha, k) {
    var D = (typeof pdzCg !== 'undefined') ? pdzCg.datos : null;
    if (!D) return null;
    var ov = D.bandasDia || {}, kc = fecha + '#C';
    if (ov[kc] && ov[kc][k]) return ov[kc][k];
    return (D.bandas && D.bandas['MD+1C'] && D.bandas['MD+1C'][k]) ? D.bandas['MD+1C'][k] : null;
}
function pdzPDObjetivo(fecha, k, grupo) {
    var D = (typeof pdzCg !== 'undefined') ? pdzCg.datos : null;
    if (!D || !D.bandas || !D.perfilEquipo || !D.mdLabel) return null;
    var ref = pdzPDNum(D.perfilEquipo[k]);
    if (!(ref > 0)) return null;
    var banda = null;
    var ov = D.bandasDia || {};
    if (grupo === 'C' && pdzPDEsPost(fecha)) { banda = pdzPDBandaComp(fecha, k); }
    else if (ov[fecha] && ov[fecha][k]) banda = ov[fecha][k];          // objetivo propio de esta semana
    else if (pdzPDEsPost(fecha) && typeof pdzCgClavePost === 'function') { var bp = D.bandas[pdzCgClavePost(D, fecha)]; banda = (bp && bp[k]) ? bp[k] : null; }
    else {
        var lab = D.mdLabel[fecha] || '';
        if (!lab || lab === 'MD' || lab.indexOf('MD+') === 0) return null;
        var b = D.bandas[lab];
        banda = (b && b[k]) ? b[k] : null;
    }
    if (!banda) return null;
    return [banda[0] / 100 * ref, banda[1] / 100 * ref];
}

// Como queda la SEMANA con lo planificado, en partidos (1,00 = un partido de 90 min del perfil del equipo).
// Suma lo planificado en las sesiones de todos los dias (este dia, con lo que hay ahora en pantalla) y el
// objetivo de la semana (suma de las horquillas de los dias con sesion; el dia post-partido, la de recuperacion).
// Devuelve { plan, lo, hi, dias, conPlan } o null.
function pdzPDSemana(k, totHoy, grupo) {
    var D = (typeof pdzCg !== 'undefined') ? pdzCg.datos : null;
    if (!D || !D.plan || !D.dias || !D.perfilEquipo) return null;
    var ref = pdzPDNum(D.perfilEquipo[k]);
    if (!(ref > 0)) return null;
    var ov = D.bandasDia || {}, club = D.bandas || {};
    var plan = 0, lo = 0, hi = 0, dias = 0, conPlan = 0, hayObj = false;
    D.dias.forEach(function (f) {
        if (D.fechasPartido && D.fechasPartido[f]) return;
        var lab = (D.mdLabel && D.mdLabel[f]) || '';
        if (lab === 'MD') return;
        var p = D.plan[f];
        if (!p && f !== pdzPD.fecha) return;            // solo dias con sesion creada
        dias++;
        var esPostF = (typeof pdzCgDiaPost === 'function' && pdzCgDiaPost(D) === f);
        var v = (f === pdzPD.fecha) ? totHoy : ((grupo === 'C' && esPostF && p.comp) ? pdzPDNum(p.comp[k]) : pdzPDNum(p[k]));
        if (v > 0) conPlan++;
        plan += v;
        var b = (grupo === 'C' && esPostF) ? pdzPDBandaComp(f, k) : ((ov[f] && ov[f][k]) ? ov[f][k] : null);
        if (!b && esPostF && grupo !== 'C' && typeof pdzCgClavePost === 'function') { var bpS = club[pdzCgClavePost(D, f)]; b = (bpS && bpS[k]) ? bpS[k] : null; }
        if (!b) {
            var clave = (lab === 'MD+1' || lab === 'MD+2') ? 'MD+1' : lab;
            b = (clave && club[clave] && club[clave][k]) ? club[clave][k] : null;
        }
        if (b) { lo += pdzPDNum(b[0]); hi += pdzPDNum(b[1]); hayObj = true; }
    });
    return { plan: plan / ref, lo: hayObj ? lo / 100 : null, hi: hayObj ? hi / 100 : null, dias: dias, conPlan: conPlan };
}
function pdzPDDec2(v) { return (Math.round(v * 100) / 100).toFixed(2).replace('.', ','); }

// ---------- Abrir / cerrar ----------
async function pdzPlanDiaAbrir(fecha) {
    pdzPD.fecha = fecha; pdzPD.idx = 0; pdzPD.filtro = ''; pdzPD.quiero = null; pdzPD.evitar = null; pdzPD.orden = null; pdzPD.verAltos = false; pdzPD.sesFiltro = ''; pdzPD.sucio = false; pdzPD.ocupado = false;
    pdzPDCerrar(true);
    var ov = document.createElement('div');
    ov.id = 'pdzpd-overlay';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.8);z-index:10040;display:flex;justify-content:center;align-items:flex-start;padding:22px;overflow-y:auto';
    ov.onclick = function (e) { if (e.target === ov) pdzPDCerrar(); };
    ov.innerHTML = '<div style="background:#0f172a;border:1px solid #22c55e;border-radius:14px;padding:28px;color:#94a3b8;font-size:13px">Cargando el dia...</div>';
    document.body.appendChild(ov);
    try {
        await pdzPDCargar();
        pdzPDRender();
    } catch (e) {
        console.error('[PlanDia]', e);
        ov.innerHTML = '<div style="background:#0f172a;border:1px solid #dc2626;border-radius:14px;padding:28px;color:#fca5a5;font-size:13px">Error cargando el dia: ' + pdzPDEsc(e.message || e) +
            '<br><br><button onclick="pdzPDCerrar()" style="padding:6px 14px;background:#334155;border:none;color:#cbd5e1;border-radius:8px;cursor:pointer">Cerrar</button></div>';
    }
}

function pdzPDCerrar(silencioso) {
    var ov = document.getElementById('pdzpd-overlay');
    if (ov) ov.remove();
    if (!silencioso && pdzPD.sucio && typeof pdzCargaMicro === 'function' && typeof pdzCg !== 'undefined' && pdzCg.periodo) {
        pdzPD.sucio = false;
        pdzCargaMicro(pdzCg.periodo);   // refresca la fila Planificado de la semana
    }
}

async function pdzPDCargar() {
    var cols = 'id, name, session_date, session_time, ' + PDZPD_SEC.map(function (s) { return s.col; }).join(', ');
    var rs = await supabaseClient.from('training_sessions').select(cols).eq('club_id', clubId).eq('session_date', pdzPD.fecha).order('session_time', { ascending: true });
    if (rs.error) throw rs.error;
    pdzPD.sesiones = rs.data || [];
    if (pdzPD.idx >= pdzPD.sesiones.length) pdzPD.idx = 0;

    var rr = await supabaseClient.from('cm_pf_ej_gps_resumen').select('*').eq('club_id', clubId);
    if (rr.error) throw rr.error;
    pdzPD.ritmo = {};
    (rr.data || []).forEach(function (x) { pdzPD.ritmo[x.activity_ref] = x; });

    var ids = Object.keys(pdzPD.ritmo).filter(function (id) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id); });
    pdzPD.banco = [];
    if (ids.length) {
        var rb = await supabaseClient.from('custom_exercises')
            .select('id, name, category, tema, duration_min, players_count, field_width, field_length, materials, objectives, description')
            .in('id', ids).order('name');
        if (!rb.error) pdzPD.banco = rb.data || [];
    }

    // Sesiones GPS con ejercicios medidos (para el filtro "Sesion" del buscador)
    pdzPD.sesGps = [];
    try {
        var det = [], desde = 0, PAG = 1000;
        while (true) {
            var rd = await supabaseClient.from('cm_pf_ej_gps_detalle')
                .select('activity_ref, session_id, session_date, minutos, td_m, hsr19_m, hsr21_m, hsr24_m, sprints, acc30, dec30, acc40, dec40')
                .eq('club_id', clubId).order('session_date', { ascending: false }).order('session_id').order('activity_ref').order('player_id')
                .range(desde, desde + PAG - 1);
            if (rd.error) throw rd.error;
            det = det.concat(rd.data || []);
            if (!rd.data || rd.data.length < PAG) break;
            desde += PAG;
        }
        var porSes = {}, fechas = [];
        det.forEach(function (d) {
            var min = pdzPDNum(d.minutos);
            if (!(min > 0)) return;
            var sg = porSes[d.session_id];
            if (!sg) { sg = porSes[d.session_id] = { id: String(d.session_id), fecha: d.session_date, nombres: [], ej: {} }; if (fechas.indexOf(d.session_date) === -1) fechas.push(d.session_date); }
            var a = sg.ej[d.activity_ref];
            if (!a) { a = sg.ej[d.activity_ref] = { n: 0, min: 0 }; PDZPD_MET.forEach(function (m) { a[m.k] = 0; }); }
            a.n++; a.min += min;
            PDZPD_MET.forEach(function (m) { PDZPD_DET[m.k].forEach(function (col) { a[m.k] += pdzPDNum(d[col]); }); });
        });
        var nomFecha = {};
        if (fechas.length) {
            var rn = await supabaseClient.from('training_sessions').select('name, session_date').eq('club_id', clubId).in('session_date', fechas);
            (rn.data || []).forEach(function (t) { if (!nomFecha[t.session_date]) nomFecha[t.session_date] = []; if (t.name) nomFecha[t.session_date].push(t.name); });
        }
        pdzPD.sesGps = Object.keys(porSes).map(function (k) { var sg = porSes[k]; sg.nombres = nomFecha[sg.fecha] || []; return sg; })
            .sort(function (a, b) { return a.fecha < b.fecha ? 1 : (a.fecha > b.fecha ? -1 : 0); });
    } catch (eDet) { console.warn('[PlanDia] sesiones GPS:', eDet); }
}

// ---------- Calculo de la sesion activa ----------
function pdzPDCalc(ses) {
    // tot = grupo que jugo (ejercicios de "todos" + los suyos); totC = grupo que compensa (los de "todos" + los suyos)
    var out = { tot: {}, totC: {}, nSin: 0, minSin: 0, minTotal: 0, minJ: 0, minC: 0, hayGrupos: false, secciones: [] };
    PDZPD_MET.forEach(function (m) { out.tot[m.k] = 0; out.totC[m.k] = 0; });
    PDZPD_SEC.forEach(function (sec) {
        var items = pdzPDLista(ses ? ses[sec.col] : null).map(function (ej, i) {
            var min = pdzPDNum(ej && ej.duracion);
            var x = (ej && ej.id !== null && ej.id !== undefined) ? pdzPD.ritmo[String(ej.id)] : null;
            var g = (ej && (ej.grupo === 'jugo' || ej.grupo === 'comp')) ? ej.grupo : 'todos';
            if (g !== 'todos') out.hayGrupos = true;
            var it = { i: i, id: ej ? ej.id : null, titulo: (ej && ej.titulo) || 'Ejercicio', min: min, datos: !!x, v: {}, grupo: g };
            out.minTotal += min;
            if (g !== 'comp') out.minJ += min;
            if (g !== 'jugo') out.minC += min;
            if (x) PDZPD_MET.forEach(function (m) { it.v[m.k] = m.ritmo(x) * min; if (g !== 'comp') out.tot[m.k] += it.v[m.k]; if (g !== 'jugo') out.totC[m.k] += it.v[m.k]; });
            else { out.nSin++; out.minSin += min; }
            return it;
        });
        out.secciones.push({ col: sec.col, lbl: sec.lbl, items: items });
    });
    return out;
}

// ---------- Render ----------
function pdzPDRender() {
    var ov = document.getElementById('pdzpd-overlay');
    if (!ov) return;
    var f = pdzPD.fecha;
    var d = new Date(f + 'T12:00:00');
    var dia = ['Domingo', 'Lunes', 'Martes', 'Miercoles', 'Jueves', 'Viernes', 'Sabado'][d.getDay()] + ' ' + d.getDate() + '/' + (d.getMonth() + 1);
    var lab = (typeof pdzCg !== 'undefined' && pdzCg.datos && pdzCg.datos.mdLabel) ? (pdzCg.datos.mdLabel[f] || '') : '';

    var css = '<style>' +
        '.pdzpd-modal{background:#0f172a;border:1px solid #22c55e;border-radius:14px;width:100%;max-width:1240px;padding:20px;color:#e2e8f0}' +
        '.pdzpd-h{font-size:12px;font-weight:700;color:#e2e8f0;margin:18px 0 6px;text-transform:uppercase;letter-spacing:.4px}' +
        '.pdzpd-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin-top:12px}' +
        '.pdzpd-kpi{background:#1e293b;border:1px solid #334155;border-radius:10px;padding:10px 12px}' +
        '.pdzpd-t{width:100%;border-collapse:collapse;font-size:12px}' +
        '.pdzpd-t th{color:#94a3b8;font-size:10px;text-transform:uppercase;text-align:right;padding:5px 6px;border-bottom:1px solid #334155;white-space:nowrap}' +
        '.pdzpd-t td{padding:5px 6px;border-bottom:1px solid #1e293b;text-align:right;white-space:nowrap}' +
        '.pdzpd-t th:first-child,.pdzpd-t td:first-child{text-align:left;white-space:normal}' +
        '.pdzpd-inp{background:#0f172a;border:1px solid #475569;color:#e2e8f0;border-radius:6px;padding:4px 6px;font-size:12px}' +
        '.pdzpd-btn{padding:5px 10px;border-radius:6px;font-size:11px;cursor:pointer;border:1px solid #22c55e;background:#14532d;color:#bbf7d0;font-weight:600}' +
        '.pdzpd-x{padding:3px 8px;border-radius:6px;font-size:11px;cursor:pointer;border:1px solid #7f1d1d;background:transparent;color:#fca5a5}' +
        '</style>';
    var cierre = '<button onclick="pdzPDCerrar()" style="background:#334155;border:none;color:#94a3b8;width:32px;height:32px;border-radius:50%;cursor:pointer;font-size:15px;flex-shrink:0">x</button>';
    var cab = '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px"><div>' +
        '<div style="font-size:17px;font-weight:700">Planificar ' + dia + (lab ? ' <span style="color:#38bdf8;font-size:13px">' + pdzPDEsc(lab) + '</span>' : '') + '</div>';

    if (!pdzPD.sesiones.length) {
        ov.innerHTML = css + '<div class="pdzpd-modal">' + cab + '</div>' + cierre + '</div>' +
            '<p style="color:#94a3b8;font-size:13px;margin-top:16px">No hay ninguna sesion creada este dia. Creala primero en el Planificador (basta con el nombre y la fecha) y vuelve aqui para rellenarla.</p></div>';
        return;
    }
    var ses = pdzPD.sesiones[pdzPD.idx];
    var selSes = '';
    if (pdzPD.sesiones.length > 1) {
        selSes = '<select class="pdzpd-inp" style="margin-top:6px" onchange="pdzPDCambiarSesion(this.value)">' + pdzPD.sesiones.map(function (s, i) {
            return '<option value="' + i + '"' + (i === pdzPD.idx ? ' selected' : '') + '>' + pdzPDEsc(s.name || 'Sesion') + (s.session_time ? ' (' + String(s.session_time).substring(0, 5) + ')' : '') + '</option>';
        }).join('') + '</select>';
    }
    cab += '<div style="color:#94a3b8;font-size:12px;margin-top:3px">' + (selSes || pdzPDEsc(ses.name || 'Sesion')) + '</div></div>' + cierre + '</div>';

    var c = pdzPDCalc(ses);
    var esPost = pdzPDEsPost(f);
    var gVer = (esPost && pdzPD.grupoVer === 'C') ? 'C' : 'J';
    var totVer = gVer === 'C' ? c.totC : c.tot;
    // Total del dia sumando todas sus sesiones (para la semana); lo normal es que haya una
    var totDia = {};
    PDZPD_MET.forEach(function (m) { totDia[m.k] = 0; });
    pdzPD.sesiones.forEach(function (sx, ix) { var cx = (ix === pdzPD.idx) ? c : pdzPDCalc(sx); PDZPD_MET.forEach(function (m) { totDia[m.k] += (gVer === 'C' ? cx.totC[m.k] : cx.tot[m.k]); }); });
    var Dcg = (typeof pdzCg !== 'undefined') ? pdzCg.datos : null;
    var infoSem = null;

    // Tarjetas de objetivo por parametro
    var kpis = '';
    if (esPost) {
        var minRecP = (Dcg && Dcg.minRec) || 45, Gp = (typeof pdzCgGrupos === 'function' && Dcg) ? pdzCgGrupos(Dcg) : null;
        var pest = function (g, txt, n, min, col) {
            var on = gVer === g;
            return '<button onclick="pdzPDVerGrupo(\'' + g + '\')" style="padding:7px 14px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;border:1px solid ' + col + ';background:' + (on ? col : 'transparent') + ';color:' + (on ? '#0f172a' : col) + '">' + txt + (n !== null ? ' (' + n + ')' : '') + ' &middot; ' + pdzPDFmt(min, 0) + ' min</button>';
        };
        kpis += '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:12px"><span style="font-size:11px;color:#94a3b8">Primera sesion tras el partido. Ver la carga de:</span>' +
            pest('J', 'Jugaron ' + minRecP + '\' o mas', Gp ? Gp.jugo : null, c.minJ, '#38bdf8') + pest('C', 'Compensan', Gp ? Gp.comp : null, c.minC, '#fbbf24') + '</div>';
    }
    kpis += '<div class="pdzpd-kpis">';
    PDZPD_MET.forEach(function (m) {
        var v = totVer[m.k], obj = pdzPDObjetivo(f, m.k, gVer);
        var color = '#e2e8f0', nota = 'sin objetivo para este dia', pct = 0;
        if (obj) {
            pct = Math.min(100, v / obj[1] * 100);
            var rd = function (z) { var q = Math.pow(10, m.dec || 0); return Math.round(z * q) / q; };
            if (rd(v) < rd(obj[0])) { color = '#fbbf24'; nota = 'faltan ' + pdzPDFmt(obj[0] - v, m.dec) + (m.uni ? ' ' + m.uni : '') + ' para el minimo'; }
            else if (rd(v) > rd(obj[1])) { color = '#f87171'; nota = 'sobran ' + pdzPDFmt(v - obj[1], m.dec) + (m.uni ? ' ' + m.uni : ''); }
            else { color = '#4ade80'; nota = 'dentro del objetivo'; }
        }
        var refK = (Dcg && Dcg.perfilEquipo) ? pdzPDNum(Dcg.perfilEquipo[m.k]) : 0;
        var enPart = refK > 0 ? ' <span style="font-size:11px;font-weight:400;color:#94a3b8">= ' + pdzPDDec2(v / refK) + ' part.</span>' : '';
        var sem = pdzPDSemana(m.k, totDia[m.k], gVer), semHtml = '';
        if (sem) {
            if (!infoSem) infoSem = sem;
            var colS = '#94a3b8', notaS = '';
            if (sem.lo !== null) {
                if (sem.plan < sem.lo) { colS = '#fbbf24'; notaS = 'faltan ' + pdzPDDec2(sem.lo - sem.plan); }
                else if (sem.plan > sem.hi) { colS = '#f87171'; notaS = 'sobran ' + pdzPDDec2(sem.plan - sem.hi); }
                else { colS = '#4ade80'; notaS = 'dentro'; }
            }
            semHtml = '<div style="font-size:10px;color:#94a3b8;border-top:1px solid #334155;margin-top:6px;padding-top:5px" title="Suma de lo planificado en las sesiones de la semana, en partidos, frente a la suma de los objetivos de los dias">Semana: <b style="color:' + colS + '">' + pdzPDDec2(sem.plan) + '</b>' +
                (sem.lo !== null ? ' de ' + pdzPDDec2(sem.lo) + ' - ' + pdzPDDec2(sem.hi) + ' <span style="color:' + colS + '">(' + notaS + ')</span>' : '') + '</div>';
        }
        kpis += '<div class="pdzpd-kpi"><div style="font-size:10px;color:#94a3b8;text-transform:uppercase">' + m.lbl + '</div>' +
            '<div style="font-size:20px;font-weight:700;color:' + color + '">' + pdzPDFmt(v, m.dec) + (m.uni ? ' <span style="font-size:11px">' + m.uni + '</span>' : '') + enPart + '</div>' +
            (obj ? '<div style="font-size:10px;color:#38bdf8">objetivo ' + pdzPDFmt(obj[0], m.dec) + ' - ' + pdzPDFmt(obj[1], m.dec) + '</div>' +
                   '<div style="height:6px;background:#0f172a;border-radius:3px;overflow:hidden;margin:5px 0 3px;position:relative"><div style="height:100%;width:' + Math.round(pct) + '%;background:' + color + '"></div>' +
                   '<div style="position:absolute;top:0;bottom:0;left:' + Math.round(obj[0] / obj[1] * 100) + '%;width:2px;background:#38bdf8" title="minimo"></div></div>' : '') +
            '<div style="font-size:10px;color:' + (obj ? color : '#64748b') + '">' + nota + '</div>' + semHtml + '</div>';
    });
    kpis += '</div>';
    if (infoSem) kpis += '<div style="font-size:11px;color:#94a3b8;margin-top:8px">Semana: ' + infoSem.conPlan + ' de ' + infoSem.dias + ' sesiones con ejercicios medidos. En partidos: 1,00 = un partido de 90 minutos del perfil del equipo. Solo entrenamientos.</div>';
    var aviso = c.nSin ? '<div style="font-size:11px;color:#fcd34d;background:#422006;border-radius:6px;padding:6px 10px;margin-top:10px">' + c.nSin + (c.nSin === 1 ? ' ejercicio' : ' ejercicios') + ' de la sesion sin datos GPS (' + pdzPDFmt(c.minSin, 0) + ' min): no cuentan en la suma, asi que el planificado real sera mayor.</div>' : '';

    // Ejercicios de la sesion
    var tabla = '<table class="pdzpd-t"><thead><tr><th>Ejercicio</th>' + (esPost ? '<th>Quien lo hace</th>' : '') + '<th>Min</th>' + PDZPD_MET.map(function (m) { return '<th>' + pdzPDEsc(m.lbl) + '</th>'; }).join('') + '<th></th></tr></thead><tbody>';
    var nColT = PDZPD_MET.length + 3 + (esPost ? 1 : 0);
    var hayEj = false;
    c.secciones.forEach(function (sec) {
        if (!sec.items.length) return;
        hayEj = true;
        tabla += '<tr><td colspan="' + nColT + '" style="color:#38bdf8;font-size:10px;font-weight:700;text-transform:uppercase;padding-top:9px">' + sec.lbl + '</td></tr>';
        sec.items.forEach(function (it) {
            var fuera = esPost && ((gVer === 'J' && it.grupo === 'comp') || (gVer === 'C' && it.grupo === 'jugo'));   // no lo hace el grupo que se esta viendo
            var cel = function (k, dec) { return '<td style="color:' + (fuera ? '#475569' : (it.datos ? '#e2e8f0' : '#475569')) + (fuera ? ';text-decoration:line-through' : '') + '">' + (it.datos ? pdzPDFmt(it.v[k], dec) : '-') + '</td>'; };
            var selG = esPost ? '<td><select class="pdzpd-inp" style="font-size:11px;color:' + (it.grupo === 'comp' ? '#fbbf24' : (it.grupo === 'jugo' ? '#38bdf8' : '#e2e8f0')) + '" onchange="pdzPDCambiarGrupo(\'' + sec.col + '\',' + it.i + ',this.value)">' +
                '<option value="todos"' + (it.grupo === 'todos' ? ' selected' : '') + '>Todos</option><option value="jugo"' + (it.grupo === 'jugo' ? ' selected' : '') + '>Solo los que jugaron</option><option value="comp"' + (it.grupo === 'comp' ? ' selected' : '') + '>Solo los que compensan</option></select></td>' : '';
            tabla += '<tr><td style="color:' + (it.datos ? '#e2e8f0' : '#94a3b8') + '">' + pdzPDEsc(it.titulo) + (it.datos ? '' : ' <span style="color:#64748b;font-size:10px">(sin datos GPS)</span>') + '</td>' + selG +
                '<td><input type="number" min="1" max="180" class="pdzpd-inp" style="width:58px;text-align:right" value="' + it.min + '" onchange="pdzPDCambiarMin(\'' + sec.col + '\',' + it.i + ',this.value)"></td>' +
                PDZPD_MET.map(function (m) { return cel(m.k, m.dec); }).join('') +
                '<td><button class="pdzpd-x" onclick="pdzPDQuitar(\'' + sec.col + '\',' + it.i + ')">Quitar</button></td></tr>';
        });
    });
    if (!hayEj) tabla += '<tr><td colspan="' + nColT + '" style="color:#64748b;text-align:center;padding:14px">La sesion todavia no tiene ejercicios.</td></tr>';
    var filaTot = function (txt, min, tot, col) {
        return '<tr><td style="font-weight:700;color:' + col + ';border-top:1px solid #334155">' + txt + '</td>' + (esPost ? '<td style="border-top:1px solid #334155"></td>' : '') + '<td style="font-weight:700;border-top:1px solid #334155">' + pdzPDFmt(min, 0) + '</td>' +
            PDZPD_MET.map(function (m) { return '<td style="font-weight:700;color:' + col + ';border-top:1px solid #334155">' + pdzPDFmt(tot[m.k], m.dec) + '</td>'; }).join('') + '<td style="border-top:1px solid #334155"></td></tr>';
    };
    if (esPost) tabla += filaTot('TOTAL LOS QUE JUGARON', c.minJ, c.tot, '#38bdf8') + filaTot('TOTAL LOS QUE COMPENSAN', c.minC, c.totC, '#fbbf24');
    else tabla += filaTot('TOTAL PLANIFICADO', c.minTotal, c.tot, '#4ade80');
    tabla += '</tbody></table>';

    // Banco con datos GPS: buscador por carga ("que aporte X sin aportar Y")
    var optsSec = PDZPD_SEC.map(function (s) { return '<option value="' + s.col + '"' + (s.col === 'main_part' ? ' selected' : '') + '>' + s.lbl + '</option>'; }).join('');
    var norm = function (t) { return (t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); };
    var nf = norm(pdzPD.filtro);
    // Sugerencia: subir lo que mas lejos esta de su minimo y evitar lo que ya llega al maximo
    var sugQ = null, sugE = null, peor = 1;
    PDZPD_MET.forEach(function (m) {
        var o = pdzPDObjetivo(f, m.k, gVer);
        if (!o || !(o[0] > 0)) return;
        var ratio = totVer[m.k] / o[0];
        if (ratio < peor) { peor = ratio; sugQ = m.k; }
        if (!sugE && Math.round(totVer[m.k]) >= Math.round(o[1] * 0.9)) sugE = m.k;
    });
    var quiero = pdzPD.quiero === null ? (sugQ || 'td') : pdzPD.quiero;   // '' = nada en concreto
    var evitar = pdzPD.evitar === null ? (sugE && sugE !== quiero ? sugE : '') : pdzPD.evitar;
    if (evitar === quiero) evitar = '';
    // Filtro por sesion: solo los ejercicios medidos ese dia, con los datos de ESA sesion
    var sesSel = null;
    pdzPD.sesGps.forEach(function (sg) { if (sg.id === pdzPD.sesFiltro) sesSel = sg; });
    var filasB = pdzPD.banco.map(function (e) {
        var x = pdzPD.ritmo[e.id];
        if (!x) return null;
        var v = {}, minDef = null;
        if (sesSel) {
            var a = sesSel.ej[e.id];
            if (!a || !(a.min > 0)) return null;
            PDZPD_MET.forEach(function (m) { v[m.k] = a[m.k] / a.min * 10; });
            minDef = Math.round(a.min / a.n);
        } else {
            PDZPD_MET.forEach(function (m) { v[m.k] = m.ritmo(x) * 10; });
        }
        return { e: e, x: x, v: v, minDef: minDef };
    }).filter(function (r) { return r; });
    // "Aporta demasiado" de lo que se quiere evitar: 10 min dan mas del 15% del maximo del dia (sin objetivo: 1,5 x la mediana)
    var umbral = null;
    if (evitar) {
        var oEv = pdzPDObjetivo(f, evitar, gVer);
        if (oEv && oEv[1] > 0) umbral = oEv[1] * 0.15;
        else {
            var vals = filasB.map(function (r) { return r.v[evitar]; }).sort(function (a, b) { return a - b; });
            umbral = vals.length ? vals[Math.floor((vals.length - 1) / 2)] * 1.5 : 0;
        }
    }
    filasB.forEach(function (r) { r.alto = !!(evitar && umbral !== null && r.v[evitar] > umbral); });
    var porNom = function (a, b) { return norm(a.e.name).localeCompare(norm(b.e.name), 'es'); };
    var ord = pdzPD.orden;   // orden elegido pulsando una cabecera: manda sobre el de "Que aporte"
    if (ord) {
        var sg = ord.dir === 'asc' ? 1 : -1;
        if (ord.k === 'nombre') filasB.sort(function (a, b) { return sg * porNom(a, b); });
        else if (ord.k === 'ses') filasB.sort(function (a, b) { return sg * (pdzPDNum(a.x.n_sesiones) - pdzPDNum(b.x.n_sesiones)) || porNom(a, b); });
        else filasB.sort(function (a, b) { return sg * (a.v[ord.k] - b.v[ord.k]) || porNom(a, b); });
    }
    else if (quiero) filasB.sort(function (a, b) { return b.v[quiero] - a.v[quiero]; });
    else filasB.sort(porNom);
    var porNombre = filasB.filter(function (r) { return !nf || norm(r.e.name).indexOf(nf) !== -1 || norm(r.e.category).indexOf(nf) !== -1; });
    var visibles = porNombre.filter(function (r) { return pdzPD.verAltos || !r.alto; });
    var ocultos = porNombre.length - visibles.length;
    var nomDe = function (k) { var m = PDZPD_MET.filter(function (z) { return z.k === k; })[0]; return m ? m.lbl : ''; };

    var banco = '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;font-size:12px;color:#cbd5e1;margin-bottom:8px">' +
        '<span>Que aporte</span><select class="pdzpd-inp" onchange="pdzPDSetBusca(\'quiero\', this.value)"><option value=""' + (quiero ? '' : ' selected') + '>(nada en concreto)</option>' +
        PDZPD_MET.map(function (m) { return '<option value="' + m.k + '"' + (m.k === quiero ? ' selected' : '') + '>' + m.lbl + '</option>'; }).join('') + '</select>' +
        '<span>sin aportar</span><select class="pdzpd-inp" onchange="pdzPDSetBusca(\'evitar\', this.value)"><option value="">(nada en concreto)</option>' +
        PDZPD_MET.filter(function (m) { return m.k !== quiero; }).map(function (m) { return '<option value="' + m.k + '"' + (m.k === evitar ? ' selected' : '') + '>' + m.lbl + '</option>'; }).join('') + '</select>' +
        '<input type="text" class="pdzpd-inp" id="pdzpd-filtro" placeholder="Filtrar por nombre..." value="' + pdzPDEsc(pdzPD.filtro) + '" style="width:170px;margin-left:auto" onchange="pdzPDFiltrar(this.value)">' +
        '<select class="pdzpd-inp" style="max-width:230px" title="Ver solo los ejercicios medidos en una sesion, con los datos de esa sesion" onchange="pdzPDSetBusca(\'sesFiltro\', this.value)"><option value="">Sesion: todas</option>' +
        pdzPD.sesGps.map(function (sg) {
            var d = new Date(sg.fecha + 'T12:00:00');
            var lab = ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear() + (sg.nombres.length ? ' - ' + sg.nombres.join(' / ') : '');
            return '<option value="' + pdzPDEsc(sg.id) + '"' + (sesSel && sesSel.id === sg.id ? ' selected' : '') + '>' + pdzPDEsc(lab) + '</option>';
        }).join('') + '</select></div>';
    if (sesSel) banco += '<div style="font-size:11px;color:#38bdf8;margin-bottom:6px">Ejercicios medidos en esa sesion, con lo que dieron ESE dia (media por jugador). Para ver la media de todas las veces, elige "Sesion: todas".</div>';
    if (!pdzPD.banco.length) {
        banco += '<p style="color:#94a3b8;font-size:12px">Todavia no hay ejercicios del banco con datos GPS. Vincula actividades en las sesiones GPS de Preparacion Fisica para que aparezcan aqui.</p>';
    } else {
        // Cabeceras ordenables: una pulsacion ordena, otra invierte
        var fl = function (k) { return (ord && ord.k === k) ? (ord.dir === 'asc' ? ' &#8593;' : ' &#8595;') : ''; };
        var thO = function (k, txt, color, tit) {
            return '<th onclick="pdzPDOrdenar(\'' + k + '\')" title="' + tit + '" style="cursor:pointer;user-select:none' + (color ? ';color:' + color : '') + (ord && ord.k === k ? ';text-decoration:underline' : '') + '">' + txt + fl(k) + '</th>';
        };
        banco += '<table class="pdzpd-t"><thead><tr>' + thO('nombre', 'Ejercicio (aporte por cada 10 min)', '', 'Ordenar por nombre') +
            PDZPD_MET.map(function (m) { return thO(m.k, (m.k === quiero ? '&#9650; ' : (m.k === evitar ? '&#10005; ' : '')) + m.lbl, (m.k === quiero ? '#4ade80' : (m.k === evitar ? '#fca5a5' : '')), 'Ordenar de mayor a menor'); }).join('') +
            thO('ses', 'Ses.', '', 'Ordenar por veces medido') + '<th>Min</th><th>Parte</th><th></th></tr></thead><tbody>';
        visibles.forEach(function (r) {
            var e = r.e, x = r.x;
            banco += '<tr><td><b>' + pdzPDEsc(e.name) + '</b>' + (e.category ? ' <span style="color:#64748b;font-size:10px">' + pdzPDEsc(e.category) + '</span>' : '') + '</td>';
            PDZPD_MET.forEach(function (m) {
                var st = '';
                if (m.k === quiero) st = 'color:#4ade80;font-weight:700';
                else if (m.k === evitar) st = 'font-weight:600;color:' + (r.alto ? '#f87171' : '#86efac');
                banco += '<td style="' + st + '">' + pdzPDFmt(r.v[m.k], m.dec) + '</td>';
            });
            banco += '<td style="color:' + (x.n_sesiones >= 3 ? '#4ade80' : '#fbbf24') + '" title="Sesiones en las que se ha medido">' + x.n_sesiones + '</td>' +
                '<td><input type="number" min="1" max="180" class="pdzpd-inp" style="width:58px;text-align:right" id="pdzpd-min-' + e.id + '" value="' + (r.minDef || Math.round(pdzPDNum(x.min_medios)) || e.duration_min || 10) + '"></td>' +
                '<td><select class="pdzpd-inp" id="pdzpd-sec-' + e.id + '">' + optsSec + '</select></td>' +
                '<td><button class="pdzpd-btn" onclick="pdzPDAnadir(\'' + e.id + '\')">+ Anadir</button></td></tr>';
        });
        if (!visibles.length) banco += '<tr><td colspan="' + (PDZPD_MET.length + 5) + '" style="color:#64748b;text-align:center;padding:12px">Ningun ejercicio medido cumple esos filtros.</td></tr>';
        banco += '</tbody></table>';
        if (evitar && (ocultos > 0 || pdzPD.verAltos)) {
            banco += '<div style="font-size:11px;color:#94a3b8;margin-top:6px">' + (pdzPD.verAltos ? 'Mostrando tambien los que aportan mucho ' + nomDe(evitar) + ' (en rojo). ' : ocultos + ' ocultos por aportar mucho ' + nomDe(evitar) + '. ') +
                '<a href="#" onclick="pdzPDToggleAltos();return false" style="color:#38bdf8">' + (pdzPD.verAltos ? 'Ocultarlos' : 'Mostrarlos') + '</a></div>';
        }
    }

    ov.innerHTML = css + '<div class="pdzpd-modal">' + cab + kpis + aviso +
        '<div class="pdzpd-h">Ejercicios de la sesion</div><div style="overflow-x:auto">' + tabla + '</div>' +
        (typeof gpsBuscadorAbrirPlanDia === 'function' ? '<div class="pdzpd-h">Buscar ejercicios por cantidad</div><button class="pdzpd-btn" style="padding:9px 16px;font-size:13px" onclick="gpsBuscadorAbrirPlanDia()">Abrir el buscador por carga</button>' : '') + '<div class="pdzpd-h">Buscar en el banco por carga</div><div style="overflow-x:auto">' + banco + '</div>' +
        '<div style="font-size:10px;color:#64748b;margin-top:12px;line-height:1.5">Media por jugador: ritmo GPS medido del ejercicio x minutos. En la primera sesion tras el partido, "Quien lo hace" decide en que total cuenta cada ejercicio; lo que anadas viendo a los que compensan entra solo para ellos. Los cambios se guardan al momento en la sesion (la misma que ves en el Planificador). No tengas esa sesion abierta a la vez en el Planificador: si la guardas alli despues, pisaria lo anadido aqui.</div>' +
    '</div>';
}

function pdzPDVerGrupo(g) { pdzPD.grupoVer = (g === 'C') ? 'C' : 'J'; pdzPD.quiero = null; pdzPD.evitar = null; pdzPDRender(); }
async function pdzPDCambiarGrupo(col, i, valor) {
    var g = (valor === 'jugo' || valor === 'comp') ? valor : 'todos';
    await pdzPDEscribir(col, function (arr) {
        if (!pdzPDMismo(arr, col, i)) return null;
        var nuevo = Object.assign({}, arr[i]);
        if (g === 'todos') delete nuevo.grupo; else nuevo.grupo = g;
        arr[i] = nuevo;
        return arr;
    });
}
function pdzPDCambiarSesion(i) { pdzPD.idx = parseInt(i, 10) || 0; pdzPDRender(); }
function pdzPDFiltrar(v) { pdzPD.filtro = v || ''; pdzPDRender(); }
function pdzPDSetBusca(campo, valor) { pdzPD[campo] = valor; pdzPD.orden = null; if (campo === 'quiero' && pdzPD.evitar === valor) pdzPD.evitar = ''; pdzPDRender(); }
// Ordenar el banco pulsando una cabecera. Nombre: A-Z y luego Z-A. Numeros: mayor a menor y luego menor a mayor.
function pdzPDOrdenar(k) {
    var o = pdzPD.orden, primera = (k === 'nombre') ? 'asc' : 'desc';
    pdzPD.orden = (o && o.k === k) ? { k: k, dir: (o.dir === 'asc' ? 'desc' : 'asc') } : { k: k, dir: primera };
    pdzPDRender();
}
function pdzPDToggleAltos() { pdzPD.verAltos = !pdzPD.verAltos; pdzPDRender(); }

// ---------- Escritura en la sesion ----------
// Relee la columna de la sesion, aplica el cambio y guarda solo esa columna.
async function pdzPDEscribir(col, cambio) {
    if (pdzPD.ocupado) return false;
    var ses = pdzPD.sesiones[pdzPD.idx];
    if (!ses) return false;
    pdzPD.ocupado = true;
    try {
        var r = await supabaseClient.from('training_sessions').select('id, ' + col).eq('id', ses.id).single();
        if (r.error) throw r.error;
        var arr = pdzPDLista(r.data[col]).slice();
        var nuevo = cambio(arr);
        if (!nuevo) { pdzPD.ocupado = false; return false; }
        var payload = {}; payload[col] = nuevo;
        var u = await supabaseClient.from('training_sessions').update(payload).eq('id', ses.id);
        if (u.error) throw u.error;
        ses[col] = nuevo;
        pdzPD.sucio = true;
        pdzPD.ocupado = false;
        pdzPDRender();
        return true;
    } catch (e) {
        pdzPD.ocupado = false;
        console.error('[PlanDia] guardar:', e);
        pdzPDAviso('No se pudo guardar: ' + (e.message || e), 'error');
        return false;
    }
}

// Comprueba que el ejercicio en esa posicion sigue siendo el mismo que se ve en pantalla
function pdzPDMismo(arr, col, i) {
    var ses = pdzPD.sesiones[pdzPD.idx];
    var local = pdzPDLista(ses[col])[i], remoto = arr[i];
    if (!local || !remoto || String(local.id) !== String(remoto.id) || (local.titulo || '') !== (remoto.titulo || '')) {
        pdzPDAviso('La sesion ha cambiado desde que abriste esta ventana. Cierrala y vuelve a abrirla.', 'error');
        return false;
    }
    return true;
}

async function pdzPDAnadir(id) {
    var e = pdzPD.banco.filter(function (x) { return x.id === id; })[0];
    if (!e) return;
    var inpMin = document.getElementById('pdzpd-min-' + id), selSec = document.getElementById('pdzpd-sec-' + id);
    var min = parseInt(inpMin ? inpMin.value : '', 10);
    var col = selSec ? selSec.value : 'main_part';
    if (!(min > 0)) { pdzPDAviso('Pon los minutos del ejercicio', 'error'); return; }

    // Imagen en el mismo formato que usa el Planificador (PNG a partir de la miniatura)
    var imagen = '';
    try {
        var rt = await supabaseClient.from('custom_exercises').select('thumbnail_svg').eq('id', id).single();
        if (rt.data && rt.data.thumbnail_svg && typeof ejSvgToPng === 'function') imagen = await ejSvgToPng(rt.data.thumbnail_svg);
    } catch (eImg) { console.warn('[PlanDia] imagen:', eImg); }

    var nuevoEj = {
        id: e.id,
        titulo: e.name,
        duracion: min,
        imagen: imagen || '',
        objetivo: (e.objectives ? e.objectives + '\n\n' : '') + (e.description || ''),
        entrenador: '',
        equipo: '',
        jugadores: e.players_count || '',
        espacio: (e.field_width && e.field_length) ? e.field_width + 'x' + e.field_length + ' m' : '',
        tema: e.tema || e.category || '',
        material: e.materials || ''
    };
    if (pdzPDEsPost(pdzPD.fecha) && pdzPD.grupoVer === 'C') nuevoEj.grupo = 'comp';   // se anade viendo al grupo que compensa
    var ok = await pdzPDEscribir(col, function (arr) { arr.push(nuevoEj); return arr; });
    if (ok) pdzPDAviso('Ejercicio anadido a la sesion');
}

async function pdzPDCambiarMin(col, i, valor) {
    var min = parseInt(valor, 10);
    if (!(min > 0)) { pdzPDRender(); return; }
    await pdzPDEscribir(col, function (arr) {
        if (!pdzPDMismo(arr, col, i)) return null;
        arr[i] = Object.assign({}, arr[i], { duracion: min });
        return arr;
    });
}

async function pdzPDQuitar(col, i) {
    var ses = pdzPD.sesiones[pdzPD.idx];
    var ej = pdzPDLista(ses[col])[i];
    if (!ej) return;
    if (!confirm('Quitar "' + (ej.titulo || 'ejercicio') + '" de la sesion?')) return;
    await pdzPDEscribir(col, function (arr) {
        if (!pdzPDMismo(arr, col, i)) return null;
        arr.splice(i, 1);
        return arr;
    });
}

console.log('[PlanDia] pdz-plan-dia.js v6 cargado');
