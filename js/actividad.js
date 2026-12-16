// ========== ACTIVIDAD.JS - TopLiderCoach HUB ==========
// Registro de actividad: apunta en que modulo y pestana esta el usuario y cuanto tiempo.
// No toca ningun otro archivo: mira la pantalla cada 5 segundos y envia el resultado a Supabase
// (funcion fn_actividad_registrar, tabla actividad_uso).
// Todo va dentro de una funcion cerrada para no chocar con nombres de otros archivos.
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

    function enviar(f) {
        var u = quien();
        if (!u || !f) return;
        if (f.enviado === f.segundos) return;   // nada nuevo que guardar
        f.enviado = f.segundos;

        var club = null;
        try { if (typeof clubId !== 'undefined' && clubId) club = clubId; } catch (e) {}

        var movil = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '');

        try {
            fetch(SUPABASE_URL + '/rest/v1/rpc/fn_actividad_registrar', {
                method: 'POST',
                keepalive: true,   // para que llegue aunque se cierre la pestana
                headers: {
                    'Content-Type': 'application/json',
                    'apikey': SUPABASE_KEY,
                    'Authorization': 'Bearer ' + SUPABASE_KEY
                },
                body: JSON.stringify({
                    p_id: f.id,
                    p_visita: visitaId,
                    p_user: String(u.id),
                    p_club: club,
                    p_email: u.email || u.user_email || '',
                    p_nombre: u.name || u.display_name || '',
                    p_modulo: f.modulo,
                    p_subtab: f.subtab || '',
                    p_segundos: f.segundos,
                    p_origen: location.hostname || '',
                    p_dispositivo: movil ? 'movil' : 'pc'
                })
            }).catch(function () {});
        } catch (e) {}
    }

    function tick() {
        if (!window.__hubListo) return;          // el HUB aun no ha terminado de arrancar
        if (!quien()) return;
        var d = dondeEstoy();
        if (!d) return;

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

    // Al ocultar o cerrar la pestana se guarda lo que lleve
    document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'hidden' && fila) enviar(fila);
    });
    window.addEventListener('pagehide', function () {
        if (fila) enviar(fila);
    });

    setInterval(tick, TICK * 1000);
    document.addEventListener('hubReady', function () { setTimeout(tick, 500); });
})();
