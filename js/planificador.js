// ========== PLANIFICADOR.JS - TopLiderCoach HUB ==========
// Ejercicios, sesiones, PDF sesión, calendario unificado
let sesionEditandoId = null;

// Registro en el sistema de navegación
registrarInit(function() {
    cargarFiltrosOpciones();
    cargarEjercicios();
    cargarJugadoresSesion();
    renderizarSesion();
});

registrarModulo('planificador', function() {
    cargarJugadoresSesion();
});

registrarSubTab('planificador', 'mis-sesiones', cargarMisSesiones);
registrarSubTab('planificador', 'calendario', cargarCalendarioUnificado);

        var cargarEjerciciosTurno = 0;
        // WordPress no filtra por dificultad (devuelve siempre 0 ejercicios). Se pide la biblioteca con los demas filtros,
        // de 50 en 50, y se eligen aqui. Solo se pide lo necesario para la pagina, y lo ya pedido se guarda.
        var planBibDif = {};
        async function planBibPorDificultad(url, dificultad, pagina, avisar) {
            const base = url.replace(/([?&])page=\d+&per_page=\d+/, '$1per_page=50');
            const c = planBibDif[base] || (planBibDif[base] = { lista: [], leidas: 0, total: 1 });
            const elegir = function () {
                return c.lista.filter(function (e) { return String(e.dificultad || '').split(',').some(function (x) { return x.trim() === String(dificultad); }); });
            };
            let ok = elegir();
            while (ok.length <= pagina * 10 && c.leidas < c.total) {
                if (!avisar(ok.length)) return { ejercicios: [] };
                const desde = c.leidas, cuantas = desde === 0 ? 1 : Math.min(4, c.total - desde), pedidas = [];
                for (let i = 1; i <= cuantas; i++) pedidas.push(fetch(base + '&page=' + (desde + i)).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }));
                const res = await Promise.all(pedidas);
                if (c.leidas === desde) {      // otra busqueda igual puede haberlas guardado ya
                    res.forEach(function (d) { c.lista = c.lista.concat(d.ejercicios || []); if (d.pagination) c.total = d.pagination.total_pages; });
                    c.leidas += cuantas;
                }
                ok = elegir();
            }
            return { ejercicios: ok.slice((pagina - 1) * 10, pagina * 10), ultima: ok.length <= pagina * 10 };
        }
        async function cargarEjercicios(pagina = 1) {
            const turno = ++cargarEjerciciosTurno;   // si se busca otra cosa antes de que llegue la respuesta, manda la ultima
            paginaEjercicios = pagina;
            const lista = document.getElementById('lista-ejercicios');
            lista.innerHTML = '<div class="loading">Cargando...</div>';
            
            try {
                // Construir URL con filtros
                let url = `${API_BASE}/ejercicios?page=${pagina}&per_page=10`;
                
                const buscar = document.getElementById('filtro-buscar')?.value;
                const entrenador = document.getElementById('filtro-entrenador')?.value;
                const equipo = document.getElementById('filtro-equipo')?.value;
                const tema = document.getElementById('filtro-tema')?.value;
                const dificultad = document.getElementById('filtro-dificultad')?.value;
                const numJugadores = document.getElementById('filtro-jugadores')?.value;
                
                if (buscar && buscar.trim()) url += `&buscar=${encodeURIComponent(buscar.trim())}`;
                if (numJugadores) url += `&num_jugadores=${encodeURIComponent(numJugadores)}`;
                if (entrenador) url += `&entrenador=${encodeURIComponent(entrenador)}`;
                if (equipo) url += `&equipo=${encodeURIComponent(equipo)}`;
                if (tema) url += `&tema=${encodeURIComponent(tema)}`;
                
                const data = dificultad
                    ? await planBibPorDificultad(url, dificultad, pagina, function (n) {
                        if (turno !== cargarEjerciciosTurno) return false;
                        lista.innerHTML = '<div class="loading">Buscando en toda la biblioteca... ' + (n ? n + ' encontrados' : '') + '</div>';
                        return true;
                    })
                    : await (await fetch(url)).json();
                if (turno !== cargarEjerciciosTurno) return;
                
                if (!data.ejercicios || data.ejercicios.length === 0) {
                    lista.innerHTML = '<p style="text-align:center;color:#9ca3af;">No hay ejercicios</p>';
                    return;
                }
                
                lista.innerHTML = data.ejercicios.map(ej => {
                    const ejercicioData = {
                        id: ej.id,
                        titulo: ej.titulo,
                        imagen: ej.imagen,
                        duracion: ej.duracion || 10
                    };
                    
                    return `
                    <div class="ejercicio-card" onclick="seleccionarEjercicio('${ej.id}')">
                        <img src="${ej.imagen || 'https://via.placeholder.com/80x60?text=Sin+img'}" alt="">
                        <div class="info">
                            <div class="titulo">${ej.titulo}</div>
                            <div class="tags">
                                ${ej.tema ? `<span class="tag">${ej.tema}</span>` : ''}
                                ${ej.dificultad ? `<span class="tag dificultad">Dif: ${ej.dificultad}</span>` : ''}
                                ${ej.num_jugadores ? `<span class="tag" title="Número de jugadores">👥 ${ej.num_jugadores}</span>` : ''}
                            </div>
                        </div>
                        <button class="btn-agregar" 
                                data-ejercicio='${JSON.stringify(ejercicioData).replace(/'/g, "&#39;")}'
                                onclick="event.stopPropagation(); agregarEjercicioDesdeBoton(this)">
                            + Añadir
                        </button>
                    </div>
                `}).join('');
                
                // Paginación
                const pag = document.getElementById('paginacion-ejercicios');
                pag.innerHTML = `
                    <button class="btn-secondary" onclick="cargarEjercicios(${pagina - 1})" ${pagina <= 1 ? 'disabled' : ''}>Anterior</button>
                    <span style="margin: 0 15px;">Página ${pagina}</span>
                    <button class="btn-secondary" onclick="cargarEjercicios(${pagina + 1})" ${data.ultima || data.ejercicios.length < 10 ? 'disabled' : ''}>Siguiente</button>
                `;
                
            } catch (error) {
                lista.innerHTML = '<p style="color:red;">Error al cargar</p>';
            }
        }
        var jugadoresPlantilla = [];
        var jugadoresSeleccionados = [];
        document.addEventListener('change', function(e) {
            if (e.target && e.target.id === 'sesion-fecha' && jugadoresPlantilla.length) { try { renderizarJugadoresSesion(); } catch (er) { console.error(er); } }
        });
        var gpsAsignaciones = {};
        var gpsColapsado = false;

        // Modo Club: recargar jugadores al cambiar el equipo del selector
        document.addEventListener('cmTeamChanged', function() {
            try { cargarJugadoresSesion(); } catch (e) { console.error(e); }
        });
        
        async function cargarJugadoresSesion() {
            const grid = document.getElementById('jugadores-sesion-grid');
            
            if (!seasonId) {
                grid.innerHTML = '<p style="color:#9ca3af;font-size:12px;grid-column:1/-1;text-align:center;">No hay temporada activa</p>';
                return;
            }
            
            try {
               let qJug = supabaseClient
                    .from('season_players')
                    .select('id, player_id, shirt_number, players(id, name, photo_url, position, status, fecha_baja)')
                    .eq('season_id', seasonId);
                // Modo Club: filtrar por el equipo seleccionado en el header
                if (typeof cmAplicarFiltroEquipo === 'function') {
                    qJug = cmAplicarFiltroEquipo(qJug); // mi equipo + cedidos (cm-cesiones.js)
                } else if (typeof cmState !== 'undefined' && cmState.activo && cmState.equipoSeleccionado) {
                    // Del equipo seleccionado O sin equipo asignado (datos historicos de clubes de un solo equipo)
                    qJug = qJug.or('team_id.eq.' + cmState.equipoSeleccionado.id + ',team_id.is.null');
                }
                const { data: jugadores, error } = await qJug.order('shirt_number');
                
                if (error) throw error;
                
                jugadoresPlantilla = jugadores || [];
                jugadoresSeleccionados = [];
                gpsAsignaciones = {};
                
                if (jugadoresPlantilla.length === 0) {
                    grid.innerHTML = '<p style="color:#9ca3af;font-size:12px;grid-column:1/-1;text-align:center;">No hay jugadores en la plantilla</p>';
                    return;
                }
                
                renderizarJugadoresSesion();
                
            } catch (error) {
                console.error('Error cargando jugadores:', error);
                grid.innerHTML = '<p style="color:red;font-size:12px;grid-column:1/-1;text-align:center;">Error al cargar</p>';
            }
        }
        
      var PLAN_GRUPOS_POS = [
            { nombre: 'PORTERIA', codigos: ['POR'] },
            { nombre: 'DEFENSA', codigos: ['LD','LI','CAD','CAI','DCD','DCC','DCI'] },
            { nombre: 'CENTRO DEL CAMPO', codigos: ['PIV','MCD','MC','MCI','MD','MI','ID','II','MP'] },
            { nombre: 'ATAQUE', codigos: ['ED','EI','DC'] }
        ];

        // Traduce cualquier formato de posicion (codigo o texto completo) al codigo canonico
        function planPosCodigo(pos) {
            if (!pos) return null;
            var up = String(pos).trim().toUpperCase();
            var codigos = ['POR','LD','LI','CAD','CAI','DCD','DCC','DCI','PIV','MCD','MC','MCI','MD','MI','ID','II','MP','ED','EI','DC'];
            if (codigos.indexOf(up) > -1) return up;
            var t = String(pos).toLowerCase();
            if (t.indexOf('portero') > -1) return 'POR';
            if (t.indexOf('lateral derecho') > -1) return 'LD';
            if (t.indexOf('lateral izquierdo') > -1) return 'LI';
            if (t.indexOf('carrilero derecho') > -1) return 'CAD';
            if (t.indexOf('carrilero izquierdo') > -1) return 'CAI';
            if (t.indexOf('central derecho') > -1) return 'DCD';
            if (t.indexOf('central izquierdo') > -1) return 'DCI';
            if (t.indexOf('central') > -1 || t.indexOf('defens') > -1) return 'DCC';
            if (t.indexOf('pivote') > -1 || t.indexOf('mediocentro defensivo') > -1) return 'PIV';
            if (t.indexOf('mediocentro derecho') > -1) return 'MCD';
            if (t.indexOf('mediocentro izquierdo') > -1) return 'MCI';
            if (t.indexOf('medio derecho') > -1) return 'MD';
            if (t.indexOf('medio izquierdo') > -1) return 'MI';
            if (t.indexOf('interior derecho') > -1) return 'ID';
            if (t.indexOf('interior izquierdo') > -1) return 'II';
            if (t.indexOf('mediapunta') > -1 || t.indexOf('media punta') > -1) return 'MP';
            if (t.indexOf('mediocentro') > -1 || t.indexOf('medio centro') > -1) return 'MC';
            if (t.indexOf('extremo derecho') > -1) return 'ED';
            if (t.indexOf('extremo izquierdo') > -1) return 'EI';
            if (t.indexOf('delantero') > -1 || t.indexOf('punta') > -1 || t.indexOf('ariete') > -1) return 'DC';
            return null;
        }

        function planAgruparPorPosicion(lista) {
            var grupos = [];
            var usados = {};
            lista.forEach(function(sp) {
                sp._posCode = planPosCodigo(sp.players ? sp.players.position : null);
            });
            PLAN_GRUPOS_POS.forEach(function(g) {
                var jugs = lista.filter(function(sp) {
                    return sp._posCode && g.codigos.indexOf(sp._posCode) > -1;
                });
                jugs.sort(function(a, b) {
                    var pa = g.codigos.indexOf(a._posCode);
                    var pb = g.codigos.indexOf(b._posCode);
                    if (pa !== pb) return pa - pb;
                    return (parseInt(a.shirt_number) || 999) - (parseInt(b.shirt_number) || 999);
                });
                jugs.forEach(function(sp) { usados[sp.id] = true; });
                if (jugs.length > 0) grupos.push({ nombre: g.nombre, jugadores: jugs });
            });
            var sinPos = lista.filter(function(sp) { return !usados[sp.id]; });
            if (sinPos.length > 0) grupos.push({ nombre: 'SIN POSICION', jugadores: sinPos });
            return grupos;
        }

        // Plantilla sin los jugadores en baja cuya fecha de baja sea igual o anterior a la fecha de la sesion
        function planPlantillaActiva() {
            var f = (document.getElementById('sesion-fecha') || {}).value || new Date().toISOString().slice(0, 10);
            return jugadoresPlantilla.filter(function(sp) {
                var p = sp.players || {};
                if (p.status !== 'baja') return true;
                return !(p.fecha_baja && f >= p.fecha_baja);
            });
        }

      function renderizarJugadoresSesion() {
            const grid = document.getElementById('jugadores-sesion-grid');
            grid.style.maxHeight = 'none';
            grid.style.overflowY = 'visible';
            grid.style.display = 'grid';
            grid.style.gridTemplateColumns = 'repeat(auto-fill, minmax(175px, 1fr))';
            grid.style.gap = '6px';
            grid.style.alignItems = 'stretch';
            
            const activos = planPlantillaActiva();
            jugadoresSeleccionados = jugadoresSeleccionados.filter(id => activos.some(sp => String(sp.id) === String(id)));
            const grupos = planAgruparPorPosicion(activos);
            
            grid.innerHTML = grupos.map(grupo => {
                const cabecera = `<div style="grid-column:1/-1;font-size:11px;font-weight:800;color:#7c3aed;letter-spacing:0.06em;border-bottom:2px solid #e9d5ff;padding:8px 2px 3px;">${grupo.nombre} <span style="font-weight:600;color:#6b7280">${grupo.jugadores.filter(sp => jugadoresSeleccionados.some(id => String(id) === String(sp.id))).length} de ${grupo.jugadores.length}</span></div>`;
                const fichas = grupo.jugadores.map(sp => {
                const jugador = sp.players;
                const seleccionado = jugadoresSeleccionados.some(id => String(id) === String(sp.id));
                const foto = jugador?.photo_url;
                const inicial = jugador?.name ? jugador.name.charAt(0).toUpperCase() : '?';
                const posBadge = sp._posCode ? `<span style="font-size:9px;font-weight:700;color:#7c3aed;margin-left:auto;flex-shrink:0;">${sp._posCode}</span>` : '';
                return `
                    <div class="jugador-check ${seleccionado ? 'selected' : ''}" data-id="${sp.id}" style="display:flex;align-items:center;gap:7px;padding:6px 9px;border:1.5px solid ${seleccionado ? '#7c3aed' : '#e5e7eb'};background:${seleccionado ? '#f5f3ff' : '#fff'};border-radius:10px;cursor:pointer;min-width:0;">
                        <div class="jugador-foto-mini" style="flex-shrink:0;">
                            ${foto ? `<img src="${foto}" alt="" style="width:32px;height:32px;border-radius:50%;object-fit:cover;display:block;">` 
                                   : `<span class="jugador-inicial" style="width:32px;height:32px;border-radius:50%;background:#6b21a8;color:white;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:600;">${inicial}</span>`}
                        </div>
                        <span class="dorsal" style="flex-shrink:0;font-size:11px;font-weight:800;color:#26215C;min-width:18px;text-align:center;">${sp.shirt_number || '?'}</span>
                        <span class="nombre" style="flex:1;min-width:0;font-size:12px;color:#1f2937;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${jugador?.name || 'Sin nombre'}</span>
                        ${posBadge}
                    </div>
                `;
                }).join('');
                return cabecera + fichas;
            }).join('');
            
            // Añadir eventos de clic
            grid.querySelectorAll('.jugador-check').forEach(el => {
                el.addEventListener('click', function() {
                    const spId = this.dataset.id;
                    toggleJugadorSesion(spId);
                });
            });
            
            actualizarContadorJugadores();
            renderizarSeccionGPS();
        }
        
      function toggleJugadorSesion(spId) {
            const idx = jugadoresSeleccionados.findIndex(id => String(id) === String(spId));
            if (idx > -1) {
                jugadoresSeleccionados.splice(idx, 1);
            } else {
                jugadoresSeleccionados.push(spId);
            }
            renderizarJugadoresSesion();
        }
        
        function toggleTodosJugadores() {
             if (jugadoresSeleccionados.length === planPlantillaActiva().length) {
                jugadoresSeleccionados = [];
            } else {
                jugadoresSeleccionados = planPlantillaActiva().map(sp => sp.id);
            }
            renderizarJugadoresSesion();
        }
        
        function actualizarContadorJugadores() {
            document.getElementById('contador-jugadores').textContent = `${jugadoresSeleccionados.length} seleccionados`;
            var inpNJ = document.getElementById('sesion-jugadores');
            if (inpNJ && jugadoresSeleccionados.length) inpNJ.value = jugadoresSeleccionados.length;
        }
        
        function obtenerJugadoresParaGuardar() {
            return planPlantillaActiva()
                .filter(sp => jugadoresSeleccionados.includes(sp.id))
                .map(sp => ({
                    id: sp.id,
                    player_id: sp.player_id,
                    name: sp.players?.name || '',
                    shirt_number: sp.shirt_number,
                    position: sp.players?.position || null,
                    gps: gpsAsignaciones[sp.id] || null
                }));
        }

        // ========== ASIGNACION DE GPS (vestuario) ==========
        function gpsEnsureSeccion() {
            var grid = document.getElementById('jugadores-sesion-grid');
            if (!grid) return null;
            var sec = document.getElementById('gps-asignacion-seccion');
            if (!sec) {
                sec = document.createElement('div');
                sec.id = 'gps-asignacion-seccion';
                sec.style.cssText = 'margin-top:12px;border:1.5px solid #e5e7eb;border-radius:12px;background:#fff;overflow:hidden;';
                grid.insertAdjacentElement('afterend', sec);
            }
            return sec;
        }

        function gpsSeleccionados() {
            return planPlantillaActiva().filter(function(sp) {
                return jugadoresSeleccionados.some(function(id) { return String(id) === String(sp.id); });
            }).sort(function(a, b) {
                return (parseInt(a.shirt_number) || 999) - (parseInt(b.shirt_number) || 999);
            });
        }

        function renderizarSeccionGPS() {
            var sec = gpsEnsureSeccion();
            if (!sec) return;
            var lista = gpsSeleccionados();
            if (lista.length === 0) { sec.style.display = 'none'; sec.innerHTML = ''; return; }
            sec.style.display = 'block';

            var filas = lista.map(function(sp) {
                var j = sp.players || {};
                var val = gpsAsignaciones[sp.id] || '';
                return '<div style="display:flex;align-items:center;gap:8px;padding:5px 10px;border-bottom:1px solid #f3f4f6;">' +
                    '<span style="flex-shrink:0;font-size:11px;font-weight:800;color:#26215C;min-width:22px;text-align:center;">' + (sp.shirt_number || '?') + '</span>' +
                    '<span style="flex:1;min-width:0;font-size:12px;color:#1f2937;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + (j.name || 'Sin nombre') + '</span>' +
                    '<span style="font-size:9px;font-weight:700;color:#7c3aed;flex-shrink:0;">' + (sp._posCode || '') + '</span>' +
                    '<input type="text" class="gps-input" data-spid="' + sp.id + '" value="' + String(val).replace(/"/g, '&quot;') + '" placeholder="GPS" maxlength="12" ' +
                    'style="flex-shrink:0;width:70px;padding:4px 6px;border:1.5px solid #e5e7eb;border-radius:8px;font-size:12px;font-weight:700;text-align:center;color:#26215C;">' +
                    '</div>';
            }).join('');

            sec.innerHTML =
                '<div id="gps-header" style="display:flex;align-items:center;gap:8px;padding:9px 12px;background:#f5f3ff;cursor:pointer;flex-wrap:wrap;">' +
                    '<span style="font-size:12px;font-weight:800;color:#7c3aed;letter-spacing:0.04em;">ASIGNACI\u00d3N DE GPS</span>' +
                    '<span id="gps-contador" style="font-size:11px;color:#6b7280;"></span>' +
                    '<span style="margin-left:auto;display:flex;gap:6px;flex-wrap:wrap;">' +
                        '<button type="button" id="gps-btn-auto" style="font-size:11px;padding:4px 9px;border:1px solid #ddd6fe;background:#fff;border-radius:8px;cursor:pointer;color:#6b21a8;font-weight:600;">Auto 1,2,3...</button>' +
                        '<button type="button" id="gps-btn-ultima" style="font-size:11px;padding:4px 9px;border:1px solid #ddd6fe;background:#fff;border-radius:8px;cursor:pointer;color:#6b21a8;font-weight:600;">Copiar \u00faltima sesi\u00f3n</button>' +
                        '<button type="button" id="gps-btn-limpiar" style="font-size:11px;padding:4px 9px;border:1px solid #e5e7eb;background:#fff;border-radius:8px;cursor:pointer;color:#6b7280;">Limpiar</button>' +
                        '<button type="button" id="gps-btn-pdf" style="font-size:11px;padding:4px 9px;border:none;background:#7c3aed;border-radius:8px;cursor:pointer;color:#fff;font-weight:700;">PDF vestuario</button>' +
                    '</span>' +
                '</div>' +
                '<div id="gps-body" style="display:' + (gpsColapsado ? 'none' : 'block') + ';max-height:300px;overflow-y:auto;">' + filas + '</div>';

            sec.querySelector('#gps-header').addEventListener('click', function(e) {
                if (e.target.tagName === 'BUTTON') return;
                gpsColapsado = !gpsColapsado;
                document.getElementById('gps-body').style.display = gpsColapsado ? 'none' : 'block';
            });
            sec.querySelectorAll('.gps-input').forEach(function(inp) {
                inp.addEventListener('input', function() {
                    var v = this.value.trim();
                    if (v) { gpsAsignaciones[this.dataset.spid] = v; } else { delete gpsAsignaciones[this.dataset.spid]; }
                    gpsRefrescarEstado();
                });
                inp.addEventListener('click', function(e) { e.stopPropagation(); });
            });
            sec.querySelector('#gps-btn-auto').addEventListener('click', gpsAsignarAuto);
            sec.querySelector('#gps-btn-ultima').addEventListener('click', gpsCopiarUltimaAsignacion);
            sec.querySelector('#gps-btn-limpiar').addEventListener('click', function() {
                gpsAsignaciones = {};
                renderizarSeccionGPS();
            });
            sec.querySelector('#gps-btn-pdf').addEventListener('click', gpsGenerarPDF);

            gpsRefrescarEstado();
        }

        function gpsRefrescarEstado() {
            var sec = document.getElementById('gps-asignacion-seccion');
            if (!sec) return;
            var inputs = sec.querySelectorAll('.gps-input');
            var conteo = {};
            inputs.forEach(function(inp) {
                var v = inp.value.trim().toUpperCase();
                if (v) conteo[v] = (conteo[v] || 0) + 1;
            });
            var asignados = 0;
            inputs.forEach(function(inp) {
                var v = inp.value.trim().toUpperCase();
                if (v) asignados++;
                var dup = v && conteo[v] > 1;
                inp.style.borderColor = dup ? '#dc2626' : '#e5e7eb';
                inp.style.background = dup ? '#fef2f2' : '#fff';
            });
            var cont = document.getElementById('gps-contador');
            if (cont) cont.textContent = asignados + '/' + inputs.length + ' con GPS';
        }

        function gpsHayDuplicados() {
            var vals = [];
            gpsSeleccionados().forEach(function(sp) {
                var v = (gpsAsignaciones[sp.id] || '').trim().toUpperCase();
                if (v) vals.push(v);
            });
            return vals.length !== new Set(vals).size;
        }

        function gpsAsignarAuto() {
            var n = 1;
            gpsSeleccionados().forEach(function(sp) {
                gpsAsignaciones[sp.id] = String(n++);
            });
            renderizarSeccionGPS();
        }

        async function gpsCopiarUltimaAsignacion() {
            try {
                var res = await supabaseClient
                    .from('training_sessions')
                    .select('id, session_date, players')
                    .eq('club_id', clubId)
                    .order('session_date', { ascending: false })
                    .limit(15);
                if (res.error) throw res.error;
                var sesiones = (res.data || []).filter(function(s) { return String(s.id) !== String(sesionEditandoId); });
                var origen = null;
                for (var i = 0; i < sesiones.length; i++) {
                    var ps = sesiones[i].players;
                    if (Array.isArray(ps) && ps.some(function(j) { return j && j.gps; })) { origen = sesiones[i]; break; }
                }
                if (!origen) { showToast('No hay ninguna sesi\u00f3n anterior con GPS asignados'); return; }
                var mapa = {};
                origen.players.forEach(function(j) { if (j && j.player_id && j.gps) mapa[j.player_id] = j.gps; });
                var aplicados = 0;
                gpsSeleccionados().forEach(function(sp) {
                    if (mapa[sp.player_id]) { gpsAsignaciones[sp.id] = mapa[sp.player_id]; aplicados++; }
                });
                renderizarSeccionGPS();
                showToast('Copiados ' + aplicados + ' GPS de la sesi\u00f3n del ' + (origen.session_date || ''));
            } catch (e) {
                console.error('Error copiando GPS:', e);
                showToast('Error al copiar la \u00faltima asignaci\u00f3n');
            }
        }

        async function gpsGenerarPDF() {
            var lista = gpsSeleccionados().filter(function(sp) { return gpsAsignaciones[sp.id]; });
            if (lista.length === 0) { showToast('Asigna al menos un GPS antes de generar el PDF'); return; }
            if (gpsHayDuplicados()) { showToast('Hay n\u00fameros de GPS duplicados, rev\u00edsalos antes del PDF'); return; }

            lista.sort(function(a, b) {
                var va = String(gpsAsignaciones[a.id]), vb = String(gpsAsignaciones[b.id]);
                var na = parseInt(va, 10), nb = parseInt(vb, 10);
                if (!isNaN(na) && !isNaN(nb)) return na - nb;
                return va.localeCompare(vb, 'es', { numeric: true });
            });

            var clubNombre = '';
            try {
                var rc = await supabaseClient.from('clubs').select('name').eq('id', clubId).single();
                clubNombre = (rc.data && rc.data.name) || '';
            } catch (e) {}

            var nombreSesion = (document.getElementById('sesion-nombre').value || '').trim();
            var fechaVal = document.getElementById('sesion-fecha').value;
            var fechaTxt = '';
            if (fechaVal) {
                var d = new Date(fechaVal + 'T12:00:00');
                fechaTxt = d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
            }

            var doc = new window.jspdf.jsPDF('p', 'mm', 'a4');
            var W = 210, margen = 15;

            function cabecera() {
                doc.setFillColor(38, 33, 92);
                doc.rect(0, 0, W, 26, 'F');
                doc.setTextColor(255, 255, 255);
                doc.setFontSize(17);
                doc.setFont(undefined, 'bold');
                doc.text('ASIGNACI\u00d3N DE GPS', margen, 12);
                doc.setFontSize(10);
                doc.setFont(undefined, 'normal');
                var sub = [clubNombre, nombreSesion, fechaTxt].filter(Boolean).join('  |  ');
                doc.text(sub || ' ', margen, 20);
                doc.setTextColor(0, 0, 0);
            }

            var altoFila = 11;
            var y;
            function cabeceraTabla() {
                doc.setFillColor(124, 58, 237);
                doc.rect(margen, y, W - margen * 2, 9, 'F');
                doc.setTextColor(255, 255, 255);
                doc.setFontSize(11);
                doc.setFont(undefined, 'bold');
                doc.text('GPS', margen + 6, y + 6.3);
                doc.text('DORSAL', margen + 32, y + 6.3);
                doc.text('JUGADOR', margen + 60, y + 6.3);
                doc.text('POS', W - margen - 16, y + 6.3);
                doc.setTextColor(0, 0, 0);
                y += 9;
            }

            cabecera();
            y = 34;
            cabeceraTabla();

            lista.forEach(function(sp, i) {
                if (y + altoFila > 285) {
                    doc.addPage();
                    cabecera();
                    y = 34;
                    cabeceraTabla();
                }
                if (i % 2 === 0) {
                    doc.setFillColor(245, 243, 255);
                    doc.rect(margen, y, W - margen * 2, altoFila, 'F');
                }
                var j = sp.players || {};
                doc.setFontSize(15);
                doc.setFont(undefined, 'bold');
                doc.setTextColor(124, 58, 237);
                doc.text(String(gpsAsignaciones[sp.id]), margen + 6, y + 7.6);
                doc.setTextColor(0, 0, 0);
                doc.setFontSize(12);
                doc.text(String(sp.shirt_number || '-'), margen + 36, y + 7.4);
                doc.setFont(undefined, 'normal');
                doc.text(String(j.name || 'Sin nombre').substring(0, 32), margen + 60, y + 7.4);
                doc.setFontSize(10);
                doc.text(String(sp._posCode || ''), W - margen - 16, y + 7.2);
                y += altoFila;
            });

            doc.setFontSize(8);
            doc.setTextColor(150, 150, 150);
            doc.text('TopLiderCoach', margen, 292);

            var nombreArchivo = 'GPS_' + (fechaVal || 'sesion') + '.pdf';
            doc.save(nombreArchivo);
        }
      function toggleInfoSesion() {
            const info = document.getElementById('sesion-info-grid');
            const toggle = document.querySelector('.info-sesion-toggle');
            info.classList.toggle('collapsed');
            toggle.classList.toggle('collapsed');
        }
        function toggleFiltros() {
            const filtros = document.getElementById('filtros-biblioteca');
            const toggle = document.getElementById('filtros-toggle');
            filtros.classList.toggle('collapsed');
            toggle.classList.toggle('collapsed');
        }
        function limpiarFiltros() {
            document.getElementById('filtro-buscar').value = '';
            document.getElementById('filtro-entrenador').value = '';
            document.getElementById('filtro-equipo').value = '';
            document.getElementById('filtro-tema').value = '';
            document.getElementById('filtro-dificultad').value = '';
            var fj = document.getElementById('filtro-jugadores'); if (fj) fj.value = '';
            cargarEjercicios(1);
        }
        
    async function cargarFiltrosOpciones() {
            try {
                const response = await fetch(`${API_BASE}/filtros`);
                const data = await response.json();
                
                if (data.success && data.filtros) {
                    if (data.filtros.entrenadores) {
                        const select = document.getElementById('filtro-entrenador');
                        data.filtros.entrenadores.forEach(e => {
                            select.innerHTML += `<option value="${e}">${e.replace(/_/g, ' ')}</option>`;
                        });
                    }
                    
                    if (data.filtros.equipos) {
                        const select = document.getElementById('filtro-equipo');
                        data.filtros.equipos.forEach(e => {
                            select.innerHTML += `<option value="${e}">${e.replace(/_/g, ' ')}</option>`;
                        });
                    }
                    
                    if (data.filtros.temas) {
                        const select = document.getElementById('filtro-tema');
                        data.filtros.temas.forEach(t => {
                            select.innerHTML += `<option value="${t}">${t}</option>`;
                        });
                    }
                }
            } catch (error) {
                console.error('Error cargando filtros:', error);
            }
        }
        
        function seleccionarEjercicio(ejercicioId) {
            // Si el ID es un UUID (ejercicio propio), redirigir a seleccionarMiEjercicio
            if (typeof ejercicioId === 'string' && ejercicioId.indexOf('-') > 0) {
                return seleccionarMiEjercicio(ejercicioId);
            }
            const detalle = document.getElementById('detalle-ejercicio');
            detalle.innerHTML = '<div class="loading">Cargando detalles...</div>';
            
            fetch(`${API_BASE}/ejercicio/${ejercicioId}`)
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        const ej = data.ejercicio;
                        ejercicioSeleccionado = ej;
                        
                        detalle.className = 'detalle-ejercicio active';
                        detalle.innerHTML = `
                            <img src="${ej.imagen || 'https://via.placeholder.com/400x300?text=Sin+imagen'}" alt="${ej.titulo}">
                            <h3>${ej.titulo}</h3>
                            <div class="meta" style="font-size:13px;color:#666;line-height:1.8;margin-bottom:10px;">
                                ${ej.entrenador ? `<strong>Entrenador:</strong> ${ej.entrenador.replace(/_/g, ' ')}<br>` : ''}
                                ${ej.equipo ? `<strong>Equipo:</strong> ${ej.equipo.replace(/_/g, ' ')}<br>` : ''}
                                ${ej.tema ? `<strong>Tema:</strong> ${ej.tema}<br>` : ''}
                                ${ej.dificultad ? `<strong>Dificultad:</strong> ${ej.dificultad}<br>` : ''}
                                <strong>Duración:</strong> ${ej.duracion || 10} min
                            </div>
                            ${ej.objetivo ? `
                                <div class="detalle-seccion">
                                    <h4>Objetivo</h4>
                                    <p>${ej.objetivo}</p>
                                </div>
                            ` : ''}
                            ${ej.organizacion ? `
                                <div class="detalle-seccion">
                                    <h4>Organización y Desarrollo</h4>
                                    <p>${ej.organizacion}</p>
                                </div>
                            ` : ''}
                            ${ej.url ? `<a href="${ej.url}" target="_blank" class="btn-ver-completo" title="Necesitas estar logeado en la página principal, no solo en el planificador">🎬 Ver video ejercicio</a>` : ''}
                            <button class="btn-primary purple" style="width:100%;margin-top:10px;" onclick="abrirModalSeccion()">Añadir a Sesión</button>
                        `;
                    } else {
                        detalle.innerHTML = '<p style="color:red;">Error al cargar el ejercicio</p>';
                    }
                })
                .catch(error => {
                    console.error('Error:', error);
                    detalle.innerHTML = '<p style="color:red;">Error de conexion</p>';
                });
        }
        
        function abrirModalSeccion() {
            if (!ejercicioSeleccionado) return;
            if (planBibSeccion) { planBibAnadir(); return; }
            document.getElementById('modal-seccion').style.display = 'flex';
        }
        
        function cerrarModalSeccion(event) {
            if (event && event.target !== event.currentTarget) return;
            document.getElementById('modal-seccion').style.display = 'none';
        }
        
    function seleccionarSeccion(seccion) {
            if (!ejercicioSeleccionado) return;
            
            // Funcion para limpiar HTML
            function limpiarHTML(html) {
                if (!html) return '';
                const temp = document.createElement('div');
                temp.innerHTML = html;
                return temp.textContent || temp.innerText || '';
            }
            
            const ejercicioParaSesion = {
                id: ejercicioSeleccionado.id,
                titulo: ejercicioSeleccionado.titulo,
                duracion: parseInt(document.getElementById('ejercicio-duracion-input').value) || 15,
                imagen: ejercicioSeleccionado.imagen || '',
                objetivo: limpiarHTML(ejercicioSeleccionado.objetivo),
                entrenador: ejercicioSeleccionado.entrenador || '',
                equipo: ejercicioSeleccionado.equipo || '',
                jugadores: ejercicioSeleccionado.jugadores || '',
                espacio: ejercicioSeleccionado.espacio || '',
                tema: ejercicioSeleccionado.tema || '',
                material: ejercicioSeleccionado.material || ''
            };
            
            sesion[seccion].push(ejercicioParaSesion);
            cerrarModalSeccion();
            renderizarSesion();
        }
        
        async function agregarEjercicioDesdeBoton(btn) {
            const ejercicioData = JSON.parse(btn.dataset.ejercicio);
            
            // Cargar detalles completos del ejercicio
            try {
                const response = await fetch(`${API_BASE}/ejercicio/${ejercicioData.id}`);
                const data = await response.json();
                
                if (data.success) {
                    const ej = data.ejercicio;
                    
                    // Funcion para limpiar HTML
                    function limpiarHTML(html) {
                        if (!html) return '';
                        const temp = document.createElement('div');
                        temp.innerHTML = html;
                        return temp.textContent || temp.innerText || '';
                    }
                    
                    ejercicioSeleccionado = {
                        id: ej.id,
                        titulo: ej.titulo,
                        duracion: ej.duracion || 10,
                        imagen: ej.imagen || '',
                        objetivo: limpiarHTML(ej.objetivo),
                        entrenador: ej.entrenador || '',
                        equipo: ej.equipo || ''
                    };
                    
                    abrirModalSeccion();
                }
            } catch (error) {
                console.error('Error cargando ejercicio:', error);
                showToast('Error al cargar el ejercicio');
            }
        }
        
        // ---- Barra fija de la sesión: duración, reparto por bloques, carga prevista y guardar ----
        // Se queda pegada abajo mientras se monta la sesión. Los botones (guardar, PDF, asistencia...) son los
        // mismos de la cabecera, cambiados de sitio: no hay dos sitios para guardar.
        var PLAN_BARRA_BLOQUES = [['previo', 'Previo', '#8b5cf6'], ['calentamiento', 'Calentamiento', '#f97316'], ['principal', 'Principal', '#3b82f6'], ['enfriamiento', 'Final', '#10b981'], ['postcampo', 'Post-campo', '#64748b']];
        function planBarraMontar() {
            let b = document.getElementById('plan-barra');
            if (b) return b;
            const vista = document.getElementById('planificador-crear');
            if (!vista) return null;
            b = document.createElement('div');
            b.id = 'plan-barra';
            b.innerHTML = '<div class="pb-total"><span>Duración</span><b id="pb-min">0 min</b></div><div class="pb-reparto"><div class="pb-franja" id="pb-franja"></div><div class="pb-leyenda" id="pb-leyenda"></div></div><div class="pb-carga" id="pb-carga"></div><div class="pb-acciones" id="pb-acciones"></div>';
            vista.appendChild(b);
            const botones = vista.querySelector('.section-header > div');
            if (botones) { while (botones.firstChild) b.querySelector('#pb-acciones').appendChild(botones.firstChild); botones.remove(); }
            return b;
        }
        function planBarraRender() {
            const b = planBarraMontar();
            if (!b || typeof sesion === 'undefined' || !sesion) return;
            const mins = PLAN_BARRA_BLOQUES.map(x => (Array.isArray(sesion[x[0]]) ? sesion[x[0]] : []).reduce((a, e) => a + tlcMinTarea(e), 0));
            const total = mins.reduce((a, m) => a + m, 0);
            const port = (Array.isArray(sesion.porteros) ? sesion.porteros : []).reduce((a, e) => a + tlcMinTarea(e), 0);
            document.getElementById('pb-min').textContent = total + ' min';
            document.getElementById('pb-franja').innerHTML = total
                ? PLAN_BARRA_BLOQUES.map((x, i) => mins[i] ? '<i style="flex:' + mins[i] + ';background:' + x[2] + '" title="' + x[1] + ': ' + mins[i] + ' min"></i>' : '').join('')
                : '';
            document.getElementById('pb-leyenda').innerHTML = total
                ? PLAN_BARRA_BLOQUES.map((x, i) => mins[i] ? '<span><i style="background:' + x[2] + '"></i>' + x[1] + ' <b>' + mins[i] + '</b></span>' : '').join('') + (port ? '<span title="Los porteros trabajan aparte: no suman en la duración"><i style="background:#0e7490"></i>Porteros <b>' + port + '</b></span>' : '')
                : '<span>Añade tareas para ver el reparto de la sesión</span>';
            let carga = '';
            if (typeof planGpsResumen === 'function') {
                try {
                    carga = planGpsResumen().map(c => '<button type="button" class="pb-chip" onclick="planBarraIrCarga()" title="' + planEsc(c.ayuda) + '"><span>' + planEsc(c.lbl) + '</span><b><i style="background:' + c.color + '"></i>' + planEsc(c.valor) + '</b><small>' + planEsc(c.nota) + '</small></button>').join('');
                } catch (e) { console.warn('[planBarra] carga:', e); }
            }
            document.getElementById('pb-carga').innerHTML = carga;
        }
        function planBarraIrCarga() {
            const caja = document.getElementById('plan-gps-objetivo');
            if (!caja) return;
            if (typeof planGps !== 'undefined' && planGps && !planGps.abierto && typeof planGpsToggle === 'function') planGpsToggle();
            caja.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }

        // ---- Biblioteca en ventana grande ----
        // La biblioteca y el detalle ya no son columnas: se abren en una ventana desde "+ Añadir tarea" de cada bloque,
        // y lo que se añade va directo a ese bloque. La ventana sigue abierta para añadir varias tareas seguidas.
        var planBibSeccion = null;
        var PLAN_BIB_NOMBRES = { previo: 'Trabajo previo a campo', calentamiento: 'Calentamiento', principal: 'Parte Principal', enfriamiento: 'Parte Final', postcampo: 'Trabajo post-campo', porteros: 'Porteros' };
        function planBibBoton(seccion) {
            return '<button type="button" class="tarea-anadir" onclick="planBibAbrir(\'' + seccion + '\')">+ Añadir tarea</button>';
        }
        function planBibMontar() {
            if (document.getElementById('bib-cabecera')) return;
            const f = document.createElement('div'); f.id = 'bib-fondo'; f.onclick = planBibCerrar;
            const c = document.createElement('div'); c.id = 'bib-cabecera';
            c.innerHTML = '<div class="bib-cab-fila"><div><span class="bib-cab-pre">Añadir una tarea a</span> <select id="bib-cab-seccion" onchange="planBibCambiar(this.value)">'
                + Object.keys(PLAN_BIB_NOMBRES).map(k => '<option value="' + k + '">' + PLAN_BIB_NOMBRES[k] + '</option>').join('') + '</select></div>'
                + '<button type="button" onclick="planBibCerrar()">Volver a la sesión</button></div>'
                + '<div class="bib-bloque"><div id="bib-cab-cuenta" class="bib-bloque-num"></div><div id="bib-cab-cinta" class="bib-cinta"></div></div>';
            window.addEventListener('resize', planBibAlto);
            document.body.appendChild(f); document.body.appendChild(c);
            document.addEventListener('keydown', function (e) {
                if (e.key !== 'Escape' || !planBibSeccion) return;
                const m = document.getElementById('modal-seccion');
                if (m && m.style.display !== 'none') return;
                if (document.getElementById('dl-visor')) return;
                if (document.body.classList.contains('bib-detalle')) planBibDetalleCerrar(); else planBibCerrar();
            });
            // El detalle entra por la derecha cuando se elige un ejercicio (desde cualquier pestaña)
            const det = document.getElementById('detalle-ejercicio');
            if (det) {
                const cab = det.closest('.panel').querySelector('.panel-header');
                if (cab && !document.getElementById('bib-det-cerrar')) {
                    const x = document.createElement('button'); x.type = 'button'; x.id = 'bib-det-cerrar'; x.title = 'Cerrar el detalle'; x.textContent = '×'; x.onclick = planBibDetalleCerrar;
                    cab.appendChild(x);
                }
                new MutationObserver(function () {
                    if (planBibSeccion && det.classList.contains('active')) { document.body.classList.add('bib-detalle'); planBibDetalleColocar(); }
                }).observe(det, { childList: true });
            }
            // La ficha se abre debajo de la fila que se ha tocado. Tocar otra vez esa fila la pliega.
            const lis = document.getElementById('lista-ejercicios');
            if (lis) {
                lis.addEventListener('click', function (e) {
                    const card = e.target && e.target.closest ? e.target.closest('.ejercicio-card') : null;
                    if (!card || !planBibSeccion) return;
                    if (e.target.closest('button')) return;
                    if (card === planBibCard && document.body.classList.contains('bib-detalle')) { e.stopPropagation(); planBibDetalleCerrar(); return; }
                    planBibCard = card;
                }, true);
                // Si la lista se vuelve a pintar con la ficha dentro, la ficha vuelve a su sitio para no perderse
                new MutationObserver(function () {
                    if (planBibDetPanel && !document.contains(planBibDetPanel)) { planBibDetalleACasa(); document.body.classList.remove('bib-detalle'); }
                }).observe(lis, { childList: true });
            }
            // Los filtros de la biblioteca TopLiderCoach se aplican al cambiarlos, sin pulsar "Filtrar"
            const fb = document.getElementById('filtros-biblioteca');
            if (fb) {
                fb.addEventListener('change', function (e) { if (e.target && e.target.tagName === 'SELECT') cargarEjercicios(1); });
                fb.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target && e.target.id === 'filtro-buscar') { clearTimeout(planBusEspera); cargarEjercicios(1); } });
                // Al escribir en el buscador se filtra solo, medio segundo despues de la ultima letra
                var planBusEspera = null;
                fb.addEventListener('input', function (e) { if (e.target && e.target.id === 'filtro-buscar') { clearTimeout(planBusEspera); planBusEspera = setTimeout(function () { if (bibliotecaFuente === 'tlc') cargarEjercicios(1); }, 500); } });
            }
        }
        var planBibCard = null, planBibDetPanel = null, planBibDetCasa = null;
        function planBibDetalleACasa() {
            if (planBibDetPanel && planBibDetCasa) { planBibDetPanel.classList.remove('en-fila'); planBibDetCasa.appendChild(planBibDetPanel); }
            document.querySelectorAll('#lista-ejercicios .ejercicio-card.abierta').forEach(function (c) { c.classList.remove('abierta'); });
        }
        function planBibDetalleColocar() {
            const det = document.getElementById('detalle-ejercicio'), lis = document.getElementById('lista-ejercicios');
            if (!det || !lis) return;
            if (!planBibDetPanel) { planBibDetPanel = det.closest('.panel'); planBibDetCasa = planBibDetPanel ? planBibDetPanel.parentNode : null; }
            if (!planBibDetPanel) return;
            document.querySelectorAll('#lista-ejercicios .ejercicio-card.abierta').forEach(function (c) { c.classList.remove('abierta'); });
            planBibDetPanel.classList.add('en-fila');
            if (planBibCard && lis.contains(planBibCard)) {
                if (planBibCard.nextSibling !== planBibDetPanel) planBibCard.after(planBibDetPanel);
                planBibCard.classList.add('abierta');
            } else if (lis.firstChild !== planBibDetPanel) lis.insertBefore(planBibDetPanel, lis.firstChild);
        }
        function planBibDetalleCerrar() { document.body.classList.remove('bib-detalle'); planBibDetalleACasa(); planBibCard = null; }
        // La cabecera cambia de alto segun el bloque: la lista empieza justo debajo
        function planBibAlto() {
            const c = document.getElementById('bib-cabecera');
            if (c && planBibSeccion) document.documentElement.style.setProperty('--bib-cab', c.offsetHeight + 'px');
        }
        function planBibCuenta() {
            const el = document.getElementById('bib-cab-cuenta');
            if (!el || !planBibSeccion) return;
            const l = (typeof sesion !== 'undefined' && sesion && Array.isArray(sesion[planBibSeccion])) ? sesion[planBibSeccion] : [];
            const min = l.reduce((a, e) => a + tlcMinTarea(e), 0);
            const hayIni = typeof planTareaInicio === 'function';
            const ini = hayIni ? planTareaInicio(planBibSeccion, l.length) : null;
            el.innerHTML = '<b>' + min + '′</b><span>' + (l.length ? 'en ' + l.length + (l.length === 1 ? ' tarea' : ' tareas') : 'sin tareas') + '</span>';
            const ci = document.getElementById('bib-cab-cinta');
            if (ci) ci.innerHTML = l.map(function (e, k) {
                const d = Math.round(parseFloat(e.duracion) || 0);
                if (d <= 0) return '';
                const i0 = hayIni ? planTareaInicio(planBibSeccion, k) : null;
                return '<div style="flex:' + d + ' 1 0" title="' + planEsc(e.titulo) + '"><b>' + planEsc(e.titulo) + '</b><span>' + (i0 === null ? d + ' min' : i0 + '–' + (i0 + d) + '′') + '</span></div>';
            }).join('') + '<div class="hueco" style="flex:15 1 0"><b>' + (l.length ? 'Aquí entra la nueva' : 'La primera del bloque') + '</b><span>' + (ini === null ? 'elige un ejercicio' : 'desde el minuto ' + ini) + '</span></div>';
            planBibAlto();
        }
        function planBibCambiar(seccion) { planBibSeccion = seccion; planBibCuenta(); }
        function planBibAbrir(seccion) {
            planBibMontar();
            planBibSeccion = seccion || 'principal';
            document.getElementById('bib-cab-seccion').value = planBibSeccion;
            planBibCuenta();
            document.body.classList.add('bib-abierta');
            planBibAlto();
        }
        function planBibCerrar() {
            planBibSeccion = null;
            planBibDetalleACasa(); planBibCard = null;
            document.body.classList.remove('bib-abierta', 'bib-detalle');
        }
        function planBibAnadir() {
            const seccion = planBibSeccion, inp = document.getElementById('ejercicio-duracion-input');
            if (inp) inp.value = parseInt(ejercicioSeleccionado.duracion) || 15;
            seleccionarSeccion(seccion);
            planBibCuenta();
            if (typeof showToast === 'function') showToast('Añadida a ' + PLAN_BIB_NOMBRES[seccion], 'success', 1800);
        }

        // ---- Tarjetas de tarea de la sesion: imagen, series y minutos ----
        // Cada tarea guarda nSeries y minSerie; "duracion" sigue siendo el total (series x minutos),
        // que es lo que leen los PDF, la carga GPS y la periodizacion. Si hay descanso entre series va en descSerie
        // y entra en el total. pausaAntes son los minutos entre la tarea anterior y esta: suman en la sesion, no en la tarea.
        function planEsc(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
        function planTareaPartes(ej) {
            const total = Math.max(0, Math.round(parseFloat(ej.duracion) || 0));
            const s = parseInt(ej.nSeries) || 1, m = parseFloat(ej.minSerie) || 0, d = Math.max(0, parseFloat(ej.descSerie) || 0);
            if (s > 1 && m > 0 && planTareaTotal(s, m, d) === total) return { series: s, min: m, desc: d, total: total };
            return { series: 1, min: total, desc: 0, total: total };
        }
        function planTareaTotal(series, min, desc) { return Math.max(1, Math.round(series * min + (series - 1) * (desc || 0))); }
        function planNum(n) { return String(Math.round(n * 10) / 10).replace('.', ','); }
        // Texto del tiempo de una tarea: "2 x 5 min" si tiene series, "10 min" si no
        function planTareaTiempo(ej) {
            const p = planTareaPartes(ej);
            return p.series > 1 ? (p.series + ' x ' + planNum(p.min) + ' min' + (p.desc ? ' (desc. ' + planNum(p.desc) + ' min)' : '')) : (p.total + ' min');
        }
        function planTareaAjustar(seccion, idx, campo, delta) {
            const ej = sesion[seccion] && sesion[seccion][idx];
            if (!ej) return;
            const p = planTareaPartes(ej);
            let series = p.series, min = p.min;
            if (campo === 'series') series = Math.min(20, Math.max(1, series + delta));
            else min = Math.min(180, Math.max(1, min + delta));
            planTareaRitmo(ej, series, min, p.desc);
            renderizarSesion();
        }
        function planTareaRitmo(ej, series, min, desc) {
            ej.nSeries = series; ej.minSerie = min;
            // Con una sola serie no hay descanso que contar, pero se recuerda por si se vuelven a poner varias
            if (desc) ej.descSerie = desc;
            ej.duracion = planTareaTotal(series, min, ej.descSerie);
        }
        // ---- Pausa entre una tarea y la anterior: se cambia o se quita desde la propia ficha ----
        function planPausaPoner(seccion, idx, min) {
            const ej = sesion[seccion] && sesion[seccion][idx];
            if (!ej) return;
            if (min > 0) ej.pausaAntes = Math.min(30, min); else delete ej.pausaAntes;
            renderizarSesion();
        }
        function planPausaFila(ej, seccion, idx) {
            const m = tlcPausa(ej), a = "'" + seccion + "', " + idx;
            if (!m) return '';
            const b = (n, txt, tit) => '<button type="button" title="' + tit + '" aria-label="' + tit + '" onclick="planPausaPoner(' + a + ', ' + n + ')">' + txt + '</button>';
            return '<div class="tarea-pausa"><span>Pausa</span>' + b(m - 1, '−', 'Un minuto menos') + '<b>' + m + ' min</b>' + b(m + 1, '+', 'Un minuto más') + b(0, 'Quitar', 'Quitar la pausa') + '</div>';
        }
        // La sesion no empieza con una pausa, y los porteros van en paralelo
        function planPausasLimpiar() {
            let primera = true;
            ['previo', 'calentamiento', 'principal', 'enfriamiento', 'postcampo'].forEach(k => (sesion[k] || []).forEach(ej => { if (primera && ej) delete ej.pausaAntes; primera = false; }));
            (sesion.porteros || []).forEach(ej => { if (ej) delete ej.pausaAntes; });
        }
        // ---- Ritmo de la tarea: que tarea tiene el panel abierto y que tramo de la regla se ve ----
        var planRitmo = { sec: null, idx: -1, base: null };
        function planRitmoAbrir(seccion, idx) {
            if (planRitmo.sec === seccion && planRitmo.idx === idx) { planRitmo.sec = null; planRitmo.idx = -1; }
            else { planRitmo.sec = seccion; planRitmo.idx = idx; }
            planRitmo.base = null;
            renderizarSesion();
        }
        // campo: 'series' (1 a 20) o 'min' (1 a 180); valor: el numero tocado
        function planRitmoPoner(seccion, idx, campo, valor) {
            const ej = sesion[seccion] && sesion[seccion][idx];
            if (!ej) return;
            const p = planTareaPartes(ej);
            let series = p.series, min = p.min;
            if (campo === 'desc') {
                const d = Math.max(0, parseFloat(valor) || 0);
                if (d) ej.descSerie = d; else delete ej.descSerie;
                planTareaRitmo(ej, series, min, d); renderizarSesion(); return;
            }
            if (campo === 'series') series = Math.min(20, Math.max(1, parseInt(valor) || 1));
            else { min = Math.min(180, Math.max(1, parseInt(valor) || 1)); planRitmo.base = null; }
            planTareaRitmo(ej, series, min, p.desc);
            renderizarSesion();
        }
        // La regla ensena 15 minutos seguidos; con las flechas se pasa al tramo anterior o al siguiente
        function planRitmoBase(min) {
            if (planRitmo.base !== null) return planRitmo.base;
            return Math.floor((Math.max(1, min) - 1) / 15) * 15 + 1;
        }
        function planRitmoRegla(delta, min) {
            planRitmo.base = Math.min(166, Math.max(1, planRitmoBase(min) + delta * 15));
            renderizarSesion();
        }
        // Minuto de la sesion en que empieza la tarea (porteros va en paralelo: no lleva)
        function planTareaInicio(seccion, idx) {
            const orden = ['previo', 'calentamiento', 'principal', 'enfriamiento', 'postcampo'];
            const pos = orden.indexOf(seccion);
            if (pos === -1) return null;
            let t = 0;
            for (let i = 0; i <= pos; i++) {
                const arr = sesion[orden[i]] || [];
                const hasta = i === pos ? idx : arr.length;
                for (let k = 0; k < hasta; k++) t += Math.max(0, Math.round(parseFloat(arr[k].duracion) || 0)) + tlcPausa(arr[k]);
                if (i === pos && arr[idx]) t += tlcPausa(arr[idx]);
            }
            return t;
        }
        function planRitmoPanel(ej, seccion, idx, p, libre) {
            const a = "'" + seccion + "', " + idx;
            const nHuecos = Math.min(20, Math.max(8, p.series + 1));
            const ancho = Math.max(40, Math.min(96, Math.round(p.min * 9)));
            let huecos = '';
            for (let k = 1; k <= nHuecos; k++) {
                const on = k <= p.series;
                huecos += '<button type="button" class="tarea-hueco' + (on ? ' on' : '') + '" style="width:' + ancho + 'px" title="' + k + (k === 1 ? ' serie' : ' series') + '" aria-pressed="' + on + '" onclick="event.stopPropagation(); planRitmoPoner(' + a + ", 'series', " + k + ')">' + (on ? planNum(p.min) + '′' : '+') + '</button>';
            }
            const base = planRitmoBase(p.min);
            let regla = base > 1 ? '<button type="button" class="tarea-tick mas" title="Minutos anteriores" onclick="event.stopPropagation(); planRitmoRegla(-1, ' + p.min + ')">‹</button>' : '';
            for (let m = base; m < base + 15 && m <= 180; m++) {
                regla += '<button type="button" class="tarea-tick' + (m === p.min ? ' on' : '') + '" title="' + m + (m === 1 ? ' minuto por serie' : ' minutos por serie') + '" aria-pressed="' + (m === p.min) + '" onclick="event.stopPropagation(); planRitmoPoner(' + a + ", 'min', " + m + ')">' + m + '</button>';
            }
            if (base + 15 <= 180) regla += '<button type="button" class="tarea-tick mas" title="Más minutos" onclick="event.stopPropagation(); planRitmoRegla(1, ' + p.min + ')">›</button>';
            let carga = '';
            try {
                if (!libre && typeof planGps !== 'undefined' && planGps && planGps.mapa && planGps.mapa[ej.id]) {
                    const r = planGps.mapa[ej.id], td = parseFloat(r.td_min);
                    if (!isNaN(td)) {
                        const m = Math.round(td * p.total);
                        carga = '<div class="tarea-carga">Con este ritmo la tarea suma <b>' + (typeof planGpsFmt === 'function' ? planGpsFmt(m, 0) : m) + ' m</b> por jugador a la carga del día, según tus mediciones con GPS.</div>';
                    }
                }
            } catch (e) { /* sin dato GPS */ }
            return '<div class="tarea-panel" onclick="event.stopPropagation()">'
                + '<div class="tarea-panel-tit">Series: toca hasta dónde quieres llegar</div>'
                + '<div class="tarea-huecos">' + huecos + '</div>'
                + '<div class="tarea-panel-tit">Minutos por serie: toca en la regla</div>'
                + '<div class="tarea-regla">' + regla + '</div>'
                + (p.series > 1 ? '<div class="tarea-panel-tit" style="margin-top:14px">Descanso entre series, en minutos</div><div class="tarea-regla">' + [0, .5, 1, 1.5, 2, 2.5, 3, 4, 5].map(d => '<button type="button" class="tarea-tick' + (d === p.desc ? ' on' : '') + '" aria-pressed="' + (d === p.desc) + '" onclick="event.stopPropagation(); planRitmoPoner(' + a + ", 'desc', " + d + ')">' + (d ? planNum(d) : 'Sin') + '</button>').join('') + '</div>' : '')
                + carga + '</div>';
        }
        function planTareaTarjeta(ej, seccion, idx, total) {
            const libre = ej.tipo === 'libre', p = planTareaPartes(ej);
            const a = "'" + seccion + "', " + idx;
            const meta = [];
            if (!libre && ej.jugadores) meta.push(planEsc(ej.jugadores) + ' jugadores');
            if (!libre && ej.espacio) meta.push(planEsc(ej.espacio));
            if (libre && ej.notas) meta.push('<i>' + planEsc(ej.notas.length > 90 ? ej.notas.slice(0, 90) + '…' : ej.notas) + '</i>');
            const nEq = (ej.equipos && ej.equipos.series) ? ej.equipos.series.length : 0;
            const abierta = planRitmo.sec === seccion && planRitmo.idx === idx;
            const inicio = planTareaInicio(seccion, idx);
            const esc = p.total > 0 ? Math.min(6, 190 / p.total) : 6;
            const anchoB = Math.max(5, Math.round(p.min * esc));
            let bloques = '';
            for (let k = 0; k < p.series; k++) bloques += '<i style="width:' + anchoB + 'px"></i>';
            const ritmoTxt = p.series + (p.series === 1 ? ' serie de ' : ' series de ') + planNum(p.min) + '′' + (p.desc ? ' · desc. ' + planNum(p.desc) + '′' : '');
            return planPausaFila(ej, seccion, idx) + '<div class="tarea-card' + (libre ? ' libre' : '') + (abierta ? ' abierta' : '') + '"' + ((libre || ej.id === null || ej.id === undefined) ? '' : ' data-ejid="' + planEsc(ej.id) + '" data-min="' + (parseFloat(ej.duracion) || 0) + '"')
                + ' data-sec="' + seccion + '" data-idx="' + idx + '"' + (total > 1 ? ' draggable="true" ondragstart="planTareaArrastra(event)" ondragover="planTareaSobre(event)" ondragleave="planTareaSale(event)" ondrop="planTareaSuelta(event)" ondragend="planTareaFin()"' : '') + '>'
                + '<div class="tarea-fila">'
                + (inicio === null ? '' : '<div class="tarea-inicio" title="Minutos de la sesión que ocupa la tarea"><span>minuto</span>' + inicio + '–' + (inicio + p.total) + '</div>')
                + (libre ? '<div class="tarea-img vacia">Bloque libre</div>'
                         : '<div class="tarea-img' + (ej.imagen ? '' : ' vacia') + '" onclick="planBibAbrir(\'' + seccion + '\'); seleccionarEjercicio(\'' + ej.id + '\')" title="Ver el ejercicio">' + (ej.imagen ? '<img src="' + planEsc(ej.imagen) + '" alt="" loading="lazy" draggable="false">' : 'Sin imagen') + '</div>')
                + '<div class="tarea-cuerpo">'
                + '<div class="tarea-cab"><div class="tarea-titulo" title="' + planEsc(ej.titulo) + '">' + planEsc(ej.titulo) + '</div>'
                + '<button type="button" class="tarea-lapiz" title="Cambiar el título solo en esta sesión" onclick="event.stopPropagation(); editarTituloSesion(' + a + ')">✏️</button></div>'
                + '<div class="tarea-meta"><span>' + (meta.join(' · ') || '&nbsp;') + '</span></div>'
                + '<div class="tarea-tiempos">'
                + '<button type="button" class="tarea-ritmo" title="Cambiar series y minutos" aria-expanded="' + abierta + '" onclick="event.stopPropagation(); planRitmoAbrir(' + a + ')">'
                + '<span class="tarea-bloques">' + bloques + '</span><span class="tarea-ritmo-txt">' + ritmoTxt + '</span></button>'
                + '<div class="tarea-total" title="Tiempo total de la tarea">' + p.total + ' min</div>'
                + '</div>'
                + '</div>'
                + '<div class="tarea-acciones">'
                + '<button type="button" class="eq" title="Montar equipos" onclick="event.stopPropagation(); eqAbrirModal(' + a + ')">Equipos' + (nEq ? ' ' + nEq : '') + '</button>'
                + '<button type="button" class="tarea-orden" title="Poner antes"' + (idx === 0 ? ' disabled' : '') + ' onclick="event.stopPropagation(); moverEjercicio(' + a + ', -1)">▲</button>'
                + '<button type="button" class="tarea-orden" title="Poner después"' + (idx === total - 1 ? ' disabled' : '') + ' onclick="event.stopPropagation(); moverEjercicio(' + a + ', 1)">▼</button>'
                + '<button type="button" class="quitar" title="Quitar de la sesión" onclick="event.stopPropagation(); quitarEjercicio(' + a + ')">Quitar</button>'
                + '</div>'
                + '</div>'
                + (abierta ? planRitmoPanel(ej, seccion, idx, p, libre) : '')
                + '</div>';
        }

        function renderizarSesion() {
            let duracionTotal = 0;
            planPausasLimpiar();
            
            ['previo', 'calentamiento', 'principal', 'enfriamiento', 'postcampo', 'porteros'].forEach(seccion => {
                const lista = document.getElementById(`lista-${seccion}`);
                const tiempo = document.getElementById(`tiempo-${seccion}`);
                
                if (!Array.isArray(sesion[seccion])) sesion[seccion] = [];
                if (!lista || !tiempo) return;
                const totalMin = sesion[seccion].reduce((sum, ej) => sum + tlcMinTarea(ej), 0);
                if (seccion !== 'porteros') duracionTotal += totalMin;
                tiempo.textContent = `${totalMin} min`;
                
                if (sesion[seccion].length === 0) {
                    lista.innerHTML = '<div class="tareas-grid">' + planBibBoton(seccion) + '</div>';
              } else {
                    const totalEnSeccion = sesion[seccion].length;
                    lista.innerHTML = '<div class="tareas-grid">' + sesion[seccion].map((ej, idx) => planTareaTarjeta(ej, seccion, idx, totalEnSeccion)).join('') + planBibBoton(seccion) + '</div>';
                }
            });
            
            document.getElementById('duracion-total').textContent = `${duracionTotal} min`;
            planBarraRender();
        }
        let bloqueLibreSeccion = null;
        function abrirModalBloqueLibre(seccion) {
            bloqueLibreSeccion = seccion;
            document.getElementById('bloque-libre-titulo').value = '';
            document.getElementById('bloque-libre-minutos').value = 15;
            document.getElementById('bloque-libre-notas').value = '';
            document.getElementById('modal-bloque-libre').style.display = 'flex';
        }
        function cerrarModalBloqueLibre() {
            document.getElementById('modal-bloque-libre').style.display = 'none';
        }
        function guardarBloqueLibre() {
            const titulo = document.getElementById('bloque-libre-titulo').value.trim();
            const minutos = parseInt(document.getElementById('bloque-libre-minutos').value) || 0;
            const notas = document.getElementById('bloque-libre-notas').value.trim();
            if (!titulo) { showToast('Pon un título al bloque (ej: Charla táctica)'); return; }
            if (!minutos || minutos < 1) { showToast('Indica los minutos del bloque'); return; }
            sesion[bloqueLibreSeccion].push({ tipo: 'libre', id: null, titulo: titulo, duracion: minutos, notas: notas, imagen: '', objetivo: '' });
            cerrarModalBloqueLibre();
            renderizarSesion();
        }

        function editarTituloSesion(seccion, idx) {
            const ej = sesion[seccion][idx];
            if (!ej) return;
            const nuevo = prompt('Título para esta sesión (el ejercicio del banco no cambia):', ej.titulo || '');
            if (nuevo === null) return;
            const limpio = nuevo.trim();
            if (!limpio) { showToast('El título no puede quedar vacío', 'warning'); return; }
            ej.titulo = limpio;
            renderizarSesion();
        }

        function quitarEjercicio(seccion, idx) {
            sesion[seccion].splice(idx, 1);
            renderizarSesion();
        }
        // ---- Recolocar una tarea arrastrándola (dentro de su mismo bloque) ----
        let planArrastre = null;
        function planTareaArrastra(ev) {
            const c = ev.currentTarget;
            planArrastre = { seccion: c.dataset.sec, idx: parseInt(c.dataset.idx) };
            try { ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', 'tarea'); } catch (e) {}
            setTimeout(function () { c.classList.add('arrastrando'); }, 0);
        }
        function planTareaLado(ev, c) {
            const r = c.getBoundingClientRect();
            return (ev.clientY - r.top) > r.height / 2 ? 1 : 0;   // las tareas van en filas: antes = arriba, despues = abajo
        }
        function planTareaSobre(ev) {
            const c = ev.currentTarget;
            if (!planArrastre || c.dataset.sec !== planArrastre.seccion) return;
            ev.preventDefault();
            try { ev.dataTransfer.dropEffect = 'move'; } catch (e) {}
            if (parseInt(c.dataset.idx) === planArrastre.idx) return;
            const despues = planTareaLado(ev, c);
            c.classList.toggle('soltar-antes', !despues);
            c.classList.toggle('soltar-despues', !!despues);
        }
        function planTareaSale(ev) {
            const c = ev.currentTarget;
            if (ev.relatedTarget && c.contains(ev.relatedTarget)) return;
            c.classList.remove('soltar-antes', 'soltar-despues');
        }
        function planTareaSuelta(ev) {
            const c = ev.currentTarget;
            if (!planArrastre || c.dataset.sec !== planArrastre.seccion) return;
            ev.preventDefault();
            const lista = sesion[planArrastre.seccion];
            const desde = planArrastre.idx;
            let hasta = parseInt(c.dataset.idx) + planTareaLado(ev, c);
            planArrastre = null;
            if (!Array.isArray(lista) || !lista[desde]) { renderizarSesion(); return; }
            if (hasta > desde) hasta--;
            if (hasta !== desde) {
                const mov = lista.splice(desde, 1)[0];
                lista.splice(hasta, 0, mov);
            }
            renderizarSesion();
        }
        function planTareaFin() {
            planArrastre = null;
            document.querySelectorAll('.tarea-card.arrastrando, .tarea-card.soltar-antes, .tarea-card.soltar-despues').forEach(function (c) {
                c.classList.remove('arrastrando', 'soltar-antes', 'soltar-despues');
            });
        }
        function moverEjercicio(seccion, idx, direccion) {
            const nuevoIdx = idx + direccion;
            if (nuevoIdx < 0 || nuevoIdx >= sesion[seccion].length) return;
            const tmp = sesion[seccion][idx];
            sesion[seccion][idx] = sesion[seccion][nuevoIdx];
            sesion[seccion][nuevoIdx] = tmp;
            renderizarSesion();
        }
        
       function limpiarSesion() {
            if (typeof scCargarModelo === 'function') { scCargarModelo(); }
            if (typeof scReset === 'function') { scReset(); }
            sesionEditandoId = null;
            const ahora = new Date();
const fechaHoy = ahora.getFullYear() + '-' + String(ahora.getMonth() + 1).padStart(2, '0') + '-' + String(ahora.getDate()).padStart(2, '0');
sesion = { nombre: '', fecha: fechaHoy, previo: [], calentamiento: [], principal: [], enfriamiento: [], postcampo: [], porteros: [] };
            document.getElementById('sesion-nombre').value = '';
            document.getElementById('sesion-fecha').value = sesion.fecha;
            document.getElementById('sesion-hora').value = '';
            document.getElementById('sesion-microciclo').value = '';
            document.getElementById('sesion-md').value = '';
            document.getElementById('sesion-jugadores').value = '';
            document.getElementById('sesion-categoria').value = '';
            document.getElementById('sesion-objetivo').value = '';
            document.getElementById('sesion-material').value = '';
            document.getElementById('sesion-notas').value = '';
            document.getElementById('sesion-rpe').value = '';
            renderizarSesion();
            jugadoresSeleccionados = [];
            renderizarJugadoresSesion();
        }
        
        async function guardarSesion(sinCierre) {
            const nombre = document.getElementById('sesion-nombre').value.trim();
            const fecha = document.getElementById('sesion-fecha').value;
            const hora = document.getElementById('sesion-hora').value;
            const microciclo = document.getElementById('sesion-microciclo').value.trim();
            const md = document.getElementById('sesion-md').value.trim();
            const jugadores = document.getElementById('sesion-jugadores').value;
            const equipo = document.getElementById('sesion-categoria').value.trim();
            const objetivo = document.getElementById('sesion-objetivo').value.trim();
            const material = document.getElementById('sesion-material').value.trim();
            const notas = document.getElementById('sesion-notas').value.trim();
            
            if (!nombre) {
                showToast('El nombre de la sesión es obligatorio');
                return;
            }
            
            try {
                const selEquipoSesion = document.getElementById('sesion-equipo');
                const datosGuardar = {
                    club_id: clubId,
                    season_id: seasonId,
                    team_id: (selEquipoSesion && selEquipoSesion.value) ? selEquipoSesion.value : ((typeof cmState !== 'undefined' && cmState.activo && cmState.equipoSeleccionado) ? cmState.equipoSeleccionado.id : null),
                    name: nombre,
                    session_date: fecha,
                    session_time: hora || null,
                    microciclo: microciclo || null,
                    match_day: md || null,
                    num_players: (typeof jugadoresSeleccionados !== 'undefined' && jugadoresSeleccionados.length) ? jugadoresSeleccionados.length : (jugadores ? parseInt(jugadores) : null),
                    team_category: equipo || null,
                    objective: objetivo || null,
                    materials: material || null,
                   notes: notas || null,
                    rpe: document.getElementById('sesion-rpe').value ? parseFloat(document.getElementById('sesion-rpe').value) : null,
                     warm_up: sesion.calentamiento,
                    main_part: sesion.principal,
                    cool_down: sesion.enfriamiento,
                    pre_field_work: sesion.previo,
                    post_field_work: sesion.postcampo,
                    gk_work: sesion.porteros,
                    players: obtenerJugadoresParaGuardar(),
                    fase: (typeof window._scFase !== 'undefined' ? window._scFase : null)
                };
                
                let sesionId;
                
                if (sesionEditandoId) {
                    // Actualizar sesión existente
                    const { error } = await supabaseClient
                        .from('training_sessions')
                        .update(datosGuardar)
                        .eq('id', sesionEditandoId);
                    
                    if (error) throw error;
                    sesionId = sesionEditandoId;
                } else {
                    // Crear nueva sesión
                    const { data: sesionCreada, error } = await supabaseClient
                        .from('training_sessions')
                        .insert(datosGuardar)
                        .select('id')
                        .single();
                    
                    if (error) throw error;
                    sesionId = sesionCreada?.id;
                }

// Solo crear asistencia automática al crear sesión NUEVA (no al editar)
if (!sesionEditandoId) {
    const jugadoresParaAsistencia = obtenerJugadoresParaGuardar();
    if (jugadoresParaAsistencia.length > 0 && sesionId) {
        const registrosAsistencia = jugadoresParaAsistencia.map(j => ({
            sesion_id: sesionId,
            jugador_id: j.player_id,
            asistio: true,
            motivo_ausencia: null,
            peso: null,
            wellness: null,
            estado_muscular: null,
            notas: null
        }));
        
        await supabaseClient
            .from('asistencia_sesiones')
            .insert(registrosAsistencia);
    }
}

if (typeof scGuardarConceptos === 'function') { await scGuardarConceptos(sesionId, !!sesionEditandoId); }
                showToast(sesionEditandoId ? 'Sesión actualizada correctamente' : 'Sesión guardada correctamente');
                const eraNueva = !sesionEditandoId;
                sesionEditandoId = sesionId; // Permanecer en la sesión tras guardar (Nueva Sesion = empezar de cero)
                if (eraNueva && !sinCierre && sesionId && typeof sesCierreAbrir === 'function') sesCierreAbrir(sesionId, true);
                return true;
                
            } catch (error) {
                showToast('Error al guardar: ' + error.message);
            }
        }
        
        // ========== ACCESOS RAPIDOS DESDE EL EDITOR ==========
        // Guarda la sesion y abre la vista pedida sin pasar por Mis Sesiones
        async function accionRapidaSesion(accion) {
            if (accion === 'porteros' && (!sesion.porteros || sesion.porteros.length === 0)) {
                showToast('Esta sesión no tiene trabajo de porteros');
                return;
            }
            const guardada = await guardarSesion(true);
            if (!guardada || !sesionEditandoId) return;
            const id = sesionEditandoId;
            if (accion === 'vestuario') abrirModoVestuario(id);
            else if (accion === 'asistencia') abrirModalAsistenciaSesion(id);
            else if (accion === 'pdf') abrirModalPDFSesion(id);
            else if (accion === 'porteros') exportarSesionPDF(id, true, false, true);
        }

        // ========== PLANIFICADOR: MIS SESIONES ==========
        async function cargarMisSesiones() {
            const lista = document.getElementById('lista-mis-sesiones');
            lista.innerHTML = '<div class="loading">Cargando sesiones...</div>';
            
            try {
                const fechaDesde = document.getElementById('filtro-sesion-desde').value;
                const fechaHasta = document.getElementById('filtro-sesion-hasta').value;
                
                let query = supabaseClient
                    .from('training_sessions_lista')
                    .select('*')
                    .eq('club_id', clubId);
                
                if (fechaDesde) query = query.gte('session_date', fechaDesde);
                if (fechaHasta) query = query.lte('session_date', fechaHasta);
                
                query = query.order('session_date', { ascending: false });
                
                const { data, error } = await query;
                
                if (error) throw error;
                
                if (!data || data.length === 0) {
                    lista.innerHTML = '<div class="empty-state"><h3>No hay sesiones guardadas</h3><p>Crea tu primera sesión de entrenamiento</p></div>';
                    return;
                }
                
                lista.innerHTML = data.map(s => {
                    const cal = s.warm_up || [];
                    const pri = s.main_part || [];
                    const enf = s.cool_down || [];
                    const pre = s.pre_field_work || [];
                    const post = s.post_field_work || [];
                    const gk = s.gk_work || [];
                    const tGk = gk.reduce((sum, ej) => sum + tlcMinTarea(ej), 0);
                    const tPre = pre.reduce((sum, ej) => sum + tlcMinTarea(ej), 0);
                    const tPost = post.reduce((sum, ej) => sum + tlcMinTarea(ej), 0);
                    
                    const tCal = cal.reduce((sum, ej) => sum + tlcMinTarea(ej), 0);
                    const tPri = pri.reduce((sum, ej) => sum + tlcMinTarea(ej), 0);
                    const tEnf = enf.reduce((sum, ej) => sum + tlcMinTarea(ej), 0);
                    const tTotal = tCal + tPri + tEnf + tPre + tPost;
                    const totalEj = pre.length + cal.length + pri.length + enf.length + post.length;
                    
                    const fechaObj = new Date(s.session_date + 'T12:00:00');
                    const diaSemana = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'][fechaObj.getDay()];
                    const diaNum = fechaObj.getDate();
                    const mesCorto = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'][fechaObj.getMonth()];
                    const anio = fechaObj.getFullYear();
                    const hora = s.session_time ? s.session_time.slice(0, 5) : '';
                    
                    const microciclo = s.microciclo || '';
                    const md = s.match_day || '';
                    const equipo = s.team_category || '';
                    const objetivo = s.objective || '';
                    const numJugadores = s.num_players || (s.players ? s.players.length : 0);
                    
                    // Tags info
                    let tagsHTML = '';
                    if (microciclo) tagsHTML += `<span class="sc-tag micro">${microciclo}</span>`;
                    if (md) tagsHTML += `<span class="sc-tag md">${md}</span>`;
                    if (equipo) tagsHTML += `<span class="sc-tag equipo">${equipo}</span>`;
                    
                    return `
                        <div class="sc-card">
                            <div class="sc-date-strip">
                                <div class="sc-date-day">${diaSemana}</div>
                                <div class="sc-date-num">${diaNum}</div>
                                <div class="sc-date-month">${mesCorto} ${anio}</div>
                                ${hora ? `<div class="sc-date-time">⏱ ${hora}</div>` : ''}
                            </div>
                            <div class="sc-body">
                                <div class="sc-top-row">
                                    <h3 class="sc-title">${s.name}</h3>
                                    <div class="sc-total-badge">${tTotal} min</div>
                                </div>
                                ${tagsHTML ? `<div class="sc-tags">${tagsHTML}</div>` : ''}
                                ${objetivo ? `<div class="sc-objetivo"><span class="sc-obj-label">Objetivo:</span> ${objetivo}</div>` : ''}
                                <div class="sc-phases">
                                    ${pre.length ? `
                                    <div class="sc-phase" style="border-left-color:#8b5cf6;">
                                        <div class="sc-phase-bar" style="background:#8b5cf6;"></div>
                                        <div class="sc-phase-info">
                                            <span class="sc-phase-name">Trabajo previo</span>
                                            <span class="sc-phase-data"><strong>${pre.length}</strong> ej · ${tPre} min</span>
                                        </div>
                                    </div>` : ''}
                                    <div class="sc-phase warm">
                                        <div class="sc-phase-bar"></div>
                                        <div class="sc-phase-info">
                                            <span class="sc-phase-name">Calentamiento</span>
                                            <span class="sc-phase-data"><strong>${cal.length}</strong> ej · ${tCal} min</span>
                                        </div>
                                    </div>
                                    <div class="sc-phase main">
                                        <div class="sc-phase-bar"></div>
                                        <div class="sc-phase-info">
                                            <span class="sc-phase-name">Parte Principal</span>
                                            <span class="sc-phase-data"><strong>${pri.length}</strong> ej · ${tPri} min</span>
                                        </div>
                                    </div>
                                    <div class="sc-phase cool">
                                        <div class="sc-phase-bar"></div>
                                        <div class="sc-phase-info">
                                            <span class="sc-phase-name">Parte Final</span>
                                            <span class="sc-phase-data"><strong>${enf.length}</strong> ej · ${tEnf} min</span>
                                        </div>
                                    </div>
                                    ${gk.length ? `
                                    <div class="sc-phase" style="border-left-color:#0e7490;">
                                        <div class="sc-phase-bar" style="background:#0e7490;"></div>
                                        <div class="sc-phase-info">
                                            <span class="sc-phase-name">🧤 Porteros</span>
                                            <span class="sc-phase-data"><strong>${gk.length}</strong> ej · ${tGk} min</span>
                                        </div>
                                    </div>` : ''}
                                    ${post.length ? `
                                    <div class="sc-phase" style="border-left-color:#64748b;">
                                        <div class="sc-phase-bar" style="background:#64748b;"></div>
                                        <div class="sc-phase-info">
                                            <span class="sc-phase-name">Trabajo post-campo</span>
                                            <span class="sc-phase-data"><strong>${post.length}</strong> ej · ${tPost} min</span>
                                        </div>
                                    </div>` : ''}
                                </div>
                                <div class="sc-footer">
                                    <div class="sc-stats">
                                        <span class="sc-stat">🏋️ ${totalEj} ejercicios</span>
                                        ${numJugadores ? `<span class="sc-stat">👥 ${numJugadores} jugadores</span>` : ''}
                                    </div>
                                    <div class="sc-actions">
                                        <button class="sc-btn" style="background:#1e1b4b;" onclick="abrirModoVestuario('${s.id}')" title="Modo vestuario (presentación)">📽️</button>
                                        <button class="sc-btn" style="background:#7c2d12;" onclick="abrirMontajesSesion('${s.id}')" title="Montajes de campo">🏟️</button>
                                        <button class="sc-btn sc-btn-cargar" onclick="cargarSesionEnEditor('${s.id}')" title="Cargar">✏️</button>
                                        <button class="sc-btn sc-btn-asistencia" onclick="abrirModalAsistenciaSesion('${s.id}')" title="Asistencia">📋</button>
                                        <button class="sc-btn sc-btn-pdf" onclick="abrirModalPDFSesion('${s.id}')" title="PDF y compartir">📄</button>
                                        ${gk.length ? `<button class="sc-btn" style="background:#0e7490;" onclick="exportarSesionPDF('${s.id}', true, false, true)" title="PDF porteros">🧤</button>` : ''}
                                        <button class="sc-btn sc-btn-eliminar" onclick="eliminarSesion('${s.id}')" title="Eliminar">🗑️</button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    `;
                }).join('');
                
            } catch (error) {
                lista.innerHTML = '<p style="color:red;">Error al cargar</p>';
            }
        }
        
        function limpiarFiltroSesiones() {
            document.getElementById('filtro-sesion-desde').value = '';
            document.getElementById('filtro-sesion-hasta').value = '';
            cargarMisSesiones();
        }
        
        async function cargarSesionEnEditor(id) {
            try {
                const { data } = await supabaseClient
                    .from('training_sessions')
                    .select('*')
                    .eq('id', id)
                    .single();
                
                sesionEditandoId = id;
                if (typeof scCargarModelo === 'function') { await scCargarModelo(); }
                if (typeof scSetFase === 'function') { scSetFase(data.fase || null); }
                if (typeof scCargarConceptosDeSesion === 'function') { await scCargarConceptosDeSesion(id); }
                
                sesion = {
                    nombre: data.name,
                    fecha: data.session_date,
                    previo: data.pre_field_work || [],
                    calentamiento: data.warm_up || [],
                    principal: data.main_part || [],
                    enfriamiento: data.cool_down || [],
                    postcampo: data.post_field_work || [],
                    porteros: data.gk_work || []
                };
                
                // Campos principales
                document.getElementById('sesion-nombre').value = data.name || '';
                document.getElementById('sesion-fecha').value = data.session_date || '';
                document.getElementById('sesion-hora').value = data.session_time || '';
                document.getElementById('sesion-microciclo').value = data.microciclo || '';
                document.getElementById('sesion-md').value = data.match_day || '';
                document.getElementById('sesion-jugadores').value = data.num_players || '';
                document.getElementById('sesion-categoria').value = data.team_category || '';
                document.getElementById('sesion-objetivo').value = data.objective || '';
                document.getElementById('sesion-material').value = data.materials || '';
                if (document.getElementById('sesion-equipo')) document.getElementById('sesion-equipo').value = data.team_id || ((typeof cmState !== 'undefined' && cmState.activo && cmState.equipoSeleccionado) ? cmState.equipoSeleccionado.id : '');
              document.getElementById('sesion-notas').value = data.notes || '';
                document.getElementById('sesion-rpe').value = data.rpe || '';
                
                // Cargar jugadores seleccionados
                if (data.players && Array.isArray(data.players)) {
                    jugadoresSeleccionados = data.players.map(j => j.id || j);
                    gpsAsignaciones = {};
                    data.players.forEach(function(j) { if (j && j.id && j.gps) gpsAsignaciones[j.id] = j.gps; });
                    renderizarJugadoresSesion();
                }
                
                renderizarSesion();
                
                // Cambiar a pestaña crear
                document.querySelector('.planificador-subtabs .sub-tab').click();
                
            } catch (error) {
                console.error('Error al cargar sesión:', error);
                showToast('Error al cargar sesión');
            }
        }
        
        async function eliminarSesion(id) {
            if (!await showConfirm('¿Eliminar esta sesión?')) return;
            
            await supabaseClient.from('training_sessions').delete().eq('id', id);
            cargarMisSesiones();
        }
        let sesionPDFId = null;

function abrirModalPDFSesion(id) {
    if (typeof sesCierreAbrir === 'function') { sesCierreAbrir(id, false); return; }
    sesionPDFId = id;
    document.getElementById('modal-pdf-sesion').style.display = 'flex';
}

function cerrarModalPDFSesion(event) {
    if (!event || event.target.classList.contains('modal-overlay')) {
        document.getElementById('modal-pdf-sesion').style.display = 'none';
    }
}

function descargarPDFSesion(conTitulos) {
    const hojaPorEjercicio = document.getElementById('pdf-hoja-por-ejercicio') ? document.getElementById('pdf-hoja-por-ejercicio').checked : false;
    cerrarModalPDFSesion();
    exportarSesionPDF(sesionPDFId, conTitulos, hojaPorEjercicio);
}
// Jugadores de la plantilla que NO estan seleccionados en la sesion: salen en los PDF como "no aptos para entrenar".
// Misma plantilla que la rejilla de "Mi Sesion" (equipo del selector, sin los dados de baja en la fecha de la sesion).
async function planNoAptosSesion(s) {
    try {
        if (!s || !s.season_id || !Array.isArray(s.players) || !s.players.length) return [];
        let q = supabaseClient.from('season_players').select('id, player_id, shirt_number, players(name, position, status, fecha_baja)').eq('season_id', s.season_id);
        if (typeof cmAplicarFiltroEquipo === 'function') q = cmAplicarFiltroEquipo(q);
        else if (s.team_id) q = q.or('team_id.eq.' + s.team_id + ',team_id.is.null');
        const { data, error } = await q.order('shirt_number');
        if (error || !data) return [];
        const sel = {};
        s.players.forEach(function (j) { if (!j) return; if (j.id) sel['s' + j.id] = true; if (j.player_id) sel['p' + j.player_id] = true; });
        const f = s.session_date || new Date().toISOString().slice(0, 10);
        return data.filter(function (sp) {
            const p = sp.players || {};
            if (!p.name) return false;
            if (p.status === 'baja' && p.fecha_baja && f >= p.fecha_baja) return false;
            return !sel['s' + sp.id] && !sel['p' + sp.player_id];
        }).map(function (sp) { return { name: sp.players.name, shirt_number: sp.shirt_number, position: sp.players.position || null }; })
          .sort(function (a, b) { return (parseInt(a.shirt_number) || 999) - (parseInt(b.shirt_number) || 999); });
    } catch (e) { console.warn('No aptos de la sesión:', e); return []; }
}
async function exportarSesionPDF(id, conTitulos = true, hojaPorEjercicio = false, soloPorteros = false) {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF();
            
            const { data: s } = await supabaseClient.from('training_sessions').select('*').eq('id', id).single();
            const { data: club } = await supabaseClient.from('clubs').select('name, logo_url').eq('id', clubId).single();
            
            const fecha = new Date(s.session_date + 'T12:00:00').toLocaleDateString('es-ES');
            const hora = s.session_time ? s.session_time.substring(0, 5) : '';
            
            // Funcion para limpiar texto
            function limpiarTexto(texto) {
                if (!texto) return '';
                return texto
                    .replace(/<[^>]*>/g, '')
                    .replace(/[\u{1F300}-\u{1F9FF}]/gu, '')
                    .replace(/[\u{2600}-\u{26FF}]/gu, '')
                    .replace(/[\u{2700}-\u{27BF}]/gu, '')
                    .replace(/[\u{FE00}-\u{FE0F}]/gu, '')
                    .replace(/[\u{1F000}-\u{1F02F}]/gu, '')
                    .replace(/[^\x00-\x7F\xA0-\xFF\u0100-\u017F]/g, '')
                    .replace(/\s+/g, ' ')
                    .trim();
            }
            
            // Calcular duracion total
            const duracionTotal = (s.warm_up || []).reduce((sum, e) => sum + tlcMinTarea(e), 0) +
                                  (s.main_part || []).reduce((sum, e) => sum + tlcMinTarea(e), 0) +
                                  (s.cool_down || []).reduce((sum, e) => sum + tlcMinTarea(e), 0) +
                                  (s.pre_field_work || []).reduce((sum, e) => sum + tlcMinTarea(e), 0) +
                                  (s.post_field_work || []).reduce((sum, e) => sum + tlcMinTarea(e), 0);
            
            // ===== HEADER =====
            doc.setFillColor(0, 51, 102);
            doc.rect(0, 0, 210, 28, 'F');
            
            // Escudo del club (si existe)
            let tituloX = 10;
            if (club && club.logo_url) {
                try {
                    doc.addImage(club.logo_url, 'PNG', 8, 3, 22, 22);
                    tituloX = 35;
                } catch (e) {
                    console.log('No se pudo cargar el escudo');
                }
            }
            
            // Titulo sesion
            doc.setTextColor(255, 255, 255);
            doc.setFontSize(16);
            doc.setFont('helvetica', 'bold');
            doc.text(s.name.toUpperCase() + (soloPorteros ? ' - PORTEROS' : ''), tituloX, 10);
            
            // Nombre del club
            if (club && club.name) {
                doc.setFontSize(9);
                doc.setFont('helvetica', 'normal');
                doc.text(club.name, tituloX, 16);
            }
            
            // Info en header (fila)
            doc.setFontSize(8);
            doc.setFont('helvetica', 'normal');
            
            const headerInfo = [];
            headerInfo.push(`Fecha: ${fecha}`);
            if (hora) headerInfo.push(`Hora: ${hora}`);
            if (s.microciclo) headerInfo.push(`Microciclo: ${s.microciclo}`);
            if (s.match_day) headerInfo.push(`MD: ${s.match_day}`);
            if (s.num_players) headerInfo.push(`Jugadores: ${s.num_players}`);
            if (s.team_category) headerInfo.push(`Equipo: ${s.team_category}`);
            headerInfo.push('Duración: ' + (soloPorteros ? (s.gk_work || []).reduce((sum, e) => sum + tlcMinTarea(e), 0) : duracionTotal) + ' min');
            
            doc.text(headerInfo.join('   |   '), tituloX, 24);
            
            // Linea amarilla decorativa
            doc.setFillColor(255, 204, 0);
            doc.rect(0, 28, 210, 2, 'F');
            
            let y = 35;
            
            // ===== Jugadores aptos para entrenar =====
         // ===== Jugadores aptos para entrenar =====
if (s.players && s.players.length > 0) {
    s.players.forEach(j => { j._posCode = planPosCodigo(j.position); });
    const hayPosiciones = s.players.some(j => j._posCode);

    if (!hayPosiciones) {
        // Sesiones antiguas sin posicion guardada: formato plano
        const nombresJugadores = s.players.map(j => `${j.shirt_number || '?'}.${j.name}`).join('  |  ');
        const jugadoresLines = doc.splitTextToSize(nombresJugadores, 155);
        const alturaBloque = 10 + (jugadoresLines.length * 4);

        doc.setFillColor(240, 240, 240);
        doc.rect(10, y, 190, alturaBloque, 'F');

        doc.setFontSize(8);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(0, 51, 102);
        doc.text('CONVOCADOS:', 12, y + 5);

        doc.setFont('helvetica', 'normal');
        doc.setTextColor(50, 50, 50);
        doc.setFontSize(7);

        jugadoresLines.forEach((linea, idx) => {
            doc.text(linea, 38, y + 5 + (idx * 4));
        });

        y += alturaBloque + 4;
    } else {
        // Agrupar convocados por linea (posicion general)
        const gruposPDF = [
            { nombre: 'PORTERIA', codigos: ['POR'] },
            { nombre: 'DEFENSA', codigos: ['LD','LI','CAD','CAI','DCD','DCC','DCI'] },
            { nombre: 'CENTRO CAMPO', codigos: ['PIV','MCD','MC','MCI','MD','MI','ID','II','MP'] },
            { nombre: 'ATAQUE', codigos: ['ED','EI','DC'] }
        ];
        const filasPDF = [];
        const usadosPDF = {};
        gruposPDF.forEach(g => {
            const jugs = s.players.filter(j => j._posCode && g.codigos.indexOf(j._posCode) > -1);
            jugs.sort((a, b) => {
                const pa = g.codigos.indexOf(a._posCode);
                const pb = g.codigos.indexOf(b._posCode);
                if (pa !== pb) return pa - pb;
                return (parseInt(a.shirt_number) || 999) - (parseInt(b.shirt_number) || 999);
            });
            jugs.forEach(j => { usadosPDF[j.id] = true; });
            if (jugs.length > 0) {
                const texto = jugs.map(j => `${j.shirt_number || '?'}.${j.name}`).join('  |  ');
                filasPDF.push({ titulo: g.nombre + ' (' + jugs.length + ')', lineas: doc.splitTextToSize(texto, 126) });
            }
        });
        const sinPosPDF = s.players.filter(j => !usadosPDF[j.id]);
        if (sinPosPDF.length > 0) {
            const texto = sinPosPDF.map(j => `${j.shirt_number || '?'}.${j.name}`).join('  |  ');
            filasPDF.push({ titulo: 'SIN POSICIÓN (' + sinPosPDF.length + ')', lineas: doc.splitTextToSize(texto, 126) });
        }
        // Linea de total: "2 porteros + 19 de campo = 21"
        const nPorteros = s.players.filter(j => j._posCode === 'POR').length;
        const nCampo = s.players.length - nPorteros;
        filasPDF.push({ titulo: 'TOTAL', lineas: [nPorteros + (nPorteros === 1 ? ' portero' : ' porteros') + ' + ' + nCampo + ' de campo = ' + s.players.length + ' jugadores'] });

        const totalLineas = filasPDF.reduce((sum, f) => sum + f.lineas.length, 0);
        const alturaBloque = 8 + (totalLineas * 4);

        doc.setFillColor(240, 240, 240);
        doc.rect(10, y, 190, alturaBloque, 'F');

        doc.setFontSize(8);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(0, 51, 102);
        doc.text('CONVOCADOS:', 12, y + 5);

        doc.setFontSize(7);
        let yLinea = y + 5;
        filasPDF.forEach(f => {
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(0, 51, 102);
            doc.text(f.titulo + ':', 40, yLinea);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(50, 50, 50);
            f.lineas.forEach(linea => {
                doc.text(linea, 68, yLinea);
                yLinea += 4;
            });
        });

        y += alturaBloque + 4;
    }
}
            
            // ===== No aptos para entrenar (jugadores de la plantilla sin seleccionar) =====
            const noAptosPDF = await planNoAptosSesion(s);
            if (noAptosPDF.length) {
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(7);
                const lineasNA = doc.splitTextToSize(noAptosPDF.map(j => `${j.shirt_number || '?'}.${j.name}`).join('  |  '), 126);
                const altoNA = 6 + lineasNA.length * 4;
                doc.setFillColor(254, 242, 242);
                doc.rect(10, y, 190, altoNA, 'F');
                doc.setFontSize(8);
                doc.setFont('helvetica', 'bold');
                doc.setTextColor(185, 28, 28);
                doc.text('NO APTOS PARA ENTRENAR (' + noAptosPDF.length + '):', 12, y + 5);
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(7);
                doc.setTextColor(50, 50, 50);
                lineasNA.forEach((linea, idx) => { doc.text(linea, 68, y + 5 + idx * 4); });
                y += altoNA + 4;
            }

            y += 3;
            
            // ===== OBJETIVO GENERAL =====
            if (s.objective) {
                doc.setFillColor(240, 240, 240);
                doc.rect(10, y - 4, 190, 12, 'F');
                doc.setFontSize(9);
                doc.setFont('helvetica', 'bold');
                doc.setTextColor(0, 51, 102);
                doc.text('OBJETIVO:', 12, y + 2);
                doc.setFont('helvetica', 'normal');
                doc.setTextColor(50, 50, 50);
                const objText = doc.splitTextToSize(limpiarTexto(s.objective), 150);
                doc.text(objText[0], 35, y + 2);
                y += 14;
            }
            
            // ===== MATERIAL =====
            if (s.materials) {
                doc.setFontSize(8);
                doc.setFont('helvetica', 'bold');
                doc.setTextColor(100, 100, 100);
                doc.text('Material: ', 10, y);
                doc.setFont('helvetica', 'normal');
                doc.text(limpiarTexto(s.materials), 28, y);
                y += 8;
            }
            
            // ===== SECCIONES =====
            const secciones = [
                { nombre: 'TRABAJO PREVIO A CAMPO', datos: s.pre_field_work || [], color: [139, 92, 246] },
                { nombre: 'CALENTAMIENTO', datos: s.warm_up || [], color: [255, 153, 0] },
                { nombre: 'PARTE PRINCIPAL', datos: s.main_part || [], color: [0, 102, 204] },
                { nombre: 'PARTE FINAL', datos: s.cool_down || [], color: [0, 153, 76] },
                { nombre: 'TRABAJO POST-CAMPO', datos: s.post_field_work || [], color: [100, 116, 139] }
            ];
            
            if (soloPorteros) secciones.splice(0, secciones.length, { nombre: 'TRABAJO DE PORTEROS', datos: s.gk_work || [], color: [14, 116, 144] });
            // Recuperar miniaturas de ejercicios propios que se guardaron sin imagen
            for (const sec of secciones) {
                for (const ej of sec.datos) {
                    if ((!ej.imagen || ej.imagen.indexOf('data:') !== 0) && typeof ej.id === 'string' && ej.id.indexOf('-') > 0) {
                        try {
                            const resEj = await supabaseClient.from('custom_exercises').select('thumbnail_svg').eq('id', ej.id).single();
                            if (resEj.data && resEj.data.thumbnail_svg) {
                                if (resEj.data.thumbnail_svg.indexOf('data:') === 0) {
                                    ej.imagen = resEj.data.thumbnail_svg;
                                } else {
                                    ej.imagen = await ejSvgToPng(resEj.data.thumbnail_svg);
                                }
                            }
                        } catch(e) { /* sin miniatura, se deja vacío */ }
                    }
                }
            }
            
            for (const sec of secciones) {
                if (sec.datos.length > 0) {
                    const tiempoSeccion = sec.datos.reduce((sum, e) => sum + tlcMinTarea(e), 0);
                    
                    // En modo "hoja por ejercicio": la primera seccion con ejercicios va en la portada,
                    // y cada seccion siguiente empieza en pagina nueva junto a su primer ejercicio
                    if (hojaPorEjercicio && secciones.findIndex(x => x.datos.length > 0) !== secciones.indexOf(sec)) {
                        doc.addPage();
                        y = 20;
                    } else if (y > 260) {
                        doc.addPage();
                        y = 20;
                    }
                    
                    // Header seccion
                    doc.setFillColor(...sec.color);
                    doc.rect(10, y, 190, 8, 'F');
                    doc.setTextColor(255, 255, 255);
                    doc.setFontSize(10);
                    doc.setFont('helvetica', 'bold');
                    doc.text(sec.nombre, 12, y + 6);
                    doc.text(tiempoSeccion + ' min', 195, y + 6, { align: 'right' });
                    y += 12;
                    
                    // Ejercicios de la seccion
                    for (let i = 0; i < sec.datos.length; i++) {
                        const ej = sec.datos[i];

                        if (ej.tipo === 'libre') {
                            if (hojaPorEjercicio && i > 0) { doc.addPage(); y = 20; }
                            const notasLineas = ej.notas ? doc.splitTextToSize(limpiarTexto(ej.notas), 180) : [];
                            const alturaBloque = 14 + notasLineas.length * 4;
                            if (y + alturaBloque > 280) { doc.addPage(); y = 20; }
                            doc.setFillColor(237, 233, 254);
                            doc.rect(10, y, 190, 7, 'F');
                            doc.setTextColor(76, 29, 149);
                            doc.setFontSize(9);
                            doc.setFont('helvetica', 'bold');
                            doc.text(`${i + 1}. ${ej.titulo}`, 12, y + 5);
                            doc.setFont('helvetica', 'normal');
                            doc.text(planTareaTiempo(ej), 195, y + 5, { align: 'right' });
                            y += 10;
                            if (notasLineas.length) {
                                doc.setFontSize(8);
                                doc.setTextColor(60, 60, 60);
                                doc.text(notasLineas, 12, y + 3);
                                y += notasLineas.length * 4 + 3;
                            }
                            y += 3;
                            continue;
                        }

                        const alturaEjercicio = 45;
                        
                        // Modo "una hoja por ejercicio": salto de pagina solo ENTRE ejercicios
                        // (el primer ejercicio de cada seccion va pegado a su encabezado)
                        if (hojaPorEjercicio && i > 0) {
                            doc.addPage();
                            y = 20;
                        }
                        
                  
                        
                        // Verificar espacio, nueva pagina si necesario
                        if (y + alturaEjercicio > 280) {
                            doc.addPage();
                            y = 20;
                        }
                        
                        // Fila del titulo
                        doc.setFillColor(245, 245, 245);
                        doc.rect(10, y, 190, 7, 'F');
                        doc.setTextColor(0, 0, 0);
                        doc.setFontSize(9);
                        doc.setFont('helvetica', 'bold');
                        doc.text(conTitulos ? `${i + 1}. ${ej.titulo}` : `Ejercicio ${i + 1}`, 12, y + 5);
                        doc.setFont('helvetica', 'normal');
                        doc.setTextColor(100, 100, 100);
                        doc.text(planTareaTiempo(ej), 195, y + 5, { align: 'right' });
                        y += 9;
                        
                        const contenidoY = y;
                        
                        // === COLUMNA 1: IMAGEN (izquierda) ===
                        const imgX = 10;
                        const imgWidth = 55;
                        const imgHeight = 35;
                        
                        if (ej.imagen) {
                            try {
                                doc.addImage(ej.imagen, 'JPEG', imgX, contenidoY, imgWidth, imgHeight);
                            } catch (e) {
                                doc.setDrawColor(200, 200, 200);
                                doc.rect(imgX, contenidoY, imgWidth, imgHeight);
                                doc.setFontSize(7);
                                doc.setTextColor(150, 150, 150);
                                doc.text('Sin imagen', imgX + 18, contenidoY + 18);
                            }
                        } else {
                            doc.setDrawColor(200, 200, 200);
                            doc.rect(imgX, contenidoY, imgWidth, imgHeight);
                            doc.setFontSize(7);
                            doc.setTextColor(150, 150, 150);
                            doc.text('Sin imagen', imgX + 18, contenidoY + 18);
                        }
                        
                        // === COLUMNA 2: DESCRIPCION (centro) ===
                        const descX = 70;
                        const descWidth = 65;
                        
                        doc.setDrawColor(230, 230, 230);
                        doc.rect(descX, contenidoY, descWidth, imgHeight);
                        
                        if (ej.objetivo) {
                            doc.setFontSize(7);
                            doc.setTextColor(60, 60, 60);
                            const objetivoLimpio = limpiarTexto(ej.objetivo);
                            const objetivoLines = doc.splitTextToSize(objetivoLimpio, descWidth - 4);
                            const lineasMostrar = objetivoLines.slice(0, 8);
                            doc.text(lineasMostrar, descX + 2, contenidoY + 4);
                        } else {
                            doc.setFontSize(7);
                            doc.setTextColor(180, 180, 180);
                            doc.text('Sin descripción', descX + 15, contenidoY + 18);
                        }
                        
                        // === COLUMNA 3: NOTAS ENTRENADOR (derecha) ===
                        const notasX = 140;
                        const notasWidth = 60;
                        
                        doc.setDrawColor(230, 230, 230);
                        doc.rect(notasX, contenidoY, notasWidth, imgHeight);
                        
                        // Titulo "Notas"
                        doc.setFontSize(7);
                        doc.setFont('helvetica', 'bold');
                        doc.setTextColor(150, 150, 150);
                        doc.text('Notas:', notasX + 2, contenidoY + 4);
                        doc.setFont('helvetica', 'normal');
                        
                        // Lineas para escribir
                        doc.setDrawColor(220, 220, 220);
                        for (let lineY = contenidoY + 10; lineY < contenidoY + imgHeight - 2; lineY += 6) {
                            doc.line(notasX + 2, lineY, notasX + notasWidth - 2, lineY);
                        }
                        
                        y = contenidoY + imgHeight + 5;
                        
                        // Dibujar los equipos del ejercicio (si los tiene)
                        if (ej.equipos && typeof eqDibujarEquiposPDF === 'function') {
                            y = eqDibujarEquiposPDF(doc, ej, s.players || [], y, hojaPorEjercicio);
                        }
                    }
                    
                    y += 5;
                }
            }
            
            // ===== NOTAS GENERALES =====
            if (s.notes) {
                if (y > 250) {
                    doc.addPage();
                    y = 20;
                }
                doc.setFillColor(255, 255, 200);
                const notasLines = doc.splitTextToSize(limpiarTexto(s.notes), 180);
                doc.rect(10, y, 190, 8 + notasLines.length * 4, 'F');
                doc.setFontSize(8);
                doc.setFont('helvetica', 'bold');
                doc.setTextColor(100, 80, 0);
                doc.text('NOTAS:', 12, y + 5);
                doc.setFont('helvetica', 'normal');
                doc.text(notasLines, 30, y + 5);
            }
            
            // ===== FOOTER =====
            const totalPages = doc.internal.getNumberOfPages();
            for (let i = 1; i <= totalPages; i++) {
                doc.setPage(i);
                doc.setFontSize(7);
                doc.setTextColor(150, 150, 150);
                doc.text('TopLiderCoach.com', 105, 292, { align: 'center' });
            }
            
            doc.save(`sesion_${s.name.replace(/\s+/g, '_')}${soloPorteros ? '_porteros' : ''}.pdf`);
        }
            
          
       
        
        // ========== CALENDARIO UNIFICADO (Sesiones + Partidos) ==========
        
        let calendarioMes = new Date().getMonth();
        let calendarioAnio = new Date().getFullYear();
        
        async function cargarCalendarioUnificado() {
            const mesActualEl = document.getElementById('mes-actual-calendario');
            if (mesActualEl) mesActualEl.textContent = `${MESES[calendarioMes]} ${calendarioAnio}`;
            
            const primerDia = new Date(calendarioAnio, calendarioMes, 1);
            const ultimoDia = new Date(calendarioAnio, calendarioMes + 1, 0);
            
            const inicioMes = `${calendarioAnio}-${String(calendarioMes + 1).padStart(2, '0')}-01`;
            const finMes = `${calendarioAnio}-${String(calendarioMes + 1).padStart(2, '0')}-${ultimoDia.getDate()}`;
            
            // Cargar sesiones del mes
            const { data: sesiones, error: errorSesiones } = await supabaseClient
                .from('training_sessions')
                .select('id, name, session_date, session_time')
                .eq('club_id', clubId)
                .gte('session_date', inicioMes)
                .lte('session_date', finMes)
                .order('session_date');
            
            if (errorSesiones) console.error('Error cargando sesiones:', errorSesiones);
            
            // Cargar partidos del mes
            let queryPartidos = supabaseClient
                .from('matches')
                .select('*')
                .eq('club_id', clubId)
                .gte('match_date', inicioMes)
                .lte('match_date', finMes)
                .order('match_date');
            
            if (seasonId) queryPartidos = queryPartidos.eq('season_id', seasonId);
            
            const { data: partidos } = await queryPartidos;
            
            // Cargar marcadores del mes (descanso, voluntario, viaje, otro)
            const { data: marcadores } = await supabaseClient
                .from('calendario_marcadores')
                .select('*')
                .eq('club_id', clubId)
                .gte('fecha', inicioMes)
                .lte('fecha', finMes);
            const marcadoresPorDia = {};
            (marcadores || []).forEach(m => {
                const dia = new Date(m.fecha + 'T12:00:00').getDate();
                if (!marcadoresPorDia[dia]) marcadoresPorDia[dia] = [];
                marcadoresPorDia[dia].push(m);
            });
            
            // Agrupar por día
            const sesionesPorDia = {};
            (sesiones || []).forEach(s => {
                const dia = new Date(s.session_date + 'T12:00:00').getDate();
                if (!sesionesPorDia[dia]) sesionesPorDia[dia] = [];
                sesionesPorDia[dia].push(s);
            });
            
            const partidosPorDia = {};
            (partidos || []).forEach(p => {
                const dia = new Date(p.match_date + 'T12:00:00').getDate();
                if (!partidosPorDia[dia]) partidosPorDia[dia] = [];
                partidosPorDia[dia].push(p);
            });
            
            // Escudo del club
            const miEscudo = clubData?.logo_url || '';
            
            // Generar grid
            const grid = document.getElementById('calendario-unificado');
            let html = '';
            
            // Headers
            ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].forEach(d => {
                html += `<div class="calendario-dia-header">${d}</div>`;
            });
            
            // Días vacíos
            let diaInicio = primerDia.getDay() || 7;
            for (let i = 1; i < diaInicio; i++) {
                html += '<div class="calendario-dia otro-mes"></div>';
            }
            
            // Días del mes
            const hoy = new Date();
            for (let dia = 1; dia <= ultimoDia.getDate(); dia++) {
                const esHoy = dia === hoy.getDate() && calendarioMes === hoy.getMonth() && calendarioAnio === hoy.getFullYear();
                const tieneSesion = sesionesPorDia[dia] && sesionesPorDia[dia].length > 0;
                const tienePartido = partidosPorDia[dia] && partidosPorDia[dia].length > 0;
                const esSabado = new Date(calendarioAnio, calendarioMes, dia).getDay() === 6;
                const esDomingo = new Date(calendarioAnio, calendarioMes, dia).getDay() === 0;
                
                let eventosHTML = '';
                
                // Sesiones del día
                if (tieneSesion) {
                    sesionesPorDia[dia].forEach(s => {
                        const hora = s.session_time ? s.session_time.slice(0, 5) : '';
                        eventosHTML += `
                            <div class="cal-evento cal-sesion" onclick="cargarSesionEnEditor('${s.id}')">
                                <span class="cal-evento-nombre">${s.name}</span>
                                ${hora ? `<span class="cal-evento-hora">${hora}</span>` : ''}
                            </div>`;
                    });
                }
                
                // Partidos del día
                if (tienePartido) {
                    partidosPorDia[dia].forEach(p => {
                        const esLocal = p.home_away === 'home';
                        const jugado = !!p.result;
                        const resultClass = jugado ? (p.result === 'win' ? 'victoria' : (p.result === 'draw' ? 'empate' : 'derrota')) : 'pendiente';
                        
                        let info = '';
                        if (jugado) {
                            const gF = p.team_goals || 0;
                            const gC = p.opponent_goals || 0;
                            info = esLocal ? `${gF}-${gC}` : `${gC}-${gF}`;
                        } else {
                            info = p.kick_off_time ? p.kick_off_time.slice(0, 5) : 'TBD';
                        }
                        
                        const escudoRival = p.opponent_logo 
                            ? `<img src="${p.opponent_logo}" class="cal-escudo">` 
                            : '';
                        
                        eventosHTML += `
                            <div class="cal-evento cal-partido ${resultClass}" onclick="verPartido('${p.id}')">
                                ${escudoRival}
                                <span class="cal-evento-nombre">${p.opponent}</span>
                                <span class="cal-partido-resultado">${info}</span>
                            </div>`;
                    });
                }
                
                // Marcadores del día
                const fechaISO = `${calendarioAnio}-${String(calendarioMes + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
                if (marcadoresPorDia[dia]) {
                    marcadoresPorDia[dia].forEach(m => {
                        const infoM = CAL_TIPOS_MARCADOR[m.tipo] || CAL_TIPOS_MARCADOR.otro;
                        const etiqueta = (m.tipo === 'otro' && m.nota) ? m.nota : infoM.label;
                        eventosHTML += `
                            <div class="cal-evento" onclick="calQuitarMarcador('${m.id}', '${etiqueta.replace(/['"]/g, '')}')" title="Clic para quitar este marcador" style="background:${infoM.bg};color:${infoM.color};cursor:pointer">
                                <span class="cal-evento-nombre">${infoM.icono} ${etiqueta}</span>
                            </div>`;
                    });
                }
                
                html += `
                    <div class="calendario-dia ${esHoy ? 'hoy' : ''} ${esSabado || esDomingo ? 'fin-semana' : ''} ${tienePartido ? 'dia-partido' : ''}" style="position:relative">
                        <div class="numero">${dia}</div>
                        <span onclick="calAbrirMenuMarcador('${fechaISO}')" title="Marcar día (descanso, voluntario, viaje...)" style="position:absolute;top:4px;right:6px;cursor:pointer;color:#94a3b8;font-size:13px;font-weight:700;line-height:1">＋</span>
                        ${eventosHTML}
                    </div>
                `;
            }
            
            grid.innerHTML = html;
            
            // Resumen del mes
            const resumenEl = document.getElementById('calendario-resumen');
            if (resumenEl) {
                const numSesiones = (sesiones || []).length;
                const numPartidos = (partidos || []).length;
                const victorias = (partidos || []).filter(p => p.result === 'win').length;
                const empates = (partidos || []).filter(p => p.result === 'draw').length;
                const derrotas = (partidos || []).filter(p => p.result === 'loss').length;
                const pendientes = (partidos || []).filter(p => !p.result).length;
                
                resumenEl.innerHTML = `
                    <div class="resumen-item"><span class="resumen-num">${numSesiones}</span><span class="resumen-label">Sesiones</span></div>
                    <div class="resumen-item"><span class="resumen-num">${numPartidos}</span><span class="resumen-label">Partidos</span></div>
                    <div class="resumen-item victoria"><span class="resumen-num">${victorias}</span><span class="resumen-label">Victorias</span></div>
                    <div class="resumen-item empate"><span class="resumen-num">${empates}</span><span class="resumen-label">Empates</span></div>
                    <div class="resumen-item derrota"><span class="resumen-num">${derrotas}</span><span class="resumen-label">Derrotas</span></div>
                    <div class="resumen-item pendiente"><span class="resumen-num">${pendientes}</span><span class="resumen-label">Pendientes</span></div>
                `;
            }
        }
        
        function mesAnteriorCalendario() {
            calendarioMes--;
            if (calendarioMes < 0) { calendarioMes = 11; calendarioAnio--; }
            cargarCalendarioUnificado();
        }
        
        function mesSiguienteCalendario() {
            calendarioMes++;
            if (calendarioMes > 11) { calendarioMes = 0; calendarioAnio++; }
            cargarCalendarioUnificado();
        }
        
        // ===== Marcadores de día del calendario =====
        const CAL_TIPOS_MARCADOR = {
            descanso:   { label: 'Descanso',   icono: '🛌', bg: '#e2e8f0', color: '#334155' },
            voluntario: { label: 'Voluntario', icono: '🤝', bg: '#dcfce7', color: '#166534' },
            viaje:      { label: 'Viaje',      icono: '🚌', bg: '#ede9fe', color: '#5b21b6' },
            otro:       { label: 'Otro',       icono: '📝', bg: '#fef9c3', color: '#854d0e' }
        };
        
        function calAbrirMenuMarcador(fechaISO) {
            const prev = document.getElementById('cal-marc-ov');
            if (prev) prev.remove();
            const fFmt = new Date(fechaISO + 'T12:00:00').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
            let botones = '';
            Object.keys(CAL_TIPOS_MARCADOR).forEach(t => {
                const i = CAL_TIPOS_MARCADOR[t];
                botones += `<button onclick="calElegirMarcador('${fechaISO}','${t}')" style="display:flex;align-items:center;gap:8px;width:100%;text-align:left;padding:10px 14px;margin-bottom:6px;background:${i.bg};color:${i.color};border:none;border-radius:8px;cursor:pointer;font-size:14px;font-weight:600">${i.icono} ${t === 'otro' ? 'Otro (con nota)' : i.label}</button>`;
            });
            const ov = document.createElement('div');
            ov.id = 'cal-marc-ov';
            ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;';
            ov.onclick = (e) => { if (e.target === ov) ov.remove(); };
            ov.innerHTML = `
                <div style="background:#fff;border-radius:14px;padding:20px;max-width:320px;width:100%">
                    <div style="font-weight:700;color:#1f2937;margin-bottom:2px">Marcar día</div>
                    <div style="font-size:12px;color:#6b7280;margin-bottom:14px;text-transform:capitalize">${fFmt}</div>
                    ${botones}
                    <div id="cal-marc-nota" style="display:none;margin-top:4px">
                        <input type="text" id="cal-marc-nota-input" placeholder="Ej: charla táctica, acto del club..." style="width:100%;padding:9px 11px;border:1px solid #d1d5db;border-radius:8px;font-size:13px;box-sizing:border-box;margin-bottom:8px">
                        <button onclick="calGuardarMarcador(document.getElementById('cal-marc-ov').dataset.fecha,'otro',document.getElementById('cal-marc-nota-input').value)" style="width:100%;padding:9px;background:#7c3aed;color:#fff;border:none;border-radius:8px;cursor:pointer;font-size:13px;font-weight:600">Guardar</button>
                    </div>
                </div>`;
            ov.dataset.fecha = fechaISO;
            document.body.appendChild(ov);
        }
        
        function calElegirMarcador(fechaISO, tipo) {
            if (tipo === 'otro') {
                const zona = document.getElementById('cal-marc-nota');
                if (zona) { zona.style.display = 'block'; document.getElementById('cal-marc-nota-input').focus(); }
                return;
            }
            calGuardarMarcador(fechaISO, tipo, null);
        }
        
        async function calGuardarMarcador(fechaISO, tipo, nota) {
            try {
                const { error } = await supabaseClient
                    .from('calendario_marcadores')
                    .insert({ club_id: clubId, fecha: fechaISO, tipo: tipo, nota: (nota || '').trim() || null });
                if (error) {
                    if (String(error.message).indexOf('duplicate') > -1 || String(error.code) === '23505') {
                        showToast('Ese día ya tiene ese marcador');
                    } else { throw error; }
                } else {
                    showToast('Día marcado');
                }
                const ov = document.getElementById('cal-marc-ov');
                if (ov) ov.remove();
                cargarCalendarioUnificado();
            } catch (e) {
                showToast('Error: ' + e.message);
            }
        }
        
        async function calQuitarMarcador(id, etiqueta) {
            if (!confirm('¿Quitar el marcador "' + etiqueta + '" de este día?')) return;
            try {
                const { error } = await supabaseClient.from('calendario_marcadores').delete().eq('id', id);
                if (error) throw error;
                showToast('Marcador quitado');
                cargarCalendarioUnificado();
            } catch (e) {
                showToast('Error: ' + e.message);
            }
        }
        
        window.calAbrirMenuMarcador = calAbrirMenuMarcador;
        window.calElegirMarcador = calElegirMarcador;
        window.calGuardarMarcador = calGuardarMarcador;
        window.calQuitarMarcador = calQuitarMarcador;
        // ========== PDF DEL CALENDARIO (mes en cuadricula / rangos en lista) ==========

function calPdfMenu(btn) {
    let menu = document.getElementById('cal-pdf-menu');
    if (menu) { menu.remove(); return; }
    menu = document.createElement('div');
    menu.id = 'cal-pdf-menu';
    menu.style.cssText = 'position:absolute;background:#1e293b;border:1px solid #334155;border-radius:8px;padding:6px;z-index:9999;box-shadow:0 6px 18px rgba(0,0,0,0.4);min-width:180px;';
    const opciones = [
        { l: 'Semana para jugadores', r: 'semana_jug' },
        { l: 'Este mes', r: 'mes' },
        { l: 'Trimestre (3 meses)', r: 'trimestre' },
        { l: 'Semestre (6 meses)', r: 'semestre' },
        { l: 'Temporada completa', r: 'temporada' }
    ];
    let h = '';
    opciones.forEach(function(o) {
        var accion = (o.r === 'semana_jug') ? 'calPdfSemanaJugadores()' : ('calGenerarPDF(\'' + o.r + '\')');
        h += '<div onclick="' + accion + '" style="padding:8px 12px;color:#e2e8f0;font-size:13px;cursor:pointer;border-radius:6px" onmouseenter="this.style.background=\'#334155\'" onmouseleave="this.style.background=\'transparent\'">' + o.l + '</div>';
    });
    menu.innerHTML = h;
    const rect = btn.getBoundingClientRect();
    menu.style.top = (window.scrollY + rect.bottom + 4) + 'px';
    menu.style.left = (window.scrollX + rect.left) + 'px';
    document.body.appendChild(menu);
    // Si no cabe por la derecha se arrima al borde de la ventana (antes quedaba cortado)
    const sobra = rect.left + menu.offsetWidth + 8 - document.documentElement.clientWidth;
    if (sobra > 0) menu.style.left = Math.max(8, window.scrollX + rect.left - sobra) + 'px';
    setTimeout(function() {
        document.addEventListener('click', function cerrar(e) {
            if (!menu.contains(e.target) && e.target !== btn) {
                menu.remove();
                document.removeEventListener('click', cerrar);
            }
        });
    }, 50);
}

async function calCargarRango(inicioISO, finISO) {
    let qSes = supabaseClient
        .from('training_sessions')
        .select('id, name, session_date, session_time')
        .eq('club_id', clubId)
        .gte('session_date', inicioISO)
        .lte('session_date', finISO)
        .order('session_date');
    const { data: sesiones } = await qSes;

    let qPar = supabaseClient
        .from('matches')
        .select('*')
        .eq('club_id', clubId)
        .gte('match_date', inicioISO)
        .lte('match_date', finISO)
        .order('match_date');
    if (seasonId) qPar = qPar.eq('season_id', seasonId);
    const { data: partidos } = await qPar;

    let qMar = supabaseClient
        .from('calendario_marcadores')
        .select('*')
        .eq('club_id', clubId)
        .gte('fecha', inicioISO)
        .lte('fecha', finISO)
        .order('fecha');
    const { data: marcadores } = await qMar;

    return { sesiones: sesiones || [], partidos: partidos || [], marcadores: marcadores || [] };
}

async function calGenerarPDF(rango) {
    const menu = document.getElementById('cal-pdf-menu');
    if (menu) menu.remove();

    // Calcular fechas de inicio y fin segun rango
    let inicio, fin, titulo;
    const base = new Date(calendarioAnio, calendarioMes, 1);

    if (rango === 'mes') {
        inicio = new Date(calendarioAnio, calendarioMes, 1);
        fin = new Date(calendarioAnio, calendarioMes + 1, 0);
        titulo = MESES[calendarioMes] + ' ' + calendarioAnio;
    } else if (rango === 'trimestre') {
        inicio = new Date(calendarioAnio, calendarioMes, 1);
        fin = new Date(calendarioAnio, calendarioMes + 3, 0);
        titulo = 'Trimestre: ' + MESES[inicio.getMonth()] + ' - ' + MESES[fin.getMonth()] + ' ' + fin.getFullYear();
    } else if (rango === 'semestre') {
        inicio = new Date(calendarioAnio, calendarioMes, 1);
        fin = new Date(calendarioAnio, calendarioMes + 6, 0);
        titulo = 'Semestre: ' + MESES[inicio.getMonth()] + ' - ' + MESES[fin.getMonth()] + ' ' + fin.getFullYear();
    } else { // temporada: julio a junio
        const anioTemp = calendarioMes >= 6 ? calendarioAnio : calendarioAnio - 1;
        inicio = new Date(anioTemp, 6, 1);
        fin = new Date(anioTemp + 1, 5, 30);
        titulo = 'Temporada ' + anioTemp + '/' + (anioTemp + 1);
    }

    const toISO = function(d) {
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    };

    showToast('Generando PDF...');
    const datos = await calCargarRango(toISO(inicio), toISO(fin));

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const nombreClub = (clubData && clubData.name) ? clubData.name : 'Club';

    if (rango === 'mes') {
        calPdfCuadricula2(doc, calendarioMes, calendarioAnio, datos, nombreClub);
    } else {
        calPdfLista(doc, inicio, fin, datos, nombreClub, titulo);
    }

    const nombreArchivo = 'Calendario_' + titulo.replace(/[^a-zA-Z0-9]/g, '_') + '.pdf';
    doc.save(nombreArchivo);
    showToast('PDF generado');
}

function calPdfCuadricula(doc, mes, anio, datos, nombreClub) {
    const W = doc.internal.pageSize.getWidth();

    doc.setFontSize(16);
    doc.setTextColor(40, 40, 40);
    doc.text(nombreClub, W / 2, 18, { align: 'center' });
    doc.setFontSize(13);
    doc.setTextColor(90, 90, 90);
    doc.text(MESES[mes] + ' ' + anio, W / 2, 26, { align: 'center' });

    // Agrupar eventos por dia
    const porDia = {};
    datos.sesiones.forEach(function(s) {
        const d = new Date(s.session_date + 'T12:00:00').getDate();
        if (!porDia[d]) porDia[d] = [];
        const hora = s.session_time ? s.session_time.slice(0, 5) + ' ' : '';
        porDia[d].push({ t: 'S', txt: hora + s.name });
    });
    datos.partidos.forEach(function(p) {
        const d = new Date(p.match_date + 'T12:00:00').getDate();
        if (!porDia[d]) porDia[d] = [];
        const hora = p.kick_off_time ? p.kick_off_time.slice(0, 5) + ' ' : '';
        porDia[d].push({ t: 'P', txt: hora + 'vs ' + p.opponent });
    });
    (datos.marcadores || []).forEach(function(m) {
        const d = new Date(m.fecha + 'T12:00:00').getDate();
        if (!porDia[d]) porDia[d] = [];
        const nombresM = { descanso: 'Descanso', voluntario: 'Voluntario', viaje: 'Viaje', otro: 'Otro' };
        const txtM = (m.tipo === 'otro' && m.nota) ? m.nota : (nombresM[m.tipo] || m.tipo);
        porDia[d].push({ t: 'M', txt: txtM });
    });

    // Cuadricula 7 columnas
    const dows = ['Lun', 'Mar', 'Mie', 'Jue', 'Vie', 'Sab', 'Dom'];
    const margenX = 10;
    const anchoCol = (W - margenX * 2) / 7;
    let y = 34;
    const altoFila = 24;

    doc.setFontSize(9);
    doc.setTextColor(255, 255, 255);
    doc.setFillColor(38, 33, 92);
    for (let i = 0; i < 7; i++) {
        doc.rect(margenX + i * anchoCol, y, anchoCol, 7, 'F');
        doc.text(dows[i], margenX + i * anchoCol + anchoCol / 2, y + 5, { align: 'center' });
    }
    y += 7;

    const primerDia = new Date(anio, mes, 1);
    const ultimoDia = new Date(anio, mes + 1, 0).getDate();
    let diaInicio = primerDia.getDay() || 7;
    let col = diaInicio - 1;

    doc.setDrawColor(200, 200, 200);

    for (let i = 0; i < col; i++) {
        doc.rect(margenX + i * anchoCol, y, anchoCol, altoFila);
    }

    for (let dia = 1; dia <= ultimoDia; dia++) {
        const x = margenX + col * anchoCol;
        doc.rect(x, y, anchoCol, altoFila);
        doc.setFontSize(8);
        doc.setTextColor(60, 60, 60);
        doc.text(String(dia), x + 2, y + 4);

        const eventos = porDia[dia] || [];
        let ey = y + 8;
        doc.setFontSize(6);
        eventos.slice(0, 3).forEach(function(ev) {
            if (ev.t === 'P') doc.setTextColor(163, 45, 45);
            else if (ev.t === 'M') doc.setTextColor(107, 114, 128);
            else doc.setTextColor(83, 74, 183);
            const linea = doc.splitTextToSize(ev.txt, anchoCol - 3)[0] || '';
            doc.text(linea, x + 2, ey);
            ey += 3.5;
        });
        if (eventos.length > 3) {
            doc.setTextColor(120, 120, 120);
            doc.text('+' + (eventos.length - 3), x + 2, ey);
        }

        col++;
        if (col > 6) { col = 0; y += altoFila; }
    }
    if (col > 0) {
        for (let i = col; i < 7; i++) {
            doc.rect(margenX + i * anchoCol, y, anchoCol, altoFila);
        }
    }

    // Leyenda
    y += altoFila + 8;
    doc.setFontSize(8);
    doc.setTextColor(83, 74, 183);
    doc.text('Sesión', margenX, y);
    doc.setTextColor(163, 45, 45);
    doc.text('Partido', margenX + 25, y);
    doc.setTextColor(107, 114, 128);
    doc.text('Día marcado (descanso, voluntario, viaje...)', margenX + 50, y);
}

function calPdfLista(doc, inicio, fin, datos, nombreClub, titulo) {
    const W = doc.internal.pageSize.getWidth();
    const H = doc.internal.pageSize.getHeight();

    doc.setFontSize(16);
    doc.setTextColor(40, 40, 40);
    doc.text(nombreClub, W / 2, 18, { align: 'center' });
    doc.setFontSize(12);
    doc.setTextColor(90, 90, 90);
    doc.text(titulo, W / 2, 26, { align: 'center' });

    // Unir y ordenar todos los eventos por fecha
    const eventos = [];
    datos.sesiones.forEach(function(s) {
        eventos.push({
            fecha: s.session_date,
            hora: s.session_time ? s.session_time.slice(0, 5) : '',
            tipo: 'Sesion',
            texto: s.name,
            esPartido: false
        });
    });
    datos.partidos.forEach(function(p) {
        eventos.push({
            fecha: p.match_date,
            hora: p.kick_off_time ? p.kick_off_time.slice(0, 5) : '',
            tipo: 'Partido',
            texto: 'vs ' + p.opponent + (p.home_away === 'home' ? ' (Local)' : ' (Visitante)'),
            esPartido: true
        });
    });
    (datos.marcadores || []).forEach(function(m) {
        const nombresM = { descanso: 'Descanso', voluntario: 'Entrenamiento voluntario', viaje: 'Viaje / concentracion', otro: 'Otro' };
        eventos.push({
            fecha: m.fecha,
            hora: '',
            tipo: 'Dia',
            texto: (m.tipo === 'otro' && m.nota) ? m.nota : (nombresM[m.tipo] || m.tipo),
            esPartido: false
        });
    });
    eventos.sort(function(a, b) {
        if (a.fecha === b.fecha) return a.hora.localeCompare(b.hora);
        return a.fecha.localeCompare(b.fecha);
    });

    const dias = ['Domingo', 'Lunes', 'Martes', 'Miercoles', 'Jueves', 'Viernes', 'Sabado'];
    let y = 36;
    let mesActualImpreso = '';

    if (eventos.length === 0) {
        doc.setFontSize(11);
        doc.setTextColor(120, 120, 120);
        doc.text('No hay sesiones ni partidos en este periodo.', W / 2, y + 10, { align: 'center' });
        return;
    }

    eventos.forEach(function(ev) {
        if (y > H - 20) {
            doc.addPage();
            y = 20;
        }

        const fechaObj = new Date(ev.fecha + 'T12:00:00');
        const mesEv = MESES[fechaObj.getMonth()] + ' ' + fechaObj.getFullYear();
        if (mesEv !== mesActualImpreso) {
            mesActualImpreso = mesEv;
            y += 4;
            doc.setFontSize(11);
            doc.setTextColor(38, 33, 92);
            doc.text(mesEv, 12, y);
            doc.setDrawColor(200, 200, 200);
            doc.line(12, y + 1.5, W - 12, y + 1.5);
            y += 7;
        }

        const diaSemana = dias[fechaObj.getDay()];
        const fechaTxt = diaSemana + ' ' + fechaObj.getDate();

        doc.setFontSize(9);
        doc.setTextColor(60, 60, 60);
        doc.text(fechaTxt, 14, y);

        if (ev.esPartido) doc.setTextColor(163, 45, 45);
        else doc.setTextColor(83, 74, 183);
        doc.setFontSize(8);
        doc.text(ev.tipo, 50, y);

        doc.setTextColor(40, 40, 40);
        doc.setFontSize(9);
        const linea = (ev.hora ? ev.hora + ' · ' : '') + ev.texto;
        doc.text(doc.splitTextToSize(linea, W - 75), 72, y);

        y += 6;
    });
}
        // ========== BIBLIOTECA: FUENTE DE EJERCICIOS ==========
let bibliotecaFuente = 'tlc';

function cambiarFuenteBiblioteca(fuente, btn) {
    bibliotecaFuente = fuente;
    // Actualizar tabs visuales
    document.querySelectorAll('.bib-tab').forEach(b => {
        b.style.background = 'transparent';
        b.style.color = '#7c3aed';
        b.classList.remove('active');
    });
    btn.style.background = '#7c3aed';
    btn.style.color = 'white';
    btn.classList.add('active');
    
    // Mostrar/ocultar filtros (solo para TLC)
    const filtrosToggle = document.getElementById('filtros-toggle');
    const filtrosBiblioteca = document.getElementById('filtros-biblioteca');
    if (filtrosToggle) filtrosToggle.style.display = fuente === 'tlc' ? '' : 'none';
    if (filtrosBiblioteca) filtrosBiblioteca.style.display = fuente === 'tlc' ? '' : 'none';
    const filtrosMis = document.getElementById('filtros-mis-ejercicios');
    if (filtrosMis) filtrosMis.style.display = fuente === 'tlc' ? 'none' : '';
    
    if (fuente === 'tlc') {
        cargarEjercicios(1);
    } else {
        cargarMisEjerciciosBiblioteca();
    }
}

let misEjerciciosCache = [];
let misEjerciciosThumbs = {};

async function planifCargarThumbsBiblioteca(ids) {
    ids = ids.filter(function(id){ return !(id in misEjerciciosThumbs); });
    const LOTE = 4;
    for (let i = 0; i < ids.length; i += LOTE) {
        const grupo = ids.slice(i, i + LOTE);
        try {
            const { data, error } = await supabaseClient
                .from('custom_exercises')
                .select('id, thumbnail_svg')
                .in('id', grupo);
            if (error || !data) continue;
            data.forEach(function(ej) {
                if (!ej.thumbnail_svg) return;
                var thumbSrc = '';
                try {
                    if (ej.thumbnail_svg.startsWith('data:')) {
                        thumbSrc = ej.thumbnail_svg;
                    } else {
                        var blob = new Blob([ej.thumbnail_svg], {type: 'image/svg+xml'});
                        thumbSrc = URL.createObjectURL(blob);
                    }
                } catch(e) { return; }
                misEjerciciosThumbs[ej.id] = thumbSrc;
                var img = document.querySelector('#lista-ejercicios img[data-ejid="' + ej.id + '"]');
                if (img) img.src = thumbSrc;
                var card = img ? img.closest('.ejercicio-card') : null;
                var btn = card ? card.querySelector('.btn-agregar') : null;
                if (btn) {
                    try {
                        var d = JSON.parse(btn.getAttribute('data-ejercicio').replace(/&#39;/g, "'"));
                        d.imagen = thumbSrc;
                        btn.setAttribute('data-ejercicio', JSON.stringify(d).replace(/'/g, '&#39;'));
                    } catch(e) {}
                }
            });
        } catch(e) {}
    }
}

async function cargarMisEjerciciosBiblioteca() {
    const lista = document.getElementById('lista-ejercicios');
    const pag = document.getElementById('paginacion-ejercicios');
    lista.innerHTML = '<div class="loading">Cargando mis ejercicios...</div>';
    if (pag) pag.innerHTML = '';
    
    try {
        // Carga por páginas de 1000 (Supabase no devuelve más por petición)
        const filtroOr = (typeof cmState !== 'undefined' && cmState.activo && typeof clubId !== 'undefined' && clubId) ? ('club_id.eq.' + clubId + ',coach_id.eq.' + String(usuario.id)) : ('coach_id.eq.' + String(usuario.id));
        let data = [], error = null, desde = 0;
        const PAG = 1000;
        while (true) {
            const res = await supabaseClient
                .from('custom_exercises')
                .select('id, name, category, tema, difficulty, duration_min, players_count, game_phase, es_portero, subcategoria_portero')
                .or(bibliotecaFuente === 'com' ? 'and(visibility.eq.community,approval_status.eq.approved)' : filtroOr)
                .order('created_at', { ascending: false })
                .order('id', { ascending: true })
                .range(desde, desde + PAG - 1);
            if (res.error) { error = res.error; break; }
            data = data.concat(res.data || []);
            if (!res.data || res.data.length < PAG) break;
            desde += PAG;
        }
        
        if (error) throw error;
        
        if (!data || data.length === 0) {
            lista.innerHTML = '<p style="text-align:center;color:#9ca3af;padding:20px;">' + (bibliotecaFuente === 'com' ? 'Todavía no hay ejercicios en la Comunidad.' : 'No tienes ejercicios propios.<br>Crea uno desde la Pizarra.') + '</p>';
            return;
        }
        
        misEjerciciosCache = data;
        construirFiltrosMisEjercicios(data);
        filtrarMisEjercicios();
    } catch(err) {
        lista.innerHTML = '<p style="color:red;">Error: ' + err.message + '</p>';
    }
}

function renderMisEjercicios(data) {
    var lista = document.getElementById('lista-ejercicios');
    if (!lista) return;
    if (!data.length) {
        lista.innerHTML = '<p style="text-align:center;color:#9ca3af;padding:20px;">Ningún ejercicio coincide con los filtros.</p>';
        return;
    }
    setTimeout(function(){ planifCargarThumbsBiblioteca(data.map(function(ej){ return ej.id; })); }, 50);
    lista.innerHTML = data.map(ej => {
            var thumbSrc = misEjerciciosThumbs[ej.id] || '';
            
            if (ej.thumbnail_svg) {
                try {
                    if (ej.thumbnail_svg.startsWith('data:')) {
                        thumbSrc = ej.thumbnail_svg;
                    } else {
                        var blob = new Blob([ej.thumbnail_svg], {type: 'image/svg+xml'});
                        thumbSrc = URL.createObjectURL(blob);
                    }
                } catch(e) {
                    thumbSrc = '';
                }
            }
            
            var tags = [];
            if (ej.tema) tags.push('<span class="tag">' + ej.tema + '</span>');
            if (ej.difficulty) tags.push('<span class="tag dificultad">Dif: ' + ej.difficulty + '</span>');
            if (ej.es_portero) tags.push('<span class="tag" style="background:#ede9fe;color:#6d28d9">🧤 ' + (ej.subcategoria_portero || 'Portero') + '</span>');
            else if (ej.category) tags.push('<span class="tag">' + ej.category + '</span>');
            
            var ejercicioData = JSON.stringify({
                id: ej.id,
                titulo: ej.name,
                imagen: thumbSrc,
                duracion: ej.duration_min || 15,
                fuente: 'custom'
            }).replace(/'/g, "&#39;");
            
            return '<div class="ejercicio-card" onclick="seleccionarMiEjercicio(\'' + ej.id + '\')">' +
                '<img data-ejid="' + ej.id + '" src="' + (thumbSrc || 'https://via.placeholder.com/80x60?text=Cargando') + '" alt="" style="border-radius:6px">' +
                '<div class="info">' +
                    '<div class="titulo">' + ej.name + '</div>' +
                    '<div class="tags">' + tags.join('') + '</div>' +
                '</div>' +
                '<button class="btn-agregar" data-ejercicio=\'' + ejercicioData + '\' onclick="event.stopPropagation(); agregarMiEjercicioDesdeBoton(this)">+ Añadir</button>' +
            '</div>';
        }).join('');
        
}

// Tema y Fase de un ejercicio propio pueden traer varias opciones separadas por comas ("Rondos, Posesiones")
function planMultiPartes(v) {
    var out = [];
    String(v == null ? '' : v).split(',').forEach(function (x) { x = x.trim(); if (x && out.indexOf(x) === -1) out.push(x); });
    return out;
}
function construirFiltrosMisEjercicios(data) {
    var lista = document.getElementById('lista-ejercicios');
    var barra = document.getElementById('filtros-mis-ejercicios');
    if (!barra) {
        barra = document.createElement('div');
        barra.id = 'filtros-mis-ejercicios';
        lista.parentNode.insertBefore(barra, lista);
    }
    barra.style.display = '';
    var temas = ['Calentamiento','Cambios de orientación','Centros laterales','Contraataque','Defensa en bloque bajo','Defensa en inferioridad','Duelos','Finalización','Físico-Técnico','Juego de posición','Juego interior','Juegos Lúdicos','Partidos','Porteros','Posesiones','Presión','Press perdida','Progresión en el juego','Rondos','Ruedas de pases','Salida de balón','Tercer hombre','Trabajo táctico','Transiciones','Técnica individual'];
    var subcatsGk = [];
    data.forEach(function(e){ if (e.subcategoria_portero && subcatsGk.indexOf(e.subcategoria_portero) === -1) subcatsGk.push(e.subcategoria_portero); });
    subcatsGk.sort();
    var fases = ['Organización ofensiva','Organización defensiva','Transición ataque','Transición defensa','Balón parado'];
    data.forEach(function(e){
        planMultiPartes(e.tema).forEach(function (t) { if (temas.indexOf(t) === -1) temas.push(t); });
        planMultiPartes(e.game_phase).forEach(function (f) { if (fases.indexOf(f) === -1) fases.push(f); });
    });
    var st = 'padding:6px 8px;font-size:12px;border:1px solid #d1d5db;border-radius:6px;background:white;color:#374151';
    barra.innerHTML =
        '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;align-items:center">' +
            '<input type="text" id="mis-filtro-nombre" placeholder="🔍 Buscar por nombre..." oninput="filtrarMisEjercicios()" style="flex:1;min-width:130px;' + st + '">' +
            '<input type="number" id="mis-filtro-jug" placeholder="Nº jug" min="1" oninput="filtrarMisEjercicios()" style="width:75px;' + st + '">' +
            '<select id="mis-filtro-tema" onchange="filtrarMisEjercicios()" style="' + st + ';cursor:pointer">' +
                '<option value="">Tema (todos)</option>' + temas.map(function(t){ return '<option>' + t + '</option>'; }).join('') +
            '</select>' +
            '<select id="mis-filtro-fase" onchange="filtrarMisEjercicios()" style="' + st + ';cursor:pointer">' +
                '<option value="">Fase (todas)</option>' + fases.map(function(f){ return '<option>' + f + '</option>'; }).join('') +
            '</select>' +
            '<select id="mis-filtro-gk" onchange="filtrarMisEjercicios()" style="' + st + ';cursor:pointer">' +
                '<option value="no">Sin porteros</option><option value="si">🧤 Solo porteros</option><option value="">Todos</option>' +
            '</select>' +
            '<select id="mis-filtro-gksub" onchange="filtrarMisEjercicios()" style="display:none;' + st + ';cursor:pointer">' +
                '<option value="">Subcategoría (todas)</option>' + subcatsGk.map(function(s){ return '<option>' + s + '</option>'; }).join('') +
            '</select>' +
            '<button onclick="limpiarFiltrosMisEjercicios()" style="padding:6px 10px;font-size:12px;border:1px solid #7c3aed;color:#7c3aed;background:white;border-radius:6px;cursor:pointer;font-weight:600">Limpiar</button>' +
        '</div>';
}

function filtrarMisEjercicios() {
    var q = (document.getElementById('mis-filtro-nombre')?.value || '').toLowerCase();
    var jug = parseInt(document.getElementById('mis-filtro-jug')?.value) || 0;
    var tema = document.getElementById('mis-filtro-tema')?.value || '';
    var fase = document.getElementById('mis-filtro-fase')?.value || '';
    var gk = document.getElementById('mis-filtro-gk')?.value;
    if (gk === undefined) gk = 'no';
    var gksubEl = document.getElementById('mis-filtro-gksub');
    if (gksubEl) gksubEl.style.display = (gk === 'si') ? '' : 'none';
    var gksub = (gk === 'si' && gksubEl) ? gksubEl.value : '';
    var filtrados = misEjerciciosCache.filter(function(e){
        return (!q || (e.name || '').toLowerCase().indexOf(q) !== -1) &&
               (!jug || (gk === 'si' ? (!e.players_count || e.players_count <= jug) : e.players_count == jug)) &&
               (!tema || planMultiPartes(e.tema).indexOf(tema) !== -1) &&
               (!fase || planMultiPartes(e.game_phase).indexOf(fase) !== -1) &&
               (gk === '' || (gk === 'si' ? e.es_portero === true : !e.es_portero)) &&
               (!gksub || e.subcategoria_portero === gksub);
    });
    renderMisEjercicios(filtrados);
}

function limpiarFiltrosMisEjercicios() {
    ['mis-filtro-nombre','mis-filtro-jug'].forEach(function(id){ var el = document.getElementById(id); if (el) el.value = ''; });
    ['mis-filtro-tema','mis-filtro-fase'].forEach(function(id){ var el = document.getElementById(id); if (el) el.selectedIndex = 0; });
    var gkSel = document.getElementById('mis-filtro-gk'); if (gkSel) gkSel.value = 'no';
    var gkSub = document.getElementById('mis-filtro-gksub'); if (gkSub) gkSub.selectedIndex = 0;
    filtrarMisEjercicios();
}

function seleccionarMiEjercicio(id) {
    const detalle = document.getElementById('detalle-ejercicio');
    detalle.innerHTML = '<div class="loading">Cargando...</div>';
    
    supabaseClient.from('custom_exercises').select('*').eq('id', id).single()
        .then(function(res) {
            if (res.error) throw res.error;
            var ej = res.data;
          ejercicioSeleccionado = {
                id: ej.id,
                titulo: ej.name,
                duracion: ej.duration_min || 15,
                imagen: '',
                objetivo: (ej.objectives ? ej.objectives + '\n\n' : '') + (ej.description || ''),
                entrenador: '',
                equipo: '',
                fuente: 'custom',
                jugadores: ej.players_count || '',
                espacio: (ej.field_width && ej.field_length) ? ej.field_width + 'x' + ej.field_length + ' m' : '',
                tema: ej.tema || ej.category || '',
                material: ej.materials || ''
            };
            // Convertir SVG a PNG para que funcione en el PDF
            if (ej.thumbnail_svg) {
                (ej.thumbnail_svg.indexOf('data:') === 0 ? Promise.resolve(ej.thumbnail_svg) : ejSvgToPng(ej.thumbnail_svg)).then(function(pngData) {
                    ejercicioSeleccionado.imagen = pngData;
                });
            }
            
           // Generar miniatura
            var thumbHTML = '';
            if (ej.thumbnail_svg) {
                try {
                    var imgSrc;
                    if (ej.thumbnail_svg.startsWith('data:')) {
                        imgSrc = ej.thumbnail_svg;
                    } else {
                        var blob = new Blob([ej.thumbnail_svg], {type: 'image/svg+xml'});
                        imgSrc = URL.createObjectURL(blob);
                    }
                    thumbHTML = '<img src="' + imgSrc + '" alt="' + ej.name + '" style="width:100%;border-radius:8px;margin-bottom:10px">';
                } catch(e) {}
            }
            
            detalle.className = 'detalle-ejercicio active';
            detalle.innerHTML = thumbHTML +
                '<h3>' + ej.name + '</h3>' +
                '<div class="meta" style="font-size:13px;color:#666;line-height:1.8;margin-bottom:10px;">' +
                    (ej.category ? '<strong>Categoría:</strong> ' + ej.category + '<br>' : '') +
                    (ej.tema ? '<strong>Tema:</strong> ' + ej.tema + '<br>' : '') +
                    (ej.game_phase ? '<strong>Fase:</strong> ' + ej.game_phase + '<br>' : '') +
                    (ej.difficulty ? '<strong>Dificultad:</strong> ' + ej.difficulty + '<br>' : '') +
                    '<strong>Duración:</strong> ' + (ej.duration_min || 15) + ' min' +
                    (ej.players_count ? '<br><strong>Jugadores:</strong> ' + ej.players_count : '') +
                    (ej.materials ? '<br><strong>Material:</strong> ' + ej.materials : '') +
                    (ej.eii ? '<br><strong>EII:</strong> ' + ej.eii + ' m²/jug' : '') +
                '</div>' +
                (ej.objectives ? '<div class="detalle-seccion"><h4>Objetivos</h4><p>' + ej.objectives + '</p></div>' : '') +
                (ej.description ? '<div class="detalle-seccion"><h4>Descripción</h4><p>' + ej.description + '</p></div>' : '') +
                (ej.variants ? '<div class="detalle-seccion"><h4>Variantes</h4><p>' + ej.variants + '</p></div>' : '') +
                (ej.coach_notes ? '<div class="detalle-seccion"><h4>Notas del entrenador</h4><p>' + ej.coach_notes + '</p></div>' : '') +
                '<button class="btn-primary purple" style="width:100%;margin-top:10px;" onclick="abrirModalSeccion()">Añadir a Sesión</button>';
        })
        .catch(function(err) {
            detalle.innerHTML = '<p style="color:red;">Error: ' + err.message + '</p>';
        });
}

async function agregarMiEjercicioDesdeBoton(btn) {
    var data = JSON.parse(btn.dataset.ejercicio);
    var imagen = '';
    var objetivo = '';
    
    // Cargar datos completos del ejercicio
    if (data.fuente === 'custom') {
        try {
            var res = await supabaseClient.from('custom_exercises').select('thumbnail_svg, objectives, description, players_count, field_width, field_length, tema, category, materials').eq('id', data.id).single();
            if (res.data) {
                if (res.data.thumbnail_svg) {
                    imagen = res.data.thumbnail_svg.indexOf('data:') === 0 ? res.data.thumbnail_svg : await ejSvgToPng(res.data.thumbnail_svg);
                }
                objetivo = (res.data.objectives ? res.data.objectives + '\n\n' : '') + (res.data.description || '');
                data.jugadores = res.data.players_count || '';
                data.espacio = (res.data.field_width && res.data.field_length) ? res.data.field_width + 'x' + res.data.field_length + ' m' : '';
                data.tema = res.data.tema || res.data.category || '';
                data.material = res.data.materials || '';
            }
        } catch(e) { console.warn('No se pudo cargar datos:', e); }
    }
    
    ejercicioSeleccionado = {
        id: data.id,
        titulo: data.titulo,
        duracion: data.duracion || 15,
        imagen: imagen,
        objetivo: objetivo,
        entrenador: '',
        equipo: '',
        fuente: data.fuente || 'custom',
        jugadores: data.jugadores || '',
        espacio: data.espacio || '',
        tema: data.tema || '',
        material: data.material || ''
    };
    abrirModalSeccion();
}
// Convertir SVG a PNG data URL para PDFs
function ejSvgToPng(svgString) {
    return new Promise(function(resolve) {
        var canvas = document.createElement('canvas');
        canvas.width = 800;
        canvas.height = 500;
        var ctx = canvas.getContext('2d');
        var img = new Image();
        var blob = new Blob([svgString], {type: 'image/svg+xml'});
        var url = URL.createObjectURL(blob);
        img.onload = function() {
            ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 800, 500); ctx.drawImage(img, 0, 0, 800, 500);
            resolve(canvas.toDataURL('image/jpeg', 0.88)); // JPEG: la imagen de la tarea pesa unas 6 veces menos que en PNG
            URL.revokeObjectURL(url);
        };
        img.onerror = function() { resolve(''); URL.revokeObjectURL(url); };
        img.src = url;
    });
}
// ===== PDF DEL CALENDARIO v2 (diseño con escudo y pildoras de color) =====
function calPdfCuadricula2(doc, mes, anio, datos, nombreClub) {
    const W = doc.internal.pageSize.getWidth();

    // Cabecera con banda morada y escudo
    doc.setFillColor(38, 33, 92);
    doc.rect(0, 0, W, 30, 'F');
    try {
        if (clubData && clubData.logo_url) doc.addImage(clubData.logo_url, 'PNG', 9, 4, 22, 22);
    } catch (e) {}
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(15);
    doc.setFont('helvetica', 'bold');
    doc.text(nombreClub, 36, 14);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(200, 200, 215);
    doc.text('Calendario — ' + MESES[mes] + ' ' + anio, 36, 21);

    // Agrupar eventos por dia con su tipo y color
    const porDia = {};
    function anadir(d, ev) { if (!porDia[d]) porDia[d] = []; porDia[d].push(ev); }
    datos.sesiones.forEach(function(s) {
        const d = new Date(s.session_date + 'T12:00:00').getDate();
        const hora = s.session_time ? s.session_time.slice(0, 5) + ' ' : '';
        anadir(d, { txt: hora + s.name, bg: [38, 33, 92], fg: [255, 255, 255] });
    });
    datos.partidos.forEach(function(p) {
        const d = new Date(p.match_date + 'T12:00:00').getDate();
        let bg = [100, 116, 139];
        let txt;
        if (p.result) {
            bg = p.result === 'win' ? [22, 163, 74] : (p.result === 'draw' ? [217, 119, 6] : [220, 38, 38]);
            const gF = p.team_goals || 0, gC = p.opponent_goals || 0;
            const marcador = p.home_away === 'home' ? (gF + '-' + gC) : (gC + '-' + gF);
            txt = marcador + ' ' + p.opponent;
        } else {
            txt = (p.kick_off_time ? p.kick_off_time.slice(0, 5) + ' ' : '') + 'vs ' + p.opponent;
        }
        anadir(d, { txt: txt, bg: bg, fg: [255, 255, 255] });
    });
    const estilosM = {
        descanso:   { bg: [226, 232, 240], fg: [51, 65, 85],  label: 'Descanso' },
        voluntario: { bg: [220, 252, 231], fg: [22, 101, 52], label: 'Voluntario' },
        viaje:      { bg: [237, 233, 254], fg: [91, 33, 182], label: 'Viaje' },
        otro:       { bg: [254, 249, 195], fg: [133, 77, 14], label: 'Otro' }
    };
    (datos.marcadores || []).forEach(function(m) {
        const d = new Date(m.fecha + 'T12:00:00').getDate();
        const est = estilosM[m.tipo] || estilosM.otro;
        const txt = (m.tipo === 'otro' && m.nota) ? m.nota : est.label;
        anadir(d, { txt: txt, bg: est.bg, fg: est.fg });
    });

    // Cabecera de dias de la semana
    const dows = ['LUN', 'MAR', 'MIE', 'JUE', 'VIE', 'SAB', 'DOM'];
    const margenX = 8;
    const anchoCol = (W - margenX * 2) / 7;
    let y = 36;
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    for (let i = 0; i < 7; i++) {
        doc.setFillColor(83, 74, 183);
        doc.rect(margenX + i * anchoCol, y, anchoCol, 7, 'F');
        doc.setTextColor(255, 255, 255);
        doc.text(dows[i], margenX + i * anchoCol + anchoCol / 2, y + 4.8, { align: 'center' });
    }
    y += 7;

    const primerDia = new Date(anio, mes, 1);
    const ultimoDia = new Date(anio, mes + 1, 0).getDate();
    let diaInicio = primerDia.getDay() || 7;
    let col = diaInicio - 1;
    const altoFila = 26;

    function celda(c, fila_y, esFinde) {
        const x = margenX + c * anchoCol;
        if (esFinde) {
            doc.setFillColor(255, 251, 235);
            doc.rect(x, fila_y, anchoCol, altoFila, 'F');
        }
        doc.setDrawColor(203, 213, 225);
        doc.rect(x, fila_y, anchoCol, altoFila);
        return x;
    }

    for (let i = 0; i < col; i++) celda(i, y, i >= 5);

    for (let dia = 1; dia <= ultimoDia; dia++) {
        const x = celda(col, y, col >= 5);
        doc.setFontSize(8);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(60, 60, 60);
        doc.text(String(dia), x + 2, y + 4.5);

        const eventos = porDia[dia] || [];
        let ey = y + 6.5;
        doc.setFont('helvetica', 'normal');
        eventos.slice(0, 3).forEach(function(ev) {
            doc.setFillColor(ev.bg[0], ev.bg[1], ev.bg[2]);
            doc.roundedRect(x + 1.3, ey, anchoCol - 2.6, 4.8, 1, 1, 'F');
            doc.setTextColor(ev.fg[0], ev.fg[1], ev.fg[2]);
            doc.setFontSize(5.6);
            const linea = doc.splitTextToSize(ev.txt, anchoCol - 6)[0] || '';
            doc.text(linea, x + 2.6, ey + 3.3);
            ey += 5.8;
        });
        if (eventos.length > 3) {
            doc.setTextColor(120, 120, 120);
            doc.setFontSize(5.6);
            doc.text('+' + (eventos.length - 3) + ' más', x + 2.6, ey + 2.5);
        }

        col++;
        if (col > 6) { col = 0; y += altoFila; }
    }
    if (col > 0) {
        for (let i = col; i < 7; i++) celda(i, y, i >= 5);
        y += altoFila;
    }

    // Leyenda con muestras de color
    y += 8;
    const leyenda = [
        { label: 'Sesión',      bg: [38, 33, 92],    fg: [255, 255, 255] },
        { label: 'Victoria',    bg: [22, 163, 74],   fg: [255, 255, 255] },
        { label: 'Empate',      bg: [217, 119, 6],   fg: [255, 255, 255] },
        { label: 'Derrota',     bg: [220, 38, 38],   fg: [255, 255, 255] },
        { label: 'Pendiente',   bg: [100, 116, 139], fg: [255, 255, 255] },
        { label: 'Descanso',    bg: [226, 232, 240], fg: [51, 65, 85] },
        { label: 'Voluntario',  bg: [220, 252, 231], fg: [22, 101, 52] },
        { label: 'Viaje',       bg: [237, 233, 254], fg: [91, 33, 182] },
        { label: 'Otro',        bg: [254, 249, 195], fg: [133, 77, 14] }
    ];
    let lx = margenX;
    doc.setFontSize(6.5);
    leyenda.forEach(function(l) {
        const wPill = doc.getTextWidth(l.label) + 6;
        doc.setFillColor(l.bg[0], l.bg[1], l.bg[2]);
        doc.roundedRect(lx, y, wPill, 5, 1.2, 1.2, 'F');
        doc.setTextColor(l.fg[0], l.fg[1], l.fg[2]);
        doc.text(l.label, lx + 3, y + 3.5);
        lx += wPill + 4;
    });

    // Resumen del mes
    y += 11;
    doc.setFontSize(8);
    doc.setTextColor(100, 100, 110);
    doc.text(datos.sesiones.length + ' sesiones  ·  ' + datos.partidos.length + ' partidos  ·  ' + (datos.marcadores || []).length + ' días marcados', margenX, y);
}
// ================================================================
// PUENTE UTILLERO (Club Mode) + Copiar lista de material
// ================================================================
function _parsearMaterialSesion() {
    const raw = document.getElementById('sesion-material').value.trim();
    if (!raw) return [];
    const items = [];
    raw.split(/[\n,]+/).forEach(function(l) {
        l = l.trim();
        if (!l) return;
        const m = l.match(/^(\d+)\s*x?\s+(.+)$/);
        if (m) items.push({ quantity: parseInt(m[1]), name: m[2] });
        else items.push({ quantity: 1, name: l });
    });
    return items;
}

function _fechaSesionBonita() {
    const f = document.getElementById('sesion-fecha').value;
    if (!f) return '';
    const p = f.split('-');
    return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : f;
}

function copiarMaterialSesion() {
    const items = _parsearMaterialSesion();
    if (!items.length) { showToast('El campo de material esta vacío'); return; }
    const nombre = document.getElementById('sesion-nombre').value.trim();
    const fecha = _fechaSesionBonita();
    let texto = 'MATERIAL - ' + (nombre || 'Sesion') + (fecha ? ' (' + fecha + ')' : '') + ':\n';
    items.forEach(function(it) { texto += '- ' + it.quantity + ' ' + it.name + '\n'; });
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(texto).then(function() {
            showToast('Lista copiada. Pegala en WhatsApp o donde quieras');
        }).catch(function() { _copiarFallback(texto); });
    } else { _copiarFallback(texto); }
}

function _copiarFallback(texto) {
    const ta = document.createElement('textarea');
    ta.value = texto; document.body.appendChild(ta);
    ta.select(); document.execCommand('copy'); ta.remove();
    showToast('Lista copiada. Pegala en WhatsApp o donde quieras');
}

async function enviarMaterialUtillero() {
    if (typeof cmState === 'undefined' || !cmState.activo) {
        showToast('Esta opción solo esta disponible en Modo Club');
        return;
    }
    const items = _parsearMaterialSesion();
    if (!items.length) { showToast('El campo de material esta vacío'); return; }
    const nombre = document.getElementById('sesion-nombre').value.trim();
    const fecha = document.getElementById('sesion-fecha').value || null;
    const quien = (typeof usuario !== 'undefined' && usuario && (usuario.nombre || usuario.display_name || usuario.name)) || 'Entrenador';

    const res = await supabaseClient.from('cm_util_requests').insert({
        club_id: clubId,
        requested_by: (typeof usuario !== 'undefined' && usuario) ? usuario.id : 0,
        requester_name: quien,
        requester_role: 'entrenador',
        items: items,
        urgency: 'normal',
        status: 'pending',
        source: 'sesion',
        session_id: sesionEditandoId || null,
        session_date: fecha,
        notes: nombre ? 'Sesión: ' + nombre : null
    });
    if (res.error) { showToast('Error enviando al utillero: ' + res.error.message); return; }

    try {
        const resumen = items.map(function(it) { return it.quantity + ' ' + it.name; }).join(', ');
        await supabaseClient.from('cm_notifications').insert({
            club_id: clubId,
            type: 'material_request',
            title: 'Material para sesión' + (fecha ? ' del ' + _fechaSesionBonita() : '') + ' - ' + quien,
            message: resumen,
            icon: 'material',
            target_permission: 'modulo_utillero',
            created_by: (typeof usuario !== 'undefined' && usuario) ? usuario.id : null
        });
    } catch (e) { console.error('Error notificación utillero:', e); }

    showToast('Material enviado al utillero');
}

(function _mostrarBotonUtillero() {
    let n = 0;
    const iv = setInterval(function() {
        n++; if (n > 600) { clearInterval(iv); return; }
        if (typeof cmState === 'undefined' || !cmState.activo) return;
        clearInterval(iv);
        const b = document.getElementById('btn-enviar-utillero');
        if (b) b.style.display = '';
    }, 500);
})();
// ===== PEDIDO AL UTILLERO CON LISTA CERRADA (sustituye a la version de texto libre) =====
async function enviarMaterialUtillero() {
    if (typeof cmState === 'undefined' || !cmState.activo) { showToast('Esta opción solo esta disponible en Modo Club'); return; }
    let items = [];
    try {
        const r = await supabaseClient.from('cm_util_items').select('id, name, category, qty_available').eq('club_id', clubId).eq('archived', false).order('category').order('name');
        items = r.data || [];
    } catch (e) {}
    const prev = document.getElementById('util-pedido-ov'); if (prev) prev.remove();
    const ov = document.createElement('div');
    ov.id = 'util-pedido-ov';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px';
    ov.onclick = function(e) { if (e.target === ov) ov.remove(); };
    const CATS = { balones:'Balones', textil_entreno:'Textil de entreno', equipacion_oficial:'Equipacion oficial', porterias_campo:'Porterias y campo', botiquin_campo:'Botiquin de campo', hidratacion:'Hidratacion', tecnologia:'Tecnologia', consumibles:'Consumibles', otros:'Otros' };
    let lista = '';
    let catAct = null;
    items.forEach(function(it) {
        if (it.category !== catAct) { catAct = it.category; lista += '<div style="font-size:11px;font-weight:700;color:#6b7280;text-transform:uppercase;margin:10px 0 4px">' + (CATS[catAct] || catAct) + '</div>'; }
        lista += '<div style="display:flex;align-items:center;gap:8px;padding:5px 0;border-bottom:1px solid #f3f4f6">'
            + '<div style="flex:1;font-size:13px;color:#1f2937">' + it.name + ' <span style="color:#9ca3af;font-size:11px">(disp. ' + it.qty_available + ')</span></div>'
            + '<input type="number" class="util-ped-qty" data-name="' + String(it.name).replace(/"/g, '') + '" min="0" max="999" value="0" style="width:64px;padding:5px 7px;border:1px solid #d1d5db;border-radius:6px;font-size:13px;text-align:center">'
            + '</div>';
    });
    if (!items.length) lista = '<div style="font-size:12px;color:#9ca3af;padding:8px 0">El utillero aun no tiene articulos en su inventario. Usa el campo de abajo.</div>';
    ov.innerHTML = '<div style="background:#fff;border-radius:14px;max-width:460px;width:100%;max-height:86vh;display:flex;flex-direction:column">'
        + '<div style="padding:16px 18px 8px"><div style="font-weight:700;color:#1f2937">📦 Pedir material al utillero</div>'
        + '<div style="font-size:12px;color:#6b7280">Marca cantidades del inventario o añade material libre abajo</div></div>'
        + '<div style="padding:0 18px;overflow-y:auto;flex:1">' + lista
        + '<div style="font-size:11px;font-weight:700;color:#6b7280;text-transform:uppercase;margin:12px 0 4px">Otro material</div>'
        + '<textarea id="util-ped-otros" placeholder="Ej: 2 escaleras de coordinación, 1 bomba de aire" style="width:100%;min-height:54px;padding:8px 10px;border:1px solid #d1d5db;border-radius:8px;font-size:13px;box-sizing:border-box"></textarea></div>'
        + '<div style="display:flex;gap:8px;justify-content:flex-end;padding:14px 18px">'
        + '<button onclick="document.getElementById(\'util-pedido-ov\').remove()" style="padding:9px 16px;background:#f3f4f6;border:1px solid #d1d5db;color:#374151;border-radius:8px;cursor:pointer;font-size:13px">Cancelar</button>'
        + '<button onclick="utilEnviarPedido()" style="padding:9px 16px;background:#f59e0b;border:none;color:#fff;border-radius:8px;cursor:pointer;font-size:13px;font-weight:700">Enviar pedido</button>'
        + '</div></div>';
    document.body.appendChild(ov);
}

async function utilEnviarPedido() {
    const items = [];
    document.querySelectorAll('.util-ped-qty').forEach(function(inp) {
        const q = parseInt(inp.value);
        if (q > 0) items.push({ quantity: q, name: inp.dataset.name });
    });
    const otros = (document.getElementById('util-ped-otros').value || '').trim();
    if (otros) {
        otros.split(/[\n,]+/).forEach(function(l) {
            l = l.trim(); if (!l) return;
            const m = l.match(/^(\d+)\s*x?\s+(.+)$/);
            if (m) items.push({ quantity: parseInt(m[1]), name: m[2] });
            else items.push({ quantity: 1, name: l });
        });
    }
    if (!items.length) { showToast('No has marcado ningún material'); return; }
    const nombre = document.getElementById('sesion-nombre').value.trim();
    const fecha = document.getElementById('sesion-fecha').value || null;
    const quien = (typeof clubData !== 'undefined' && clubData && clubData.name) ? clubData.name : 'Club';
    const res = await supabaseClient.from('cm_util_requests').insert({
        club_id: clubId,
        requested_by: (typeof usuario !== 'undefined' && usuario) ? usuario.id : 0,
        requester_name: quien,
        requester_role: 'entrenador',
        items: items,
        urgency: 'normal',
        status: 'pending',
        source: 'sesion',
        session_id: (typeof sesionEditandoId !== 'undefined' ? sesionEditandoId : null) || null,
        session_date: fecha,
        notes: nombre ? 'Sesión: ' + nombre : null
    });
    if (res.error) { showToast('Error enviando al utillero: ' + res.error.message); return; }
    const ta = document.getElementById('sesion-material');
    if (ta) ta.value = items.map(function(it) { return it.quantity + ' ' + it.name; }).join(', ');
    try {
        const resumen = items.map(function(it) { return it.quantity + ' ' + it.name; }).join(', ');
        await supabaseClient.from('cm_notifications').insert({
            club_id: clubId,
            type: 'material_request',
            title: 'Material para sesión' + (fecha ? ' del ' + _fechaSesionBonita() : '') + ' - ' + quien,
            message: resumen,
            icon: 'material',
            target_permission: 'modulo_utillero',
            created_by: (typeof usuario !== 'undefined' && usuario) ? usuario.id : null
        });
    } catch (e) { console.error('Error notificación utillero:', e); }
    const ov = document.getElementById('util-pedido-ov'); if (ov) ov.remove();
    showToast('Pedido enviado al utillero');
}// ========== PDF SEMANAL PARA JUGADORES ==========
function calPdfSemanaJugadores() {
    var menu = document.getElementById('cal-pdf-menu');
    if (menu) menu.remove();
    var hoy = new Date();
    var iso = hoy.getFullYear() + '-' + String(hoy.getMonth() + 1).padStart(2, '0') + '-' + String(hoy.getDate()).padStart(2, '0');
    var ov = document.createElement('div');
    ov.id = 'cal-semana-modal';
    ov.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center;z-index:99999';
    ov.innerHTML = '<div style="background:#1e293b;border-radius:12px;padding:24px;width:330px;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.4)">' +
        '<p style="margin:0 0 6px;font-size:15px;font-weight:600">Semana para jugadores</p>' +
        '<p style="margin:0 0 14px;font-size:13px;color:#94a3b8">Elige un día y se genera su semana completa (lunes a domingo).</p>' +
        '<input type="date" id="cal-semana-fecha" value="' + iso + '" style="width:100%;padding:9px;border-radius:8px;border:1px solid #334155;background:#0f172a;color:#fff;font-size:14px">' +
        '<div style="display:flex;gap:10px;justify-content:flex-end;margin-top:18px">' +
        '<button onclick="document.getElementById(\'cal-semana-modal\').remove()" style="padding:8px 18px;border-radius:8px;border:1px solid #475569;background:transparent;color:#fff;cursor:pointer">Cancelar</button>' +
        '<button onclick="calPdfSemanaGenerar()" style="padding:8px 18px;border-radius:8px;border:none;background:#7c3aed;color:#fff;font-weight:600;cursor:pointer">Generar PDF</button>' +
        '</div></div>';
    ov.addEventListener('click', function(e) { if (e.target === ov) ov.remove(); });
    document.body.appendChild(ov);
}

async function calPdfSemanaGenerar() {
    var input = document.getElementById('cal-semana-fecha');
    if (!input || !input.value) { showToast('Elige una fecha'); return; }

    var base = new Date(input.value + 'T12:00:00');
    var dow = base.getDay();
    var offset = (dow === 0) ? -6 : 1 - dow;
    var lunes = new Date(base);
    lunes.setDate(base.getDate() + offset);

    function fISO(d) {
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }

    var dias = [];
    for (var i = 0; i < 7; i++) {
        var d = new Date(lunes);
        d.setDate(lunes.getDate() + i);
        dias.push(d);
    }
    var desde = fISO(dias[0]);
    var hasta = fISO(dias[6]);

    var modal = document.getElementById('cal-semana-modal');
    if (modal) modal.remove();

    try {
        var res = await supabaseClient
            .from('training_sessions')
            .select('name, session_date, session_time')
            .eq('club_id', clubId)
            .gte('session_date', desde)
            .lte('session_date', hasta)
            .order('session_date');
        var sesiones = res.data || [];

        var qP = supabaseClient
            .from('matches')
            .select('opponent, match_date, kick_off_time, competition, home_away')
            .eq('club_id', clubId)
            .gte('match_date', desde)
            .lte('match_date', hasta)
            .order('match_date');
        if (seasonId) qP = qP.eq('season_id', seasonId);
        var resP = await qP;
        var partidos = resP.data || [];

        var resM = await supabaseClient
            .from('calendario_marcadores')
            .select('fecha, tipo, nota')
            .eq('club_id', clubId)
            .gte('fecha', desde)
            .lte('fecha', hasta);
        var marcadores = resM.data || [];

        var doc = new window.jspdf.jsPDF('p', 'mm', 'a4');
        var nombreClub = (clubData && clubData.name) ? clubData.name : 'Club';
        var MESES_S = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
        var DIAS_S = ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO', 'DOMINGO'];

        doc.setFillColor(38, 33, 92);
        doc.rect(0, 0, 210, 34, 'F');
        doc.setFillColor(124, 58, 237);
        doc.rect(0, 34, 210, 2, 'F');
        try {
            if (clubData && clubData.logo_url) doc.addImage(clubData.logo_url, 'PNG', 9, 5, 24, 24);
        } catch (e) {}
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(17);
        doc.text(nombreClub.toUpperCase(), 38, 16);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(200, 200, 215);
        doc.text('Semana del ' + dias[0].getDate() + ' al ' + dias[6].getDate() + ' de ' + MESES_S[dias[6].getMonth()] + ' de ' + dias[6].getFullYear(), 38, 24);

        var y = 48;
        dias.forEach(function(dia, idx) {
            var key = fISO(dia);
            var delDia = sesiones.filter(function(s) { return s.session_date === key; });
            var parDia = partidos.filter(function(p) { return p.match_date === key; });
            var marDia = marcadores.filter(function(m) { return m.fecha === key; });
            var totalLineas = delDia.length + parDia.length + marDia.length;
            var alto = Math.max(24, 14 + totalLineas * 10);

            if (y + alto > 285) { doc.addPage(); y = 20; }

            if (totalLineas) {
                doc.setFillColor(241, 245, 249);
            } else {
                doc.setFillColor(250, 250, 252);
            }
            doc.roundedRect(14, y, 182, alto, 3, 3, 'F');

            if (parDia.length) {
                doc.setFillColor(245, 158, 11);
            } else if (totalLineas) {
                doc.setFillColor(124, 58, 237);
            } else {
                doc.setFillColor(203, 213, 225);
            }
            doc.rect(14, y, 3, alto, 'F');

            doc.setTextColor(15, 23, 42);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(11);
            doc.text(DIAS_S[idx] + ' ' + dia.getDate(), 22, y + 9);

            if (!totalLineas) {
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(10);
                doc.setTextColor(148, 163, 184);
                doc.text('Libre', 22, y + 18);
            } else {
                var ly = y + 18;
                delDia.forEach(function(s) {
                    doc.setFont('helvetica', 'bold');
                    doc.setFontSize(12);
                    doc.setTextColor(124, 58, 237);
                    doc.text(s.session_time ? String(s.session_time).substring(0, 5) : '--:--', 22, ly);
                    doc.setFont('helvetica', 'normal');
                    doc.setTextColor(30, 41, 59);
                    doc.text(String(s.name || 'Sesion'), 48, ly);
                    ly += 10;
                });
                parDia.forEach(function(p) {
                    doc.setFont('helvetica', 'bold');
                    doc.setFontSize(12);
                    doc.setTextColor(217, 119, 6);
                    doc.text(p.kick_off_time ? String(p.kick_off_time).substring(0, 5) : '--:--', 22, ly);
                    doc.text('PARTIDO vs ' + String(p.opponent || '') + (p.home_away === 'home' ? ' (Local)' : ' (Visitante)') + (p.competition ? ' - ' + p.competition : ''), 48, ly);
                    ly += 10;
                });
                marDia.forEach(function(m) {
                    var nombresM = { descanso: 'Descanso', voluntario: 'Entrenamiento voluntario', viaje: 'Viaje / concentracion', otro: 'Otro' };
                    doc.setFont('helvetica', 'italic');
                    doc.setFontSize(10);
                    doc.setTextColor(100, 116, 139);
                    doc.text((m.tipo === 'otro' && m.nota) ? String(m.nota) : (nombresM[m.tipo] || String(m.tipo || '')), 22, ly);
                    ly += 10;
                });
            }
            y += alto + 4;
        });

        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184);
        doc.text('TopLiderCoach', 105, 290, { align: 'center' });
        doc.save('semana-' + desde + '.pdf');
    } catch (e) {
        console.error('calPdfSemanaGenerar:', e);
        showToast('Error al generar el PDF');
    }
}

// ========== MODO VESTUARIO (presentacion de la sesion) ==========
var mvSlides = [];
var mvIdx = 0;

async function abrirModoVestuario(id) {
    try {
        const { data: s } = await supabaseClient.from('training_sessions').select('*').eq('id', id).single();
        if (!s) { showToast('No se pudo cargar la sesión'); return; }

        const secciones = [
            { nombre: 'Trabajo previo a campo', datos: s.pre_field_work || [], color: '#8b5cf6' },
            { nombre: 'Calentamiento', datos: s.warm_up || [], color: '#f97316' },
            { nombre: 'Parte principal', datos: s.main_part || [], color: '#2563eb' },
            { nombre: 'Parte final', datos: s.cool_down || [], color: '#16a34a' },
            { nombre: 'Trabajo post-campo', datos: s.post_field_work || [], color: '#64748b' },
            { nombre: 'Porteros', datos: s.gk_work || [], color: '#0e7490' }
        ];

        // Recuperar miniaturas que se guardaron sin imagen (mismo patron que el PDF)
        for (const sec of secciones) {
            for (const ej of sec.datos) {
                if ((!ej.imagen || ej.imagen.indexOf('data:') !== 0) && typeof ej.id === 'string' && ej.id.indexOf('-') > 0) {
                    try {
                        const resEj = await supabaseClient.from('custom_exercises').select('thumbnail_svg').eq('id', ej.id).single();
                        if (resEj.data && resEj.data.thumbnail_svg) {
                            if (resEj.data.thumbnail_svg.indexOf('data:') === 0) ej.imagen = resEj.data.thumbnail_svg;
                            else if (typeof ejSvgToPng === 'function') ej.imagen = await ejSvgToPng(resEj.data.thumbnail_svg);
                        }
                    } catch (e) { /* sin miniatura */ }
                }
            }
        }

        // Construir slides: portada + un slide por ejercicio
        const fechaObj = new Date(s.session_date + 'T12:00:00');
        const fechaTxt = fechaObj.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
        const hora = s.session_time ? s.session_time.substring(0, 5) : '';
        let totalEj = 0;
        secciones.forEach(function(sec) { totalEj += sec.datos.length; });

        mvSlides = [{
            tipo: 'portada',
            nombre: s.name || 'Sesion',
            fecha: fechaTxt + (hora ? ' · ' + hora : ''),
            micro: s.microciclo || '',
            md: s.match_day || '',
            objetivo: s.objective || '',
            // Los porteros trabajan en paralelo: la portada cuenta lo mismo que la tarjeta de Mis Sesiones
            totalEj: (totalEj - (s.gk_work || []).length) || totalEj
        }];
        let n = 0;
        secciones.forEach(function(sec) {
            sec.datos.forEach(function(ej) {
                n++;
                mvSlides.push({
                    tipo: 'ejercicio',
                    fase: sec.nombre,
                    color: sec.color,
                    num: n,
                    total: totalEj,
                    titulo: ej.titulo || ('Ejercicio ' + n),
                    imagen: ej.imagen || null,
                    animado: (/^\d+$/.test(String(ej.id)) && window.ejAnimados && ejAnimados.vale(ej.id)) ? ej.id : null,
                    duracion: ej.duracion || null,
                    tiempo: ej.duracion ? planTareaTiempo(ej) : null,
                    texto: (ej.tipo === 'libre') ? (ej.notas || '') : (ej.objetivo || ej.notas || '')
                });
            });
        });

        if (mvSlides.length === 1) { showToast('La sesión no tiene ejercicios'); return; }
        mvIdx = 0;
        mvRender();
        const ov = document.getElementById('mv-overlay');
        if (ov && ov.requestFullscreen) { ov.requestFullscreen().catch(function() {}); }
        document.addEventListener('keydown', mvTeclado);
    } catch (e) {
        console.error('Modo vestuario:', e);
        showToast('Error al abrir el modo vestuario');
    }
}

function mvRender() {
    let ov = document.getElementById('mv-overlay');
    if (!ov) {
        ov = document.createElement('div');
        ov.id = 'mv-overlay';
        ov.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:#0b0f1a;z-index:2147483000;display:flex;flex-direction:column;color:#fff;font-family:inherit';
        document.body.appendChild(ov);
    }
    const sl = mvSlides[mvIdx];
    let cuerpo = '';
    if (sl.tipo === 'portada') {
        cuerpo =
            '<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:4vh 6vw">' +
                '<div style="font-size:2.2vh;letter-spacing:3px;color:#94a3b8;text-transform:uppercase;margin-bottom:2vh">' + (sl.fecha || '') + '</div>' +
                '<h1 style="font-size:6.5vh;margin:0 0 2vh;line-height:1.1">' + sl.nombre + '</h1>' +
                '<div style="display:flex;gap:12px;flex-wrap:wrap;justify-content:center;margin-bottom:4vh">' +
                    (sl.micro ? '<span style="background:#7c3aed;padding:6px 18px;border-radius:20px;font-size:2vh;font-weight:700">' + sl.micro + '</span>' : '') +
                    (sl.md ? '<span style="background:#334155;padding:6px 18px;border-radius:20px;font-size:2vh;font-weight:700">' + sl.md + '</span>' : '') +
                    '<span style="background:#334155;padding:6px 18px;border-radius:20px;font-size:2vh;font-weight:700">' + sl.totalEj + ' ejercicios</span>' +
                '</div>' +
                (sl.objetivo ?
                    '<div style="max-width:70vw;background:#111827;border:1px solid #1f2937;border-left:6px solid #7c3aed;border-radius:12px;padding:3vh 3vw">' +
                        '<div style="font-size:1.8vh;letter-spacing:2px;color:#a78bfa;text-transform:uppercase;margin-bottom:1vh">Objetivo de la sesión</div>' +
                        '<div style="font-size:3.4vh;line-height:1.35">' + sl.objetivo + '</div>' +
                    '</div>' : '') +
            '</div>';
    } else {
        cuerpo =
            '<div style="display:flex;align-items:center;justify-content:space-between;padding:2vh 3vw 0">' +
                '<span style="background:' + sl.color + ';padding:5px 16px;border-radius:16px;font-size:1.9vh;font-weight:800;text-transform:uppercase;letter-spacing:1px">' + sl.fase + '</span>' +
                '<span style="color:#64748b;font-size:2vh;font-weight:700">' + sl.num + ' / ' + sl.total + '</span>' +
            '</div>' +
            '<div id="mv-cuerpo" style="flex:1;display:flex;gap:3vw;padding:2vh 3vw;min-height:0;align-items:stretch">' +
                '<div id="mv-dibujo" style="flex:1.4;min-width:0;display:flex;align-items:center;justify-content:center;background:#111827;border-radius:14px;overflow:hidden">' +
                    (sl.imagen
                        ? '<img src="' + sl.imagen + '" onclick="mvZoomImagen()" title="Ampliar" style="width:100%;height:100%;object-fit:contain;cursor:zoom-in">'
                        : '<span style="color:#334155;font-size:2.4vh">Sin imagen</span>') +
                '</div>' +
                '<div style="flex:1;display:flex;flex-direction:column;justify-content:center;min-width:0">' +
                    '<h2 style="font-size:4.6vh;margin:0 0 2vh;line-height:1.15">' + sl.titulo + '</h2>' +
                    (sl.duracion ? '<div style="font-size:2.6vh;color:#fbbf24;font-weight:800;margin-bottom:2vh">&#9201; ' + (sl.tiempo || (sl.duracion + ' min')) + '</div>' : '') +
                    (sl.texto ? '<div style="font-size:2.7vh;line-height:1.5;color:#cbd5e1;overflow-y:auto;max-height:46vh">' + sl.texto + '</div>' : '') +
                '</div>' +
            '</div>';
    }
    ov.innerHTML = cuerpo +
        '<div style="display:flex;align-items:center;justify-content:center;gap:20px;padding:0 0 2.5vh">' +
            '<button onclick="mvMover(-1)" style="background:#1f2937;border:none;color:#fff;font-size:2.6vh;padding:1vh 3vw;border-radius:10px;cursor:pointer">&#8592;</button>' +
            '<button onclick="mvCerrar()" style="background:#7f1d1d;border:none;color:#fff;font-size:2vh;padding:1vh 2.5vw;border-radius:10px;cursor:pointer">Salir</button>' +
            '<button onclick="mvMover(1)" style="background:#1f2937;border:none;color:#fff;font-size:2.6vh;padding:1vh 3vw;border-radius:10px;cursor:pointer">&#8594;</button>' +
        '</div>';
    if (sl.animado) mvAnimacion(sl.animado);
}

// Cambia la imagen fija por el reproductor (pizarra, 3D y pantalla completa). Si algo falla, se queda la imagen
function mvAnimacion(id) {
    const hueco = document.getElementById('mv-dibujo');
    if (!hueco) return;
    const img = hueco.querySelector('img');
    const caja = document.createElement('div');
    caja.className = 'eja eja-fit';
    caja.hidden = true;
    hueco.appendChild(caja);
    ejAnimados.poner(caja, id).then(function(ok) { if (ok && img) img.remove(); });
}

function mvMover(d) {
    const nuevo = mvIdx + d;
    if (nuevo < 0 || nuevo >= mvSlides.length) return;
    mvIdx = nuevo;
    mvRender();
}

function mvZoomImagen() {
    const ov = document.getElementById('mv-overlay');
    const sl = mvSlides[mvIdx];
    if (!ov || !sl || !sl.imagen) return;
    if (document.getElementById('mv-zoom')) return;
    const z = document.createElement('div');
    z.id = 'mv-zoom';
    z.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;background:rgba(3,6,15,.96);display:flex;align-items:center;justify-content:center;cursor:zoom-out;z-index:10';
    z.innerHTML =
        '<img src="' + sl.imagen + '" style="width:96%;height:92%;object-fit:contain">' +
        '<span style="position:absolute;top:2vh;right:2vw;color:#94a3b8;font-size:2vh;background:#1f2937;padding:6px 14px;border-radius:10px">Clic o Esc para cerrar</span>';
    z.addEventListener('click', mvZoomCerrar);
    ov.appendChild(z);
}

function mvZoomCerrar() {
    const z = document.getElementById('mv-zoom');
    if (z) z.remove();
}

function mvTeclado(e) {
    if (!document.getElementById('mv-overlay')) return;
    // la barra, el desplegable y los botones de la animacion usan estas teclas
    const foco = e.target && e.target.closest ? e.target.closest('.eja input, .eja select, .eja button') : null;
    if (foco && (e.key === ' ' || (e.key.indexOf('Arrow') === 0 && foco.tagName !== 'BUTTON'))) return;
    if (e.key === 'Escape' && document.getElementById('mv-zoom')) { e.preventDefault(); mvZoomCerrar(); return; }
    if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') { e.preventDefault(); mvMover(1); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); mvMover(-1); }
    else if (e.key === 'Escape') { mvCerrar(); }
}

function mvCerrar() {
    document.removeEventListener('keydown', mvTeclado);
    if (document.fullscreenElement) { document.exitFullscreen().catch(function() {}); }
    const ov = document.getElementById('mv-overlay');
    if (ov) ov.remove();
}


// ========== MONTAJES DE CAMPO DE LA SESION (ver, ordenar, borrar, PDF) ==========
var msLista = [];
var msSesionId = null;

async function abrirMontajesSesion(sesionId) {
    msSesionId = sesionId;
    let ov = document.getElementById('ms-modal');
    if (ov) ov.remove();
    ov = document.createElement('div');
    ov.id = 'ms-modal';
    ov.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;z-index:2147483000';
    ov.innerHTML =
        '<div style="background:#1e293b;border-radius:12px;padding:22px;width:560px;max-width:94%;max-height:88vh;overflow-y:auto;color:#fff">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">' +
                '<h3 style="margin:0;font-size:16px">🏟️ Montajes de campo</h3>' +
                '<div style="display:flex;gap:8px">' +
                    '<span style="color:#94a3b8;font-size:11px;align-self:center">📄 PDF:</span>' +
                    '<button onclick="msImprimirPDF(1)" style="padding:7px 10px;border-radius:8px;border:none;background:#f97316;color:#fff;font-weight:700;cursor:pointer;font-size:12px">1/folio</button>' +
                    '<button onclick="msImprimirPDF(2)" style="padding:7px 10px;border-radius:8px;border:none;background:#ea580c;color:#fff;font-weight:700;cursor:pointer;font-size:12px">2/folio</button>' +
                    '<button onclick="msImprimirPDF(6)" style="padding:7px 10px;border-radius:8px;border:none;background:#c2410c;color:#fff;font-weight:700;cursor:pointer;font-size:12px">6/folio</button>' +
                    '<button onclick="document.getElementById(\'ms-modal\').remove()" style="padding:7px 12px;border-radius:8px;border:1px solid #475569;background:transparent;color:#fff;cursor:pointer;font-size:12px">Cerrar</button>' +
                '</div>' +
            '</div>' +
            '<p style="margin:0 0 12px;font-size:12px;color:#94a3b8">Se dibujan en la Pizarra y se guardan con el botón "Guardar montaje de sesión".</p>' +
            '<div id="ms-lista"><p style="color:#64748b;text-align:center;padding:20px">Cargando...</p></div>' +
        '</div>';
    ov.addEventListener('click', function(e) { if (e.target === ov) ov.remove(); });
    document.body.appendChild(ov);
    await msCargar();
}

async function msCargar() {
    const cont = document.getElementById('ms-lista');
    try {
        const { data, error } = await supabaseClient.from('sesion_montajes')
            .select('*').eq('session_id', msSesionId).order('orden');
        if (error) throw error;
        msLista = data || [];
        if (!msLista.length) {
            cont.innerHTML = '<p style="color:#64748b;text-align:center;padding:24px">Esta sesión no tiene montajes todavía.<br>Ve a la Pizarra, dibuja el montaje y pulsa "🏟️ Guardar montaje de sesión".</p>';
            return;
        }
        let h = '';
        msLista.forEach(function(m, i) {
            const url = supabaseClient.storage.from('sesion-montajes').getPublicUrl(m.image_path).data.publicUrl;
            h += '<div style="background:#0f172a;border:1px solid #334155;border-radius:10px;padding:10px;margin-bottom:10px;display:flex;gap:12px;align-items:center">' +
                '<img src="' + url + '" onclick="msVerGrande(' + i + ')" title="Ver en grande" style="width:150px;border-radius:6px;background:#1e293b;cursor:zoom-in">' +
                '<div style="flex:1;min-width:0">' +
                    '<div style="font-weight:600;font-size:13px;margin-bottom:4px">' + (m.orden) + '. ' + (m.titulo || 'Montaje') + '</div>' +
                    '<div style="display:flex;gap:6px">' +
                        '<button onclick="msMover(' + i + ',-1)" ' + (i === 0 ? 'disabled' : '') + ' style="padding:4px 10px;border-radius:6px;border:1px solid #334155;background:#1e293b;color:#94a3b8;cursor:pointer;font-size:12px">▲</button>' +
                        '<button onclick="msMover(' + i + ',1)" ' + (i === msLista.length - 1 ? 'disabled' : '') + ' style="padding:4px 10px;border-radius:6px;border:1px solid #334155;background:#1e293b;color:#94a3b8;cursor:pointer;font-size:12px">▼</button>' +
                        '<button onclick="msBorrar(\'' + m.id + '\')" style="padding:4px 10px;border-radius:6px;border:none;background:#7f1d1d;color:#fecaca;cursor:pointer;font-size:12px">Borrar</button>' +
                    '</div>' +
                '</div>' +
            '</div>';
        });
        cont.innerHTML = h;
    } catch (e) {
        console.error('msCargar:', e);
        cont.innerHTML = '<p style="color:#f87171;text-align:center">Error al cargar los montajes.</p>';
    }
}

function msVerGrande(i) {
    const m = msLista[i];
    if (!m) return;
    const url = supabaseClient.storage.from('sesion-montajes').getPublicUrl(m.image_path).data.publicUrl;
    let ov = document.getElementById('ms-ver');
    if (ov) ov.remove();
    ov = document.createElement('div');
    ov.id = 'ms-ver';
    ov.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,.85);display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:2147483200;cursor:zoom-out';
    ov.innerHTML =
        '<div style="color:#fff;font-weight:600;font-size:15px;margin-bottom:10px">' + (m.orden) + '. ' + (m.titulo || 'Montaje') + '</div>' +
        '<img src="' + url + '" style="max-width:96vw;max-height:88vh;border-radius:10px;background:#1e293b">' +
        '<div style="color:#94a3b8;font-size:12px;margin-top:10px">Clic en cualquier sitio para cerrar</div>';
    ov.addEventListener('click', function() { ov.remove(); });
    document.body.appendChild(ov);
}

async function msMover(i, d) {
    const a = msLista[i], b = msLista[i + d];
    if (!a || !b) return;
    await supabaseClient.from('sesion_montajes').update({ orden: b.orden }).eq('id', a.id);
    await supabaseClient.from('sesion_montajes').update({ orden: a.orden }).eq('id', b.id);
    await msCargar();
}

async function msBorrar(id) {
    if (!confirm('¿Borrar este montaje?')) return;
    const m = msLista.find(function(x) { return x.id === id; });
    await supabaseClient.from('sesion_montajes').delete().eq('id', id);
    if (m && m.image_path) {
        try { await supabaseClient.storage.from('sesion-montajes').remove([m.image_path]); } catch (e) {}
    }
    await msCargar();
}

async function msImprimirPDF(porFolio) {
    porFolio = porFolio || 1;
    if (!msLista.length) { showToast('No hay montajes que imprimir'); return; }
    try {
        const { data: s } = await supabaseClient.from('training_sessions')
            .select('name, session_date').eq('id', msSesionId).single();
        const conf = {
            1: { o: 'l', W: 297, H: 210, c: 1, f: 1 },
            2: { o: 'l', W: 297, H: 210, c: 1, f: 2 },
            6: { o: 'p', W: 210, H: 297, c: 2, f: 3 }
        }[porFolio] || { o: 'l', W: 297, H: 210, c: 1, f: 1 };
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF(conf.o, 'mm', 'a4');
        const margen = 8, sep = 5, cab = 18;
        const celW = (conf.W - margen * 2 - (conf.c - 1) * sep) / conf.c;
        const areaH = conf.H - cab - margen;
        const celH = (areaH - (conf.f - 1) * sep) / conf.f;
        const porPagina = conf.c * conf.f;

        for (let i = 0; i < msLista.length; i++) {
            const pos = i % porPagina;
            if (i > 0 && pos === 0) doc.addPage();
            if (pos === 0) {
                doc.setFillColor(38, 33, 92);
                doc.rect(0, 0, conf.W, 14, 'F');
                doc.setTextColor(255, 255, 255);
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(11);
                doc.text('Montajes de campo', 8, 9.5);
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(8);
                doc.setTextColor(200, 200, 215);
                doc.text((s ? (s.name + ' · ' + s.session_date) : ''), conf.W - 8, 9.5, { align: 'right' });
            }
            const m = msLista[i];
            const col = pos % conf.c;
            const fila = Math.floor(pos / conf.c);
            const x = margen + col * (celW + sep);
            const y = cab + fila * (celH + sep);

            doc.setTextColor(15, 23, 42);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(porFolio === 6 ? 8.5 : 10.5);
            const tit = doc.splitTextToSize((m.orden) + '. ' + (m.titulo || 'Montaje'), celW);
            doc.text(tit[0], x, y + 3.5);

            const url = supabaseClient.storage.from('sesion-montajes').getPublicUrl(m.image_path).data.publicUrl;
            const img = await msCargarImagen(url);
            if (img) {
                const zonaW = celW, zonaH = celH - 6;
                const esc = Math.min(zonaW / img.w, zonaH / img.h);
                const dw = img.w * esc, dh = img.h * esc;
                const dx = x + (zonaW - dw) / 2;
                const dy = y + 5 + (zonaH - dh) / 2;
                doc.addImage(img.dataUrl, 'PNG', dx, dy, dw, dh, undefined, 'FAST');
            }
        }
        doc.save('montajes-' + (s ? s.session_date : 'sesion') + '.pdf');
    } catch (e) {
        console.error('msImprimirPDF:', e);
        showToast('Error al generar el PDF de montajes');
    }
}

// Carga una imagen y devuelve dataURL + dimensiones reales (para mantener proporcion)
function msCargarImagen(url) {
    return msUrlADataUrl(url).then(function(dataUrl) {
        if (!dataUrl) return null;
        return new Promise(function(res) {
            const im = new Image();
            im.onload = function() { res({ dataUrl: dataUrl, w: im.naturalWidth, h: im.naturalHeight }); };
            im.onerror = function() { res(null); };
            im.src = dataUrl;
        });
    });
}

function msUrlADataUrl(url) {
    return fetch(url).then(function(r) { return r.blob(); }).then(function(blob) {
        return new Promise(function(res) {
            const rd = new FileReader();
            rd.onload = function() { res(rd.result); };
            rd.onerror = function() { res(null); };
            rd.readAsDataURL(blob);
        });
    }).catch(function() { return null; });
}

// ============================================================
// PDF RESUMIDO DE SESIÓN — «la hoja de campo», apaisada y en un folio
// Arriba, el nombre de la sesión y sus minutos. Debajo, la regla del
// minuto a minuto. Después, las tarjetas: número, título, lo que dura,
// dibujo, los datos que estén rellenos y la explicación (o los equipos).
// 1 tarea -> a todo el ancho · 2 a 4 -> 2 columnas, con el texto al lado del dibujo
// 5 o 6 tareas -> 3 columnas · más de 6 -> hojas de 6.
// ============================================================
async function exportarSesionPDFResumida(id) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
    const { data: s } = await supabaseClient.from('training_sessions').select('*').eq('id', id).single();
    const { data: club } = await supabaseClient.from('clubs').select('name, logo_url').eq('id', clubId).single();
    if (!s) { showToast('No se encontró la sesión'); return; }

    const INK = [15, 23, 42], TEXTO = [51, 65, 85], GREY = [100, 116, 139], LINE = [203, 213, 225], SOFT = [241, 245, 249];
    const FASE = [[217, 119, 6], [109, 40, 217], [13, 148, 136]];   // calentamiento, parte principal, vuelta a la calma
    const W = 297, H = 210, M = 9, CW = W - 2 * M;
    const limpiar = t => (t || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/[^\x00-\x7F\xA0-\xFF\u0100-\u017F]/g, '').replace(/\s+/g, ' ').trim();
    const recortar = (txt, maxW) => { let t = txt || ''; if (doc.getTextWidth(t) <= maxW) return t; while (t.length > 1 && doc.getTextWidth(t + '…') > maxW) t = t.slice(0, -1); return t + '…'; };
    const fecha = new Date(s.session_date + 'T12:00:00').toLocaleDateString('es-ES');
    const equipo = (typeof cmState !== 'undefined' && cmState.activo && cmState.equipoSeleccionado) ? cmState.equipoSeleccionado.name : '';
    const temporada = (function () { try { const sel = document.getElementById('plantilla-temporada') || document.querySelector('#temporada-select, #dash-temporada'); return sel && sel.selectedOptions[0] ? sel.selectedOptions[0].textContent.replace('(activa)', '').trim() : ''; } catch (e) { return ''; } })();
    const entrenador = (typeof usuario !== 'undefined' && usuario) ? (usuario.display_name || usuario.name || '') : '';
        // Datos de cabecera leidos de Supabase (si algo falla se quedan los valores anteriores)
    const datosPDF = { categoria: limpiar(s.team_category) || equipo, temporada: temporada, entrenador: entrenador };
    try {
        const sinTildes = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        if (s.season_id) {
            const rT = await supabaseClient.from('seasons').select('name').eq('id', s.season_id).single();
            if (rT.data && rT.data.name) datosPDF.temporada = rT.data.name;
        }
        if (!limpiar(s.team_category) && s.team_id) {
            const rE = await supabaseClient.from('club_teams').select('name, category').eq('id', s.team_id).single();
            if (rE.data) {
                const nom = rE.data.name || '', cat = rE.data.category || '';
                datosPDF.categoria = (cat && sinTildes(nom).indexOf(sinTildes(cat)) === -1) ? cat : (nom || cat || datosPDF.categoria);
            }
        }
        if (typeof usuario !== 'undefined' && usuario && usuario.id) {
            const rM = await supabaseClient.from('club_members').select('display_name').eq('club_id', clubId).eq('wp_user_id', usuario.id).eq('active', true).limit(1);
            if (rM.data && rM.data[0] && rM.data[0].display_name) datosPDF.entrenador = rM.data[0].display_name;
        }
    } catch (e) { console.warn('Cabecera PDF resumido:', e); }

    const tareas = [];
    [['warm_up', 'Calentamiento'], ['main_part', 'Parte principal'], ['cool_down', 'Vuelta a la calma']].forEach(([k, sec]) => {
        (s[k] || []).forEach(e => tareas.push(Object.assign({ seccion: sec }, e)));
    });
    if (!tareas.length) { showToast('La sesión no tiene ejercicios'); return; }
    const duracionTotal = tareas.reduce((a, e) => a + tlcMinTarea(e), 0);

    async function cargarImagen(url) {
        if (!url) return null;
        return new Promise(res => {
            const img = new Image(); img.crossOrigin = 'anonymous';
            img.onload = () => { try { const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height); cx.drawImage(img, 0, 0); res({ data: c.toDataURL('image/jpeg', 0.88), w: c.width, h: c.height }); } catch (e) { res(null); } };
            img.onerror = () => res(null);
            img.src = url;
        });
    }
    for (const t of tareas) { if ((!t.imagen || t.imagen.indexOf('data:') !== 0) && typeof t.id === 'string' && t.id.indexOf('-') > 0) { try { const rI = await supabaseClient.from('custom_exercises').select('thumbnail_svg').eq('id', t.id).single(); const th = rI.data && rI.data.thumbnail_svg; if (th) t.imagen = th.indexOf('data:') === 0 ? th : await ejSvgToPng(th); } catch (e) {} } }
    const imgs = await Promise.all(tareas.map(t => cargarImagen(t.imagen)));
    const escudo = club && club.logo_url ? await cargarImagen(club.logo_url) : null;
    const noAptos = await planNoAptosSesion(s);

    // ---------- Dibujo: «la hoja de campo» ----------
    const fases = { 'Calentamiento': FASE[0], 'Parte principal': FASE[1], 'Vuelta a la calma': FASE[2] };
    const colorDe = t => fases[t.seccion] || FASE[1];
    const suave = (c, k) => c.map(v => Math.round(v + (255 - v) * k));
    const tiempoDe = t => { const p = planTareaPartes(t); return p.series > 1 ? (p.series + ' \u00D7 ' + planNum(p.min) + "'" + (p.desc ? ' + ' + planNum(p.desc) + "'" : '')) : ((t.duracion || 0) + "'"); };
    const textoDe = t => limpiar(String(t.objetivo || '').replace(/[0-9#*]\uFE0F?\u20E3/g, ' ')).replace(/^descripci[oó]n( del ejercicio)?\s*:?\s*/i, '');
    // Minuto en que empieza y acaba cada tarea (la pausa anterior va antes del inicio)
    let reloj = 0; const tramos = tareas.map(t => { const pausa = tlcPausa(t), ini = reloj + pausa, fin = ini + (t.duracion || 0); reloj = fin; return { pausa: pausa, ini: ini, fin: fin }; });
    const dFecha = new Date(s.session_date + 'T12:00:00');
    const fechaLarga = (dFecha.toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', '') + ' ' + dFecha.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '')).toUpperCase();

    function cabecera(pagina, total) {
        let tx = M;
        if (escudo) { try { const r = Math.min(14 / escudo.w, 14 / escudo.h); doc.addImage(escudo.data, 'JPEG', M, 8.5 + (14 - escudo.h * r) / 2, escudo.w * r, escudo.h * r); tx = M + 17; } catch (e) {} }
        // Derecha: los minutos de la sesión, en grande, y la fecha a su lado
        doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...GREY);
        doc.text('min', W - M, 16.2, { align: 'right' }); const wMin = doc.getTextWidth('min');
        doc.setFontSize(27); doc.setTextColor(...INK); const totTxt = String(duracionTotal);
        doc.text(totTxt, W - M - wMin - 1.2, 16.2, { align: 'right' }); const wTot = doc.getTextWidth(totTxt) + wMin + 1.2;
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...GREY);
        doc.text(tareas.length + (tareas.length === 1 ? ' tarea' : ' tareas'), W - M, 21, { align: 'right' });
        const xd = W - M - Math.max(wTot, 16) - 5;
        doc.setDrawColor(...LINE); doc.setLineWidth(0.25); doc.line(xd, 9, xd, 21.5);
        doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(...INK);
        doc.text(fechaLarga, xd - 4, 13.2, { align: 'right' }); const wFecha = doc.getTextWidth(fechaLarga);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...GREY);
        const sub2 = [s.session_time ? s.session_time.substring(0, 5) + ' h' : '', total > 1 ? 'Hoja ' + pagina + ' de ' + total : ''].filter(Boolean).join('  \u00B7  ');
        doc.text(sub2 || 'Sesi\u00F3n resumida', xd - 4, 18, { align: 'right' });
        // Izquierda: el nombre de la sesión y, debajo, de quién es
        const anchoNombre = xd - 4 - wFecha - 8 - tx;
        doc.setFont('helvetica', 'bold'); doc.setFontSize(19); doc.setTextColor(...INK);
        doc.text(recortar(limpiar(s.name), anchoNombre), tx, 15.6);
        const quien = [club && club.name ? limpiar(club.name) : '', datosPDF.categoria, datosPDF.temporada, datosPDF.entrenador, s.microciclo ? 'Microciclo ' + limpiar(String(s.microciclo)) : ''].map(v => limpiar(String(v || ''))).filter(Boolean);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...GREY);
        doc.text(recortar(quien.filter((v, i) => quien.indexOf(v) === i).join('  \u00B7  '), anchoNombre), tx, 20.8);
        doc.setDrawColor(...INK); doc.setLineWidth(0.5); doc.line(M, 24.2, W - M, 24.2);
        let y = 26.2;
        if (s.objective) {
            doc.setFont('helvetica', 'bold'); doc.setFontSize(6); doc.setTextColor(...FASE[1]); doc.text('OBJETIVO', M, y + 2.6);
            doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...INK); doc.text(recortar(limpiar(s.objective), CW - 16), M + 14, y + 2.7);
            y += 5.2;
        }
        return y;
    }

    // El minuto a minuto: una regla con toda la sesión; cada tarea ocupa lo que dura
    function regla(y, desde, hasta) {
        const esc = CW / Math.max(1, duracionTotal), yb = y + 4.2, hb = 6.2;
        // rótulos de fase
        let i0 = 0;
        while (i0 < tareas.length) {
            let i1 = i0; while (i1 + 1 < tareas.length && tareas[i1 + 1].seccion === tareas[i0].seccion) i1++;
            const xa = M + (tramos[i0].ini - tramos[i0].pausa) * esc, xb = M + tramos[i1].fin * esc, col = colorDe(tareas[i0]);
            const minF = tramos[i1].fin - (tramos[i0].ini - tramos[i0].pausa);
            doc.setFont('helvetica', 'bold'); doc.setFontSize(5.8); doc.setTextColor(...col);
            const rot = tareas[i0].seccion.toUpperCase() + '  \u00B7  ' + minF + "'";
            if (i1 === tareas.length - 1 && doc.getTextWidth(rot) > xb - xa - 1 && i0 > 0) doc.text(rot, W - M, y + 2.6, { align: 'right' });
            else doc.text(recortar(rot, xb - xa - 1), xa, y + 2.6);
            i0 = i1 + 1;
        }
        tareas.forEach((t, i) => {
            const tr = tramos[i], col = colorDe(t), aqui = i >= desde && i < hasta;
            const xp = M + (tr.ini - tr.pausa) * esc, x = M + tr.ini * esc, w = Math.max(0.6, (tr.fin - tr.ini) * esc - 0.5);
            if (tr.pausa) { doc.setFillColor(...SOFT); doc.rect(xp, yb + 1.6, tr.pausa * esc - 0.5, hb - 3.2, 'F'); }
            doc.setFillColor(...suave(col, aqui ? 0.82 : 0.93)); doc.rect(x, yb, w, hb, 'F');
            doc.setFillColor(...(aqui ? col : suave(col, 0.55))); doc.rect(x, yb, Math.min(w, 5.4), hb, 'F');
            if (w >= 4) { doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(255, 255, 255); doc.text(String(i + 1), x + Math.min(w, 5.4) / 2, yb + 4.25, { align: 'center' }); }
            if (w > 16) {
                doc.setFont('helvetica', 'bold'); doc.setFontSize(6.6); doc.setTextColor(...(aqui ? INK : GREY));
                const tt = tiempoDe(t), wt = doc.getTextWidth(tt); doc.text(tt, x + w - 1.5, yb + 4.1, { align: 'right' });
                doc.setFont('helvetica', 'normal');
                if (w - 5.4 - wt - 6 > 8) doc.text(recortar(limpiar(t.tema || t.titulo), w - 5.4 - wt - 5), x + 7, yb + 4.1);
            }
        });
        // marcas de minuto en cada cambio de tarea
        doc.setFont('helvetica', 'normal'); doc.setFontSize(5.6); doc.setTextColor(...GREY);
        let ultimaX = -99; const marcas = [0].concat(tramos.map(tr => tr.fin));
        marcas.forEach((m, i) => { const x = M + m * esc, fin = i === marcas.length - 1; if (!fin && x - ultimaX < 7) return; if (fin && x - ultimaX < 7) return; doc.text(m + "'", fin ? W - M : x, yb + hb + 2.6, fin ? { align: 'right' } : {}); ultimaX = x; });
        return yb + hb + 5;
    }

    // Jugadores disponibles y no aptos (solo en la primera hoja)
    function disponibles(yIni) {
        const lista = Array.isArray(s.players) ? s.players.filter(j => j && j.name) : [];
        if (!lista.length) return yIni;
        const grupos = [['POR', ['POR']], ['DEF', ['LD','LI','CAD','CAI','DCD','DCC','DCI']], ['MED', ['PIV','MCD','MC','MCI','MD','MI','ID','II','MP']], ['ATA', ['ED','EI','DC']]];
        const porDorsal = (a, b) => (parseInt(a.shirt_number) || 999) - (parseInt(b.shirt_number) || 999);
        const usados = new Set(), piezas = [];
        const anadirGrupo = (nombre, js) => {
            if (!js.length) return;
            piezas.push({ t: nombre + ' ' + js.length, b: true });
            js.forEach(j => { usados.add(j); piezas.push({ t: (j.shirt_number || '?') + '.' + limpiar(j.name), b: false }); });
        };
        grupos.forEach(g => anadirGrupo(g[0], lista.filter(j => g[1].indexOf(planPosCodigo(j.position)) > -1).sort(porDorsal)));
        anadirGrupo('OTROS', lista.filter(j => !usados.has(j)).sort(porDorsal));
        const nPor = lista.filter(j => planPosCodigo(j.position) === 'POR').length; const rotDisp = 'DISPONIBLES ' + lista.length + '  (' + (lista.length - nPor) + '+' + nPor + ')'; doc.setFont('helvetica', 'bold'); doc.setFontSize(6); const FS = 6.8, LH = 3.4, x0 = Math.max(M + 26, M + doc.getTextWidth(rotDisp) + 4), xMax = M + CW;
        piezas.forEach(pz => { doc.setFont('helvetica', pz.b ? 'bold' : 'normal'); doc.setFontSize(pz.b ? 6.2 : FS); pz.w = doc.getTextWidth(pz.t); });
        let px = x0, linea = 0;
        piezas.forEach((pz, i) => {
            if (pz.b && px > x0) px += 2.5;
            const need = pz.w + (pz.b && piezas[i + 1] ? 1.8 + piezas[i + 1].w : 0);
            if (px + need > xMax && px > x0) { linea++; px = x0; }
            pz.x = px; pz.l = linea;
            px += pz.w + (pz.b ? 1.8 : 2.6);
        });
        const piezasNA = [], lineaNA0 = linea + 1;
        if (noAptos.length) {
            doc.setFont('helvetica', 'normal'); doc.setFontSize(FS);
            px = x0; linea = lineaNA0;
            noAptos.forEach(j => {
                const t = (j.shirt_number || '?') + '.' + limpiar(j.name), w = doc.getTextWidth(t);
                if (px + w > xMax && px > x0) { linea++; px = x0; }
                piezasNA.push({ t: t, x: px, l: linea });
                px += w + 2.6;
            });
        }
        const y0 = yIni - 1.2, alto = (linea + 1) * LH + 1.6;
        doc.setFont('helvetica', 'bold'); doc.setFontSize(6); doc.setTextColor(...INK);
        doc.text(rotDisp, M, y0 + 3.2);
        piezas.forEach(pz => {
            doc.setFont('helvetica', pz.b ? 'bold' : 'normal'); doc.setFontSize(pz.b ? 6.2 : FS);
            if (pz.b) doc.setTextColor(...FASE[1]); else doc.setTextColor(...TEXTO);
            doc.text(pz.t, pz.x, y0 + 3.2 + pz.l * LH);
        });
        if (piezasNA.length) {
            doc.setFont('helvetica', 'bold'); doc.setFontSize(6); doc.setTextColor(185, 28, 28);
            doc.text('NO APTOS ' + noAptos.length, M, y0 + 3.2 + lineaNA0 * LH);
            doc.setFont('helvetica', 'normal'); doc.setFontSize(FS); doc.setTextColor(127, 29, 29);
            piezasNA.forEach(pz => doc.text(pz.t, pz.x, y0 + 3.2 + pz.l * LH));
        }
        doc.setDrawColor(...LINE); doc.setLineWidth(0.2); doc.line(M, y0 + alto + 0.6, W - M, y0 + alto + 0.6);
        return y0 + alto + 3;
    }

    // Equipos de la tarea (si los tiene): mismo contenido que antes, dentro de la caja que se le da
    function equipos(eqS, tx, ty, tw, altoMax, fsE, lhE) {
        const nomDe = id => { const j = (s.players || []).find(p => String(p.id) === String(id)); return j ? ((j.shirt_number ? j.shirt_number + '.' : '') + limpiar(j.name)) : '?'; };
        const pal = [[24, 95, 165], [163, 45, 45], [15, 110, 86], [133, 79, 11], [124, 58, 237], [157, 23, 77]];
        const maxE = Math.max(1, Math.floor(altoMax / lhE)); let ly = ty, usadas = 0, corte = false;
        eqS.forEach((sr, si) => {
            const pre = eqS.length > 1 ? 'S' + (si + 1) + ' ' : '';
            const filas = (sr.equipos || []).map((e, i) => { const pt = (e.peto && typeof EQ_PETOS !== 'undefined' && EQ_PETOS[e.peto]) ? EQ_PETOS[e.peto] : null; return { tit: pre + e.nombre + (pt ? ' (' + pt.nombre.toLowerCase() + ')' : '') + ' (' + (e.jugadores || []).length + ')', jug: e.jugadores || [], col: pt ? pt.rgb : pal[i % pal.length], bl: e.peto === 'blanco' }; });
            if ((sr.comodines || []).length) filas.push({ tit: pre + 'Comodines (' + sr.comodines.length + ')', jug: sr.comodines, col: [107, 114, 128], bl: false });
            filas.filter(f => f.jug.length).forEach(f => {
                if (corte) return;
                doc.setFontSize(fsE); doc.setFont('helvetica', 'bold'); const tit = f.tit + ':'; const wT = doc.getTextWidth(tit) + 1.5; doc.setFont('helvetica', 'normal');
                let ls = doc.splitTextToSize(f.jug.map(nomDe).join(', '), tw - 4 - wT);
                if (usadas + ls.length > maxE) { ls = ls.slice(0, Math.max(0, maxE - usadas)); if (!ls.length) { corte = true; return; } ls[ls.length - 1] = recortar(ls[ls.length - 1] + '\u2026', tw - 4 - wT); corte = true; }
                doc.setFillColor(f.col[0], f.col[1], f.col[2]); doc.setDrawColor(150, 150, 150); doc.setLineWidth(0.2); doc.circle(tx + 1.2, ly - 0.9, 1.1, f.bl ? 'FD' : 'F');
                doc.setFont('helvetica', 'bold'); doc.setTextColor(...INK); doc.text(tit, tx + 3.2, ly);
                doc.setFont('helvetica', 'normal'); doc.setTextColor(...TEXTO); doc.text(ls, tx + 3.2 + wT, ly, { lineHeightFactor: lhE / (fsE * 0.3528) });
                ly += ls.length * lhE; usadas += ls.length;
            });
        });
    }

    // Párrafo que ocupa como mucho el alto que se le da; si no cabe, acaba en puntos suspensivos
    function parrafo(txt, tx, ty, tw, altoMax, fs, lh) {
        doc.setFont('helvetica', 'normal'); doc.setFontSize(fs); doc.setTextColor(...TEXTO);
        const lineas = doc.splitTextToSize(txt || '\u2014', tw), maxL = Math.max(1, Math.floor(altoMax / lh));
        const mostrar = lineas.slice(0, maxL); if (lineas.length > maxL) mostrar[maxL - 1] = recortar(mostrar[maxL - 1] + '\u2026', tw);
        doc.text(mostrar, tx, ty, { lineHeightFactor: lh / (fs * 0.3528) });
    }

    function tarea(t, img, idx, x, y, w, h, cols, conDatos) {
        const col = colorDe(t), tr = tramos[idx], pad = 3, ancha = cols <= 2;
        doc.setDrawColor(...LINE); doc.setLineWidth(0.25); doc.setFillColor(255, 255, 255); doc.roundedRect(x, y, w, h, 1.8, 1.8, 'FD');
        // Número de la tarea
        doc.setFillColor(...col); doc.roundedRect(x + pad, y + pad, 8.4, 8.4, 1.5, 1.5, 'F');
        doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(255, 255, 255); doc.text(String(idx + 1), x + pad + 4.2, y + pad + 5.9, { align: 'center' });
        // Arriba a la derecha: lo que dura y en qué minutos cae
        const tt = tiempoDe(t); doc.setFontSize(tt.length > 5 ? 10.5 : 14); doc.setTextColor(...INK);
        doc.text(tt, x + w - pad, y + pad + 4.6, { align: 'right' }); const wT = doc.getTextWidth(tt);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(6.2); doc.setTextColor(...GREY); const minTxt = 'min ' + tr.ini + '\u2013' + tr.fin;
        doc.text(minTxt, x + w - pad, y + pad + 8, { align: 'right' }); const wD = Math.max(wT, doc.getTextWidth(minTxt));
        // Fase y título (hasta dos líneas)
        const xt = x + pad + 8.4 + 2.6, wt = w - pad - (xt - x) - wD - 3.5;
        doc.setFont('helvetica', 'bold'); doc.setFontSize(5.6); doc.setTextColor(...col); doc.text(t.seccion.toUpperCase(), xt, y + pad + 1.9);
        const fsT = ancha ? 10 : 8.6, lhT = ancha ? 3.9 : 3.4; doc.setFontSize(fsT); doc.setTextColor(...INK);
        let lt = doc.splitTextToSize(limpiar(t.titulo) || 'Tarea ' + (idx + 1), wt); if (lt.length > 2) { lt = lt.slice(0, 2); lt[1] = recortar(lt[1] + '\u2026', wt); }
        doc.text(lt, xt, y + pad + 5.6, { lineHeightFactor: lhT / (fsT * 0.3528) });
        const cab = pad + 5.6 + lhT + 2.4;   // alto fijo de la cabecera: todas las tarjetas quedan alineadas
        // Datos de la tarea: solo los que están rellenos
        const datos = [['Jugadores', t.jugadores], ['Espacio', t.espacio], ['Tema', t.tema], ['Material', t.material]].map(d => [d[0], limpiar(String(d[1] == null ? '' : d[1]))]).filter(d => d[1]).slice(0, ancha ? 4 : 3);
        const eqS = ((t.equipos && t.equipos.series) || []).filter(sr => (sr.equipos || []).some(e => e.jugadores && e.jugadores.length) || (sr.comodines || []).length);
        const dibujo = (bx, by, bw, bh) => {
            if (img) { const r = Math.min(bw / img.w, bh / img.h), dw = img.w * r, dh = img.h * r; try { doc.addImage(img.data, 'JPEG', bx + (bw - dw) / 2, by + (bh - dh) / 2, dw, dh); } catch (e) {} }
            else { doc.setFillColor(...SOFT); doc.roundedRect(bx, by, bw, bh, 1.2, 1.2, 'F'); doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(...GREY); doc.text('Sin dibujo', bx + bw / 2, by + bh / 2 + 1, { align: 'center' }); }
        };
        const rotulo = (txt, rx, ry) => { doc.setFont('helvetica', 'bold'); doc.setFontSize(5.4); doc.setTextColor(...GREY); doc.text(txt.toUpperCase(), rx, ry); };
        if (ancha) {
            // Tarjeta ancha: a la izquierda el dibujo, sus datos y renglones para apuntar; a la derecha, la explicación
            const iw = (w - 2 * pad) * (cols === 1 ? 0.66 : 0.6), altoCol = h - cab - pad, ihMax = altoCol - (datos.length ? 8.4 : 0);
            const ih = img ? Math.min(ihMax, iw * img.h / img.w) : Math.min(ihMax, iw * 0.6);
            if (img) { const r = Math.min(iw / img.w, ih / img.h); try { doc.addImage(img.data, 'JPEG', x + pad, y + cab, img.w * r, img.h * r); } catch (e) {} } else dibujo(x + pad, y + cab, iw, ih);
            let ly = y + cab + ih + 2.2;
            if (datos.length) {
                const an = iw / datos.length;
                datos.forEach((d, i) => { const dx = x + pad + i * an; if (i) { doc.setDrawColor(...LINE); doc.setLineWidth(0.2); doc.line(dx - 1.5, ly, dx - 1.5, ly + 5.6); } rotulo(d[0], dx, ly + 1.7); doc.setFont('helvetica', 'bold'); doc.setFontSize(7.8); doc.setTextColor(...INK); doc.text(recortar(d[1], an - 3), dx, ly + 5.3); });
                ly += 8.4;
            }
            // Si sobra sitio bajo el dibujo, renglones para apuntar a mano en el campo
            const sobra = y + h - pad - ly;
            if (sobra >= 9) {
                rotulo('Apuntes', x + pad, ly + 1.8); doc.setDrawColor(...LINE); doc.setLineWidth(0.25); doc.setLineDashPattern([0.5, 1], 0);
                for (let ry = ly + 6.4; ry <= y + h - pad - 0.4; ry += 5.2) doc.line(x + pad, ry, x + pad + iw, ry);
                doc.setLineDashPattern([], 0);
            }
            const cx = x + pad + iw + 4.5, cw = x + w - pad - cx, cy = y + cab + 0.4;
            if (eqS.length) { rotulo('Equipos', cx, cy + 1.6); equipos(eqS, cx, cy + 5.4, cw + 4, y + h - pad - cy - 5, 6.8, 3.0); }
            else parrafo(textoDe(t), cx, cy + 2.2, cw, y + h - pad - cy - 1.5, 7.4, 3.2);
        } else {
            // Tarjeta estrecha: el dibujo arriba, los datos en una línea y la explicación debajo
            const hd = conDatos ? 7.2 : 0, ht = eqS.length ? 21 : 13.2, ih = h - cab - hd - ht - pad - 1.2;
            dibujo(x + pad, y + cab, w - 2 * pad, ih);
            let cy = y + cab + ih + 1.6; const cx = x + pad, cw = w - 2 * pad;
            if (datos.length) {
                const an = cw / datos.length;
                datos.forEach((d, i) => { const dx = cx + i * an; if (i) { doc.setDrawColor(...LINE); doc.setLineWidth(0.2); doc.line(dx - 1.5, cy, dx - 1.5, cy + 5.6); } rotulo(d[0], dx, cy + 1.7); doc.setFont('helvetica', 'bold'); doc.setFontSize(7.6); doc.setTextColor(...INK); doc.text(recortar(d[1], an - 3), dx, cy + 5.2); });
            }
            cy += hd;
            if (eqS.length) { rotulo('Equipos', cx, cy + 1.8); equipos(eqS, cx, cy + 5.2, cw + 4, y + h - pad - cy - 4.6, 6.2, 2.75); }
            else parrafo(textoDe(t), cx, cy + 2.6, cw, y + h - pad - cy - 0.8, 6.9, 2.95);
        }
    }

    const porPagina = 6, total = Math.ceil(tareas.length / porPagina);
    for (let p = 0; p < total; p++) {
        if (p > 0) doc.addPage();
        const lote = tareas.slice(p * porPagina, (p + 1) * porPagina);
        let y = cabecera(p + 1, total);
        y = regla(y, p * porPagina, p * porPagina + lote.length);
        if (p === 0) y = disponibles(y);
        const cols = lote.length === 1 ? 1 : lote.length <= 4 ? 2 : 3, rows = Math.max(1, Math.ceil(lote.length / cols));
        const gap = 3.5, cw = (CW - gap * (cols - 1)) / cols, ch = Math.min((H - 8 - y - gap * (rows - 1)) / rows, cols === 3 ? 110 : cols === 2 ? 100 : 150);
        const conDatos = lote.some(t => [t.jugadores, t.espacio, t.tema, t.material].some(v => limpiar(String(v == null ? '' : v))));
        lote.forEach((t, i) => { const c = i % cols, r = Math.floor(i / cols); tarea(t, imgs[p * porPagina + i], p * porPagina + i, M + c * (cw + gap), y + r * (ch + gap), cw, ch, cols, conDatos); });
        doc.setFont('helvetica', 'normal'); doc.setFontSize(6.2); doc.setTextColor(...GREY);
        doc.text('TopLiderCoach \u00B7 toplidercoach.com', M, H - 3.5);
        if (s.notes && p === total - 1) doc.text(recortar('Notas: ' + limpiar(s.notes), 190), W - M, H - 3.5, { align: 'right' });
    }
    doc.save('sesion_resumida_' + (s.name || 'sesion').replace(/\s+/g, '_') + '.pdf');
}
