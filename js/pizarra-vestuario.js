// =====================================================================
// PIZARRA DE VESTUARIO · a pantalla completa
// Como la pizarra blanca de siempre: imanes que se mueven con el dedo,
// rotuladores y borrador. Admite varios dedos o varias personas a la vez.
// Usa los campos, fondos, colores, sistemas y material de js/ejercicios.js.
// Se abre con pizarraVestuario.abrir()
//
// ESTADO: en prueba. El botón solo sale entrando con ?vestuario=1 (con ?vestuario=0 se quita).
// PARA ABRIRLA A TODOS LOS CLIENTES: cambiar EN_PRUEBA a false, justo debajo.
// =====================================================================
var pizarraVestuario = (function () {
    'use strict';
    var EN_PRUEBA = true;
    var CLAVE = 'tlc_pizarra_vestuario', TOTAL_DESHACER = 60, MAX_PASOS = 12;
    var FONDOS = [['claro', 'Blanca'], ['rombos', 'Césped'], ['tiza', 'Tiza'], ['tactico', 'Oscura']];
    var CAMPOS = [['full', 'Campo entero'], ['half', 'Medio campo'], ['blank', 'Sin líneas']];
    // Cuatro rotuladores; cada uno tiene su tono para fondo claro y para fondo oscuro
    var TINTAS = [['Negro', '#111827', 'Blanco', '#ffffff'], ['Rojo', '#dc2626', 'Rojo', '#ff6b6b'], ['Azul', '#1d4ed8', 'Amarillo', '#fde047'], ['Verde', '#15803d', 'Celeste', '#67e8f9']];
    var VELOCIDADES = [['Lento', 2200], ['Normal', 1300], ['Rápido', 750]];
    var ICONOS = {
        mover: '<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>',
        rotulador: '<path d="M4 20l1-5L16 4l4 4L9 19z M13 7l4 4"/>',
        flecha: '<path d="M4 19C6 11 11 7 19 6M13 4l6 2-3 6"/>',
        pase: '<path d="M4 19L18 7" stroke-dasharray="3.5 4"/><path d="M12 6l7 0 0 7"/>',
        zona: '<path d="M4 5h16v14H4zM4 13l8-8M7 19L20 6M14 19l6-6"/>',
        zonalibre: '<path d="M6 6c4-4 12-3 14 2s-1 12-8 12S1 13 6 6zM5 14l9-10M9 19L20 8"/>',
        jugadores: '<circle cx="9" cy="8" r="3.4"/><path d="M3 20c0-8 12-8 12 0M16 5a3.4 3.4 0 0 1 0 6.4M18 14c2 1 3 3 3 6"/>',
        borrador: '<path d="M4 15L14 5l6 6-9 9H8z M9 10l6 6M11 20h9"/>',
        deshacer: '<path d="M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10H9"/>',
        rehacer: '<path d="M16 5l4 4-4 4M20 9H10a5 5 0 0 0 0 10h5"/>',
        limpiar: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
        mas: '<path d="M12 5v14M5 12h14"/>', play: '<path d="M7 4l13 8-13 8z" fill="currentColor"/>', stop: '<path d="M6 6h12v12H6z" fill="currentColor"/>',
        campo: '<path d="M3 5h18v14H3zM12 5v14"/><circle cx="12" cy="12" r="2.6"/>', salir: '<path d="M5 5l14 14M19 5L5 19"/>',
        izq: '<path d="M15 5l-7 7 7 7"/>', der: '<path d="M9 5l7 7-7 7"/>'
    };
    var ico = function (k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONOS[k] + '</svg>'; };
    var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

    var visible = !EN_PRUEBA;
    try {
        var pide = new URLSearchParams(location.search).get('vestuario');
        if (pide === '1') localStorage.setItem(CLAVE + '_prueba', '1');
        if (pide === '0') localStorage.removeItem(CLAVE + '_prueba');
        if (localStorage.getItem(CLAVE + '_prueba') === '1') visible = true;
    } catch (x) { }
    // Cada equipo guarda su propia pizarra en este navegador
    var temporada = function () { return window.seasonId || (typeof seasonId !== 'undefined' && seasonId) || ''; };
    var clave = function (fin) { return CLAVE + (temporada() ? '_' + temporada() : '') + (fin || ''); };
    function botonHub() {
        return visible ? '<button onclick="pizarraVestuario.abrir()" class="ej-tb-btn" title="Pizarra de vestuario: mover jugadores y pintar a pantalla completa"><i class="ej-ico ej-ico-presentar"></i><span class="ej-txt">Pizarra de vestuario</span></button>' : '';
    }

    var raiz = null, e = null, util = null, historia = [], pos = -1, dedos = new Map(), vista = null, tocando = null, velocidad = 1, avisoT = 0, ocioso = 0, toque = {}, plantilla = [], deHub = false;

    function inicial() {
        return { campo: 'full', fondo: 'claro', sis: { a: '4-3-3', b: '4-4-2' }, fichas: [], pasos: [{}], paso: 0, tinta: [], id: 1 };
    }
    var claro = function () { return e.fondo === 'claro'; };
    var color = function (i) { return TINTAS[i][claro() ? 1 : 3]; };
    var actual = function () { return e.pasos[e.paso]; };
    var q = function (s) { return raiz.querySelector(s); };

    // ---- Colores de las fichas: los mismos que usa la pizarra del HUB ----
    function colorFicha(f) {
        var P = typeof ejP !== 'undefined' ? ejP : {}, C = EJ_TEAM_COLORS;
        if (f.t === 'c') return { fill: C.green.fill, stroke: C.green.stroke, texto: '#052e16' };
        var clave = f.t === 'a' ? (f.gk ? P.myGkColor : P.myColor) : (f.gk ? P.rivalGkColor : P.rivalColor);
        // En el HUB, la equipación del club si la tiene puesta
        if (typeof ejFichaColores === 'function' && C[clave]) { var kit = ejFichaColores({ id: 'pv', team: f.t === 'a' ? 'my' : 'rival', color: clave, number: f.gk ? 1 : 2 }, clave); if (kit && /^#[0-9a-f]{6}$/i.test(kit.fill)) C = Object.assign({}, C, { [clave]: kit }); }
        var c = C[clave] || (f.t === 'a' ? (f.gk ? C.yellow : C.blue) : (f.gk ? C.orange : C.red));
        var n = parseInt(c.fill.slice(1), 16), luz = ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000;
        return { fill: c.fill, stroke: c.stroke, texto: luz > 150 ? '#111827' : '#ffffff' };
    }

    // ---- Colocar un sistema. Cada equipo ocupa su medio campo ----
    function colocar(eq, sis) {
        var fuera = {}, conNombre = e.fichas.filter(function (f) { return f.t === eq && f.nombre; });
        e.fichas = e.fichas.filter(function (f) { if (f.t !== eq) return true; fuera[f.id] = 1; return false; });
        e.pasos.forEach(function (p) { Object.keys(fuera).forEach(function (i) { delete p[i]; }); });
        e.sis[eq] = sis;
        if (!sis) return;
        ejFormacionPos(sis).forEach(function (p, i) {
            var gk = i === 0, medio = e.campo === 'half';
            if (medio && eq === 'a' && gk) return;   // en medio campo atacamos: nuestro portero no se ve
            var hondo = 0.05 + (p.x - 0.06) * 0.66, x, y;
            if (medio) { x = 20 + 760 * (eq === 'a' ? p.y : 1 - p.y); y = eq === 'a' ? 485 - 470 * hondo : 15 + 470 * hondo; }
            else { x = 20 + 760 * (eq === 'a' ? hondo : 1 - hondo); y = 15 + 470 * (eq === 'a' ? p.y : 1 - p.y); }
            poner({ t: eq, n: i + 1, gk: gk, l: lineaDe(sis, i) }, x, y);
        });
        // Al cambiar de sistema siguen los mismos jugadores
        conNombre.forEach(function (j) { meter({ n: j.n, nombre: j.nombre, pos: j.pos }, eq, true); });
    }
    function poner(f, x, y) {
        f.id = 'f' + (e.id++);
        e.fichas.push(f);
        e.pasos.forEach(function (p) { p[f.id] = [x, y]; });
        return f;
    }
    // Línea de cada puesto del sistema: portero, defensa, medio o delantero
    function lineaDe(sis, i) {
        if (!i) return 'POR';
        var l = sis.split('-').map(Number), k = 0, hasta = l[0];
        while (i > hasta && k < l.length - 1) hasta += l[++k];
        return k === 0 ? 'DEF' : k === l.length - 1 ? 'DEL' : 'MED';
    }

    // ---- Mis jugadores: en el HUB salen de la plantilla del equipo; si no hay, de una lista escrita ----
    function grupoDe(pos) {
        pos = String(pos || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
        if (/^(por|gk|arq|goal)/.test(pos)) return 'POR';
        if (/^(def|lat|lt|cen?tral|dfc|ld|li|carr|df)/.test(pos)) return 'DEF';
        if (/^(med|cen|mc|piv|int|vol|mp)/.test(pos)) return 'MED';
        if (/^(del|ext|punt|dc|ed|ei|ari|seg)/.test(pos)) return 'DEL';
        return '';
    }
    function corto(nombre) {
        nombre = String(nombre || '').trim().replace(/\s+/g, ' ');
        if (nombre.length <= 13) return nombre;
        var p = nombre.split(' ');
        return (p.length > 1 ? p[0][0] + '. ' + p[1] : nombre).slice(0, 14);
    }
    function leerLista(texto) {
        var visto = {};
        return String(texto).split(/\n/).map(function (l) {
            var pos = '', n = '', nombre = [];
            l.split(/[\t;,]+/).forEach(function (t) {
                t = t.trim(); if (!t) return;
                var m = /^(?:n[º°o.]*\s*)?(\d{1,2})(?=$|[\s.\-)])[\s.\-)]*(.*)$/i.exec(t) || (/^(.*\D)\s+(\d{1,2})$/.test(t) ? [0, RegExp.$2, RegExp.$1] : null);
                if (m && n === '') { n = m[1]; t = m[2].trim(); }
                if (!t) return;
                if (nombre.length && grupoDe(t) && !pos) pos = grupoDe(t); else nombre.push(t);
            });
            nombre = nombre.join(' ').replace(/[\s.\-]+$/, '');
            return { n: n && String(+n), nombre: nombre, pos: pos || (n === '1' ? 'POR' : '') };
        }).filter(function (j) { var k = j.nombre + '|' + j.n; if (!j.nombre || /^(nombre|jugador|dorsal|n[uú]mero)\b/i.test(j.nombre) || visto[k]) return false; visto[k] = 1; return true; }).slice(0, 40);
    }
    function cargarPlantilla() {
        plantilla = []; deHub = false;
        try { plantilla = JSON.parse(localStorage.getItem(clave('_jugadores'))) || []; } catch (x) { }
        if (typeof supabaseClient === 'undefined' || !temporada()) return;
        try {
            var consulta = supabaseClient.from('season_players').select('shirt_number, player_id, players(name, position, status)').eq('season_id', temporada()).order('shirt_number', { ascending: true });
            if (typeof cmAplicarFiltroEquipo === 'function') consulta = cmAplicarFiltroEquipo(consulta);   // mi equipo + cedidos, como en la otra pizarra
            Promise.resolve(consulta).then(function (res) {
                if (!raiz || !res || res.error || !Array.isArray(res.data) || !res.data.length) return;
                plantilla = res.data.filter(function (s) { return s.players && s.players.name && s.players.status !== 'baja'; })
                    .map(function (s) { return { n: s.shirt_number == null ? '' : String(s.shirt_number), nombre: s.players.name, pos: grupoDe(s.players.position) }; });
                deHub = true; if (q('.pv-panel').dataset.p) panelPlantilla();
            }).catch(function () { });
        } catch (x) { }
    }
    var fichaDe = function (j) { return e.fichas.find(function (f) { return f.t === 'a' && f.nombre === corto(j.nombre) && String(f.n) === String(j.n || ''); }); };
    // El jugador ocupa un puesto libre de su línea; si no lo hay, otro cualquiera; con el equipo completo, sale una ficha más
    function meter(j, eq, soloHueco) {
        var libres = e.fichas.filter(function (f) { return f.t === eq && !f.nombre && f.l; });
        var f = libres.find(function (x) { return x.l === j.pos; }) || libres.find(function (x) { return x.l !== 'POR' && j.pos !== 'POR'; });
        if (!f) {
            if (soloHueco) return null;
            var c = e.fichas.filter(function (x) { return x.extra; }).length;
            f = poner({ t: eq, extra: true, gk: j.pos === 'POR' }, 60 + (c % 12) * 60, 462);
        }
        f.n = j.n || ''; f.nombre = corto(j.nombre); f.pos = j.pos;
        return f;
    }
    function sacar(f) {
        if (f.extra) return quitar(f.id);
        delete f.nombre; delete f.pos;
        f.n = f.gk ? 1 : siguienteNumero(f.t);
    }
    function panelPlantilla(escribir) {
        var html;
        if (escribir || !plantilla.length) {
            html = '<p>Pega o escribe tu lista, un jugador por línea: número, nombre y, si quieres, posición. Vale copiada de Excel.</p>'
                + '<textarea rows="9" aria-label="Lista de jugadores" placeholder="1 García, portero&#10;4 López, defensa&#10;8 Martín, medio&#10;9 Ruiz, delantero">' + esc(plantilla.map(function (j) { return (j.n + ' ' + j.nombre).trim() + (j.pos ? ', ' + { POR: 'portero', DEF: 'defensa', MED: 'medio', DEL: 'delantero' }[j.pos] : ''); }).join('\n')) + '</textarea>'
                + '<fieldset><button type="button" data-a="lista" class="pv-si">Guardar lista</button>' + (plantilla.length ? '' : '<button type="button" data-a="ejemplo">Probar con nombres inventados</button>') + '</fieldset>';
        } else {
            html = '<p>Toca un jugador para ponerlo en el campo. Tócalo otra vez para quitarlo.</p><fieldset><button type="button" data-a="once" class="pv-si">Poner once</button><button type="button" data-a="sinnombres">Quitar todos</button>' + (deHub ? '' : '<button type="button" data-a="editarlista">Cambiar lista</button>') + '</fieldset>'
                + [['POR', 'Porteros'], ['DEF', 'Defensas'], ['MED', 'Medios'], ['DEL', 'Delanteros'], ['', 'Sin posición']].map(function (g) {
                    var l = plantilla.map(function (j, i) { return j.pos === g[0] ? '<button type="button" data-a="jug:' + i + '" aria-pressed="' + !!fichaDe(j) + '"><b>' + esc(j.n) + '</b> ' + esc(j.nombre) + '</button>' : ''; }).join('');
                    return l && '<fieldset class="pv-lista"><legend>' + g[1] + '</legend>' + l + '</fieldset>';
                }).join('');
        }
        abrirPanel('Mis jugadores', html).dataset.p = 1;
    }
    function guardarLista(l) {
        if (!l.length) return aviso('Escribe al menos un jugador');
        plantilla = l; try { localStorage.setItem(clave('_jugadores'), JSON.stringify(l)); } catch (x) { }
        panelPlantilla(); aviso(l.length + (l.length === 1 ? ' jugador guardado' : ' jugadores guardados'));
    }
    function ponerOnce() {
        e.fichas.filter(function (f) { return f.t === 'a' && f.nombre; }).forEach(sacar);
        if (!e.fichas.some(function (f) { return f.t === 'a' && f.l; })) colocar('a', e.sis.a || '4-3-3');
        // Primero cada uno en su línea; los huecos que queden, con el resto
        var resto = plantilla.filter(function (j) {
            return !(e.fichas.some(function (f) { return f.t === 'a' && f.l === j.pos && !f.nombre; }) && meter(j, 'a', true));
        });
        resto.forEach(function (j) { meter(j, 'a', true); });
    }
    var EJEMPLO = '1 Soler, portero\n13 Vidal, portero\n2 Marcos, defensa\n3 Navas, defensa\n4 Ibarra, defensa\n5 Cano, defensa\n15 Rueda, defensa\n6 Prieto, medio\n8 Luna, medio\n10 Bravo, medio\n14 Sanz, medio\n7 Rey, delantero\n9 Montes, delantero\n11 Gil, delantero\n19 Costa, delantero';
    function quitar(id) {
        e.fichas = e.fichas.filter(function (f) { return f.id !== id; });
        e.pasos.forEach(function (p) { delete p[id]; });
    }
    function siguienteNumero(eq) {
        var usados = e.fichas.filter(function (f) { return f.t === eq; }).map(function (f) { return +f.n; }), n = 2;
        while (usados.indexOf(n) >= 0) n++;
        return n;
    }
    function balonDeSalida() { poner({ t: 'balon' }, 400, e.campo === 'half' ? 455 : 250); }

    // ---- Deshacer y rehacer: se guarda la pizarra entera tras cada gesto ----
    function copia() {
        return { t: JSON.stringify({ campo: e.campo, fondo: e.fondo, sis: e.sis, fichas: e.fichas, pasos: e.pasos, paso: e.paso, id: e.id }), tinta: e.tinta.slice() };
    }
    function apuntar() {
        var c = copia(), u = historia[pos];
        if (u && u.t === c.t && u.tinta.length === c.tinta.length && u.tinta[u.tinta.length - 1] === c.tinta[c.tinta.length - 1]) return;
        historia = historia.slice(0, pos + 1); historia.push(c);
        if (historia.length > TOTAL_DESHACER) historia.shift();
        pos = historia.length - 1;
        guardar(); pintarBotones();
    }
    function irA(p) {
        if (p < 0 || p >= historia.length) return;
        parar(); soltarTodo();
        pos = p; var h = historia[p], d = JSON.parse(h.t);
        Object.keys(d).forEach(function (k) { e[k] = d[k]; });
        e.tinta = h.tinta.slice();
        guardar(); pintarTodo();
    }
    function guardar() {
        clearTimeout(ocioso);
        ocioso = setTimeout(function () { try { var c = copia(); localStorage.setItem(clave(), JSON.stringify({ t: c.t, tinta: c.tinta })); } catch (x) { } }, 300);
    }
    function recuperar() {
        try {
            var g = JSON.parse(localStorage.getItem(clave())); if (!g) return null;
            var d = Object.assign(inicial(), JSON.parse(g.t)); d.tinta = g.tinta || [];
            return d.pasos.length && d.pasos[d.paso] ? d : null;
        } catch (x) { return null; }
    }

    // ---- Medidas. El campo mide 800 x 500; con la pantalla de pie se gira ----
    function medir() {
        var r = q('.pv-zona').getBoundingClientRect(), pie = r.height > r.width * 1.1 && e.campo !== 'half';
        var W = pie ? 500 : 800, H = pie ? 800 : 500, k = Math.min(r.width / W, r.height / H);
        var pr = Math.min(window.devicePixelRatio || 1, Math.sqrt(9e6 / Math.max(1, r.width * r.height)));
        vista = { r: r, pie: pie, k: k, ox: (r.width - W * k) / 2, oy: (r.height - H * k) / 2, pr: pr, radio: k < 1.2 ? 19 : 15.5 };
        raiz.querySelectorAll('canvas').forEach(function (c) { c.width = Math.round(r.width * pr); c.height = Math.round(r.height * pr); });
        raiz.querySelectorAll('.pv-svg').forEach(function (s) { s.setAttribute('viewBox', [-vista.ox / k, -vista.oy / k, r.width / k, r.height / k].join(' ')); });
    }
    var aVista = function (p) { return vista.pie ? [p[1], 800 - p[0]] : p; };
    function aCampo(ev) {
        var x = (ev.clientX - vista.r.left - vista.ox) / vista.k, y = (ev.clientY - vista.r.top - vista.oy) / vista.k;
        return vista.pie ? [800 - y, x] : [x, y];
    }

    // ---- Dibujo de los trazos ----
    function lienzo(n) {
        var c = raiz.querySelectorAll('canvas')[n].getContext('2d'), z = vista.k * vista.pr;
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.lineCap = c.lineJoin = 'round';
        c.limpia = function () { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height); c.coloca(); };
        c.coloca = function () { c.setTransform(z, 0, 0, z, vista.ox * vista.pr, vista.oy * vista.pr); };
        c.coloca();
        return c;
    }
    function trazar(c, t, desde) {
        var p = t.p.map(aVista), n = p.length, i;
        c.save();
        c.globalCompositeOperation = t.h === 'borrador' ? 'destination-out' : 'source-over';
        c.strokeStyle = c.fillStyle = t.h === 'borrador' ? '#000' : color(t.c);
        c.lineWidth = t.g;
        if (n === 1) { c.beginPath(); c.arc(p[0][0], p[0][1], t.g / 2, 0, 7); c.fill(); c.restore(); return; }
        if (t.h === 'zona' || t.h === 'zonalibre') { rayar(c, t, p); c.restore(); return; }
        var punta = null, fin = n - 1;
        if (t.h === 'flecha' || t.h === 'pase') {
            // La punta mira hacia donde venía el trazo, sin hacer caso al temblor del final
            var u = p[n - 1], largo = 8 + t.g * 2.2; i = n - 2;
            while (i > 0 && Math.hypot(u[0] - p[i][0], u[1] - p[i][1]) < largo) i--;
            var a = Math.atan2(u[1] - p[i][1], u[0] - p[i][0]);
            if (Math.hypot(u[0] - p[0][0], u[1] - p[0][1]) > 6 || n > 8) {
                punta = [u, [u[0] - largo * Math.cos(a - 0.45), u[1] - largo * Math.sin(a - 0.45)], [u[0] - largo * Math.cos(a + 0.45), u[1] - largo * Math.sin(a + 0.45)]];
                p = p.slice(0, i + 1).concat([[u[0] - largo * 0.7 * Math.cos(a), u[1] - largo * 0.7 * Math.sin(a)]]); fin = p.length - 1;
            }
            if (t.h === 'pase') c.setLineDash([t.g * 2.6, t.g * 2.6]);
        }
        i = Math.max(0, (desde || 0) - 1);
        c.beginPath();
        if (i === 0) c.moveTo(p[0][0], p[0][1]); else c.moveTo((p[i - 1][0] + p[i][0]) / 2, (p[i - 1][1] + p[i][1]) / 2);
        for (; i < fin; i++) c.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
        c.lineTo(p[fin][0], p[fin][1]); c.stroke();
        if (punta) { c.setLineDash([]); c.lineWidth = 1.5; c.beginPath(); c.moveTo(punta[0][0], punta[0][1]); c.lineTo(punta[1][0], punta[1][1]); c.lineTo(punta[2][0], punta[2][1]); c.closePath(); c.fill(); c.stroke(); }
        c.restore();
    }
    // Zona rayada: contorno, un velo de color y rayas en diagonal
    function rayar(c, t, p) {
        var xs = p.map(function (q) { return q[0]; }), ys = p.map(function (q) { return q[1]; });
        var x0 = Math.min.apply(0, xs), x1 = Math.max.apply(0, xs), y0 = Math.min.apply(0, ys), y1 = Math.max.apply(0, ys), alto = y1 - y0, x;
        c.beginPath();
        if (t.h === 'zona') c.rect(x0, y0, x1 - x0, alto);
        else { p.forEach(function (q, i) { if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }); c.closePath(); }
        c.lineWidth = Math.max(2.4, t.g * 0.8); c.stroke();
        c.globalAlpha = 0.14; c.fill();
        c.clip(); c.globalAlpha = 0.75; c.lineWidth = t.g > 4 ? 2.6 : 1.5; c.beginPath();
        for (x = x0 - alto + 5; x < x1; x += t.g > 4 ? 13 : 9) { c.moveTo(x, y1); c.lineTo(x + alto, y0); }
        c.stroke();
    }
    function pintarTinta() { var c = lienzo(0); c.limpia(); e.tinta.forEach(function (t) { trazar(c, t); }); }
    var pedido = 0;
    function pintarVivos() {
        if (pedido) return;
        pedido = requestAnimationFrame(function () {
            pedido = 0; if (!raiz) return;
            var c = lienzo(1); c.limpia();
            dedos.forEach(function (d) { if (d.trazo && d.trazo.h !== 'borrador') trazar(c, d.trazo); });
        });
    }

    // ---- Campo y fichas ----
    function pintarCampo() {
        var antes = ejP.fieldFondo; ejP.fieldFondo = e.fondo;
        var col = ejFondoColor(e.fondo), s = ejGetFieldSVG(e.campo, col); ejP.fieldFondo = antes;
        s = s.replace(/\b(ejNet|ejGrassShade|ejVignette|ejFo[A-Z]\w*)\b/g, 'pv_$1');   // nombres propios, para no chocar con la otra pizarra
        q('.pv-campo').innerHTML = s;
        q('.pv-campo').setAttribute('transform', vista.pie ? 'translate(0 800) rotate(-90)' : '');
        q('.pv-zona').style.background = col;
        raiz.classList.toggle('pv-clara', claro());
    }
    function dibujoFicha(f) {
        var r = vista.radio;
        if (f.t === 'balon' || f.t === 'cono') {
            var img = typeof EJ_EQUIPMENT_IMAGES !== 'undefined' && EJ_EQUIPMENT_IMAGES[f.t === 'balon' ? 'ball' : 'cone'], l = r * (f.t === 'balon' ? 1.55 : 1.9);
            return '<image href="' + img + '" x="' + -l / 2 + '" y="' + -l / 2 + '" width="' + l + '" height="' + l + '"/>';
        }
        var c = colorFicha(f), t = f.t === 'c' ? 'C' : f.n;
        return '<ellipse cx="1" cy="2.4" rx="' + r + '" ry="' + r + '" fill="#000" opacity=".25"/><circle r="' + r + '" fill="' + c.fill + '" stroke="' + (claro() ? c.stroke : '#ffffff') + '" stroke-width="1.8"/>'
            + '<text text-anchor="middle" dominant-baseline="central" font-size="' + r * 1.12 + '" font-weight="700" fill="' + c.texto + '">' + esc(t) + '</text>'
            + (f.nombre ? '<text class="pv-nombre" y="' + (r + 9) + '" text-anchor="middle" font-size="11.5" font-weight="700">' + esc(f.nombre) + '</text>' : '');
    }
    function pintarFichas() {
        // El balón va siempre por encima de los jugadores
        var orden = e.fichas.slice().sort(function (a, b) { return (a.t === 'balon') - (b.t === 'balon'); });
        q('.pv-fichas').innerHTML = orden.map(function (f) { return '<g data-id="' + f.id + '">' + dibujoFicha(f) + '</g>'; }).join('');
        situar(actual());
    }
    function situar(donde) {
        q('.pv-fichas').childNodes.forEach(function (g) {
            var p = donde[g.getAttribute('data-id')]; if (!p) return;
            p = aVista(p); g.setAttribute('transform', 'translate(' + p[0].toFixed(2) + ' ' + p[1].toFixed(2) + ')');
        });
        pintarCaminos(donde);
    }
    // Rastro de puntos: de dónde viene cada ficha en este paso
    function pintarCaminos(donde) {
        var h = '', antes = e.paso > 0 && !tocando && e.pasos[e.paso - 1];
        if (antes) e.fichas.forEach(function (f) {
            if (!antes[f.id] || !donde[f.id]) return;
            var a = aVista(antes[f.id]), b = aVista(donde[f.id]);
            if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 6) return;
            h += '<circle cx="' + a[0] + '" cy="' + a[1] + '" r="5"/><path d="M' + a[0] + ' ' + a[1] + 'L' + b[0] + ' ' + b[1] + '"/>';
        });
        q('.pv-caminos').innerHTML = h;
    }
    function pintarTodo() { medir(); pintarCampo(); pintarTinta(); lienzo(1).limpia(); pintarFichas(); pintarBotones(); var d = q('.pv-panel').dataset; if (d.e) panelEquipos(); else if (d.p && !q('.pv-panel textarea')) panelPlantilla(); else if (d.f) cerrarPanel(); }

    // ---- Botonera ----
    function boton(acc, icono, texto, extra) { return '<button type="button" data-a="' + acc + '" ' + (extra || '') + '>' + ico(icono) + '<span>' + texto + '</span></button>'; }
    function montar() {
        raiz = document.createElement('div');
        raiz.id = 'pizarra-vestuario'; raiz.setAttribute('role', 'dialog'); raiz.setAttribute('aria-modal', 'true'); raiz.setAttribute('aria-label', 'Pizarra de vestuario'); raiz.tabIndex = -1;
        raiz.innerHTML = '<style>' + CSS + '</style>'
            + '<div class="pv-barra pv-izq" role="toolbar" aria-label="Dibujar">'
            + boton('h:mover', 'mover', 'Mover') + boton('h:rotulador', 'rotulador', 'Rotulador') + boton('h:flecha', 'flecha', 'Flecha') + boton('h:pase', 'pase', 'Pase') + boton('h:zona', 'zona', 'Zona') + boton('h:zonalibre', 'zonalibre', 'Zona libre') + boton('h:borrador', 'borrador', 'Borrador')
            + '<div class="pv-tintas"></div><button type="button" data-a="grosor" class="pv-grosor"><i></i><span></span></button>'
            + boton('deshacer', 'deshacer', 'Deshacer') + boton('rehacer', 'rehacer', 'Rehacer') + boton('limpiar', 'limpiar', 'Borrar pintura') + '</div>'
            + '<div class="pv-zona"><canvas></canvas><svg class="pv-svg pv-abajo"><g class="pv-campo"></g></svg><canvas></canvas><svg class="pv-svg pv-arriba"><g class="pv-caminos"></g><g class="pv-fichas"></g></svg><div class="pv-aviso" role="status"></div></div>'
            + '<div class="pv-barra pv-der" role="toolbar" aria-label="Fichas y movimientos"><div class="pv-bandeja" aria-label="Imanes: arrástralos al campo">'
            + [['a', 'Mi equipo'], ['b', 'Rival'], ['c', 'Comodín'], ['balon', 'Balón'], ['cono', 'Cono']].map(function (t) { return '<button type="button" data-iman="' + t[0] + '" aria-label="Añadir ' + t[1] + '" title="' + t[1] + '"></button>'; }).join('') + '</div>'
            + boton('plantilla', 'jugadores', 'Mis jugadores') + boton('panel', 'campo', 'Equipos y campo')
            + '<div class="pv-pasos"><button type="button" data-a="antes" aria-label="Paso anterior">' + ico('izq') + '</button><b></b><button type="button" data-a="despues" aria-label="Paso siguiente">' + ico('der') + '</button></div>'
            + boton('paso', 'mas', 'Añadir paso') + boton('play', 'play', 'Reproducir', 'class="pv-play"') + '<button type="button" data-a="velocidad" class="pv-vel"></button>'
            + boton('salir', 'salir', 'Salir', 'class="pv-salir"') + '</div><div class="pv-panel" hidden></div>';
        document.body.appendChild(raiz);
        // El campo va debajo de la tinta: se ordena por capas
        raiz.addEventListener('click', pulsar);
        raiz.addEventListener('contextmenu', function (x) { x.preventDefault(); });
        var z = q('.pv-zona');
        z.addEventListener('pointerdown', bajar); q('.pv-bandeja').addEventListener('pointerdown', sacarIman);
        raiz.addEventListener('pointermove', mover); raiz.addEventListener('pointerup', soltar); raiz.addEventListener('pointercancel', soltar);
        document.addEventListener('keydown', teclas, true);
        window.addEventListener('resize', alCambiar);
    }
    function pintarBotones() {
        raiz.querySelectorAll('[data-a^="h:"]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.a === 'h:' + util.h)); });
        q('.pv-tintas').innerHTML = TINTAS.map(function (t, i) { return '<button type="button" data-a="tinta:' + i + '" aria-pressed="' + (util.c === i) + '" aria-label="Rotulador ' + t[claro() ? 0 : 2].toLowerCase() + '"><i style="background:' + color(i) + '"></i></button>'; }).join('');
        q('.pv-grosor i').style.height = util.gordo ? '.62em' : '.26em';
        q('.pv-grosor span').textContent = util.gordo ? 'Trazo grueso' : 'Trazo fino';
        q('[data-a=deshacer]').disabled = pos <= 0; q('[data-a=rehacer]').disabled = pos >= historia.length - 1;
        q('.pv-pasos b').textContent = (e.paso + 1) + ' de ' + e.pasos.length;
        q('[data-a=antes]').disabled = e.paso === 0; q('[data-a=despues]').disabled = e.paso === e.pasos.length - 1;
        q('[data-a=paso]').disabled = e.pasos.length >= MAX_PASOS;
        var p = q('.pv-play'); p.innerHTML = ico(tocando ? 'stop' : 'play') + '<span>' + (tocando ? 'Parar' : 'Reproducir') + '</span>';
        q('.pv-vel').textContent = 'Ritmo: ' + VELOCIDADES[velocidad][0].toLowerCase();
        raiz.querySelectorAll('[data-iman]').forEach(function (b) { var t = b.dataset.iman; b.innerHTML = '<svg viewBox="-20 -20 40 40">' + dibujoFichaMini({ t: t, n: '+' }) + '</svg>'; });
        q('.pv-zona').dataset.h = util.h;
    }
    function dibujoFichaMini(f) { var r = vista.radio; vista.radio = 15.5; var s = dibujoFicha(f); vista.radio = r; return s; }
    function aviso(t) { var a = q('.pv-aviso'); a.textContent = t; a.classList.add('ver'); clearTimeout(avisoT); avisoT = setTimeout(function () { a.classList.remove('ver'); }, 4200); }

    function pulsar(ev) {
        var b = ev.target.closest('[data-a]'); if (!b || b.disabled) return;
        var a = b.dataset.a.split(':'), v = a[1];
        if (a[0] !== 'play' && a[0] !== 'velocidad') parar();
        if (a[0] === 'h') { util.h = v; pintarBotones(); }
        else if (a[0] === 'tinta') { util.c = +v; if (util.h === 'mover' || util.h === 'borrador') util.h = 'rotulador'; pintarBotones(); }
        else if (a[0] === 'grosor') { util.gordo = !util.gordo; pintarBotones(); }
        else if (a[0] === 'deshacer') irA(pos - 1);
        else if (a[0] === 'rehacer') irA(pos + 1);
        else if (a[0] === 'limpiar') { if (!e.tinta.length) return aviso('No hay nada pintado'); e.tinta = []; apuntar(); pintarTinta(); aviso('Pintura borrada. Las fichas se quedan. Con Deshacer vuelve.'); }
        else if (a[0] === 'paso') {
            e.pasos.splice(e.paso + 1, 0, JSON.parse(JSON.stringify(actual()))); e.paso++; util.h = 'mover';
            apuntar(); situar(actual()); aviso('Paso ' + (e.paso + 1) + ': mueve las fichas a su nueva posición');
        }
        else if (a[0] === 'antes' || a[0] === 'despues') { e.paso += a[0] === 'antes' ? -1 : 1; situar(actual()); pintarBotones(); guardar(); }
        else if (a[0] === 'quitarpaso') { e.pasos.splice(e.paso, 1); e.paso = Math.max(0, e.paso - 1); apuntar(); pintarTodo(); }
        else if (a[0] === 'play') { if (tocando) parar(); else reproducir(); }
        else if (a[0] === 'velocidad') { velocidad = (velocidad + 1) % VELOCIDADES.length; pintarBotones(); }
        else if (a[0] === 'panel') { if (q('.pv-panel').hidden || !q('.pv-panel').dataset.e) panelEquipos(); else cerrarPanel(); }
        else if (a[0] === 'plantilla') { if (!q('.pv-panel').hidden && q('.pv-panel').dataset.p) cerrarPanel(); else panelPlantilla(); }
        else if (a[0] === 'lista') guardarLista(leerLista(q('.pv-panel textarea').value));
        else if (a[0] === 'ejemplo') guardarLista(leerLista(EJEMPLO));
        else if (a[0] === 'editarlista') panelPlantilla(true);
        else if (a[0] === 'once' || a[0] === 'sinnombres' || a[0] === 'jug') {
            if (a[0] === 'once') ponerOnce();
            else if (a[0] === 'sinnombres') e.fichas.filter(function (f) { return f.t === 'a' && f.nombre; }).forEach(sacar);
            else { var j = plantilla[+v], ya = fichaDe(j); if (ya) sacar(ya); else meter(j, 'a'); }
            var alto = q('.pv-panel').scrollTop; apuntar(); pintarFichas(); panelPlantilla(); q('.pv-panel').scrollTop = alto;
        }
        else if (a[0] === 'cerrarpanel') cerrarPanel();
        else if (a[0] === 'campo') { cambiarCampo(v); }
        else if (a[0] === 'fondo') { e.fondo = v; apuntar(); pintarTodo(); }
        else if (a[0] === 'nueva') { var f = e.fondo; e = inicial(); e.fondo = f; colocar('a', e.sis.a); colocar('b', e.sis.b); balonDeSalida(); apuntar(); pintarTodo(); cerrarPanel(); aviso('Pizarra nueva. Con Deshacer vuelve la anterior.'); }
        else if (a[0] === 'quitarficha') { quitar(v); apuntar(); cerrarPanel(); pintarFichas(); }
        else if (a[0] === 'salir') cerrar();
    }
    function cambiarCampo(c) {
        if (c === e.campo) return;
        e.campo = c; e.pasos = [actual()]; e.paso = 0;
        var habia = e.fichas.some(function (f) { return f.t === 'balon'; });
        e.fichas.filter(function (f) { return f.t === 'balon'; }).forEach(function (f) { quitar(f.id); });
        colocar('a', e.sis.a); colocar('b', e.sis.b); if (habia) balonDeSalida();
        apuntar(); pintarTodo(); aviso('Equipos recolocados. Con Deshacer vuelve lo de antes.');
    }

    // ---- Paneles ----
    function cerrarPanel() { var p = q('.pv-panel'); p.hidden = true; p.innerHTML = ''; delete p.dataset.f; delete p.dataset.p; delete p.dataset.e; }
    function abrirPanel(titulo, html) { var p = q('.pv-panel'); delete p.dataset.f; delete p.dataset.p; delete p.dataset.e; p.innerHTML = '<div class="pv-cab"><b>' + titulo + '</b><button type="button" data-a="cerrarpanel">Listo</button></div>' + html; p.hidden = false; return p; }
    function panelEquipos() {
        var sel = function (eq, n) {
            return '<label>' + n + '<select data-sis="' + eq + '"><option value="">Sin jugadores</option>' + EJ_FORM_GRUPOS.map(function (g) {
                return '<optgroup label="' + g[1] + '">' + g[2].map(function (s) { return '<option' + (e.sis[eq] === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</optgroup>';
            }).join('') + '</select></label>';
        };
        var fila = function (n, lista, a, val) { return '<fieldset><legend>' + n + '</legend>' + lista.map(function (l) { return '<button type="button" data-a="' + a + ':' + l[0] + '" aria-pressed="' + (val === l[0]) + '">' + l[1] + '</button>'; }).join('') + '</fieldset>'; };
        var p = abrirPanel('Equipos y campo', sel('a', 'Mi equipo') + sel('b', 'Rival') + fila('Campo', CAMPOS, 'campo', e.campo) + fila('Color de la pizarra', FONDOS, 'fondo', e.fondo)
            + '<fieldset><legend>Empezar de cero</legend>' + (e.pasos.length > 1 ? '<button type="button" data-a="quitarpaso">Quitar el paso ' + (e.paso + 1) + '</button>' : '') + '<button type="button" data-a="nueva">Pizarra nueva</button></fieldset>');
        p.dataset.e = 1;
        p.querySelectorAll('select').forEach(function (s) { s.onchange = function () { colocar(s.dataset.sis, s.value); apuntar(); pintarFichas(); }; });
    }
    function panelFicha(id) {
        var f = e.fichas.find(function (x) { return x.id === id; }); if (!f) return;
        var jug = f.t === 'a' || f.t === 'b', quien = { a: 'Jugador de mi equipo', b: 'Jugador rival', c: 'Comodín', balon: 'Balón', cono: 'Cono' }[f.t];
        var cambio = f.t === 'a' && plantilla.length ? '<label>Jugador<select><option value="">Elegir de mi lista</option>' + plantilla.map(function (j, i) { return '<option value="' + i + '"' + (fichaDe(j) === f ? ' selected' : '') + '>' + esc((j.n + ' ' + j.nombre).trim()) + '</option>'; }).join('') + '</select></label>' : '';
        var p = abrirPanel(quien, cambio + (jug ? '<label>Número<input data-c="n" inputmode="numeric" maxlength="2" value="' + esc(f.n) + '"></label>' : '')
            + (jug || f.t === 'c' ? '<label>Nombre<input data-c="nombre" maxlength="14" autocomplete="off" value="' + esc(f.nombre || '') + '"></label>' : '')
            + '<fieldset><button type="button" data-a="quitarficha:' + f.id + '">Quitar del campo</button></fieldset>');
        p.dataset.f = id;
        if (cambio) p.querySelector('select').onchange = function () {
            var j = plantilla[+this.value]; if (this.value === '') return;
            var otro = fichaDe(j);   // si ya estaba en el campo, se cambian el sitio
            if (otro && otro !== f) { if (f.nombre) { otro.n = f.n; otro.nombre = f.nombre; otro.pos = f.pos; } else sacar(otro); }
            f.n = j.n || ''; f.nombre = corto(j.nombre); f.pos = j.pos;
            apuntar(); pintarFichas(); panelFicha(id);
        };
        p.querySelectorAll('input').forEach(function (i) {
            i.oninput = function () { f[i.dataset.c] = i.dataset.c === 'n' ? i.value.replace(/\D/g, '') : i.value.trim(); pintarFichas(); };
            i.onchange = apuntar;
        });
    }

    // ---- Dedos, ratón y lápiz. Cada uno lleva su propio gesto ----
    function fichaEn(p) {
        var mejor = null, d0 = Math.max(vista.radio * 1.35, 24 / vista.k), donde = actual();
        e.fichas.forEach(function (f) { var o = donde[f.id], d = Math.hypot(o[0] - p[0], o[1] - p[1]) - (f.t === 'balon' ? 4 : 0); if (d < d0 && !ocupada(f.id)) { d0 = d; mejor = f.id; } });
        return mejor;
    }
    function ocupada(id) { var si = false; dedos.forEach(function (d) { if (d.ficha === id) si = true; }); return si; }
    function bajar(ev) {
        if (ev.pointerType === 'mouse' && ev.button !== 0) return;
        ev.preventDefault(); parar(); medirZona();
        if (document.activeElement && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) document.activeElement.blur();
        var goma = ev.pointerType === 'pen' && (ev.buttons & 32), h = goma ? 'borrador' : util.h, p = aCampo(ev);
        if (h === 'mover') {
            var id = fichaEn(p); if (!id) return;
            coger(ev, id, p);
        } else {
            var ancho = h === 'borrador' ? (util.gordo ? 46 : 26) : (util.gordo ? 6.5 : 3.2);
            dedos.set(ev.pointerId, { trazo: { h: h, c: util.c, g: ancho, p: [red(p)] }, hecho: 0 });
            if (h === 'borrador') trazar(lienzo(0), dedos.get(ev.pointerId).trazo);
            pintarVivos(); atrapar(ev);
        }
    }
    var red = function (p) { return [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]; };
    function medirZona() { vista.r = q('.pv-zona').getBoundingClientRect(); }
    function atrapar(ev) { try { raiz.setPointerCapture(ev.pointerId); } catch (x) { } }
    function coger(ev, id, p) {
        var o = actual()[id];
        dedos.set(ev.pointerId, { ficha: id, dx: o[0] - p[0], dy: o[1] - p[1], x0: ev.clientX, y0: ev.clientY });
        var g = q('.pv-fichas [data-id="' + id + '"]'); g.classList.add('cogida'); g.parentNode.appendChild(g);
        atrapar(ev);
    }
    function sacarIman(ev) {
        var b = ev.target.closest('[data-iman]'); if (!b || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
        ev.preventDefault(); parar(); medirZona();
        var t = b.dataset.iman, p = aCampo(ev), f = { t: t };
        if (t === 'a' || t === 'b') f.n = siguienteNumero(t);
        poner(f, p[0], p[1]); pintarFichas(); coger(ev, f.id, p);
        var d = dedos.get(ev.pointerId); d.nueva = true; util.h = 'mover'; pintarBotones();
    }
    function mover(ev) {
        var d = dedos.get(ev.pointerId); if (!d) return;
        if (d.ficha) {
            var p = aCampo(ev); actual()[d.ficha] = red([p[0] + d.dx, p[1] + d.dy]);
            var g = q('.pv-fichas [data-id="' + d.ficha + '"]'), v = aVista(actual()[d.ficha]);
            if (g) g.setAttribute('transform', 'translate(' + v[0] + ' ' + v[1] + ')');
            pintarCaminos(actual()); return;
        }
        var lista = ev.getCoalescedEvents ? ev.getCoalescedEvents() : []; if (!lista.length) lista = [ev];
        var t = d.trazo, antes = t.p.length;
        if (t.h === 'zona') { t.p = [t.p[0], red(aCampo(ev))]; pintarVivos(); return; }
        lista.forEach(function (x) { var p = red(aCampo(x)), u = t.p[t.p.length - 1]; if (Math.hypot(p[0] - u[0], p[1] - u[1]) > 0.8) t.p.push(p); });
        if (t.p.length === antes) return;
        if (t.h === 'borrador') trazar(lienzo(0), t, antes); else pintarVivos();
    }
    function soltar(ev) {
        var d = dedos.get(ev.pointerId); if (!d) return;
        dedos.delete(ev.pointerId);
        if (d.ficha) {
            // Dos toques seguidos en la misma ficha: número, nombre y quitar
            var quieta = Math.hypot(ev.clientX - d.x0, ev.clientY - d.y0) < 10, ahora = performance.now();
            if (quieta && !d.nueva && toque.id === d.ficha && ahora - toque.t < 450) { toque = {}; panelFicha(d.ficha); }
            else toque = quieta && !d.nueva ? { id: d.ficha, t: ahora } : {};
            var o = actual()[d.ficha], r = vista.r, fuera = ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom;
            if (d.nueva && Math.hypot(ev.clientX - d.x0, ev.clientY - d.y0) < 12) {   // un toque sin arrastrar: la ficha sale al centro
                var n = e.fichas.length % 5; o = [340 + n * 34, 330]; fuera = false;
            }
            if (fuera && ev.type !== 'pointercancel') { quitar(d.ficha); if (!d.nueva) aviso('Ficha quitada. Con Deshacer vuelve.'); }
            else {
                // Que ninguna ficha se quede medio escondida en el borde de la pantalla
                var v = aVista(o), m = vista.radio, x0 = -vista.ox / vista.k, y0 = -vista.oy / vista.k;
                v = [Math.min(Math.max(v[0], x0 + m), x0 + r.width / vista.k - m), Math.min(Math.max(v[1], y0 + m), y0 + r.height / vista.k - m)];
                o = red(vista.pie ? [800 - v[1], v[0]] : v); actual()[d.ficha] = o;
                if (d.nueva) e.pasos.forEach(function (p) { p[d.ficha] = o.slice(); });
            }
            if (dedos.size) { var g = q('.pv-fichas [data-id="' + d.ficha + '"]'); if (g) { if (actual()[d.ficha]) { g.classList.remove('cogida'); var w = aVista(actual()[d.ficha]); g.setAttribute('transform', 'translate(' + w[0] + ' ' + w[1] + ')'); } else g.remove(); } }
            else pintarFichas();
        } else {
            if (/^zona/.test(d.trazo.h)) {   // un toque suelto no llega a ser una zona
                var lados = [0, 1].map(function (i) { var v = d.trazo.p.map(function (q) { return q[i]; }); return Math.max.apply(0, v) - Math.min.apply(0, v); });
                if (Math.min(lados[0], lados[1]) < 8) { pintarVivos(); return aviso('Arrastra el dedo para dibujar la zona'); }
            }
            e.tinta.push(d.trazo);
            if (d.trazo.h === 'borrador') { if (!e.tinta.some(function (t) { return t.h !== 'borrador'; })) e.tinta = []; }
            else trazar(lienzo(0), d.trazo);
            pintarVivos();
        }
        apuntar();
    }
    function soltarTodo() { dedos.clear(); }

    // ---- Reproducir los pasos ----
    function reproducir() {
        if (e.pasos.length < 2) return aviso('Primero pulsa Añadir paso, mueve las fichas y vuelve a Reproducir');
        cerrarPanel(); soltarTodo();
        var i = 0, t0 = performance.now() + 500, t = { }; tocando = t; e.paso = 0; pintarBotones(); situar(e.pasos[0]);
        t.fin = requestAnimationFrame(function paso(ahora) {
            if (tocando !== t || !raiz) return;
            var dur = VELOCIDADES[velocidad][1], k = Math.max(0, (ahora - t0) / dur), a = e.pasos[i], b = e.pasos[i + 1];
            if (k >= 1) {
                i++; t0 = ahora; e.paso = i; q('.pv-pasos b').textContent = (i + 1) + ' de ' + e.pasos.length; situar(b);
                if (i >= e.pasos.length - 1) { tocando = null; pintarBotones(); situar(actual()); guardar(); return; }
            } else {
                var s = k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k), m = {};
                Object.keys(a).forEach(function (id) { m[id] = [a[id][0] + (b[id][0] - a[id][0]) * s, a[id][1] + (b[id][1] - a[id][1]) * s]; });
                situar(m);
            }
            t.fin = requestAnimationFrame(paso);
        });
    }
    function parar() { if (!tocando) return; cancelAnimationFrame(tocando.fin); tocando = null; situar(actual()); pintarBotones(); }

    function teclas(ev) {
        var escribe = /INPUT|SELECT|TEXTAREA/.test(ev.target.tagName);
        if ((ev.ctrlKey || ev.metaKey) && !escribe && ev.key.toLowerCase() === 'z') { ev.preventDefault(); irA(pos + (ev.shiftKey ? 1 : -1)); }
        else if (ev.key === 'Escape' && !q('.pv-panel').hidden) { ev.preventDefault(); cerrarPanel(); }
        else if (ev.key === 'Enter' && ev.target.tagName === 'INPUT') { ev.target.blur(); cerrarPanel(); }
        ev.stopPropagation();   // las teclas del resto del HUB no actúan con la pizarra abierta
    }
    var cambioT = 0;
    function alCambiar() { clearTimeout(cambioT); cambioT = setTimeout(function () { if (raiz) { soltarTodo(); pintarTodo(); } }, 80); }

    function abrir() {
        if (raiz) return;
        util = { h: 'mover', c: 0, gordo: false }; historia = []; pos = -1; dedos.clear(); tocando = null;
        e = recuperar();
        var volvio = !!e;
        if (!e) { e = inicial(); colocar('a', e.sis.a); colocar('b', e.sis.b); balonDeSalida(); }
        montar(); cargarPlantilla(); pintarTodo(); apuntar(); raiz.focus();
        if (raiz.requestFullscreen) raiz.requestFullscreen().then(alCambiar).catch(function () { });
        aviso(volvio ? 'Aquí sigue tu última pizarra' : 'Arrastra las fichas con el dedo. Elige un rotulador para pintar.');
    }
    function cerrar() {
        if (!raiz) return;
        parar(); soltarTodo(); clearTimeout(ocioso);
        try { var c = copia(); localStorage.setItem(clave(), JSON.stringify(c)); } catch (x) { }
        document.removeEventListener('keydown', teclas, true); window.removeEventListener('resize', alCambiar);
        if (document.fullscreenElement === raiz) document.exitFullscreen().catch(function () { });
        raiz.remove(); raiz = null;
    }

    var CSS = '#pizarra-vestuario{--u:max(8.6vh,84px);--l:max(1.45vh,11px);position:fixed;inset:0;z-index:100000;display:flex;background:#0f172a;color:#f8fafc;font:600 var(--l)/1.15 Inter,system-ui,sans-serif;user-select:none;-webkit-user-select:none;outline:0}'
        + '#pizarra-vestuario *{box-sizing:border-box}'
        + '#pizarra-vestuario .pv-barra{flex:none;width:calc(var(--u)*1.12);padding:.6vh;display:flex;flex-direction:column;gap:.6vh;overflow:auto;scrollbar-width:none;touch-action:pan-y}'
        + '#pizarra-vestuario button{font:inherit;color:inherit;border:0;border-radius:1vh;background:#1e293b;cursor:pointer;touch-action:manipulation}'
        + '#pizarra-vestuario .pv-barra>button{flex:1 1 0;min-height:44px;max-height:calc(var(--u)*1.1);width:100%;padding:.3vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.4vh}'
        + '#pizarra-vestuario .pv-barra svg{width:calc(var(--u)*.36);height:calc(var(--u)*.36);flex:none}'
        + '#pizarra-vestuario button:hover:not(:disabled):not([aria-pressed=true]){background:#334155}#pizarra-vestuario button:disabled{opacity:.38;cursor:default}'
        + '#pizarra-vestuario button[aria-pressed=true]{background:#f8fafc;color:#0f172a}#pizarra-vestuario :focus-visible{outline:3px solid #fbbf24;outline-offset:-3px}'
        + '#pizarra-vestuario .pv-tintas,#pizarra-vestuario .pv-bandeja{flex:none;display:grid;grid-template-columns:1fr 1fr;gap:.6vh}'
        + '#pizarra-vestuario .pv-tintas button,#pizarra-vestuario .pv-bandeja button{aspect-ratio:1;padding:0;display:grid;place-items:center;min-width:0}'
        + '#pizarra-vestuario .pv-bandeja{flex:5 1 0;grid-template-columns:1fr;grid-auto-rows:1fr;min-height:248px;max-height:calc(var(--u)*4.6)}#pizarra-vestuario .pv-bandeja button{aspect-ratio:auto;min-height:0}#pizarra-vestuario .pv-bandeja svg{pointer-events:none}'
        + '#pizarra-vestuario .pv-tintas i{width:62%;aspect-ratio:1;border-radius:50%;border:2px solid #64748b}'
        + '#pizarra-vestuario .pv-tintas button[aria-pressed=true]{background:#fbbf24}'
        + '#pizarra-vestuario .pv-grosor i{display:block;width:62%;border-radius:1em;background:currentColor;font-size:calc(var(--u)*.2)}'
        + '#pizarra-vestuario .pv-bandeja button{touch-action:none;cursor:grab;background:#475569}#pizarra-vestuario .pv-bandeja svg{width:88%;height:88%;max-height:calc(var(--u)*.68)}'
        + '#pizarra-vestuario .pv-pasos{flex:none;display:grid;grid-template-columns:1fr 1fr;gap:.6vh;text-align:center}#pizarra-vestuario .pv-pasos b{grid-column:1/3;grid-row:1;font-size:1.25em;padding-top:.6vh}'
        + '#pizarra-vestuario .pv-pasos button{min-height:max(5vh,40px);display:grid;place-items:center;padding:0}'
        + '#pizarra-vestuario .pv-barra>.pv-vel{flex:.6 1 0;min-height:34px}#pizarra-vestuario .pv-play{background:#15803d}#pizarra-vestuario .pv-play:hover:not(:disabled){background:#166534}#pizarra-vestuario .pv-salir{background:#991b1b;position:sticky;bottom:0;right:0;z-index:1}#pizarra-vestuario .pv-salir:hover:not(:disabled){background:#7f1d1d}'
        + '#pizarra-vestuario .pv-zona{position:relative;flex:1;min-width:0;min-height:0;overflow:hidden;touch-action:none;cursor:crosshair}#pizarra-vestuario .pv-zona[data-h=mover]{cursor:grab}'
        + '#pizarra-vestuario .pv-zona>canvas,#pizarra-vestuario .pv-zona>svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}#pizarra-vestuario .pv-abajo{z-index:0}#pizarra-vestuario .pv-zona>canvas{z-index:1}#pizarra-vestuario .pv-arriba{z-index:2}'
        + '#pizarra-vestuario .pv-fichas g.cogida{filter:drop-shadow(0 5px 4px rgba(0,0,0,.45))}#pizarra-vestuario .pv-nombre{fill:#fff;stroke:rgba(0,0,0,.7);stroke-width:2.6;paint-order:stroke}#pizarra-vestuario.pv-clara .pv-nombre{fill:#0f172a;stroke:#fff}'
        + '#pizarra-vestuario .pv-caminos{fill:none;stroke:#fde047;stroke-width:2;stroke-dasharray:1 5;stroke-linecap:round}#pizarra-vestuario.pv-clara .pv-caminos{stroke:#475569}'
        + '#pizarra-vestuario .pv-aviso{position:absolute;z-index:3;left:50%;top:2vh;transform:translateX(-50%);width:max-content;max-width:92%;background:#0f172a;color:#fff;padding:1.2vh 2.2vh;border-radius:1.2vh;font-size:max(2vh,15px);text-align:center;opacity:0;pointer-events:none;transition:opacity .2s}#pizarra-vestuario .pv-aviso.ver{opacity:1}'
        + '#pizarra-vestuario .pv-panel{position:absolute;z-index:4;right:calc(var(--u)*1.12 + 1.5vh);top:1.5vh;width:max(46vh,300px);max-width:calc(100vw - 24px);max-height:97vh;overflow:auto;background:#0f172a;border-radius:1.6vh;padding:2vh;font-size:max(1.9vh,15px);display:grid;gap:1.6vh;box-shadow:0 1vh 5vh rgba(0,0,0,.45)}#pizarra-vestuario .pv-panel[hidden]{display:none}'
        + '#pizarra-vestuario .pv-cab{display:flex;justify-content:space-between;align-items:center;font-size:1.2em}#pizarra-vestuario .pv-panel button{min-height:max(5.4vh,44px);padding:0 1.8vh}'
        + '#pizarra-vestuario .pv-panel label{display:grid;gap:.6vh}#pizarra-vestuario .pv-panel select,#pizarra-vestuario .pv-panel input,#pizarra-vestuario .pv-panel textarea{font:inherit;font-size:max(1em,16px);width:100%;min-height:max(5.4vh,44px);padding:0 1.4vh;border:1px solid #64748b;border-radius:1vh;background:#1e293b;color:#fff;user-select:text;-webkit-user-select:text}'
        + '#pizarra-vestuario .pv-panel textarea{padding:1.2vh 1.4vh;line-height:1.5;resize:vertical;font-weight:500}#pizarra-vestuario .pv-panel p{margin:0;font-weight:500;line-height:1.4;color:#cbd5e1}#pizarra-vestuario .pv-si{background:#15803d}#pizarra-vestuario .pv-lista button{flex:1 1 46%;text-align:left;overflow-wrap:anywhere}#pizarra-vestuario .pv-lista b{display:inline-block;min-width:1.5em}'
        + '#pizarra-vestuario fieldset{border:0;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:.8vh}#pizarra-vestuario legend{padding:0;margin-bottom:.6vh}'
        // Pantalla de pie (móvil o tableta): las botoneras pasan arriba y abajo
        + '@media(orientation:portrait){#pizarra-vestuario{--u:max(6.2vh,52px);--l:11px;flex-direction:column}#pizarra-vestuario .pv-barra{width:100%;flex-direction:row;align-items:stretch;touch-action:pan-x;padding:6px;gap:6px}#pizarra-vestuario .pv-barra>button{flex:1 0 64px;width:auto;max-height:none;min-height:var(--u);padding:4px}'
        + '#pizarra-vestuario .pv-tintas,#pizarra-vestuario .pv-bandeja{flex:none;min-height:0;max-height:none;display:flex;gap:6px}#pizarra-vestuario .pv-tintas button,#pizarra-vestuario .pv-bandeja button{height:100%;width:46px;aspect-ratio:auto}#pizarra-vestuario .pv-tintas i{width:28px}#pizarra-vestuario .pv-pasos{display:flex;align-items:center;gap:6px}#pizarra-vestuario .pv-pasos b{padding:0;white-space:nowrap}#pizarra-vestuario .pv-pasos button{width:44px;height:100%}#pizarra-vestuario .pv-barra>.pv-vel{flex:1 0 64px}'
        + '#pizarra-vestuario .pv-panel{right:12px;left:12px;width:auto;top:auto;bottom:calc(var(--u) + 24px);max-height:70vh}}'
        + '@media(orientation:landscape) and (max-height:600px){#pizarra-vestuario .pv-barra>button{min-height:62px}#pizarra-vestuario .pv-barra>button svg{width:24px;height:24px}}'
        + '@media(prefers-reduced-motion:reduce){#pizarra-vestuario .pv-aviso{transition:none}}';

    return { abrir: abrir, cerrar: cerrar, botonHub: botonHub };
})();
