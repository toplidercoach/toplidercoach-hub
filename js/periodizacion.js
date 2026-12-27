// ========== PERIODIZACION.JS - TopLiderCoach HUB ==========
// Planificación por macrociclos, mesociclos y microciclos
// Archivo independiente — no modifica ningún otro módulo

// =============================================
// ESTADO
// =============================================
var pdz = {
    periodos: [],
    seleccionadoId: null,
    sesionesPeriodo: [],
    vista: 'timeline'
};

// =============================================
// COLORES POR DEFECTO SEGÚN TIPO
// =============================================
var PDZ_COLORES = {
    macro: ['#ef4444','#3b82f6','#6b7280','#8b5cf6','#f59e0b','#10b981'],
    meso:  ['#f97316','#06b6d4','#ec4899','#84cc16','#a855f7','#14b8a6'],
    micro: ['#22c55e','#0ea5e9','#f43f5e','#eab308','#6366f1','#2dd4bf']
};

var PDZ_FOCUS_TAGS = [
    'Acumulacion','Transformacion','Realizacion','Recuperacion',
    'Tapering','Fuerza','Velocidad','Resistencia','Tactico',
    'Pretemporada','Competicion','Transicion'
];

// =============================================
// INIT
// =============================================
function initPeriodizacion() {
    var root = document.getElementById('periodizacion-root');
    if (!root) return;
    pdzRenderMain();
    pdzCargarPeriodos();
}

// =============================================
// RENDER PRINCIPAL
// =============================================
function pdzRenderMain() {
    var root = document.getElementById('periodizacion-root');
    if (!root) return;

    root.innerHTML = '' +
    '<div style="max-width:1200px;margin:0 auto;padding:10px 0">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;flex-wrap:wrap;gap:10px">' +
            '<h2 style="margin:0;font-size:20px;color:#0f172a;display:flex;align-items:center;gap:8px"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18M8 15h3"/></svg>Periodización</h2>' +
                '<button onclick="pdzMostrarAyuda()" style="padding:5px 12px;background:#1e293b;border:1px solid #475569;color:#e2e8f0;border-radius:6px;cursor:pointer;font-size:12px;display:inline-flex;align-items:center;gap:6px"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17h.01"/></svg>Guía rápida</button>' +
            '<div style="display:flex;gap:8px">' +
                '<button onclick="pdzMostrarFormulario(\'macro\')" style="padding:8px 16px;background:#ef4444;border:none;color:#fff;border-radius:8px;cursor:pointer;font-size:13px;font-weight:600">+ Macrociclo</button>' +
                '<button onclick="pdzMostrarFormulario(\'meso\')" style="padding:8px 16px;background:#f97316;border:none;color:#fff;border-radius:8px;cursor:pointer;font-size:13px;font-weight:600">+ Mesociclo</button>' +
                '<button onclick="pdzMostrarFormulario(\'micro\')" style="padding:8px 16px;background:#22c55e;border:none;color:#fff;border-radius:8px;cursor:pointer;font-size:13px;font-weight:600">+ Microciclo</button>' +
            '</div>' +
        '</div>' +
        '<div id="pdz-timeline"></div>' +
        '<div id="pdz-form-area" style="display:none"></div>' +
        '<div id="pdz-detalle-area" style="display:none"></div>' +
    '</div>';
}

// =============================================
// CARGAR PERIODOS DESDE SUPABASE
// =============================================
async function pdzCargarPeriodos() {
    if (!clubId || !seasonId) {
        document.getElementById('pdz-timeline').innerHTML = '<div style="text-align:center;padding:40px;color:#9ca3af"><p>Configura un club y temporada activa en Mi Club.</p></div>';
        return;
    }

    try {
        var { data, error } = await supabaseClient
            .from('training_periods')
            .select('*')
            .eq('club_id', clubId)
            .eq('season_id', seasonId)
            .order('date_start', { ascending: true });

        if (error) throw error;
        pdz.periodos = data || [];
        pdzRenderTimeline();
    } catch(err) {
        showToast('Error cargando periodos: ' + err.message);
    }
}

// =============================================
// RENDER TIMELINE
// =============================================
function pdzRenderTimelineAntiguo() {
    var container = document.getElementById('pdz-timeline');
    if (!container) return;

    if (pdz.periodos.length === 0) {
        container.innerHTML = '' +
            '<div style="text-align:center;padding:60px 20px;background:#0f172a;border:1px solid #1e3a5f;border-radius:12px">' +
                '<div style="font-size:48px;margin-bottom:16px">📅</div>' +
                '<h3 style="color:#e2e8f0;margin:0 0 8px">Sin periodos de entrenamiento</h3>' +
                '<p style="color:#9ca3af;margin:0 0 20px;font-size:14px">Empieza creando un macrociclo para tu temporada</p>' +
                '<button onclick="pdzMostrarFormulario(\'macro\')" style="padding:10px 24px;background:#ef4444;border:none;color:#fff;border-radius:8px;cursor:pointer;font-size:14px;font-weight:600">+ Crear primer Macrociclo</button>' +
            '</div>';
        return;
    }

    var macros = pdz.periodos.filter(function(p) { return p.type === 'macro'; });
    var mesos = pdz.periodos.filter(function(p) { return p.type === 'meso'; });
    var micros = pdz.periodos.filter(function(p) { return p.type === 'micro'; });

    var html = '<div style="background:#0f172a;border:1px solid #1e3a5f;border-radius:12px;padding:20px">';

    html += '<div style="margin-bottom:16px">';
    html += '<div style="font-size:10px;color:#9ca3af;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px">Macrociclos</div>';
    html += '<div style="display:flex;gap:4px;flex-wrap:wrap">';
    if (macros.length === 0) { html += '<div style="flex:1;height:36px;border:1px dashed #334155;border-radius:6px;display:flex;align-items:center;justify-content:center;color:#64748b;font-size:12px">Sin macrociclos</div>'; }
    else { macros.forEach(function(p) { html += pdzBarraHtml(p); }); }
    html += '</div></div>';

    html += '<div style="margin-bottom:16px">';
    html += '<div style="font-size:10px;color:#9ca3af;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px">Mesociclos</div>';
    html += '<div style="display:flex;gap:3px;flex-wrap:wrap">';
    if (mesos.length === 0) { html += '<div style="flex:1;height:30px;border:1px dashed #334155;border-radius:4px;display:flex;align-items:center;justify-content:center;color:#64748b;font-size:11px">Sin mesociclos</div>'; }
    else { mesos.forEach(function(p) { html += pdzBarraHtml(p); }); }
    html += '</div></div>';

    html += '<div>';
    html += '<div style="font-size:10px;color:#9ca3af;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px">Microciclos</div>';
    html += '<div style="display:flex;gap:2px;flex-wrap:wrap">';
    if (micros.length === 0) { html += '<div style="flex:1;height:24px;border:1px dashed #334155;border-radius:4px;display:flex;align-items:center;justify-content:center;color:#64748b;font-size:10px">Sin microciclos</div>'; }
    else { micros.forEach(function(p) { html += pdzBarraHtml(p); }); }
    html += '</div></div>';

    html += '</div>';
    container.innerHTML = html;
}

function pdzBarraHtml(p) {
    var alturas = { macro: '36px', meso: '30px', micro: '24px' };
    var fontSize = p.type === 'micro' ? '10px' : (p.type === 'meso' ? '11px' : '12px');
    var inicio = new Date(p.date_start + 'T12:00:00');
    var fin = new Date(p.date_end + 'T12:00:00');
    var dias = Math.max(1, Math.round((fin - inicio) / 86400000));
    var flexVal = Math.max(1, dias);
    var fechaCorta = inicio.getDate() + '/' + (inicio.getMonth()+1) + ' - ' + fin.getDate() + '/' + (fin.getMonth()+1);

    return '<div onclick="pdzMostrarDetalle(\'' + p.id + '\')" style="flex:' + flexVal + ';height:' + alturas[p.type] + ';background:' + (p.color || '#3b82f6') + ';border-radius:6px;display:flex;align-items:center;justify-content:center;padding:0 8px;cursor:pointer;min-width:60px;overflow:hidden;position:relative;transition:opacity 0.2s" title="' + p.name + ' (' + fechaCorta + ')">' +
        '<span style="color:#fff;font-size:' + fontSize + ';font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + p.name + '</span></div>';
}

// =============================================
// FORMULARIO CREAR/EDITAR PERIODO
// =============================================
function pdzMostrarFormulario(tipo, editarId) {
    var formArea = document.getElementById('pdz-form-area');
    var detalleArea = document.getElementById('pdz-detalle-area');
    if (detalleArea) detalleArea.style.display = 'none';
    formArea.style.display = 'block';

    var periodo = editarId ? pdz.periodos.find(function(p) { return p.id === editarId; }) : null;
    var esEditar = !!periodo;
    var tipoLabel = { macro: 'Macrociclo', meso: 'Mesociclo', micro: 'Microciclo' };
    var titulo = esEditar ? ('Editar ' + tipoLabel[tipo]) : ('Nuevo ' + tipoLabel[tipo]);

    var padresHtml = '<option value="">— Sin padre —</option>';
    if (tipo === 'meso') {
        pdz.periodos.filter(function(p) { return p.type === 'macro'; }).forEach(function(p) {
            var sel = (periodo && periodo.parent_id === p.id) ? ' selected' : '';
            padresHtml += '<option value="' + p.id + '"' + sel + '>' + p.name + '</option>';
        });
    } else if (tipo === 'micro') {
        pdz.periodos.filter(function(p) { return p.type === 'meso'; }).forEach(function(p) {
            var sel = (periodo && periodo.parent_id === p.id) ? ' selected' : '';
            padresHtml += '<option value="' + p.id + '"' + sel + '>' + p.name + '</option>';
        });
    }

    var tagsActuales = (periodo && periodo.focus_tags) ? periodo.focus_tags : [];
    var tagsHtml = PDZ_FOCUS_TAGS.map(function(tag) {
        var checked = tagsActuales.indexOf(tag) >= 0 ? ' checked' : '';
        return '<label style="display:flex;align-items:center;gap:5px;font-size:12px;color:#cbd5e1;cursor:pointer;padding:4px 8px;background:#1e293b;border-radius:6px"><input type="checkbox" class="pdz-tag-check" value="' + tag + '"' + checked + '> ' + tag + '</label>';
    }).join('');

    var coloresDisponibles = PDZ_COLORES[tipo] || PDZ_COLORES.macro;
    var colorActual = periodo ? periodo.color : coloresDisponibles[0];
    var coloresHtml = coloresDisponibles.map(function(c) {
        var borde = c === colorActual ? '3px solid #fff' : '2px solid #475569';
        return '<div onclick="document.getElementById(\'pdz-color\').value=\'' + c + '\';this.parentNode.querySelectorAll(\'div\').forEach(function(d){d.style.border=\'2px solid #475569\'});this.style.border=\'3px solid #fff\'" style="width:28px;height:28px;border-radius:50%;background:' + c + ';cursor:pointer;border:' + borde + '"></div>';
    }).join('');

    formArea.innerHTML = '' +
    '<div style="background:#0f172a;border:1px solid #1e3a5f;border-radius:12px;padding:20px;margin-top:16px">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px"><h3 style="margin:0;color:#e2e8f0;font-size:16px">' + titulo + '</h3><button onclick="pdzCerrarFormulario()" style="background:none;border:none;color:#9ca3af;font-size:20px;cursor:pointer">✕</button></div>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">' +
            '<div style="grid-column:1/-1"><label style="font-size:12px;color:#9ca3af;display:block;margin-bottom:4px">Nombre *</label><input type="text" id="pdz-nombre" value="' + (periodo ? pdzEsc(periodo.name) : '') + '" placeholder="Ej: Pretemporada" style="width:100%;padding:8px 12px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:14px"></div>' +
            '<div><label style="font-size:12px;color:#9ca3af;display:block;margin-bottom:4px">Fecha inicio *</label><input type="date" id="pdz-inicio" value="' + (periodo ? periodo.date_start : '') + '" style="width:100%;padding:8px 12px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:14px"></div>' +
            '<div><label style="font-size:12px;color:#9ca3af;display:block;margin-bottom:4px">Fecha fin *</label><input type="date" id="pdz-fin" value="' + (periodo ? periodo.date_end : '') + '" style="width:100%;padding:8px 12px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:14px"></div>' +
            (tipo !== 'macro' ? '<div><label style="font-size:12px;color:#9ca3af;display:block;margin-bottom:4px">Pertenece a</label><select id="pdz-padre" style="width:100%;padding:8px 12px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:14px">' + padresHtml + '</select></div>' : '<div></div>') +
            '<div><label style="font-size:12px;color:#9ca3af;display:block;margin-bottom:4px">Color</label><input type="hidden" id="pdz-color" value="' + colorActual + '"><div style="display:flex;gap:6px;flex-wrap:wrap">' + coloresHtml + '</div></div>' +
            '<div style="grid-column:1/-1"><label style="font-size:12px;color:#9ca3af;display:block;margin-bottom:4px">Objetivo</label><textarea id="pdz-objetivo" rows="2" placeholder="Objetivo del periodo..." style="width:100%;padding:8px 12px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px;resize:vertical">' + (periodo ? pdzEsc(periodo.objective || '') : '') + '</textarea></div>' +
            '<div style="grid-column:1/-1"><label style="font-size:12px;color:#9ca3af;display:block;margin-bottom:4px">Foco del periodo</label><div style="display:flex;flex-wrap:wrap;gap:6px">' + tagsHtml + '</div></div>' +
        '</div>' +
        '<div style="display:flex;gap:10px;justify-content:flex-end;margin-top:16px">' +
            '<button onclick="pdzCerrarFormulario()" style="padding:8px 20px;background:#1e293b;border:1px solid #475569;color:#9ca3af;border-radius:8px;cursor:pointer;font-size:13px">Cancelar</button>' +
            '<button onclick="pdzGuardarPeriodo(\'' + tipo + '\', ' + (esEditar ? '\'' + editarId + '\'' : 'null') + ')" style="padding:8px 20px;background:#3b82f6;border:none;color:#fff;border-radius:8px;cursor:pointer;font-size:13px;font-weight:600">' + (esEditar ? 'Guardar cambios' : 'Crear ' + tipoLabel[tipo]) + '</button>' +
        '</div>' +
    '</div>';
    formArea.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function pdzCerrarFormulario() {
    var formArea = document.getElementById('pdz-form-area');
    if (formArea) formArea.style.display = 'none';
}

// =============================================
// GUARDAR PERIODO
// =============================================
async function pdzGuardarPeriodo(tipo, editarId) {
    var nombre = document.getElementById('pdz-nombre').value.trim();
    var inicio = document.getElementById('pdz-inicio').value;
    var fin = document.getElementById('pdz-fin').value;
    var color = document.getElementById('pdz-color').value;
    var objetivo = document.getElementById('pdz-objetivo').value.trim();
    var padreEl = document.getElementById('pdz-padre');
    var parentId = padreEl ? padreEl.value : null;
    var tags = [];
    document.querySelectorAll('.pdz-tag-check:checked').forEach(function(cb) { tags.push(cb.value); });

    if (!nombre) { showToast('El nombre es obligatorio'); return; }
    if (!inicio || !fin) { showToast('Las fechas son obligatorias'); return; }
    if (new Date(fin) < new Date(inicio)) { showToast('La fecha fin debe ser posterior al inicio'); return; }

    var datos = { club_id: clubId, season_id: seasonId, type: tipo, name: nombre, date_start: inicio, date_end: fin, color: color, objective: objetivo || null, parent_id: parentId || null, focus_tags: tags };

    try {
        if (editarId) {
            var { error } = await supabaseClient.from('training_periods').update(datos).eq('id', editarId);
            if (error) throw error;
            showToast('Periodo actualizado');
        } else {
            var { error } = await supabaseClient.from('training_periods').insert(datos);
            if (error) throw error;
            showToast('Periodo creado');
        }
        pdzCerrarFormulario();
        pdzCargarPeriodos();
    } catch(err) { showToast('Error: ' + err.message); }
}

// =============================================
// DETALLE DE UN PERIODO
// =============================================
async function pdzMostrarDetalle(id) {
    var periodo = pdz.periodos.find(function(p) { return p.id === id; });
    if (!periodo) return;
    pdz.seleccionadoId = id;
    var formArea = document.getElementById('pdz-form-area');
    var detalleArea = document.getElementById('pdz-detalle-area');
    if (formArea) formArea.style.display = 'none';
    detalleArea.style.display = 'block';

    var tipoLabel = { macro: 'Macrociclo', meso: 'Mesociclo', micro: 'Microciclo' };
    var inicio = new Date(periodo.date_start + 'T12:00:00');
    var fin = new Date(periodo.date_end + 'T12:00:00');
    var dias = Math.round((fin - inicio) / 86400000) + 1;
    var fechaFmt = function(d) { return d.getDate() + '/' + (d.getMonth()+1) + '/' + d.getFullYear(); };

    var tagsHtml = '';
    if (periodo.focus_tags && periodo.focus_tags.length > 0) {
        tagsHtml = periodo.focus_tags.map(function(t) { return '<span style="padding:3px 10px;background:#1e293b;border:1px solid #334155;border-radius:12px;font-size:11px;color:#94a3b8">' + t + '</span>'; }).join(' ');
    }

    var padreNombre = '';
    if (periodo.parent_id) { var padre = pdz.periodos.find(function(p) { return p.id === periodo.parent_id; }); if (padre) padreNombre = padre.name; }

    var hijos = pdz.periodos.filter(function(p) { return p.parent_id === id; });
    var hijosHtml = '';
    if (hijos.length > 0) {
        hijosHtml = '<div style="margin-top:12px"><div style="font-size:11px;color:#9ca3af;margin-bottom:6px">Periodos dentro:</div>';
        hijos.forEach(function(h) { hijosHtml += '<div onclick="pdzMostrarDetalle(\'' + h.id + '\')" style="display:inline-flex;align-items:center;gap:6px;padding:4px 12px;background:' + (h.color || '#334155') + ';border-radius:6px;margin:2px 4px 2px 0;cursor:pointer;font-size:12px;color:#fff">' + h.name + '</div>'; });
        hijosHtml += '</div>';
    }

    detalleArea.innerHTML = '' +
    '<div style="background:#0f172a;border:1px solid #1e3a5f;border-radius:12px;padding:20px;margin-top:16px">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">' +
            '<div style="display:flex;align-items:center;gap:10px"><div style="width:12px;height:12px;border-radius:50%;background:' + (periodo.color || '#3b82f6') + '"></div><h3 style="margin:0;color:#e2e8f0;font-size:16px">' + periodo.name + '</h3><span style="padding:2px 10px;background:#1e293b;border-radius:4px;font-size:11px;color:#9ca3af">' + tipoLabel[periodo.type] + '</span></div>' +
            '<div style="display:flex;gap:6px"><button onclick="pdzMostrarFormulario(\'' + periodo.type + '\', \'' + id + '\')" style="padding:6px 14px;background:#1e293b;border:1px solid #475569;color:#94a3b8;border-radius:6px;cursor:pointer;font-size:12px">Editar</button><button onclick="pdzEliminarPeriodo(\'' + id + '\')" style="padding:6px 14px;background:#7f1d1d;border:1px solid #dc2626;color:#fca5a5;border-radius:6px;cursor:pointer;font-size:12px">Eliminar</button><button onclick="pdzCompararPeriodo(\'' + id + '\')" style="padding:6px 14px;background:#1e3a5f;border:1px solid #2563eb;color:#93c5fd;border-radius:6px;cursor:pointer;font-size:12px">Comparar</button><button onclick="pdzExportarPDF(\'' + id + '\')" style="padding:6px 14px;background:#4c1d95;border:1px solid #7c3aed;color:#c4b5fd;border-radius:6px;cursor:pointer;font-size:12px">PDF</button><button onclick="document.getElementById(\'pdz-detalle-area\').style.display=\'none\'" style="background:none;border:none;color:#9ca3af;font-size:18px;cursor:pointer">✕</button></div>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;margin-bottom:14px">' +
            '<div style="background:#1e293b;border-radius:8px;padding:10px"><div style="font-size:10px;color:#9ca3af;text-transform:uppercase">Inicio</div><div style="font-size:14px;color:#e2e8f0;font-weight:600">' + fechaFmt(inicio) + '</div></div>' +
            '<div style="background:#1e293b;border-radius:8px;padding:10px"><div style="font-size:10px;color:#9ca3af;text-transform:uppercase">Fin</div><div style="font-size:14px;color:#e2e8f0;font-weight:600">' + fechaFmt(fin) + '</div></div>' +
            '<div style="background:#1e293b;border-radius:8px;padding:10px"><div style="font-size:10px;color:#9ca3af;text-transform:uppercase">Duración</div><div style="font-size:14px;color:#e2e8f0;font-weight:600">' + dias + ' días</div></div>' +
            (padreNombre ? '<div style="background:#1e293b;border-radius:8px;padding:10px"><div style="font-size:10px;color:#9ca3af;text-transform:uppercase">Dentro de</div><div style="font-size:14px;color:#e2e8f0;font-weight:600">' + padreNombre + '</div></div>' : '') +
        '</div>' +
        (periodo.objective ? '<div style="margin-bottom:12px"><div style="font-size:11px;color:#9ca3af;margin-bottom:4px">Objetivo</div><div style="font-size:13px;color:#cbd5e1;background:#1e293b;padding:10px;border-radius:6px">' + periodo.objective + '</div></div>' : '') +
        (tagsHtml ? '<div style="margin-bottom:12px"><div style="font-size:11px;color:#9ca3af;margin-bottom:6px">Foco</div><div style="display:flex;flex-wrap:wrap;gap:4px">' + tagsHtml + '</div></div>' : '') +
        hijosHtml +
        '<div id="pdz-sesiones-periodo" style="margin-top:16px"><div style="color:#64748b;font-size:12px">Cargando sesiones del periodo...</div></div>' +
        '<div id="pdz-carga-periodo" style="margin-top:16px"></div>' +
    '</div>';
    detalleArea.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    pdzCargarSesionesPeriodo(periodo);
    if (typeof pdzCargaMicro === 'function') pdzCargaMicro(periodo);
}

// =============================================
// CARGAR SESIONES DE UN PERIODO (CON MÉTRICAS)
// =============================================
async function pdzCargarSesionesPeriodo(periodo) {
    var container = document.getElementById('pdz-sesiones-periodo');
    if (!container) return;

    try {
        var { data: sesiones, error } = await supabaseClient
            .from('training_sessions')
            .select('id, name, session_date, session_time, warm_up, main_part, cool_down, pre_field_work, post_field_work, rpe, num_players')
            .eq('club_id', clubId)
            .gte('session_date', periodo.date_start)
            .lte('session_date', periodo.date_end)
            .order('session_date');

        if (error) throw error;

        if (!sesiones || sesiones.length === 0) {
            container.innerHTML = '<div style="text-align:center;padding:20px;color:#64748b;font-size:13px">No hay sesiones en este periodo (' + periodo.date_start + ' a ' + periodo.date_end + ')</div>';
            return;
        }

        await pdzAplicarRpeJugadores(sesiones);
        var totalSesiones = sesiones.length;
        var totalMinutos = 0;
        var sesionesConRpe = 0;
        var sumaRpe = 0;

        sesiones.forEach(function(s) {
            totalMinutos += pdzDuracionSesion(s);
            if (s.rpe && s.rpe > 0) { sesionesConRpe++; sumaRpe += parseFloat(s.rpe); }
        });

        var rpeMedia = sesionesConRpe > 0 ? (sumaRpe / sesionesConRpe).toFixed(1) : '—';

        // Asistencia
        var sesionIds = sesiones.map(function(s) { return s.id; });
        var asistenciaMedia = '—';
        try {
            var { data: asistData } = await supabaseClient.from('asistencia_sesiones').select('sesion_id, asistio').in('sesion_id', sesionIds);
            if (asistData && asistData.length > 0) {
                var totalAsistio = asistData.filter(function(a) { return a.asistio === true; }).length;
                asistenciaMedia = Math.round((totalAsistio / asistData.length) * 100) + '%';
            }
        } catch(e) { console.warn('Error asistencia:', e); }

        var acwrInfo = pdzCalcularACWR(sesiones);
        var semanasData = pdzCargaSemanal(sesiones);

        var html = '<div style="font-size:11px;color:#9ca3af;margin-bottom:10px;text-transform:uppercase;letter-spacing:0.5px">Métricas del periodo</div>';

        html += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(90px,1fr));gap:8px;margin-bottom:16px">';
        html += pdzMetricCard(totalSesiones, 'Sesiones', '#3b82f6');
        html += pdzMetricCard(totalMinutos, 'Min totales', '#8b5cf6');
        html += pdzMetricCard(totalSesiones > 0 ? Math.round(totalMinutos / totalSesiones) : 0, 'Min/sesion', '#06b6d4');
        html += pdzMetricCard(rpeMedia, 'RPE medio', '#f59e0b');
        html += pdzMetricCard(asistenciaMedia, 'Asistencia', '#10b981');
          // ACWR de equipo desactivado: es una metrica individual (ver Cargas RPE por jugador)
        html += '</div>';

        if (false) {
            html += '<div style="display:flex;align-items:center;gap:10px;padding:10px 14px;background:#1e293b;border-radius:8px;margin-bottom:16px;border-left:4px solid ' + acwrInfo.color + '"><div style="font-size:20px">' + acwrInfo.emoji + '</div><div><div style="font-size:13px;font-weight:600;color:#e2e8f0">' + acwrInfo.label + '</div><div style="font-size:11px;color:#94a3b8">' + acwrInfo.descripcion + '</div></div></div>';
        } else {
            html += '';
        }

        if (semanasData.length > 1) {
            html += '<div style="margin-bottom:16px"><div style="font-size:11px;color:#9ca3af;margin-bottom:8px;text-transform:uppercase;letter-spacing:0.5px">Carga semanal</div>';
            // Las semanas con RPE se miden en UA (RPE x minutos) y las que no, en minutos:
            // son escalas distintas, asi que cada tipo se dibuja contra su propio maximo.
            var maxRpe = Math.max.apply(null, [0].concat(semanasData.filter(function(s) { return s.cargaRpe; }).map(function(s) { return s.carga; }))) || 1;
            var maxMin = Math.max.apply(null, [0].concat(semanasData.filter(function(s) { return !s.cargaRpe; }).map(function(s) { return s.carga; }))) || 1;
            var hayRpe = semanasData.some(function(s) { return s.cargaRpe; }), hayMin = semanasData.some(function(s) { return !s.cargaRpe && s.carga > 0; });
            html += '<div style="display:flex;align-items:flex-end;gap:4px;height:80px;padding:0 4px">';
            semanasData.forEach(function(sem) {
                var pct = Math.round((sem.carga / (sem.cargaRpe ? maxRpe : maxMin)) * 100);
                var barColor = sem.cargaRpe ? '#f59e0b' : '#3b82f6';
                html += '<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:2px"><div style="font-size:9px;color:#94a3b8">' + sem.carga + (sem.cargaRpe ? '' : (sem.carga > 0 ? ' min' : '')) + '</div><div style="width:100%;height:' + Math.max(4, pct * 0.7) + 'px;background:' + barColor + ';border-radius:3px 3px 0 0"></div><div style="font-size:9px;color:#64748b;white-space:nowrap">' + sem.label + '</div></div>';
            });
            html += '</div>';
            if (hayRpe && hayMin) html += '<div style="font-size:10px;color:#94a3b8;margin-top:6px">Ámbar: carga con RPE (RPE × minutos). Azul: semanas sin RPE, solo minutos. No se comparan entre sí.</div>';
            html += '</div>';
        }

        html += '<div style="font-size:11px;color:#9ca3af;margin-bottom:6px;text-transform:uppercase;letter-spacing:0.5px">Sesiones (' + totalSesiones + ')</div>';
        html += '<div style="display:flex;flex-direction:column;gap:4px">';
        sesiones.forEach(function(s) {
            var fecha = new Date(s.session_date + 'T12:00:00');
            var diaSem = ['DOM','LUN','MAR','MIE','JUE','VIE','SAB'][fecha.getDay()];
            var totalEj = ((s.warm_up||[]).length) + ((s.main_part||[]).length) + ((s.cool_down||[]).length) + ((s.pre_field_work||[]).length) + ((s.post_field_work||[]).length);
            var duracion = pdzDuracionSesion(s);
            var hora = s.session_time ? s.session_time.slice(0,5) : '';
            var rpeBadge = s.rpe ? '<span style="padding:1px 6px;background:#78350f;border-radius:4px;font-size:10px;color:#fbbf24">RPE ' + s.rpe + '</span>' : '';
            html += '<div onclick="cargarSesionEnEditor(\'' + s.id + '\')" style="display:flex;align-items:center;gap:10px;padding:8px 12px;background:#1e293b;border-radius:6px;cursor:pointer;transition:background 0.2s" onmouseenter="this.style.background=\'#253348\'" onmouseleave="this.style.background=\'#1e293b\'">';
            html += '<span style="color:#64748b;font-size:11px;min-width:32px">' + diaSem + '</span>';
            html += '<span style="color:#94a3b8;font-size:12px;min-width:45px">' + fecha.getDate() + '/' + (fecha.getMonth()+1) + '</span>';
            html += (hora ? '<span style="color:#64748b;font-size:11px">' + hora + '</span>' : '');
            html += '<span style="color:#e2e8f0;font-size:13px;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + s.name + '</span>';
            html += rpeBadge;
            html += '<span style="color:#64748b;font-size:11px">' + duracion + 'min</span>';
            html += '<span style="color:#64748b;font-size:11px">' + totalEj + ' ej</span></div>';
        });
        html += '</div>';
        container.innerHTML = html;
    } catch(err) {
        container.innerHTML = '<div style="color:#ef4444;font-size:12px">Error: ' + err.message + '</div>';
    }
}

// =============================================
// ELIMINAR PERIODO
// =============================================
async function pdzEliminarPeriodo(id) {
    if (!await showConfirm('¿Eliminar este periodo?')) return;
    try {
        var { error } = await supabaseClient.from('training_periods').delete().eq('id', id);
        if (error) throw error;
        showToast('Periodo eliminado');
        document.getElementById('pdz-detalle-area').style.display = 'none';
        pdzCargarPeriodos();
    } catch(err) { showToast('Error: ' + err.message); }
}

// =============================================
// HELPERS DE MÉTRICAS
// =============================================
function pdzDuracionSesion(s) {
    var cal = (s.warm_up || []).reduce(function(sum, e) { return sum + (e.duracion || 0); }, 0);
    var pri = (s.main_part || []).reduce(function(sum, e) { return sum + (e.duracion || 0); }, 0);
    var enf = (s.cool_down || []).reduce(function(sum, e) { return sum + (e.duracion || 0); }, 0);
    var preC = (s.pre_field_work || []).reduce(function(sum, e) { return sum + (e.duracion || 0); }, 0);
    var postC = (s.post_field_work || []).reduce(function(sum, e) { return sum + (e.duracion || 0); }, 0);
     return cal + pri + enf + preC + postC;
}

function pdzMetricCard(valor, label, color) {
    return '<div style="background:#1e293b;border-radius:8px;padding:10px;text-align:center;border-top:3px solid ' + color + '"><div style="font-size:20px;font-weight:700;color:#e2e8f0">' + valor + '</div><div style="font-size:10px;color:#9ca3af;margin-top:2px">' + label + '</div></div>';
}

// RPE de los jugadores (asistencia_sesiones): media por sesion. Si una sesion no tiene RPE de jugadores, se conserva el de la sesion.
async function pdzAplicarRpeJugadores(sesiones) {
    if (!sesiones || !sesiones.length) return;
    try {
        var { data: rpeJug } = await supabaseClient.from('asistencia_sesiones').select('sesion_id, rpe, asistio')
            .in('sesion_id', sesiones.map(function(s) { return s.id; })).not('rpe', 'is', null);
        var acumR = {};
        (rpeJug || []).forEach(function(a) {
            if (a.asistio === false) return;
            if (!acumR[a.sesion_id]) acumR[a.sesion_id] = [];
            acumR[a.sesion_id].push(parseFloat(a.rpe));
        });
        sesiones.forEach(function(s) {
            var v = acumR[s.id];
            if (v && v.length) s.rpe = Math.round(v.reduce(function(a, b) { return a + b; }, 0) / v.length * 10) / 10;
        });
    } catch (eR) { console.warn('RPE jugadores:', eR); }
}

function pdzCalcularACWR(sesiones) {
    var sesionesConRpe = sesiones.filter(function(s) { return s.rpe && s.rpe > 0; });
    if (sesionesConRpe.length < 4) return { valor: '—', color: '#475569', emoji: '', label: 'Sin datos suficientes', descripcion: 'Se necesitan al menos 4 sesiones con RPE' };

    var ordenadas = sesionesConRpe.slice().sort(function(a, b) { return new Date(a.session_date) - new Date(b.session_date); });
    var ultimaFecha = new Date(ordenadas[ordenadas.length - 1].session_date + 'T12:00:00');
    // Con menos de 3 semanas entre la primera y la ultima sesion el ratio no significa nada
    // (una sola semana daba siempre 4,00): mejor no mostrarlo.
    var primeraFecha = new Date(ordenadas[0].session_date + 'T12:00:00');
    if ((ultimaFecha - primeraFecha) / 86400000 < 20) return { valor: '—', color: '#475569', emoji: '', label: 'Sin datos suficientes', descripcion: 'El ACWR necesita al menos 3 semanas de sesiones con RPE' };
    var hace7 = new Date(ultimaFecha); hace7.setDate(hace7.getDate() - 7);
    var hace28 = new Date(ultimaFecha); hace28.setDate(hace28.getDate() - 28);
    var cargaAguda = 0, cargaCronica = 0;

    ordenadas.forEach(function(s) {
        var f = new Date(s.session_date + 'T12:00:00');
        var sRPE = parseFloat(s.rpe) * pdzDuracionSesion(s);
        if (f >= hace7) cargaAguda += sRPE;
        if (f >= hace28) cargaCronica += sRPE;
    });

    var semanas = Math.max(1, Math.min(4, Math.ceil((ultimaFecha - hace28) / (7 * 86400000))));
    var mediaCronica = cargaCronica / semanas;
    if (mediaCronica === 0) return { valor: '—', color: '#475569', emoji: '', label: 'Sin carga crónica', descripcion: 'No hay datos en las últimas 4 semanas' };

    var acwr = cargaAguda / mediaCronica;
    var v = acwr.toFixed(2);
    if (acwr >= 0.8 && acwr <= 1.3) return { valor: v, color: '#22c55e', emoji: '✅', label: 'Zona óptima (0.8 - 1.3)', descripcion: 'Carga equilibrada — bajo riesgo de lesión' };
    if (acwr > 1.3 && acwr <= 1.5) return { valor: v, color: '#f59e0b', emoji: '⚠️', label: 'Zona precaución (1.3 - 1.5)', descripcion: 'Carga elevada — monitorizar fatiga' };
    if (acwr > 1.5) return { valor: v, color: '#ef4444', emoji: '🔴', label: 'Zona de riesgo (> 1.5)', descripcion: 'Carga excesiva — riesgo de lesión' };
    return { valor: v, color: '#06b6d4', emoji: '🔵', label: 'Carga baja (< 0.8)', descripcion: 'Posible desentrenamiento' };
}

function pdzCargaSemanal(sesiones) {
    if (sesiones.length === 0) return [];
    var semanas = {};
    sesiones.forEach(function(s) {
        var fecha = new Date(s.session_date + 'T12:00:00');
        var dia = fecha.getDay();
        var diffLunes = (dia === 0 ? -6 : 1) - dia;
        var lunes = new Date(fecha); lunes.setDate(lunes.getDate() + diffLunes);
        var clave = lunes.getFullYear() + '-' + String(lunes.getMonth()+1).padStart(2,'0') + '-' + String(lunes.getDate()).padStart(2,'0');
        if (!semanas[clave]) semanas[clave] = { fecha: lunes, duracion: 0, sRPE: 0, tieneSRPE: false };
        var dur = pdzDuracionSesion(s);
        semanas[clave].duracion += dur;
        if (s.rpe && s.rpe > 0) { semanas[clave].sRPE += parseFloat(s.rpe) * dur; semanas[clave].tieneSRPE = true; }
    });
    return Object.keys(semanas).sort().map(function(clave) {
        var sem = semanas[clave];
        return { label: sem.fecha.getDate() + '/' + (sem.fecha.getMonth()+1), carga: sem.tieneSRPE ? Math.round(sem.sRPE) : sem.duracion, cargaRpe: sem.tieneSRPE };
    });
}

// =============================================
// AUTO-RELLENAR MICROCICLO Y MD AL CAMBIAR FECHA
// =============================================
async function pdzAutoRellenar() {
    var fechaInput = document.getElementById('sesion-fecha');
    if (!fechaInput || !fechaInput.value) return;
    var fecha = fechaInput.value;

    var campoMicro = document.getElementById('sesion-microciclo');
    if (campoMicro && clubId && seasonId) {
        try {
            var { data } = await supabaseClient.from('training_periods').select('name').eq('club_id', clubId).eq('season_id', seasonId).eq('type', 'micro').lte('date_start', fecha).gte('date_end', fecha).limit(1);
            if (data && data.length > 0) campoMicro.value = data[0].name;
        } catch(e) { console.warn('Auto-micro:', e); }
    }

    var campoMD = document.getElementById('sesion-md');
    if (campoMD && clubId) {
        try {
            var fechaObj = new Date(fecha + 'T12:00:00');
            var desde = new Date(fechaObj); desde.setDate(desde.getDate() - 7);
            var hasta = new Date(fechaObj); hasta.setDate(hasta.getDate() + 7);
            var desdeStr = desde.getFullYear() + '-' + String(desde.getMonth()+1).padStart(2,'0') + '-' + String(desde.getDate()).padStart(2,'0');
            var hastaStr = hasta.getFullYear() + '-' + String(hasta.getMonth()+1).padStart(2,'0') + '-' + String(hasta.getDate()).padStart(2,'0');
            var query = supabaseClient.from('matches').select('match_date').eq('club_id', clubId).gte('match_date', desdeStr).lte('match_date', hastaStr).order('match_date');
            if (seasonId) query = query.eq('season_id', seasonId);
            var { data: partidos } = await query;
            if (partidos && partidos.length > 0) {
                // Misma regla que «Carga por jugador y dia» (pdz-carga.js): partido, los dos dias
                // siguientes (MD+1, MD+2) y, desde ahi, se cuenta hacia el partido que viene (MD-n).
                var dPrev = null, dNext = null;
                partidos.forEach(function(p) {
                    var d = Math.round((new Date(p.match_date + 'T12:00:00') - fechaObj) / 86400000);
                    if (d <= 0 && (dPrev === null || -d < dPrev)) dPrev = -d;
                    if (d >= 0 && (dNext === null || d < dNext)) dNext = d;
                });
                if (dPrev === 0) campoMD.value = 'MD';
                else if (dPrev === 1 || dPrev === 2) campoMD.value = 'MD+' + dPrev;
                else if (dNext !== null && dNext <= 6) campoMD.value = 'MD-' + dNext;
                else if (dPrev !== null && dPrev <= 3) campoMD.value = 'MD+' + dPrev;
            }
        } catch(e) { console.warn('Auto-MD:', e); }
    }
}
// =============================================
// COMPARAR DOS PERIODOS
// =============================================
async function pdzCompararPeriodo(id) {
    var periodo = pdz.periodos.find(function(p) { return p.id === id; });
    if (!periodo) return;

    // Obtener periodos del mismo tipo para comparar
    var candidatos = pdz.periodos.filter(function(p) { return p.id !== id && p.type === periodo.type; });

    if (candidatos.length === 0) {
        showToast('No hay otros ' + periodo.type + 'ciclos para comparar');
        return;
    }

    // Crear panel de selección
    var detalleArea = document.getElementById('pdz-detalle-area');
    var existente = document.getElementById('pdz-comparar-area');
    if (existente) existente.remove();

    var opcionesHtml = candidatos.map(function(c) {
        var ini = new Date(c.date_start + 'T12:00:00');
        var fin = new Date(c.date_end + 'T12:00:00');
        return '<option value="' + c.id + '">' + c.name + ' (' + ini.getDate() + '/' + (ini.getMonth()+1) + ' - ' + fin.getDate() + '/' + (fin.getMonth()+1) + ')</option>';
    }).join('');

    var panel = document.createElement('div');
    panel.id = 'pdz-comparar-area';
    panel.innerHTML = '' +
    '<div style="background:#0f172a;border:1px solid #2563eb;border-radius:12px;padding:20px;margin-top:16px">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">' +
            '<h3 style="margin:0;color:#93c5fd;font-size:16px">Comparar: ' + periodo.name + ' vs...</h3>' +
            '<button onclick="document.getElementById(\'pdz-comparar-area\').remove()" style="background:none;border:none;color:#9ca3af;font-size:18px;cursor:pointer">✕</button>' +
        '</div>' +
        '<div style="display:flex;gap:10px;align-items:center;margin-bottom:16px">' +
            '<select id="pdz-comparar-select" style="flex:1;padding:8px 12px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:14px">' + opcionesHtml + '</select>' +
            '<button onclick="pdzEjecutarComparacion(\'' + id + '\')" style="padding:8px 20px;background:#2563eb;border:none;color:#fff;border-radius:8px;cursor:pointer;font-size:13px;font-weight:600">Comparar</button>' +
        '</div>' +
        '<div id="pdz-comparar-resultado"></div>' +
    '</div>';

    detalleArea.appendChild(panel);
    panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

async function pdzEjecutarComparacion(idA) {
    var idB = document.getElementById('pdz-comparar-select').value;
    if (!idB) { showToast('Selecciona un periodo'); return; }

    var periodoA = pdz.periodos.find(function(p) { return p.id === idA; });
    var periodoB = pdz.periodos.find(function(p) { return p.id === idB; });
    if (!periodoA || !periodoB) return;

    var container = document.getElementById('pdz-comparar-resultado');
    container.innerHTML = '<div style="color:#64748b;font-size:12px;text-align:center;padding:20px">Calculando métricas...</div>';

    var metricasA = await pdzObtenerMetricas(periodoA);
    var metricasB = await pdzObtenerMetricas(periodoB);

    var filas = [
        { label: 'Sesiones', a: metricasA.sesiones, b: metricasB.sesiones },
        { label: 'Min totales', a: metricasA.minutos, b: metricasB.minutos },
        { label: 'Min/sesion', a: metricasA.minPorSesion, b: metricasB.minPorSesion },
        { label: 'RPE medio', a: metricasA.rpeMedia, b: metricasB.rpeMedia },
        { label: 'Asistencia', a: metricasA.asistencia, b: metricasB.asistencia },
        { label: 'ACWR', a: metricasA.acwr, b: metricasB.acwr },
        { label: 'Carga total (sRPE)', a: metricasA.cargaTotal, b: metricasB.cargaTotal },
        { label: 'Días', a: metricasA.dias, b: metricasB.dias }
    ];

    var html = '';
    // Cabecera
    html += '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:0;margin-bottom:2px">';
    html += '<div style="padding:10px;background:#1e293b;border-radius:8px 0 0 0;font-size:11px;color:#9ca3af;text-transform:uppercase;text-align:center">Métrica</div>';
    html += '<div style="padding:10px;background:' + (periodoA.color || '#3b82f6') + '22;border-top:3px solid ' + (periodoA.color || '#3b82f6') + ';font-size:12px;color:#e2e8f0;text-align:center;font-weight:600">' + periodoA.name + '</div>';
    html += '<div style="padding:10px;background:' + (periodoB.color || '#f97316') + '22;border-top:3px solid ' + (periodoB.color || '#f97316') + ';border-radius:0 8px 0 0;font-size:12px;color:#e2e8f0;text-align:center;font-weight:600">' + periodoB.name + '</div>';
    html += '</div>';

    // Filas
    filas.forEach(function(fila, idx) {
        var bg = idx % 2 === 0 ? '#1e293b' : '#172033';
        var valA = fila.a;
        var valB = fila.b;

        // Indicador de diferencia
        var indA = '', indB = '';
        var numA = parseFloat(valA);
        var numB = parseFloat(valB);
        if (!isNaN(numA) && !isNaN(numB) && numA !== numB) {
            if (fila.label === 'ACWR') {
                // Para ACWR, más cerca de 1.0 es mejor
                var distA = Math.abs(numA - 1.0);
                var distB = Math.abs(numB - 1.0);
                indA = distA <= distB ? ' ✅' : '';
                indB = distB <= distA ? ' ✅' : '';
            } else if (fila.label === 'Asistencia' || fila.label === 'RPE medio') {
                // Mayor es mejor (para asistencia y RPE de trabajo)
            } else {
                // Mayor en negrita
            }
        }

        var isLast = idx === filas.length - 1;
        html += '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:0">';
        html += '<div style="padding:8px 10px;background:' + bg + ';font-size:12px;color:#94a3b8;display:flex;align-items:center' + (isLast ? ';border-radius:0 0 0 8px' : '') + '">' + fila.label + '</div>';
        html += '<div style="padding:8px 10px;background:' + bg + ';font-size:16px;color:#e2e8f0;text-align:center;font-weight:600">' + valA + indA + '</div>';
        html += '<div style="padding:8px 10px;background:' + bg + ';font-size:16px;color:#e2e8f0;text-align:center;font-weight:600' + (isLast ? ';border-radius:0 0 8px 0' : '') + '">' + valB + indB + '</div>';
        html += '</div>';
    });

    container.innerHTML = html;
}

async function pdzObtenerMetricas(periodo) {
    var resultado = { sesiones: 0, minutos: 0, minPorSesion: 0, rpeMedia: '—', asistencia: '—', acwr: '—', cargaTotal: 0, dias: 0 };

    var inicio = new Date(periodo.date_start + 'T12:00:00');
    var fin = new Date(periodo.date_end + 'T12:00:00');
    resultado.dias = Math.round((fin - inicio) / 86400000) + 1;

    try {
        var { data: sesiones } = await supabaseClient
            .from('training_sessions')
            .select('id, warm_up, main_part, cool_down, pre_field_work, post_field_work, rpe')
            .eq('club_id', clubId)
            .gte('session_date', periodo.date_start)
            .lte('session_date', periodo.date_end);

        if (!sesiones || sesiones.length === 0) return resultado;

        await pdzAplicarRpeJugadores(sesiones);
        resultado.sesiones = sesiones.length;
        var sumaRpe = 0, countRpe = 0, sumaCarga = 0;

        sesiones.forEach(function(s) {
            var dur = pdzDuracionSesion(s);
            resultado.minutos += dur;
            if (s.rpe && s.rpe > 0) {
                countRpe++;
                sumaRpe += parseFloat(s.rpe);
                sumaCarga += parseFloat(s.rpe) * dur;
            }
        });

        resultado.minPorSesion = resultado.sesiones > 0 ? Math.round(resultado.minutos / resultado.sesiones) : 0;
        resultado.rpeMedia = countRpe > 0 ? (sumaRpe / countRpe).toFixed(1) : '—';
        resultado.cargaTotal = Math.round(sumaCarga);

        // ACWR
        var acwrInfo = pdzCalcularACWR(sesiones);
        resultado.acwr = acwrInfo.valor;

        // Asistencia
        var ids = sesiones.map(function(s) { return s.id; });
        var { data: asistData } = await supabaseClient.from('asistencia_sesiones').select('asistio').in('sesion_id', ids);
        if (asistData && asistData.length > 0) {
            var asistio = asistData.filter(function(a) { return a.asistio === true; }).length;
            resultado.asistencia = Math.round((asistio / asistData.length) * 100) + '%';
        }
    } catch(e) { console.warn('Error métricas:', e); }

    return resultado;
}

// =============================================
// EXPORTAR PDF DE UN PERIODO
// =============================================
async function pdzExportarPDF(id) {
    var periodo = pdz.periodos.find(function(p) { return p.id === id; });
    if (!periodo) return;

    showToast('Generando PDF...');

    var { jsPDF } = window.jspdf;
    var doc = new jsPDF();

    // Obtener datos del club
    var clubNombre = '';
    var clubLogo = '';
    try {
        var { data: club } = await supabaseClient.from('clubs').select('name, logo_url').eq('id', clubId).single();
        if (club) { clubNombre = club.name || ''; clubLogo = club.logo_url || ''; }
    } catch(e) {}

    var tipoLabel = { macro: 'Macrociclo', meso: 'Mesociclo', micro: 'Microciclo' };
    var inicio = new Date(periodo.date_start + 'T12:00:00');
    var fin = new Date(periodo.date_end + 'T12:00:00');
    var dias = Math.round((fin - inicio) / 86400000) + 1;
    var fechaFmt = function(d) { return d.getDate() + '/' + (d.getMonth()+1) + '/' + d.getFullYear(); };

    // ===== HEADER =====
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, 210, 32, 'F');

    // Color del periodo como barra lateral
    var hex = periodo.color || '#3b82f6';
    var r = parseInt(hex.slice(1,3), 16);
    var g = parseInt(hex.slice(3,5), 16);
    var b = parseInt(hex.slice(5,7), 16);
    doc.setFillColor(r, g, b);
    doc.rect(0, 0, 5, 32, 'F');

    var tituloX = 10;
    if (clubLogo) {
        try { doc.addImage(clubLogo, 'PNG', 8, 4, 24, 24); tituloX = 36; } catch(e) {}
    }

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text(periodo.name, tituloX, 14);

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(tipoLabel[periodo.type] + '  |  ' + fechaFmt(inicio) + ' - ' + fechaFmt(fin) + '  |  ' + dias + ' días', tituloX, 22);

    if (clubNombre) {
        doc.setFontSize(8);
        doc.text(clubNombre, tituloX, 28);
    }

    // Barra de color decorativa
    doc.setFillColor(r, g, b);
    doc.rect(0, 32, 210, 2, 'F');

    var y = 40;

    // ===== OBJETIVO =====
    if (periodo.objective) {
        doc.setFillColor(240, 240, 245);
        doc.rect(10, y, 190, 14, 'F');
        doc.setFontSize(9);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(15, 23, 42);
        doc.text('OBJETIVO:', 14, y + 6);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(60, 60, 60);
        var objLines = doc.splitTextToSize(periodo.objective, 160);
        doc.text(objLines[0], 38, y + 6);
        if (objLines.length > 1) doc.text(objLines[1], 14, y + 11);
        y += 18;
    }

    // ===== FOCO TAGS =====
    if (periodo.focus_tags && periodo.focus_tags.length > 0) {
        doc.setFontSize(8);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(100, 100, 100);
        doc.text('FOCO:', 14, y + 4);
        doc.setFont('helvetica', 'normal');
        doc.text(periodo.focus_tags.join(', '), 30, y + 4);
        y += 10;
    }

    // ===== MÉTRICAS =====
    var metricas = await pdzObtenerMetricas(periodo);

    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('MÉTRICAS DEL PERIODO', 14, y + 4);
    y += 8;

    var metricItems = [
        { label: 'Sesiones', valor: String(metricas.sesiones) },
        { label: 'Min totales', valor: String(metricas.minutos) },
        { label: 'Min/sesion', valor: String(metricas.minPorSesion) },
        { label: 'RPE medio', valor: String(metricas.rpeMedia) },
        { label: 'Asistencia', valor: String(metricas.asistencia) },
        { label: 'ACWR', valor: String(metricas.acwr) },
        { label: 'Carga total sRPE', valor: String(metricas.cargaTotal) }
    ];

    var colW = 27;
    metricItems.forEach(function(item, idx) {
        var mx = 10 + (idx * colW);
        doc.setFillColor(240, 240, 245);
        doc.rect(mx, y, colW - 1, 16, 'F');
        doc.setFillColor(r, g, b);
        doc.rect(mx, y, colW - 1, 2, 'F');

        doc.setFontSize(12);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(15, 23, 42);
        doc.text(item.valor, mx + (colW - 1) / 2, y + 8, { align: 'center' });

        doc.setFontSize(6);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(120, 120, 120);
        doc.text(item.label, mx + (colW - 1) / 2, y + 13, { align: 'center' });
    });
    y += 22;

    // ===== SESIONES =====
    try {
        var { data: sesiones } = await supabaseClient
            .from('training_sessions')
            .select('id, name, session_date, session_time, warm_up, main_part, cool_down, pre_field_work, post_field_work, rpe')
            .eq('club_id', clubId)
            .gte('session_date', periodo.date_start)
            .lte('session_date', periodo.date_end)
            .order('session_date');
        // El RPE que cuenta es el que envian los jugadores, igual que en pantalla
        await pdzAplicarRpeJugadores(sesiones);

        if (sesiones && sesiones.length > 0) {
            doc.setFontSize(10);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(15, 23, 42);
            doc.text('SESIONES (' + sesiones.length + ')', 14, y + 4);
            y += 8;

            // Cabecera tabla
            doc.setFillColor(15, 23, 42);
            doc.rect(10, y, 190, 7, 'F');
            doc.setFontSize(7);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(255, 255, 255);
            doc.text('Fecha', 14, y + 5);
            doc.text('Hora', 40, y + 5);
            doc.text('Nombre', 58, y + 5);
            doc.text('Ejerc.', 140, y + 5);
            doc.text('Min', 160, y + 5);
            doc.text('RPE', 180, y + 5);
            y += 9;

            sesiones.forEach(function(s, idx) {
                if (y > 275) { doc.addPage(); y = 15; }

                var bg = idx % 2 === 0 ? [248, 250, 252] : [255, 255, 255];
                doc.setFillColor(bg[0], bg[1], bg[2]);
                doc.rect(10, y, 190, 6, 'F');

                var fecha = new Date(s.session_date + 'T12:00:00');
                var diaSem = ['Dom','Lun','Mar','Mie','Jue','Vie','Sab'][fecha.getDay()];
                var fechaStr = diaSem + ' ' + fecha.getDate() + '/' + (fecha.getMonth()+1);
                var hora = s.session_time ? s.session_time.slice(0,5) : '';
                var totalEj = ((s.warm_up||[]).length) + ((s.main_part||[]).length) + ((s.cool_down||[]).length) + ((s.pre_field_work||[]).length) + ((s.post_field_work||[]).length);
                var duracion = pdzDuracionSesion(s);

                doc.setFontSize(7);
                doc.setFont('helvetica', 'normal');
                doc.setTextColor(60, 60, 60);
                doc.text(fechaStr, 14, y + 4);
                doc.text(hora, 40, y + 4);
                doc.text(s.name.substring(0, 40), 58, y + 4);
                doc.text(String(totalEj), 145, y + 4);
                doc.text(String(duracion), 163, y + 4);
                doc.text(s.rpe ? String(s.rpe) : '—', 183, y + 4);
                y += 7;
            });
        }
    } catch(e) { console.warn('Error sesiones PDF:', e); }

    // ===== FOOTER =====
    var totalPages = doc.internal.getNumberOfPages();
    for (var i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFontSize(7);
        doc.setTextColor(150, 150, 150);
        doc.text('TopLiderCoach.com — Informe de Periodización', 105, 292, { align: 'center' });
    }

    doc.save('periodo_' + periodo.name.replace(/\s+/g, '_') + '.pdf');
    showToast('PDF generado');
}
// =============================================
// REGISTRO DEL MÓDULO
// =============================================
// =============================================
// GUIA RAPIDA (MODAL)
// =============================================
function pdzMostrarAyuda() {
    var prev = document.getElementById('pdz-ayuda-overlay');
    if (prev) prev.remove();

    var overlay = document.createElement('div');
    overlay.id = 'pdz-ayuda-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.82);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;backdrop-filter:blur(2px)';
    overlay.onclick = function(e) { if (e.target === overlay) overlay.remove(); };

    overlay.innerHTML = '' +
    '<div style="background:#0f172a;border:1px solid #1e3a5f;border-radius:16px;max-width:640px;width:100%;max-height:85vh;overflow-y:auto;box-shadow:0 25px 60px rgba(0,0,0,.7)">' +
        '<div style="padding:20px 24px 0;display:flex;justify-content:space-between;align-items:center">' +
            '<h2 style="margin:0;color:#e2e8f0;font-size:18px">📅 Guía rápida de Periodización</h2>' +
            '<button onclick="document.getElementById(\'pdz-ayuda-overlay\').remove()" style="background:none;border:none;color:#9ca3af;font-size:22px;cursor:pointer">✕</button>' +
        '</div>' +
        '<div style="padding:20px 24px">' +

            '<div style="background:#1e293b;border-radius:10px;padding:14px;margin-bottom:14px">' +
                '<div style="font-size:14px;font-weight:700;color:#e2e8f0;margin-bottom:8px">¿Qué es la periodización?</div>' +
                '<div style="font-size:13px;color:#94a3b8;line-height:1.6">Organiza tu temporada en bloques de entrenamiento con objetivos claros. Las sesiones se vinculan automaticamente por fecha.</div>' +
            '</div>' +

            '<div style="background:#1e293b;border-radius:10px;padding:14px;margin-bottom:14px">' +
                '<div style="font-size:14px;font-weight:700;color:#e2e8f0;margin-bottom:8px">3 niveles de organización</div>' +
                '<div style="display:flex;flex-direction:column;gap:6px">' +
                    '<div style="display:flex;align-items:center;gap:8px"><span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:#ef4444;flex-shrink:0"></span><span style="color:#e2e8f0;font-size:13px"><strong>Macrociclo</strong></span><span style="color:#64748b;font-size:12px">— Fases grandes (2-6 meses): Pretemporada, Competición, Transición</span></div>' +
                    '<div style="display:flex;align-items:center;gap:8px"><span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:#f97316;flex-shrink:0"></span><span style="color:#e2e8f0;font-size:13px"><strong>Mesociclo</strong></span><span style="color:#64748b;font-size:12px">— Bloques con foco (2-6 semanas): Acumulación, Fuerza, Tapering...</span></div>' +
                    '<div style="display:flex;align-items:center;gap:8px"><span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:#22c55e;flex-shrink:0"></span><span style="color:#e2e8f0;font-size:13px"><strong>Microciclo</strong></span><span style="color:#64748b;font-size:12px">— La semana entre partidos (morfociclo)</span></div>' +
                '</div>' +
            '</div>' +

            '<div style="background:#1e293b;border-radius:10px;padding:14px;margin-bottom:14px">' +
                '<div style="font-size:14px;font-weight:700;color:#e2e8f0;margin-bottom:8px">Cómo empezar</div>' +
                '<div style="display:flex;flex-direction:column;gap:4px;font-size:13px;color:#94a3b8">' +
                    '<div><span style="color:#f59e0b;font-weight:600">1.</span> Crea un <strong style="color:#ef4444">Macrociclo</strong> (ej: Pretemporada, jul-ago)</div>' +
                    '<div><span style="color:#f59e0b;font-weight:600">2.</span> Crea <strong style="color:#f97316">Mesociclos</strong> dentro (ej: Acumulación, Transformación)</div>' +
                    '<div><span style="color:#f59e0b;font-weight:600">3.</span> Crea <strong style="color:#22c55e">Microciclos</strong> dentro de cada meso</div>' +
                    '<div><span style="color:#f59e0b;font-weight:600">4.</span> Tus sesiones se asignan solas por fecha</div>' +
                '</div>' +
            '</div>' +

            '<div style="background:#1e293b;border-radius:10px;padding:14px;margin-bottom:14px">' +
                '<div style="font-size:14px;font-weight:700;color:#e2e8f0;margin-bottom:8px">Métricas automáticas</div>' +
                '<div style="font-size:13px;color:#94a3b8;line-height:1.6">Al hacer clic en una barra del timeline veras: sesiones, minutos totales, RPE medio y asistencia. El <strong style="color:#e2e8f0">ACWR</strong> (ratio de carga aguda/cronica) es un dato de cada jugador: esta en la pestaña Cargas.</div>' +
            '</div>' +

            '<div style="background:#1e293b;border-radius:10px;padding:14px;margin-bottom:14px">' +
                '<div style="font-size:14px;font-weight:700;color:#e2e8f0;margin-bottom:8px">ACWR — Semáforo de carga (pestaña Cargas, por jugador)</div>' +
                '<div style="display:flex;flex-direction:column;gap:4px;font-size:12px">' +
                    '<div style="display:flex;align-items:center;gap:8px"><span style="color:#3b82f6;font-weight:700;min-width:55px">< 0.8</span><span style="color:#94a3b8">Carga baja — posible desentrenamiento</span></div>' +
                    '<div style="display:flex;align-items:center;gap:8px"><span style="color:#22c55e;font-weight:700;min-width:55px">0.8 - 1.3</span><span style="color:#94a3b8">Zona óptima — bajo riesgo de lesión ✅</span></div>' +
                    '<div style="display:flex;align-items:center;gap:8px"><span style="color:#f59e0b;font-weight:700;min-width:55px">1.3 - 1.5</span><span style="color:#94a3b8">Precaución — monitorizar fatiga ⚠️</span></div>' +
                    '<div style="display:flex;align-items:center;gap:8px"><span style="color:#ef4444;font-weight:700;min-width:55px">> 1.5</span><span style="color:#94a3b8">Zona de riesgo — carga excesiva 🔴</span></div>' +
                '</div>' +
                '<div style="font-size:11px;color:#64748b;margin-top:8px;padding-top:8px;border-top:1px solid #334155">Necesitas al menos 4 sesiones con RPE para que se active.</div>' +
            '</div>' +

            '<div style="background:#1e293b;border-radius:10px;padding:14px;margin-bottom:14px">' +
                '<div style="font-size:14px;font-weight:700;color:#e2e8f0;margin-bottom:8px">Funciones extra</div>' +
                '<div style="display:flex;flex-direction:column;gap:4px;font-size:13px;color:#94a3b8">' +
                    '<div><strong style="color:#93c5fd">Comparar</strong> — Compara dos periodos del mismo tipo lado a lado</div>' +
                    '<div><strong style="color:#c4b5fd">PDF</strong> — Genera un informe descargable del periodo</div>' +
                    '<div><strong style="color:#e2e8f0">Auto-rellenar</strong> — Al crear sesión, el Microciclo y MD se ponen solos</div>' +
                '</div>' +
            '</div>' +

            '<div style="background:#0f2744;border:1px solid #1e3a5f;border-radius:10px;padding:12px;text-align:center">' +
                '<div style="font-size:12px;color:#64748b">Registra siempre el <strong style="color:#fbbf24">RPE (1-10)</strong> en cada sesión para sacar el máximo partido a las métricas.</div>' +
            '</div>' +

        '</div>' +
    '</div>';

    document.body.appendChild(overlay);
}
registrarSubTab('planificador', 'periodizacion', initPeriodizacion);

// =============================================
// LINEA DE TIEMPO POR SEMANAS (v2)
// Una columna por semana: macros, mesos y micros se colocan por sus fechas
// =============================================
var PDZ_MESES = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
var PDZ_SEMANA_MS = 7 * 86400000;

function pdzFecha(str) { return new Date(str + 'T12:00:00'); }

function pdzLunes(d) {
    var x = new Date(d);
    x.setHours(12, 0, 0, 0);
    var dia = x.getDay();
    x.setDate(x.getDate() + (dia === 0 ? -6 : 1 - dia));
    return x;
}

function pdzIso(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function pdzEsc(t) {
    return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Texto blanco u oscuro segun el color de fondo, para que siempre se lea
function pdzTextoSobre(hex) {
    var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '');
    if (!m) return '#ffffff';
    var lin = [m[1], m[2], m[3]].map(function(h) {
        var c = parseInt(h, 16) / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    var lum = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
    return lum > 0.22 ? '#0f172a' : '#ffffff';
}

function pdzNumeroDeNombre(nombre) {
    var nums = String(nombre || '').match(/\d+/g);
    return nums ? nums[nums.length - 1] : String(nombre || '?').slice(0, 2);
}

function pdzListaNombres(lista) {
    var nombres = lista.slice(0, 4).map(function(p) { return pdzEsc(p.name); }).join(', ');
    return lista.length > 4 ? nombres + ' y ' + (lista.length - 4) + ' más' : nombres;
}

function pdzContenedor(p, candidatos) {
    for (var i = 0; i < candidatos.length; i++) {
        if (candidatos[i].date_start <= p.date_start && candidatos[i].date_end >= p.date_start) return candidatos[i];
    }
    return null;
}

function pdzSetZoom(z) {
    pdz.zoom = z;
    pdzRenderTimeline();
}

async function pdzCargarTemporada() {
    try {
        var { data } = await supabaseClient.from('seasons').select('id, start_date, end_date').eq('id', seasonId).single();
        if (data) { pdz.temporada = data; pdzRenderTimeline(); }
    } catch (e) { console.warn('Temporada:', e); }
}

// Avisos: cosas que no cuadran por fechas
function pdzAvisos(macros, mesos, micros) {
    var avisos = [];
    var sinMeso = mesos.length ? micros.filter(function(p) { return !pdzContenedor(p, mesos); }) : [];
    if (sinMeso.length) avisos.push('Sin mesociclo en sus fechas: ' + pdzListaNombres(sinMeso));
    var sinMacro = macros.length ? mesos.filter(function(p) { return !pdzContenedor(p, macros); }) : [];
    if (sinMacro.length) avisos.push('Sin macrociclo en sus fechas: ' + pdzListaNombres(sinMacro));

    var malAsignados = [];
    micros.concat(mesos).forEach(function(p) {
        if (!p.parent_id) return;
        var real = pdzContenedor(p, p.type === 'micro' ? mesos : macros);
        if (real && real.id !== p.parent_id) malAsignados.push(p);
    });
    if (malAsignados.length) avisos.push('Asignados a un periodo distinto del que marcan sus fechas: ' + pdzListaNombres(malAsignados));

    [macros, mesos, micros].forEach(function(lista) {
        var pares = [];
        for (var i = 0; i < lista.length; i++) {
            for (var j = i + 1; j < lista.length; j++) {
                if (lista[i].date_start <= lista[j].date_end && lista[j].date_start <= lista[i].date_end) pares.push(pdzEsc(lista[i].name) + ' y ' + pdzEsc(lista[j].name));
            }
        }
        if (pares.length) avisos.push('Se solapan: ' + pares.slice(0, 3).join('; ') + (pares.length > 3 ? ' y ' + (pares.length - 3) + ' más' : ''));
    });
    return avisos;
}

// Abre el formulario con las fechas (y el padre) ya puestos
function pdzNuevoEnSemana(tipo, inicio, fin) {
    pdzMostrarFormulario(tipo);
    var elIni = document.getElementById('pdz-inicio');
    var elFin = document.getElementById('pdz-fin');
    if (elIni) elIni.value = inicio;
    if (elFin) elFin.value = fin;

    var elNombre = document.getElementById('pdz-nombre');
    if (elNombre && !elNombre.value) {
        // Numero segun su sitio en el calendario: el del periodo anterior + 1.
        // Si ese numero ya lo tiene otro, se usa el mas alto + 1 para no repetir.
        var maxNum = 0, usados = {}, previo = null;
        pdz.periodos.forEach(function(p) {
            if (p.type !== tipo) return;
            var n = parseInt(pdzNumeroDeNombre(p.name), 10);
            if (isNaN(n)) return;
            usados[n] = true;
            if (n > maxNum) maxNum = n;
            if (p.date_start < inicio && (!previo || p.date_start > previo.f)) previo = { f: p.date_start, n: n };
        });
        var numNuevo = previo ? previo.n + 1 : 1;
        if (usados[numNuevo]) numNuevo = maxNum + 1;
        elNombre.value = { macro: 'Macro ', meso: 'Mesociclo ', micro: 'Microciclo ' }[tipo] + numNuevo;
    }

    var elPadre = document.getElementById('pdz-padre');
    if (elPadre) {
        var tipoPadre = tipo === 'micro' ? 'meso' : 'macro';
        var padre = pdzContenedor({ date_start: inicio }, pdz.periodos.filter(function(p) { return p.type === tipoPadre; }));
        if (padre) elPadre.value = padre.id;
    }
}

function pdzRenderTimeline() {
    var container = document.getElementById('pdz-timeline');
    if (!container) return;
    if (pdz.periodos.length === 0) { pdzRenderTimelineAntiguo(); return; }

    if (seasonId && pdz.temporadaPedida !== seasonId) {
        pdz.temporadaPedida = seasonId;
        pdz.temporada = null;
        pdzCargarTemporada();
    }

    var macros = pdz.periodos.filter(function(p) { return p.type === 'macro'; });
    var mesos = pdz.periodos.filter(function(p) { return p.type === 'meso'; });
    var micros = pdz.periodos.filter(function(p) { return p.type === 'micro'; });

    var hoy = new Date();
    hoy.setHours(12, 0, 0, 0);
    var hoyIso = pdzIso(hoy);

    // ----- Rango de semanas que se dibuja -----
    var iniIso = pdz.periodos[0].date_start;
    var finIso = pdz.periodos[0].date_end;
    pdz.periodos.forEach(function(p) {
        if (p.date_start < iniIso) iniIso = p.date_start;
        if (p.date_end > finIso) finIso = p.date_end;
    });
    if (pdz.temporada && pdz.temporada.end_date && pdz.temporada.end_date > finIso) finIso = pdz.temporada.end_date;

    var macroActual = null;
    macros.forEach(function(p) { if (p.date_start <= hoyIso && p.date_end >= hoyIso) macroActual = p; });
    var zoomMacro = pdz.zoom === 'macro' && !!macroActual;
    if (zoomMacro) { iniIso = macroActual.date_start; finIso = macroActual.date_end; }

    var lunesIni = pdzLunes(pdzFecha(iniIso));
    var semIdx = function(iso) { return Math.round((pdzLunes(pdzFecha(iso)) - lunesIni) / PDZ_SEMANA_MS); };
    var nSem = semIdx(finIso) + 1;
    var anchoMin = zoomMacro ? 56 : 20;
    var rejilla = 'display:grid;grid-template-columns:repeat(' + nSem + ',minmax(0,1fr));gap:3px 2px';
    var lunesDe = function(i) { var d = new Date(lunesIni); d.setDate(d.getDate() + i * 7); return d; };

    // ----- Coloca cada periodo en sus semanas (y en un carril si se pisa con otro) -----
    var colocar = function(lista) {
        var finCarril = [];
        var items = [];
        lista.slice().sort(function(a, b) { return a.date_start < b.date_start ? -1 : 1; }).forEach(function(p) {
            var a = semIdx(p.date_start), b = semIdx(p.date_end);
            if (b < 0 || a > nSem - 1) return;
            a = Math.max(0, a); b = Math.min(nSem - 1, b);
            var carril = 0;
            while (finCarril[carril] !== undefined && finCarril[carril] >= a) carril++;
            finCarril[carril] = b;
            items.push({ p: p, a: a, b: b, carril: carril });
        });
        return items;
    };

    var cubiertas = function(items) {
        var c = [];
        items.forEach(function(it) { for (var i = it.a; i <= it.b; i++) c[i] = true; });
        return c;
    };

    var barra = function(it, alto, fuente, soloNumero) {
        var p = it.p;
        var color = p.color || '#3b82f6';
        var ini = pdzFecha(p.date_start), fin = pdzFecha(p.date_end);
        var fechas = ini.getDate() + '/' + (ini.getMonth() + 1) + ' - ' + fin.getDate() + '/' + (fin.getMonth() + 1);
        var actual = p.date_start <= hoyIso && p.date_end >= hoyIso;
        var borde = (p.type === 'micro' && actual) ? '2px solid #ffffff' : 'none';
        var texto = soloNumero ? pdzNumeroDeNombre(p.name) : pdzEsc(p.name);
        return '<div onclick="pdzMostrarDetalle(\'' + p.id + '\')" title="' + pdzEsc(p.name) + ' (' + fechas + ')" style="grid-column:' + (it.a + 1) + ' / span ' + (it.b - it.a + 1) + ';grid-row:' + (it.carril + 1) + ';height:' + alto + 'px;box-sizing:border-box;background:' + color + ';color:' + pdzTextoSobre(color) + ';outline:' + borde + ';outline-offset:-2px;border-radius:6px;display:flex;align-items:center;justify-content:center;padding:0 ' + (soloNumero ? 0 : 3) + 'px;cursor:pointer;overflow:hidden;font-size:' + fuente + 'px;font-weight:600">' +
            '<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + texto + '</span></div>';
    };

    // Hueco con "+" para crear lo que falta en esas semanas
    var hueco = function(tipo, a, b, alto, texto) {
        var ini = lunesDe(a);
        var fin = lunesDe(b); fin.setDate(fin.getDate() + 6);
        var nombre = { macro: 'macrociclo', meso: 'mesociclo', micro: 'microciclo' }[tipo];
        return '<div onclick="pdzNuevoEnSemana(\'' + tipo + '\',\'' + pdzIso(ini) + '\',\'' + pdzIso(fin) + '\')" title="Crear ' + nombre + ' (' + ini.getDate() + '/' + (ini.getMonth() + 1) + ' - ' + fin.getDate() + '/' + (fin.getMonth() + 1) + ')" style="grid-column:' + (a + 1) + ' / span ' + (b - a + 1) + ';grid-row:1;height:' + alto + 'px;box-sizing:border-box;border:1px dashed ' + (tipo === 'micro' ? '#475569' : '#f59e0b') + ';color:' + (tipo === 'micro' ? '#94a3b8' : '#fde68a') + ';border-radius:6px;display:flex;align-items:center;justify-content:center;cursor:pointer;overflow:hidden;white-space:nowrap;font-size:11px;font-weight:600">' + texto + '</div>';
    };

    // Tramos de semanas que tienen "hijo" pero no "padre" (ej: microciclos sin mesociclo)
    var tramosSinPadre = function(cubHijo, cubPadre) {
        var tramos = [], desde = -1;
        for (var i = 0; i <= nSem; i++) {
            var falta = i < nSem && cubHijo[i] && !cubPadre[i];
            if (falta && desde < 0) desde = i;
            if (!falta && desde >= 0) { tramos.push([desde, i - 1]); desde = -1; }
        }
        return tramos;
    };

    var itMacros = colocar(macros), itMesos = colocar(mesos), itMicros = colocar(micros);
    var cubMacros = cubiertas(itMacros), cubMesos = cubiertas(itMesos), cubMicros = cubiertas(itMicros);
    var etiqueta = 'font-size:10px;color:#9ca3af;text-transform:uppercase;letter-spacing:0.5px;margin:14px 0 6px';

    var html = '<div style="background:#0f172a;border:1px solid #1e3a5f;border-radius:12px;padding:20px">';

    // ----- Cabecera: vista + numero de semanas -----
    var btn = function(z, texto, activo) {
        return '<button onclick="pdzSetZoom(\'' + z + '\')" style="padding:5px 12px;border:0;border-radius:6px;cursor:pointer;font-size:12px;font-weight:600;background:' + (activo ? '#e2e8f0' : 'transparent') + ';color:' + (activo ? '#0f172a' : '#cbd5e1') + '">' + texto + '</button>';
    };
    html += '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:10px">';
    html += '<div style="display:flex;gap:2px;background:#1e293b;border-radius:8px;padding:3px">' + btn('temporada', 'Temporada', !zoomMacro) + (macroActual ? btn('macro', 'Macro actual', zoomMacro) : '') + '</div>';
    html += '<span style="font-size:12px;color:#94a3b8">' + (zoomMacro ? pdzEsc(macroActual.name) + ' · ' : '') + nSem + ' semanas · una columna por semana</span>';
    html += '</div>';

    // ----- Avisos -----
    var avisos = pdzAvisos(macros, mesos, micros);
    if (avisos.length) {
        html += '<div style="background:#422006;border:1px solid #b45309;border-radius:8px;padding:8px 12px;margin-bottom:10px;font-size:12px;color:#fde68a;line-height:1.6">';
        avisos.forEach(function(a) { html += '<div>⚠ ' + a + '</div>'; });
        html += '</div>';
    }

    html += '<div style="overflow-x:auto"><div style="min-width:' + (nSem * (anchoMin + 2)) + 'px">';

    // ----- Marca de hoy -----
    var colHoy = (hoyIso >= pdzIso(lunesIni)) ? semIdx(hoyIso) : -1;
    if (colHoy >= 0 && colHoy < nSem) {
        var alinear = colHoy < 2 ? 'start' : (colHoy > nSem - 3 ? 'end' : 'center');
        html += '<div style="' + rejilla + ';height:20px"><div style="grid-column:' + (colHoy + 1) + ';justify-self:' + alinear + ';white-space:nowrap;background:#ffffff;color:#0f172a;font-size:10px;font-weight:700;padding:2px 8px;border-radius:999px">Hoy · ' + hoy.getDate() + ' ' + PDZ_MESES[hoy.getMonth()].toLowerCase() + '</div></div>';
    } else {
        html += '<div style="height:20px"></div>';
    }

    // ----- Meses -----
    html += '<div style="' + rejilla + ';margin-top:4px">';
    var desdeMes = 0;
    for (var s = 1; s <= nSem; s++) {
        if (s === nSem || lunesDe(s).getMonth() !== lunesDe(desdeMes).getMonth()) {
            var dMes = lunesDe(desdeMes);
            var textoMes = PDZ_MESES[dMes.getMonth()] + (dMes.getMonth() === 0 ? ' ' + dMes.getFullYear() : '');
            html += '<div style="grid-column:' + (desdeMes + 1) + ' / span ' + (s - desdeMes) + ';border-left:1px solid #475569;padding-left:4px;font-size:10px;font-weight:600;color:#cbd5e1;text-transform:uppercase;white-space:nowrap;overflow:hidden">' + textoMes + '</div>';
            desdeMes = s;
        }
    }
    html += '</div>';

    // ----- Macrociclos -----
    html += '<div style="' + etiqueta + '">Macrociclos</div><div style="' + rejilla + '">';
    itMacros.forEach(function(it) { html += barra(it, 34, 12, false); });
    tramosSinPadre(cubMesos, cubMacros).forEach(function(t) { html += hueco('macro', t[0], t[1], 34, '+ Macro'); });
    html += '</div>';

    // ----- Mesociclos -----
    html += '<div style="' + etiqueta + '">Mesociclos</div><div style="' + rejilla + '">';
    itMesos.forEach(function(it) { html += barra(it, 30, 11, false); });
    tramosSinPadre(cubMicros, cubMesos).forEach(function(t) { html += hueco('meso', t[0], t[1], 30, '+ Meso'); });
    html += '</div>';

    // ----- Microciclos: una casilla por semana -----
    html += '<div style="' + etiqueta + '">Microciclos · una casilla por semana</div><div style="' + rejilla + '">';
    itMicros.forEach(function(it) { html += barra(it, 30, 11, !zoomMacro); });
    for (var w = 0; w < nSem; w++) { if (!cubMicros[w]) html += hueco('micro', w, w, 30, '+'); }
    html += '</div>';

    html += '</div></div></div>';
    container.innerHTML = html;
}
