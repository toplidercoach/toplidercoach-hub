// ========== EJ-ANIMADOS.JS (v1) - Ejercicios de la biblioteca TopLiderCoach con animacion ==========
// Los ejercicios siguen estando en WordPress, con su mismo numero. Aqui solo se cambia el dibujo por la version animada:
//   animados/lista.json     que ejercicios estan cambiados y su estado: "publicado" (lo ven todos) o "prueba"
//   animados/<numero>.jpg   imagen nueva (tarjetas, sesiones y PDF)
//   animados/<numero>.json  animacion (se descarga al abrir la ficha)
// Los de "prueba" solo se ven entrando con ?animados=1 (con ?animados=0 se deja de verlos).
// Para volver al dibujo de antes basta con quitar el ejercicio de lista.json. Si algo falla, sale el original.
(function () {
    if (window.ejAnimados) return;
    var BASE = new URL('animados/', location.href.split(/[?#]/)[0]).href, lista = {}, pruebas = false, seccion = '';
    try {
        var q = new URLSearchParams(location.search).get('animados');
        if (q === '1') localStorage.setItem('ej_animados_prueba', '1');
        if (q === '0') localStorage.removeItem('ej_animados_prueba');
        pruebas = localStorage.getItem('ej_animados_prueba') === '1';
    } catch (e) { /* sin almacenamiento: solo los publicados */ }

    var pedir = window.fetch.bind(window);
    var cargada = pedir(BASE + 'lista.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : {}; })
        .then(function (d) { lista = d.ejercicios || {}; seccion = d.seccion || ''; }).catch(function () { lista = {}; })
        .then(subidos);
    // Los que la administración ha corregido a mano y subido desde el panel de revisión: mandan sobre lista.json
    function subidos() {
        if (typeof SUPABASE_URL === 'undefined' || typeof SUPABASE_KEY === 'undefined') return;
        return pedir(SUPABASE_URL + '/rest/v1/ej_publicados?select=ejercicio,version&estado=eq.publicado', { headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY } })
            .then(function (r) { return r.ok ? r.json() : []; })
            .then(function (f) { (f || []).forEach(function (x) { var v = lista[x.ejercicio] || {}; lista[x.ejercicio] = { titulo: v.titulo || '', estado: 'publicado', version: 'r' + x.version, subido: true, fecha: v.fecha }; }); })
            .catch(function () { /* sin conexion con la base de datos: se queda con lista.json */ });
    }
    function archivo(id, ext) { var x = lista[id]; return (x.subido ? SUPABASE_URL + '/storage/v1/object/public/animados/' : BASE) + id + '.' + ext + '?v=' + (x.version || 1); }
    var espera = Promise.race([cargada, new Promise(function (ok) { setTimeout(ok, 3000); })]);

    function vale(id) { var x = lista[id]; return !!x && (x.estado === 'publicado' || (pruebas && x.estado === 'prueba')); }
    function cambiar(ej) { if (ej && vale(ej.id)) ej.imagen = archivo(ej.id, 'jpg'); }

    // Un unico punto de cambio: las respuestas de la biblioteca (planificador y plan de partido la leen de aqui)
    window.fetch = function (url) {
        var p = window.fetch.anterior.apply(this, arguments);
        var u = typeof url === 'string' ? url : (url && url.url) || '';
        if (!/\/toplider\/v1\/ejercicios?[\/?]/.test(u)) return p;
        return Promise.all([p, espera]).then(function (v) {
            var r = v[0];
            if (!r.ok || !Object.keys(lista).length) return r;
            return r.clone().json().then(function (d) {
                (d.ejercicios || []).forEach(cambiar); cambiar(d.ejercicio);
                return new Response(JSON.stringify(d), { status: r.status, headers: { 'Content-Type': 'application/json' } });
            }).catch(function () { return r; });
        });
    };
    window.fetch.anterior = pedir;

    var css = document.createElement('style');
    css.textContent = '.eja{margin-bottom:14px;color:#0f172a;font-size:14px}.eja button,.eja select{font:inherit;color:inherit;min-height:40px;border:1px solid #cbd5e1;background:#fff;border-radius:8px;padding:6px 12px;cursor:pointer}'
        + '.eja :focus-visible{outline:3px solid #7c3aed;outline-offset:2px}.eja-vista{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}.eja [aria-pressed=true],.eja .eja-play{background:#6d28d9;border-color:#6d28d9;color:#fff;font-weight:600}.eja-play{min-width:104px}'
        + '.eja-p{border-radius:10px;overflow:hidden;background:#0f172a}.eja-p svg,.eja-p canvas{display:block;width:100%;height:auto}.eja-p canvas{aspect-ratio:1.6;touch-action:pan-y;cursor:grab}.eja [hidden]{display:none!important}'
        + '.eja .eja-fase{margin:0;color:#fff;font-size:15px;font-weight:600;line-height:1.35;padding:10px 14px;min-height:60px;display:flex;align-items:center}.eja-m{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px}.eja-m input{flex:1 1 140px;min-width:0;height:32px;accent-color:#6d28d9}'
        + '.eja details{margin-top:8px}.eja summary{cursor:pointer;font-weight:600;padding:8px 0}.eja ol{list-style:none;margin:0;padding:0}.eja li button{width:100%;text-align:left;border-color:transparent;background:none;line-height:1.35}.eja li [aria-current=true]{background:#ede9fe;border-color:#6d28d9}.eja .eja-aviso{margin:8px 0 0;color:#475569;font-size:13px}'
        // ajustado a la pantalla: en el modo vestuario y a pantalla completa todo crece con ella
        + '.eja.eja-fit:not([hidden]){display:flex;flex-direction:column;width:100%;height:100%;margin:0;padding:1.2vh;font-size:max(14px,2vh);background:#111827;box-sizing:border-box}.eja-fit .eja-p{flex:1;min-height:0;display:flex;flex-direction:column}'
        + '.eja-fit .eja-l{flex:1;min-height:0;container-type:size;display:flex;align-items:center;justify-content:center}.eja-fit .eja-l svg{height:100%}.eja-fit .eja-l canvas{width:min(100cqw,160cqh)}'
        + '.eja-fit button,.eja-fit select{min-height:max(44px,5vh);padding:0 max(12px,1.6vh);font-size:max(16px,2vh)}.eja-fit .eja-fase{font-size:max(15px,2.6vh);min-height:3.4em;padding:.4em .7em}.eja-fit .eja-m input{height:max(32px,4vh)}.eja-fit select{padding-right:1em}.eja-fit .eja-vista,.eja-fit .eja-m{gap:.5em}.eja-fit details{display:none}.eja.eja-fit .eja-aviso{font-size:max(13px,1.7vh);color:#cbd5e1}'
        + '.eja.eja-fs{position:fixed!important;inset:0;z-index:2147483600;float:none!important;width:100%!important}'
        + '.eja-tag{display:inline-block;background:#dcfce7;color:#166534;font-size:11px;font-weight:600;padding:2px 8px;border-radius:10px}'
        + '.panel.en-fila .eja{float:left;width:min(56%,640px);margin:0 24px 14px 0}@media(max-width:900px){.panel.en-fila .eja{float:none;width:auto;margin-right:0}}'
        + '#detalle-ejercicio img.eja-tapada,#detalle-ejercicio .dl-wrap:has(> .eja-tapada){display:none!important}'
        // El video de siempre, a la vista justo debajo de la imagen, en los ejercicios que aun no tienen animacion publicada
        + '.eja-video{display:flex!important;align-items:center;justify-content:center;gap:12px;min-height:52px;margin:8px 0 0!important;padding:8px 16px;box-sizing:border-box;border-radius:10px;background:#6d28d9;color:#fff!important;font-size:16px;font-weight:700;line-height:1.25;text-decoration:none}.eja-video:hover{background:#5b21b6}.eja-video:focus-visible{outline:3px solid #7c3aed;outline-offset:2px}'
        + '.eja-video::before{content:"";flex:none;border-left:15px solid currentColor;border-top:9px solid transparent;border-bottom:9px solid transparent}.eja-nota{margin:6px 0 14px;color:#475569;font-size:13px;line-height:1.4}'
        + '#detalle-ejercicio:has(.eja:not([hidden])) .eja-nota,#detalle-ejercicio:has(.eja:not([hidden])) .eja-video,.ejb-dos:has(.eja:not([hidden])) .eja-nota,.ejb-dos:has(.eja:not([hidden])) .eja-video,.ejb-dos .eja-tapada{display:none!important}.eja-antes video{display:block;width:100%;height:auto;border-radius:10px;background:#0f172a}'
        // con la animacion a la vista, el boton del video de la web ya no hace falta
        + '#detalle-ejercicio:has(.eja:not([hidden])) .btn-ver-completo{display:none!important}';
    document.head.appendChild(css);

    var tres = null;
    function cargarTres() {
        if (window.EjTres) return Promise.resolve();
        if (!tres) tres = new Promise(function (ok, mal) {
            var s = document.createElement('script'); s.src = BASE + 'ej-tres.js'; s.onload = ok;
            s.onerror = function () { tres = null; mal(new Error('sin 3D')); }; document.head.appendChild(s);
        });
        return tres;
    }

    function montar(caja, d) {
        if (!d.fases || !d.fases.length) d.fases = [{ f: 0, t: '' }];
        var n = d.F.length - 1, t = 0, on = false, ul = 0, fz = -1, vis = 0, giro = 0, V = null, dir = [], ant = 0, tk = 0, foco = 0, M = [];
        caja.innerHTML = '<div class="eja-vista" role="group" aria-label="Vista"><button type="button" data-v="0">Pizarra</button><button type="button" data-v="1">3D</button><button type="button" data-v="2">3D de cerca</button><button type="button" class="eja-pc">Pantalla completa</button></div>'
            + '<div class="eja-p"><div class="eja-l"><svg viewBox="0 0 800 500" role="img" aria-label="Animación del ejercicio en la pizarra"></svg><canvas hidden></canvas></div><p class="eja-fase"></p></div>'
            + '<div class="eja-m"><button type="button" class="eja-play"></button><input type="range" min="0" step="0.01" aria-label="Momento de la animación"><select aria-label="Velocidad"><option value=".5">Lenta</option><option value="1" selected>Normal</option><option value="1.6">Rápida</option></select></div>'
            + '<p class="eja-aviso" hidden></p><details><summary>Fases del ejercicio</summary><ol></ol></details>';
        var $ = function (s) { return caja.querySelector(s); }, svg = $('svg'), barra = $('input'), vel = $('select'), play = $('.eja-play'), aviso = $('.eja-aviso');
        svg.innerHTML = d.svg; barra.max = n;
        d.fases.forEach(function (x, i) {
            var li = document.createElement('li'), b = document.createElement('button');
            b.type = 'button'; b.dataset.f = x.f; b.textContent = (i + 1) + '. ' + x.t; li.appendChild(b); $('ol').appendChild(li);
        });
        [['players', 'player'], ['equipment', 'equipment']].forEach(function (p) {
            d.F[0][p[0]].forEach(function (o) {
                if (!d.F.some(function (f) { var z = f[p[0]].find(function (a) { return a.id === o.id; }); return z.x !== o.x || z.y !== o.y; })) return;
                var g = svg.querySelector('g[data-type="' + p[1] + '"][data-id="' + o.id + '"]');
                if (g) M.push({ g: g, L: p[0], id: o.id, x: o.x, y: o.y, b: ' ' + (g.getAttribute('transform') || '') });
            });
        });
        function pos(k, L, id) {
            var s = Math.min(n - 1, Math.floor(k)), u = k - s, v = 1 - u, A = d.F[s], es = function (o) { return o.id === id; };
            var a = A[L].find(es), b = d.F[s + 1][L].find(es), q = A.trajectories.find(function (o) { return o.linkedId === id; });
            return q ? [v * v * a.x + 2 * v * u * q.cx + u * u * b.x, v * v * a.y + 2 * v * u * q.cy + u * u * b.y] : [a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u];
        }
        function pinta() {
            M.forEach(function (m) { var p = pos(t, m.L, m.id); m.g.setAttribute('transform', 'translate(' + (p[0] - m.x) + ' ' + (p[1] - m.y) + ')' + m.b); });
            barra.value = t;
            var f = 0; d.fases.forEach(function (x, i) { if (t >= x.f - .001) f = i; });
            if (f !== fz) { fz = f; $('.eja-fase').textContent = d.fases[f].t; caja.querySelectorAll('li button').forEach(function (b, i) { b.setAttribute('aria-current', i === f); }); }
            play.textContent = on ? 'Pausa' : t >= n ? 'Repetir' : 'Reproducir';
        }
        function paso(a) {
            if (!on) return;
            if (!caja.isConnected) { on = false; return; }
            t += Math.max(0, Math.min(100, a - ul)) / d.dur * vel.value; ul = a;
            if (t >= n) { t = n; on = false; }
            pinta(); if (on) requestAnimationFrame(paso);
        }
        function arranca() { if (t >= n) t = 0; on = true; ul = performance.now(); pinta(); requestAnimationFrame(paso); }

        // ----- 3D -----
        var q3 = d.d3, X = function (p) { return (p[0] - q3.zx) * q3.m; }, Y = function (p) { return (p[1] - q3.zy) * q3.m; };
        function crea() {
            if (V) V.cierra();
            var c = $('canvas'), nuevo = c.cloneNode(), x0 = null; c.replaceWith(nuevo);
            nuevo.onpointerdown = function (e) { x0 = e.clientX; nuevo.setPointerCapture(e.pointerId); };
            nuevo.onpointermove = function (e) { if (x0 === null) return; giro -= (e.clientX - x0) * .006; x0 = e.clientX; };
            nuevo.onpointerup = nuevo.onpointercancel = function () { x0 = null; };
            V = window.EjTres.crear(nuevo, { X: q3.X, Y: q3.Y }, { cesped: q3.cesped, pint: q3.pint, mate: q3.mate, porterias: q3.port, jug: q3.jug, masBolas: q3.bolas.length - 1, escala: 1.45 });
            dir = q3.jug.map(function () { return null; }); tk = t;
        }
        function pinta3(dt) {
            var B = q3.bolas.map(function (id) {
                var p = pos(t, 'equipment', id), a = q3.altos.find(function (o) { return o[0] === id && t > o[1] && t < o[1] + 1; }), u = a ? t - a[1] : 0;
                return { x: X(p), y: Y(p), z: a ? 4 * a[2] * u * (1 - u) : 0 };
            });
            var f = foco, s = Math.min(n - 1, Math.floor(t));
            for (var i = 0; i < q3.mov; i++) {
                var es = function (o) { return o.id === q3.bolas[i]; }, a = d.F[s].equipment.find(es), b = d.F[s + 1].equipment.find(es);
                if (Math.hypot(a.x - b.x, a.y - b.y) > 3) { f = i; break; }
            }
            if (t === 0) f = 0;
            foco = f;
            var v = on ? vel.value * 1000 / d.dur : 0;
            var ade = .17 * v; // el gesto empieza antes para que el pie llegue al balón cuando sale
            if (on) q3.chut.forEach(function (c) { var c0 = Math.max(0, c[0] - ade); if (tk <= c0 && t > c0 && t - tk < .9) V.chuta(c[1], c[2]); });
            tk = t;
            var J = d.F[0].players.map(function (o, i) {
                var p = pos(t, 'players', o.id), k = Math.min(t, n - .02), a = pos(k, 'players', o.id), b = pos(k + .02, 'players', o.id);
                var dx = X(b) - X(a), dy = Y(b) - Y(a), x = X(p), y = Y(p), m = Math.hypot(dx, dy) > .004 ? Math.atan2(dy, dx) : Math.atan2(B[f].y - y, B[f].x - x);
                if (dir[i] === null) dir[i] = m;
                var z = m - dir[i]; dir[i] += Math.atan2(Math.sin(z), Math.cos(z)) * Math.min(1, dt * 9);
                return { x: x, y: y, dir: dir[i], vx: dx / .02 * v, vy: dy / .02 * v };
            });
            V.pinta({ giro: giro, dt: dt, cerca: vis === 2, estela: [], b: B[f], bs: B.filter(function (_, i) { return i !== f; }), j: J });
        }
        function bucle(a) {
            if (!caja.isConnected) { if (V) { V.cierra(); V = null; } return; }
            if (!vis) { ant = 0; return; }
            var dt = ant ? Math.min(.1, (a - ant) / 1000) : .016; ant = a; pinta3(dt); requestAnimationFrame(bucle);
        }
        function vista(v) {
            var antes = vis; vis = v;
            svg.toggleAttribute('hidden', !!v); $('canvas').toggleAttribute('hidden', !v);
            aviso.hidden = !v; aviso.textContent = 'Arrastra el campo hacia los lados para girar la cámara.';
            caja.querySelectorAll('.eja-vista [data-v]').forEach(function (b, i) { b.setAttribute('aria-pressed', i === v); });
            if (v && !antes) { crea(); requestAnimationFrame(bucle); }
        }
        $('.eja-vista').onclick = function (e) {
            var b = e.target.closest('button'); if (!b) return;
            if (!b.dataset.v) { completa(!caja.classList.contains('eja-fs')); return; }
            var v = +b.dataset.v; if (!v) { vista(0); return; }
            if (!window.EjTres) { aviso.hidden = false; aviso.textContent = 'Cargando el 3D...'; }
            cargarTres().then(function () { if (caja.isConnected) vista(v); }).catch(function () { vista(0); aviso.hidden = false; aviso.textContent = 'No se puede mostrar el 3D en este navegador. La pizarra funciona igual.'; });
        };
        // ----- Pantalla completa -----
        var fija = caja.classList.contains('eja-fit'), nuestra = false;
        function alCambiar() { if (!document.fullscreenElement) completa(false); }
        function tecla(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); completa(false); } }
        function completa(si) {
            if (si === caja.classList.contains('eja-fs')) return;
            caja.classList.toggle('eja-fs', si); caja.classList.toggle('eja-fit', si || fija);
            $('.eja-pc').textContent = si ? 'Salir de pantalla completa' : 'Pantalla completa';
            var f = si ? 'addEventListener' : 'removeEventListener';
            document[f]('fullscreenchange', alCambiar); document[f]('keydown', tecla, true);
            // si ya se esta presentando a pantalla completa (modo vestuario), basta con ocupar todo el hueco
            if (si && !document.fullscreenElement && caja.requestFullscreen) { nuestra = true; caja.requestFullscreen().catch(function () { nuestra = false; }); }
            else if (!si && nuestra) { nuestra = false; if (document.fullscreenElement) document.exitFullscreen().catch(function () {}); }
        }
        play.onclick = function () { if (on) { on = false; pinta(); } else arranca(); };
        barra.oninput = function () { on = false; t = +barra.value; pinta(); };
        $('ol').onclick = function (e) { var b = e.target.closest('button'); if (!b) return; t = +b.dataset.f; pinta(); if (!on) arranca(); };
        vista(0); pinta();
    }

    // En la ficha, la imagen se convierte en el reproductor. En la lista, una etiqueta avisa de que tiene animacion
    var SUBIDOS = typeof SUPABASE_URL === 'undefined' ? '' : SUPABASE_URL + '/storage/v1/object/public/animados/';
    function idDe(img) {
        if (!img) return null;
        var b = img.src.indexOf(BASE) === 0 ? BASE : (SUBIDOS && img.src.indexOf(SUBIDOS) === 0 ? SUBIDOS : ''), m = b && /^(\d+)\.jpg/.exec(img.src.slice(b.length));
        return m && lista[m[1]] ? m[1] : null;
    }
    // El video de siempre se ve en la web: enlace grande bajo la imagen y que hacer si no se abre
    var NOTA = 'Se abre en toplidercoach.com. Si allí no ves el vídeo, entra en la web con tu usuario y vuelve a pulsar aquí.';
    function video(tras, a) {
        a.classList.add('eja-video'); a.textContent = 'Ver el vídeo del ejercicio'; a.removeAttribute('title'); a.target = '_blank'; a.rel = 'noopener';
        var n = document.createElement('p'); n.className = 'eja-nota'; n.textContent = NOTA; tras.after(a, n);
    }
    // Donde se conoce la direccion del video (animados/videos.json), se ve dentro de la ficha en el sitio de la imagen.
    // Devuelve si lo ha puesto. Si el video no carga, se quita y se queda la imagen con el enlace de siempre.
    var direcciones = null;
    function videoDentro(id, img, falla) {
        if (!direcciones) direcciones = pedir(BASE + 'videos.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(function () { direcciones = null; return {}; });
        return direcciones.then(function (d) {
            var u = d[id], p = img && (img.closest('.dl-wrap') || img); if (!u || !p || !p.isConnected) return false;
            u = u.replace(/^t:/, 'https://toplidercoach.com/wp-content/uploads/').replace(/^w:/, 'https://videos.files.wordpress.com/');
            var c = document.createElement('div'), v = document.createElement('video');
            c.className = 'eja eja-antes'; v.controls = true; v.playsInline = true; v.preload = 'metadata'; v.poster = img.currentSrc || img.src;
            v.setAttribute('controlslist', 'nodownload'); v.setAttribute('aria-label', 'Vídeo del ejercicio');
            v.addEventListener('error', function () { if (!c.isConnected) return; c.remove(); img.classList.remove('eja-tapada'); if (falla) falla(); });
            v.src = encodeURI(decodeURI(u)); c.appendChild(v); p.after(c); img.classList.add('eja-tapada');
            // al cambiar de seccion o cerrar la ficha, el video se para
            if (window.IntersectionObserver) new IntersectionObserver(function (e) { if (!e[0].isIntersecting && !v.paused && !document.fullscreenElement && !document.pictureInPictureElement) v.pause(); }).observe(v);
            return true;
        });
    }
    function ficha(det) {
        var im = det.querySelector('img:not(.eja-tapada)'), ver = det.querySelector('.btn-ver-completo:not(.eja-video)');
        if (im && ver) {
            var num = typeof ejercicioSeleccionado !== 'undefined' && ejercicioSeleccionado && ejercicioSeleccionado.id;
            video(im.closest('.dl-wrap') || im, ver);
            if (num && !idDe(im)) videoDentro(num, im);
        }
        var img = det.querySelector('img:not(.eja-tapada)'), id = idDe(img);
        if (!id || det.querySelector('.eja')) return;
        var caja = document.createElement('div'); caja.className = 'eja'; caja.hidden = true; (img.closest('.dl-wrap') || img).after(caja);   // .dl-wrap: la lupa del HUB
        poner(caja, id).then(function (ok) { if (ok) img.classList.add('eja-tapada'); });
    }
    // Pone el reproductor del ejercicio en la caja (oculta hasta que esta listo). Devuelve si lo ha conseguido
    function poner(caja, id) {
        return pedir(archivo(id, 'json')).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
            .then(function (d) { if (!caja.isConnected) return; montar(caja, d); caja.hidden = false; return true; })
            .catch(function (e) { console.warn('[EjAnimados]', id, e); caja.remove(); return false; });
    }
    function tarjetas(l) {
        l.querySelectorAll('.ejercicio-card').forEach(function (c) {
            var g = c.querySelector('.tags'); if (!g || !idDe(c.querySelector('img')) || g.querySelector('.eja-tag')) return;
            var s = document.createElement('span'); s.className = 'eja-tag'; s.textContent = '▶ Animado'; g.prepend(s);
        });
    }
    [['detalle-ejercicio', ficha], ['lista-ejercicios', tarjetas]].forEach(function (p) {
        var el = document.getElementById(p[0]); if (!el) return;
        new MutationObserver(function () { p[1](el); }).observe(el, { childList: true });
    });
    window.ejAnimados = { video: video, videoDentro: videoDentro, montar: montar, poner: poner, vale: vale, pruebas: pruebas, lista_ok: espera, base: BASE, imagen: function (id) { return archivo(id, 'jpg'); }, seccion: function () { return seccion; }, lista: function () { return lista; } };
    console.log('[EjAnimados] ej-animados.js v1 cargado');
})();
