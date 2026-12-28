// ========== EJ-BIBLIOTECA.JS (v2) - Seccion "Biblioteca" del menu lateral ==========
// Todos los ejercicios TopLiderCoach juntos, con filtros y ficha, sin tener que estar haciendo una sesion.
// Los datos para filtrar salen de animados/biblioteca.json (al instante); los ejercicios nuevos de WordPress se suman solos.
// Se ve cuando en animados/lista.json pone "seccion": "publicado", o entrando con ?animados=1.
(function () {
    if (window.ejBiblioteca || !window.ejAnimados) return;
    var A = window.ejAnimados, todos = [], vistos = 24, foco = null, caja, listo = null;
    var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var llano = function (t) { return String(t || '').replace(/_/g, ' ').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
    var nombre = function (t) { return String(t || '').replace(/_/g, ' ').replace(/(^|\s)(\S)/g, function (m, a, b) { return a + b.toUpperCase(); }); };
    var partes = function (t) { return (Array.isArray(t) ? t : String(t || '').split(',')).map(function (x) { return String(x).trim(); }).filter(Boolean); };
    var orden = ['benjamín +', 'alevín +', 'infantil +', 'cadete +', 'juvenil +', 'Pro'];
    // [clave, rotulo, valores de un ejercicio, como se escribe, orden]
    var alfa = function (a, b) { return a.localeCompare(b, 'es'); }, num = function (a, b) { return parseInt(String(a).replace('+', '9')) - parseInt(String(b).replace('+', '9')); };
    var FILTROS = [
        ['entrenador', 'Entrenador', function (e) { return partes(e.entrenador); }, nombre, alfa],
        ['equipo', 'Equipo', function (e) { return partes(e.equipo); }, nombre, alfa],
        ['tema', 'Tema', function (e) { return partes(e.tema); }, String, alfa],
        ['categoria', 'Edad', function (e) { return partes(e.categoria).filter(function (c) { return orden.indexOf(c) >= 0; }); }, function (v) { return v.charAt(0).toUpperCase() + v.slice(1); }, function (a, b) { return orden.indexOf(a) - orden.indexOf(b); }],
        ['num_jugadores', 'Jugadores', function (e) { return partes(e.num_jugadores); }, function (v) { return v + (v === '1' ? ' jugador' : ' jugadores'); }, num],
        ['num_porteros', 'Porteros', function (e) { return partes(e.num_porteros); }, function (v) { return v === '0' ? 'Sin porteros' : v === '+3' ? 'Más de 3 porteros' : v + (v === '1' ? ' portero' : ' porteros'); }, num],
        ['dificultad', 'Dificultad', function (e) { return partes(e.dificultad); }, function (v) { return 'Dificultad ' + v; }, num]
    ];
    var CSS = '#planificador-biblioteca{color:#0f172a}#planificador-biblioteca [hidden]{display:none!important}.ejb-f{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px;background:#fff;border-radius:10px;padding:14px;margin-bottom:12px}'
        + '.ejb-f input[type=search],.ejb-f select{width:100%;min-height:44px;border:1px solid #cbd5e1;border-radius:8px;padding:8px 10px;font:inherit;font-size:14px;background:#fff;color:inherit}.ejb-f input[type=search]{grid-column:span 2}.ejb-f label{display:flex;align-items:center;gap:8px;min-height:44px;font-size:14px;cursor:pointer}.ejb-f label input{width:18px;height:18px;accent-color:#6d28d9}'
        + '.ejb-b{min-height:44px;border:1px solid #cbd5e1;background:#fff;color:#0f172a;border-radius:8px;padding:8px 16px;font:inherit;font-size:14px;font-weight:600;cursor:pointer}.ejb-b.on{background:#6d28d9;border-color:#6d28d9;color:#fff}#planificador-biblioteca :focus-visible{outline:3px solid #7c3aed;outline-offset:2px}'
        + '.ejb-n{margin:0 0 10px;font-size:14px;color:#475569}.ejb-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:14px}.ejb-c{display:flex;flex-direction:column;text-align:left;padding:0;border:1px solid #e2e8f0;background:#fff;border-radius:10px;overflow:hidden;cursor:pointer;font:inherit;color:inherit}.ejb-c:hover{border-color:#7c3aed}'
        + '.ejb-c img{display:block;width:100%;aspect-ratio:8/5;object-fit:cover;background:#14532d}.ejb-c>span{padding:10px 12px 12px;display:grid;gap:4px}.ejb-c b{font-size:14px;line-height:1.3}.ejb-c small{font-size:13px;color:#475569}.ejb-mas{display:block;margin:18px auto 0}'
        + '.ejb-ficha{background:#fff;border-radius:10px;padding:18px;margin-top:12px}.ejb-ficha h2{font-size:22px;line-height:1.25;margin:0 0 14px}.ejb-dos{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:22px;align-items:start}.ejb-dos>div>img{width:100%;border-radius:10px;display:block}'
        + '.ejb-dat{display:grid;grid-template-columns:auto 1fr;gap:4px 14px;margin:0 0 16px;font-size:14px}.ejb-dat dt{color:#475569}.ejb-dat dd{margin:0;font-weight:600}.ejb-txt{font-size:15px;line-height:1.55;overflow-wrap:anywhere}.ejb-txt h2,.ejb-txt h3{font-size:16px;margin:16px 0 6px}.ejb-txt p,.ejb-txt ul,.ejb-txt ol{margin:0 0 8px}.ejb-txt ul,.ejb-txt ol{padding-left:22px}'
        + '.ejb-acc{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 16px}.ejb-acc a{display:inline-flex;align-items:center;text-decoration:none}@media(max-width:860px){.ejb-dos{grid-template-columns:minmax(0,1fr)}}@media(max-width:520px){.ejb-f{grid-template-columns:1fr 1fr;padding:10px}.ejb-g{grid-template-columns:1fr}.ejb-ficha{padding:12px}}';

    function preparar(e) { e._t = llano([e.titulo, e.entrenador, e.equipo, e.tema].join(' ')); e._a = A.vale(e.id); if (e._a) e.imagen = A.imagen(e.id); return e; }
    function cargar() {
        if (listo) return listo;
        listo = A.lista_ok.then(function () { return fetch(A.base + 'biblioteca.json', { cache: 'no-cache' }); }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
            .then(function (d) { todos = d.map(preparar); }).catch(function (e) { listo = null; throw e; });
        listo.then(function () { return fetch(API_BASE + '/ejercicios?page=1&per_page=50'); }).then(function (r) { return r.json(); }).then(function (d) {
            var hay = {}; todos.forEach(function (e) { hay[e.id] = 1; });
            var nuevos = (d.ejercicios || []).filter(function (e) { return !hay[e.id]; });
            if (nuevos.length) { todos = nuevos.map(preparar).concat(todos); opciones(); lista(); }
        }).catch(function () { /* sin WordPress se queda lo que ya hay */ });
        return listo;
    }
    var q = function (s) { return caja.querySelector(s); };
    function opciones() {
        q('.ejb-solo').parentNode.hidden = !todos.some(function (e) { return e._a; }); // sin animados publicados, el filtro no pinta nada
        FILTROS.forEach(function (f) {
            var s = q('[data-k="' + f[0] + '"]'), v = s.value, m = {};
            todos.forEach(function (e) { f[2](e).forEach(function (x) { m[x] = (m[x] || 0) + 1; }); });
            s.innerHTML = '<option value="">' + f[1] + '</option>' + Object.keys(m).sort(f[4]).map(function (x) { return '<option value="' + esc(x) + '">' + esc(f[3](x)) + ' (' + m[x] + ')</option>'; }).join('');
            s.value = v;
        });
    }
    function filtrados() {
        var pal = llano(q('input[type=search]').value).split(/\s+/).filter(Boolean), solo = q('.ejb-solo').checked;
        var fs = FILTROS.map(function (f) { return [f[2], q('[data-k="' + f[0] + '"]').value]; }).filter(function (f) { return f[1]; });
        return todos.filter(function (e) {
            return (!solo || e._a) && pal.every(function (p) { return e._t.indexOf(p) >= 0; }) && fs.every(function (f) { return f[0](e).indexOf(f[1]) >= 0; });
        });
    }
    function lista() {
        var r = filtrados();
        q('.ejb-n').textContent = r.length === 1 ? '1 ejercicio' : r.length + ' ejercicios';
        q('.ejb-g').innerHTML = r.slice(0, vistos).map(function (e) {
            var pie = [nombre(e.entrenador), e.num_jugadores ? e.num_jugadores + ' jug.' : '', e.dificultad ? 'Dif. ' + e.dificultad : ''].filter(Boolean).join(' · ');
            return '<button type="button" class="ejb-c" data-id="' + esc(e.id) + '">' + (e.imagen ? '<img loading="lazy" alt="" src="' + esc(e.imagen) + '">' : '<img alt="">') + '<span><b>' + esc(e.titulo) + '</b><small>' + esc(pie) + '</small><small>' + esc(e.tema) + '</small>' + (e._a ? '<i><em class="eja-tag" style="font-style:normal">▶ Animado</em></i>' : '') + '</span></button>';
        }).join('') || '<p>Ningún ejercicio cumple todos los filtros. Quita alguno.</p>';
        q('.ejb-mas').hidden = r.length <= vistos;
    }
    function ficha(id) {
        var e = todos.find(function (x) { return String(x.id) === String(id); }), f = q('.ejb-ficha'); if (!e) return;
        q('.ejb-lista').hidden = true; f.parentNode.hidden = false;
        f.innerHTML = '<h2>' + esc(e.titulo) + '</h2><div class="ejb-dos"><div>' + (e._a ? '<div class="eja" hidden></div>' : '') + (e.imagen ? '<img alt="" src="' + esc(e._a ? e.imagen : e.imagen.replace(/([?&]fit=)\d+%2C\d+/, '$1800%2C600')) + '">' : '') + '</div>'
            + '<div><div class="ejb-acc"><button type="button" class="ejb-b on ejb-anadir" disabled>Añadir a la sesión</button></div><dl class="ejb-dat">'
            + [['Entrenador', nombre(e.entrenador)], ['Equipo', nombre(e.equipo)], ['Tema', e.tema], ['Edad', FILTROS[3][2](e).join(', ')], ['Jugadores', e.num_jugadores], ['Porteros', e.num_porteros], ['Dificultad', e.dificultad]].filter(function (x) { return x[1]; }).map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + esc(x[1]) + '</dd>'; }).join('')
            + '</dl><div class="ejb-txt">Cargando la ficha...</div></div></div>';
        var anima = e._a ? A.poner(f.querySelector('.eja'), id).then(function (ok) { var i = f.querySelector('.ejb-dos>div>img'); if (ok && i) i.hidden = true; return ok; }) : Promise.resolve(false);
        var txt = f.querySelector('.ejb-txt'), acc = f.querySelector('.ejb-acc');
        fetch(API_BASE + '/ejercicio/' + encodeURIComponent(id)).then(function (r) { return r.json(); }).then(function (d) {
            if (!txt.isConnected) return;
            if (!d.success) throw new Error('no esta');
            var x = d.ejercicio, b = acc.querySelector('button');
            txt.innerHTML = (x.objetivo ? '<h3>Objetivo</h3>' + x.objetivo : '') + (x.organizacion ? '<h3>Organización y desarrollo</h3>' + x.organizacion : '');
            b.disabled = false;
            b.onclick = function () { if (typeof planBibSeccion !== 'undefined' && planBibSeccion && typeof planBibCerrar === 'function') planBibCerrar(); ejercicioSeleccionado = x; abrirModalSeccion(); avisar(); };
            anima.then(function (ok) {
                if (ok || !x.url || !acc.isConnected) return;
                var a = document.createElement('a'); a.className = 'ejb-b'; a.href = x.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Ver vídeo del ejercicio'; a.title = 'Necesitas haber entrado en la página principal con tu usuario'; acc.appendChild(a);
            });
        }).catch(function () { if (txt.isConnected) txt.textContent = 'No se ha podido cargar el texto de la ficha. Vuelve a intentarlo en unos segundos.'; });
        caja.scrollIntoView({ block: 'start' }); q('.ejb-volver').focus({ preventScroll: true });
    }
    // Al elegir el bloque en la ventana del HUB, se confirma que la tarea ha entrado en la sesion
    function avisar() {
        var cuenta = function () { return Object.keys(sesion).reduce(function (n, k) { return n + (Array.isArray(sesion[k]) ? sesion[k].length : 0); }, 0); }, antes = cuenta(), m = document.getElementById('modal-seccion');
        if (m) m.addEventListener('click', function mira(e) {
            if (!e.target.closest('button') && e.target !== m) return;
            m.removeEventListener('click', mira, true);
            setTimeout(function () { if (cuenta() > antes && typeof showToast === 'function') showToast('Añadido. Lo tienes en «Planificador > Crear Sesión».', 'success'); }, 50);
        }, true);
    }
    function volver() { q('.ejb-ficha').innerHTML = ''; q('.ejb-ficha').parentNode.hidden = true; q('.ejb-lista').hidden = false; if (foco) { var b = q('.ejb-c[data-id="' + foco + '"]'); if (b) { b.scrollIntoView({ block: 'center' }); b.focus({ preventScroll: true }); } } }
    function abrir() {
        if (todos.length) return;
        q('.ejb-n').textContent = 'Cargando la biblioteca...';
        cargar().then(function () { opciones(); lista(); }).catch(function () { q('.ejb-n').textContent = 'No se ha podido cargar la biblioteca. Recarga la página para volver a intentarlo.'; });
    }
    function montar() {
        var plan = document.querySelector('.main-tabs > .main-tab.planificador'), modPlan = document.getElementById('modulo-planificador');
        if (!plan || !modPlan || document.getElementById('planificador-biblioteca')) return;
        var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
        // El menu lateral y el del movil copian las pestanas de .main-tabs: con ponerla aqui sale en los dos
        var b = document.createElement('button'), mod = document.createElement('div'); b.type = 'button'; b.className = 'main-tab biblioteca'; b.textContent = 'Biblioteca'; b.setAttribute('onclick', "cambiarModulo('biblioteca', this)");
        plan.after(b); if (plan.dataset.cmLocked === '1' && typeof cmBloquear === 'function') cmBloquear(b);
        mod.id = 'modulo-biblioteca'; mod.className = 'vista-modulo'; modPlan.after(mod);
        caja = document.createElement('div'); caja.id = 'planificador-biblioteca'; caja.className = 'vista-contenido active';
        caja.innerHTML = '<div class="section-header"><h2>Biblioteca de ejercicios</h2></div><div class="ejb-lista"><div class="ejb-f"><input type="search" placeholder="Buscar por nombre, entrenador, equipo o tema" aria-label="Buscar ejercicio">'
            + FILTROS.map(function (f) { return '<select data-k="' + f[0] + '" aria-label="' + f[1] + '"><option value="">' + f[1] + '</option></select>'; }).join('')
            + '<label><input type="checkbox" class="ejb-solo">Solo animados</label><button type="button" class="ejb-b ejb-limpiar">Limpiar</button></div><p class="ejb-n" role="status"></p><div class="ejb-g"></div><button type="button" class="ejb-b ejb-mas" hidden>Ver más ejercicios</button></div>'
            + '<div hidden><button type="button" class="ejb-b ejb-volver">Volver a la biblioteca</button><div class="ejb-ficha"></div></div>';
        mod.appendChild(caja);
        var esp = null, cambia = function () { vistos = 24; lista(); };
        q('input[type=search]').addEventListener('input', function () { clearTimeout(esp); esp = setTimeout(cambia, 150); });
        q('.ejb-f').addEventListener('change', function (e) { if (e.target.type !== 'search') cambia(); });
        q('.ejb-limpiar').onclick = function () { q('input[type=search]').value = ''; q('.ejb-solo').checked = false; caja.querySelectorAll('select[data-k]').forEach(function (s) { s.value = ''; }); cambia(); };
        q('.ejb-mas').onclick = function () { vistos += 24; lista(); };
        q('.ejb-g').onclick = function (e) { var c = e.target.closest('.ejb-c'); if (c) { foco = c.dataset.id; ficha(foco); } };
        q('.ejb-volver').onclick = volver;
        registrarModulo('biblioteca', abrir);
    }
    A.lista_ok.then(function () { if (A.pruebas || A.seccion() === 'publicado') montar(); });
    window.ejBiblioteca = { ficha: ficha };
    console.log('[EjBiblioteca] ej-biblioteca.js v2 cargado');
})();
