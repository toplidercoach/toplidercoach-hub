// =====================================================================
// Mi Club · El vestuario (equipación y petos)
// Las cuatro camisetas cuelgan de un perchero. La elegida sale al
// escenario: se señala la pieza (camiseta, dibujo, pantalón) con su
// etiqueta o tocando la prenda, se le da color en una carta de colores
// y los dibujos pasan de uno en uno, con los vecinos asomando detrás.
// Al lado posa el once para la foto, con su portero. Debajo, los petos
// y una tarea de muestra dibujada como en la pizarra.
// Se carga después de equipacion.js y sustituye a su pantalla (eqPintar).
// Guardar, leer y todo lo demás siguen siendo las funciones de siempre.
// =====================================================================
var eqVest = { pieza: 'c1' };
var EQ_VEST_KITS = { jug1: ['Primera', 'Jugadores'], jug2: ['Segunda', 'Jugadores'], por1: ['Portero', 'Primera'], por2: ['Portero', 'Segunda'] };
var EQ_VEST_DIBUJOS = {
    liso: 'Lisa', mitadV: 'Partida en dos', mitadH: 'Dos alturas', lineaV: 'Franja central', lineaH: 'Franja al pecho', diagonal: 'Banda cruzada',
    rayasV: 'A rayas', rayasH: 'A franjas', rayasD: 'Rayas en diagonal', cruz: 'Con cruz', damero: 'Ajedrezada', mangas: 'Mangas distintas'
};
var EQ_VEST_COLORES = { '#ffffff': 'Blanco', '#111827': 'Negro', '#1d4ed8': 'Azul', '#0ea5e9': 'Celeste', '#16a34a': 'Verde', '#facc15': 'Amarillo', '#f97316': 'Naranja', '#ea580c': 'Naranja', '#dc2626': 'Rojo', '#7c3aed': 'Morado', '#9333ea': 'Morado', '#7f1d1d': 'Granate', '#84cc16': 'Lima', '#1e3a8a': 'Azul marino' };

function eqVestNombreColor(c) { return EQ_VEST_COLORES[String(c).toLowerCase()] || String(c).toUpperCase(); }
function eqVestPieza(p) { eqVest.pieza = p; eqPintar(); }
function eqVestColor(c) {
    if (eqVest.pieza === 'c2') eqColorC2(c); else if (eqVest.pieza === 'p') eqColorP(c); else eqColorC1(c);
}
function eqVestDibujoPaso(d) {
    var kit = eqEstado.cfg.kits[eqEstado.kit];
    var i = EQ_DISENOS.findIndex(function (x) { return x[0] === kit.d; });
    eqDiseno(EQ_DISENOS[(i + d + EQ_DISENOS.length) % EQ_DISENOS.length][0]);
}
// Carta de colores: una tira continua, como un muestrario; la elegida sobresale y dice su nombre
function eqVestCarta(lista, actual, accion, etiqueta, clave) {
    var act = String(actual).toLowerCase();
    var esLista = lista.some(function (c) { return c.toLowerCase() === act; });
    return '<div class="eqv-carta" role="group" aria-label="' + etiqueta + '">' + lista.map(function (c, i) {
        var on = c.toLowerCase() === act;
        return '<button type="button" data-eqv="' + clave + '-' + i + '" class="' + (on ? 'on' : '') + '" aria-pressed="' + on + '" style="--c:' + c + '" title="' + eqVestNombreColor(c) + '" aria-label="' + eqVestNombreColor(c) + '" onclick="' + accion + '(\'' + c + '\')">' + (on ? '<span>' + eqVestNombreColor(c) + '</span>' : '') + '</button>';
    }).join('') + '<label class="eqv-otro' + (esLista ? '' : ' on') + '" style="--c:' + (esLista ? 'conic-gradient(#ef4444,#eab308,#22c55e,#3b82f6,#a855f7,#ef4444)' : actual) + '" title="Elegir cualquier otro color"><input type="color" value="' + actual + '" aria-label="Otro color" onchange="' + accion + '(this.value)"><span>' + (esLista ? 'Otro' : actual.toUpperCase()) + '</span></label></div>';
}
function eqVestPercha() { return '<svg class="eqv-percha" viewBox="0 -6 120 40" aria-hidden="true"><path d="M60 14V8a5 5 0 1 0-5-5" fill="none" stroke="#64748b" stroke-width="2.2" stroke-linecap="round"/><path d="M60 14 18 32h84z" fill="none" stroke="#64748b" stroke-width="2.2" stroke-linejoin="round"/></svg>'; }
function eqVestPetoSVG(color, ancho) {
    return '<svg viewBox="0 0 120 124" width="' + ancho + '" height="' + Math.round(ancho * 124 / 120) + '" style="display:block" aria-hidden="true">'
        + '<path d="M40 10 Q60 34 80 10 L94 16 Q84 36 92 52 L92 112 L28 112 L28 52 Q36 36 26 16 Z" fill="' + color + '" stroke="#64748b" stroke-width="1.8" stroke-linejoin="round"/>'
        + '<path d="M40 10 Q60 34 80 10" fill="none" stroke="rgba(15,23,42,.35)" stroke-width="3" stroke-linecap="round"/></svg>';
}
// Ficha redonda con el dibujo de la camiseta, como en la pizarra
function eqVestFicha(x, y, k, r) {
    var id = 'eqv' + (++_eqN);
    return '<defs><clipPath id="' + id + '"><circle cx="' + x + '" cy="' + y + '" r="' + r + '"/></clipPath></defs><g clip-path="url(#' + id + ')">' + eqDibujo(k.d, k.c1, k.c2, x - r, y - r, r * 2, r * 2) + '</g>'
        + '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="none" stroke="rgba(248,250,252,.85)" stroke-width="1.5"/>';
}

// ---- La foto del once: seis de pie y cinco agachados, con su portero ----
function eqVestFoto() {
    var c = eqEstado.cfg, segunda = eqEstado.kit === 'jug2' || eqEstado.kit === 'por2';
    var jug = c.kits[segunda ? 'jug2' : 'jug1'], por = c.kits[segunda ? 'por2' : 'por1'];
    var fila = function (n, portero, ancho, cls) {
        var h = '<div class="eqv-fila ' + cls + '">';
        for (var i = 0; i < n; i++) h += '<span' + (i === portero ? ' class="por"' : '') + '><i class="eqv-cabeza"></i>' + eqCamisetaSVG(i === portero ? por : jug, ancho) + '</span>';
        return h + '</div>';
    };
    return '<div class="eqv-foto" role="img" aria-label="Tu once posando con la ' + (segunda ? 'segunda' : 'primera') + ' equipación y su portero">'
        + fila(6, 0, 70, 'pie') + fila(5, -1, 78, 'agachados') + '<div class="eqv-cesped"></div></div>'
        + '<p class="eqv-foto-pie"><span>En la pizarra salen así</span><svg viewBox="0 0 84 34" width="84" height="34" aria-hidden="true">' + eqVestFicha(17, 17, jug, 13) + eqVestFicha(57, 17, por, 13) + '</svg></p>';
}

// ---- Una tarea de muestra, dibujada como en la pizarra ----
// Juego de posición de 4 contra 4 con 3 comodines y, al salir, oleada de 3 contra 2 hacia portería
function eqVestTarea() {
    var t = eqEstado.cfg.tarea, s = '';
    var es = function (r) { return eqEstado.rol === r; };
    var f = function (x, y, rol) {
        return (es(rol) ? '<circle cx="' + x + '" cy="' + y + '" r="16" fill="none" stroke="#fde68a" stroke-width="2.5"/>' : '')
            + '<circle cx="' + x + '" cy="' + y + '" r="11" fill="' + t[rol] + '" stroke="rgba(0,0,0,.6)" stroke-width="1.5"/>';
    };
    var pase = function (d) { return '<path d="' + d + '" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="6 6" stroke-linecap="round" marker-end="url(#eqvp)"/>'; };
    var carrera = function (d) { return '<path d="' + d + '" fill="none" stroke="#fde68a" stroke-width="2.2" stroke-linecap="round" marker-end="url(#eqvc)"/>'; };
    s += '<defs><marker id="eqvp" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#fff"/></marker>'
        + '<marker id="eqvc" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#fde68a"/></marker></defs>';
    // medio campo con su área y su portería a la derecha
    s += '<rect width="520" height="300" rx="10" fill="#1f7a3a"/>';
    s += '<g fill="none" stroke="rgba(255,255,255,.9)" stroke-width="2"><rect x="14" y="14" width="492" height="272" rx="2"/><path d="M506 62H412v176h94M506 108h-40v84h40"/><path d="M412 118a44 44 0 0 0 0 64"/><path d="M14 104a46 46 0 0 1 0 92"/></g>'
        + '<rect x="506" y="124" width="9" height="52" fill="none" stroke="#fff" stroke-width="2"/><circle cx="446" cy="150" r="2.5" fill="#fff"/>';
    // el cuadro del juego de posición
    s += '<rect x="48" y="52" width="216" height="196" fill="rgba(255,255,255,.07)" stroke="#fff" stroke-width="2" stroke-dasharray="8 7"/>';
    // pases del juego de posición y salida hacia la oleada
    s += pase('M60 150L118 96') + pase('M132 92L190 140') + pase('M204 150L246 150') + pase('M262 150C300 120 316 100 338 92');
    s += carrera('M352 96C380 110 392 124 404 134') + carrera('M344 210C372 204 392 190 404 176');
    // comodines: uno en cada fondo y uno dentro
    s += f(48, 150, 'comodin') + f(264, 150, 'comodin') + f(196, 150, 'comodin');
    // peto 1 abierto en los lados, peto 2 presionando dentro
    [[124, 86], [124, 214], [220, 80], [224, 220]].forEach(function (p) { s += f(p[0], p[1], 'peto1'); });
    [[150, 132], [160, 180], [104, 150], [208, 112]].forEach(function (p) { s += f(p[0], p[1], 'peto2'); });
    // oleada: tres atacantes de peto 3 contra dos defensores de peto 4 y portero
    [[340, 92], [330, 150], [340, 212]].forEach(function (p) { s += f(p[0], p[1], 'peto3'); });
    [[420, 128], [424, 176]].forEach(function (p) { s += f(p[0], p[1], 'peto4'); });
    s += f(492, 150, 'portero');
    return '<svg class="eqv-campo" viewBox="0 0 520 300" role="img" aria-label="Tarea de muestra con tus colores: juego de posición de cuatro contra cuatro con tres comodines y oleada de tres contra dos con portero">' + s + '</svg>'
        + '<p class="eqv-campo-pie">Juego de posición de 4 contra 4 con 3 comodines y, al salir, oleada de 3 contra 2 con portero.</p>';
}

// ---- La pantalla ----
function eqPintar() {
    var cont = document.getElementById('config-equipacion');
    if (!cont) return;
    var st = eqEstado, c = st.cfg, kit = c.kits[st.kit];
    var nk = EQ_VEST_KITS[st.kit] || ['', ''];
    var liso = kit.d === 'liso';
    var PIEZAS = [['c1', 'Camiseta', kit.c1], ['c2', liso ? 'Cuello' : 'Dibujo y cuello', kit.c2], ['p', 'Pantalón', kit.p]];
    if (!PIEZAS.some(function (p) { return p[0] === eqVest.pieza; })) eqVest.pieza = 'c1';
    var pieza = PIEZAS.find(function (p) { return p[0] === eqVest.pieza; });
    var nombreRol = (EQ_ROLES.find(function (r) { return r[0] === st.rol; }) || [])[1] || '';
    var foco = document.activeElement && document.activeElement.getAttribute ? document.activeElement.getAttribute('data-eqv') : null;
    var nD = EQ_DISENOS.length, iD = EQ_DISENOS.findIndex(function (x) { return x[0] === kit.d; });
    var vecino = function (salto) { return EQ_DISENOS[(iD + salto + nD) % nD][0]; };
    var etiqueta = function (p, lado) {
        var on = eqVest.pieza === p[0];
        return '<button type="button" data-eqv="pieza-' + p[0] + '" class="eqv-etiqueta ' + lado + ' ' + p[0] + (on ? ' on' : '') + '" aria-pressed="' + on + '" onclick="eqVestPieza(\'' + p[0] + '\')"><i style="background:' + p[2] + '"></i><span><b>' + p[1] + '</b><em>' + eqVestNombreColor(p[2]) + '</em></span></button>';
    };
    var asoma = function (salto, cls) {
        var d = vecino(salto);
        return '<button type="button" tabindex="-1" class="eqv-asoma ' + cls + '" title="' + EQ_VEST_DIBUJOS[d] + '" aria-hidden="true" onclick="eqDiseno(\'' + d + '\')">' + eqCamisetaSVG({ d: d, c1: kit.c1, c2: kit.c2, p: kit.p }, 150) + '</button>';
    };

    var h = '<div class="eqv">';
    // --- El perchero ---
    h += '<section class="eqv-bloque"><div class="eqv-tit"><h3>El vestuario</h3><p>Las cuatro camisetas de tu club. Toca una y sale al escenario. La pizarra y el resto del HUB visten a tus jugadores con ellas.</p></div>'
        + '<div class="eqv-perchero">' + EQ_KITS.map(function (k) {
            var n = EQ_VEST_KITS[k[0]] || [k[1], ''], on = st.kit === k[0];
            return '<button type="button" data-eqv="kit-' + k[0] + '" class="eqv-colgada' + (on ? ' on' : '') + '" aria-pressed="' + on + '" onclick="eqElegirKit(\'' + k[0] + '\')">'
                + eqVestPercha() + eqCamisetaSVG(c.kits[k[0]], 104) + '<b>' + n[0] + '</b><span>' + n[1] + '</span></button>';
        }).join('') + '</div></section>';

    // --- El escenario ---
    h += '<section class="eqv-escenario">'
        + '<div class="eqv-probador"><h4>' + nk[0] + (nk[1] === 'Jugadores' ? ' equipación' : ', ' + nk[1].toLowerCase() + ' equipación') + '</h4>'
        + '<div class="eqv-escena" data-pieza="' + eqVest.pieza + '">'
        + '<svg class="eqv-hilos" viewBox="0 0 680 300" aria-hidden="true">'
        + '<path class="c1" d="M140 150H268"/><circle class="c1" cx="272" cy="150" r="5"/>'
        + '<path class="c2" d="M540 60H376"/><circle class="c2" cx="372" cy="60" r="5"/>'
        + '<path class="p" d="M540 246H420L396 234"/><circle class="p" cx="392" cy="232" r="5"/></svg>'
        + asoma(-2, 'izq2') + asoma(-1, 'izq1') + asoma(1, 'der1') + asoma(2, 'der2')
        + '<div class="eqv-prenda">' + eqCamisetaSVG(kit, 236)
        + '<button type="button" tabindex="-1" aria-hidden="true" class="eqv-zona cuerpo" onclick="eqVestPieza(\'c1\')"></button>'
        + '<button type="button" tabindex="-1" aria-hidden="true" class="eqv-zona cuello" onclick="eqVestPieza(\'c2\')"></button>'
        + '<button type="button" tabindex="-1" aria-hidden="true" class="eqv-zona pantalon" onclick="eqVestPieza(\'p\')"></button></div>'
        + etiqueta(PIEZAS[0], 'izq') + etiqueta(PIEZAS[1], 'der') + etiqueta(PIEZAS[2], 'der')
        + '</div>'
        + '<div class="eqv-pasa"><button type="button" data-eqv="dib-ant" onclick="eqVestDibujoPaso(-1)" aria-label="Dibujo anterior"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg></button>'
        + '<div class="eqv-pasa-txt"><b>' + EQ_VEST_DIBUJOS[kit.d] + '</b><span class="eqv-puntos">' + EQ_DISENOS.map(function (d, i) {
            return '<button type="button" data-eqv="dib-' + d[0] + '" class="' + (i === iD ? 'on' : '') + '" aria-pressed="' + (i === iD) + '" title="' + EQ_VEST_DIBUJOS[d[0]] + '" aria-label="' + EQ_VEST_DIBUJOS[d[0]] + '" onclick="eqDiseno(\'' + d[0] + '\')"></button>';
        }).join('') + '</span></div>'
        + '<button type="button" data-eqv="dib-sig" onclick="eqVestDibujoPaso(1)" aria-label="Dibujo siguiente"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg></button></div>'
        + '<div class="eqv-pinta"><span>Color para <b>' + pieza[1].toLowerCase() + '</b></span>' + eqVestCarta(EQ_KIT_COLORES, pieza[2], 'eqVestColor', 'Color para ' + pieza[1].toLowerCase(), 'ck') + '</div>'
        + '</div>'
        + '<div class="eqv-posado"><h4>La foto del once</h4>' + eqVestFoto() + '</div>'
        + '</section>';

    // --- Los petos ---
    h += '<section class="eqv-bloque"><div class="eqv-tit"><h3>Los petos de las tareas</h3><p>Con qué colores se dibujan el portero, el comodín y los cuatro petos cuando montas una tarea en la pizarra. Toca uno y dale color.</p></div>'
        + '<div class="eqv-tareas"><div>'
        + '<div class="eqv-petos">' + EQ_ROLES.map(function (r) {
            var on = st.rol === r[0], esPeto = /^peto/.test(r[0]);
            return '<button type="button" data-eqv="rol-' + r[0] + '" class="eqv-peto' + (on ? ' on' : '') + '" aria-pressed="' + on + '" onclick="eqElegirRol(\'' + r[0] + '\')">'
                + (esPeto ? eqVestPetoSVG(c.tarea[r[0]], 62) : '<span class="eqv-bola" style="background:' + c.tarea[r[0]] + '"></span>')
                + '<b>' + r[1] + '</b><span>' + eqVestNombreColor(c.tarea[r[0]]) + '</span></button>';
        }).join('') + '</div>'
        + '<div class="eqv-pinta claro"><span>Color para <b>' + nombreRol.toLowerCase() + '</b></span>' + eqVestCarta(EQ_COLORES_TAREA, c.tarea[st.rol], 'eqColorRol', 'Color para ' + nombreRol.toLowerCase(), 'ct') + '</div>'
        + '<button type="button" data-eqv="restablecer" class="eqv-enlace" onclick="eqRestablecerTarea()">Volver a los colores de fábrica</button>'
        + '</div><div class="eqv-vista">' + eqVestTarea() + '</div></div></section>';

    // --- Guardar ---
    h += '<div class="eqv-guardar' + (st.sucio ? ' sucio' : '') + '"><span role="status">' + (st.sucio ? 'Tienes cambios sin guardar.' : 'Todo guardado.') + '</span>'
        + '<button type="button" data-eqv="guardar" class="eqv-btn" onclick="eqKitGuardar()">Guardar equipación</button></div>';
    h += '</div>';
    cont.innerHTML = h;
    if (foco) { var n = cont.querySelector('[data-eqv="' + foco + '"]'); if (n) n.focus(); }
}
