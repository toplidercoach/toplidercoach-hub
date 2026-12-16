// ============================================================
// CM-PF-ANTRO.JS v1 · Antropometria segun el informe de valoracion (ISAK)
// Club Mode · Preparacion Fisica. Se carga DESPUES de cm-prepfisica.js
// y sustituye sus funciones de la pestana Antropometria.
// Tablas: cm_pf_anthropometry, cm_pf_antro_tomas
// ============================================================
var cmPfAntroTomas = [], cmPfAntroNac = {}, cmPfAntroListo = false, cmPfAntroFilas = [];

// ---- Campos que se miden (los del informe) ----
// [columna, etiqueta larga, etiqueta corta para la tabla de equipo]
var CMPF_ANTRO_GRUPOS = [
    { t: 'Básicas', u: '', f: [['weight_kg', 'Peso (kg)', 'Peso'], ['height_cm', 'Talla (cm)', 'Talla']] },
    { t: 'Pliegues', u: 'mm', f: [['skf_triceps', 'Tríceps', 'Tríc.'], ['skf_subscapular', 'Subescapular', 'Subesc.'], ['skf_biceps', 'Bíceps', 'Bíc.'], ['skf_iliac_crest', 'Cresta ilíaca', 'Cresta'], ['skf_supraspinal', 'Supraespinal', 'Supra.'], ['skf_abdominal', 'Abdominal', 'Abd.'], ['skf_thigh', 'Muslo', 'Muslo'], ['skf_calf', 'Pierna', 'Pierna']] },
    { t: 'Perímetros', u: 'cm', f: [['girth_arm_relaxed', 'Brazo relajado', 'Br. rel.'], ['girth_arm_flexed', 'Brazo flex. y contr.', 'Br. flex.'], ['girth_waist', 'Cintura', 'Cintura'], ['girth_hip', 'Caderas', 'Caderas'], ['girth_thigh', 'Muslo medio', 'Muslo'], ['girth_calf', 'Pierna', 'Pierna']] },
    { t: 'Diámetros', u: 'cm', f: [['breadth_humerus', 'Húmero (codo)', 'Húmero'], ['breadth_wrist', 'Biestiloideo (muñeca)', 'Biestil.'], ['breadth_femur', 'Fémur (rodilla)', 'Fémur']] }
];
var CMPF_ANTRO_EXTRA = [['sitting_height_cm', 'Talla sentado (cm)'], ['arm_span_cm', 'Envergadura (cm)']];
var CMPF_ANTRO_COLS = [];
CMPF_ANTRO_GRUPOS.forEach(function(g) { g.f.forEach(function(c) { CMPF_ANTRO_COLS.push(c[0]); }); });

// ---- Utilidades ----
function cmPfAntroEsc(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function cmPfAntroNum(v) { if (v === null || v === undefined) return null; var s = String(v).trim().replace(',', '.'); if (s === '') return null; var n = parseFloat(s); return isNaN(n) ? null : n; }
function cmPfAntroR(v, d) { if (v === null || v === undefined || isNaN(v)) return null; var m = Math.pow(10, d); return Math.round(v * m) / m; }
function cmPfAntroTxt(v, d) { if (v === null || v === undefined || isNaN(v)) return '--'; return Number(v).toFixed(d).replace('.', ','); }
function cmPfAntroTemporada(fecha) { var d = new Date(fecha + 'T12:00:00'); var y = d.getFullYear(); if (d.getMonth() < 6) y--; return y + '-' + String((y + 1) % 100).padStart(2, '0'); }
function cmPfAntroEdad(playerId, fecha) { var n = cmPfAntroNac[playerId]; if (!n || !fecha) return null; var a = (new Date(fecha + 'T12:00:00') - new Date(n + 'T12:00:00')) / (365.25 * 864e5); return a > 0 ? Math.round(a * 10) / 10 : null; }
// registered_by es uuid: solo se manda si el usuario guardado lo es
function cmPfAntroQuien() { try { var u = JSON.parse(localStorage.getItem('hub_user') || '{}'); return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(u.id || '')) ? u.id : null; } catch (e) { return null; } }
function cmPfAntroTomaTxt(t) { return 'Toma ' + t.numero + (t.nombre ? ' · ' + t.nombre : '') + ' · ' + cmPfFormatFecha(t.fecha_inicio); }

// ============================================================
// CALCULOS · mismas formulas que el informe de valoracion
// d = medidas; edad = anos con un decimal (hace falta para el tejido muscular)
// ============================================================
function cmPfAntroCalc(d, edad) {
    var c = {}, PI = Math.PI;
    var ok = function() { for (var i = 0; i < arguments.length; i++) { if (d[arguments[i]] === null || d[arguments[i]] === undefined) return false; } return true; };
    var hm = d.height_cm ? d.height_cm / 100 : null;
    if (ok('weight_kg', 'height_cm')) c.imc = d.weight_kg / (hm * hm);
    if (ok('girth_waist', 'height_cm')) c.cintura_talla = d.girth_waist / d.height_cm;
    if (ok('girth_waist', 'girth_hip')) c.cintura_cadera = d.girth_waist / d.girth_hip;
    if (ok('skf_triceps', 'skf_subscapular', 'skf_supraspinal', 'skf_abdominal', 'skf_thigh', 'skf_calf')) {
        c.suma6 = d.skf_triceps + d.skf_subscapular + d.skf_supraspinal + d.skf_abdominal + d.skf_thigh + d.skf_calf;
        if (ok('skf_biceps', 'skf_iliac_crest')) c.suma8 = c.suma6 + d.skf_biceps + d.skf_iliac_crest;
    }
    // Perimetros corregidos (perimetro - pi x pliegue en cm) y areas musculares transversales
    if (ok('girth_arm_relaxed', 'skf_triceps')) c.pc_brazo = d.girth_arm_relaxed - PI * d.skf_triceps / 10;
    if (ok('girth_thigh', 'skf_thigh')) c.pc_muslo = d.girth_thigh - PI * d.skf_thigh / 10;
    if (ok('girth_calf', 'skf_calf')) c.pc_pierna = d.girth_calf - PI * d.skf_calf / 10;
    ['brazo', 'muslo', 'pierna'].forEach(function(k) { if (c['pc_' + k] != null) c['area_' + k] = c['pc_' + k] * c['pc_' + k] / (4 * PI); });
    if (c.pc_brazo != null && c.pc_muslo != null) c.suma_pc = c.pc_brazo + c.pc_muslo;
    // Tejido muscular · Lee (2000), hombres
    if (hm && c.pc_brazo != null && c.pc_muslo != null && c.pc_pierna != null && edad != null)
        c.muscular_kg = hm * (0.00744 * c.pc_brazo * c.pc_brazo + 0.00088 * c.pc_muslo * c.pc_muslo + 0.00441 * c.pc_pierna * c.pc_pierna) + 2.4 - 0.048 * edad + 7.8;
    // Tejido oseo · Rocha
    if (hm && ok('breadth_wrist', 'breadth_femur')) c.oseo_kg = 3.02 * Math.pow(hm * hm * (d.breadth_wrist / 100) * (d.breadth_femur / 100) * 400, 0.712);
    // Tejido adiposo · Kerr (1988), a partir de la suma de 6 pliegues
    if (c.suma6 != null && d.height_cm) { var k = 170.18 / d.height_cm; var z = (c.suma6 * k - 116.41) / 34.79; c.adiposo_kg = (z * 5.85 + 25.6) / (k * k * k); }
    // Tejido residual · lo que queda
    if (d.weight_kg && c.muscular_kg != null && c.oseo_kg != null && c.adiposo_kg != null) c.residual_kg = d.weight_kg - c.muscular_kg - c.oseo_kg - c.adiposo_kg;
    if (d.weight_kg) ['muscular', 'oseo', 'adiposo', 'residual'].forEach(function(k2) { if (c[k2 + '_kg'] != null) c[k2 + '_pct'] = c[k2 + '_kg'] / d.weight_kg * 100; });
    // Masa lipidica, 2 componentes · Reilly (2009), futbolistas
    if (ok('skf_thigh', 'skf_abdominal', 'skf_triceps', 'skf_calf')) {
        c.lipidica_pct = 5.174 + 0.124 * d.skf_thigh + 0.147 * d.skf_abdominal + 0.196 * d.skf_triceps + 0.130 * d.skf_calf;
        if (d.weight_kg) c.lipidica_kg = d.weight_kg * c.lipidica_pct / 100;
    }
    if (c.muscular_kg != null && c.oseo_kg) c.musculo_oseo = c.muscular_kg / c.oseo_kg;
    // Somatotipo · Heath-Carter
    if (ok('skf_triceps', 'skf_subscapular', 'skf_supraspinal', 'height_cm')) { var X = (d.skf_triceps + d.skf_subscapular + d.skf_supraspinal) * (170.18 / d.height_cm); c.endo = Math.max(0.1, -0.7182 + 0.1451 * X - 0.00068 * X * X + 0.0000014 * X * X * X); }
    if (ok('breadth_humerus', 'breadth_femur', 'girth_arm_flexed', 'girth_calf', 'skf_triceps', 'skf_calf', 'height_cm'))
        c.meso = Math.max(0.1, 0.858 * d.breadth_humerus + 0.601 * d.breadth_femur + 0.188 * (d.girth_arm_flexed - d.skf_triceps / 10) + 0.161 * (d.girth_calf - d.skf_calf / 10) - 0.131 * d.height_cm + 4.5);
    if (ok('weight_kg', 'height_cm')) { var hwr = d.height_cm / Math.pow(d.weight_kg, 1 / 3); c.ecto = Math.max(0.1, hwr >= 40.75 ? 0.732 * hwr - 28.58 : (hwr >= 38.25 ? 0.463 * hwr - 17.63 : 0.1)); }
    return c;
}
// Calculos de una fila guardada (la edad sale de la fila o de la fecha de nacimiento)
function cmPfAntroCalcFila(m) { var e = m.age_years != null ? parseFloat(m.age_years) : cmPfAntroEdad(m.player_id, m.measure_date); var d = {}; CMPF_ANTRO_COLS.forEach(function(k) { d[k] = m[k] == null ? null : parseFloat(m[k]); }); return cmPfAntroCalc(d, e); }
// Columnas calc_* que ya usaba el HUB (lista de mediciones, grafico)
function cmPfAntroCalcGuardar(c) { return { calc_bmi: cmPfAntroR(c.imc, 1), calc_sum_6skf: cmPfAntroR(c.suma6, 1), calc_body_fat_pct: cmPfAntroR(c.lipidica_pct, 1), calc_muscle_mass_kg: cmPfAntroR(c.muscular_kg, 2), calc_endomorphy: cmPfAntroR(c.endo, 1), calc_mesomorphy: cmPfAntroR(c.meso, 1), calc_ectomorphy: cmPfAntroR(c.ecto, 1) }; }
// Panel con todos los valores calculados
function cmPfAntroPanel(c) {
    var b = function(tit, items) { var hay = items.filter(function(i) { return i[1] != null && !isNaN(i[1]); }); if (!hay.length) return ''; return '<div style="color:#94a3b8;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;margin:12px 0 6px 0">' + tit + '</div><div class="cmpf-derived-grid">' + hay.map(function(i) { return '<div class="cmpf-derived-item"><div class="val" style="font-size:19px">' + cmPfAntroTxt(i[1], i[2]) + (i[3] ? '<span style="font-size:11px;color:#94a3b8"> ' + i[3] + '</span>' : '') + '</div><div class="lbl">' + i[0] + '</div></div>'; }).join('') + '</div>'; };
    var h = '';
    h += b('Índices', [['IMC', c.imc, 2, ''], ['Cintura / talla', c.cintura_talla, 2, ''], ['Cintura / cadera', c.cintura_cadera, 2, ''], ['Suma 6 pliegues', c.suma6, 1, 'mm'], ['Suma 8 pliegues', c.suma8, 1, 'mm'], ['Músculo / óseo', c.musculo_oseo, 1, '']]);
    h += b('Composición corporal (kg)', [['Muscular · Lee', c.muscular_kg, 2, 'kg'], ['Óseo · Rocha', c.oseo_kg, 2, 'kg'], ['Residual', c.residual_kg, 2, 'kg'], ['Adiposo', c.adiposo_kg, 2, 'kg'], ['Masa lipídica', c.lipidica_kg, 2, 'kg']]);
    h += b('Composición corporal (%)', [['Muscular', c.muscular_pct, 1, '%'], ['Óseo', c.oseo_pct, 1, '%'], ['Residual', c.residual_pct, 1, '%'], ['Adiposo', c.adiposo_pct, 1, '%'], ['Masa lipídica', c.lipidica_pct, 1, '%']]);
    h += b('Perímetros corregidos y áreas musculares', [['Brazo corr.', c.pc_brazo, 1, 'cm'], ['Muslo corr.', c.pc_muslo, 1, 'cm'], ['Pierna corr.', c.pc_pierna, 1, 'cm'], ['Área brazo', c.area_brazo, 1, 'cm²'], ['Área muslo', c.area_muslo, 1, 'cm²'], ['Área pierna', c.area_pierna, 1, 'cm²']]);
    h += b('Somatotipo', [['Endomorfia', c.endo, 1, ''], ['Mesomorfia', c.meso, 1, ''], ['Ectomorfia', c.ecto, 1, '']]);
    return h;
}

// ============================================================
// DATOS: tomas y fechas de nacimiento
// ============================================================
async function cmPfAntroPreparar(forzar) {
    if (cmPfAntroListo && !forzar) return;
    var r = await Promise.all([
        supabaseClient.from('cm_pf_antro_tomas').select('*').eq('club_id', clubId).eq('archived', false).order('fecha_inicio', { ascending: true }),
        supabaseClient.from('club_players').select('id,birth_date').eq('club_id', clubId)
    ]);
    if (r[0].error) throw r[0].error;
    cmPfAntroTomas = r[0].data || [];
    cmPfAntroNac = {};
    (r[1].data || []).forEach(function(p) { if (p.birth_date) cmPfAntroNac[p.id] = p.birth_date; });
    cmPfAntroListo = true;
}
function cmPfAntroOpcionesToma(sel) { var h = '<option value="">-- Sin toma --</option>'; cmPfAntroTomas.slice().reverse().forEach(function(t) { h += '<option value="' + t.id + '"' + (sel === t.id ? ' selected' : '') + '>' + cmPfAntroEsc(cmPfAntroTomaTxt(t)) + '</option>'; }); return h; }
function cmPfAntroUltimaToma() { return cmPfAntroTomas.length ? cmPfAntroTomas[cmPfAntroTomas.length - 1].id : ''; }

// ---- Ventana "Nueva toma" ----
function cmPfAntroNuevaToma(alTerminar) {
    var prev = document.getElementById('cmpf-antro-toma-ov'); if (prev) prev.remove();
    window.cmPfAntroTomaCb = alTerminar || null;
    var temp = cmPfAntroTemporada(cmPfHoy());
    var num = cmPfAntroTomas.filter(function(t) { return t.temporada === temp; }).length + 1;
    var ov = document.createElement('div'); ov.id = 'cmpf-antro-toma-ov';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:9800;display:flex;align-items:center;justify-content:center;padding:16px';
    ov.onclick = function(e) { if (e.target === ov) ov.remove(); };
    ov.innerHTML = '<div style="background:#0f172a;border:1px solid #a78bfa;border-radius:14px;max-width:480px;width:100%;padding:20px;color:#e2e8f0">'
        + '<h3 style="margin:0 0 4px 0;font-size:16px">Nueva toma</h3><p style="color:#94a3b8;font-size:12px;margin:0 0 14px 0">Una toma agrupa las mediciones de una misma ronda, aunque se hagan en días distintos.</p>'
        + '<div class="cmpf-form-row"><div class="cmpf-form-group"><label>Número</label><input type="number" id="cmpf-at-num" min="1" value="' + num + '"></div><div class="cmpf-form-group"><label>Primer día</label><input type="date" id="cmpf-at-fecha" value="' + cmPfHoy() + '"></div></div>'
        + '<div class="cmpf-form-group"><label>Nombre (opcional)</label><input type="text" id="cmpf-at-nombre" placeholder="Diciembre, Fin de pretemporada..."></div>'
        + '<div class="cmpf-form-group"><label>Quién mide (opcional)</label><input type="text" id="cmpf-at-eval" placeholder="Nombre de la persona que hace la valoración"></div>'
        + '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:8px"><button class="cmpf-btn cmpf-btn-secondary cmpf-btn-sm" onclick="document.getElementById(\'cmpf-antro-toma-ov\').remove()">Cancelar</button><button class="cmpf-btn cmpf-btn-success cmpf-btn-sm" onclick="cmPfAntroGuardarToma()">Crear toma</button></div></div>';
    document.body.appendChild(ov);
}
async function cmPfAntroGuardarToma() {
    var v = function(id) { var e = document.getElementById(id); return e ? e.value.trim() : ''; };
    var fecha = v('cmpf-at-fecha'), num = parseInt(v('cmpf-at-num'));
    if (!fecha) { showToast('Indica el primer día', 'warning'); return; }
    if (isNaN(num) || num < 1) { showToast('Indica el número de toma', 'warning'); return; }
    try {
        var r = await supabaseClient.from('cm_pf_antro_tomas').insert({ club_id: clubId, temporada: cmPfAntroTemporada(fecha), numero: num, nombre: v('cmpf-at-nombre') || null, fecha_inicio: fecha, evaluador: v('cmpf-at-eval') || null }).select().single();
        if (r.error) throw r.error;
        await cmPfAntroPreparar(true);
        var ov = document.getElementById('cmpf-antro-toma-ov'); if (ov) ov.remove();
        showToast('Toma ' + num + ' creada', 'success');
        if (typeof window.cmPfAntroTomaCb === 'function') window.cmPfAntroTomaCb(r.data.id);
    } catch (e) { showToast('Error: ' + (e.message || e), 'error'); }
}

// ============================================================
// PESTANA ANTROPOMETRIA DE LA FICHA DEL JUGADOR
// (sustituye a las funciones del mismo nombre de cm-prepfisica.js)
// ============================================================
async function cmPfCargarAntropometria() {
    var c = document.getElementById('cmpf-tab-antropometria'); if (!c || !cmPfJugadorActual) return;
    c.innerHTML = '<div class="cmpf-empty"><div class="icon">...</div><p>Cargando...</p></div>';
    try {
        await cmPfAntroPreparar(false);
        var r = await supabaseClient.from('cm_pf_anthropometry').select('*').eq('club_id', clubId).eq('player_id', cmPfJugadorActual.id).eq('archived', false).order('measure_date', { ascending: false });
        if (r.error) throw r.error;
        cmPfAntroFilas = r.data || [];
        cmPfRenderAntroTab(c, cmPfAntroFilas);
    } catch (e) { console.error('cmPfCargarAntropometria:', e); c.innerHTML = '<div class="cmpf-empty"><p>Error cargando la antropometría: ' + cmPfAntroEsc(e.message || e) + '</p></div>'; }
}
function cmPfRenderAntroTab(ct, mm) {
    var h = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:8px"><div style="color:#94a3b8;font-size:13px">' + mm.length + (mm.length === 1 ? ' medición' : ' mediciones') + '</div><button class="cmpf-btn cmpf-btn-primary cmpf-btn-sm" onclick="cmPfMostrarFormAntro()">+ Nueva</button></div>';
    h += '<div id="cmpf-form-antro" style="display:none;background:#1e293b;border-radius:10px;padding:16px;margin-bottom:20px;border:1px solid #a78bfa">';
    h += '<h4 style="color:#e2e8f0;margin:0 0 16px 0;font-size:14px" id="cmpf-antro-form-title">Nueva medición</h4>';
    h += '<div class="cmpf-form-row-3"><div class="cmpf-form-group"><label>Fecha</label><input type="date" id="cmpf-antro-fecha" value="' + cmPfHoy() + '" onchange="cmPfAntroPonerEdad()"></div>';
    h += '<div class="cmpf-form-group"><label>Toma</label><div style="display:flex;gap:6px"><select id="cmpf-antro-toma">' + cmPfAntroOpcionesToma(cmPfAntroUltimaToma()) + '</select><button type="button" class="cmpf-btn cmpf-btn-secondary cmpf-btn-sm" style="white-space:nowrap" onclick="cmPfAntroNuevaToma(cmPfAntroTomaCreadaFicha)">+ Toma</button></div></div>';
    h += '<div class="cmpf-form-group"><label>Edad (años) <span id="cmpf-antro-edad-nota" style="color:#f59e0b;font-weight:400"></span></label><input type="text" inputmode="decimal" id="cmpf-antro-edad"></div></div>';
    CMPF_ANTRO_GRUPOS.forEach(function(g) {
        h += '<div class="cmpf-section-title">' + g.t + (g.u ? ' (' + g.u + ')' : '') + '</div><div class="cmpf-form-row-4">';
        g.f.forEach(function(f) { h += '<div class="cmpf-form-group"><label>' + f[1] + '</label><input type="text" inputmode="decimal" id="cmpf-antro-' + f[0] + '"></div>'; });
        if (g.t === 'Básicas') CMPF_ANTRO_EXTRA.forEach(function(f) { h += '<div class="cmpf-form-group"><label>' + f[1] + '</label><input type="text" inputmode="decimal" id="cmpf-antro-' + f[0] + '"></div>'; });
        h += '</div>';
    });
    h += '<div class="cmpf-form-group"><label>Notas</label><input type="text" id="cmpf-antro-notas"></div>';
    h += '<div id="cmpf-antro-derivados" class="cmpf-derived-panel" style="display:none"><div style="color:#e2e8f0;font-size:13px;font-weight:700">Valores calculados</div><div id="cmpf-antro-derivados-grid"></div></div>';
    h += '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px"><button class="cmpf-btn cmpf-btn-secondary cmpf-btn-sm" onclick="cmPfOcultarFormAntro()">Cancelar</button><button class="cmpf-btn cmpf-btn-primary cmpf-btn-sm" onclick="cmPfCalcularYMostrar()">Calcular</button><button class="cmpf-btn cmpf-btn-success cmpf-btn-sm" onclick="cmPfGuardarAntropometria()">Guardar</button></div></div>';
    if (!mm.length) { h += '<div class="cmpf-empty"><p>Sin mediciones</p></div>'; }
    else {
        if (mm.length >= 2) h += '<div class="cmpf-chart-container" style="margin-bottom:20px"><canvas id="cmpf-canvas-antro" height="200"></canvas></div>';
        h += '<div class="cmpf-section-title">Historial</div>';
        var tomaDe = {}; cmPfAntroTomas.forEach(function(t) { tomaDe[t.id] = t; });
        mm.forEach(function(m) {
            var c = cmPfAntroCalcFila(m), t = tomaDe[m.toma_id];
            h += '<div class="cmpf-anthro-card" onclick="cmPfVerDetalleAntro(\'' + m.id + '\')"><div style="display:flex;justify-content:space-between;align-items:center"><div class="date">' + (t ? 'Toma ' + t.numero + ' · ' : '') + cmPfFormatFecha(m.measure_date) + '</div><div style="display:flex;gap:4px"><button class="cmpf-btn cmpf-btn-secondary cmpf-btn-sm" style="padding:2px 8px;font-size:11px" onclick="event.stopPropagation();cmPfEditarAntro(\'' + m.id + '\')">Editar</button><button class="cmpf-btn cmpf-btn-danger cmpf-btn-sm" style="padding:2px 8px;font-size:11px" onclick="event.stopPropagation();cmPfArchivarAntro(\'' + m.id + '\')">x</button></div></div>';
            h += '<div class="summary"><div>Peso:<span>' + cmPfAntroTxt(m.weight_kg == null ? null : parseFloat(m.weight_kg), 1) + ' kg</span></div><div>Suma 6:<span>' + cmPfAntroTxt(c.suma6, 1) + ' mm</span></div><div>Suma 8:<span>' + cmPfAntroTxt(c.suma8, 1) + ' mm</span></div><div>Muscular:<span>' + cmPfAntroTxt(c.muscular_pct, 1) + ' %</span></div><div>Adiposo:<span>' + cmPfAntroTxt(c.adiposo_pct, 1) + ' %</span></div><div>Masa lipídica:<span>' + cmPfAntroTxt(c.lipidica_pct, 1) + ' %</span></div><div>Somatotipo:<span>' + (c.endo != null && c.meso != null && c.ecto != null ? cmPfAntroTxt(c.endo, 1) + ' - ' + cmPfAntroTxt(c.meso, 1) + ' - ' + cmPfAntroTxt(c.ecto, 1) : '--') + '</span></div></div></div>';
        });
    }
    ct.innerHTML = h;
    if (mm.length >= 2) cmPfRenderAntroChart(mm.slice().reverse());
}
function cmPfAntroTomaCreadaFicha(id) { var s = document.getElementById('cmpf-antro-toma'); if (s) s.innerHTML = cmPfAntroOpcionesToma(id); }
function cmPfAntroPonerEdad() {
    var f = document.getElementById('cmpf-antro-fecha'), e = document.getElementById('cmpf-antro-edad'), n = document.getElementById('cmpf-antro-edad-nota');
    if (!f || !e || !cmPfJugadorActual) return;
    var ed = cmPfAntroEdad(cmPfJugadorActual.id, f.value);
    if (ed != null) { e.value = String(ed).replace('.', ','); if (n) n.textContent = ''; }
    else if (n) n.textContent = '· falta la fecha de nacimiento en su ficha: escríbela aquí';
}
function cmPfAntroLimpiarForm() { CMPF_ANTRO_COLS.concat(CMPF_ANTRO_EXTRA.map(function(f) { return f[0]; })).forEach(function(k) { var el = document.getElementById('cmpf-antro-' + k); if (el) el.value = ''; }); ['cmpf-antro-notas', 'cmpf-antro-edad'].forEach(function(id) { var el = document.getElementById(id); if (el) el.value = ''; }); var d = document.getElementById('cmpf-antro-derivados'); if (d) d.style.display = 'none'; }
function cmPfMostrarFormAntro() {
    cmPfAntroEditId = null;
    var t = document.getElementById('cmpf-antro-form-title'); if (t) t.textContent = 'Nueva medición';
    cmPfAntroLimpiarForm();
    var f = document.getElementById('cmpf-antro-fecha'); if (f) f.value = cmPfHoy();
    var s = document.getElementById('cmpf-antro-toma'); if (s) s.value = cmPfAntroUltimaToma();
    cmPfAntroPonerEdad();
    var fm = document.getElementById('cmpf-form-antro'); if (fm) fm.style.display = 'block';
}
async function cmPfEditarAntro(id) {
    var m = cmPfAntroFilas.find(function(x) { return x.id === id; }); if (!m) return;
    cmPfAntroEditId = id;
    var t = document.getElementById('cmpf-antro-form-title'); if (t) t.textContent = 'Editar ' + cmPfFormatFecha(m.measure_date);
    cmPfAntroLimpiarForm();
    var s = function(i, v) { var e = document.getElementById(i); if (e && v != null) e.value = (typeof v === 'number' || /^-?\d+(\.\d+)?$/.test(String(v))) && i !== 'cmpf-antro-fecha' ? String(parseFloat(v)).replace('.', ',') : v; };
    var f = document.getElementById('cmpf-antro-fecha'); if (f) f.value = m.measure_date;
    var st = document.getElementById('cmpf-antro-toma'); if (st) st.value = m.toma_id || '';
    CMPF_ANTRO_COLS.concat(CMPF_ANTRO_EXTRA.map(function(x) { return x[0]; })).forEach(function(k) { s('cmpf-antro-' + k, m[k]); });
    var n = document.getElementById('cmpf-antro-notas'); if (n) n.value = m.notes || '';
    if (m.age_years != null) s('cmpf-antro-edad', m.age_years); else cmPfAntroPonerEdad();
    var fm = document.getElementById('cmpf-form-antro'); if (fm) { fm.style.display = 'block'; fm.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
}
function cmPfLeerFormAntro() { var d = {}; CMPF_ANTRO_COLS.concat(CMPF_ANTRO_EXTRA.map(function(f) { return f[0]; })).forEach(function(k) { var el = document.getElementById('cmpf-antro-' + k); d[k] = el ? cmPfAntroNum(el.value) : null; }); return d; }
function cmPfCalcularYMostrar() {
    var d = cmPfLeerFormAntro(), edad = cmPfAntroNum((document.getElementById('cmpf-antro-edad') || {}).value);
    var html = cmPfAntroPanel(cmPfAntroCalc(d, edad));
    var p = document.getElementById('cmpf-antro-derivados'), g = document.getElementById('cmpf-antro-derivados-grid'); if (!p || !g) return;
    if (!html) { p.style.display = 'none'; showToast('Rellena al menos peso y talla', 'warning'); return; }
    g.innerHTML = html + (edad == null ? '<p style="color:#f59e0b;font-size:12px;margin:10px 0 0 0">Sin la edad no se puede calcular el tejido muscular ni el residual.</p>' : '');
    p.style.display = 'block';
}
async function cmPfGuardarAntropometria() {
    var fe = document.getElementById('cmpf-antro-fecha').value; if (!fe) { showToast('Indica la fecha', 'warning'); return; }
    var d = cmPfLeerFormAntro(); if (d.weight_kg == null && d.height_cm == null) { showToast('Rellena al menos peso o talla', 'warning'); return; }
    var edad = cmPfAntroNum((document.getElementById('cmpf-antro-edad') || {}).value);
    var row = Object.assign({ measure_date: fe, toma_id: (document.getElementById('cmpf-antro-toma') || {}).value || null, age_years: edad, notes: (document.getElementById('cmpf-antro-notas') || {}).value || null, registered_by: cmPfAntroQuien() }, d, cmPfAntroCalcGuardar(cmPfAntroCalc(d, edad)));
    try {
        var rs;
        if (cmPfAntroEditId) rs = await supabaseClient.from('cm_pf_anthropometry').update(row).eq('id', cmPfAntroEditId);
        else { row.club_id = clubId; row.player_id = cmPfJugadorActual.id; rs = await supabaseClient.from('cm_pf_anthropometry').insert(row); }
        if (rs.error) throw rs.error;
        showToast(cmPfAntroEditId ? 'Medición actualizada' : 'Medición guardada', 'success');
        cmPfOcultarFormAntro(); cmPfCargarAntropometria();
    } catch (e) { showToast('Error: ' + (e.message || e), 'error'); }
}
function cmPfVerDetalleAntro(id) {
    var m = cmPfAntroFilas.find(function(x) { return x.id === id; }); if (!m) return;
    var h = '';
    CMPF_ANTRO_GRUPOS.forEach(function(g) {
        var hay = g.f.filter(function(f) { return m[f[0]] != null; }); if (!hay.length) return;
        h += '<div style="color:#94a3b8;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;margin:12px 0 6px 0">' + g.t + (g.u ? ' (' + g.u + ')' : '') + '</div><div style="display:flex;flex-wrap:wrap;gap:4px">';
        hay.forEach(function(f) { h += '<span class="cmpf-metric-mini">' + f[1] + ': <span>' + cmPfAntroTxt(parseFloat(m[f[0]]), 1) + '</span></span>'; });
        h += '</div>';
    });
    h += cmPfAntroPanel(cmPfAntroCalcFila(m));
    if (m.notes) h += '<p style="color:#94a3b8;font-size:12px;margin:12px 0 0 0">Notas: ' + cmPfAntroEsc(m.notes) + '</p>';
    var ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,.6);z-index:9500;display:flex;justify-content:center;align-items:center;padding:20px';
    ov.onclick = function(e) { if (e.target === ov) document.body.removeChild(ov); };
    ov.innerHTML = '<div style="background:#0f172a;border:1px solid #a78bfa;border-radius:12px;padding:24px;max-width:760px;width:100%;max-height:85vh;overflow-y:auto"><div style="display:flex;justify-content:space-between;margin-bottom:4px"><h4 style="margin:0;color:#e2e8f0">' + cmPfAntroEsc(cmPfJugadorActual ? cmPfJugadorActual.name : '') + ' · ' + cmPfFormatFecha(m.measure_date) + '</h4><button style="background:none;border:none;color:#94a3b8;font-size:20px;cursor:pointer" onclick="this.closest(\'div[style*=fixed]\').remove()">&times;</button></div>' + h + '</div>';
    document.body.appendChild(ov);
}

// ============================================================
// CARGA DE MEDIDAS DE TODO EL EQUIPO (una fila por jugador)
// ============================================================
var cmPfAntroCargaIds = {}, cmPfAntroCargaJug = [];
function cmPfAntroBoton() {
    var fc = document.getElementById('cmpf-filter-count'); if (!fc || document.getElementById('cmpf-antro-btn-carga')) return;
    var b = document.createElement('div'); b.id = 'cmpf-antro-btn-carga'; b.style.cssText = 'margin-bottom:12px';
    b.innerHTML = '<button class="cmpf-btn cmpf-btn-primary cmpf-btn-sm" onclick="cmPfAntroAbrirCarga()">Antropometría: cargar medidas del equipo</button>';
    fc.parentNode.insertBefore(b, fc);
}
if (typeof cmPfRenderJugadores === 'function') { var cmPfAntroRenderJugOrig = cmPfRenderJugadores; cmPfRenderJugadores = function() { cmPfAntroRenderJugOrig(); cmPfAntroBoton(); }; }

async function cmPfAntroAbrirCarga() {
    try { await cmPfAntroPreparar(false); } catch (e) { showToast('Error: ' + (e.message || e), 'error'); return; }
    var jj = cmPfJugadoresData.slice();
    if (typeof cmJugadorVisible === 'function') jj = jj.filter(function(j) { return cmJugadorVisible(j.team_id ? [j.team_id] : []); });
    if (cmPfFiltroEquipo !== 'all') jj = jj.filter(function(j) { return j.team_id === cmPfFiltroEquipo; });
    cmPfAntroCargaJug = jj;
    var prev = document.getElementById('cmpf-antro-carga-ov'); if (prev) prev.remove();
    var inp = 'width:58px;padding:5px 4px;background:#0f172a;border:1px solid #334155;border-radius:4px;color:#e2e8f0;font-size:12px;text-align:center';
    var h = '<div style="background:#0f172a;border:1px solid #a78bfa;border-radius:14px;width:100%;max-width:1500px;max-height:92vh;display:flex;flex-direction:column;color:#e2e8f0">';
    h += '<div style="padding:16px 20px;border-bottom:1px solid #1e293b"><div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0;font-size:16px">Cargar medidas del equipo</h3><button style="background:none;border:none;color:#94a3b8;font-size:22px;cursor:pointer" onclick="document.getElementById(\'cmpf-antro-carga-ov\').remove()">&times;</button></div>';
    h += '<div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end;margin-top:12px"><div class="cmpf-form-group" style="margin:0;min-width:260px"><label>Toma</label><div style="display:flex;gap:6px"><select id="cmpf-ac-toma" onchange="cmPfAntroCargaRellenar()">' + cmPfAntroOpcionesToma(cmPfAntroUltimaToma()) + '</select><button type="button" class="cmpf-btn cmpf-btn-secondary cmpf-btn-sm" style="white-space:nowrap" onclick="cmPfAntroNuevaToma(cmPfAntroTomaCreadaCarga)">+ Toma</button></div></div>';
    h += '<div class="cmpf-form-group" style="margin:0"><label>Fecha de la medición</label><input type="date" id="cmpf-ac-fecha" value="' + cmPfHoy() + '" onchange="cmPfAntroCargaEdades()"></div>';
    h += '<div style="color:#94a3b8;font-size:12px;flex:1;min-width:240px">Una fila por jugador. Rellena solo los que se han medido ese día. Puedes pegar un bloque copiado de Excel: se reparte desde la casilla donde estés. Los decimales valen con coma o con punto.</div></div></div>';
    h += '<div style="overflow:auto;flex:1"><table id="cmpf-ac-tabla" style="border-collapse:collapse;font-size:12px"><thead>';
    h += '<tr><th style="position:sticky;left:0;top:0;z-index:3;background:#0f172a"></th><th style="position:sticky;top:0;background:#0f172a"></th>';
    CMPF_ANTRO_GRUPOS.forEach(function(g) { h += '<th colspan="' + g.f.length + '" style="position:sticky;top:0;background:#0f172a;color:#a78bfa;font-size:11px;text-transform:uppercase;padding:8px 4px 2px 4px;border-left:1px solid #334155">' + g.t + (g.u ? ' (' + g.u + ')' : '') + '</th>'; });
    h += '</tr><tr><th style="position:sticky;left:0;top:26px;z-index:3;background:#0f172a;text-align:left;padding:4px 12px;color:#94a3b8;font-size:11px">Jugador</th><th style="position:sticky;top:26px;background:#0f172a;color:#94a3b8;font-size:11px;padding:4px">Edad</th>';
    CMPF_ANTRO_GRUPOS.forEach(function(g) { g.f.forEach(function(f, i) { h += '<th title="' + f[1] + '" style="position:sticky;top:26px;background:#0f172a;color:#94a3b8;font-size:11px;font-weight:600;padding:4px' + (i === 0 ? ';border-left:1px solid #334155' : '') + '">' + f[2] + '</th>'; }); });
    h += '</tr></thead><tbody>';
    jj.forEach(function(j, r) {
        h += '<tr style="border-top:1px solid #1e293b"><td style="position:sticky;left:0;z-index:1;background:#0f172a;padding:4px 12px;white-space:nowrap;font-weight:600">' + cmPfAntroEsc(j.name || '?') + (j.dorsal ? ' <span style="color:#64748b;font-weight:400">#' + j.dorsal + '</span>' : '') + '</td>';
        h += '<td style="padding:3px"><input type="text" inputmode="decimal" id="cmpf-ac-edad-' + r + '" style="' + inp + ';width:48px"></td>';
        var cIdx = 0;
        CMPF_ANTRO_GRUPOS.forEach(function(g) { g.f.forEach(function(f, i) { h += '<td style="padding:3px' + (i === 0 ? ';border-left:1px solid #334155' : '') + '"><input type="text" inputmode="decimal" data-r="' + r + '" data-c="' + cIdx + '" id="cmpf-ac-' + r + '-' + cIdx + '" style="' + inp + '" onpaste="cmPfAntroPegar(event,this)"></td>'; cIdx++; }); });
        h += '</tr>';
    });
    h += '</tbody></table></div>';
    h += '<div style="padding:14px 20px;border-top:1px solid #1e293b;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><span id="cmpf-ac-estado" style="color:#94a3b8;font-size:12px"></span><div style="display:flex;gap:8px"><button class="cmpf-btn cmpf-btn-secondary cmpf-btn-sm" onclick="document.getElementById(\'cmpf-antro-carga-ov\').remove()">Cerrar</button><button class="cmpf-btn cmpf-btn-success cmpf-btn-sm" onclick="cmPfAntroCargaGuardar()">Guardar medidas</button></div></div></div>';
    var ov = document.createElement('div'); ov.id = 'cmpf-antro-carga-ov';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:9600;display:flex;align-items:center;justify-content:center;padding:16px';
    ov.innerHTML = h; document.body.appendChild(ov);
    cmPfAntroCargaRellenar();
}
function cmPfAntroTomaCreadaCarga(id) { var s = document.getElementById('cmpf-ac-toma'); if (s) { s.innerHTML = cmPfAntroOpcionesToma(id); cmPfAntroCargaRellenar(); } }
function cmPfAntroCargaEdades() {
    var fecha = (document.getElementById('cmpf-ac-fecha') || {}).value;
    cmPfAntroCargaJug.forEach(function(j, r) { var e = document.getElementById('cmpf-ac-edad-' + r); if (!e || e.getAttribute('data-manual') === '1') return; var ed = cmPfAntroEdad(j.id, fecha); e.value = ed != null ? String(ed).replace('.', ',') : ''; e.style.borderColor = ed != null ? '#334155' : '#f59e0b'; e.title = ed != null ? '' : 'Falta la fecha de nacimiento en su ficha: escribe la edad'; });
}
// Trae lo ya guardado de esa toma para poder seguir o corregir
async function cmPfAntroCargaRellenar() {
    var tomaId = (document.getElementById('cmpf-ac-toma') || {}).value, est = document.getElementById('cmpf-ac-estado');
    cmPfAntroCargaIds = {};
    cmPfAntroCargaJug.forEach(function(j, r) { CMPF_ANTRO_COLS.forEach(function(k, c) { var el = document.getElementById('cmpf-ac-' + r + '-' + c); if (el) el.value = ''; }); var e = document.getElementById('cmpf-ac-edad-' + r); if (e) e.removeAttribute('data-manual'); });
    cmPfAntroCargaEdades();
    if (!tomaId) { if (est) est.textContent = 'Elige o crea una toma para guardar.'; return; }
    try {
        var r = await supabaseClient.from('cm_pf_anthropometry').select('*').eq('club_id', clubId).eq('toma_id', tomaId).eq('archived', false);
        if (r.error) throw r.error;
        var porJug = {}; (r.data || []).forEach(function(m) { porJug[m.player_id] = m; });
        var n = 0;
        cmPfAntroCargaJug.forEach(function(j, i) {
            var m = porJug[j.id]; if (!m) return; n++;
            cmPfAntroCargaIds[j.id] = m;
            CMPF_ANTRO_COLS.forEach(function(k, c) { var el = document.getElementById('cmpf-ac-' + i + '-' + c); if (el && m[k] != null) el.value = String(parseFloat(m[k])).replace('.', ','); });
            var e = document.getElementById('cmpf-ac-edad-' + i); if (e && m.age_years != null) { e.value = String(parseFloat(m.age_years)).replace('.', ','); e.style.borderColor = '#334155'; }
        });
        if (est) est.textContent = n + ' de ' + cmPfAntroCargaJug.length + ' jugadores ya tienen medidas en esta toma.';
    } catch (e) { if (est) est.textContent = 'Error: ' + (e.message || e); }
}
// Pegar un bloque de Excel (filas separadas por salto de linea, columnas por tabulador)
function cmPfAntroPegar(ev, el) {
    var txt = (ev.clipboardData || window.clipboardData).getData('text'); if (!txt || (txt.indexOf('\t') < 0 && txt.indexOf('\n') < 0)) return;
    ev.preventDefault();
    var r0 = parseInt(el.getAttribute('data-r')), c0 = parseInt(el.getAttribute('data-c'));
    txt.replace(/\r/g, '').split('\n').forEach(function(linea, i) { if (linea === '') return; linea.split('\t').forEach(function(v, j) { var dest = document.getElementById('cmpf-ac-' + (r0 + i) + '-' + (c0 + j)); if (dest) dest.value = v.trim(); }); });
}
async function cmPfAntroCargaGuardar() {
    var tomaId = (document.getElementById('cmpf-ac-toma') || {}).value, fecha = (document.getElementById('cmpf-ac-fecha') || {}).value;
    if (!tomaId) { showToast('Elige o crea una toma', 'warning'); return; }
    if (!fecha) { showToast('Indica la fecha', 'warning'); return; }
    var nuevas = [], cambios = [];
    cmPfAntroCargaJug.forEach(function(j, r) {
        var d = {}, hay = false;
        CMPF_ANTRO_COLS.forEach(function(k, c) { var el = document.getElementById('cmpf-ac-' + r + '-' + c); d[k] = el ? cmPfAntroNum(el.value) : null; if (d[k] != null) hay = true; });
        if (!hay) return;
        var edad = cmPfAntroNum((document.getElementById('cmpf-ac-edad-' + r) || {}).value);
        var prev = cmPfAntroCargaIds[j.id];
        var row = Object.assign({ toma_id: tomaId, age_years: edad }, d, cmPfAntroCalcGuardar(cmPfAntroCalc(d, edad)));
        if (prev) {
            var igual = CMPF_ANTRO_COLS.every(function(k) { return (prev[k] == null ? null : parseFloat(prev[k])) === d[k]; }) && (prev.age_years == null ? null : parseFloat(prev.age_years)) === edad;
            if (!igual) cambios.push({ id: prev.id, row: row });   // se respeta la fecha con la que se guardo
        } else { row.club_id = clubId; row.player_id = j.id; row.measure_date = fecha; row.registered_by = cmPfAntroQuien(); nuevas.push(row); }
    });
    if (!nuevas.length && !cambios.length) { showToast('No hay medidas nuevas ni cambios que guardar', 'warning'); return; }
    try {
        if (nuevas.length) { var r1 = await supabaseClient.from('cm_pf_anthropometry').insert(nuevas); if (r1.error) throw r1.error; }
        for (var i = 0; i < cambios.length; i++) { var r2 = await supabaseClient.from('cm_pf_anthropometry').update(cambios[i].row).eq('id', cambios[i].id); if (r2.error) throw r2.error; }
        showToast(nuevas.length + ' nuevas y ' + cambios.length + ' corregidas', 'success');
        await cmPfAntroCargaRellenar();
        if (typeof cmPfCargarJugadores === 'function') cmPfCargarJugadores();
    } catch (e) { showToast('Error: ' + (e.message || e), 'error'); }
}
document.addEventListener('input', function(ev) { var t = ev.target; if (t && t.id && t.id.indexOf('cmpf-ac-edad-') === 0) t.setAttribute('data-manual', '1'); });
console.log('[Prep. Fisica] cm-pf-antro.js v1 cargado');
