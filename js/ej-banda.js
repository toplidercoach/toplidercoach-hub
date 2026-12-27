// =====================================================================
// Pizarra · La banda
// Una columna fija junto al campo con dos pestañas:
//   Plantilla: equipo, equipación, jugadores por líneas, fichas sueltas y petos.
//   Campo: fondo, color del césped, escudo, equipación y guardar para el club.
// Arriba quedan "Formación", "Fichas" (forma y datos de las fichas) y el
// botón que abre o pliega la banda.
// Se carga después de ejercicios.js y sustituye a la barra de jugadores,
// a la ventana de plantilla y a la ventana de configuración. No cambia
// ninguna función de la pizarra: llama a las mismas de siempre.
// =====================================================================
var ejBanda = {
    pestana: 'plantilla',   // 'plantilla' | 'campo'
    abierta: null,          // null = todavía sin decidir (depende del ancho)
    fichas: false,          // cuadro "Fichas" abierto
    mia: null, rival: null, // plantillas ya cargadas, para cambiar de una a otra sin volver a pedirlas
    rivalNombre: '',
    pedida: false,          // ya se ha pedido mi plantilla
    html: '', barHtml: '', firma: '', pulso: null,
    fondoAntes: null        // fondo que había antes de pasar el ratón por otro
};
var EJ_BANDA_ANCHO = 1400;  // con este ancho libre la banda va al lado del campo; con menos se abre encima y el campo no encoge

function ejBandaAncha() {
    var wrap = document.getElementById('ej-pizarra-wrap');
    var w = wrap && wrap.clientWidth ? wrap.clientWidth : window.innerWidth;
    return w >= EJ_BANDA_ANCHO;
}
function ejBandaEstaAbierta() {
    if (ejBanda.abierta === null) {
        var guardado = null;
        try { guardado = localStorage.getItem('ej_banda'); } catch (e) { /* sin almacenamiento */ }
        ejBanda.abierta = ejBandaAncha() ? guardado !== '0' : false;
    }
    return ejBanda.abierta;
}
function ejBandaAbrir(pestana) {
    if (pestana) ejBanda.pestana = pestana;
    ejBanda.abierta = true;
    if (ejBandaAncha()) { try { localStorage.setItem('ej_banda', '1'); } catch (e) { /* sin almacenamiento */ } }
    ejBandaRefrescar();
}
function ejBandaPlegar() {
    ejBanda.abierta = false;
    if (ejBandaAncha()) { try { localStorage.setItem('ej_banda', '0'); } catch (e) { /* sin almacenamiento */ } }
    ejBandaRefrescar();
}
function ejBandaConmutar() { if (ejBandaEstaAbierta()) ejBandaPlegar(); else ejBandaAbrir(); }
function ejBandaPestana(p) { ejBanda.pestana = p; ejBandaRefrescar(); }
// Repinta barra y banda y recoloca lo que depende del tamaño del campo
function ejBandaRefrescar() {
    ejRenderJugBar();
    if (typeof ejFranjaAjustar === 'function') ejFranjaAjustar();
    if (typeof ejPanelHueco === 'function') ejPanelHueco();
    if (typeof ejObjBar === 'function') ejObjBar();
}
function ejBandaHacer(fn, arg) { ejBanda.fondoAntes = null; window[fn](arg); ejBandaRefrescar(); }

// ---- Plantillas: la mía y la del rival se guardan para cambiar al instante ----
function ejBandaSincronizar() {
    var rival = !!ejP._addingRival;
    if (ejP._plantilla && ejP._plantilla.length) {
        if (ejP._plantillaEsRival) ejBanda.rival = ejP._plantilla; else ejBanda.mia = ejP._plantilla;
    }
    var quiero = rival ? ejBanda.rival : ejBanda.mia;
    if (quiero && (ejP._plantilla !== quiero || !!ejP._plantillaEsRival !== rival)) {
        ejP._plantilla = quiero;
        ejP._plantillaEsRival = rival;
    }
    if (!rival && !ejBanda.mia && !ejBanda.pedida && ejBandaEstaAbierta() && typeof supabaseClient !== 'undefined') {
        ejBanda.pedida = true;
        ejBandaCargarMia();
    }
    return (quiero && quiero.length) ? quiero : null;
}
async function ejBandaCargarMia() {
    var eraRival = !!ejP._addingRival;
    await ejCargarPlantilla();
    if (ejP._plantilla && !ejP._plantillaEsRival) ejBanda.mia = ejP._plantilla;
    if (!ejBanda.mia) ejBanda.mia = [];
    ejP._addingRival = eraRival;
    ejBandaRefrescar();
}
function ejBandaElegirRival() { ejP._addingRival = true; ejCargarPlantillaRival(); }
// Se apunta el nombre del rival elegido para enseñarlo en la banda
var ejBandaCargarJugadoresRivalOriginal = ejCargarJugadoresRival;
ejCargarJugadoresRival = function (equipoId, nombreEquipo) {
    ejBanda.rivalNombre = nombreEquipo || '';
    return ejBandaCargarJugadoresRivalOriginal(equipoId, nombreEquipo);
};

function ejBandaFichaEnCampo(j, rival) {
    return ejP.players.find(function (p) { return p.name && p.name === j.name && ejEsRival(p) === rival && p.team !== 'tarea'; }) || null;
}

// ---- Tocar un jugador: entra en su línea; si ya está dentro, se señala en el campo ----
function ejBandaTocar(i) {
    var rival = !!ejP._plantillaEsRival;
    var j = (ejP._plantilla || [])[i];
    if (!j) return;
    var ficha = ejBandaFichaEnCampo(j, rival);
    if (ficha) {
        if (ejP.activeTool !== 'select') ejSetTool('select');
        ejP._tareaColor = null;
        ejP.multiSel = [];
        ejP.selectedId = ficha.id;
        ejBanda.pulso = ficha.id;
        ejRenderSVG();
        ejRenderToolbar();
        ejBandaPulso();
        return;
    }
    ejBandaMeter([i], true);
}
function ejBandaLinea(g) {
    var rival = !!ejP._plantillaEsRival;
    var libres = [];
    (ejP._plantilla || []).forEach(function (j, i) { if (ejJugGrupo(j.position) === g && !ejBandaFichaEnCampo(j, rival)) libres.push(i); });
    if (libres.length) ejBandaMeter(libres, false);
}
function ejBandaPulso() {
    var id = ejBanda.pulso;
    if (id === null) return;
    var g = document.querySelector('#ej-svg g[data-type="player"][data-id="' + id + '"]');
    if (g) {
        g.classList.remove('ej-banda-pulso');
        void g.getBoundingClientRect();
        g.classList.add('ej-banda-pulso');
    }
    clearTimeout(ejBandaPulso._t);
    ejBandaPulso._t = setTimeout(function () { ejBanda.pulso = null; ejBandaPintar(); }, 1600);
}
// Sitio en el que entra un jugador suelto: su línea, su lado, y el primer hueco libre
// Lado con mas detalle: un «Central Derecho» o un interior va por dentro del lateral o del extremo de su lado
function ejJugLadoFino(pos) {
    var l = ejJugLado(pos);
    if (l === 1) return 1;
    var t = String(pos || '').toLowerCase();
    var deBanda = t.indexOf('lateral') >= 0 || t.indexOf('extremo') >= 0 || t.indexOf('carrilero') >= 0 || t.indexOf('lt ') === 0 || t.indexOf('ext ') === 0;
    return deBanda ? l : (l === 0 ? 0.5 : 1.5);
}
function ejBandaSitio(j, g, rival) {
    var ocupado = function (x, y) { return ejP.players.some(function (p) { return Math.abs(p.x - x) < 16 && Math.abs(p.y - y) < 16; }); };
    var x = (rival ? 1 - g[2] : g[2]) * ejP.svgW;
    var alto = ejP.svgH - 80;
    var lado = g[0] === 'POR' ? 1 : ejJugLadoFino(j.position);
    if (rival) lado = 2 - lado;
    var y0 = 40 + (0.22 + lado * 0.28) * alto;
    var saltos = [0, 62, -62, 124, -124, 186, -186, 248, -248];
    var y = y0, n;
    for (n = 0; n < saltos.length; n++) {
        var yy = y0 + saltos[n];
        if (yy < 46 || yy > ejP.svgH - 46) continue;
        if (!ocupado(x, yy)) { y = yy; break; }
    }
    for (n = 0; n < 12 && ocupado(x, y); n++) x += rival ? -26 : 26;
    return { x: x, y: y };
}
// Ficha sin nombre del mismo equipo que mejor encaja con el puesto del jugador (o null si no hay).
// El portero ocupa la ficha de portero de la formación (la del 1); los demás, la de su línea y su lado.
function ejBandaFichaLibre(j, g, rival) {
    var libres = ejP.players.filter(function (p) {
        return !p.name && p.team !== 'tarea' && ejEsRival(p) === rival && !p.rol;
    });
    var esDelPortero = function (p) { return p.number == 1 && !p.sinPortero && !p.colorFijo; };
    if (g[0] === 'POR') return libres.filter(esDelPortero)[0] || null;
    var candidatas = libres.filter(function (p) { return !esDelPortero(p); });
    if (!candidatas.length) return null;
    // Profundidad: 0 en la portería propia. Defensas a las fichas más retrasadas, delanteros a las más adelantadas.
    var prof = function (p) { return rival ? ejP.svgW - p.x : p.x; };
    var profs = candidatas.map(prof).sort(function (a, b) { return a - b; });
    var meta = g[0] === 'DEF' ? profs[0] : g[0] === 'DEL' ? profs[profs.length - 1] : profs[Math.floor((profs.length - 1) / 2)];
    var lado = ejJugLadoFino(j.position);
    if (rival) lado = 2 - lado;
    var yi = 40 + (0.22 + lado * 0.28) * (ejP.svgH - 80);
    // Las fichas de una misma línea no están todas a la misma altura (el punta va algo más arriba que los extremos):
    // se da un margen para que dentro de la línea mande el lado.
    var margen = ejP.svgW * 0.08;
    var dist = function (p) { return Math.max(0, Math.abs(prof(p) - meta) - margen) * 3 + Math.abs(p.y - yi); };
    return candidatas.slice().sort(function (a, b) { return dist(a) - dist(b); })[0];
}
// ¿Se pueden pasar puntos del campo a puntos de la pantalla? (sin cámara inclinada)
function ejBandaPantalla(x, y) {
    var svg = document.getElementById('ej-svg');
    if (!svg || (ejP.camAngle || 0) > 0 || !svg.getScreenCTM) return null;
    var m = svg.getScreenCTM();
    if (!m) return null;
    var pt = svg.createSVGPoint(); pt.x = x; pt.y = y; pt = pt.matrixTransform(m);
    return { x: pt.x, y: pt.y, k: m.a };
}
function ejBandaSinMovimiento() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
// De dónde sale cada jugador: la ficha de la banda, con su aspecto
function ejBandaOrigenes(indices) {
    var o = {};
    indices.forEach(function (i) {
        var c = document.querySelector('#ej-banda .ejb-jug[data-i="' + i + '"] .ejb-cara');
        if (!c) return;
        var r = c.getBoundingClientRect();
        if (!r.width) return;
        o[i] = { x: r.left, y: r.top, w: r.width, estilo: c.getAttribute('style') || '', texto: c.textContent };
    });
    return o;
}
// El jugador sale del banquillo: su ficha vuela de la banda a su sitio en el campo
function ejBandaVolar(nuevos, origenes) {
    if (ejBandaSinMovimiento() || !document.body.animate) return false;
    var hecho = false;
    nuevos.forEach(function (nv, k) {
        var o = origenes[nv.i];
        var fin = ejBandaPantalla(nv.p.x, nv.p.y);
        if (!o || !fin) return;
        var g = document.querySelector('#ej-svg g[data-type="player"][data-id="' + nv.p.id + '"]');
        if (g) g.style.opacity = '0';
        var f = document.createElement('div');
        f.className = 'ejb-vuelo';
        f.setAttribute('style', o.estilo);
        f.textContent = o.texto;
        f.style.left = o.x + 'px'; f.style.top = o.y + 'px'; f.style.width = o.w + 'px'; f.style.height = o.w + 'px';
        document.body.appendChild(f);
        var esc = Math.max(0.35, (28 * (nv.p.scale || 1) * fin.k * 1.08) / o.w);
        var dx = fin.x - (o.x + o.w / 2), dy = fin.y - (o.y + o.w / 2);
        var an = f.animate([
            { transform: 'translate(0,0) scale(1)', opacity: 1 },
            { transform: 'translate(' + dx * 0.55 + 'px,' + (dy * 0.55 - 26) + 'px) scale(' + ((1 + esc) / 2 * 1.18) + ')', opacity: 1, offset: 0.55 },
            { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + esc + ')', opacity: 1 }
        ], { duration: 420, delay: k * 60, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'both' });
        var llegar = function () {
            f.remove();
            var g2 = document.querySelector('#ej-svg g[data-type="player"][data-id="' + nv.p.id + '"]');
            if (g2) { g2.style.opacity = ''; g2.classList.remove('ej-banda-pulso'); void g2.getBoundingClientRect(); g2.classList.add('ej-banda-pulso'); }
        };
        an.onfinish = llegar; an.oncancel = llegar;
        hecho = true;
    });
    return hecho;
}

// Coloca en el campo los jugadores indicados. Varios de una línea se reparten a lo alto, como siempre;
// uno solo va a su lado (izquierda arriba, derecha abajo) y busca hueco si el sitio está ocupado.
function ejBandaMeter(indices, uno) {
    var rival = !!ejP._plantillaEsRival;
    var lista = ejP._plantilla || [];
    if (!indices.length) return;
    var origenes = ejBandaOrigenes(indices);
    var nuevos = [];
    ejBandaVistaQuitar();
    ejSaveHistory();
    var lab = ejP._plantillaLabel || 'both';
    if (lab === 'nofoto') lab = 'both';
    var scale = ejP.selectedSize === 'small' ? 0.6 : ejP.selectedSize === 'large' ? 1.4 : 1.0;
    var ocupado = function (x, y) { return ejP.players.some(function (p) { return Math.abs(p.x - x) < 16 && Math.abs(p.y - y) < 16; }); };
    var ultimo = null;
    EJ_JUG_GRUPOS.forEach(function (g) {
        var grupo = indices.filter(function (i) { return ejJugGrupo(lista[i].position) === g[0]; });
        grupo.sort(function (a, b) { return (ejJugLadoFino(lista[a].position) - ejJugLadoFino(lista[b].position)) || ((lista[a].number || 0) - (lista[b].number || 0)); });
        if (rival) grupo.reverse();
        grupo.forEach(function (i, k) {
            var j = lista[i];
            // Si hay fichas sin nombre de este equipo (las que pone «Formación»), el jugador ocupa la de su puesto
            var libre = ejBandaFichaLibre(j, g, rival);
            if (libre) {
                var gk = g[0] === 'POR';
                libre.name = j.name;
                libre.number = (j.number === null || j.number === undefined) ? '' : j.number;
                libre.photo = j.photo || null;
                libre.showNumber = lab !== 'name' && lab !== 'solotexto';
                libre.showName = lab !== 'num';
                libre.soloTexto = lab === 'solotexto';
                libre.color = rival ? (gk ? ejP.rivalGkColor : ejP.rivalColor) : (gk ? ejP.myGkColor : ejP.myColor);
                libre.sinPortero = !gk; // un jugador de campo con el dorsal 1 no se pinta de portero
                delete libre.colorFijo;
                nuevos.push({ i: i, p: libre });
                ultimo = libre;
                return;
            }
            var x = (rival ? 1 - g[2] : g[2]) * ejP.svgW;
            var alto = ejP.svgH - 80;
            var y, n;
            if (uno) {
                var sitio = ejBandaSitio(j, g, rival);
                x = sitio.x; y = sitio.y;
            } else {
                y = 40 + (k + 0.5) / grupo.length * alto;
                for (n = 0; n < 12 && ocupado(x, y); n++) x += rival ? -26 : 26;
            }
            var esGk = g[0] === 'POR';
            var nuevo = {
                id: ejP.nextId++, x: x, y: y,
                color: rival ? (esGk ? ejP.rivalGkColor : ejP.rivalColor) : (esGk ? ejP.myGkColor : ejP.myColor),
                team: rival ? 'rival' : 'my', scale: scale,
                number: (j.number === null || j.number === undefined) ? '' : j.number, name: j.name, photo: j.photo || null,
                showNumber: lab !== 'name' && lab !== 'solotexto', showName: lab !== 'num', soloTexto: lab === 'solotexto',
                hasVest: false, vestColor: ejP.vestColor,
                estilo: ejP.fichaEstilo || 'foto', anon: !!ejP.fichaAnon
            };
            ejP.players.push(nuevo);
            nuevos.push({ i: i, p: nuevo });
            ultimo = nuevo;
        });
    });
    ejP.multiSel = [];
    ejP.selectedId = null;
    ejSaveHistory();
    if (ejP.animMode) ejFrameSaveCurrent();
    ejRenderSVG();
    ejRenderToolbar();
    var vuela = ejBandaVolar(nuevos, origenes);
    if (uno && ultimo && !vuela) { ejBanda.pulso = ultimo.id; ejBandaPintar(); ejBandaPulso(); }
    if (!uno) ejToast(indices.length + (indices.length === 1 ? ' jugador añadido' : ' jugadores añadidos'), 'success');
}

// ---- Marcador: cuántos hay en el campo y, si todos son de la plantilla, el dibujo que forman ----
function ejBandaMarcador(lista, rival) {
    var enCampo = ejP.players.filter(function (p) { return p.team !== 'tarea' && ejEsRival(p) === rival; });
    var n = enCampo.length;
    if (!n) return '';
    var cuenta = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
    var claros = 0;
    enCampo.forEach(function (p) {
        if (!p.name) return;
        var j = lista.find(function (q) { return q.name === p.name; });
        var g = j ? ejJugGrupo(j.position) : 'OTR';
        if (cuenta[g] !== undefined) { cuenta[g]++; claros++; }
    });
    var club = ejCfgClub();
    var fmt = parseInt(club && club.team_format, 10) || 11;
    var dibujo = '';
    // El dibujo solo se enseña cuando tiene sentido: todos son de la plantilla, un portero como mucho y no más de un equipo
    if (claros === n && n <= fmt && cuenta.POR <= 1 && (cuenta.DEF + cuenta.MED + cuenta.DEL) >= 2) {
        dibujo = (cuenta.POR ? '1-' : '') + [cuenta.DEF, cuenta.MED, cuenta.DEL].filter(function (c) { return c > 0; }).join('-');
    }
    var completo = n === fmt;
    var total = Math.max(n, fmt);
    var barras = '';
    [['POR', 'por'], ['DEF', 'def'], ['MED', 'med'], ['DEL', 'del']].forEach(function (l) {
        if (cuenta[l[0]]) barras += '<i class="' + l[1] + '" style="flex:' + cuenta[l[0]] + '"></i>';
    });
    if (n - claros > 0) barras += '<i class="otr" style="flex:' + (n - claros) + '"></i>';
    if (total - n > 0) barras += '<i class="hueco" style="flex:' + (total - n) + '"></i>';
    return '<div class="ejb-marca' + (completo ? ' completo' : '') + '" role="status">'
        + '<div class="ejb-marca-fila"><b>' + n + '</b><span>' + (completo ? 'Equipo completo' : 'en el campo') + '</span>'
        + (dibujo ? '<em title="El dibujo que forman tus jugadores, por líneas">' + dibujo + '</em>' : '') + '</div>'
        + '<div class="ejb-marca-barra" aria-hidden="true">' + barras + '</div></div>';
}

// ---- Ver antes de elegir: la silueta del jugador y el fondo del campo al pasar el ratón ----
function ejBandaVistaQuitar() {
    var v = document.getElementById('ej-banda-vista');
    if (v) v.remove();
}
function ejBandaVistaJugador(i) {
    ejBandaVistaQuitar();
    var rival = !!ejP._plantillaEsRival;
    var j = (ejP._plantilla || [])[i];
    if (!j || ejBandaFichaEnCampo(j, rival)) return;
    var clave = ejJugGrupo(j.position);
    var g = EJ_JUG_GRUPOS.find(function (x) { return x[0] === clave; });
    if (!g) return;
    var sitio = ejBandaSitio(j, g, rival);
    var pt = ejBandaPantalla(sitio.x, sitio.y);
    if (!pt) return;
    var escala = ejP.selectedSize === 'small' ? 0.6 : ejP.selectedSize === 'large' ? 1.4 : 1.0;
    var d = Math.max(18, 28 * escala * pt.k * 1.08);
    var v = document.createElement('div');
    v.id = 'ej-banda-vista';
    v.style.left = (pt.x - d / 2) + 'px'; v.style.top = (pt.y - d / 2) + 'px'; v.style.width = d + 'px'; v.style.height = d + 'px';
    v.innerHTML = '<span>' + ejEscXml(j.name || '') + '</span>';
    document.body.appendChild(v);
}
function ejBandaFondoVolver() {
    if (ejBanda.fondoAntes === undefined || ejBanda.fondoAntes === null) return;
    var antes = ejBanda.fondoAntes;
    ejBanda.fondoAntes = null;
    if (ejP.fieldFondo !== antes) { ejP.fieldFondo = antes; ejRenderSVG(); }
}
function ejBandaEscuchar(el) {
    var conRaton = !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);
    if (!conRaton) return;
    el.addEventListener('mouseover', function (e) {
        var t = e.target && e.target.closest ? e.target : null;
        if (!t) return;
        var jug = t.closest('.ejb-jug');
        if (jug) { ejBandaVistaJugador(parseInt(jug.getAttribute('data-i'), 10)); return; }
        ejBandaVistaQuitar();
        var fondo = t.closest('.ej-fondos button');
        if (fondo) {
            var m = /'ejSetFondo','([a-z]+)'/.exec(fondo.getAttribute('onclick') || '');
            if (!m) return;
            if (ejBanda.fondoAntes === undefined || ejBanda.fondoAntes === null) ejBanda.fondoAntes = ejP.fieldFondo;
            if (ejP.fieldFondo !== m[1]) { ejP.fieldFondo = m[1]; ejRenderSVG(); }
            return;
        }
        ejBandaFondoVolver();
    });
    el.addEventListener('mouseleave', function () { ejBandaVistaQuitar(); ejBandaFondoVolver(); });
}

// ---- Pintado ----
function ejBandaInterruptor(on) { return '<span class="ejb-int' + (on ? ' on' : '') + '"><span></span></span>'; }
function ejBandaPlantillaHtml() {
    var rival = !!ejP._addingRival;
    var lista = ejBandaSincronizar();
    var eq = ejEqCfg();
    var tarea = ejP.activeTool === 'player' ? (ejP._tareaColor || null) : null;
    var anadiendo = ejP.activeTool === 'player' && !ejP._plantillaMode && !tarea;
    var h = '<div class="ejb-fila">'
        + '<div class="ejb-seg" role="group" aria-label="Equipo">'
        + '<button type="button" class="' + (!rival ? 'on mio' : '') + '" aria-pressed="' + (!rival) + '" onclick="ejJugEquipo(false)">Mi equipo</button>'
        + '<button type="button" class="' + (rival ? 'on riv' : '') + '" aria-pressed="' + rival + '" onclick="ejJugEquipo(true)">Rival</button>'
        + '</div>'
        + (eq && !rival ? '<button type="button" class="ejb-btn ejb-kit" onclick="ejJugKit()" title="' + (ejP.miKit === 2 ? 'Segunda equipación. Pulsa para cambiar a la primera' : 'Primera equipación. Pulsa para cambiar a la segunda') + '">'
            + eqCamisetaSVG(eq.kits[ejP.miKit === 2 ? 'jug2' : 'jug1'], 20) + (ejP.miKit === 2 ? 'Equip. 2ª' : 'Equip. 1ª') + '</button>' : '')
        + '</div>';
    if (rival) {
        h += '<div class="ejb-fila ejb-rival">'
            + (lista ? '<b>' + ejEscXml(ejBanda.rivalNombre || 'Equipo rival') + '</b><button type="button" class="ejb-btn" onclick="ejBandaElegirRival()">Cambiar de equipo</button>'
                : '<span>Elige con qué rival quieres trabajar.</span><button type="button" class="ejb-btn pri" onclick="ejBandaElegirRival()">Elegir rival</button>')
            + '</div>';
    }
    if (lista) {
        var marca = ejBandaMarcador(lista, rival);
        h += marca || '<p class="ejb-nota">Toca un jugador y entra al campo en su línea. Si ya está dentro, al tocarlo te lo señala.</p>';
        EJ_JUG_GRUPOS.forEach(function (g) {
            var idx = [];
            lista.forEach(function (j, i) { if (ejJugGrupo(j.position) === g[0]) idx.push(i); });
            if (!idx.length) return;
            var libres = idx.filter(function (i) { return !ejBandaFichaEnCampo(lista[i], rival); });
            h += '<div class="ejb-linea"><div class="ejb-linea-cab"><b>' + g[1] + ', ' + idx.length + '</b>'
                + (libres.length ? '<button type="button" onclick="ejBandaLinea(\'' + g[0] + '\')">Meter la línea</button>' : '<span>Todos en el campo</span>')
                + '</div><div class="ejb-rejilla">';
            idx.forEach(function (i) {
                var j = lista[i];
                var ficha = ejBandaFichaEnCampo(j, rival);
                var esGk = g[0] === 'POR';
                var claveCol = rival ? (esGk ? ejP.rivalGkColor : ejP.rivalColor) : (esGk ? ejP.myGkColor : ejP.myColor);
                var col = ejFichaColores({ team: rival ? 'rival' : 'my', color: claveCol, number: esGk ? 1 : 0 }, claveCol);
                var num = (j.number === null || j.number === undefined) ? '' : j.number;
                var tinta = col.texto || (typeof ejHexContraste === 'function' && /^#[0-9a-f]{6}$/i.test(col.fill) ? ejHexContraste(col.fill) : '#ffffff');
                var cara;
                if (ficha) cara = '<span class="ejb-cara">' + num + '</span>';
                else if (j.photo) cara = '<span class="ejb-cara foto" style="background-image:url(\'' + String(j.photo).replace(/'/g, '%27') + '\');border-color:' + col.stroke + '"></span>';
                else cara = '<span class="ejb-cara" style="background:' + col.fill + ';border-color:' + col.stroke + ';color:' + tinta + '">' + num + '</span>';
                var senal = ficha && ejBanda.pulso === ficha.id;
                h += '<button type="button" class="ejb-jug' + (ficha ? ' dentro' : '') + (senal ? ' senal' : '') + '" data-i="' + i + '" aria-pressed="' + (!!ficha) + '" onclick="ejBandaTocar(' + i + ')" title="'
                    + ejEscXml((j.name || '?') + (j.position ? ', ' + j.position : '') + (ficha ? '. Ya está en el campo: tócalo para verlo' : '')) + '">'
                    + cara + '<span class="ejb-nom">' + ejEscXml(j.name || '?') + '</span></button>';
            });
            h += '</div></div>';
        });
    } else if (!rival) {
        h += (ejBanda.mia && !ejBanda.mia.length)
            ? '<p class="ejb-nota">Tu plantilla está vacía. Añade jugadores en Mi Club y aparecerán aquí.</p>'
            : '<p class="ejb-nota">Cargando tu plantilla…</p>';
    }
    // Fichas sueltas y colores de tarea
    var puntos;
    if (eq) {
        puntos = EQ_ROLES.map(function (r) {
            var c = eq.tarea[r[0]];
            return '<button type="button" class="ejb-peto' + (tarea === r[0] ? ' on' : '') + '" aria-pressed="' + (tarea === r[0]) + '" onclick="ejJugTarea(\'' + r[0] + '\')" title="' + r[1] + ': cada clic en el campo coloca una ficha. Pulsa otra vez para soltar">'
                + '<i style="background:' + c + ';border-color:' + ejHexBorde(c) + '"></i>' + r[1] + '</button>';
        }).join('');
    } else {
        puntos = Object.keys(EJ_TEAM_COLORS).filter(function (k) {
            return !EJ_TEAM_COLORS[k].striped && k !== ejP.myColor && k !== ejP.rivalColor;
        }).map(function (k) {
            var c = EJ_TEAM_COLORS[k];
            return '<button type="button" class="ejb-peto solo' + (tarea === k ? ' on' : '') + '" aria-pressed="' + (tarea === k) + '" aria-label="Fichas de color ' + c.name.toLowerCase() + '" onclick="ejJugTarea(\'' + k + '\')" title="Fichas de color ' + c.name.toLowerCase() + ': cada clic en el campo coloca una. Pulsa otra vez para soltar">'
                + '<i style="background:' + c.fill + ';border-color:' + c.stroke + '"></i></button>';
        }).join('');
    }
    h += '<div class="ejb-sueltas"><b>Fichas sueltas y petos</b>'
        + '<div class="ejb-petos">'
        + '<button type="button" class="ejb-btn' + (anadiendo ? ' on' : '') + '" aria-pressed="' + anadiendo + '" onclick="ejJugAnadir()" title="Cada clic en el campo coloca un jugador sin nombre. Pulsa otra vez para soltar">Ficha sin nombre</button>'
        + puntos + '</div>'
        + ((anadiendo || tarea) ? '<p class="ejb-nota activa">Cada clic en el campo coloca una ficha. Pulsa el botón otra vez para soltar.</p>' : '')
        + '</div>';
    return h;
}
function ejBandaCampoHtml() {
    var club = ejCfgClub();
    var cesped = ['#1a6b30', '#1a8540', '#2d8a4e', '#0f4c2a', '#1e3a5f', '#0a1628', '#2c2c2c', '#ffffff'];
    var eqc = ejEqCfg();
    var propio = !!ejFondoDef().color;
    var h = '<div class="ejb-bloque"><b>Fondo del campo</b>' + ejFondoMiniaturas('ejBandaHacer(\'ejSetFondo\',\'$k\')') + '</div>'
        + '<div class="ejb-bloque"><b>Color del césped</b>'
        + (propio ? '<p class="ejb-nota">Este fondo trae su propio color. Si eliges uno, vuelve el césped normal.</p>' : '')
        + '<div class="ejb-colores' + (propio ? ' off' : '') + '">'
        + cesped.map(function (c) { return '<button type="button" class="' + (!propio && ejP.fieldColor === c ? 'on' : '') + '" aria-label="Césped ' + c + '" onclick="ejBandaHacer(\'ejSetFieldColor\',\'' + c + '\')"><i style="background:' + c + '"></i></button>'; }).join('')
        + '</div></div>'
        + '<div class="ejb-bloque raya">';
    if (club && club.logo_url) {
        h += '<button type="button" class="ejb-conmuta" aria-pressed="' + (!!ejP.escudo.ver) + '" onclick="ejCfgEscudo(\'ver\', ' + (!ejP.escudo.ver) + ');ejBandaRefrescar()"><span>Escudo en el círculo central</span>' + ejBandaInterruptor(ejP.escudo.ver) + '</button>'
            + '<label class="ejb-rango"><span>Opacidad</span><input type="range" min="0.05" max="0.8" step="0.01" value="' + ejP.escudo.op + '" oninput="ejCfgEscudo(\'op\', this.value)"><em id="ej-cfg-op">' + Math.round(ejP.escudo.op * 100) + ' %</em></label>'
            + '<label class="ejb-rango"><span>Tamaño</span><input type="range" min="0.4" max="1.8" step="0.02" value="' + ejP.escudo.tam + '" oninput="ejCfgEscudo(\'tam\', this.value)"><em id="ej-cfg-tam">' + Math.round(ejP.escudo.tam * 100) + ' %</em></label>'
            + '<p class="ejb-nota">Se ve en el campo completo y en el artificial.</p>';
    } else {
        h += '<b>Escudo en el círculo central</b><p class="ejb-nota">Tu club todavía no tiene escudo. Súbelo en Mi Club y aparecerá aquí.</p>';
    }
    h += '</div><div class="ejb-bloque raya"><b>Equipación y colores de tarea</b>'
        + (eqc ? '<div class="ejb-kits">' + ['jug1', 'jug2', 'por1', 'por2'].map(function (k) { return eqCamisetaSVG(eqc.kits[k], 34); }).join('') + '<button type="button" class="ejb-btn" onclick="ejIrEquipacion()">Cambiar en Mi Club</button></div>'
            + '<p class="ejb-nota">Las camisetas del club y los colores de portero, comodín y petos se eligen en Mi Club.</p>'
            : '<p class="ejb-nota">Falta cargar equipacion.js para elegir la equipación del club.</p>')
        + '</div>'
        + '<div class="ejb-bloque raya"><button type="button" class="ejb-btn pri grande" onclick="ejCfgGuardar()">Guardar para el club</button>'
        + '<p class="ejb-nota">Se guardan también el formato de ficha, los datos y los colores del rival que tengas puestos ahora.</p></div>';
    return h;
}
function ejBandaFirma() {
    var s = '';
    for (var i = 0; i < ejP.players.length; i++) { var p = ejP.players[i]; s += (p.name || '') + '|' + (p.team || '') + ';'; }
    return s;
}
function ejBandaPintar() {
    var wrap = document.getElementById('ej-pizarra-wrap');
    if (!wrap) return;
    var el = document.getElementById('ej-banda');
    if (!el) {
        el = document.createElement('aside');
        el.id = 'ej-banda';
        el.setAttribute('aria-label', 'Plantilla y campo');
        wrap.appendChild(el);
        ejBandaEscuchar(el);
        ejBanda.html = '';
    }
    var abierta = ejBandaEstaAbierta();
    var lado = ejBandaAncha();
    wrap.classList.toggle('ej-con-banda', abierta);
    wrap.classList.toggle('ej-banda-lado', lado);
    el.hidden = !abierta;
    el.style.top = lado ? '' : Math.max(8, Math.round(wrap.getBoundingClientRect().top)) + 'px';
    ejBanda.firma = ejBandaFirma();
    if (!abierta) return;
    var p = ejBanda.pestana;
    var html = '<div class="ejb-cab">'
        + '<button type="button" class="' + (p === 'plantilla' ? 'on' : '') + '" aria-pressed="' + (p === 'plantilla') + '" onclick="ejBandaPestana(\'plantilla\')">Plantilla</button>'
        + '<button type="button" class="' + (p === 'campo' ? 'on' : '') + '" aria-pressed="' + (p === 'campo') + '" onclick="ejBandaPestana(\'campo\')">Campo</button>'
        + '<button type="button" class="ejb-plegar" onclick="ejBandaPlegar()" title="Plegar la banda" aria-label="Plegar la banda"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg></button>'
        + '</div><div class="ejb-cuerpo">' + (p === 'campo' ? ejBandaCampoHtml() : ejBandaPlantillaHtml()) + '</div>';
    if (html === ejBanda.html) return;
    var cuerpo = el.querySelector('.ejb-cuerpo');
    var sc = cuerpo ? cuerpo.scrollTop : 0;
    var misma = cuerpo && el.getAttribute('data-p') === p;
    el.innerHTML = html;
    el.setAttribute('data-p', p);
    ejBanda.html = html;
    if (misma) { cuerpo = el.querySelector('.ejb-cuerpo'); if (cuerpo) cuerpo.scrollTop = sc; }
}

// ---- Cuadro "Fichas": forma, qué se lee y fichas sin nombres ----
function ejFichasConmutar() { ejBanda.fichas = !ejBanda.fichas; ejFichasPintar(); ejRenderJugBar(); }
function ejFichasCerrar() { if (!ejBanda.fichas) return; ejBanda.fichas = false; ejFichasPintar(); ejRenderJugBar(); }
function ejFichasPintar() {
    var pop = document.getElementById('ej-fichas-pop');
    if (!ejBanda.fichas) { if (pop) pop.remove(); return; }
    var btn = document.getElementById('ej-fichas-btn');
    if (!btn) { if (pop) pop.remove(); return; }
    if (!pop) { pop = document.createElement('div'); pop.id = 'ej-fichas-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Cómo se ven las fichas'); document.body.appendChild(pop); }
    var estilo = ejP.fichaEstilo || 'foto';
    var lab = ejP._plantillaLabel || 'both';
    if (lab === 'nofoto') lab = 'both';
    var IC = { foto: '<circle cx="12" cy="9" r="3.2"/><path d="M5.5 19c.8-3.4 3.4-5 6.5-5s5.7 1.6 6.5 5"/>', circulo: '<circle cx="12" cy="12" r="7.5"/>', camiseta: '<path d="M9 4 4 6.5l1.5 4L8 9.5V20h8V9.5l2.5 1 1.5-4L15 4c-.8 1.4-5.2 1.4-6 0z"/>' };
    var formas = [['foto', 'Foto'], ['circulo', 'Círculo'], ['camiseta', 'Camiseta']].map(function (e) {
        return '<button type="button" class="' + (estilo === e[0] ? 'on' : '') + '" aria-pressed="' + (estilo === e[0]) + '" onclick="ejFichaEstilo(\'' + e[0] + '\')"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + IC[e[0]] + '</svg>' + e[1] + '</button>';
    }).join('');
    var datos = [['num', 'Dorsal'], ['name', 'Nombre'], ['both', 'Dorsal y nombre'], ['solotexto', 'Solo texto']].map(function (o) {
        return '<button type="button" class="' + (lab === o[0] ? 'on' : '') + '" aria-pressed="' + (lab === o[0]) + '" onclick="ejJugDatos(\'' + o[0] + '\')">' + o[1] + '</button>';
    }).join('');
    pop.innerHTML = '<b class="ejf-tit">Cómo se ven las fichas</b><div class="ejf-formas">' + formas + '</div>'
        + '<b>Qué se lee en cada ficha</b><div class="ejf-datos">' + datos + '</div>'
        + '<button type="button" class="ejb-conmuta" aria-pressed="' + (!!ejP.fichaAnon) + '" onclick="ejFichaAnonimo()"><span>Sin foto, nombre ni dorsal</span>' + ejBandaInterruptor(ejP.fichaAnon) + '</button>';
    var r = btn.getBoundingClientRect();
    var ancho = Math.min(340, window.innerWidth - 16);
    pop.style.width = ancho + 'px';
    pop.style.left = Math.max(8, Math.min(r.left, window.innerWidth - ancho - 8)) + 'px';
    pop.style.top = (r.bottom + 8) + 'px';
}
document.addEventListener('pointerdown', function (e) {
    if (!ejBanda.fichas) return;
    var t = e.target;
    if (t && t.closest && (t.closest('#ej-fichas-pop') || t.closest('#ej-fichas-btn'))) return;
    ejFichasCerrar();
}, true);
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') ejFichasCerrar(); });
window.addEventListener('resize', function () { ejFichasPintar(); });

// ---- Barra de arriba: sustituye a la barra de jugadores ----
function ejRenderJugBar() {
    var nav = document.querySelector('.ej-nav');
    if (!nav) return;
    var bar = document.getElementById('ej-jugbar');
    if (!bar) {
        bar = document.createElement('div');
        bar.id = 'ej-jugbar';
        nav.appendChild(bar);
        ejBanda.barHtml = '';
    }
    ejFichaSync();
    var estilo = ejP.fichaEstilo || 'foto';
    var lab = ejP._plantillaLabel || 'both';
    if (lab === 'nofoto') lab = 'both';
    var NOM = { foto: 'foto', circulo: 'círculo', camiseta: 'camiseta' };
    var DAT = { num: 'dorsal', name: 'nombre', both: 'dorsal y nombre', solotexto: 'solo texto' };
    var resumen = ejP.fichaAnon ? 'sin nombres' : NOM[estilo] + ', ' + DAT[lab];
    var abierta = ejBandaEstaAbierta();
    var html = '<button type="button" class="ej-jb-btn" onclick="ejFormAbrir()" title="Elegir una formación y colocar el equipo">Formación</button>'
        + '<button type="button" id="ej-fichas-btn" class="ej-jb-btn ejb-fichas' + (ejBanda.fichas ? ' abierto' : '') + '" aria-expanded="' + ejBanda.fichas + '" onclick="ejFichasConmutar()" title="Forma de las fichas y qué se lee en ellas">'
        + '<i class="' + estilo + '"></i>Fichas<span class="ejb-txt">: ' + resumen + '</span></button>'
        + '<button type="button" class="ej-jb-btn ejb-abre' + (abierta ? ' abierto' : '') + '" aria-pressed="' + abierta + '" onclick="ejBandaConmutar()" title="' + (abierta ? 'Plegar la banda de plantilla y campo' : 'Abrir la banda de plantilla y campo') + '">'
        + '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M15 5v14"/></svg><span class="ejb-txt2">Plantilla y campo</span></button>';
    if (html !== ejBanda.barHtml) { bar.innerHTML = html; ejBanda.barHtml = html; }
    ejBandaPintar();
    if (ejBanda.fichas) ejFichasPintar();
}

// ---- Lo que antes abría una ventana ahora abre la banda ----
function ejJugPlantilla() { ejBandaAbrir('plantilla'); }
function ejJugModalAbrir() { ejP._jugModalPend = false; ejBandaAbrir('plantilla'); }
function ejJugModalCerrar() { var m = document.getElementById('ej-jug-modal'); if (m) m.remove(); }
function ejCfgAbrir() { ejBandaAbrir('campo'); }
function ejCfgCerrar() { var m = document.getElementById('ej-cfg-modal'); if (m) m.remove(); }

// La banda se entera de quién entra y sale del campo (borrar, deshacer, abrir otro ejercicio)
var ejBandaRenderSVGOriginal = ejRenderSVG;
ejRenderSVG = function () {
    var r = ejBandaRenderSVGOriginal.apply(this, arguments);
    if (document.getElementById('ej-banda') && ejBanda.abierta && ejBanda.pestana === 'plantilla' && ejBandaFirma() !== ejBanda.firma) ejBandaPintar();
    return r;
};
// Al cambiar el ancho libre (ventana, menú del HUB), la banda pasa de ir al lado del campo a abrirse encima, y al revés
(function () {
    var antes = null;
    function mirar() {
        if (!document.getElementById('ej-pizarra-wrap')) return;
        var ahora = ejBandaAncha();
        if (antes === null) { antes = ahora; return; }
        if (ahora === antes) return;
        antes = ahora;
        ejBanda.abierta = null;
        ejBandaRefrescar();
    }
    window.addEventListener('resize', mirar);
    setInterval(mirar, 700);
})();
