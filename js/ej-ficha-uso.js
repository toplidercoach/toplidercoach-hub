// =====================================================================
// Ficha del ejercicio · Cómo se usa
// La ficha deja de tener pestañas. Debajo del dibujo y los datos va un
// único informe de uso: una frase que lo resume, la semana entre dos
// partidos (qué día se pone), la sesión por bloques (en qué parte),
// con quién suele ir y las últimas sesiones. Lo tuyo y lo de otros
// equipos se ven juntos, en el mismo dibujo, para comparar de un vistazo.
// Se carga después de ej-usos.js y usa sus datos y sus funciones.
// =====================================================================
function ejFuPct(n, tot) { return tot ? Math.round(100 * n / tot) : 0; }
function ejFuTotal(cuenta, claves) { var t = 0; claves.forEach(function (k) { t += (cuenta && cuenta[k]) || 0; }); return t; }
function ejFuMin(v) { return (v === null || v === undefined || isNaN(parseFloat(v))) ? null : Math.round(parseFloat(v)); }
function ejFuFechaCorta(f) {
    if (!f) return '';
    var d = new Date(String(f).slice(0, 10) + 'T12:00:00');
    if (isNaN(d.getTime())) return '';
    var MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    return d.getDate() + ' ' + MES[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '');
}

// ---- La frase que lo resume ----
function ejFuFrase(u, cu, c, id) {
    var partes = [];
    if (u) {
        var hp = ejUsosMasHabitual(cu.partes, EJUSOS_PARTES);
        var hm = ejUsosMasHabitual(cu.md, EJUSOS_MD);
        var s = 'Lo has puesto en <b>' + ejUsosSesiones(u.n) + '</b>; la última, el ' + ejFuFechaCorta(u.ultima) + '.';
        if (hp.cual) s += ' ' + (hp.parte >= 0.6 ? 'Casi siempre' : 'Sobre todo') + ' en <b>' + hp.cual.toLowerCase() + '</b>';
        if (cu.med !== null) s += (hp.cual ? ', ' : ' Suele durar ') + 'unos <b>' + Math.round(cu.med) + ' minutos</b>';
        if (hp.cual || cu.med !== null) s += '.';
        if (hm.cual && hm.tot >= 4 && hm.parte >= 0.25) s += ' Tu día más repetido es <b>' + hm.cual + '</b>.';
        partes.push(s);
    } else {
        partes.push('Todavía no lo has usado en tus sesiones.');
    }
    if (c && c.n_sesiones) {
        var op = ejUsosMasHabitual(c.partes || {}, EJUSOS_PARTES), om = ejFuMin(c.min_mediana);
        var t = (u ? 'En otros equipos' : 'Otros equipos lo han puesto') + (u ? ' aparece en ' : ' en ') + '<b>' + ejUsosSesiones(c.n_sesiones) + '</b> de ' + ejUsosNum(c.n_clubes) + (c.n_clubes === 1 ? ' club' : ' clubes');
        if (op.cual) t += ', sobre todo en ' + op.cual.toLowerCase();
        if (om !== null) t += ', unos ' + om + ' minutos';
        t += '.';
        var extra = ejUsosEsTlc(id) ? (c.n_favoritas ? ejUsosNum(c.n_favoritas) + (c.n_favoritas === 1 ? ' entrenador lo tiene' : ' entrenadores lo tienen') + ' en favoritos.' : '')
            : (c.n_copias ? 'Se ha copiado ' + ejUsosVeces(c.n_copias) + '.' : '');
        if (extra) t += ' ' + extra;
        partes.push(t);
    } else if (!u) {
        partes.push('Cuando lo pongas, aquí verás qué día, en qué parte y con qué otras tareas lo usas.');
    }
    return partes;
}

// ---- La semana entre dos partidos ----
function ejFuSemana(tu, otros, ctxMd) {
    var totT = ejFuTotal(tu, EJUSOS_MD), totO = ejFuTotal(otros, EJUSOS_MD);
    if (!totT && !totO) return '';
    var maxT = 0, maxO = 0;
    EJUSOS_MD.forEach(function (k) { maxT = Math.max(maxT, (tu && tu[k]) || 0); maxO = Math.max(maxO, (otros && otros[k]) || 0); });
    var pctT = totT >= EJUSOS_MIN_GRAFICA, pctO = totO >= EJUSOS_MIN_GRAFICA;
    var X = [116, 176, 236, 326, 386, 446, 506, 566], Y = 62, RM = 25;
    var s = '<svg class="ejf-semana" viewBox="0 0 664 176" role="img" aria-label="Qué día de la semana se usa, entre un partido y el siguiente">';
    // el eje, de un partido al siguiente, con el corte entre "después" y "antes"
    s += '<path class="ejf-eje" d="M56 ' + Y + 'H268M294 ' + Y + 'H616"/>';
    if (ctxMd && EJUSOS_MD.indexOf(ctxMd) !== -1) {
        var xc = X[EJUSOS_MD.indexOf(ctxMd)];
        s += '<rect class="ejf-hoy" x="' + (xc - 29) + '" y="6" width="58" height="166" rx="10"/>';
    }
    [[44, 'Partido'], [630, 'Partido']].forEach(function (p) {
        s += '<circle class="ejf-balon" cx="' + p[0] + '" cy="' + Y + '" r="11"/><path class="ejf-balon-t" d="M' + (p[0] - 4.5) + ' ' + (Y - 2) + 'l4.5-3.5 4.5 3.5-1.7 5.5h-5.6z"/>'
            + '<text class="ejf-dia" x="' + p[0] + '" y="114">' + p[1] + '</text>';
    });
    EJUSOS_MD.forEach(function (k, i) {
        var nT = (tu && tu[k]) || 0, nO = (otros && otros[k]) || 0, x = X[i];
        // el área del círculo es proporcional al peso de ese día
        var rT = nT ? Math.max(4, RM * Math.sqrt(nT / maxT)) : 0, rO = nO ? Math.max(5, RM * Math.sqrt(nO / maxO)) : 0;
        s += '<circle class="ejf-punto" cx="' + x + '" cy="' + Y + '" r="2.5"/>';
        if (rT) s += '<circle class="ejf-tu' + (nT === maxT ? ' max' : '') + '" cx="' + x + '" cy="' + Y + '" r="' + rT.toFixed(1) + '"><title>Tú, ' + k + ': ' + ejUsosSesiones(nT) + '</title></circle>';
        if (rO) s += '<circle class="ejf-otros" cx="' + x + '" cy="' + Y + '" r="' + rO.toFixed(1) + '"><title>Otros equipos, ' + k + ': ' + ejUsosSesiones(nO) + '</title></circle>';
        s += '<text class="ejf-dia' + (ctxMd === k ? ' hoy' : '') + '" x="' + x + '" y="114">' + k + '</text>';
        if (totT) s += '<text class="ejf-val tu' + (nT ? '' : ' cero') + '" x="' + x + '" y="138">' + (pctT ? ejFuPct(nT, totT) + ' %' : nT) + '</text>';
        if (totO) s += '<text class="ejf-val otros' + (nO ? '' : ' cero') + '" x="' + x + '" y="' + (totT ? 160 : 138) + '">' + (pctO ? ejFuPct(nO, totO) + ' %' : nO) + '</text>';
    });
    if (totT) s += '<text class="ejf-fila" x="0" y="138">Tú</text>';
    if (totO) s += '<text class="ejf-fila" x="0" y="' + (totT ? 160 : 138) + '">Otros</text>';
    s += '</svg>';
    var nota = [];
    if (totT) nota.push('Tú: ' + ejUsosSesiones(totT) + ' con el día indicado' + (pctT ? '' : ' (pocas todavía para porcentajes)'));
    if (totO) nota.push('Otros equipos: ' + ejUsosSesiones(totO) + (pctO ? '' : ' (pocas todavía para porcentajes)'));
    return '<section class="ejf-caja"><h4>La semana</h4>'
        + '<p class="ejf-sub">Qué día se pone, de un partido al siguiente. Cuanto más grande el círculo, más veces.' + (ctxMd ? ' La sesión que estás montando es <b>' + ctxMd + '</b>.' : '') + '</p>'
        + '<div class="ejf-semana-caja">' + s + '</div><p class="ejf-nota">' + nota.join('. ') + '. MD-5 incluye MD-6.</p></section>';
}

// ---- La sesión por bloques ----
function ejFuSesion(tu, otros, ctxParte) {
    var totT = ejFuTotal(tu, EJUSOS_PARTES), totO = ejFuTotal(otros, EJUSOS_PARTES);
    if (!totT && !totO) return '';
    var pctT = totT >= EJUSOS_MIN_GRAFICA, pctO = totO >= EJUSOS_MIN_GRAFICA;
    var h = '<section class="ejf-caja"><h4>La sesión</h4><p class="ejf-sub">En qué parte del entrenamiento se pone.' + (ctxParte ? ' Ahora lo añadirías a <b>' + ctxParte.toLowerCase() + '</b>.' : '') + '</p><div class="ejf-bloques">';
    EJUSOS_PARTES.forEach(function (k) {
        var nT = (tu && tu[k]) || 0, nO = (otros && otros[k]) || 0;
        var fT = totT ? nT / totT : 0, fO = totO ? nO / totO : 0;
        h += '<div class="ejf-bloque' + (ctxParte === k ? ' aqui' : '') + (nT || nO ? '' : ' vacio') + '" title="' + k + (totT ? '. Tú: ' + ejUsosSesiones(nT) : '') + (totO ? '. Otros equipos: ' + ejUsosSesiones(nO) : '') + '">'
            + '<span class="ejf-vaso">' + (nT ? '<i class="tu" style="height:' + Math.max(6, Math.round(fT * 100)) + '%"></i>' : '')
            + (nO ? '<i class="otros" style="bottom:' + Math.min(97, Math.round(fO * 100)) + '%"></i>' : '') + '</span>'
            + '<b>' + k + '</b>'
            + (totT ? '<span class="ejf-val tu' + (nT ? '' : ' cero') + '">' + (pctT ? ejFuPct(nT, totT) + ' %' : nT) + '</span>' : '')
            + (totO ? '<span class="ejf-val otros' + (nO ? '' : ' cero') + '">' + (pctO ? ejFuPct(nO, totO) + ' %' : nO) + '</span>' : '')
            + '</div>';
    });
    return h + '</div></section>';
}

// ---- Duración y GPS, en una línea cada uno ----
function ejFuMedidas(cu, c, id) {
    var filas = [];
    var mt = cu ? ejFuMin(cu.med) : null, mo = c ? ejFuMin(c.min_mediana) : null;
    if (mt !== null || mo !== null) {
        var tope = Math.max(20, mt || 0, mo || 0) + 5;
        filas.push('<div class="ejf-medida"><b>Duración habitual</b><span class="ejf-regla">'
            + (mo !== null ? '<i class="otros" style="left:' + (mo / tope * 100).toFixed(1) + '%" title="Otros equipos: ' + mo + ' minutos"></i>' : '')
            + (mt !== null ? '<i class="tu" style="left:' + (mt / tope * 100).toFixed(1) + '%" title="Tú: ' + mt + ' minutos"></i>' : '')
            + '</span><span class="ejf-medida-txt">' + (mt !== null ? 'Tú, <b>' + mt + '′</b>' : '') + (mt !== null && mo !== null ? '. ' : '') + (mo !== null ? 'Otros equipos, <b>' + mo + '′</b>' : '') + '</span></div>');
    }
    var g = (typeof planGps !== 'undefined' && planGps && planGps.mapa) ? planGps.mapa[id] : null;
    if (g && !isNaN(parseFloat(g.td_min))) {
        filas.push('<div class="ejf-medida gps"><b>Tu medición con GPS</b><span class="ejf-medida-txt"><b>' + ejUsosNum(parseFloat(g.td_min)) + ' m/min</b> por jugador'
            + (parseFloat(g.hsr19_min) >= 0.05 ? ', alta velocidad <b>' + String(Math.round(parseFloat(g.hsr19_min) * 10) / 10).replace('.', ',') + ' m/min</b>' : '')
            + ', medido en ' + ejUsosSesiones(g.n_sesiones) + '</span></div>');
    }
    return filas.length ? '<section class="ejf-caja ejf-medidas">' + filas.join('') + '</section>' : '';
}

// ---- Con quién va ----
function ejFuJunto(filas, cual, titulo) {
    ejUsosRes.listas[cual] = filas || [];
    if (!filas || !filas.length) return '';
    return '<div class="ejf-junto"><h5>' + titulo + '</h5>' + filas.map(function (f, i) {
        return '<div class="ejf-par"><span><b>' + ejUsosEsc(f.titulo || 'Ejercicio') + '</b><em>Juntos en ' + ejUsosSesiones(f.n) + '</em></span>'
            + '<button type="button" class="ejf-btn" onclick="ejUsosJuntoVer(\'' + cual + '\',' + i + ')">Ver</button>'
            + '<button type="button" class="ejf-btn pri" onclick="ejUsosJuntoAnadir(\'' + cual + '\',' + i + ', this)">+ Añadir</button></div>';
    }).join('') + '</div>';
}

// ---- El informe entero ----
function ejFuHtml(id) {
    ejUsosRes.listas.tu = []; ejUsosRes.listas.com = [];
    var cargandoTu = !ejUsosRes.usos;
    var conOtros = ejUsosEsTlc(id) || !!ejUsosRes.global[id];
    var cargandoOtros = conOtros && !(id in ejUsosRes.global);
    if (cargandoTu) return '<p class="ejf-espera">Cargando cómo se usa…</p>';
    var u = ejUsosRes.usos[id] || null, cu = u ? ejUsosCuentas(u) : null;
    var c = ejUsosRes.global[id] || null;
    if (c && !c.n_sesiones) c = null;
    var ctx = ejUsosContexto();
    var h = '<div class="ejf-cab"><h4>Cómo se usa</h4>'
        + (c ? '<span class="ejf-leyenda"><i class="tu"></i>Tú<i class="otros"></i>Otros equipos</span>' : '')
        + '</div>';
    h += '<div class="ejf-frase">' + ejFuFrase(u, cu, c, id).map(function (p) { return '<p>' + p + '</p>'; }).join('') + (cargandoOtros ? '<p class="ejf-espera">Cargando lo de otros equipos…</p>' : '') + '</div>';
    if (!u && !c) return h;
    h += '<div class="ejf-rejilla">' + ejFuSemana(cu ? cu.md : null, c ? (c.md || {}) : null, ctx.md) + ejFuSesion(cu ? cu.partes : null, c ? (c.partes || {}) : null, ctx.parte) + '</div>';
    h += ejFuMedidas(cu, c, id);
    var juntoTu = u ? ejFuJunto(ejUsosJuntoPropio(id), 'tu', 'Lo sueles poner con') : '';
    var juntoOt = c ? ejFuJunto(Array.isArray(c.junto) ? c.junto : [], 'com', 'En otros equipos va con') : '';
    var ultimas = '';
    if (u) {
        var ult = u.filas.slice().sort(function (a, b) { return a.session_date < b.session_date ? 1 : (a.session_date > b.session_date ? -1 : 0); }).slice(0, 5);
        ultimas = '<div class="ejf-ultimas"><h5>Tus últimas sesiones</h5>' + ult.map(function (f) {
            var m = ejFuMin(f.minutos);
            return '<div class="ejf-ses"><span class="f">' + ejFuFechaCorta(f.session_date) + '</span><b>' + ejUsosEsc(f.session_name || 'Sesión') + '</b><span>' + ejUsosEsc(f.parte || '') + '</span><span class="m">' + (m !== null ? m + ' min' : '') + '</span></div>';
        }).join('') + '<button type="button" class="ejf-btn" onclick="ejUsosVer(\'' + ejUsosEsc(id) + '\')">Ver todas en el historial</button></div>';
    }
    if (juntoTu || juntoOt || ultimas) h += '<section class="ejf-caja ejf-pie">' + (juntoTu || juntoOt ? '<div class="ejf-juntos">' + juntoTu + juntoOt + '</div>' : '') + ultimas + '</section>';
    if (c) h += '<p class="ejf-nota">Lo de otros equipos suma las sesiones de todos los clubes de TopLiderCoach, sin nombres de club ni de entrenador. No cuenta las sesiones de ejemplo. Se actualiza cada noche.</p>';
    return h;
}
function ejFichaUsoPintar() {
    var det = document.getElementById('detalle-ejercicio');
    var id = det ? det.getAttribute('data-ejusos-id') : null;
    if (!id) return;
    var caja = det.querySelector('.ejf-uso');
    if (!caja) return;
    var html = ejFuHtml(id);
    if (caja.__html !== html) { caja.innerHTML = html; caja.__html = html; }
}

// ---- Lo que antes montaba las pestañas ahora monta el informe ----
function ejUsosPintarPanel() { ejFichaUsoPintar(); }
function ejUsosTab() { /* ya no hay pestañas */ }
function ejUsosMontarFicha() {
    var det = document.getElementById('detalle-ejercicio');
    if (!det) return;
    if (!det.__ejUsosObs && typeof MutationObserver !== 'undefined') {
        det.__ejUsosObs = new MutationObserver(function () { try { ejUsosMontarFicha(); } catch (e) { /* la ficha sigue sin el informe */ } });
        det.__ejUsosObs.observe(det, { childList: true });
    }
    var h3 = null;
    for (var k = 0; k < det.children.length; k++) if (det.children[k].tagName === 'H3') { h3 = det.children[k]; break; }
    if (!h3 || det.querySelector('.ejf-uso') || det.querySelector('.ejusos-tabs')) return;
    var id = ejUsosIdFicha();
    if (!id) return;
    ejUsosCss();
    var res = document.createElement('div');
    res.className = 'ejusos-pane on ejf-datos'; res.setAttribute('data-p', 'res');
    var hijos = Array.prototype.slice.call(det.children), boton = null;
    hijos.forEach(function (n) {
        if (n === h3) return;
        if (n.tagName === 'BUTTON' && /btn-primary/.test(n.className)) { boton = n; return; }   // "Añadir a Sesión" se queda fuera, abajo
        res.appendChild(n);
    });
    var uso = document.createElement('div');
    uso.className = 'ejf-uso';
    det.setAttribute('data-ejusos-id', id);
    ejUsosRes.tab = 'res';
    det.insertBefore(uso, boton); det.insertBefore(res, uso); det.insertBefore(h3, res);
    ejFichaUsoPintar();
    ejUsosPedirGlobal([id]);
    if (!ejUsosRes.usos || ejUsosRes.club !== clubId) ejUsosCargarResumen(false);
}
