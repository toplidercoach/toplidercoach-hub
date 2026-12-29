// ========== TUTORIALES.JS (v1) - Seccion "Tutoriales" del menu lateral ==========
// Los videos del canal de YouTube, por partes, para verlos sin salir del planificador.
// Para anadir uno: una linea mas en su grupo -> [codigo de YouTube, nombre corto, titulo, duracion, de que va].
// El video no se carga hasta que se pulsa, y se para al cambiar de seccion.
// Los vistos se recuerdan solo en este navegador.
(function () {
    'use strict';
    if (window.tlcTutoriales) return;
    var GRUPOS = [
        { nombre: 'Empieza aquí', color: '#f59e0b', v: [
            ['SQiXP1VyFzY', 'Primeros pasos', 'Primeros pasos: configura tu equipo en 6 pasos', '2:01', 'Tu primer día en el planificador: equipo, jugadores, primera sesión, PDF, partido y asistencia.'],
            ['GoJ6cIZCsZE', 'Mi club', 'Mi Club: tu plantilla, tus temporadas y tu equipación', '1:07', 'El escudo, las temporadas, la plantilla y la equipación con la que tus jugadores salen en la pizarra.']
        ] },
        { nombre: 'Planificador', color: '#22c55e', v: [
            ['zlaAWD_2AQQ', 'Crear una sesión', 'Cómo crear una sesión de entrenamiento en 5 pasos', '1:03', 'Los datos, las tareas, los tiempos, el orden y los equipos, y guardar.'],
            ['pqVylu7_xxg', 'Mis sesiones', 'Mis Sesiones: encuentra, imprime y comparte tus entrenamientos', '1:16', 'Todos tus entrenamientos en un solo sitio: los buscas por fecha, los cambias, los imprimes o los mandas por WhatsApp.'],
            ['wuxzHJHRNA0', 'Calendario', 'Calendario: toda tu temporada de un vistazo', '1:01', 'Entrenamientos, partidos y resultados en un mes, y la semana lista para mandar a tus jugadores.'],
            ['K22ngfQGJbY', 'Wellness y RPE', 'Wellness y RPE: que tus jugadores lo manden desde el móvil', '1:04', 'Mandas dos enlaces una vez y los datos llegan solos, antes y después de entrenar.'],
            ['tS1kmm9vA3c', 'Pasar lista', 'Cómo pasar lista en un momento', '1:00', 'Quién ha venido, los minutos reales y el motivo de cada ausencia.'],
            ['ooYLNopdudM', 'Control de cargas', 'Control de cargas: quién va pasado y quién va corto', '1:06', 'El semáforo de cada jugador, calculado solo a partir del esfuerzo y los minutos.'],
            ['dort2XFxQtY', 'Comparador', 'Comparador: ¿habéis corrido más o menos que la semana pasada?', '1:08', 'Una semana frente a otra, para ver si subes o bajas la carga.'],
            ['sSy-5VuSy5s', 'Periodización', 'Cómo periodizar la temporada en 7 pasos', '1:49', 'De la temporada completa a la semana, paso a paso.'],
            ['wkY3OY_yTA8', 'Modelo de juego', 'Tu modelo de juego, del papel al campo', '1:10', 'Tus principios ordenados por momentos del juego y unidos a tus ejercicios.']
        ] },
        { nombre: 'Pizarra', color: '#38bdf8', v: [
            ['dJn9FTHyv2s', 'Pizarra 1: los jugadores', 'Pizarra 1: coloca a tus jugadores', '1:09', 'Formación, tu plantilla, cómo se ven las fichas y el equipo rival.'],
            ['lJT0J3rY0FQ', 'Pizarra 2: el ejercicio', 'Pizarra 2: dibuja un ejercicio completo', '1:05', 'Un ejercicio dibujado de principio a fin, con los metros cuadrados por jugador.'],
            ['3Agr0lwYbik', 'Pizarra 3: animación y vídeo', 'Pizarra 3: anima la jugada y sácala en vídeo', '1:01', 'Un fotograma por cada momento de la jugada, y el vídeo listo para la charla, WhatsApp o redes.'],
            ['jb_57SQ1xeI', 'Pizarra 4: la ficha', 'Pizarra 4: la ficha del ejercicio', '1:10', 'Convierte el dibujo en un ejercicio con su ficha, listo para guardar, buscar e imprimir.'],
            ['Qi1EmTXUMC4', 'Pizarra 5: Banco y Comunidad', 'Pizarra 5: tu banco de ejercicios y la Comunidad', '1:07', 'Dónde viven tus ejercicios, cómo encontrarlos y cómo compartirlos con otros entrenadores.'],
            ['6Pd_-zi0E1s', 'Pizarra 6: proyectos', 'Pizarra 6: proyectos, charla y montaje de campo', '1:13', 'Varias pizarras encadenadas, la charla a pantalla completa y el montaje de campo de la sesión.'],
            ['ZZyABGPCjfE', 'Pizarra de vestuario', 'Pizarra de vestuario: explica tu charla con el dedo', '1:08', 'La pizarra blanca de siempre: fichas que mueves con el dedo, rotuladores y la jugada que se mueve sola.']
        ] },
        { nombre: 'Gestión de Competición', color: '#f87171', v: [
            ['-EJm-jJuPGo', 'Partidos', 'Partidos: de la convocatoria al resultado', '1:12', 'Crear el partido, convocar, alinear y apuntar el resultado.'],
            ['QvrVWNDZ05A', 'Rivales', 'Rivales: guarda la plantilla de cada equipo', '0:56', 'La plantilla de cada rival, creada una vez y lista para importar en tu plan de partido.'],
            ['q5UPuBJFMAk', 'Análisis de Rivales', 'Análisis de rivales: el dossier de cada equipo', '1:08', 'Scouting, alineación, partidos observados, fases del juego y balón parado, en un PDF.'],
            ['0_n3n7Z_MhU', 'Plan de Partido 1', 'Plan de partido 1: conoce al rival', '1:09', 'Cómo estudiar al rival: scouting, alineación prevista, jugadores y fases del juego.'],
            ['crtN_olc-xg', 'Plan de Partido 2', 'Plan de partido 2: tu plan frente al rival', '1:02', 'Tu sistema, tu ataque y tu defensa, cara a cara con lo que hace el rival.'],
            ['QtBMVfY-Q_0', 'Plan de Partido 3', 'Plan de partido 3: el balón parado', '1:08', 'Tus jugadas de estrategia: papeles, marcas, resumen por jugador y PDF.'],
            ['UBWwhaA1aPs', 'Plan de Partido 4', 'Plan de partido 4: la semana, la charla y el dossier', '1:07', 'La semana del partido, la charla a pantalla completa y el dossier en PDF.'],
            ['av9ewD5Qniw', 'Estadísticas', 'Estadísticas: cómo va tu equipo y cada jugador', '1:06', 'Minutos, goles, tarjetas y resultados, del equipo y de cada jugador.'],
            ['FE-jXWcZkQA', 'Análisis postpartido', 'Análisis postpartido: lo que viste, por escrito', '0:55', 'Sistemas, cambios, puntos fuertes y lo que hay que mejorar, guardado con cada partido.']
        ] },
        { nombre: 'GPS y preparación física', color: '#a78bfa', v: [
            ['Qa29kPxhPkA', 'GPS 1: importar una sesión', 'GPS 1: importa una sesión', '1:18', 'Subes el archivo de tu dispositivo y tienes los datos de todos tus jugadores en un momento.'],
            ['2COqaMzRs4A', 'GPS 2: leer la sesión', 'GPS 2: aprende a leer la sesión', '1:14', 'Qué te dicen la tabla, los avisos, las gráficas y los informes de cada entrenamiento.'],
            ['lCpkgB5v7bQ', 'GPS 3: las tareas', 'GPS 3: cuánta carga da cada tarea', '1:19', 'Cada ejercicio medido por separado, para saber qué carga da cada tarea y no solo la sesión entera.'],
            ['XhfM3K5nGxY', 'GPS 4: planificar con datos', 'GPS 4: planifica tu sesión con datos', '1:21', 'Montas la sesión sabiendo qué carga va a dar antes de pisar el campo.'],
            ['3ZsXWIoQEKY', 'GPS 5: pendientes y perfil', 'GPS 5: pendientes y perfil de partido', '1:25', 'Qué datos te faltan por subir y qué le exige la competición a cada jugador.'],
            ['_ksYPoXDxUc', 'GPS 6: la ficha del jugador', 'GPS 6: la ficha física del jugador', '1:15', 'Las pruebas físicas, el GPS y el informe individual de cada jugador, juntos en su ficha.'],
            ['49aLuTWDjRE', 'GPS 7: la antropometría', 'GPS 7: la antropometría de tu equipo', '1:10', 'Las medidas de todo el equipo, su evolución durante la temporada y los informes en PDF.'],
            ['OkDcYezbolU', 'Informes GPS 1: el diario', 'Informes GPS 1: el informe diario', '1:29', 'Si hoy se ha hecho lo que tocaba: el equipo y cada jugador, tarea a tarea.'],
            ['gkbKAfQNd9E', 'Informes GPS 2: el microciclo', 'Informes GPS 2: el informe de microciclo', '1:28', 'Cuánto habéis cargado esta semana, y a quién, desde un partido hasta la víspera del siguiente.'],
            ['jlT7Ae28rLo', 'Informes GPS 3: los objetivos', 'Informes GPS 3: los objetivos de la semana', '1:30', 'La carga de cada día, fijada como un porcentaje de vuestro partido.'],
            ['6mpCzTyyXwA', 'Informes GPS 4: el balance', 'Informes GPS 4: el balance por jugador', '1:21', 'Quién ha hecho lo que tocaba, quién se queda corto y quién se pasa.']
        ] },
        { nombre: 'Cuerpo técnico y documentos', color: '#2dd4bf', v: [
            ['RrDfZGBBwsM', 'Johan, Valeri y Arrigo', 'Tu Cuerpo Técnico: tres ayudantes con IA para entrenadores', '1:08', 'Qué puedes preguntar a cada uno: Johan prepara sesiones, Valeri analiza los números y Arrigo habla de táctica.'],
            ['6xnmfA5z6uo', 'Documentos', 'Documentos: la carpeta de tu club, ordenada y con permisos', '1:08', 'Subir documentos, decidir quién los ve y mantener la carpeta del club en orden.']
        ] },
        { nombre: 'Asistente IA', color: '#e879f9', v: [
            ['jYl18c7ZuAI', 'Créditos', 'Los créditos, explicados en un minuto', '1:07', 'Dónde ver tu saldo, cuánto cuesta cada cosa y cómo revisar en qué los has usado.'],
            ['g4MdT_toBx4', 'Diseñar tarea', 'Diseñar tarea: crea tus ejercicios de fútbol con IA', '1:16', 'Escribes qué quieres entrenar, eliges una de tres propuestas dibujadas y la llevas a tu sesión.'],
            ['AVI741SI4rc', 'Preparar sesión completa', 'Prepara una sesión de fútbol completa con IA y revísala tú', '1:17', 'Dices qué quieres trabajar y quién entrena, y tienes la sesión entera para revisarla y cambiarla.'],
            ['6hGMeuA-yic', 'Informe del rival', 'Informe del rival a partir de sus actas, con IA', '1:18', 'Metes sus actas y ves en qué minutos marca y encaja, los cambios que repite y las claves para prepararlo.'],
            ['SQMEl4Ztlg0', 'Informe de tu partido', 'El informe de tu partido con GPS, acta y estadísticas', '1:20', 'Resumen, once y cambios, datos de cada jugador, fases del partido y propuesta para la semana.'],
            ['SuJRjCVuI8c', 'Informe de tu jugador', 'El informe GPS de tu jugador, en cinco pasos', '1:16', 'Sus datos, su puesto en el equipo, cómo fue su partido y qué trabajar esta semana.']
        ] }
    ];
    var CANAL = 'https://www.youtube.com/channel/UCT5i14IWCM4uOmpNnvGYdkw?sub_confirmation=1', CLAVE = 'tlc_tutoriales_vistos';
    var T = [], sel = 0, caja, vistos = {};
    GRUPOS.forEach(function (g, i) { g.v.forEach(function (v) { T.push({ id: v[0], corto: v[1], titulo: v[2], dur: v[3], frase: v[4], g: i }); }); });
    try { JSON.parse(localStorage.getItem(CLAVE) || '[]').forEach(function (id) { vistos[id] = 1; }); } catch (e) { /* sin almacenamiento */ }

    var CSS = '#tutoriales-ver{color:#e2e8f0}.tut-sala{background:linear-gradient(160deg,#16213c 0,#0f172a 55%,#0b1120 100%);border-radius:18px;padding:clamp(14px,2.2vw,30px);--c:#f59e0b}'
        + '.tut-cab{display:flex;flex-wrap:wrap;align-items:end;justify-content:space-between;gap:12px 28px;margin-bottom:20px}.tut-cab h2{margin:0;color:#fff;font-size:clamp(24px,2.6vw,34px);line-height:1.15;letter-spacing:-.01em}.tut-cab p{margin:6px 0 0;font-size:15px;color:#cbd5e1}'
        + '.tut-cu{min-width:190px;font-size:14px;color:#cbd5e1}.tut-cu b{color:#fff}.tut-cu i{display:block;height:6px;margin-top:7px;border-radius:3px;background:#334155;overflow:hidden}.tut-cu i::before{content:"";display:block;height:100%;width:var(--p,0%);background:#22c55e;transition:width .3s}'
        + '.tut-gr{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:20px}.tut-gr button{display:flex;align-items:center;gap:9px;min-height:44px;padding:8px 15px;border:1px solid #334155;border-radius:10px;background:transparent;color:#e2e8f0;font-family:inherit;font-weight:600;font-size:14px;line-height:1.2;cursor:pointer}'
        + '.tut-gr button::before{content:"";width:10px;height:10px;border-radius:50%;background:var(--c)}.tut-gr button:hover{background:#1e293b}.tut-gr button[aria-pressed=true]{background:#1e293b;border-color:var(--c);color:#fff;box-shadow:inset 0 -3px 0 var(--c)}.tut-gr small{font-size:13px;font-weight:500;color:#cbd5e1}'
        + '.tut-dos{display:grid;grid-template-columns:minmax(0,1.75fr) minmax(290px,1fr);gap:clamp(18px,2.2vw,32px);align-items:start}'
        + '.tut-pan{position:relative;display:block;width:100%;aspect-ratio:16/9;padding:0;border:0;border-radius:14px;overflow:hidden;background:#020617;box-shadow:0 0 0 1px #334155,0 24px 50px rgba(0,0,0,.45);cursor:pointer}.tut-pan img,.tut-pan iframe{position:absolute;inset:0;width:100%;height:100%;border:0;object-fit:cover}.tut-pan img{transition:transform .35s ease-out}.tut-pan:hover img{transform:scale(1.025)}'
        + '.tut-pan .pl{position:absolute;left:50%;top:50%;width:84px;height:84px;margin:-42px 0 0 -42px;border-radius:50%;background:#fff;display:grid;place-items:center;box-shadow:0 10px 34px rgba(0,0,0,.5);transition:transform .15s ease-out}.tut-pan:hover .pl{transform:scale(1.07)}.tut-pan .pl svg{width:34px;height:34px;margin-left:5px;fill:#0f172a}'
        + '.tut-inf{margin-top:18px;padding-left:16px;border-left:4px solid var(--c)}.tut-inf h3{margin:0;color:#fff;font-size:clamp(19px,1.8vw,25px);line-height:1.25}.tut-inf p{margin:7px 0 0;font-size:15px;line-height:1.5;color:#cbd5e1;max-width:70ch}.tut-ac{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}'
        + '.tut-ac button,.tut-ac a{display:inline-flex;align-items:center;min-height:44px;padding:9px 18px;border-radius:10px;border:1px solid #475569;background:transparent;color:#fff;font-family:inherit;font-weight:600;font-size:14px;line-height:1.25;text-decoration:none;cursor:pointer}.tut-ac button{background:#6d28d9;border-color:#6d28d9;text-align:left}.tut-ac button:hover{background:#7c3aed}.tut-ac a:hover{background:#1e293b}'
        + '.tut-li{list-style:none;margin:0;padding:0;display:grid;gap:4px}.tut-li button{position:relative;display:grid;grid-template-columns:112px minmax(0,1fr);gap:14px;align-items:center;width:100%;padding:8px;border:0;border-radius:12px;background:transparent;color:#e2e8f0;font:inherit;text-align:left;cursor:pointer}.tut-li button:hover{background:#1e293b}.tut-li [aria-current=true]{background:#1e293b;box-shadow:inset 4px 0 0 var(--c)}'
        + '.tut-li .im{position:relative;display:block;aspect-ratio:16/9;border-radius:7px;overflow:hidden;background:#1e293b}.tut-li img{width:100%;height:100%;object-fit:cover;display:block}.tut-li .im b{position:absolute;right:4px;bottom:4px;padding:1px 5px;border-radius:4px;background:rgba(2,6,23,.88);color:#fff;font-size:12px;font-weight:600;font-variant-numeric:tabular-nums}'
        + '.tut-ro{display:flex;align-items:center;gap:9px;padding:14px 8px 6px;font-size:14px;font-weight:600;color:#cbd5e1}.tut-ro:first-child{padding-top:2px}.tut-ro::before{content:"";width:10px;height:10px;border-radius:50%;background:var(--c)}.tut-li strong{display:block;font-size:15px;line-height:1.3;color:#fff;font-weight:600}.tut-li em{display:block;margin-top:3px;font-style:normal;font-size:13px;color:#86efac}'
        + '#tutoriales-ver :focus-visible{outline:3px solid #fbbf24;outline-offset:3px}'
        + '@media(min-width:1001px){.tut-li{max-height:min(74vh,720px);overflow-y:auto;overscroll-behavior:contain;padding:4px;scrollbar-width:thin;scrollbar-color:#475569 transparent}}@media(max-width:1000px){.tut-dos{grid-template-columns:minmax(0,1fr)}}@media(max-width:520px){.tut-sala{border-radius:12px}.tut-gr{flex-wrap:nowrap;overflow-x:auto;padding-bottom:6px}.tut-gr button{flex:none}.tut-li button{grid-template-columns:96px minmax(0,1fr)}.tut-pan .pl{width:64px;height:64px;margin:-32px 0 0 -32px}}'
        + '@media(prefers-reduced-motion:reduce){.tut-pan img,.tut-pan .pl,.tut-cu i::before{transition:none}}';

    var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var q = function (s) { return caja.querySelector(s); };
    var foto = function (id, g) { return 'https://i.ytimg.com/vi/' + id + (g ? '/hqdefault.jpg' : '/mqdefault.jpg'); };
    var minutos = function () { var s = 0; T.forEach(function (t) { var p = t.dur.split(':'); s += p[0] * 60 + +p[1]; }); return Math.round(s / 60); };

    function cuenta() {
        var n = T.filter(function (t) { return vistos[t.id]; }).length;
        q('.tut-cu').innerHTML = '<span>Has visto <b>' + n + ' de ' + T.length + '</b></span><i></i>';
        q('.tut-cu').style.setProperty('--p', n * 100 / T.length + '%');
    }
    function lista() {
        var g = T[sel].g;
        q('.tut-sala').style.setProperty('--c', GRUPOS[g].color);
        caja.querySelectorAll('.tut-gr button').forEach(function (b, i) {
            b.setAttribute('aria-pressed', i === g);
            var de = GRUPOS[i].v; b.querySelector('small').textContent = de.filter(function (v) { return vistos[v[0]]; }).length + '/' + de.length;
        });
        q('.tut-li').innerHTML = T.map(function (t, i) { // todas las partes seguidas, cada una con su rotulo
            return (i && T[i - 1].g === t.g ? '' : '<li class="tut-ro" data-g="' + t.g + '" style="--c:' + GRUPOS[t.g].color + '">' + esc(GRUPOS[t.g].nombre) + '</li>') + '<li style="--c:' + GRUPOS[t.g].color + '"><button type="button" data-i="' + i + '"' + (i === sel ? ' aria-current="true"' : '') + '><span class="im"><img loading="lazy" alt="" src="' + foto(t.id) + '"><b>' + t.dur + '</b></span><span><strong>' + esc(t.corto) + '</strong>' + (vistos[t.id] ? '<em>Visto</em>' : '') + '</span></button></li>';
        }).join('');
    }
    function pantalla() { // la portada; el video de YouTube solo entra al pulsar
        var t = T[sel], sig = T[(sel + 1) % T.length];
        q('.tut-ver').innerHTML = '<button type="button" class="tut-pan" aria-label="Ver el vídeo: ' + esc(t.titulo) + '"><img alt="" src="https://i.ytimg.com/vi/' + t.id + '/maxresdefault.jpg"><span class="pl"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5v17L20.5 12z"/></svg></span></button>'
            + '<div class="tut-inf"><h3>' + esc(t.titulo) + '</h3><p>' + esc(t.frase) + '</p></div><div class="tut-ac"><button type="button" class="tut-sig">Siguiente: ' + esc(sig.corto) + '</button><a href="https://youtu.be/' + t.id + '" target="_blank" rel="noopener">Ver en YouTube</a></div>';
        var im = q('.tut-pan img'), otra = function () { im.onload = im.onerror = null; im.src = foto(t.id, true); };
        im.onerror = otra; im.onload = function () { if (im.naturalWidth < 200) otra(); }; // hay videos sin la portada grande
        q('.tut-pan').onclick = ver; q('.tut-sig').onclick = function () { elegir((sel + 1) % T.length, true); };
    }
    function ver() {
        var t = T[sel], p = document.createElement('div'), f = document.createElement('iframe'); p.className = 'tut-pan';
        f.title = t.titulo; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin';
        f.src = 'https://www.youtube-nocookie.com/embed/' + t.id + '?autoplay=1&rel=0&hl=es'; p.appendChild(f); q('.tut-pan').replaceWith(p); f.focus();
        if (!vistos[t.id]) { vistos[t.id] = 1; try { localStorage.setItem(CLAVE, JSON.stringify(Object.keys(vistos))); } catch (e) { /* sin almacenamiento */ } }
        cuenta(); lista();
    }
    function elegir(i, ya) {
        var l = q('.tut-li'), y = l.scrollTop, g = T[sel].g; sel = i; pantalla(); lista(); if (ya) ver();
        // la lista se queda donde estaba; al cambiar de parte, va a su rotulo
        var b = l.querySelector('[aria-current]'), alto = l.clientHeight, pos = b.getBoundingClientRect().top - l.getBoundingClientRect().top + l.scrollTop;
        l.scrollTop = y; if (g !== T[i].g) l.scrollTop = l.querySelector('.tut-ro[data-g="' + T[i].g + '"]').getBoundingClientRect().top - l.getBoundingClientRect().top + l.scrollTop; else if (pos < y || pos + 80 > y + alto) l.scrollTop = pos - 50;
        if (q('.tut-ver').getBoundingClientRect().top < 0) q('.tut-ver').scrollIntoView({ block: 'start' });
    }
    function montar() {
        var tabs = document.querySelectorAll('.main-tabs > .main-tab:not(.cmmenu-btn)'), ultima = document.querySelector('.main-tabs > .main-tab.config') || tabs[tabs.length - 1], dentro = document.getElementById('modulo-config') || document.getElementById('modulo-dashboard'); // dentro del marco de la aplicacion
        if (!ultima || !dentro || document.getElementById('modulo-tutoriales')) return;
        var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
        // El menu lateral y el del movil copian las pestanas de .main-tabs: con ponerla aqui sale en los dos
        var b = document.createElement('button'), mod = document.createElement('div'); b.type = 'button'; b.className = 'main-tab tutoriales'; b.textContent = 'Tutoriales'; b.setAttribute('onclick', "cambiarModulo('tutoriales', this)"); ultima.after(b);
        mod.id = 'modulo-tutoriales'; mod.className = 'vista-modulo'; dentro.after(mod);
        caja = document.createElement('div'); caja.id = 'tutoriales-ver'; caja.className = 'vista-contenido active'; mod.appendChild(caja);
        registrarModulo('tutoriales', abrir);
        // Al salir de la seccion el video se para
        new MutationObserver(function () { if (!mod.classList.contains('active') && caja.querySelector('iframe')) pantalla(); }).observe(mod, { attributes: true, attributeFilter: ['class'] });
    }
    function abrir() {
        if (q('.tut-sala')) return;
        caja.innerHTML = '<div class="tut-sala"><div class="tut-cab"><div><h2>Aprende el planificador en vídeos de un minuto</h2><p>' + T.length + ' vídeos cortos, uno por pantalla. Todos juntos son ' + minutos() + ' minutos.</p></div><div class="tut-cu" role="status"></div></div>'
            + '<div class="tut-gr" role="group" aria-label="Partes del planificador">' + GRUPOS.map(function (g, i) { return '<button type="button" data-g="' + i + '" style="--c:' + g.color + '">' + esc(g.nombre) + ' <small></small></button>'; }).join('') + '</div>'
            + '<div class="tut-dos"><div class="tut-ver"></div><ul class="tut-li"></ul></div><div class="tut-ac"><a href="' + CANAL + '" target="_blank" rel="noopener">Suscribirme al canal de YouTube</a></div></div>';
        q('.tut-gr').onclick = function (e) { var b = e.target.closest('button'); if (b) elegir(T.findIndex(function (t) { return t.g === +b.dataset.g; })); };
        q('.tut-li').onclick = function (e) { var b = e.target.closest('button'); if (b) elegir(+b.dataset.i, true); };
        var falta = T.findIndex(function (t) { return !vistos[t.id]; }); // se abre por el primero sin ver
        sel = falta < 0 ? 0 : falta; cuenta(); elegir(sel);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar); else montar();
    window.tlcTutoriales = { videos: T };
})();
