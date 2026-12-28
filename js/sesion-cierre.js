// ========== SESION-CIERRE.JS (v2) - "La sesion, lista para el campo": repaso de la sesion, PDF, enlace y siguientes pasos ==========
// Se abre sola al guardar una sesion NUEVA, y con el boton de PDF (barra de "Crear sesion" y tarjetas de "Mis Sesiones").
// El enlace: training_sessions.share_token (lo pone y lo quita esta pantalla) + pagina publica sesion.html, que lee la
// sesion con la funcion de Supabase fn_sesion_compartida(token). El enlace ensena siempre la sesion tal como esta guardada.
// La pantalla esta completa sin GPS. Si el club tiene ritmos GPS medidos de sus ejercicios, se anade la curva de carga.
var sesCierre = { id: null, ses: null, formato: 'titulos', hojaEj: false, recien: false, cats: null, plantilla: null, habitual: null, jug: false };
// El enlace puede incluir los jugadores de la sesion y los equipos de cada tarea (training_sessions.share_jugadores).
// El interruptor recuerda en este navegador lo ultimo que se eligio.
function sesCierreJugPref() { try { return localStorage.getItem('tlc_compartir_jugadores') === '1'; } catch (e) { return false; } }
var SESCIERRE_BLOQUES = [['pre_field_work', 'Previo', '#8b5cf6'], ['warm_up', 'Calentamiento', '#f97316'], ['main_part', 'Principal', '#6d28d9'], ['cool_down', 'Vuelta a la calma', '#15803d'], ['post_field_work', 'Post campo', '#0369a1'], ['gk_work', 'Porteros', '#b45309']];

function sesCierreEsc(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function sesCierreToken() {
    var b = new Uint8Array(18), abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789', t = '';
    (window.crypto || window.msCrypto).getRandomValues(b);
    for (var i = 0; i < b.length; i++) t += abc[b[i] % abc.length];
    return t;
}
function sesCierreUrl(token) { return new URL('sesion.html', window.location.href).href + '?s=' + token; }
function sesCierreFecha(s) {
    if (!s || !s.session_date) return '';
    var d = new Date(s.session_date + 'T12:00:00');
    var t = d.toLocaleDateString('es-ES', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }).replace(',', '');
    return t + (s.session_time ? ' · ' + String(s.session_time).substring(0, 5) : '');
}
function sesCierreNum(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
function sesCierreMin(t) { return Math.max(0, Math.round(parseFloat(t && t.duracion) || 0)); }

function sesCierreCss() {
    if (document.getElementById('ses-cierre-css')) return;
    var st = document.createElement('style');
    st.id = 'ses-cierre-css';
    st.textContent =
        '#ses-cierre{position:fixed;inset:0;background:#f1f5f9;z-index:10040;overflow:auto;color:#0f172a;font-size:14px}' +
        '#ses-cierre *{box-sizing:border-box}' +
        '.sc9{max-width:1240px;margin:0 auto;padding:24px 28px 36px;display:flex;flex-direction:column;gap:16px}' +
        '.sc9-cab{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:12px 24px}' +
        '.sc9-cab h2{margin:0;font-size:26px;line-height:1.15;color:#0f172a}.sc9-cab p{margin:4px 0 0;color:#475569;font-size:15px}' +
        '.sc9-acc{display:flex;flex-wrap:wrap;gap:10px}' +
        '.sc9-btn{min-height:44px;padding:0 16px;border-radius:8px;border:1px solid #6d28d9;background:#fff;color:#6d28d9;font-size:14px;font-weight:600;cursor:pointer;font-family:inherit;white-space:nowrap}' +
        '.sc9-btn.p{background:#6d28d9;color:#fff}.sc9-btn:disabled{opacity:.6;cursor:default}' +
        '.sc9-sec{background:#fff;border-radius:10px;padding:20px 22px;display:flex;flex-direction:column;gap:12px;min-width:0}' +
        '.sc9-tit{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:6px 24px}' +
        '.sc9-tit h3{margin:0;font-size:17px;color:#0f172a}.sc9-tit h4{margin:0;font-size:15px;color:#0f172a}.sc9-tit span{color:#475569;font-size:14px;font-variant-numeric:tabular-nums}' +
        '.sc9-scroll{overflow-x:auto}.sc9-ancho{min-width:760px}' +
        '.sc9-cinta{display:flex;gap:2px}' +
        '.sc9-t{min-width:0;height:88px;padding:7px 8px 8px;background:#f1f5f9;border-top:5px solid #6d28d9;border-radius:3px;display:flex;flex-direction:column;justify-content:space-between;overflow:hidden}' +
        '.sc9-t b{font-size:12.5px;font-weight:600;line-height:1.2;color:#0f172a;overflow:hidden;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical}' +
        '.sc9-t span{font-size:12px;color:#334155;white-space:nowrap;font-variant-numeric:tabular-nums}' +
        '.sc9-curva{position:relative;height:150px;margin-top:6px}.sc9-curva svg{position:absolute;inset:0;width:100%;height:100%}' +
        '.sc9-curva div{position:absolute;font-size:12.5px;background:#fff;font-variant-numeric:tabular-nums;white-space:nowrap}' +
        '.sc9-nota{font-size:13.5px;line-height:1.5;color:#334155;margin:0;max-width:860px}' +
        '.sc9-rep{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:6px 28px;border-top:1px solid #e2e8f0;padding-top:12px}' +
        '.sc9-rep div{display:flex;align-items:center;gap:10px;min-height:26px}.sc9-rep span{flex:0 0 140px;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
        '.sc9-rep i{flex:1;height:12px;background:#e2e8f0;border-radius:2px;overflow:hidden;display:block}.sc9-rep i u{display:block;height:12px;background:#6d28d9}' +
        '.sc9-rep b{flex:0 0 44px;text-align:right;font-size:14px;font-variant-numeric:tabular-nums}' +
        '.sc9-rev{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px}' +
        '.sc9-r{border:1px solid #cbd5e1;border-left:6px solid #15803d;border-radius:6px;padding:11px 14px;display:flex;flex-direction:column;gap:5px}' +
        '.sc9-r div{display:flex;align-items:baseline;justify-content:space-between;gap:8px}.sc9-r b{font-size:15px}.sc9-r em{font-style:normal;font-size:12.5px;font-weight:700;color:#15803d}' +
        '.sc9-r p{margin:0;font-size:14px;line-height:1.45;color:#334155;font-variant-numeric:tabular-nums}' +
        '.sc9-r.aviso{border-left-color:#92400e}.sc9-r.aviso em{color:#92400e}.sc9-r.rev{border-left-color:#b91c1c}.sc9-r.rev em{color:#b91c1c}' +
        '.sc9-ent{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px}' +
        '.sc9-fila{display:flex;gap:16px;align-items:flex-start}' +
        '.sc9-hoja{flex:0 0 128px;height:180px;background:#fff;border:1px solid #94a3b8;box-shadow:3px 3px 0 #cbd5e1;padding:9px;display:flex;flex-direction:column;gap:6px}' +
        '.sc9-hoja > i{display:block;height:7px;width:70%;background:#0f172a}.sc9-hoja > div{flex:1;display:flex;gap:5px;min-height:0}' +
        '.sc9-hoja > div > span{flex:1;display:flex;flex-direction:column;gap:3px;min-width:0}.sc9-hoja u{display:block;height:5px;width:80%;background:#64748b}.sc9-hoja s{display:block;flex:1;background:#86c79a;border:1px solid #2f7d4a}' +
        '.sc9-ops{flex:1;min-width:0;display:flex;flex-direction:column;gap:5px}' +
        '.sc9-f{min-height:44px;padding:0 12px;border-radius:8px;border:1px solid #94a3b8;background:#fff;color:#0f172a;font-size:14px;font-weight:500;text-align:left;cursor:pointer;font-family:inherit}' +
        '.sc9-f.on{border:2px solid #6d28d9;background:#f5f3ff;font-weight:700}' +
        '.sc9-chk{display:flex;align-items:center;gap:8px;font-size:13.5px;color:#334155;min-height:36px;cursor:pointer}' +
        '.sc9-sw{display:flex;align-items:center;gap:10px;min-height:44px;padding:0;border:0;background:none;color:#0f172a;font-size:14px;font-weight:600;cursor:pointer;font-family:inherit}' +
        '.sc9-sw i{width:44px;height:26px;border-radius:13px;background:#64748b;display:flex;align-items:center;padding:3px}.sc9-sw i u{width:20px;height:20px;border-radius:50%;background:#fff;display:block}' +
        '.sc9-sw.on i{background:#6d28d9;justify-content:flex-end}' +
        '.sc9-movil{flex:0 0 100px;height:180px;border:3px solid #0f172a;border-radius:16px;padding:12px 8px 8px;display:flex;flex-direction:column;gap:6px;background:#fff}' +
        '.sc9-movil.off{opacity:.4}.sc9-movil i{display:block;height:7px;width:60%;background:#0f172a}.sc9-movil s{display:block;height:38px;background:#86c79a;border:1px solid #2f7d4a}.sc9-movil u{display:block;height:5px;width:80%;background:#64748b}' +
        '.sc9-url{width:100%;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:9px 11px;font-size:12.5px;color:#334155;font-family:inherit}' +
        '.sc9-txt{margin:0;font-size:14px;line-height:1.45;color:#334155}' +
        '.sc9-ir{display:flex;align-items:center;gap:12px;min-height:58px;padding:6px 2px;background:none;border:0;border-top:1px solid #e2e8f0;text-align:left;color:#0f172a;cursor:pointer;font-family:inherit;width:100%}' +
        '.sc9-ir span{flex:1;min-width:0}.sc9-ir b{display:block;font-size:15px;font-weight:600}.sc9-ir small{display:block;font-size:13px;color:#475569;margin-top:2px}' +
        '@media (max-width:640px){.sc9{padding:16px 14px 28px}.sc9-cab h2{font-size:21px}}';
    document.head.appendChild(st);
}

function sesCierreCerrar() { var ov = document.getElementById('ses-cierre'); if (ov) ov.remove(); }

// id de la sesion; recien = true cuando se acaba de guardar una sesion nueva
async function sesCierreAbrir(id, recien) {
    if (!id || typeof supabaseClient === 'undefined') return;
    sesCierreCss();
    sesCierreCerrar();
    sesCierre.id = id; sesCierre.recien = !!recien; sesCierre.ses = null; sesCierre.formato = 'titulos'; sesCierre.hojaEj = false;
    sesCierre.cats = null; sesCierre.plantilla = null; sesCierre.habitual = null; sesCierre.jug = sesCierreJugPref();
    var ov = document.createElement('div');
    ov.id = 'ses-cierre';
    ov.innerHTML = '<div class="sc9"><div class="sc9-cab"><div><h2>Cargando la sesión...</h2></div><div class="sc9-acc"><button type="button" class="sc9-btn" onclick="sesCierreCerrar()">Cerrar</button></div></div></div>';
    document.body.appendChild(ov);
    try {
        var r = await supabaseClient.from('training_sessions')
            .select('id, name, session_date, session_time, match_day, share_token, share_jugadores, season_id, team_id, pre_field_work, warm_up, main_part, cool_down, post_field_work, gk_work')
            .eq('id', id).single();
        if (r.error || !r.data) throw (r.error || new Error('sin datos'));
        if (sesCierre.id !== id || !document.getElementById('ses-cierre')) return;
        sesCierre.ses = r.data;
        if (r.data.share_token) sesCierre.jug = !!r.data.share_jugadores;
        sesCierrePintar();
        sesCierreCargarExtras(id);
    } catch (e) {
        console.error('[SesCierre] abrir:', e);
        sesCierreCerrar();
        if (typeof showToast === 'function') showToast('No se pudo abrir la sesión', 'error');
    }
}

// Tareas de campo de la sesion, en orden, con su minuto de inicio (porteros va en paralelo y no entra)
function sesCierreTareas(s) {
    var out = [], t0 = 0;
    SESCIERRE_BLOQUES.forEach(function (b) {
        if (b[0] === 'gk_work') return;
        (Array.isArray(s[b[0]]) ? s[b[0]] : []).forEach(function (t) {
            var min = sesCierreMin(t);
            t0 += tlcPausa(t); // la pausa que la separa de la tarea anterior
            out.push({ t: t, min: min, ini: t0, color: b[2], libre: t.tipo === 'libre' });
            t0 += min;
        });
    });
    return out;
}

// Datos de apoyo: categoria de los ejercicios, estado de la plantilla y duracion habitual de las sesiones del mismo dia.
// Cada uno es opcional: si falla, la pantalla se queda sin ese dato y nada mas.
async function sesCierreCargarExtras(id) {
    var s = sesCierre.ses;
    if (!s || typeof clubId === 'undefined' || !clubId) return;
    var vigente = function () { return sesCierre.id === id && !!document.getElementById('ses-cierre'); };
    var esUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    var ids = [];
    sesCierreTareas(s).forEach(function (x) { var i = x.t && x.t.id; if (i && esUuid.test(String(i)) && ids.indexOf(String(i)) === -1) ids.push(String(i)); });
    var pCats = ids.length ? supabaseClient.from('custom_exercises').select('id, category').in('id', ids).then(function (r) {
        if (r.error || !vigente()) return;
        var m = {};
        (r.data || []).forEach(function (e) { var c = String(e.category || '').split(',')[0].trim(); if (c) m[e.id] = c; });
        sesCierre.cats = m;
    }) : Promise.resolve();
    var temp = s.season_id || (typeof seasonId !== 'undefined' ? seasonId : null); var qPlant = temp ? supabaseClient.from('season_players').select('player_id, players(status)').eq('season_id', temp) : null; if (qPlant && s.team_id) qPlant = qPlant.or('team_id.eq.' + s.team_id + ',team_id.is.null'); else if (qPlant && typeof cmAplicarFiltroEquipo === 'function') qPlant = cmAplicarFiltroEquipo(qPlant); var pPlant = !qPlant ? Promise.resolve() : qPlant.then(function (r) {
        if (r.error || !vigente()) return;
        var c = { disp: 0, les: 0, sanc: 0 };
        (r.data || []).forEach(function (f) { var p = f.players; if (!p) return; if (p.status === 'injured') c.les++; else if (p.status === 'suspended') c.sanc++; else if (p.status !== 'baja') c.disp++; });
        if (c.disp + c.les + c.sanc > 0) sesCierre.plantilla = c;
    });
    var pHab = s.match_day ? supabaseClient.from('training_sessions_lista')
        .select('id, session_date, pre_field_work, warm_up, main_part, cool_down, post_field_work')
        .eq('club_id', clubId).eq(s.season_id ? 'season_id' : 'club_id', s.season_id || clubId).eq('match_day', s.match_day).neq('id', id).order('session_date', { ascending: false }).limit(12).then(function (r) {
            if (r.error || !vigente()) return;
            var tot = [];
            (r.data || []).forEach(function (o) {
                var m = 0;
                sesCierreTareas(o).forEach(function (x) { m = Math.max(m, x.ini + x.min); });
                if (m > 0) tot.push(m);
            });
            if (tot.length >= 3) sesCierre.habitual = { media: Math.round(tot.reduce(function (a, b) { return a + b; }, 0) / tot.length), n: tot.length };
        }) : Promise.resolve();
    try { await Promise.all([pCats, pPlant, pHab].map(function (p) { return Promise.resolve(p).catch(function (e) { console.warn('[SesCierre] dato de apoyo:', e); }); })); } catch (e) { /* opcional */ }
    if (vigente()) sesCierrePintar();
}

// Ritmo GPS medido de un ejercicio (m/min por jugador) o null. Solo hay dato si el club mide con GPS.
function sesCierreRitmo(t) {
    try {
        if (!t || t.tipo === 'libre' || typeof planGps === 'undefined' || !planGps || !planGps.mapa) return null;
        var r = planGps.mapa[t.id];
        var td = r ? parseFloat(r.td_min) : NaN;
        return isNaN(td) ? null : td;
    } catch (e) { return null; }
}
// Objetivo de distancia del dia [min, max]: solo se conoce si la sesion es la que esta abierta en el editor
function sesCierreObjetivo() {
    try {
        if (typeof sesionEditandoId === 'undefined' || sesionEditandoId !== sesCierre.id || typeof planGps === 'undefined') return null;
        var manual = parseFloat(planGps.obj && planGps.obj.td);
        if (!isNaN(manual) && manual > 0) return [manual * 0.9, manual * 1.1];
        var m = (typeof PLANGPS_MET !== 'undefined') ? PLANGPS_MET.filter(function (x) { return x.k === 'td'; })[0] : null;
        var fecha = (typeof planGpsFechaSesion === 'function') ? planGpsFechaSesion() : '';
        var clave = (fecha && typeof clubId !== 'undefined' && clubId) ? clubId + '|' + fecha : '';
        var auto = (planGps.autoClave === clave) ? planGps.auto : null;
        if (auto && auto.rangos && m && m.kObj && auto.rangos[m.kObj]) return auto.rangos[m.kObj];
    } catch (e) { /* sin objetivo */ }
    return null;
}

// Curva de la distancia acumulada por jugador a lo largo de la sesion. Devuelve '' si no hay ningun ejercicio medido.
function sesCierreCurva(tareas, total) {
    var acum = 0, hay = false, sinMedir = 0, pts = [[0, 0, true]];
    tareas.forEach(function (x) {
        var td = sesCierreRitmo(x.t);
        if (td !== null) { hay = true; acum += td * x.min; }
        else if (!x.libre && x.min > 0) sinMedir++;
        pts.push([x.ini + x.min, acum, td !== null || x.libre]);
    });
    if (!hay || total <= 0) return { html: '', metros: 0, sinMedir: 0, obj: null, cruce: null };
    var obj = sesCierreObjetivo();
    var tope = Math.max(acum, obj ? obj[1] : 0) * 1.12;
    var X = function (m) { return (m / total * 940).toFixed(1); }, Y = function (v) { return (132 - v / tope * 122).toFixed(1); };
    var linea = pts.map(function (p) { return X(p[0]) + ',' + Y(p[1]); }).join(' ');
    var cruce = null;
    if (obj) {
        for (var i = 1; i < pts.length; i++) {
            if (pts[i - 1][1] <= obj[1] && pts[i][1] > obj[1]) { cruce = pts[i - 1][0] + (obj[1] - pts[i - 1][1]) / (pts[i][1] - pts[i - 1][1]) * (pts[i][0] - pts[i - 1][0]); break; }
        }
    }
    var svg = '<svg viewBox="0 0 940 150" preserveAspectRatio="none" role="img" aria-label="Distancia prevista acumulada por jugador durante la sesión">' +
        (obj ? '<rect x="0" y="' + Y(obj[1]) + '" width="940" height="' + (parseFloat(Y(obj[0])) - parseFloat(Y(obj[1]))).toFixed(1) + '" fill="#e2e8f0"></rect>' : '') +
        '<polygon points="0,132 ' + linea + ' 940,132" fill="#ccfbf1"></polygon>' +
        '<polyline points="' + linea + '" fill="none" stroke="#0f766e" stroke-width="3" vector-effect="non-scaling-stroke"></polyline>' +
        (cruce !== null ? '<line x1="' + X(cruce) + '" y1="0" x2="' + X(cruce) + '" y2="132" stroke="#b91c1c" stroke-width="2" vector-effect="non-scaling-stroke"></line>' : '') +
        '<line x1="0" y1="132" x2="940" y2="132" stroke="#0f172a" stroke-width="1" vector-effect="non-scaling-stroke"></line></svg>';
    var html = '<div class="sc9-curva">' + svg +
        (obj ? '<div style="left:0;top:' + Math.max(0, parseFloat(Y(obj[1])) - 20).toFixed(0) + 'px;font-weight:600;padding-right:6px">Objetivo del día, ' + sesCierreNum(obj[0]) + ' a ' + sesCierreNum(obj[1]) + ' m</div>' : '') +
        (cruce !== null ? '<div style="' + (cruce / total > 0.7 ? 'right:' + (100 - cruce / total * 100).toFixed(1) + '%;margin-right:8px' : 'left:' + (cruce / total * 100).toFixed(1) + '%;margin-left:8px') + ';top:58px;font-weight:700;color:#b91c1c;padding:2px 6px;border:1px solid #b91c1c;border-radius:4px">Minuto ' + Math.round(cruce) + ': superas el objetivo</div>' : '') +
        '<div style="right:0;top:2px;color:#0f766e;font-weight:600;padding-left:6px">' + sesCierreNum(acum) + ' m por jugador</div>' +
        '<div style="left:0;bottom:0;color:#475569">0′</div><div style="right:0;bottom:0;color:#475569">' + total + '′</div></div>';
    return { html: html, metros: acum, sinMedir: sinMedir, obj: obj, cruce: cruce };
}

function sesCierrePintar() {
    var ov = document.getElementById('ses-cierre'), s = sesCierre.ses;
    if (!ov || !s) return;
    var scroll = ov.scrollTop;
    var tareas = sesCierreTareas(s), total = 0;
    tareas.forEach(function (x) { total = Math.max(total, x.ini + x.min); });
    var gk = Array.isArray(s.gk_work) ? s.gk_work : [], gkMin = 0;
    gk.forEach(function (t) { gkMin += sesCierreMin(t); });

    // 1. El entrenamiento, minuto a minuto
    var cinta = tareas.filter(function (x) { return x.min > 0; }).map(function (x) {
        var tramo = x.min < 5 ? x.ini + '′' : x.ini + '–' + (x.ini + x.min) + '′';
        return '<div class="sc9-t" style="flex:' + x.min + ' 1 0;border-top-color:' + x.color + '" title="' + sesCierreEsc(x.t.titulo || 'Tarea') + ' · ' + x.min + ' min"><b>' + sesCierreEsc(x.t.titulo || 'Tarea') + '</b><span>' + tramo + '</span></div>';
    }).join('');
    var curva = sesCierreCurva(tareas, total);

    // A que dedicas el tiempo: minutos por categoria del ejercicio (o por tema si no hay categoria)
    var rep = {}, conEj = 0, libres = 0;
    tareas.forEach(function (x) {
        if (!x.min) return;
        var c;
        if (x.libre) { c = 'Bloques libres'; libres += x.min; }
        else {
            conEj += x.min;
            c = (sesCierre.cats && sesCierre.cats[x.t.id]) || String(x.t.tema || '').split(',')[0].trim() || 'Sin clasificar';
        }
        rep[c] = (rep[c] || 0) + x.min;
    });
    // de mas a menos minutos, con los bloques libres siempre al final
    var repLista = Object.keys(rep).map(function (k) { return [k, rep[k]]; }).sort(function (a, b) { var fin = function (x) { return x === 'Sin clasificar' ? 1 : (x === 'Bloques libres' ? 2 : 0); }; return fin(a[0]) - fin(b[0]) || b[1] - a[1]; });
    if (repLista.length > 6) {
        var otros = 0;
        repLista.slice(5).forEach(function (r) { otros += r[1]; });
        repLista = repLista.slice(0, 5).concat([['Otros', otros]]);
    }
    var repMax = 1;
    repLista.forEach(function (r) { if (r[1] > repMax) repMax = r[1]; });
    var reparto = repLista.length > 1 ? '<div class="sc9-rep">' + repLista.map(function (r) {
        return '<div><span title="' + sesCierreEsc(r[0]) + '">' + sesCierreEsc(r[0]) + '</span><i><u style="width:' + Math.round(r[1] / repMax * 100) + '%"></u></i><b>' + r[1] + '′</b></div>';
    }).join('') + '</div>' : '';

    // 2. Revision antes de salir
    var rev = [];
    if (curva.html) {
        if (curva.obj && curva.metros > curva.obj[1]) rev.push(['rev', 'Carga', 'Revisar', sesCierreNum(curva.metros) + ' m previstos por jugador. El objetivo del día llega hasta ' + sesCierreNum(curva.obj[1]) + ' m: te pasas ' + sesCierreNum(curva.metros - curva.obj[1]) + ' m.']);
        else if (curva.obj && curva.metros < curva.obj[0]) rev.push(['aviso', 'Carga', 'Aviso', sesCierreNum(curva.metros) + ' m previstos por jugador. Para el objetivo del día faltan ' + sesCierreNum(curva.obj[0] - curva.metros) + ' m.']);
        else rev.push(['', 'Carga', 'Listo', sesCierreNum(curva.metros) + ' m previstos por jugador' + (curva.obj ? ', dentro del objetivo del día.' : '.') + (curva.sinMedir ? ' ' + curva.sinMedir + (curva.sinMedir === 1 ? ' tarea sin medir no cuenta.' : ' tareas sin medir no cuentan.') : '')]);
    }
    var hab = sesCierre.habitual, dif = hab ? total - hab.media : 0;
    if (hab && Math.abs(dif) >= 10) rev.push(['aviso', 'Duración', 'Aviso', total + ' minutos. Tus sesiones de ' + sesCierreEsc(s.match_day) + ' suelen durar ' + hab.media + ': esta es ' + Math.abs(dif) + ' minutos más ' + (dif > 0 ? 'larga.' : 'corta.')]);
    else rev.push(['', 'Duración', 'Listo', total + ' minutos' + (hab ? ', como tus sesiones de ' + sesCierreEsc(s.match_day) + ' (media de ' + hab.media + ').' : ' de trabajo de campo.')]);
    var conJug = tareas.filter(function (x) { return !x.libre; });
    var sinEq = conJug.filter(function (x) { return !(x.t.equipos && x.t.equipos.series && x.t.equipos.series.length); }).length;
    if (conJug.length) {
        if (sinEq === 0) rev.push(['', 'Equipos', 'Listo', 'Equipos montados en las ' + conJug.length + ' tareas con ejercicio.']);
        else if (sinEq === conJug.length) rev.push(['aviso', 'Equipos', 'Aviso', 'No hay equipos montados en ninguna tarea.']);
        else rev.push(['aviso', 'Equipos', 'Aviso', 'Faltan los equipos en ' + sinEq + ' de las ' + conJug.length + ' tareas con ejercicio.']);
    }
    var pl = sesCierre.plantilla;
    if (pl) {
        var fuera = [];
        if (pl.les) fuera.push(pl.les + (pl.les === 1 ? ' lesionado' : ' lesionados'));
        if (pl.sanc) fuera.push(pl.sanc + (pl.sanc === 1 ? ' sancionado' : ' sancionados'));
        rev.push([fuera.length ? 'aviso' : '', 'Plantilla', fuera.length ? 'Aviso' : 'Listo', pl.disp + ' disponibles' + (fuera.length ? '. ' + fuera.join(' y ') + ', según la ficha de Mi Club.' : ', nadie de baja.')]);
    }
    rev.push(['', 'Porteros', gk.length ? 'Listo' : 'Sin trabajo', gk.length ? 'Trabajo de porteros preparado: ' + gkMin + ' minutos en ' + gk.length + (gk.length === 1 ? ' tarea.' : ' tareas.') : 'Esta sesión no lleva trabajo específico de porteros.']);
    var revision = rev.map(function (r) { return '<div class="sc9-r' + (r[0] ? ' ' + r[0] : '') + '"><div><b>' + r[1] + '</b><em>' + r[2] + '</em></div><p>' + r[3] + '</p></div>'; }).join('');

    // 3. Al papel, al movil y al campo
    var f = sesCierre.formato, unaPorHoja = sesCierre.hojaEj && f !== 'resumen';
    var filas = unaPorHoja ? [1] : (f === 'titulos' ? [1, 1, 1] : (f === 'limpio' ? [1, 1, 1, 1] : [2, 2, 2, 2]));
    var hoja = '<div class="sc9-hoja" aria-hidden="true"><i></i>' + filas.map(function (n) {
        var c = ''; for (var k = 0; k < n; k++) c += '<span>' + (f !== 'limpio' ? '<u></u>' : '') + '<s></s></span>';
        return '<div>' + c + '</div>';
    }).join('') + '</div>';
    var fmt = function (k, txt) { return '<button type="button" class="sc9-f' + (f === k ? ' on' : '') + '" aria-pressed="' + (f === k) + '" onclick="sesCierreFormato(\'' + k + '\')">' + txt + '</button>'; };
    var papel = '<div class="sc9-sec"><div class="sc9-tit"><h3>Al papel</h3></div><div class="sc9-fila">' + hoja + '<div class="sc9-ops">' +
        fmt('titulos', 'Completa, con títulos') + fmt('limpio', 'Completa, sin títulos') + fmt('resumen', 'Resumen en una hoja') +
        '<label class="sc9-chk"' + (f === 'resumen' ? ' style="opacity:.45"' : '') + '><input type="checkbox" id="sc9-hoja-ej"' + (sesCierre.hojaEj ? ' checked' : '') + (f === 'resumen' ? ' disabled' : '') + ' onchange="sesCierreHojaEj(this.checked)"> Una hoja por ejercicio</label>' +
        '</div></div><div class="sc9-acc"><button type="button" class="sc9-btn p" onclick="sesCierrePdf()">Descargar PDF</button>' +
        (gk.length ? '<button type="button" class="sc9-btn" onclick="sesCierrePdf(true)">PDF de porteros</button>' : '') + '</div></div>';
    var hayEnlace = !!s.share_token, conJug = !!sesCierre.jug;
    var swJug = '<button type="button" id="sc9-jug" class="sc9-sw' + (conJug ? ' on' : '') + '" aria-pressed="' + conJug + '" onclick="sesCierreJugadores(' + (!conJug) + ')"><span style="text-align:left">Incluir jugadores y equipos<small style="display:block;font-weight:400;font-size:12.5px;color:#475569">La lista de jugadores de la sesión y los equipos montados en cada tarea.</small></span><i style="flex:none;margin-left:auto"><u></u></i></button>';
    var movil = '<div class="sc9-sec"><div class="sc9-tit" style="align-items:center"><h3>Al móvil</h3>' +
        '<button type="button" id="sc9-sw" class="sc9-sw' + (hayEnlace ? ' on' : '') + '" aria-pressed="' + hayEnlace + '" onclick="sesCierreEnlace()">' + (hayEnlace ? 'Enlace activo' : 'Enlace apagado') + '<i><u></u></i></button></div>' +
        '<div class="sc9-fila"><div class="sc9-movil' + (hayEnlace ? '' : ' off') + '" aria-hidden="true"><i></i><s></s><u></u><s></s><u></u></div><div class="sc9-ops" style="gap:10px">' +
        '<p class="sc9-txt">Quien abra el enlace ve tareas, dibujos, tiempos y explicación' + (conJug ? ', y también <b>jugadores y equipos</b>' : '') + ', sin entrar en TopLiderCoach. No ve ' + (conJug ? 'la asistencia' : 'asistencia, jugadores ni equipos') + '.' + (hayEnlace ? ' Si cambias la sesión, el enlace enseña la versión nueva.' : '') + '</p>' + swJug +
        (hayEnlace ? '<input type="text" id="sc9-url" class="sc9-url" readonly value="' + sesCierreEsc(sesCierreUrl(s.share_token)) + '" onclick="this.select()">' : '<p class="sc9-txt">Enciende el interruptor para crear el enlace. Puedes apagarlo cuando quieras.</p>') +
        '</div></div>' + (hayEnlace ? '<div class="sc9-acc"><button type="button" class="sc9-btn p" onclick="sesCierreCopiar()">Copiar enlace</button><button type="button" class="sc9-btn" onclick="sesCierreWhatsApp()">Enviar por WhatsApp</button></div>' : '') + '</div>';
    var ir = function (k, nombre, nota) { return '<button type="button" class="sc9-ir" onclick="sesCierreIr(\'' + k + '\')"><span><b>' + nombre + '</b><small>' + nota + '</small></span><svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 3l5 5-5 5"></path></svg></button>'; };
    var campo = '<div class="sc9-sec" style="gap:4px"><div class="sc9-tit" style="margin-bottom:8px"><h3>Al campo</h3></div>' +
        ir('vestuario', 'Modo vestuario', 'La sesión en pantalla grande') + ir('asistencia', 'Asistencia', 'Pasar lista') + ir('montajes', 'Montajes de campo', 'Espacios y material de las tareas') + '</div>';

    var nT = tareas.length;
    ov.innerHTML = '<div class="sc9">' +
        '<div class="sc9-cab"><div><h2>' + sesCierreEsc(s.name || 'Sesión') + ', lista para el campo</h2><p>' + (s.session_date ? sesCierreEsc(sesCierreFecha(s)) : '') + (s.match_day ? (s.session_date ? ', ' : '') + sesCierreEsc(s.match_day) : '') + (sesCierre.recien ? '. Guardada hace un momento.' : '') + '</p></div>' +
        '<div class="sc9-acc">' + (sesCierre.recien
            ? '<button type="button" class="sc9-btn" onclick="sesCierreCerrar()">Seguir editando</button><button type="button" class="sc9-btn" onclick="sesCierreNueva()">Nueva sesión</button>'
            : '<button type="button" class="sc9-btn" onclick="sesCierreCerrar()">Cerrar</button>') + '</div></div>' +
        (cinta ? '<div class="sc9-sec"><div class="sc9-tit"><h3>El entrenamiento, minuto a minuto</h3><span>' + total + ' minutos, ' + nT + (nT === 1 ? ' tarea' : ' tareas') + '</span></div>' +
            '<div class="sc9-scroll"><div class="sc9-ancho"><div class="sc9-cinta">' + cinta + '</div>' + curva.html + '</div></div>' +
            (curva.html ? '<p class="sc9-nota">La línea verde es la distancia que acumula un jugador según tus mediciones con GPS de cada ejercicio.' + (curva.sinMedir ? ' Los tramos planos son tareas que todavía no has medido.' : '') + '</p>' : '') +
            (reparto ? '<div class="sc9-tit" style="margin-top:4px"><h4>A qué dedicas el tiempo</h4><span>' + conEj + ' minutos con ejercicio' + (libres ? ', ' + libres + ' en bloques libres' : '') + '</span></div>' + reparto : '') + '</div>' : '') +
        '<div class="sc9-sec"><div class="sc9-tit"><h3>Revisión antes de salir</h3></div><div class="sc9-rev">' + revision + '</div></div>' +
        '<div class="sc9-ent">' + papel + movil + campo + '</div>' +
        '</div>';
    ov.scrollTop = scroll;
}

function sesCierreFormato(k) { sesCierre.formato = k; sesCierrePintar(); }
function sesCierreHojaEj(v) { sesCierre.hojaEj = !!v; sesCierrePintar(); }

// Usa los generadores de PDF que ya existian en planificador.js
function sesCierrePdf(porteros) {
    var id = sesCierre.id;
    if (porteros) return exportarSesionPDF(id, true, false, true);
    if (sesCierre.formato === 'resumen') return exportarSesionPDFResumida(id);
    return exportarSesionPDF(id, sesCierre.formato === 'titulos', !!sesCierre.hojaEj);
}

async function sesCierreGuardarToken(token) {
    var jug = token ? !!sesCierre.jug : false;
    var r = await supabaseClient.from('training_sessions').update({ share_token: token, share_jugadores: jug }).eq('id', sesCierre.id);
    if (r.error) throw r.error;
    if (sesCierre.ses) { sesCierre.ses.share_token = token; sesCierre.ses.share_jugadores = jug; }
}
// Interruptor "Incluir jugadores y equipos": si el enlace ya existe, se aplica al momento
async function sesCierreJugadores(on) {
    sesCierre.jug = !!on;
    try { localStorage.setItem('tlc_compartir_jugadores', on ? '1' : '0'); } catch (e) { /* sin almacenamiento */ }
    var s = sesCierre.ses;
    if (!s || !s.share_token) { sesCierrePintar(); return; }
    try {
        var r = await supabaseClient.from('training_sessions').update({ share_jugadores: !!on }).eq('id', sesCierre.id);
        if (r.error) throw r.error;
        s.share_jugadores = !!on;
        if (typeof showToast === 'function') showToast(on ? 'El enlace ya enseña jugadores y equipos' : 'El enlace ya no enseña jugadores ni equipos', 'success');
    } catch (e) {
        console.error('[SesCierre] jugadores en el enlace:', e);
        sesCierre.jug = !on;
        if (typeof showToast === 'function') showToast('No se pudo cambiar el enlace', 'error');
    }
    sesCierrePintar();
}
// El interruptor de "Al movil": apagado crea el enlace, encendido lo anula
function sesCierreEnlace() {
    if (sesCierre.ses && sesCierre.ses.share_token) return sesCierreDejarDeCompartir();
    return sesCierreCrearEnlace();
}
async function sesCierreCrearEnlace() {
    var b = document.getElementById('sc9-sw');
    if (b) b.disabled = true;
    try {
        await sesCierreGuardarToken(sesCierreToken());
        sesCierrePintar();
    } catch (e) {
        console.error('[SesCierre] crear enlace:', e);
        if (b) b.disabled = false;
        if (typeof showToast === 'function') showToast('No se pudo crear el enlace', 'error');
    }
}
async function sesCierreDejarDeCompartir() {
    var ok = (typeof showConfirm === 'function') ? await showConfirm('¿Dejar de compartir esta sesión? El enlace que hayas enviado dejará de funcionar.') : true;
    if (!ok) return;
    try {
        await sesCierreGuardarToken(null);
        sesCierrePintar();
        if (typeof showToast === 'function') showToast('Enlace anulado', 'success');
    } catch (e) {
        console.error('[SesCierre] anular enlace:', e);
        if (typeof showToast === 'function') showToast('No se pudo anular el enlace', 'error');
    }
}
async function sesCierreCopiar() {
    var inp = document.getElementById('sc9-url');
    if (!inp) return;
    var ok = false;
    try { await navigator.clipboard.writeText(inp.value); ok = true; }
    catch (e) { try { inp.select(); ok = document.execCommand('copy'); } catch (e2) { ok = false; } }
    if (typeof showToast === 'function') showToast(ok ? 'Enlace copiado' : 'No se pudo copiar: selecciona el enlace y cópialo a mano', ok ? 'success' : 'warning');
}
function sesCierreWhatsApp() {
    var s = sesCierre.ses;
    if (!s || !s.share_token) return;
    var txt = (s.name || 'Sesión') + (s.session_date ? ' · ' + sesCierreFecha(s) : '') + '\n' + sesCierreUrl(s.share_token);
    window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank', 'noopener');
}
function sesCierreIr(cual) {
    var id = sesCierre.id;
    sesCierreCerrar();
    if (cual === 'vestuario' && typeof abrirModoVestuario === 'function') abrirModoVestuario(id);
    else if (cual === 'asistencia' && typeof abrirModalAsistenciaSesion === 'function') abrirModalAsistenciaSesion(id);
    else if (cual === 'montajes' && typeof abrirMontajesSesion === 'function') abrirMontajesSesion(id);
}
function sesCierreNueva() {
    sesCierreCerrar();
    if (typeof limpiarSesion === 'function') limpiarSesion();
    window.scrollTo(0, 0);
}

console.log('[SesCierre] sesion-cierre.js v3 cargado');
