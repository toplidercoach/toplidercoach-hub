// ========== GPS-COMPARADOR.JS (v1) - Comparador de cargas GPS ==========
// Sub-pestaña "Comparador" del Planificador. Compara microciclos, sesiones, partidos y jugadores
// con los datos GPS del club (media del equipo por sesión, filas TOTAL de cm_pf_gps_player_data).
//   - Microciclo: suma de las medias del equipo de sus entrenamientos con GPS (total) o esa suma
//     dividida entre las sesiones con GPS (por sesión). Si le falta GPS en alguna sesión, se avisa.
//   - Partido: media de los jugadores que jugaron 60 minutos o más (si hay al menos 5).
// Solo lee. No modifica ningún otro archivo. Necesita core.js (registrarSubTab) cargado antes.

var gpsCmp = { club: null, datos: null, cargando: false, error: '', modo: 'micro', dato: 'hsr', porSesion: false,
               base: {}, otros: {}, alcance: 'ent', grafico: null };

var GPSCMP_MET = [
    { k: 'td',     lbl: 'Distancia',        uni: 'm' },
    { k: 'hsr',    lbl: 'Alta velocidad',   uni: 'm' },
    { k: 'sprint', lbl: 'Sprint',           uni: 'm' },
    { k: 'accdec', lbl: 'Acel. + desacel.', uni: '' }
];
var GPSCMP_MODOS = [{ k: 'micro', lbl: 'Microciclos' }, { k: 'sesion', lbl: 'Sesiones' }, { k: 'partido', lbl: 'Partidos' }, { k: 'jugador', lbl: 'Jugadores' }];
var GPSCMP_MAX_OTROS = 4;
var GPSCMP_DIF = 15;          // % a partir del cual una diferencia se marca en ámbar
var GPSCMP_MIN_PARTIDO = 60;  // minutos para contar a un jugador en la media de un partido

function gpsCmpNum(v) { var n = parseFloat(v); return isNaN(n) ? 0 : n; }
function gpsCmpEsc(t) { return String(t === null || t === undefined ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function gpsCmpFmt(v) { return (v === null || v === undefined || isNaN(v)) ? '-' : String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
function gpsCmpMet(k) { return GPSCMP_MET.filter(function (m) { return m.k === k; })[0] || GPSCMP_MET[0]; }
function gpsCmpVal(v, k) { var m = gpsCmpMet(k); return gpsCmpFmt(v) + (m.uni ? ' ' + m.uni : ''); }
function gpsCmpFecha(iso) { var p = String(iso || '').substring(0, 10).split('-'); return p.length === 3 ? parseInt(p[2], 10) + '/' + parseInt(p[1], 10) : ''; }
function gpsCmpHoy() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function gpsCmpDif(x, base) { if (!(base > 0)) return null; return Math.round((x - base) / base * 100); }
function gpsCmpDifTxt(p) { return p === null ? '-' : (p > 0 ? '+' : '') + p + ' %'; }
function gpsCmpDifColor(p) { return (p !== null && Math.abs(p) >= GPSCMP_DIF) ? '#b45309' : '#475569'; }

// ---------- Carga de datos ----------
async function gpsCmpTodo(consulta) {      // lee todas las páginas (Supabase corta en 1000 filas)
    var todo = [], desde = 0, PAG = 1000;
    while (true) {
        var r = await consulta().range(desde, desde + PAG - 1);
        if (r.error) throw r.error;
        todo = todo.concat(r.data || []);
        if (!r.data || r.data.length < PAG) break;
        desde += PAG;
    }
    return todo;
}

async function gpsCmpCargar(forzar) {
    if (typeof clubId === 'undefined' || !clubId || typeof supabaseClient === 'undefined') { gpsCmp.error = 'Configura un club y una temporada activa en Mi Club.'; return; }
    if (gpsCmp.cargando) return;
    if (!forzar && gpsCmp.datos && gpsCmp.club === clubId) return;
    gpsCmp.cargando = true; gpsCmp.error = '';
    try {
        var sesGps = await gpsCmpTodo(function () { return supabaseClient.from('cm_pf_gps_sessions').select('id, session_date, session_type, title, opponent, archived').eq('club_id', clubId).order('session_date').order('id'); });
        var filas = await gpsCmpTodo(function () { return supabaseClient.from('cm_pf_gps_player_data').select('id, session_id, player_id, total_distance_m, hsr_distance_m, sprint_distance_m, accel_count, decel_count, duration_min, archived').eq('club_id', clubId).eq('segment_name', 'TOTAL').order('id'); });
        var rj = await supabaseClient.from('club_players').select('id, name').eq('club_id', clubId);
        if (rj.error) throw rj.error;
        var qp = supabaseClient.from('training_periods').select('id, name, date_start, date_end').eq('club_id', clubId).eq('type', 'micro');
        if (typeof seasonId !== 'undefined' && seasonId) qp = qp.eq('season_id', seasonId);
        var rp = await qp.order('date_start');
        if (rp.error) throw rp.error;
        var micros = rp.data || [];
        var desde = micros.length ? micros[0].date_start : '2000-01-01';
        var plan = await gpsCmpTodo(function () { return supabaseClient.from('training_sessions').select('id, name, session_date').eq('club_id', clubId).gte('session_date', desde).order('session_date').order('id'); });
        var rm = await supabaseClient.from('matches').select('match_date, opponent').eq('club_id', clubId);
        if (rm.error) throw rm.error;

        // Solo la temporada activa: sin esto, Sesiones, Partidos y Jugadores mezclaban temporadas
        if (typeof seasonId !== 'undefined' && seasonId) {
            var rt = await supabaseClient.from('seasons').select('start_date, end_date').eq('id', seasonId).maybeSingle();
            var temp = rt && rt.data;
            if (temp && (temp.start_date || temp.end_date)) {
                sesGps = sesGps.filter(function (s) { return (!temp.start_date || s.session_date >= temp.start_date) && (!temp.end_date || s.session_date <= temp.end_date); });
            }
        }

        var nombres = {};
        (rj.data || []).forEach(function (j) { nombres[j.id] = j.name; });
        var rival = {}, nombrePlan = {};
        (rm.data || []).forEach(function (m) { rival[m.match_date] = m.opponent; });
        plan.forEach(function (t) { if (!nombrePlan[t.session_date]) nombrePlan[t.session_date] = []; if (t.name) nombrePlan[t.session_date].push(t.name); });

        var porSesion = {};
        filas.forEach(function (f) {
            if (f.archived) return;
            if (!porSesion[f.session_id]) porSesion[f.session_id] = [];
            porSesion[f.session_id].push({ jug: f.player_id, min: gpsCmpNum(f.duration_min),
                td: gpsCmpNum(f.total_distance_m), hsr: gpsCmpNum(f.hsr_distance_m), sprint: gpsCmpNum(f.sprint_distance_m),
                accdec: gpsCmpNum(f.accel_count) + gpsCmpNum(f.decel_count) });
        });

        var sesiones = [];
        sesGps.forEach(function (s) {
            if (s.archived) return;
            var todos = porSesion[s.id] || [];
            if (!todos.length) return;
            var esPartido = String(s.session_type || '').toLowerCase() === 'match';
            var cuentan = todos, nota = '';
            if (esPartido) {
                var largos = todos.filter(function (j) { return j.min >= GPSCMP_MIN_PARTIDO; });
                if (largos.length >= 5) { cuentan = largos; nota = 'media de los ' + largos.length + ' que jugaron ' + GPSCMP_MIN_PARTIDO + ' min o más'; }
                else nota = 'media de los ' + todos.length + ' con GPS';
            }
            var media = {};
            GPSCMP_MET.forEach(function (m) { media[m.k] = cuentan.reduce(function (a, j) { return a + j[m.k]; }, 0) / cuentan.length; });
            var rv = s.opponent || rival[s.session_date] || '';
            var nom = esPartido ? ('Partido' + (rv ? ' · ' + rv : '')) : ((nombrePlan[s.session_date] || []).join(' / ') || s.title || 'Entrenamiento');
            sesiones.push({ id: String(s.id), fecha: s.session_date, partido: esPartido, nombre: nom, nota: nota, media: media, jug: todos, nJug: todos.length });
        });

        gpsCmp.datos = { sesiones: sesiones, micros: micros, plan: plan, nombres: nombres };
        gpsCmp.club = clubId;
        gpsCmp.base = {}; gpsCmp.otros = {};
    } catch (e) {
        console.error('[GpsComparador] cargar:', e);
        gpsCmp.error = 'No se pudieron leer los datos GPS: ' + (e.message || e);
    }
    gpsCmp.cargando = false;
}

// ---------- Unidades que se comparan (microciclos, sesiones o partidos) ----------
function gpsCmpUnidades(modo) {
    var D = gpsCmp.datos;
    if (!D) return [];
    var hacer = function (id, corto, nombre, fecha, ses, plan, nota, enCurso) {
        var v = {};
        GPSCMP_MET.forEach(function (m) { v[m.k] = ses.reduce(function (a, s) { return a + s.media[m.k]; }, 0); });
        return { id: id, corto: corto, nombre: nombre, fecha: fecha, ses: ses, n: ses.length, plan: plan, falta: plan !== null && ses.length < plan, nota: nota, enCurso: !!enCurso, v: v };
    };
    if (modo === 'micro') {
        var hoy = gpsCmpHoy();
        return D.micros.map(function (p) {
            var ses = D.sesiones.filter(function (s) { return !s.partido && s.fecha >= p.date_start && s.fecha <= p.date_end; });
            var plan = D.plan.filter(function (t) { return t.session_date >= p.date_start && t.session_date <= p.date_end; }).length;
            var num = String(p.name || '').match(/\d+/g);
            return hacer(String(p.id), num ? 'M' + num[num.length - 1] : String(p.name || '').substring(0, 6), p.name, p.date_start, ses, plan,
                gpsCmpFecha(p.date_start) + ' – ' + gpsCmpFecha(p.date_end), p.date_start <= hoy && p.date_end >= hoy);
        }).filter(function (u) { return u.n > 0; });
    }
    var esPartido = modo === 'partido';
    return D.sesiones.filter(function (s) { return s.partido === esPartido; }).map(function (s) {
        return hacer(s.id, gpsCmpFecha(s.fecha), s.nombre, s.fecha, [s], null, s.nota || (s.nJug + ' jugadores con GPS'), false);
    });
}
function gpsCmpValor(u, k) { return (gpsCmp.modo === 'micro' && gpsCmp.porSesion && u.n) ? u.v[k] / u.n : u.v[k]; }

// Selección por defecto: la más reciente como base y las dos anteriores para comparar
function gpsCmpSeleccion(unidades) {
    var modo = gpsCmp.modo;
    var ids = unidades.map(function (u) { return u.id; });
    var base = gpsCmp.base[modo];
    if (!base || ids.indexOf(base) === -1) {
        var actual = unidades.filter(function (u) { return u.enCurso; })[0] || unidades[unidades.length - 1];
        base = actual ? actual.id : null;
        gpsCmp.base[modo] = base;
        var i = ids.indexOf(base);
        gpsCmp.otros[modo] = ids.slice(Math.max(0, i - 2), i).reverse();
    }
    gpsCmp.otros[modo] = (gpsCmp.otros[modo] || []).filter(function (id) { return id !== base && ids.indexOf(id) !== -1; });
    var por = function (id) { return unidades.filter(function (u) { return u.id === id; })[0]; };
    return { base: por(base), otros: gpsCmp.otros[modo].map(por) };
}

// Valor de un jugador en una unidad: en microciclos, su media por sesión; en sesión o partido, lo que hizo
function gpsCmpJugadorEn(u, jugId, k) {
    var suma = 0, n = 0;
    u.ses.forEach(function (s) { s.jug.forEach(function (j) { if (j.jug === jugId) { suma += j[k]; n++; } }); });
    return n ? suma / n : null;
}

// ---------- Pintar ----------
function gpsCmpInit() {
    var root = document.getElementById('gps-comparador-root');
    if (!root) return;
    gpsCmpRender();
    gpsCmpCargar(false).then(gpsCmpRender);
}

function gpsCmpRender() {
    var root = document.getElementById('gps-comparador-root');
    if (!root) return;
    var css = '<style>' +
        '.gpscmp{max-width:1240px;margin:0 auto;padding:10px 0;color:#0f172a;font-family:inherit}' +
        '.gpscmp *{box-sizing:border-box}' +
        '.gpscmp-caja{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:16px 18px}' +
        '.gpscmp-seg{display:inline-flex;background:#e2e8f0;border-radius:8px;padding:3px;gap:2px}' +
        '.gpscmp-seg button{border:0;background:transparent;color:#334155;font-size:13px;padding:7px 12px;border-radius:6px;cursor:pointer;font-family:inherit}' +
        '.gpscmp-seg button.on{background:#fff;color:#0f172a;font-weight:600}' +
        '.gpscmp-btn{border:1px solid #94a3b8;background:#fff;color:#0f172a;font-size:13px;font-weight:600;padding:9px 14px;border-radius:8px;cursor:pointer;font-family:inherit}' +
        '.gpscmp-sel{height:36px;border:1px solid #94a3b8;border-radius:8px;padding:0 10px;font-size:13px;background:#fff;color:#0f172a;font-family:inherit;max-width:260px}' +
        '.gpscmp-lab{font-size:11px;font-weight:700;color:#475569;letter-spacing:.03em}' +
        '.gpscmp-t{width:100%;border-collapse:collapse;font-size:13px}' +
        '.gpscmp-t th{font-size:11px;font-weight:700;color:#475569;text-align:right;padding:6px 8px;border-bottom:1px solid #e2e8f0;white-space:nowrap}' +
        '.gpscmp-t td{text-align:right;padding:7px 8px;border-bottom:1px solid #f1f5f9;white-space:nowrap}' +
        '.gpscmp-t th:first-child,.gpscmp-t td:first-child{text-align:left;white-space:normal}' +
        '.gpscmp-fila{display:grid;grid-template-columns:24px minmax(46px,auto) 1fr 70px 108px;gap:8px;align-items:center;font-size:12px;min-height:27px;padding:2px 6px;border-radius:6px;cursor:pointer;border:0;background:transparent;width:100%;text-align:left;font-family:inherit;color:inherit}' +
        '.gpscmp-fila:hover{background:#f1f5f9}' +
        '@media (max-width:980px){.gpscmp-cols{grid-template-columns:1fr !important}}' +
        '</style>';

    var seg = function (lista, activo, fn) {
        return '<div class="gpscmp-seg">' + lista.map(function (x) { return '<button class="' + (x.k === activo ? 'on' : '') + '" onclick="' + fn + '(\'' + x.k + '\')">' + x.lbl + '</button>'; }).join('') + '</div>';
    };
    var cab = '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px"><div style="flex:1;min-width:240px">' +
        '<h2 style="margin:0;font-size:22px;font-weight:700;color:#0f172a">Comparador de cargas</h2>' +
        '<div style="font-size:13px;color:#475569;margin-top:3px">Datos GPS del club · media del equipo</div></div>' +
        '<button class="gpscmp-btn" onclick="gpsCmpActualizar()">Actualizar datos</button>' +
        '<button class="gpscmp-btn" onclick="gpsCmpExportarCSV()">Exportar a Excel</button>' +
        '<button class="gpscmp-btn" style="border:0;background:#6d28d9;color:#fff" onclick="gpsCmpExportarPDF()">Informe PDF</button></div>';
    var controles = '<div class="gpscmp-caja" style="display:flex;align-items:center;gap:18px;flex-wrap:wrap;padding:12px 16px;margin-bottom:14px">' +
        '<div style="display:flex;align-items:center;gap:8px"><span class="gpscmp-lab">COMPARAR</span>' + seg(GPSCMP_MODOS, gpsCmp.modo, 'gpsCmpSetModo') + '</div>' +
        '<div style="display:flex;align-items:center;gap:8px"><span class="gpscmp-lab">DATO</span>' + seg(GPSCMP_MET, gpsCmp.dato, 'gpsCmpSetDato') + '</div>' +
        (gpsCmp.modo === 'micro' ? '<div style="display:flex;align-items:center;gap:8px"><span class="gpscmp-lab">VER</span>' + seg([{ k: 'total', lbl: 'Total de la semana' }, { k: 'sesion', lbl: 'Por sesión' }], gpsCmp.porSesion ? 'sesion' : 'total', 'gpsCmpSetVer') + '</div>' : '') +
        '</div>';

    var cuerpo;
    if (gpsCmp.error) cuerpo = '<div class="gpscmp-caja" style="color:#b91c1c;font-size:13px">' + gpsCmpEsc(gpsCmp.error) + '</div>';
    else if (!gpsCmp.datos) cuerpo = '<div class="gpscmp-caja" style="color:#475569;font-size:13px">Cargando los datos GPS…</div>';
    else if (!gpsCmp.datos.sesiones.length) cuerpo = '<div class="gpscmp-caja" style="color:#475569;font-size:13px">Todavía no hay sesiones GPS importadas en este club.</div>';
    else cuerpo = gpsCmp.modo === 'jugador' ? gpsCmpHtmlJugadores() : gpsCmpHtmlUnidades();

    if (gpsCmp.grafico) { try { gpsCmp.grafico.destroy(); } catch (e) {} gpsCmp.grafico = null; }
    root.innerHTML = css + '<div class="gpscmp">' + cab + controles + cuerpo + '</div>';
    gpsCmpPintarGrafico();
}

function gpsCmpHtmlUnidades() {
    var modo = gpsCmp.modo, k = gpsCmp.dato, met = gpsCmpMet(k);
    var unidades = gpsCmpUnidades(modo);
    var palabra = { micro: ['microciclo', 'Microciclos'], sesion: ['entrenamiento', 'Entrenamientos'], partido: ['partido', 'Partidos'] }[modo];
    if (!unidades.length) return '<div class="gpscmp-caja" style="color:#475569;font-size:13px">' + (modo === 'micro' ? 'No hay microciclos con sesiones GPS. Crea los microciclos en Periodización.' : 'No hay ' + palabra[1].toLowerCase() + ' con GPS.') + '</div>';
    var S = gpsCmpSeleccion(unidades);
    var base = S.base, otros = S.otros;
    var idsOtros = otros.map(function (u) { return u.id; });

    // Ranking
    var orden = unidades.slice().sort(function (a, b) { return gpsCmpValor(b, k) - gpsCmpValor(a, k); });
    var max = gpsCmpValor(orden[0], k) || 1;
    var ranking = orden.map(function (u, i) {
        var esBase = u.id === base.id, elegido = idsOtros.indexOf(u.id) !== -1;
        var nota = u.enCurso ? 'en curso' : (modo === 'micro' ? (u.falta ? u.n + ' de ' + u.plan + ' con GPS' : u.n + (u.n === 1 ? ' sesión' : ' sesiones')) : u.nombre);
        var color = esBase ? '#6d28d9' : (elegido ? '#0f172a' : '#94a3b8');
        return '<button class="gpscmp-fila" title="' + gpsCmpEsc(u.nombre + (u.nota ? ' · ' + u.nota : '')) + (esBase ? '' : ' — pulsa para ' + (elegido ? 'quitarlo de' : 'añadirlo a') + ' la comparación') + '" onclick="gpsCmpAlternar(\'' + u.id + '\')">' +
            '<span style="color:#475569;text-align:right">' + (i + 1) + '</span><strong>' + gpsCmpEsc(u.corto) + '</strong>' +
            '<span style="height:12px;background:#e2e8f0;border-radius:4px;display:block"><span style="display:block;height:12px;width:' + Math.round(gpsCmpValor(u, k) / max * 100) + '%;background:' + color + ';border-radius:4px"></span></span>' +
            '<strong style="text-align:right">' + gpsCmpVal(gpsCmpValor(u, k), k) + '</strong>' +
            '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:' + (u.enCurso ? '#4c1d95' : (u.falta ? '#92400e' : '#475569')) + ';font-weight:' + (u.falta || u.enCurso ? 700 : 400) + '">' + gpsCmpEsc(nota) + '</span></button>';
    }).join('');
    var hayFaltas = modo === 'micro' && unidades.some(function (u) { return u.falta; });
    var cajaRanking = '<div class="gpscmp-caja" style="display:flex;flex-direction:column;gap:2px">' +
        '<div style="font-size:15px;font-weight:700">' + palabra[1] + ' ordenados por ' + met.lbl.toLowerCase() + '</div>' +
        '<div style="font-size:12px;color:#475569;margin-bottom:8px">' + (modo === 'micro' ? (gpsCmp.porSesion ? 'Media por sesión de entrenamiento con GPS.' : 'Suma de los entrenamientos de la semana.') : (modo === 'partido' ? 'Media de los jugadores que jugaron ' + GPSCMP_MIN_PARTIDO + ' min o más.' : 'Media del equipo en cada entrenamiento.')) + ' Pulsa una fila para compararla.</div>' +
        '<div style="max-height:560px;overflow-y:auto">' + ranking + '</div>' +
        (hayFaltas ? '<div style="font-size:11px;color:#92400e;margin-top:8px;line-height:1.45">En ámbar, semanas a las que les falta GPS en alguna sesión: su total sale bajo por eso, no porque se entrenara menos. Para compararlas, mira «Por sesión».</div>' : '') + '</div>';

    // Selector de base y de comparados
    var opt = function (sel) { return unidades.slice().reverse().map(function (u) { return '<option value="' + u.id + '"' + (u.id === sel ? ' selected' : '') + '>' + gpsCmpEsc(u.corto + (modo === 'micro' ? '' : ' · ' + u.nombre) + (u.enCurso ? ' (en curso)' : '')) + '</option>'; }).join(''); };
    var chips = otros.map(function (u) { return '<span style="display:inline-flex;align-items:center;gap:6px;background:#0f172a;color:#fff;border-radius:999px;padding:5px 6px 5px 11px;font-size:12px;font-weight:600">' + gpsCmpEsc(u.corto) + '<button onclick="gpsCmpAlternar(\'' + u.id + '\')" aria-label="Quitar ' + gpsCmpEsc(u.corto) + '" style="border:0;background:#334155;color:#fff;width:20px;height:20px;border-radius:50%;cursor:pointer;font-size:12px;line-height:1">×</button></span>'; }).join('');
    var libres = unidades.filter(function (u) { return u.id !== base.id && idsOtros.indexOf(u.id) === -1; });
    var selector = '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;font-size:13px">' +
        '<select class="gpscmp-sel" aria-label="Elegir la base" onchange="gpsCmpSetBase(this.value)" style="font-weight:700;border-color:#6d28d9;color:#4c1d95">' + opt(base.id) + '</select>' +
        '<span style="color:#475569">frente a</span>' + chips +
        (otros.length < GPSCMP_MAX_OTROS && libres.length ? '<select class="gpscmp-sel" aria-label="Añadir a la comparación" onchange="if(this.value)gpsCmpAlternar(this.value)"><option value="">+ Añadir…</option>' + libres.slice().reverse().map(function (u) { return '<option value="' + u.id + '">' + gpsCmpEsc(u.corto + (modo === 'micro' ? '' : ' · ' + u.nombre)) + '</option>'; }).join('') + '</select>' : '') + '</div>';

    // Tabla comparativa
    var etq = function (u) { return gpsCmpEsc(u.corto) + (modo === 'micro' ? ' · ' + u.n + ' ses.' : ''); };
    var thead = '<tr><th>DATO</th><th style="color:#4c1d95">' + etq(base) + '</th>' + otros.map(function (u) { return '<th>' + etq(u) + '</th><th>DIF.</th>'; }).join('') + '</tr>';
    var filaT = function (m, porSes) {
        var val = function (u) { return (porSes && u.n) ? u.v[m.k] / u.n : u.v[m.k]; };
        var b = val(base);
        return '<tr' + (porSes ? ' style="background:#f5f3ff"' : '') + '><td style="font-weight:600">' + m.lbl + (modo === 'micro' ? (porSes ? ' por sesión' : ' total') : '') + '</td><td style="font-weight:700;color:#4c1d95">' + gpsCmpVal(b, m.k) + '</td>' +
            otros.map(function (u) { var p = gpsCmpDif(b, val(u)); return '<td>' + gpsCmpVal(val(u), m.k) + '</td><td style="font-weight:700;color:' + gpsCmpDifColor(p) + '">' + gpsCmpDifTxt(p) + '</td>'; }).join('') + '</tr>';
    };
    var cuerpoT = GPSCMP_MET.map(function (m) { return filaT(m, false); }).join('') + (modo === 'micro' ? GPSCMP_MET.map(function (m) { return filaT(m, true); }).join('') : '');
    var avisoBase = base.falta ? '<div style="font-size:12px;color:#92400e;margin-top:8px">A ' + gpsCmpEsc(base.corto) + ' le falta GPS en ' + (base.plan - base.n) + ' de sus ' + base.plan + ' sesiones' + (base.enCurso ? ' (la semana sigue en curso)' : '') + '. Fíate de las filas «por sesión».</div>' : '';
    var cajaTabla = '<div class="gpscmp-caja"><div style="font-size:15px;font-weight:700;margin-bottom:10px">' + gpsCmpEsc(base.nombre) + (otros.length ? ' frente a ' + otros.map(function (u) { return gpsCmpEsc(u.corto); }).join(', ') : '') + '</div>' +
        selector + '<div style="overflow-x:auto"><table class="gpscmp-t"><thead>' + thead + '</thead><tbody>' + cuerpoT + '</tbody></table></div>' +
        (otros.length ? '<div style="font-size:11px;color:#475569;margin-top:8px">DIF. = cuánto más o menos hizo ' + gpsCmpEsc(base.corto) + ' que esa columna. En ámbar, diferencias del ' + GPSCMP_DIF + ' % o más.</div>' : '<div style="font-size:12px;color:#475569;margin-top:8px">Añade algo con lo que comparar: pulsa una fila del ranking o usa «+ Añadir».</div>') + avisoBase + '</div>';

    // Jugador a jugador
    var D = gpsCmp.datos, idsJug = {};
    base.ses.forEach(function (s) { s.jug.forEach(function (j) { idsJug[j.jug] = true; }); });
    var filasJ = Object.keys(idsJug).map(function (id) {
        var b = gpsCmpJugadorEn(base, id, k);
        var vs = otros.map(function (u) { return gpsCmpJugadorEn(u, id, k); });
        var con = vs.filter(function (x) { return x !== null; });
        var media = con.length ? con.reduce(function (a, x) { return a + x; }, 0) / con.length : null;
        return { nombre: D.nombres[id] || 'Jugador', b: b, vs: vs, p: media === null ? null : gpsCmpDif(b, media) };
    }).sort(function (a, b) { return b.b - a.b; });
    var cajaJug = '<div class="gpscmp-caja"><div style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin-bottom:10px"><span style="font-size:15px;font-weight:700">Jugador a jugador · ' + met.lbl.toLowerCase() + (modo === 'micro' ? ' por sesión' : '') + '</span>' +
        '<span style="font-size:12px;color:#475569">' + filasJ.length + ' jugadores con GPS en ' + gpsCmpEsc(base.corto) + '</span></div>' +
        '<div style="overflow-x:auto;max-height:420px;overflow-y:auto"><table class="gpscmp-t"><thead><tr><th>JUGADOR</th><th style="color:#4c1d95">' + gpsCmpEsc(base.corto) + '</th>' + otros.map(function (u) { return '<th>' + gpsCmpEsc(u.corto) + '</th>'; }).join('') + (otros.length ? '<th style="text-align:left">' + gpsCmpEsc(base.corto) + ' FRENTE AL RESTO</th>' : '') + '</tr></thead><tbody>' +
        filasJ.map(function (f) {
            var txt = f.p === null ? 'sin datos para comparar' : gpsCmpDifTxt(f.p) + (f.p <= -GPSCMP_DIF ? ' · por debajo' : (f.p >= GPSCMP_DIF ? ' · por encima' : ' · en su línea'));
            return '<tr><td style="font-weight:600">' + gpsCmpEsc(f.nombre) + '</td><td style="font-weight:700;color:#4c1d95">' + gpsCmpVal(f.b, k) + '</td>' +
                f.vs.map(function (x) { return '<td>' + (x === null ? '<span style="color:#94a3b8">sin GPS</span>' : gpsCmpVal(x, k)) + '</td>'; }).join('') +
                (otros.length ? '<td style="text-align:left;font-size:12px;font-weight:700;color:' + (f.p === null ? '#94a3b8' : (Math.abs(f.p) >= GPSCMP_DIF ? '#b45309' : '#15803d')) + '">' + txt + '</td>' : '') + '</tr>';
        }).join('') + '</tbody></table></div></div>';

    var cajaGraf = '<div class="gpscmp-caja"><div style="font-size:15px;font-weight:700;margin-bottom:8px">Evolución · ' + met.lbl.toLowerCase() + (modo === 'micro' && gpsCmp.porSesion ? ' por sesión' : '') + '</div>' +
        (modo === 'sesion' && unidades.length > 30 ? '<div style="font-size:12px;color:#475569;margin-bottom:6px">La gráfica enseña los 30 entrenamientos más recientes de ' + unidades.length + '.</div>' : '') +
        '<div style="position:relative;height:220px"><canvas id="gpscmp-grafico" role="img" aria-label="Evolución de ' + gpsCmpEsc(met.lbl.toLowerCase()) + ' por ' + palabra[0] + '"></canvas></div></div>';

    return '<div class="gpscmp-cols" style="display:grid;grid-template-columns:minmax(0,440px) minmax(0,1fr);gap:16px;align-items:start">' + cajaRanking +
        '<div style="display:flex;flex-direction:column;gap:16px;min-width:0">' + cajaTabla + cajaGraf + cajaJug + '</div></div>';
}

// Jugadores: quién hace más de cada dato, frente a la media del equipo
function gpsCmpFilasJugadores() {
    var D = gpsCmp.datos, k = gpsCmp.dato, alc = gpsCmp.alcance;
    var ses;
    if (alc === 'ent') ses = D.sesiones.filter(function (s) { return !s.partido; });
    else if (alc === 'par') ses = D.sesiones.filter(function (s) { return s.partido; });
    else { var u = gpsCmpUnidades('micro').filter(function (x) { return x.id === alc; })[0]; ses = u ? u.ses : []; }
    var acc = {};
    ses.forEach(function (s) {
        s.jug.forEach(function (j) {
            if (s.partido && j.min < GPSCMP_MIN_PARTIDO) return;
            if (!acc[j.jug]) acc[j.jug] = { suma: 0, n: 0 };
            // En partidos cada uno juega minutos distintos: se compara llevado a 90 minutos
            acc[j.jug].suma += (s.partido && j.min > 0) ? j[k] * 90 / j.min : j[k]; acc[j.jug].n++;
        });
    });
    var filas = Object.keys(acc).map(function (id) { return { nombre: D.nombres[id] || 'Jugador', n: acc[id].n, total: acc[id].suma, media: acc[id].suma / acc[id].n }; });
    var equipo = filas.length ? filas.reduce(function (a, f) { return a + f.media; }, 0) / filas.length : 0;
    filas.forEach(function (f) { f.p = gpsCmpDif(f.media, equipo); });
    filas.sort(function (a, b) { return b.media - a.media; });
    return { filas: filas, equipo: equipo, nSes: ses.length };
}
function gpsCmpHtmlJugadores() {
    var k = gpsCmp.dato, met = gpsCmpMet(k), R = gpsCmpFilasJugadores();
    var micros = gpsCmpUnidades('micro');
    var sel = '<select class="gpscmp-sel" aria-label="Qué sesiones cuentan" onchange="gpsCmpSetAlcance(this.value)">' +
        '<option value="ent"' + (gpsCmp.alcance === 'ent' ? ' selected' : '') + '>Todos los entrenamientos</option>' +
        '<option value="par"' + (gpsCmp.alcance === 'par' ? ' selected' : '') + '>Partidos (' + GPSCMP_MIN_PARTIDO + ' min o más, a 90 min)</option>' +
        micros.slice().reverse().map(function (u) { return '<option value="' + u.id + '"' + (gpsCmp.alcance === u.id ? ' selected' : '') + '>' + gpsCmpEsc(u.nombre) + '</option>'; }).join('') + '</select>';
    var max = R.filas.length ? R.filas[0].media || 1 : 1;
    var filas = R.filas.map(function (f, i) {
        var txt = gpsCmpDifTxt(f.p) + (f.p <= -GPSCMP_DIF ? ' · por debajo' : (f.p >= GPSCMP_DIF ? ' · por encima' : ' · en la media'));
        return '<tr><td style="color:#475569;width:30px">' + (i + 1) + '</td><td style="text-align:left;font-weight:600">' + gpsCmpEsc(f.nombre) + '</td>' +
            '<td style="width:34%"><span style="display:block;height:10px;background:#e2e8f0;border-radius:4px"><span style="display:block;height:10px;width:' + Math.round(f.media / max * 100) + '%;background:#6d28d9;border-radius:4px"></span></span></td>' +
            '<td style="font-weight:700">' + gpsCmpVal(f.media, k) + '</td><td>' + f.n + '</td><td>' + gpsCmpVal(f.total, k) + '</td>' +
            '<td style="text-align:left;font-size:12px;font-weight:700;color:' + (Math.abs(f.p || 0) >= GPSCMP_DIF ? '#b45309' : '#15803d') + '">' + txt + '</td></tr>';
    }).join('');
    return '<div class="gpscmp-caja"><div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:10px">' +
        '<span style="font-size:15px;font-weight:700;flex:1;min-width:220px">Jugadores ordenados por ' + met.lbl.toLowerCase() + '</span>' + sel + '</div>' +
        '<div style="font-size:12px;color:#475569;margin-bottom:8px">Media por sesión de cada jugador en ' + R.nSes + (R.nSes === 1 ? ' sesión' : ' sesiones') + ' con GPS' + (gpsCmp.alcance === 'par' ? ', con cada partido llevado a 90 minutos' : '') + '. Media del equipo: <strong>' + gpsCmpVal(R.equipo, k) + '</strong>. Ojo con los que tienen pocas sesiones.</div>' +
        (R.filas.length ? '<div style="overflow-x:auto"><table class="gpscmp-t"><thead><tr><th style="text-align:right">#</th><th style="text-align:left">JUGADOR</th><th></th><th>POR SESIÓN</th><th>SESIONES</th><th>TOTAL</th><th style="text-align:left">FRENTE AL EQUIPO</th></tr></thead><tbody>' + filas + '</tbody></table></div>'
                        : '<div style="color:#475569;font-size:13px">No hay datos GPS para lo elegido.</div>') + '</div>';
}

function gpsCmpPintarGrafico() {
    var lienzo = document.getElementById('gpscmp-grafico');
    if (!lienzo || typeof Chart === 'undefined' || gpsCmp.modo === 'jugador') return;
    var k = gpsCmp.dato, unidades = gpsCmpUnidades(gpsCmp.modo);
    if (gpsCmp.modo === 'sesion') unidades = unidades.slice(-30);
    var S = gpsCmpSeleccion(gpsCmpUnidades(gpsCmp.modo));
    var idsOtros = S.otros.map(function (u) { return u.id; });
    gpsCmp.grafico = new Chart(lienzo, {
        type: 'bar',
        data: { labels: unidades.map(function (u) { return u.corto; }),
                datasets: [{ data: unidades.map(function (u) { return Math.round(gpsCmpValor(u, k)); }),
                             backgroundColor: unidades.map(function (u) { return S.base && u.id === S.base.id ? '#6d28d9' : (idsOtros.indexOf(u.id) !== -1 ? '#0f172a' : (u.falta ? '#fcd34d' : '#cbd5e1')); }), borderRadius: 4 }] },
        options: { responsive: true, maintainAspectRatio: false, animation: false,
                   plugins: { legend: { display: false }, tooltip: { callbacks: { title: function (it) { var u = unidades[it[0].dataIndex]; return u.nombre + (u.falta ? ' (GPS incompleto)' : ''); }, label: function (it) { return gpsCmpVal(it.parsed.y, k); } } } },
                   scales: { y: { beginAtZero: true, ticks: { color: '#475569', callback: function (v) { return gpsCmpFmt(v); } }, grid: { color: '#e2e8f0' } }, x: { ticks: { color: '#475569', maxRotation: 60 }, grid: { display: false } } } }
    });
}

// ---------- Acciones ----------
function gpsCmpSetModo(m) { gpsCmp.modo = m; gpsCmpRender(); }
function gpsCmpSetDato(k) { gpsCmp.dato = k; gpsCmpRender(); }
function gpsCmpSetVer(v) { gpsCmp.porSesion = v === 'sesion'; gpsCmpRender(); }
function gpsCmpSetAlcance(v) { gpsCmp.alcance = v; gpsCmpRender(); }
function gpsCmpSetBase(id) {
    gpsCmp.base[gpsCmp.modo] = id;
    gpsCmp.otros[gpsCmp.modo] = (gpsCmp.otros[gpsCmp.modo] || []).filter(function (x) { return x !== id; });
    gpsCmpRender();
}
function gpsCmpAlternar(id) {
    var modo = gpsCmp.modo;
    if (id === gpsCmp.base[modo]) return;
    var l = gpsCmp.otros[modo] || [];
    var i = l.indexOf(id);
    if (i !== -1) l.splice(i, 1);
    else if (l.length >= GPSCMP_MAX_OTROS) { if (typeof showToast === 'function') showToast('Como mucho ' + GPSCMP_MAX_OTROS + ' a la vez. Quita uno primero.', 'warning'); return; }
    else l.push(id);
    gpsCmp.otros[modo] = l;
    gpsCmpRender();
}
function gpsCmpActualizar() { gpsCmp.datos = null; gpsCmpRender(); gpsCmpCargar(true).then(gpsCmpRender); }

// ---------- Exportar ----------
// Devuelve las tablas de lo que hay en pantalla: [{ titulo, cabecera:[], filas:[[]] }]
function gpsCmpTablas() {
    if (!gpsCmp.datos) return [];
    var k = gpsCmp.dato, met = gpsCmpMet(k), modo = gpsCmp.modo, uni = met.uni ? ' (' + met.uni + ')' : '';
    if (modo === 'jugador') {
        var R = gpsCmpFilasJugadores();
        return [{ titulo: 'Jugadores por ' + met.lbl.toLowerCase(), cabecera: ['Jugador', 'Por sesión' + uni, 'Sesiones', 'Total' + uni, '% frente al equipo'],
                  filas: R.filas.map(function (f) { return [f.nombre, Math.round(f.media), f.n, Math.round(f.total), f.p === null ? '' : f.p]; }) }];
    }
    var unidades = gpsCmpUnidades(modo);
    if (!unidades.length) return [];
    var S = gpsCmpSeleccion(unidades), base = S.base, otros = S.otros, cols = [base].concat(otros);
    var tablas = [];
    var orden = unidades.slice().sort(function (a, b) { return gpsCmpValor(b, k) - gpsCmpValor(a, k); });
    tablas.push({ titulo: 'Ranking por ' + met.lbl.toLowerCase() + (modo === 'micro' ? (gpsCmp.porSesion ? ' (por sesión)' : ' (total de la semana)') : ''),
        cabecera: ['#', modo === 'micro' ? 'Microciclo' : (modo === 'partido' ? 'Partido' : 'Sesión'), 'Fecha', met.lbl + uni, 'Sesiones con GPS', 'Sesiones planificadas'],
        filas: orden.map(function (u, i) { return [i + 1, u.nombre, u.fecha, Math.round(gpsCmpValor(u, k)), u.n, u.plan === null ? '' : u.plan]; }) });
    var filasC = [];
    GPSCMP_MET.forEach(function (m) { filasC.push([m.lbl + (modo === 'micro' ? ' total' : '') + (m.uni ? ' (' + m.uni + ')' : '')].concat(cols.map(function (u) { return Math.round(u.v[m.k]); }))); });
    if (modo === 'micro') GPSCMP_MET.forEach(function (m) { filasC.push([m.lbl + ' por sesión' + (m.uni ? ' (' + m.uni + ')' : '')].concat(cols.map(function (u) { return Math.round(u.v[m.k] / u.n); }))); });
    // Con las diferencias en % (la base frente a cada columna), igual que en pantalla
    var cabC = ['Dato', base.corto + (modo === 'micro' ? ' (' + base.n + ' ses.)' : ' ' + base.nombre)];
    otros.forEach(function (u) { cabC.push(u.corto + (modo === 'micro' ? ' (' + u.n + ' ses.)' : ' ' + u.nombre)); cabC.push('Dif. %'); });
    filasC = filasC.map(function (f) {
        var out = [f[0], f[1]];
        for (var i = 2; i < f.length; i++) { var p = gpsCmpDif(f[1], f[i]); out.push(f[i]); out.push(p === null ? '' : gpsCmpDifTxt(p)); }
        return out;
    });
    tablas.push({ titulo: 'Comparación', cabecera: cabC, filas: filasC });
    var ids = {};
    base.ses.forEach(function (s) { s.jug.forEach(function (j) { ids[j.jug] = true; }); });
    tablas.push({ titulo: 'Jugador a jugador · ' + met.lbl.toLowerCase() + (modo === 'micro' ? ' por sesión' : ''), cabecera: ['Jugador'].concat(cols.map(function (u) { return u.corto; })),
        filas: Object.keys(ids).map(function (id) { return [gpsCmp.datos.nombres[id] || 'Jugador'].concat(cols.map(function (u) { var x = gpsCmpJugadorEn(u, id, k); return x === null ? '' : Math.round(x); })); })
                 .sort(function (a, b) { return (b[1] || 0) - (a[1] || 0); }) });
    return tablas;
}

function gpsCmpExportarCSV() {
    var tablas = gpsCmpTablas();
    if (!tablas.length) { if (typeof showToast === 'function') showToast('No hay datos que exportar', 'warning'); return; }
    var celda = function (v) { var s = String(v === null || v === undefined ? '' : v); return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    var lineas = [];
    tablas.forEach(function (t) {
        lineas.push(celda(t.titulo)); lineas.push(t.cabecera.map(celda).join(';'));
        t.filas.forEach(function (f) { lineas.push(f.map(celda).join(';')); });
        lineas.push('');
    });
    var blob = new Blob(['﻿' + lineas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'comparador-cargas-' + gpsCmpHoy() + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
}

function gpsCmpExportarPDF() {
    var tablas = gpsCmpTablas();
    if (!tablas.length || typeof jspdf === 'undefined') { if (typeof showToast === 'function') showToast('No hay datos que exportar', 'warning'); return; }
    var doc = new jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    var modoLbl = GPSCMP_MODOS.filter(function (m) { return m.k === gpsCmp.modo; })[0].lbl;
    doc.setFillColor(109, 40, 217); doc.rect(0, 0, 297, 16, 'F');
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(13);
    var equipoNom = (typeof clubData !== 'undefined' && clubData && clubData.name) ? clubData.name + ' · ' : '';
    doc.text(equipoNom + 'Comparador de cargas · ' + modoLbl + ' · ' + gpsCmpMet(gpsCmp.dato).lbl, 10, 10.5);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
    doc.text(gpsCmpFecha(gpsCmpHoy()) + '/' + gpsCmpHoy().substring(0, 4), 287, 10.5, { align: 'right' });
    var y = 22;
    var lienzo = document.getElementById('gpscmp-grafico');
    if (lienzo && gpsCmp.modo !== 'jugador') { try { doc.addImage(lienzo.toDataURL('image/png'), 'PNG', 10, y, 277, 55); y += 60; } catch (e) {} }
    tablas.forEach(function (t) {
        if (y > 175) { doc.addPage(); y = 14; }
        doc.setTextColor(30, 41, 59); doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
        doc.text(t.titulo, 10, y + 4);
        if (typeof doc.autoTable === 'function') {
            doc.autoTable({ startY: y + 7, head: [t.cabecera], body: t.filas.map(function (f) { return f.map(function (c) { return typeof c === 'number' ? gpsCmpFmt(c) : String(c); }); }),
                styles: { fontSize: 8, textColor: [30, 41, 59], cellPadding: 1.6 }, headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] }, margin: { left: 10, right: 10 } });
            y = doc.lastAutoTable.finalY + 8;
        } else {
            doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
            [t.cabecera].concat(t.filas).forEach(function (f) { y += 5; if (y > 200) { doc.addPage(); y = 14; } doc.text(f.join('   '), 10, y + 4); });
            y += 10;
        }
    });
    doc.save('comparador-cargas-' + gpsCmpHoy() + '.pdf');
}

if (typeof registrarSubTab === 'function') registrarSubTab('planificador', 'comparador', gpsCmpInit);
else console.warn('[GpsComparador] registrarSubTab no encontrada: carga este archivo después de core.js');
console.log('[GpsComparador] gps-comparador.js v1 cargado');
