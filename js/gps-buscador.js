// ========== GPS-BUSCADOR.JS (v1) - Buscar ejercicios del banco por la carga que dan ==========
// Ventana unica para buscar ejercicios medidos con GPS por cantidad ("distancia mas de 2.000 m",
// "sprint menos de 15 m"...), con la duracion real a la que se hacen o igualando todos a N minutos,
// y anadirlos a una sesion. Lee la vista cm_pf_ej_gps_resumen (media del equipo por ejercicio).
// Se abre desde:
//   - Planificador > Crear sesion > panel "Carga estimada (GPS)"  -> gpsBuscadorAbrirPlanificador()
//   - Periodizacion > microciclo > dia de la fila "Planificado"    -> gpsBuscadorAbrirPlanDia()
// No modifica ningun otro archivo. Puede cargarse en cualquier orden.

var gpsBus = { destino: null, items: null, club: null, cargando: false, error: '',
               conds: [], modo: 'real', minIgual: 20, texto: '', fiab: '', orden: '', anadidos: {}, ocupado: false };

var GPSBUS_MET = [
    { k: 'td',     lbl: 'Distancia',        uni: 'm', real: function (r) { return gpsBusNum(r.td_m); },    ritmo: function (r) { return gpsBusNum(r.td_min); } },
    { k: 'hsr',    lbl: 'Alta velocidad',   uni: 'm', real: function (r) { return gpsBusNum(r.hsr19_m); }, ritmo: function (r) { return gpsBusNum(r.hsr19_min); } },
    { k: 'sprint', lbl: 'Sprint',           uni: 'm', real: function (r) { return gpsBusNum(r.hsr24_m); }, ritmo: function (r) { return gpsBusNum(r.hsr24_min); } },
    { k: 'accdec', lbl: 'Acel. + desacel.', uni: '',  real: function (r) { return gpsBusNum(r.acc30) + gpsBusNum(r.dec30); }, ritmo: function (r) { return gpsBusNum(r.acc30_min) + gpsBusNum(r.dec30_min); } }
];
var GPSBUS_AYUDA = 'Alta velocidad: metros a mas de 19 km/h. Sprint: metros a mas de 24 km/h. Acel. + desacel.: numero de aceleraciones y frenadas de mas de 3 m/s2.';
var GPSBUS_CERCA = 0.15;      // "se queda cerca": falla la condicion por menos del 15 %
var GPSBUS_MIN_PRUEBA = 20;   // en modo "como lo haces", se prueba tambien cuanto daria a 20 minutos

function gpsBusNum(v) { var n = parseFloat(v); return isNaN(n) ? 0 : n; }
function gpsBusEsc(t) { return String(t === null || t === undefined ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function gpsBusFmt(v) {
    if (v === null || v === undefined || isNaN(v)) return '-';
    return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
function gpsBusNorm(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
function gpsBusMet(k) { return GPSBUS_MET.filter(function (m) { return m.k === k; })[0] || GPSBUS_MET[0]; }
function gpsBusAviso(msg, tipo) { if (typeof showToast === 'function') showToast(msg, tipo || 'success'); }

// ---------- Datos ----------
async function gpsBusCargar() {
    if (typeof clubId === 'undefined' || !clubId || typeof supabaseClient === 'undefined') { gpsBus.error = 'No hay club activo.'; return; }
    if (gpsBus.cargando) return;
    if (gpsBus.items && gpsBus.club === clubId) return;
    gpsBus.cargando = true; gpsBus.error = '';
    try {
        var rr = await supabaseClient.from('cm_pf_ej_gps_resumen').select('*').eq('club_id', clubId);
        if (rr.error) throw rr.error;
        var porId = {};
        (rr.data || []).forEach(function (x) { porId[String(x.activity_ref)] = x; });
        var ids = Object.keys(porId).filter(function (id) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id); });
        var banco = [];
        for (var i = 0; i < ids.length; i += 80) {
            var rb = await supabaseClient.from('custom_exercises')
                .select('id, name, category, tema, duration_min, players_count, field_width, field_length, materials, objectives, description')
                .in('id', ids.slice(i, i + 80));
            if (rb.error) throw rb.error;
            banco = banco.concat(rb.data || []);
        }
        gpsBus.items = banco.map(function (e) { return { e: e, r: porId[String(e.id)] }; }).filter(function (it) { return it.r && gpsBusNum(it.r.min_medios) > 0; });
        gpsBus.club = clubId;
    } catch (e) {
        console.error('[GpsBuscador] cargar:', e);
        gpsBus.error = 'No se pudieron leer los ejercicios medidos: ' + (e.message || e);
    }
    gpsBus.cargando = false;
}

// ---------- Calculo ----------
// Valores de un ejercicio para unos minutos dados (null = con su duracion real medida)
function gpsBusValores(it, minutos) {
    var v = {};
    GPSBUS_MET.forEach(function (m) { v[m.k] = minutos ? m.ritmo(it.r) * minutos : m.real(it.r); });
    return v;
}
function gpsBusCondsValidas() {
    return gpsBus.conds.filter(function (c) {
        if (isNaN(parseFloat(c.v1))) return false;
        return c.op !== 'entre' || !isNaN(parseFloat(c.v2));
    });
}
// Devuelve cuanto le falta (>0) para cumplir la condicion; 0 si la cumple
function gpsBusFalta(valor, c) {
    var a = parseFloat(c.v1), b = parseFloat(c.v2), v = Math.round(valor);
    if (c.op === 'mas') return v >= a ? 0 : a - v;
    if (c.op === 'menos') return v <= a ? 0 : v - a;
    var lo = Math.min(a, b), hi = Math.max(a, b);
    return v < lo ? lo - v : (v > hi ? v - hi : 0);
}
function gpsBusUmbral(c) { var a = parseFloat(c.v1), b = parseFloat(c.v2); return c.op === 'entre' ? Math.max(a, b) : a; }

function gpsBusClasificar() {
    var conds = gpsBusCondsValidas();
    var minModo = gpsBus.modo === 'igual' ? Math.max(1, gpsBusNum(gpsBus.minIgual)) : null;
    var nf = gpsBusNorm(gpsBus.texto);
    var filas = (gpsBus.items || []).filter(function (it) {
        if (nf && gpsBusNorm(it.e.name).indexOf(nf) === -1 && gpsBusNorm(it.e.category).indexOf(nf) === -1) return false;
        if (gpsBus.fiab === 'solida' && gpsBusNum(it.r.n_sesiones) < 3) return false;
        return true;
    }).map(function (it) {
        var min = minModo || gpsBusNum(it.r.min_medios);
        var v = gpsBusValores(it, minModo);
        var fallos = conds.filter(function (c) { return gpsBusFalta(v[c.k], c) > 0; });
        var f = { it: it, min: min, v: v, cumple: !fallos.length, cerca: false, aviso: '' };
        if (!conds.length) { f.cumple = true; return f; }
        if (f.cumple) { f.aviso = conds.length === 1 ? 'Cumple la condición' : 'Cumple las ' + conds.length + ' condiciones'; return f; }
        var c0 = fallos[0], m0 = gpsBusMet(c0.k), uni = m0.uni ? ' ' + m0.uni : '';
        var falta = gpsBusFalta(v[c0.k], c0);
        var casi = fallos.every(function (c) { var u = gpsBusUmbral(c); return u > 0 ? gpsBusFalta(v[c.k], c) / u <= GPSBUS_CERCA : gpsBusFalta(v[c.k], c) <= 2; });
        // Con su duracion real no llega, pero ¿llegaria alargandolo a 20 minutos?
        var conMas = false, vPrueba = null;
        if (!minModo && min < GPSBUS_MIN_PRUEBA) {
            vPrueba = gpsBusValores(it, GPSBUS_MIN_PRUEBA);
            conMas = conds.every(function (c) { return gpsBusFalta(vPrueba[c.k], c) === 0; });
        }
        if (conMas) { f.cerca = true; f.aviso = 'A ' + GPSBUS_MIN_PRUEBA + ' min daría unos ' + gpsBusFmt(vPrueba[c0.k]) + uni + ' de ' + m0.lbl.toLowerCase(); }
        else if (casi) {
            f.cerca = true;
            var sePasa = c0.op === 'menos' || (c0.op === 'entre' && Math.round(v[c0.k]) > Math.max(parseFloat(c0.v1), parseFloat(c0.v2)));
            f.aviso = (sePasa ? 'Se pasa en ' : 'Se queda a ') + gpsBusFmt(falta) + uni + ' de ' + m0.lbl.toLowerCase();
        }
        return f;
    });

    var kOrden = gpsBus.orden || (conds.length ? conds[0].k : 'td');
    var porNombre = function (a, b) { return gpsBusNorm(a.it.e.name).localeCompare(gpsBusNorm(b.it.e.name), 'es'); };
    if (kOrden === 'nombre') filas.sort(porNombre);
    else if (kOrden === 'veces') filas.sort(function (a, b) { return gpsBusNum(b.it.r.n_sesiones) - gpsBusNum(a.it.r.n_sesiones) || porNombre(a, b); });
    else filas.sort(function (a, b) { return b.v[kOrden] - a.v[kOrden] || porNombre(a, b); });

    var maximos = {};
    GPSBUS_MET.forEach(function (m) { maximos[m.k] = filas.reduce(function (mx, f) { return Math.max(mx, f.v[m.k]); }, 0); });
    return { conds: conds, filas: filas, maximos: maximos, kPrincipal: (kOrden === 'nombre' || kOrden === 'veces') ? (conds.length ? conds[0].k : 'td') : kOrden };
}

// ---------- Ventana ----------
function gpsBuscadorAbrir(destino) {
    gpsBus.destino = destino;
    gpsBus.conds = [{ k: 'td', op: 'mas', v1: '', v2: '' }];
    gpsBus.modo = 'real'; gpsBus.texto = ''; gpsBus.fiab = ''; gpsBus.orden = ''; gpsBus.anadidos = {}; gpsBus.ocupado = false;
    gpsBuscadorCerrar();
    var ov = document.createElement('div');
    ov.id = 'gpsbus-overlay';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.7);z-index:10060;display:flex;justify-content:center;align-items:flex-start;padding:22px;overflow-y:auto';
    ov.onclick = function (e) { if (e.target === ov) gpsBuscadorCerrar(); };
    document.body.appendChild(ov);
    gpsBusRender();
    gpsBusCargar().then(function () { gpsBusRender(); });
}
function gpsBuscadorCerrar() {
    var ov = document.getElementById('gpsbus-overlay');
    if (ov) ov.remove();
}

function gpsBusRender() {
    var ov = document.getElementById('gpsbus-overlay');
    if (!ov) return;
    var css = '<style>' +
        '.gpsbus{background:#f1f5f9;border-radius:14px;width:100%;max-width:1120px;padding:20px;color:#0f172a;font-family:system-ui,-apple-system,"Segoe UI",Arial,sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.5)}' +
        '.gpsbus *{box-sizing:border-box}' +
        '.gpsbus-caja{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:12px 14px}' +
        '.gpsbus-lab{font-size:11px;font-weight:700;color:#475569;display:block;margin-bottom:4px}' +
        '.gpsbus-inp{height:38px;border:1px solid #94a3b8;border-radius:8px;padding:0 10px;font-size:13px;background:#fff;color:#0f172a;font-family:inherit}' +
        '.gpsbus-btn{height:38px;border:1px solid #94a3b8;background:#fff;color:#0f172a;font-size:12px;font-weight:600;padding:0 12px;border-radius:8px;cursor:pointer;font-family:inherit}' +
        '.gpsbus-seg{display:flex;background:#e2e8f0;border-radius:8px;padding:3px;gap:2px;height:38px}' +
        '.gpsbus-seg button{border:0;background:transparent;color:#334155;font-size:13px;padding:0 12px;border-radius:6px;cursor:pointer;font-family:inherit}' +
        '.gpsbus-seg button.on{background:#fff;color:#0f172a;font-weight:600}' +
        '.gpsbus-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:12px}' +
        '.gpsbus-card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;gap:8px}' +
        '.gpsbus-card.ok{border:2px solid #86efac}' +
        '</style>';

    var d = gpsBus.destino || {};
    var optMet = function (sel) { return GPSBUS_MET.map(function (m) { return '<option value="' + m.k + '"' + (m.k === sel ? ' selected' : '') + '>' + m.lbl + '</option>'; }).join(''); };
    var conds = gpsBus.conds.map(function (c, i) {
        var uni = gpsBusMet(c.k).uni;
        return '<div style="display:flex;align-items:flex-end;gap:8px;flex-wrap:wrap">' +
            '<div><label class="gpsbus-lab" for="gpsbus-k-' + i + '">' + (i === 0 ? 'Que dé' : 'Y además') + '</label><select class="gpsbus-inp" id="gpsbus-k-' + i + '" onchange="gpsBusSetCond(' + i + ',\'k\',this.value,true)">' + optMet(c.k) + '</select></div>' +
            '<div><label class="gpsbus-lab" for="gpsbus-op-' + i + '">Condición</label><select class="gpsbus-inp" id="gpsbus-op-' + i + '" onchange="gpsBusSetCond(' + i + ',\'op\',this.value,true)">' +
                '<option value="mas"' + (c.op === 'mas' ? ' selected' : '') + '>más de</option><option value="menos"' + (c.op === 'menos' ? ' selected' : '') + '>menos de</option><option value="entre"' + (c.op === 'entre' ? ' selected' : '') + '>entre</option></select></div>' +
            '<div><label class="gpsbus-lab" for="gpsbus-v1-' + i + '">Cantidad' + (uni ? ' (' + uni + ')' : '') + '</label><input class="gpsbus-inp" id="gpsbus-v1-' + i + '" type="number" min="0" step="any" value="' + gpsBusEsc(c.v1) + '" placeholder="Ej: ' + (c.k === 'td' ? '2000' : (c.k === 'accdec' ? '30' : '100')) + '" style="width:104px;font-weight:700;border:2px solid #6d28d9" oninput="gpsBusSetCond(' + i + ',\'v1\',this.value)"></div>' +
            (c.op === 'entre' ? '<div><label class="gpsbus-lab" for="gpsbus-v2-' + i + '">y</label><input class="gpsbus-inp" id="gpsbus-v2-' + i + '" type="number" min="0" step="any" value="' + gpsBusEsc(c.v2) + '" style="width:104px;font-weight:700;border:2px solid #6d28d9" oninput="gpsBusSetCond(' + i + ',\'v2\',this.value)"></div>' : '') +
            (gpsBus.conds.length > 1 ? '<button class="gpsbus-btn" title="Quitar esta condición" onclick="gpsBusQuitarCond(' + i + ')">Quitar</button>' : '') +
        '</div>';
    }).join('');

    var cab = '<div style="display:flex;align-items:flex-start;gap:12px;margin-bottom:12px"><div style="flex:1">' +
        '<div style="font-size:20px;font-weight:700">Buscar ejercicios por carga</div>' +
        '<div style="font-size:12px;color:#475569;margin-top:2px">Media del equipo en los ejercicios de tu banco medidos con GPS. <span title="' + gpsBusEsc(GPSBUS_AYUDA) + '" style="text-decoration:underline dotted;cursor:help">¿Qué es cada dato?</span></div></div>' +
        '<button class="gpsbus-btn" onclick="gpsBuscadorCerrar()">Cerrar</button></div>';

    var filtros = '<div class="gpsbus-caja" style="display:flex;flex-direction:column;gap:10px">' + conds +
        '<div style="display:flex;align-items:flex-end;gap:10px;flex-wrap:wrap">' +
            '<button class="gpsbus-btn" style="border:1px dashed #6d28d9;color:#4c1d95" onclick="gpsBusOtraCond()">+ Otra condición</button>' +
            '<div style="margin-left:auto"><span class="gpsbus-lab">Minutos del ejercicio</span><div style="display:flex;gap:6px;align-items:center"><div class="gpsbus-seg">' +
                '<button class="' + (gpsBus.modo === 'real' ? 'on' : '') + '" onclick="gpsBusSetModo(\'real\')" title="Cada ejercicio con la duración media a la que lo has medido">Como lo haces</button>' +
                '<button class="' + (gpsBus.modo === 'igual' ? 'on' : '') + '" onclick="gpsBusSetModo(\'igual\')" title="Todos los ejercicios calculados a los mismos minutos, para compararlos en igualdad">Igualar todos a</button></div>' +
                (gpsBus.modo === 'igual' ? '<input class="gpsbus-inp" type="number" min="1" max="180" value="' + gpsBusEsc(gpsBus.minIgual) + '" style="width:70px" aria-label="Minutos" oninput="gpsBusSet(\'minIgual\',this.value)"><span style="font-size:13px;color:#475569">min</span>' : '') +
            '</div></div>' +
            '<div><label class="gpsbus-lab" for="gpsbus-texto">Nombre</label><input class="gpsbus-inp" id="gpsbus-texto" type="text" placeholder="Buscar por nombre…" value="' + gpsBusEsc(gpsBus.texto) + '" style="width:170px" oninput="gpsBusSet(\'texto\',this.value)"></div>' +
            '<div><label class="gpsbus-lab" for="gpsbus-fiab">Fiabilidad</label><select class="gpsbus-inp" id="gpsbus-fiab" onchange="gpsBusSet(\'fiab\',this.value)"><option value="">Cualquiera</option><option value="solida"' + (gpsBus.fiab === 'solida' ? ' selected' : '') + '>Solo sólida</option></select></div>' +
            '<div><label class="gpsbus-lab" for="gpsbus-orden">Ordenar por</label><select class="gpsbus-inp" id="gpsbus-orden" onchange="gpsBusSet(\'orden\',this.value)"><option value="">Lo que busco</option>' +
                GPSBUS_MET.map(function (m) { return '<option value="' + m.k + '"' + (gpsBus.orden === m.k ? ' selected' : '') + '>Más ' + m.lbl.toLowerCase() + '</option>'; }).join('') +
                '<option value="veces"' + (gpsBus.orden === 'veces' ? ' selected' : '') + '>Más veces medido</option><option value="nombre"' + (gpsBus.orden === 'nombre' ? ' selected' : '') + '>Nombre</option></select></div>' +
        '</div></div>';

    var dest = d.texto ? '<div style="background:#ede9fe;border:1px solid #c4b5fd;border-radius:10px;padding:9px 14px;font-size:13px;color:#3b0764;margin-top:10px"><strong>' + gpsBusEsc(d.texto) + '</strong>' + (d.nota ? ' ' + gpsBusEsc(d.nota) : '') + '</div>' : '';

    ov.innerHTML = css + '<div class="gpsbus">' + cab + filtros + dest + '<div id="gpsbus-res" style="margin-top:14px"></div>' +
        '<div style="display:flex;gap:18px;flex-wrap:wrap;font-size:12px;color:#334155;margin-top:14px;align-items:center"><strong>Fiabilidad:</strong>' +
        '<span><span style="font-weight:700;color:#166534;background:#dcfce7;border-radius:6px;padding:2px 7px">Sólida</span> medido en 3 sesiones o más</span>' +
        '<span><span style="font-weight:700;color:#92400e;background:#fef3c7;border-radius:6px;padding:2px 7px">Orientativa</span> medido en 1 o 2 sesiones</span></div></div>';
    gpsBusRes();
}

// Solo la zona de resultados (para no perder el cursor al escribir en los filtros)
function gpsBusRes() {
    var caja = document.getElementById('gpsbus-res');
    if (!caja) return;
    if (gpsBus.error) { caja.innerHTML = '<div class="gpsbus-caja" style="color:#b91c1c;font-size:13px">' + gpsBusEsc(gpsBus.error) + '</div>'; return; }
    if (!gpsBus.items) { caja.innerHTML = '<div class="gpsbus-caja" style="color:#475569;font-size:13px">Cargando ejercicios medidos…</div>'; return; }
    if (!gpsBus.items.length) { caja.innerHTML = '<div class="gpsbus-caja" style="color:#475569;font-size:13px">Todavía no hay ejercicios del banco con medición GPS. Aparecen aquí cuando el preparador físico vincula una tarea de una sesión GPS con su ejercicio del banco.</div>'; return; }

    var R = gpsBusClasificar();
    var d = gpsBus.destino || {};
    var partes = (d.partes || []).map(function (p) { return '<option value="' + gpsBusEsc(p.v) + '"' + (p.v === d.parteDef ? ' selected' : '') + '>' + gpsBusEsc(p.lbl) + '</option>'; }).join('');
    var mp = gpsBusMet(R.kPrincipal);

    var tarjeta = function (f) {
        var e = f.it.e, r = f.it.r, n = gpsBusNum(r.n_sesiones), solida = n >= 3;
        var ult = r.ultima_fecha ? (function (x) { var p = String(x).substring(0, 10).split('-'); return p.length === 3 ? parseInt(p[2], 10) + '/' + parseInt(p[1], 10) : ''; })(r.ultima_fecha) : '';
        var ok = R.conds.length && f.cumple;
        var filas = GPSBUS_MET.filter(function (m) { return m.k !== R.kPrincipal; }).map(function (m) {
            var pct = R.maximos[m.k] > 0 ? Math.round(f.v[m.k] / R.maximos[m.k] * 100) : 0;
            return '<div style="display:grid;grid-template-columns:104px 1fr 54px;gap:8px;align-items:center;font-size:12px"><span style="color:#334155">' + m.lbl + '</span>' +
                '<div style="height:8px;background:#e2e8f0;border-radius:4px"><div style="height:8px;width:' + pct + '%;background:#6d28d9;border-radius:4px"></div></div>' +
                '<strong style="text-align:right">' + gpsBusFmt(f.v[m.k]) + (m.uni ? ' ' + m.uni : '') + '</strong></div>';
        }).join('');
        var hecho = gpsBus.anadidos[e.id];
        return '<div class="gpsbus-card' + (ok ? ' ok' : '') + '">' +
            '<div style="display:flex;align-items:flex-start;gap:8px"><div style="flex:1;min-width:0"><div style="font-size:14px;font-weight:700">' + gpsBusEsc(e.name) + '</div>' +
                '<div style="font-size:11px;color:#475569;margin-top:2px">' + n + (n === 1 ? ' sesión' : ' sesiones') + ' · ' + gpsBusNum(r.n_jugadores) + ' jugadores' + (ult ? ' · última ' + ult : '') + '</div></div>' +
                '<span style="font-size:11px;font-weight:700;border-radius:6px;padding:3px 8px;white-space:nowrap;color:' + (solida ? '#166534' : '#92400e') + ';background:' + (solida ? '#dcfce7' : '#fef3c7') + '">' + (solida ? 'Sólida' : 'Orientativa') + '</span></div>' +
            '<div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap"><span style="font-size:24px;font-weight:700;color:' + (ok ? '#15803d' : '#0f172a') + '">' + gpsBusFmt(f.v[R.kPrincipal]) + (mp.uni ? ' ' + mp.uni : '') + '</span>' +
                '<span style="font-size:12px;color:#334155">de ' + mp.lbl.toLowerCase() + ' en ' + gpsBusFmt(f.min) + ' min</span></div>' +
            (f.aviso ? '<div style="font-size:12px;font-weight:600;color:' + (f.cumple ? '#15803d' : '#92400e') + '">' + gpsBusEsc(f.aviso) + '</div>' : '') +
            '<div style="display:flex;flex-direction:column;gap:5px">' + filas + '</div>' +
            '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:auto">' +
                (d.anadir ? '<input class="gpsbus-inp" type="number" min="1" max="180" id="gpsbus-min-' + e.id + '" value="' + Math.max(1, Math.round(f.min)) + '" aria-label="Minutos" title="Minutos con los que entra en la sesión" style="width:62px;height:36px;text-align:right"><span style="font-size:12px;color:#475569">min</span>' +
                    (partes ? '<select class="gpsbus-inp" id="gpsbus-parte-' + e.id + '" aria-label="Parte de la sesión" style="height:36px;flex:1;min-width:96px">' + partes + '</select>' : '') +
                    '<button onclick="gpsBusAnadir(\'' + e.id + '\')" style="height:36px;border:0;background:#15803d;color:#fff;font-size:12px;font-weight:600;padding:0 12px;border-radius:7px;cursor:pointer;font-family:inherit">' + (hecho ? 'Añadir otra vez' : 'Añadir') + '</button>' : '') +
                (typeof ejGpsFicha === 'function' ? '<button class="gpsbus-btn" style="height:36px" onclick="ejGpsFicha(\'' + e.id + '\')">Ficha GPS</button>' : '') +
            '</div>' +
            (hecho ? '<div style="font-size:11px;font-weight:600;color:#15803d">Añadido a la sesión' + (hecho > 1 ? ' ' + hecho + ' veces' : '') + '</div>' : '') +
        '</div>';
    };

    var grupo = function (titulo, nota, lista) {
        return '<div style="display:flex;align-items:baseline;gap:10px;margin:0 0 8px;flex-wrap:wrap"><span style="font-size:15px;font-weight:700">' + titulo + '</span><span style="font-size:12px;color:#475569">' + nota + '</span></div>' +
            '<div class="gpsbus-grid">' + lista.map(tarjeta).join('') + '</div>';
    };
    var notaMin = gpsBus.modo === 'igual' ? 'calculados todos a ' + gpsBusFmt(Math.max(1, gpsBusNum(gpsBus.minIgual))) + ' minutos' : 'con la duración a la que los haces';
    var h = '';
    if (!R.conds.length) {
        h = R.filas.length ? grupo(R.filas.length + (R.filas.length === 1 ? ' ejercicio medido' : ' ejercicios medidos'), notaMin + ' · escribe una cantidad para filtrar', R.filas)
                           : '<div class="gpsbus-caja" style="color:#475569;font-size:13px">Ningún ejercicio medido coincide con el nombre o la fiabilidad elegidos.</div>';
    } else {
        var si = R.filas.filter(function (f) { return f.cumple; }), casi = R.filas.filter(function (f) { return !f.cumple && f.cerca; });
        h = si.length ? grupo(si.length + (si.length === 1 ? ' ejercicio cumple' : ' ejercicios cumplen'), notaMin, si)
                      : '<div class="gpsbus-caja" style="color:#475569;font-size:13px">Ningún ejercicio medido cumple lo que buscas ' + notaMin + '.</div>';
        if (casi.length) h += '<div style="height:16px"></div>' + grupo('Se quedan cerca', 'no cumplen, pero casi, o cumplirían con más minutos', casi);
    }
    caja.innerHTML = h;
}

// ---------- Cambios en los filtros ----------
function gpsBusSet(campo, valor) { gpsBus[campo] = valor; gpsBusRes(); }
function gpsBusSetModo(m) { gpsBus.modo = m; gpsBusRender(); }
function gpsBusSetCond(i, campo, valor, repintar) {
    if (!gpsBus.conds[i]) return;
    gpsBus.conds[i][campo] = valor;
    if (repintar) gpsBusRender(); else gpsBusRes();
}
function gpsBusOtraCond() {
    var usados = gpsBus.conds.map(function (c) { return c.k; });
    var libre = GPSBUS_MET.filter(function (m) { return usados.indexOf(m.k) === -1; })[0] || GPSBUS_MET[0];
    gpsBus.conds.push({ k: libre.k, op: 'menos', v1: '', v2: '' });
    gpsBusRender();
}
function gpsBusQuitarCond(i) { gpsBus.conds.splice(i, 1); gpsBusRender(); }

// ---------- Añadir a la sesión ----------
async function gpsBusAnadir(id) {
    var d = gpsBus.destino;
    if (!d || !d.anadir || gpsBus.ocupado) return;
    var it = (gpsBus.items || []).filter(function (x) { return String(x.e.id) === String(id); })[0];
    if (!it) return;
    var inpMin = document.getElementById('gpsbus-min-' + id), selParte = document.getElementById('gpsbus-parte-' + id);
    var min = parseInt(inpMin ? inpMin.value : '', 10);
    var parte = selParte ? selParte.value : d.parteDef;
    if (!(min > 0)) { gpsBusAviso('Pon los minutos del ejercicio', 'error'); return; }
    gpsBus.ocupado = true;
    try {
        var e = it.e, imagen = '';
        try {   // misma imagen que usa el Planificador: PNG a partir de la miniatura del banco
            var rt = await supabaseClient.from('custom_exercises').select('thumbnail_svg').eq('id', id).single();
            if (rt.data && rt.data.thumbnail_svg && typeof ejSvgToPng === 'function') imagen = await ejSvgToPng(rt.data.thumbnail_svg);
        } catch (eImg) { console.warn('[GpsBuscador] imagen:', eImg); }
        var ok = await d.anadir({
            id: e.id, titulo: e.name, duracion: min, imagen: imagen || '',
            objetivo: (e.objectives ? e.objectives + '\n\n' : '') + (e.description || ''),
            entrenador: '', equipo: '',
            jugadores: e.players_count || '',
            espacio: (e.field_width && e.field_length) ? e.field_width + 'x' + e.field_length + ' m' : '',
            tema: e.tema || e.category || '',
            material: e.materials || ''
        }, parte);
        if (ok) {
            gpsBus.anadidos[id] = (gpsBus.anadidos[id] || 0) + 1;
            gpsBusAviso(d.avisoOk || 'Ejercicio añadido a la sesión');
        }
    } catch (err) {
        console.error('[GpsBuscador] añadir:', err);
        gpsBusAviso('No se pudo añadir: ' + (err.message || err), 'error');
    }
    gpsBus.ocupado = false;
    gpsBusRes();
}

// ---------- Destino 1: la sesión abierta en el editor del Planificador ----------
function gpsBuscadorAbrirPlanificador() {
    if (typeof sesion === 'undefined' || !sesion || typeof renderizarSesion !== 'function') { gpsBusAviso('Abre primero una sesión en el Planificador', 'error'); return; }
    var nom = document.getElementById('sesion-nombre'), fec = document.getElementById('sesion-fecha');
    var nombre = nom && nom.value ? nom.value : 'la sesión abierta';
    var fecha = fec && fec.value ? (function (p) { return p.length === 3 ? ' · ' + parseInt(p[2], 10) + '/' + parseInt(p[1], 10) : ''; })(fec.value.split('-')) : '';
    gpsBuscadorAbrir({
        texto: 'Lo que añadas entra en «' + nombre + '»' + fecha + '.',
        nota: 'Se queda en el editor: recuerda guardar la sesión.',
        avisoOk: 'Ejercicio añadido. Recuerda guardar la sesión.',
        parteDef: 'principal',
        partes: [{ v: 'previo', lbl: 'Trabajo previo' }, { v: 'calentamiento', lbl: 'Calentamiento' }, { v: 'principal', lbl: 'Parte principal' }, { v: 'enfriamiento', lbl: 'Parte final' }, { v: 'postcampo', lbl: 'Post-campo' }],
        anadir: async function (ej, parte) {
            if (!Array.isArray(sesion[parte])) sesion[parte] = [];
            sesion[parte].push(ej);
            renderizarSesion();
            return true;
        }
    });
}

// ---------- Destino 2: la sesión del día abierta en Periodización (pdz-plan-dia.js) ----------
function gpsBuscadorAbrirPlanDia() {
    if (typeof pdzPD === 'undefined' || typeof pdzPDEscribir !== 'function') { gpsBusAviso('Abre primero un día desde Periodización', 'error'); return; }
    var ses = pdzPD.sesiones[pdzPD.idx];
    if (!ses) { gpsBusAviso('Ese día no tiene ninguna sesión creada', 'error'); return; }
    var p = String(pdzPD.fecha || '').split('-');
    gpsBuscadorAbrir({
        texto: 'Lo que añadas entra en «' + (ses.name || 'Sesión') + '»' + (p.length === 3 ? ' · ' + parseInt(p[2], 10) + '/' + parseInt(p[1], 10) : '') + '.',
        nota: 'Se guarda al momento en la sesión.',
        avisoOk: 'Ejercicio añadido a la sesión',
        parteDef: 'main_part',
        partes: (typeof PDZPD_SEC !== 'undefined' ? PDZPD_SEC : [{ col: 'main_part', lbl: 'Parte principal' }]).map(function (s) { return { v: s.col, lbl: s.lbl }; }),
        anadir: async function (ej, parte) {
            return await pdzPDEscribir(parte, function (arr) { arr.push(ej); return arr; });
        }
    });
}

console.log('[GpsBuscador] gps-buscador.js v1 cargado');
