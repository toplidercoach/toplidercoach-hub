// ============================================================
// CM-PF-ENTRENADOR.JS v1 · Preparacion Fisica en el plan de entrenador
// Usa las mismas pantallas que el Modo Club (cm-prepfisica.js y companeros).
// Solo actua con cuentas de entrenador: en Modo Club no hace nada.
// - Prepara las fichas desde la plantilla de Mi Club (fn_prepfisica_entrenador) al abrir la seccion.
// - Entra por "Jugadores" y deja lo del GPS al final de las pestanas.
// Va DESPUES de cm-pf-informe-jugador.js en index.html.
// ============================================================
(function () {
    'use strict';
    var CONT = 'modulo-prepfisica', turno = 0;

    // Entrenador = entro por WordPress y no es miembro de ningun club
    function esEntrenador() {
        if (typeof clubId === 'undefined' || !clubId) return false;
        if (window.cmAuthSource === 'supabase' || window.__cm_membership) return false;
        return !(window.cmState && cmState.activo);
    }

    function aviso(titulo, texto, boton, accion) {
        var c = document.getElementById(CONT); if (!c) return;
        c.innerHTML = '<div style="background:#0f172a;border-radius:12px;padding:60px 20px;text-align:center;color:#cbd5e1">' +
            '<h3 style="color:#f1f5f9;margin:0 0 8px;font-size:18px">' + titulo + '</h3>' +
            '<p style="margin:0 auto 18px;font-size:14px;line-height:1.5;max-width:440px">' + texto + '</p>' +
            (boton ? '<button type="button" id="cmpfe-btn" style="background:#14b8a6;color:#04211f;border:none;border-radius:8px;padding:10px 20px;font-size:14px;font-weight:700;cursor:pointer">' + boton + '</button>' : '') + '</div>';
        if (boton) document.getElementById('cmpfe-btn').onclick = accion;
    }

    function irAMiClub() { var b = document.querySelector('.main-tab.config'); if (b) b.click(); }

    async function temporada() {
        if (typeof seasonId !== 'undefined' && seasonId) return seasonId;
        var r = await supabaseClient.from('seasons').select('id').eq('club_id', clubId).eq('is_active', true).limit(1);
        return r.data && r.data.length ? r.data[0].id : null;
    }

    // Orden de las pestanas: primero lo que sirve a todos, despues lo del GPS
    function ordenar(c) {
        var tg = c.querySelector('.cmpf-vista-toggle'); if (!tg) return;
        ['jugadores', 'antro', 'cargas', 'sesiones', 'hoy', 'perfil'].forEach(function (v) {
            var b = tg.querySelector('[data-vista="' + v + '"]'); if (b) tg.appendChild(b);
        });
        var h = tg.querySelector('[data-vista="hoy"]'); if (h) h.textContent = 'Pendientes GPS';
    }

    async function abrir() {
        var mio = ++turno;
        aviso('Preparando tu plantilla...', 'Cargando los jugadores de Mi Club.');
        try {
            var idTemp = await temporada();
            if (mio !== turno) return;
            if (!idTemp) { aviso('Falta la temporada', 'Crea o activa una temporada en Mi Club para empezar.', 'Ir a Mi Club', irAMiClub); return; }
            var r = await supabaseClient.rpc('fn_prepfisica_entrenador', { p_club_id: clubId, p_season_id: idTemp });
            if (mio !== turno) return;
            if (r.error) throw r.error;
            if (!r.data || !r.data.ok) throw new Error('No se pudo preparar la plantilla');
            if (!r.data.jugadores) { aviso('Tu plantilla est&aacute; vac&iacute;a', 'A&ntilde;ade a tus jugadores en Mi Club y aparecer&aacute;n aqu&iacute; solos.', 'Ir a Mi Club', irAMiClub); return; }

            if (!cmPfCatalogosReady) await cmPfCargarCatalogos();
            await cmPfCargarGpsConfig();
            await cmPfCargarEjercicios();
            if (mio !== turno) return;
            var c = document.getElementById(CONT);
            cmPfRenderPanel(c);
            ordenar(c);
            await cmPfCargarJugadores();
        } catch (e) {
            if (mio !== turno) return;
            console.error('[Prep. Física entrenador]', e);
            aviso('No se ha podido abrir Preparaci&oacute;n F&iacute;sica', 'Comprueba la conexi&oacute;n y vuelve a intentarlo. Tus datos est&aacute;n guardados.', 'Reintentar', abrir);
        }
    }

    function montar() {
        if (!esEntrenador() || document.getElementById('cm-tab-prepfisica')) return;
        var barra = document.querySelector('.main-tabs'); if (!barra) return;

        // Un entrenador tiene un solo equipo: sobran la etiqueta y el filtro de equipo
        var st = document.createElement('style');
        st.textContent = '#' + CONT + ' .cmpf-player-team-tag,#' + CONT + ' #cmpf-ses-filtro-equipo{display:none}#' + CONT + ' .cmpf-wrap{margin:0}';
        document.head.appendChild(st);

        var t = document.createElement('button');
        t.className = 'main-tab'; t.id = 'cm-tab-prepfisica'; t.type = 'button';
        t.setAttribute('onclick', "cambiarModulo('prepfisica',this)");
        t.innerHTML = '<span class="tab-icon">&#127947;</span><span>Prep. F&iacute;sica</span>';
        var tras = barra.querySelector('.main-tab.analista');
        barra.insertBefore(t, tras ? tras.nextSibling : null);

        if (!document.getElementById(CONT)) {
            var v = document.createElement('div'); v.className = 'vista-modulo'; v.id = CONT;
            var ref = document.getElementById('modulo-dashboard');
            if (ref && ref.parentElement) ref.parentElement.appendChild(v); else document.body.appendChild(v);
        }
        registrarModulo('prepfisica', abrir);
        console.log('[Prep. Física] Plan de entrenador v1 montado');
    }

    if (window.__hubListo) montar();
    else document.addEventListener('hubReady', montar);
})();
