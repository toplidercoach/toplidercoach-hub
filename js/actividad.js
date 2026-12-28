// ========== ACTIVIDAD.JS - TopLiderCoach (planificador) ==========
// Registro de actividad, version 2.
//
// PARTE 1 (igual que la version 1): apunta en que modulo y pestana esta el usuario y
//   cuanto tiempo. Mira la pantalla cada 5 segundos. Tabla actividad_uso.
// PARTE 2 (nueva): apunta lo que hace dentro de cada pantalla: botones que pulsa,
//   lo que busca en la biblioteca de ejercicios, filtros que cambia, avisos de error
//   que le salen y fallos internos. Tabla actividad_eventos.
//
// Lo que NO se apunta nunca: lo que el usuario escribe en formularios, contrasenas,
//   ni textos de las pantallas de Modo Club (medico, fisio, pagos...): ahi solo queda
//   el nombre de la accion, sin texto.
//
// No toca ningun otro archivo. Todo va dentro de una funcion cerrada para no chocar
// con nombres de otros archivos.
(function () {
    'use strict';

    if (window.__actividadCargado) return;
    window.__actividadCargado = true;

    var TICK = 5;                    // cada cuantos segundos se mira la pantalla
    var LATIDO = 60;                 // cada cuantos segundos de uso se guarda el tiempo
    var INACTIVO = 5 * 60 * 1000;    // sin tocar nada 5 min = deja de contar
    var CORTE = 30 * 60 * 1000;      // si vuelve tras 30 min parado, cuenta como entrada nueva

    var visitaId = uid();
    var fila = null;                 // { id, modulo, subtab, segundos, enviado }
    var ultimoGesto = Date.now();
    var ultimoTickActivo = Date.now();
    var desdeLatido = 0;

    function uid() {
        try {
            if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
        } catch (e) {}
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
            var r = Math.random() * 16 | 0;
            return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
        });
    }

    function quien() {
        try {
            if (typeof usuario === 'undefined' || !usuario || usuario.id === undefined || usuario.id === null) return null;
            return usuario;
        } catch (e) { return null; }
    }

    function clubActual() {
        try { if (typeof clubId !== 'undefined' && clubId) return clubId; } catch (e) {}
        return null;
    }

    function seVe(el) {
        return !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length));
    }

    // Modulo y pestana que hay ahora mismo en pantalla
    function dondeEstoy() {
        var app = document.getElementById('app-container');
        if (!app || app.style.display === 'none') return null;
        var mod = document.querySelector('.vista-modulo.active');
        if (!mod || !mod.id) return null;
        var modulo = mod.id.replace(/^modulo-/, '');
        var subtab = '';
        var vistas = mod.querySelectorAll('.vista-contenido.active');
        for (var i = 0; i < vistas.length; i++) {
            if (vistas[i].id && seVe(vistas[i])) { subtab = vistas[i].id; break; }
        }
        if (subtab.indexOf(modulo + '-') === 0) subtab = subtab.slice(modulo.length + 1);
        return { modulo: modulo, subtab: subtab };
    }

    function llamar(funcion, cuerpo) {
        try {
            fetch(SUPABASE_URL + '/rest/v1/rpc/' + funcion, {
                method: 'POST',
                keepalive: true,   // para que llegue aunque se cierre la pestana
                headers: {
                    'Content-Type': 'application/json',
                    'apikey': SUPABASE_KEY,
                    'Authorization': 'Bearer ' + SUPABASE_KEY
                },
                body: JSON.stringify(cuerpo)
            }).catch(function () {});
        } catch (e) {}
    }

    // =====================================================================
    // PARTE 1 - Tiempo por pantalla (sin cambios respecto a la version 1)
    // =====================================================================

    function enviar(f) {
        var u = quien();
        if (!u || !f) return;
        if (f.enviado === f.segundos) return;   // nada nuevo que guardar
        f.enviado = f.segundos;

        var movil = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '');

        llamar('fn_actividad_registrar', {
            p_id: f.id,
            p_visita: visitaId,
            p_user: String(u.id),
            p_club: clubActual(),
            p_email: u.email || u.user_email || '',
            p_nombre: u.name || u.display_name || '',
            p_modulo: f.modulo,
            p_subtab: f.subtab || '',
            p_segundos: f.segundos,
            p_origen: location.hostname || '',
            p_dispositivo: movil ? 'movil' : 'pc'
        });
    }

    function tick() {
        if (!window.__hubListo) return;          // el planificador aun no ha terminado de arrancar
        if (!quien()) return;
        var d = dondeEstoy();
        if (!d) return;

        apuntarVisita();

        var ahora = Date.now();
        var activo = document.visibilityState === 'visible' && (ahora - ultimoGesto) < INACTIVO;

        var cambio = !fila || fila.modulo !== d.modulo || fila.subtab !== d.subtab;
        var vuelve = !!fila && activo && (ahora - ultimoTickActivo) > CORTE;

        if (cambio || vuelve) {
            if (fila) enviar(fila);              // cierra la anterior con su tiempo final
            fila = { id: uid(), modulo: d.modulo, subtab: d.subtab, segundos: 0, enviado: -1 };
            enviar(fila);                        // apunta la entrada
            desdeLatido = 0;
            ultimoTickActivo = ahora;
            return;
        }

        if (activo) {
            fila.segundos += TICK;
            ultimoTickActivo = ahora;
            desdeLatido += TICK;
            if (desdeLatido >= LATIDO) {
                desdeLatido = 0;
                enviar(fila);
            }
        }
    }

    function gesto() { ultimoGesto = Date.now(); }
    ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'wheel'].forEach(function (ev) {
        window.addEventListener(ev, gesto, { passive: true, capture: true });
    });

    // =====================================================================
    // PARTE 2 - Lo que hace dentro de cada pantalla
    // =====================================================================

    // Pantallas donde se puede guardar el texto del boton (son las del entrenador).
    // En el resto (Modo Club: medico, fisio, pagos...) solo se guarda el nombre de la accion.
    var MOD_TEXTO = { dashboard: 1, planificador: 1, pizarra: 1, matchstats: 1, config: 1, biblioteca: 1 };
    // Pantallas donde se guarda lo que se busca y los filtros (son busquedas de ejercicios).
    var MOD_BUSCA = { planificador: 1, pizarra: 1, biblioteca: 1 };

    var MAX_POR_VISITA = 3000;       // tope de seguridad por cada vez que se abre el planificador
    var LOTE = 40;                   // cuantos eventos van en cada envio
    var cola = [];
    var apuntados = 0;
    var ultimoPorTipo = {};          // ultimo evento apuntado de cada tipo, para no repetir
    var visitaApuntada = false;
    var erroresVistos = {};
    var erroresTotal = 0;

    var RE_UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/ig;
    var RE_CLUB = /(^|[\s_-])cm[a-z]{0,8}[-_]/i;          // prefijos de Modo Club: cm-, cmdd-, cmsc-, cmpay-...
    var RE_VENTANA = /modal|overlay|popup|dialog|drawer|ficha/i;
    var NO_FUNCION = { 'if': 1, 'return': 1, 'setTimeout': 1, 'clearTimeout': 1, 'function': 1, 'typeof': 1 };

    function limpio(s, n) {
        s = String(s === undefined || s === null ? '' : s).replace(/\s+/g, ' ').replace(/^ | $/g, '');
        return s.length > n ? s.slice(0, n) : s;
    }

    function atr(el, nombre) {
        try { return (el && el.getAttribute && el.getAttribute(nombre)) || ''; } catch (e) { return ''; }
    }

    function clase(el) { return atr(el, 'class'); }

    // Identificador del elemento: su id o, si no tiene, su primera clase (con un punto delante)
    function idSinUuid(el) {
        var id = limpio(String((el && el.id) || '').replace(RE_UUID, '#'), 60);
        if (id) return id;
        var cl = clase(el).replace(/^\s+/, '').split(/\s+/)[0] || '';
        return cl ? limpio('.' + cl, 60) : '';
    }

    // Esta dentro de una pantalla o ventana de Modo Club?
    function esDeClub(el) {
        var n = 0;
        while (el && el !== document.body && el.nodeType === 1 && n < 25) {
            if (RE_CLUB.test((el.id || '') + ' ' + clase(el))) return true;
            el = el.parentNode; n++;
        }
        return false;
    }

    // Ventana emergente en la que esta el elemento (solo su identificador, nunca su texto)
    // Se prefiere el id de la ventana; si ninguna capa lo tiene, vale el nombre de su clase.
    function ventanaDe(el) {
        var n = 0, porClase = '';
        while (el && el !== document.body && el.nodeType === 1 && n < 25) {
            var id = el.id || '';
            var cl = clase(el);
            var esVentana = (id && RE_VENTANA.test(id)) || (cl && RE_VENTANA.test(cl));
            if (esVentana) {
                if (id) return limpio(id.replace(RE_UUID, '#'), 60);
                if (!porClase) {
                    var partes = cl.split(/\s+/);
                    for (var i = 0; i < partes.length; i++) {
                        if (RE_VENTANA.test(partes[i])) { porClase = limpio('.' + partes[i], 60); break; }
                    }
                }
            }
            el = el.parentNode; n++;
        }
        return porClase;
    }

    function esBoton(el) {
        var tag = el.tagName;
        if (tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY') return true;
        if (tag === 'INPUT') {
            var ty = String(el.type || '').toLowerCase();
            return ty === 'button' || ty === 'submit' || ty === 'checkbox' || ty === 'radio';
        }
        var rol = atr(el, 'role');
        if (rol === 'button' || rol === 'tab' || rol === 'menuitem') return true;
        var cl = clase(el);
        return /(^|\s)(sub-tab|main-tab)(\s|$)/.test(cl) || /(^|[\s_-])(btn|boton)([\s_-]|$)/i.test(cl);
    }

    // Nombre de la accion que lanza el elemento, sacado de su onclick / onchange.
    // Ej: onclick="cambiarSubTab('planificador','crear',this)" -> cambiarSubTab(planificador,crear)
    function accionDe(texto, conArgumentos, conUuid) {
        texto = String(texto || '').slice(0, 400);
        if (!texto) return '';
        var re = /([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\s*\(([^()]*)/g;
        var m;
        while ((m = re.exec(texto))) {
            var nombre = m[1].replace(/^window\./, '');
            if (NO_FUNCION[nombre] || /^(event|this|e|console)\./.test(nombre)) continue;
            var salida = nombre;
            if (conArgumentos) {
                var args = [];
                var trozos = m[2].split(',');
                for (var i = 0; i < trozos.length && args.length < 2; i++) {
                    var a = trozos[i].replace(/^\s+|\s+$/g, '');
                    var q = /^'([\w\- ]{1,40})'$/.exec(a) || /^"([\w\- ]{1,40})"$/.exec(a) || /^(-?\d{1,12})$/.exec(a);
                    if (!q) continue;
                    RE_UUID.lastIndex = 0;
                    if (!conUuid && RE_UUID.test(q[1])) continue;
                    args.push(q[1]);
                }
                RE_UUID.lastIndex = 0;
                if (args.length) salida += '(' + args.join(',') + ')';
            }
            return limpio(salida, 120);
        }
        return '';
    }

    function apuntar(tipo, datos) {
        try {
            if (!window.__hubListo || !quien()) return;
            if (apuntados >= MAX_POR_VISITA) return;
            var d = dondeEstoy() || { modulo: '', subtab: '' };
            var ev = {
                t: tipo, h: Date.now(), m: d.modulo, s: d.subtab,
                f: datos.f || '', x: datos.x || '', i: datos.i || '', c: datos.c || ''
            };
            // Evita apuntar dos veces lo mismo (doble clic, rebotes)
            var clave = tipo + '|' + ev.f + '|' + ev.x + '|' + ev.i;
            var ult = ultimoPorTipo[tipo];
            if (ult && ult.clave === clave && (ev.h - ult.t) < 400) return;
            ultimoPorTipo[tipo] = { clave: clave, t: ev.h };

            cola.push(ev);
            apuntados++;
            if (cola.length >= 25) vaciar();
        } catch (e) {}
    }

    function vaciar() {
        var u = quien();
        if (!u || !cola.length) return;
        var lote = cola.splice(0, LOTE);
        var ahora = Date.now();
        var eventos = [];
        for (var i = 0; i < lote.length; i++) {
            var e = lote[i];
            eventos.push({ t: e.t, a: Math.max(0, ahora - e.h), m: e.m, s: e.s, f: e.f, x: e.x, i: e.i, c: e.c });
        }
        llamar('fn_actividad_eventos', {
            p_visita: visitaId,
            p_user: String(u.id),
            p_club: clubActual(),
            p_email: u.email || u.user_email || '',
            p_origen: location.hostname || '',
            p_eventos: eventos
        });
    }

    function vaciarTodo() {
        var vueltas = 0;
        while (cola.length && vueltas < 5) { vaciar(); vueltas++; }
    }

    // --- Una vez por visita: navegador y tamano de pantalla ---
    function apuntarVisita() {
        if (visitaApuntada) return;
        visitaApuntada = true;
        try {
            var ua = navigator.userAgent || '';
            var nav = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' :
                /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Otro';
            var so = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' :
                /Mac OS X/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'Otro';
            apuntar('visita', {
                x: nav + ' | ' + so + ' | pantalla ' + screen.width + 'x' + screen.height +
                    ' | ventana ' + window.innerWidth + 'x' + window.innerHeight
            });
        } catch (e) {}
    }

    // --- Clics ---
    // Devuelve lo que hay que apuntar de un clic sobre el elemento t, o null si no interesa.
    function datosDeClic(t) {
            if (!t || t.nodeType !== 1) return null;

            // Buscar hacia arriba el boton o elemento con accion
            var el = null, n = 0, x = t;
            while (x && x !== document.body && x.nodeType === 1 && n < 8) {
                if (esBoton(x) || atr(x, 'onclick')) { el = x; break; }
                x = x.parentNode; n++;
            }

            if (!el) {
                // Sin boton reconocible: solo cuenta si es algo pulsable y no es un dibujo (pizarra)
                var tag = t.tagName;
                if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'OPTION' || tag === 'LABEL') return null;
                if (t.ownerSVGElement || String(tag).toLowerCase() === 'svg' || tag === 'CANVAS') return null;
                var cursor = '';
                try { cursor = window.getComputedStyle(t).cursor; } catch (e2) {}
                if (cursor !== 'pointer') return null;
                el = t;
            }

            // Dentro de un dibujo (piezas de la pizarra) no se apunta nada
            if (el.ownerSVGElement) return null;

            var d = dondeEstoy() || { modulo: '' };
            var club = esDeClub(el);
            var conTexto = !!MOD_TEXTO[d.modulo] && !club;
            var conUuid = !!MOD_BUSCA[d.modulo] && !club;

            var texto = '';
            if (conTexto && esBoton(el)) {
                texto = limpio(atr(el, 'aria-label') || atr(el, 'title') || el.innerText || el.textContent ||
                    (el.tagName === 'INPUT' ? el.value : '') || '', 40);
            }

            return {
                f: accionDe(atr(el, 'onclick'), conTexto, conUuid),
                x: texto,
                i: idSinUuid(el),
                c: ventanaDe(el)
            };
    }

    function alClic(ev) {
        try {
            if (!window.__hubListo || !quien()) return;
            var datos = datosDeClic(ev.target);
            if (!datos) return;

            // Clic que no ha hecho el usuario sino el propio programa. Pasa con el menu lateral:
            // el usuario pulsa "Planificador" en el menu y el menu pulsa por el la pestana oculta.
            // No se apunta como otro clic: su accion se anade al clic real que lo provoco.
            if (ev.isTrusted === false && !window.__actividadPrueba) {
                var ult = cola.length ? cola[cola.length - 1] : null;
                if (ult && ult.t === 'clic' && (Date.now() - ult.h) < 300 && datos.f) {
                    if (!ult.f) ult.f = datos.f;
                    if (!ult.x) ult.x = datos.x;
                }
                return;
            }

            apuntar('clic', datos);
        } catch (e) {}
    }

    // --- Filtros (desplegables) ---
    function alCambiar(ev) {
        try {
            var t = ev.target;
            if (!t || t.tagName !== 'SELECT') return;
            if (!window.__hubListo || !quien()) return;
            var d = dondeEstoy() || { modulo: '' };
            var club = esDeClub(t);
            var texto = '';
            // El texto elegido solo se guarda en desplegables que son claramente filtros de ejercicios
            var pista = (t.id || '') + ' ' + clase(t) + ' ' + atr(t, 'onchange');
            var esFiltro = /filt|categ|orden|sort|tema|fase|tipo|dific|edad|bibli|subcat/i.test(pista) && !/jugador|player/i.test(pista);
            if (esFiltro && MOD_BUSCA[d.modulo] && !club && t.selectedIndex >= 0 && t.options[t.selectedIndex]) {
                texto = limpio(t.options[t.selectedIndex].text, 40);
            }
            apuntar('filtro', {
                f: accionDe(atr(t, 'onchange'), false, false),
                x: texto,
                i: idSinUuid(t),
                c: ventanaDe(t)
            });
        } catch (e) {}
    }

    // --- Busquedas (solo cajas de busqueda de ejercicios) ---
    var busquedaTimer = null;
    var busquedaEl = null;
    function alEscribir(ev) {
        try {
            var t = ev.target;
            if (!t || t.tagName !== 'INPUT') return;
            var ty = String(t.type || 'text').toLowerCase();
            if (ty !== 'text' && ty !== 'search') return;
            var pista = (t.id || '') + ' ' + atr(t, 'placeholder') + ' ' + clase(t) + ' ' + atr(t, 'aria-label');
            if (ty !== 'search' && !/busc|search/i.test(pista)) return;
            if (/jugador|player/i.test(pista)) return;   // buscadores de personas: no se apuntan
            if (!window.__hubListo || !quien()) return;
            var d = dondeEstoy() || { modulo: '' };
            if (!MOD_BUSCA[d.modulo] || esDeClub(t)) return;

            busquedaEl = t;
            if (busquedaTimer) clearTimeout(busquedaTimer);
            busquedaTimer = setTimeout(function () {
                busquedaTimer = null;
                try {
                    var v = limpio(busquedaEl.value, 60);
                    if (v.length >= 2) apuntar('busqueda', { x: v, i: idSinUuid(busquedaEl), c: ventanaDe(busquedaEl) });
                } catch (e) {}
            }, 1500);
        } catch (e) {}
    }

    // --- Fallos internos del programa ---
    function apuntarError(mensaje, donde) {
        try {
            mensaje = limpio(mensaje, 160);
            if (!mensaje) return;
            if (erroresTotal >= 40) return;
            erroresVistos[mensaje] = (erroresVistos[mensaje] || 0) + 1;
            if (erroresVistos[mensaje] > 2) return;      // el mismo fallo, como mucho 2 veces por visita
            erroresTotal++;
            apuntar('error', { x: mensaje, f: limpio(donde, 80) });
        } catch (e) {}
    }

    window.addEventListener('error', function (ev) {
        try {
            if (!ev || !ev.message) return;              // sin mensaje = imagen o archivo que no carga
            var archivo = String(ev.filename || '').split('/').pop().split('?')[0];
            apuntarError(ev.message, archivo ? archivo + ':' + (ev.lineno || 0) : '');
        } catch (e) {}
    });

    window.addEventListener('unhandledrejection', function (ev) {
        try {
            var r = ev && ev.reason;
            var msg = r && r.message ? r.message : (typeof r === 'string' ? r : '');
            if (msg) apuntarError(msg, 'promesa');
        } catch (e) {}
    });

    // --- Avisos en rojo o amarillo que ve el usuario ---
    (function () {
        try {
            var original = window.showToast;
            if (typeof original !== 'function' || original.__actividad) return;
            var nuevo = function (msg, type) {
                try {
                    if (type === 'error' || type === 'warning') {
                        var d = dondeEstoy() || { modulo: '' };
                        apuntar('aviso', { f: type, x: MOD_TEXTO[d.modulo] ? limpio(msg, 120) : '' });
                    }
                } catch (e) {}
                return original.apply(this, arguments);
            };
            nuevo.__actividad = true;
            if (original.__tlc) nuevo.__tlc = true;      // respeta la marca que pone la demo
            window.showToast = nuevo;
        } catch (e) {}
    })();

    document.addEventListener('click', alClic, true);
    document.addEventListener('change', alCambiar, true);
    document.addEventListener('input', alEscribir, true);

    // =====================================================================
    // Envios
    // =====================================================================

    // Al ocultar o cerrar la pestana se guarda lo que lleve
    document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'hidden') {
            if (fila) enviar(fila);
            vaciarTodo();
        }
    });
    window.addEventListener('pagehide', function () {
        if (fila) enviar(fila);
        vaciarTodo();
    });

    setInterval(tick, TICK * 1000);
    setInterval(vaciar, 10 * 1000);
    document.addEventListener('hubReady', function () { setTimeout(tick, 500); });
})();
