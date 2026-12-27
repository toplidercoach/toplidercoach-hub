// =====================================================================
// Pizarra · La órbita
// Lo que se puede hacer con el objeto seleccionado gira a su alrededor:
// un arco de satélites (duplicar, voltear, girar, tamaño, color, editar,
// más opciones y borrar). Tamaño y giro no van a saltos: se abren como
// un dial que se arrastra y el objeto cambia en vivo. El color se abre
// como un abanico de muestras.
// Se carga después de ejercicios.js y sustituye a la barra que salía
// junto al objeto. Llama a las mismas funciones de siempre (ejObjDuplicar,
// ejObjVoltear, ejObjColor, ejObjMas, ejObjBorrar, ejEditarTexto).
// =====================================================================
var ejOrb = {
    dial: null,        // null | 'tam' | 'giro'
    firma: '',         // qué hay seleccionado, para saber cuándo nace la órbita
    html: '',
    geo: null,         // geometría con la que se pintó
    arrastre: null     // datos del arrastre de un dial
};
var EJ_ORB_IC = {
    tam: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3.5v2.6M12 17.9v2.6M3.5 12h2.6M17.9 12h2.6"/><circle cx="12" cy="12" r="8.5" stroke-dasharray="2.6 3.2"/>',
    giro: '<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20.5 3.5v4.2h-4.2"/>'
};
function ejOrbIcono(ic) {
    return '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (EJ_ORB_IC[ic] || EJ_OBJ_IC[ic]) + '</svg>';
}
function ejOrbSinMovimiento() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }

// ---- Abrir y cerrar lo que cuelga de un satélite ----
function ejOrbColor() { ejOrb.dial = null; ejP._objPaleta = !ejP._objPaleta; ejObjBar(); }
function ejOrbDial(cual) { ejP._objPaleta = false; ejOrb.dial = ejOrb.dial === cual ? null : cual; ejObjBar(); }
function ejOrbHacer(fn, arg) { ejOrb.dial = null; ejP._objPaleta = false; window[fn](arg); }

// ---- Valores de tamaño y giro de la selección ----
function ejOrbEscalables(s) { return s.items.filter(function (it) { return it.type === 'player' || it.type === 'equipment'; }); }
function ejOrbGirables(s) { return s.items.filter(function (it) { return it.type === 'equipment'; }); }
function ejOrbTope(it) { return it.type === 'player' ? 2.5 : 3.0; }
function ejOrbEscala(it) { return it.obj.scale != null ? it.obj.scale : 1; }

// Un paso de tamaño o de giro (botones − y +, teclas de flecha): igual que siempre, de 15 en 15
function ejOrbPaso(cual, dir) {
    if (cual === 'tam') ejObjTam(dir > 0 ? 'up' : 'down'); else ejObjGirar(dir > 0 ? 15 : -15);
}
function ejOrbTecla(e, cual) {
    var k = e.key;
    if (k === 'ArrowRight' || k === 'ArrowUp') { e.preventDefault(); ejOrbPaso(cual, 1); ejOrbFoco(cual); }
    else if (k === 'ArrowLeft' || k === 'ArrowDown') { e.preventDefault(); ejOrbPaso(cual, -1); ejOrbFoco(cual); }
    else if (k === 'Escape') { ejOrb.dial = null; ejObjBar(); }
}
function ejOrbFoco(cual) { var t = document.querySelector('#ej-orbita .ejo-pomo'); if (t && cual) t.focus(); }

// ---- Arrastre de los diales: el objeto cambia mientras se mueve el pomo ----
function ejOrbArrastreIni(e, cual) {
    var s = ejObjSel();
    var g = ejOrb.geo;
    if (!s || !g) return;
    e.preventDefault();
    e.stopPropagation();
    var area = document.getElementById('ej-canvas-area');
    var items = cual === 'tam' ? ejOrbEscalables(s) : ejOrbGirables(s);
    if (!items.length) return;
    ejSaveHistory();
    ejOrb.arrastre = {
        cual: cual, items: items, movido: false,
        ini: items.map(function (it) { return cual === 'tam' ? ejOrbEscala(it) : (it.obj.rotation || 0); }),
        ar: area.getBoundingClientRect(),
        a0: null
    };
    var pomo = e.currentTarget;
    try { pomo.setPointerCapture(e.pointerId); } catch (err) { /* sin captura */ }
    document.getElementById('ej-orbita').classList.add('arrastrando');
    ejOrbArrastreMov(e);
}
function ejOrbAngulo(e, cx, cy) {
    var d = ejOrb.arrastre;
    return Math.atan2(e.clientY - d.ar.top - cy, e.clientX - d.ar.left - cx);
}
function ejOrbArrastreMov(e) {
    var d = ejOrb.arrastre, g = ejOrb.geo;
    if (!d || !g) return;
    var pomo = document.querySelector('#ej-orbita .ejo-pomo');
    var txt = document.querySelector('#ej-orbita .ejo-valor');
    if (d.cual === 'tam') {
        // El pomo recorre el arco del dial: de un extremo (30 %) al otro (el tope)
        var a = ejOrbAngulo(e, g.cx, g.cy);
        var rel = a - g.base;
        while (rel > Math.PI) rel -= 2 * Math.PI;
        while (rel < -Math.PI) rel += 2 * Math.PI;
        var t = Math.max(0, Math.min(1, (rel * g.sentido + g.dialMedio) / (2 * g.dialMedio)));
        var tope0 = ejOrbTope(d.items[0]);
        var v0 = 0.3 + t * (tope0 - 0.3);
        var delta = v0 - d.ini[0];
        d.items.forEach(function (it, i) {
            it.obj.scale = Math.round(Math.max(0.3, Math.min(ejOrbTope(it), d.ini[i] + delta)) * 100) / 100;
        });
        var p = ejOrbDialPunto(g, (ejOrbEscala(d.items[0]) - 0.3) / (tope0 - 0.3));
        if (pomo) { pomo.style.left = p.x + 'px'; pomo.style.top = p.y + 'px'; pomo.setAttribute('aria-valuenow', Math.round(ejOrbEscala(d.items[0]) * 100)); }
        if (txt) txt.textContent = Math.round(ejOrbEscala(d.items[0]) * 100) + ' %';
    } else {
        // El pomo da la vuelta al objeto: su ángulo es el giro, de 15 en 15 grados
        var ang = ejOrbAngulo(e, g.ox, g.oy) * 180 / Math.PI + 90;
        if (d.a0 === null) d.a0 = ang - d.ini[0];
        var giro = Math.round((ang - d.a0) / 15) * 15;
        var dg = giro - d.ini[0];
        d.items.forEach(function (it, i) { it.obj.rotation = (((d.ini[i] + dg) % 360) + 360) % 360; });
        var r0 = d.items[0].obj.rotation || 0;
        var pg = ejOrbGiroPunto(g, r0);
        if (pomo) { pomo.style.left = pg.x + 'px'; pomo.style.top = pg.y + 'px'; pomo.setAttribute('aria-valuenow', r0); }
        if (txt) txt.textContent = r0 + '°';
    }
    d.movido = true;
    ejRenderSVG();
}
function ejOrbArrastreFin() {
    var d = ejOrb.arrastre;
    if (!d) return;
    ejOrb.arrastre = null;
    var o = document.getElementById('ej-orbita');
    if (o) o.classList.remove('arrastrando');
    ejObjTrasCambio();
}

// ---- Geometría ----
function ejOrbPunto(g, r, grados) {
    var a = g.base + grados * Math.PI / 180;
    return { x: g.cx + r * Math.cos(a), y: g.cy + r * Math.sin(a) };
}
function ejOrbDialPunto(g, t) {
    var a = g.base + g.sentido * (-g.dialMedio + t * 2 * g.dialMedio);
    return { x: g.cx + g.r2 * Math.cos(a), y: g.cy + g.r2 * Math.sin(a) };
}
function ejOrbGiroPunto(g, giro) {
    var a = (giro - 90) * Math.PI / 180;
    return { x: g.ox + g.rg * Math.cos(a), y: g.oy + g.rg * Math.sin(a) };
}
function ejOrbArco(cx, cy, r, a0, a1) {
    var p0 = { x: cx + r * Math.cos(a0), y: cy + r * Math.sin(a0) };
    var p1 = { x: cx + r * Math.cos(a1), y: cy + r * Math.sin(a1) };
    var largo = Math.abs(a1 - a0) > Math.PI ? 1 : 0;
    var barrido = a1 > a0 ? 1 : 0;
    return 'M' + p0.x.toFixed(1) + ' ' + p0.y.toFixed(1) + 'A' + r.toFixed(1) + ' ' + r.toFixed(1) + ' 0 ' + largo + ' ' + barrido + ' ' + p1.x.toFixed(1) + ' ' + p1.y.toFixed(1);
}

// ---- Pintado: sustituye a la barra junto al objeto ----
function ejObjBar() {
    var area = document.getElementById('ej-canvas-area');
    var svg = document.getElementById('ej-svg');
    if (!area || !svg) return;
    if (ejOrb.arrastre) return; // mientras se arrastra un dial, la órbita se queda quieta bajo el dedo
    var viejo = document.getElementById('ej-objbar');
    if (viejo) viejo.remove();
    var orb = document.getElementById('ej-orbita');
    if (!orb) { orb = document.createElement('div'); orb.id = 'ej-orbita'; area.appendChild(orb); ejOrb.html = ''; }
    var s = ejObjSel();
    if (!s || ejP._objBarQuieta || ejP.activeTool !== 'select' || ejP.isDragging || ejP.isDrawing || ejP.isPlaying || ejP._presentOn || ejP._marquee) {
        orb.style.display = 'none'; ejP._objPaleta = false; ejOrb.dial = null; ejOrb.firma = ''; return;
    }
    var uno = s.varios ? null : s.items[0];
    var hay = function (t) { return s.items.some(function (it) { return it.type === t; }); };
    var firma = s.items.map(function (it) { return it.type + it.obj.id; }).join(',');
    var nace = firma !== ejOrb.firma;
    if (nace) { ejOrb.dial = null; ejP._objPaleta = false; }
    ejOrb.firma = firma;
    if (ejOrb.dial === 'tam' && !ejOrbEscalables(s).length) ejOrb.dial = null;
    if (ejOrb.dial === 'giro' && !ejOrbGirables(s).length) ejOrb.dial = null;

    // Caja de la selección, en coordenadas del área de trabajo
    var ar = area.getBoundingClientRect();
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    s.items.forEach(function (it) {
        var n = svg.querySelector('[data-id="' + it.obj.id + '"][data-type="' + it.type + '"]');
        if (!n) return;
        var r = n.getBoundingClientRect();
        if (r.left < x0) x0 = r.left; if (r.top < y0) y0 = r.top; if (r.right > x1) x1 = r.right; if (r.bottom > y1) y1 = r.bottom;
    });
    if (x0 === Infinity) { orb.style.display = 'none'; return; }
    x0 -= ar.left; x1 -= ar.left; y0 -= ar.top; y1 -= ar.top;

    // Satélites
    var sat = [];
    if (s.varios) sat.push({ n: s.items.length });
    sat.push({ ic: 'dup', fn: 'ejOrbHacer(\'ejObjDuplicar\')', t: 'Duplicar' });
    if (s.varios || (uno && uno.type === 'line')) {
        sat.push({ ic: 'fh', fn: 'ejOrbHacer(\'ejObjVoltear\',\'h\')', t: s.varios ? 'Voltear el grupo en horizontal (espejo izquierda-derecha)' : 'Voltear en horizontal' });
        sat.push({ ic: 'fv', fn: 'ejOrbHacer(\'ejObjVoltear\',\'v\')', t: s.varios ? 'Voltear el grupo en vertical (espejo arriba-abajo)' : 'Voltear en vertical' });
    }
    if (hay('equipment')) sat.push({ ic: 'giro', fn: 'ejOrbDial(\'giro\')', t: 'Girar: arrastra el pomo alrededor del objeto', on: ejOrb.dial === 'giro' });
    if (hay('equipment') || hay('player')) sat.push({ ic: 'tam', fn: 'ejOrbDial(\'tam\')', t: 'Tamaño: arrastra el pomo para hacerlo más grande o más pequeño', on: ejOrb.dial === 'tam' });
    var col = null;
    if (uno) {
        var colJug = uno.type === 'player' && uno.obj.number == 1 && uno.obj.team !== 'tarea' && !uno.obj.colorFijo && !uno.obj.sinPortero
            ? (ejEsRival(uno.obj) ? ejP.rivalGkColor : ejP.myGkColor) : uno.obj.color;
        col = uno.type === 'player' ? ejFichaColores(uno.obj, colJug).fill : (uno.obj.color || '#94a3b8');
        sat.push({ color: col, fn: 'ejOrbColor()', t: 'Color', on: !!ejP._objPaleta });
        if (uno.type === 'text') sat.push({ ic: 'ed', fn: 'ejOrbHacer(\'ejEditarTexto\')', t: 'Editar el texto' });
        sat.push({ ic: 'mas', fn: 'ejObjMas()', t: 'Más opciones en el panel' });
    }
    sat.push({ ic: 'del', fn: 'ejObjBorrar()', t: 'Borrar (también arrastrando al borde inferior del campo)', cls: 'borrar' });

    // Arco: el centro de curvatura queda hacia el objeto; el arco pasa a 30 px de su caja
    var PASO = 44, HOLG = 30;
    var n = sat.length;
    var medio = Math.min(x1 - x0, y1 - y0) / 2;
    var R = Math.max((n - 1) * PASO / 3.3, Math.min(medio, 150) + HOLG, 80);
    var abierto = ejP._objPaleta ? 'color' : ejOrb.dial;
    var extra = abierto === 'color' ? 78 : abierto ? 64 : 0;
    var arriba = (y0 - HOLG - 22 - extra) >= 4 || (y1 + HOLG + 22 + extra) > ar.height - 4;
    var g = { sentido: arriba ? 1 : -1, base: arriba ? -Math.PI / 2 : Math.PI / 2, r: R, r2: R + 44 };
    g.cx = (x0 + x1) / 2;
    g.cy = arriba ? (y0 - HOLG + R) : (y1 + HOLG - R);
    g.ox = (x0 + x1) / 2; g.oy = (y0 + y1) / 2;
    g.rg = Math.max(Math.min(Math.max(x1 - x0, y1 - y0) / 2, 150) + HOLG + 44, 96);
    var pasoG = PASO / R * 180 / Math.PI;
    // Que el arco no se salga por los lados
    var semi = R * Math.sin(Math.min(Math.PI / 2, (n - 1) / 2 * PASO / R)) + 24;
    if (abierto) semi = Math.max(semi, (R + 44) * Math.sin(Math.min(Math.PI / 2, 62 * Math.PI / 180)) + 24);
    if (g.cx - semi < 4) g.cx = 4 + semi;
    if (g.cx + semi > ar.width - 4) g.cx = ar.width - 4 - semi;
    g.dialMedio = 58 * Math.PI / 180;
    ejOrb.geo = g;

    var h = '';
    var a0 = -(n - 1) / 2 * pasoG, a1 = (n - 1) / 2 * pasoG;
    var guia = ejOrbArco(g.cx, g.cy, R, g.base + (a0 - 9) * Math.PI / 180 * 1, g.base + (a1 + 9) * Math.PI / 180);
    var trazos = '<path class="ejo-guia" d="' + guia + '"/>';

    sat.forEach(function (st, i) {
        var grados = (a0 + i * pasoG) * g.sentido;
        var p = ejOrbPunto(g, R, grados);
        var pos = 'left:' + p.x.toFixed(1) + 'px;top:' + p.y.toFixed(1) + 'px;--i:' + i;
        if (st.n) { h += '<span class="ejo-sat ejo-num" style="' + pos + '" title="' + st.n + ' objetos seleccionados">' + st.n + '</span>'; return; }
        h += '<button type="button" class="ejo-sat' + (st.cls ? ' ' + st.cls : '') + (st.on ? ' on' : '') + '" style="' + pos + '" onclick="' + st.fn + '" title="' + st.t + '" aria-label="' + st.t + '"'
            + (st.on !== undefined ? ' aria-expanded="' + (!!st.on) + '"' : '') + '>'
            + (st.color ? '<i style="background:' + st.color + '"></i>' : ejOrbIcono(st.ic)) + '</button>';
    });

    if (abierto === 'color' && uno) {
        var ops = uno.type === 'player'
            ? Object.keys(EJ_TEAM_COLORS).map(function (k) { var c = EJ_TEAM_COLORS[k]; return [k, c.striped ? 'repeating-linear-gradient(90deg,' + c.fill + ' 0 4px,' + (c.fill2 || '#fff') + ' 4px 8px)' : c.fill, c.name]; })
            : uno.type === 'equipment'
                ? EJ_EQUIP_COLORS.map(function (c) { return [c.c === null ? 'null' : c.c, c.c || 'conic-gradient(#ef4444,#eab308,#22c55e,#3b82f6,#ef4444)', c.n]; })
                : EJ_LINE_COLORS.map(function (c) { return [c.c, c.c, c.n]; });
        var actual = uno.obj.color === null || uno.obj.color === undefined ? 'null' : String(uno.obj.color);
        // Abanico: una o dos filas de muestras sobre arcos exteriores
        var porFila = Math.max(6, Math.floor((R + 44) * 2.05 / 31) + 1);
        var filas = [ops.slice(0, porFila), ops.slice(porFila)];
        filas.forEach(function (fila, f) {
            var rr = R + 44 + f * 32;
            var pasoC = 31 / rr * 180 / Math.PI;
            fila.forEach(function (o, i) {
                var p = ejOrbPunto(g, rr, (-(fila.length - 1) / 2 + i) * pasoC * g.sentido);
                h += '<button type="button" class="ejo-muestra' + (o[0] === actual ? ' on' : '') + '" style="left:' + p.x.toFixed(1) + 'px;top:' + p.y.toFixed(1) + 'px;background:' + o[1] + ';--i:' + (i + f * 3) + '" title="' + o[2] + '" aria-label="Color ' + o[2] + '" onclick="ejObjColor(\'' + o[0] + '\')"></button>';
            });
        });
    } else if (abierto === 'tam') {
        var it0 = ejOrbEscalables(s)[0];
        var tope = ejOrbTope(it0), esc = ejOrbEscala(it0);
        var t = (esc - 0.3) / (tope - 0.3);
        var da0 = g.base - g.sentido * g.dialMedio, da1 = g.base + g.sentido * g.dialMedio;
        trazos += '<path class="ejo-pista" d="' + ejOrbArco(g.cx, g.cy, g.r2, Math.min(da0, da1), Math.max(da0, da1)) + '"/>';
        // marca del 100 %
        var t100 = (1 - 0.3) / (tope - 0.3);
        var m0 = ejOrbDialPunto({ cx: g.cx, cy: g.cy, base: g.base, sentido: g.sentido, dialMedio: g.dialMedio, r2: g.r2 - 7 }, t100);
        var m1 = ejOrbDialPunto({ cx: g.cx, cy: g.cy, base: g.base, sentido: g.sentido, dialMedio: g.dialMedio, r2: g.r2 + 7 }, t100);
        trazos += '<path class="ejo-marca" d="M' + m0.x.toFixed(1) + ' ' + m0.y.toFixed(1) + 'L' + m1.x.toFixed(1) + ' ' + m1.y.toFixed(1) + '"/>';
        var pm = ejOrbDialPunto(g, 0), pM = ejOrbDialPunto(g, 1), pp = ejOrbDialPunto(g, t);
        var fuera = function (p, d) { var a = Math.atan2(p.y - g.cy, p.x - g.cx) + d * g.sentido * 0.24 * 100 / g.r2; return { x: g.cx + g.r2 * Math.cos(a), y: g.cy + g.r2 * Math.sin(a) }; };
        var bm = fuera(pm, -1), bM = fuera(pM, 1);
        h += '<button type="button" class="ejo-paso" style="left:' + bm.x.toFixed(1) + 'px;top:' + bm.y.toFixed(1) + 'px" onclick="ejOrbPaso(\'tam\',-1)" title="Más pequeño" aria-label="Más pequeño">−</button>'
            + '<button type="button" class="ejo-paso" style="left:' + bM.x.toFixed(1) + 'px;top:' + bM.y.toFixed(1) + 'px" onclick="ejOrbPaso(\'tam\',1)" title="Más grande" aria-label="Más grande">+</button>'
            + '<div class="ejo-pomo" role="slider" tabindex="0" aria-label="Tamaño" aria-valuemin="30" aria-valuemax="' + Math.round(tope * 100) + '" aria-valuenow="' + Math.round(esc * 100) + '" style="left:' + pp.x.toFixed(1) + 'px;top:' + pp.y.toFixed(1) + 'px" onpointerdown="ejOrbArrastreIni(event,\'tam\')" onpointermove="ejOrbArrastreMov(event)" onpointerup="ejOrbArrastreFin()" onpointercancel="ejOrbArrastreFin()" onkeydown="ejOrbTecla(event,\'tam\')"></div>';
        var pv = ejOrbPunto(g, g.r2 + 30, 0);
        h += '<span class="ejo-valor" style="left:' + pv.x.toFixed(1) + 'px;top:' + pv.y.toFixed(1) + 'px">' + Math.round(esc * 100) + ' %</span>';
    } else if (abierto === 'giro') {
        var r0 = ejOrbGirables(s)[0].obj.rotation || 0;
        trazos += '<circle class="ejo-pista" cx="' + g.ox.toFixed(1) + '" cy="' + g.oy.toFixed(1) + '" r="' + g.rg.toFixed(1) + '"/>';
        for (var k = 0; k < 24; k++) {
            var ak = (k * 15 - 90) * Math.PI / 180, largoT = k % 6 === 0 ? 7 : 3.5;
            trazos += '<path class="ejo-marca' + (k % 6 === 0 ? '' : ' fina') + '" d="M' + (g.ox + (g.rg - largoT) * Math.cos(ak)).toFixed(1) + ' ' + (g.oy + (g.rg - largoT) * Math.sin(ak)).toFixed(1)
                + 'L' + (g.ox + (g.rg + largoT) * Math.cos(ak)).toFixed(1) + ' ' + (g.oy + (g.rg + largoT) * Math.sin(ak)).toFixed(1) + '"/>';
        }
        var pgi = ejOrbGiroPunto(g, r0);
        h += '<div class="ejo-pomo" role="slider" tabindex="0" aria-label="Giro" aria-valuemin="0" aria-valuemax="345" aria-valuenow="' + r0 + '" style="left:' + pgi.x.toFixed(1) + 'px;top:' + pgi.y.toFixed(1) + 'px" onpointerdown="ejOrbArrastreIni(event,\'giro\')" onpointermove="ejOrbArrastreMov(event)" onpointerup="ejOrbArrastreFin()" onpointercancel="ejOrbArrastreFin()" onkeydown="ejOrbTecla(event,\'giro\')"></div>';
        h += '<span class="ejo-valor" style="left:' + g.ox.toFixed(1) + 'px;top:' + (g.oy + g.rg + 24).toFixed(1) + 'px">' + r0 + '°</span>';
    }

    var html = '<svg class="ejo-trazos" aria-hidden="true">' + trazos + '</svg>' + h;
    orb.style.display = 'block';
    orb.classList.toggle('nace', nace && !ejOrbSinMovimiento());
    if (html !== ejOrb.html) {
        var conFoco = document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('ejo-pomo');
        orb.innerHTML = html;
        ejOrb.html = html;
        if (conFoco) ejOrbFoco(ejOrb.dial);
    }
}
// Clic fuera de la órbita: se cierra el dial o el abanico que estuviera abierto
document.addEventListener('pointerdown', function (e) {
    if (!ejOrb.dial && !ejP._objPaleta) return;
    if (e.target && e.target.closest && e.target.closest('#ej-orbita')) return;
    ejOrb.dial = null; ejP._objPaleta = false;
}, true);
