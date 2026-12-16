// ============================================================
// CM-PF-ANTRO.JS v4 · Antropometria segun el informe de valoracion (ISAK)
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
    // Masa lipidica, 2 componentes · Yuhasz modificada por Carter, sobre la suma de 6 pliegues
    if (c.suma6 != null) {
        c.lipidica_pct = 0.1051 * c.suma6 + 2.585;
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
        // Mediciones de todo el club (para comparar dentro de cada toma) y escudo
        var r2 = await Promise.all([
            supabaseClient.from('cm_pf_anthropometry').select('*').eq('club_id', clubId).eq('archived', false).not('toma_id', 'is', null),
            cmPfAntroClub ? Promise.resolve({ data: cmPfAntroClub }) : supabaseClient.from('clubs').select('name,logo_url').eq('id', clubId).maybeSingle()
        ]);
        cmPfAntroEquipo = r2[0].data || [];
        cmPfAntroClub = r2[1].data || null;
        if (!cmPfAntroFilas.some(function(x) { return x.id === cmPfAntroSel; })) cmPfAntroSel = null;
        cmPfRenderAntroTab(c, cmPfAntroFilas);
    } catch (e) { console.error('cmPfCargarAntropometria:', e); c.innerHTML = '<div class="cmpf-empty"><p>Error cargando la antropometría: ' + cmPfAntroEsc(e.message || e) + '</p></div>'; }
}
// ============================================================
// FICHA DE ANTROPOMETRIA (diseno aprobado en maqueta el 16 dic 2026)
// ============================================================
var cmPfAntroSel = null, cmPfAntroEquipo = [], cmPfAntroClub = null, cmPfAntroRankSel = 'suma6';
// Referencia de futbolistas de 2a Federacion del informe de valoracion.
// [media, desviacion, exponente]: el valor se ajusta a la talla (x 170,18 / talla, elevado al exponente) antes de comparar.
// Deducida de las puntuaciones de los 10 informes de la Toma 1 (error maximo 0,007).
var CMPF_ANTRO_REF = { peso: [74.58, 6.86, 3], skf_triceps: [5.84, 2.31, 1], skf_subscapular: [7.77, 1.61, 1], skf_biceps: [3.91, 1.86, 1], skf_iliac_crest: [8.88, 3.27, 1], skf_supraspinal: [6.85, 2.27, 1], skf_abdominal: [9.40, 3.62, 1], skf_thigh: [8.73, 2.73, 1], skf_calf: [4.92, 1.45, 1], girth_arm_relaxed: [30.34, 1.64, 1], girth_arm_flexed: [32.95, 1.81, 1], girth_waist: [77.88, 3.52, 1], girth_hip: [95.23, 3.71, 1], girth_thigh: [54.52, 3.10, 1], girth_calf: [37.18, 3.00, 1], breadth_humerus: [6.88, 0.44, 1], breadth_wrist: [5.69, 0.38, 1], breadth_femur: [9.79, 0.48, 1], pc_brazo: [28.53, 1.78, 1], pc_muslo: [51.75, 3.10, 1], pc_pierna: [35.60, 3.06, 1], muscular_kg: [34.59, 3.93, 3], oseo_kg: [12.35, 1.27, 3], residual_kg: [12.62, 4.27, 3], lipidica_kg: [5.31, 1.01, 3] };
var CMPF_ANTRO_REF_SUMA = { suma6: [42.97, 9.63], suma8: [56.20, 12.12] };
function cmPfAntroZ(k, v, talla) { var r = CMPF_ANTRO_REF[k]; if (!r || v == null || isNaN(v) || !talla) return null; return (v * Math.pow(170.18 / talla, r[2]) - r[0]) / r[1]; }
function cmPfAntroZTxt(z) { return z == null ? '' : (z > 0 ? '+' : (z < 0 ? '−' : '')) + Math.abs(z).toFixed(2).replace('.', ','); }
function cmPfAntroZCol(z) { return z != null && Math.abs(z) > 1 ? '#f5c451' : '#2dd4bf'; }
// Datos que se comparan entre jugadores. asc: el primero es el valor mas bajo
var CMPF_ANTRO_RANK = [
    { k: 'suma6', l: 'Suma 6 pliegues', u: 'mm', d: 1, asc: true }, { k: 'suma8', l: 'Suma 8 pliegues', u: 'mm', d: 1, asc: true },
    { k: 'adiposo_pct', l: 'Tejido adiposo', u: '%', d: 1, asc: true }, { k: 'muscular_pct', l: 'Tejido muscular', u: '%', d: 1, asc: false },
    { k: 'musculo_oseo', l: 'Músculo / óseo', u: '', d: 2, asc: false }, { k: 'peso', l: 'Peso', u: 'kg', d: 1, asc: false }
];
function cmPfAntroCss() {
    if (document.getElementById('cmpf-antro-css')) return;
    var s = document.createElement('style'); s.id = 'cmpf-antro-css';
    s.textContent = '.cmpfa{display:flex;flex-direction:column;gap:16px;color:#e2e8f0}.cmpfa-card{background:#1e293b;border:1px solid #334155;border-radius:12px;padding:16px}'
        + '.cmpfa-cap{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#94a3b8}.cmpfa-num{font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:-.01em}'
        + '.cmpfa-h{margin:0;font-size:15px;font-weight:700;color:#e2e8f0}.cmpfa-sub{font-size:12px;color:#94a3b8}'
        + '.cmpfa-g2{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:16px;align-items:start}.cmpfa-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:10px}'
        + '.cmpfa-row{display:grid;grid-template-columns:118px 46px minmax(0,1fr) 44px;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid #263449;font-size:13px}.cmpfa-row:last-child{border-bottom:none}'
        + '.cmpfa-track{position:relative;height:14px}.cmpfa-track i{position:absolute;display:block}'
        + '.cmpfa-chip{min-height:46px;border-radius:9px;font-size:12px;font-weight:700;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;padding:2px 4px;background:transparent;border:1px dashed #475569;color:#94a3b8}'
        + '.cmpfa-chip span{font-size:10px;font-weight:500}.cmpfa-chip.hecha{border:1px solid #475569;color:#e2e8f0;cursor:pointer}.cmpfa-chip.hecha:hover{border-color:#2dd4bf}.cmpfa-chip.sel{border:1px solid #2dd4bf;background:#0f3d3e;color:#fff}.cmpfa-chip.falta{border:1px dashed #f5c451;color:#f5c451}'
        + '.cmpfa-pill{padding:5px 11px;border-radius:999px;background:#0f172a;border:1px solid #334155;font-size:12px;color:#cbd5e1}.cmpfa-pill b{color:#fff}'
        + '.cmpfa-rbtn{padding:6px 11px;border-radius:7px;border:1px solid #334155;background:#0f172a;color:#cbd5e1;font-size:12px;font-weight:600;cursor:pointer}.cmpfa-rbtn.sel{border-color:#2dd4bf;background:#0f3d3e;color:#fff}'
        + '.cmpfa-rk{display:grid;grid-template-columns:22px minmax(90px,150px) minmax(0,1fr) 52px;gap:8px;align-items:center;padding:4px 6px;border-radius:6px;font-size:12px}.cmpfa-rk.yo{background:#0f3d3e}'
        + '@media(max-width:640px){.cmpfa-row{grid-template-columns:96px 42px minmax(0,1fr) 40px}}';
    document.head.appendChild(s);
}
// Formulario de medidas (el mismo de la entrega 1)
function cmPfAntroFormHtml() {
    var h = '<div id="cmpf-form-antro" style="display:none;background:#1e293b;border-radius:10px;padding:16px;border:1px solid #a78bfa">';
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
    return h;
}
function cmPfAntroVer(id) { cmPfAntroSel = id; var c = document.getElementById('cmpf-tab-antropometria'); if (c) cmPfRenderAntroTab(c, cmPfAntroFilas); }
function cmPfAntroOrd(n) { return n + '.º'; }
// Valores de los jugadores del equipo en una toma (o, sin toma, solo el propio jugador)
function cmPfAntroGrupo(m) {
    var filas = m.toma_id ? cmPfAntroEquipo.filter(function(x) { return x.toma_id === m.toma_id; }) : [m];
    if (!filas.some(function(x) { return x.id === m.id; })) filas.push(m);
    var nom = {}; (cmPfJugadoresData || []).forEach(function(j) { nom[j.id] = j; });
    return filas.map(function(x) { var c = cmPfAntroCalcFila(x); c.peso = x.weight_kg == null ? null : parseFloat(x.weight_kg); return { id: x.id, pid: x.player_id, nombre: nom[x.player_id] ? nom[x.player_id].name : '?', pos: nom[x.player_id] ? nom[x.player_id].position : '', c: c }; });
}
function cmPfAntroPuesto(grupo, mt, id) {
    var v = grupo.filter(function(g) { return g.c[mt.k] != null && !isNaN(g.c[mt.k]); }).sort(function(a, b) { return mt.asc ? a.c[mt.k] - b.c[mt.k] : b.c[mt.k] - a.c[mt.k]; });
    for (var i = 0; i < v.length; i++) if (v[i].id === id) return { n: i + 1, de: v.length, lista: v };
    return { n: null, de: v.length, lista: v };
}
function cmPfAntroFilaZ(etq, valor, dec, z) {
    var x = z == null ? null : (50 + Math.max(-3, Math.min(3, z)) / 3 * 50).toFixed(1);
    var col = cmPfAntroZCol(z);
    return '<div class="cmpfa-row"><div style="color:#cbd5e1">' + etq + '</div><div class="cmpfa-num" style="text-align:right;font-size:15px">' + cmPfAntroTxt(valor, dec) + '</div>'
        + '<div class="cmpfa-track" title="' + (z == null ? 'Sin referencia' : 'Puntuación frente a la referencia: ' + cmPfAntroZTxt(z)) + '"><i style="left:0;right:0;top:6px;height:2px;background:#334155"></i><i style="left:33.3%;width:33.4%;top:2px;height:10px;background:#2a3a55;border-radius:3px"></i><i style="left:50%;top:0;width:1px;height:14px;background:#94a3b8"></i>'
        + (x == null ? '' : '<i style="left:' + x + '%;top:1px;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:' + col + ';border:2px solid #1e293b;box-sizing:border-box"></i>') + '</div>'
        + '<div style="font-size:12px;text-align:right;font-weight:700;color:' + col + '">' + cmPfAntroZTxt(z) + '</div></div>';
}
// Somatocarta: x = ectomorfia - endomorfia; y = 2 x mesomorfia - (endomorfia + ectomorfia)
function cmPfAntroSomatocarta(grupo, id) {
    var W = 300, H = 230, px = function(x) { return (20 + (x + 8) / 16 * (W - 40)).toFixed(1); }, py = function(y) { return (H - 22 - (y + 8) / 24 * (H - 44)).toFixed(1); };
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" style="max-width:320px;display:block;margin:0 auto" role="img" aria-label="Somatocarta del jugador y del equipo">';
    s += '<line x1="' + px(-8) + '" y1="' + py(0) + '" x2="' + px(8) + '" y2="' + py(0) + '" stroke="#334155"/><line x1="' + px(0) + '" y1="' + py(-8) + '" x2="' + px(0) + '" y2="' + py(16) + '" stroke="#334155"/>';
    s += '<path d="M' + px(0) + ' ' + py(14) + ' Q' + px(7) + ' ' + py(4) + ' ' + px(7.5) + ' ' + py(-7.5) + ' Q' + px(0) + ' ' + py(-9.5) + ' ' + px(-7.5) + ' ' + py(-7.5) + ' Q' + px(-7) + ' ' + py(4) + ' ' + px(0) + ' ' + py(14) + 'Z" fill="none" stroke="#475569" stroke-dasharray="4 3"/>';
    s += '<text x="' + px(0) + '" y="12" fill="#94a3b8" font-size="10" text-anchor="middle">Mesomorfia</text><text x="6" y="' + (H - 4) + '" fill="#94a3b8" font-size="10">Endomorfia</text><text x="' + (W - 6) + '" y="' + (H - 4) + '" fill="#94a3b8" font-size="10" text-anchor="end">Ectomorfia</text>';
    var yo = null;
    grupo.forEach(function(g) { var c = g.c; if (c.endo == null || c.meso == null || c.ecto == null) return; var x = c.ecto - c.endo, y = 2 * c.meso - (c.endo + c.ecto); if (g.id === id) { yo = [x, y]; return; } s += '<circle cx="' + px(x) + '" cy="' + py(y) + '" r="3.5" fill="#64748b"><title>' + cmPfAntroEsc(g.nombre) + '</title></circle>'; });
    if (yo) s += '<circle cx="' + px(yo[0]) + '" cy="' + py(yo[1]) + '" r="6" fill="#2dd4bf" stroke="#0f172a" stroke-width="2"/>';
    return s + '</svg>';
}
function cmPfAntroRankHtml(grupo, id) {
    var mt = CMPF_ANTRO_RANK.filter(function(x) { return x.k === cmPfAntroRankSel; })[0] || CMPF_ANTRO_RANK[0];
    var p = cmPfAntroPuesto(grupo, mt, id), ref = CMPF_ANTRO_REF_SUMA[mt.k];
    var h = '<div style="display:flex;flex-wrap:wrap;gap:6px;margin:12px 0">';
    CMPF_ANTRO_RANK.forEach(function(x) { h += '<button type="button" class="cmpfa-rbtn' + (x.k === mt.k ? ' sel' : '') + '" onclick="cmPfAntroRank(\'' + x.k + '\')">' + x.l + '</button>'; });
    h += '</div>';
    if (p.lista.length < 2) return h + '<div class="cmpfa-sub">Todavía no hay más jugadores medidos en esta toma para comparar.</div>';
    var max = Math.max.apply(null, p.lista.map(function(g) { return g.c[mt.k]; })) * 1.08;
    p.lista.forEach(function(g, i) {
        var v = g.c[mt.k], yo = g.id === id;
        h += '<div class="cmpfa-rk' + (yo ? ' yo' : '') + '"><div style="color:#94a3b8">' + (i + 1) + '</div><div style="font-weight:' + (yo ? 700 : 500) + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + cmPfAntroEsc(g.nombre) + '</div>'
            + '<div style="position:relative;height:10px;background:#0f172a;border-radius:5px;overflow:hidden">' + (ref ? '<i style="position:absolute;top:0;bottom:0;left:' + ((ref[0] - ref[1]) / max * 100).toFixed(1) + '%;width:' + (2 * ref[1] / max * 100).toFixed(1) + '%;background:#2a3a55"></i>' : '') + '<i style="position:absolute;left:0;top:2px;height:6px;border-radius:3px;width:' + (v / max * 100).toFixed(1) + '%;background:' + (yo ? '#2dd4bf' : '#64748b') + '"></i></div>'
            + '<div class="cmpfa-num" style="text-align:right;font-size:13px">' + cmPfAntroTxt(v, mt.d) + '</div></div>';
    });
    h += '<div class="cmpfa-sub" style="margin-top:8px">Ordenado de ' + (mt.asc ? 'menor a mayor' : 'mayor a menor') + (mt.u ? ' · en ' + mt.u : '') + '.' + (ref ? ' Franja oscura: referencia de 2ª Federación (' + cmPfAntroTxt(ref[0], 2) + ' ± ' + cmPfAntroTxt(ref[1], 2) + ').' : '') + '</div>';
    return h;
}
function cmPfAntroRank(k) { cmPfAntroRankSel = k; var el = document.getElementById('cmpf-antro-rank'), m = cmPfAntroFilas.filter(function(x) { return x.id === cmPfAntroSel; })[0]; if (el && m) el.innerHTML = cmPfAntroRankHtml(cmPfAntroGrupo(m), m.id); }

function cmPfRenderAntroTab(ct, mm) {
    cmPfAntroCss();
    var j = cmPfJugadorActual || {}, club = cmPfAntroClub || {};
    var m = mm.filter(function(x) { return x.id === cmPfAntroSel; })[0] || mm[0] || null;
    cmPfAntroSel = m ? m.id : null;
    var tomaDe = {}; cmPfAntroTomas.forEach(function(t) { tomaDe[t.id] = t; });
    var toma = m ? tomaDe[m.toma_id] : null;
    var ini = j.name ? j.name.split(' ').map(function(p) { return p.charAt(0); }).join('').substring(0, 2).toUpperCase() : '?';
    var h = '<div class="cmpfa">';
    // --- Cabecera: foto, jugador, escudo ---
    h += '<div style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between"><div style="display:flex;gap:14px;align-items:center;min-width:0">';
    h += '<div style="width:72px;height:72px;border-radius:50%;border:2px solid #2dd4bf;background:#1e293b;overflow:hidden;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:700;color:#94a3b8">' + (j.photo_url ? '<img src="' + cmPfAntroEsc(j.photo_url) + '" alt="" style="width:100%;height:100%;object-fit:cover">' : ini) + '</div>';
    h += '<div style="min-width:0"><div class="cmpfa-cap">Antropometría' + (j.position ? ' · ' + cmPfAntroEsc(String(j.position).replace(/_/g, ' ')) : '') + (j.dorsal ? ' · n.º ' + j.dorsal : '') + '</div><div style="font-size:24px;font-weight:700;line-height:1.2">' + cmPfAntroEsc(j.name || '') + '</div>';
    if (m) { var ed = m.age_years != null ? parseFloat(m.age_years) : cmPfAntroEdad(m.player_id, m.measure_date); h += '<div class="cmpfa-sub">' + (ed != null ? cmPfAntroTxt(ed, 1) + ' años · ' : '') + 'valorado el ' + cmPfFormatFecha(m.measure_date) + (toma && toma.evaluador ? ' · ' + cmPfAntroEsc(toma.evaluador) : '') + '</div>'; }
    h += '</div></div><div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">';
    if (m) h += '<button class="cmpf-btn cmpf-btn-secondary cmpf-btn-sm" onclick="cmPfEditarAntro(\'' + m.id + '\')">Editar medidas</button><button class="cmpf-btn cmpf-btn-secondary cmpf-btn-sm" title="Quitar esta medición" onclick="cmPfArchivarAntro(\'' + m.id + '\')">Quitar</button>';
    h += '<button class="cmpf-btn cmpf-btn-secondary cmpf-btn-sm" onclick="cmPfMostrarFormAntro()">+ Nueva</button>';
    if (m) h += '<button class="cmpf-btn cmpf-btn-primary cmpf-btn-sm" onclick="cmPfAntroPdfJugador()">Informe PDF</button>';
    h += '<div style="display:flex;gap:8px;align-items:center;margin-left:6px"><div style="text-align:right"><div style="font-size:13px;font-weight:700">' + cmPfAntroEsc(club.name || j.team_name || '') + '</div><div class="cmpfa-sub">' + (m ? 'Temporada ' + cmPfAntroTemporada(m.measure_date) : '') + '</div></div>' + (club.logo_url ? '<img src="' + cmPfAntroEsc(club.logo_url) + '" alt="Escudo" style="width:52px;height:52px;object-fit:contain">' : '') + '</div>';
    h += '</div></div>';
    h += cmPfAntroFormHtml();
    if (!m) { ct.innerHTML = h + '<div class="cmpf-empty"><p>Este jugador todavía no tiene mediciones.<br>Pulsa «+ Nueva», o carga a todo el equipo desde la lista de jugadores.</p></div></div>'; return; }

    // --- Tomas de la temporada ---
    var temp = cmPfAntroTemporada(m.measure_date);
    var tt = cmPfAntroTomas.filter(function(t) { return t.temporada === temp; }).sort(function(a, b) { return a.numero - b.numero; });
    var porToma = {}; mm.forEach(function(x) { if (x.toma_id && !porToma[x.toma_id]) porToma[x.toma_id] = x; });
    var sueltas = mm.filter(function(x) { return !x.toma_id; });
    var hechas = tt.filter(function(t) { return porToma[t.id]; }).length + sueltas.length;
    h += '<div class="cmpfa-card" style="padding:12px 16px"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px;align-items:baseline"><div class="cmpfa-cap" style="color:#e2e8f0">Tomas de la temporada ' + temp + '</div><div class="cmpfa-sub">' + hechas + (hechas === 1 ? ' hecha' : ' hechas') + ' · pulsa una toma para verla</div></div>';
    h += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(62px,1fr));gap:6px;margin-top:10px">';
    var corta = function(f) { var d = new Date(f + 'T12:00:00'); return d.getDate() + ' ' + ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][d.getMonth()]; };
    tt.forEach(function(t) { var x = porToma[t.id]; if (x) h += '<button type="button" class="cmpfa-chip hecha' + (x.id === m.id ? ' sel' : '') + '" onclick="cmPfAntroVer(\'' + x.id + '\')">T' + t.numero + '<span>' + corta(x.measure_date) + '</span></button>'; else h += '<div class="cmpfa-chip falta" title="El equipo tiene esta toma, pero este jugador no está medido">T' + t.numero + '<span>sin medir</span></div>'; });
    sueltas.forEach(function(x) { h += '<button type="button" class="cmpfa-chip hecha' + (x.id === m.id ? ' sel' : '') + '" onclick="cmPfAntroVer(\'' + x.id + '\')">Suelta<span>' + corta(x.measure_date) + '</span></button>'; });
    for (var n = tt.length + sueltas.length + 1; n <= 12; n++) h += '<div class="cmpfa-chip">T' + n + '<span>—</span></div>';
    h += '</div></div>';

    // --- Datos de la medicion elegida ---
    var d = {}; CMPF_ANTRO_COLS.forEach(function(k) { d[k] = m[k] == null ? null : parseFloat(m[k]); });
    var c = cmPfAntroCalcFila(m), talla = d.height_cm, grupo = cmPfAntroGrupo(m);
    // medicion anterior del mismo jugador, para las diferencias
    var ant = mm.filter(function(x) { return x.measure_date < m.measure_date; })[0] || null, ca = ant ? cmPfAntroCalcFila(ant) : null;
    var dif = function(a, b, dec, u) { if (!ant || a == null || b == null) return ''; var x = a - b; return ' · ' + (x > 0 ? '+' : (x < 0 ? '−' : '')) + Math.abs(x).toFixed(dec).replace('.', ',') + (u ? ' ' + u : '') + ' desde la anterior'; };
    var puesto = function(k) { var mt = CMPF_ANTRO_RANK.filter(function(x) { return x.k === k; })[0]; if (!mt) return ''; var p = cmPfAntroPuesto(grupo, mt, m.id); return p.n && p.de > 1 ? cmPfAntroOrd(p.n) + ' de ' + p.de + (mt.asc ? ' (de menor a mayor)' : ' (de mayor a menor)') : ''; };
    var kpi = function(l, v, dec, u, nota, nota2) { return '<div class="cmpfa-card" style="padding:12px"><div class="cmpfa-cap">' + l + '</div><div class="cmpfa-num" style="font-size:26px;line-height:1.15;margin-top:4px">' + cmPfAntroTxt(v, dec) + ' <span style="font-size:12px;color:#94a3b8;font-weight:600">' + u + '</span></div><div class="cmpfa-sub" style="margin-top:3px">' + nota + '</div>' + (nota2 ? '<div class="cmpfa-sub" style="color:#5eead4">' + nota2 + '</div>' : '') + '</div>'; };
    var zs = function(k, v) { var r = CMPF_ANTRO_REF_SUMA[k]; return v == null ? '' : 'Referencia ' + cmPfAntroTxt(r[0], 2) + ' ± ' + cmPfAntroTxt(r[1], 2); };
    h += '<div class="cmpfa-kpis">';
    h += kpi('Masa corporal', d.weight_kg, 1, 'kg', 'IMC ' + cmPfAntroTxt(c.imc, 2) + dif(d.weight_kg, ant ? parseFloat(ant.weight_kg) : null, 1, 'kg'), puesto('peso'));
    h += kpi('Talla', talla, 1, 'cm', 'Cintura / talla ' + cmPfAntroTxt(c.cintura_talla, 2), '');
    h += kpi('Suma 6 pliegues', c.suma6, 1, 'mm', zs('suma6', c.suma6) + dif(c.suma6, ca && ca.suma6, 1, 'mm'), puesto('suma6'));
    h += kpi('Suma 8 pliegues', c.suma8, 1, 'mm', zs('suma8', c.suma8) + dif(c.suma8, ca && ca.suma8, 1, 'mm'), puesto('suma8'));
    h += kpi('Tejido muscular', c.muscular_pct, 1, '%', cmPfAntroTxt(c.muscular_kg, 2) + ' kg' + dif(c.muscular_kg, ca && ca.muscular_kg, 2, 'kg'), puesto('muscular_pct'));
    h += kpi('Tejido adiposo', c.adiposo_pct, 1, '%', cmPfAntroTxt(c.adiposo_kg, 2) + ' kg' + dif(c.adiposo_kg, ca && ca.adiposo_kg, 2, 'kg'), puesto('adiposo_pct'));
    h += '</div>';

    // --- Composicion corporal ---
    var comp = [['Muscular', 'muscular', '#2dd4bf', 'Lee'], ['Óseo', 'oseo', '#e2e8f0', 'Rocha'], ['Residual', 'residual', '#64748b', 'por diferencia'], ['Adiposo', 'adiposo', '#f5c451', 'Kerr']];
    h += '<div class="cmpfa-card"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px;align-items:baseline"><h4 class="cmpfa-h">Composición corporal <span class="cmpfa-sub" style="font-weight:500">cuatro componentes · ' + cmPfAntroTxt(d.weight_kg, 2) + ' kg</span></h4><div class="cmpfa-sub">' + (ant ? 'Comparado con el ' + cmPfFormatFecha(ant.measure_date) : 'Primera medición: aún no hay con qué comparar') + '</div></div>';
    if (c.residual_kg != null) {
        h += '<div style="display:flex;height:30px;border-radius:7px;overflow:hidden;margin-top:12px;gap:2px">'; comp.forEach(function(x) { h += '<div title="' + x[0] + '" style="width:' + Math.max(0, c[x[1] + '_pct']).toFixed(1) + '%;background:' + x[2] + '"></div>'; }); h += '</div>';
        h += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-top:12px">';
        comp.forEach(function(x) { var z = cmPfAntroZ(x[1] + '_kg', c[x[1] + '_kg'], talla); h += '<div style="display:flex;gap:8px;align-items:flex-start"><div style="width:10px;height:10px;border-radius:3px;margin-top:5px;background:' + x[2] + ';flex-shrink:0"></div><div><div style="font-size:12px;color:#cbd5e1">' + x[0] + '</div><div class="cmpfa-num" style="font-size:20px;line-height:1.15">' + cmPfAntroTxt(c[x[1] + '_pct'], 1) + ' % <span style="font-size:12px;color:#94a3b8;font-weight:600">' + cmPfAntroTxt(c[x[1] + '_kg'], 2) + ' kg</span></div><div class="cmpfa-sub">' + x[3] + (z != null ? ' · ' + cmPfAntroZTxt(z) : '') + (ca && ca[x[1] + '_kg'] != null ? dif(c[x[1] + '_kg'], ca[x[1] + '_kg'], 2, 'kg') : '') + '</div></div></div>'; });
        h += '</div>';
    } else h += '<div class="cmpfa-sub" style="margin-top:10px">Faltan medidas o la edad para calcular los cuatro componentes.</div>';
    h += '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:14px;padding-top:12px;border-top:1px solid #334155">';
    [['Índice músculo / óseo', c.musculo_oseo, 2, ''], ['Cintura / cadera', c.cintura_cadera, 2, ''], ['Cintura / talla', c.cintura_talla, 2, ''], ['Masa lipídica (2 comp.)', c.lipidica_pct, 1, ' %' + (c.lipidica_kg != null ? ' · ' + cmPfAntroTxt(c.lipidica_kg, 2) + ' kg' : '')]].forEach(function(x) { if (x[1] != null) h += '<span class="cmpfa-pill">' + x[0] + ' <b>' + cmPfAntroTxt(x[1], x[2]) + '</b>' + x[3] + '</span>'; });
    h += '</div></div>';

    // --- Medidas frente a la referencia ---
    h += '<div><div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px;align-items:baseline;margin-bottom:8px"><h4 class="cmpfa-h">Medidas frente a la referencia de 2ª Federación</h4><div class="cmpfa-sub">Línea central = media · franja = ±1 desviación · punto = el jugador, ajustado a su talla</div></div><div class="cmpfa-g2">';
    CMPF_ANTRO_GRUPOS.slice(1).forEach(function(g, gi) {
        var card = function(tit, u, filas) { return '<div class="cmpfa-card" style="padding:12px 16px"><div style="display:flex;justify-content:space-between;align-items:baseline"><div class="cmpfa-cap" style="color:#e2e8f0">' + tit + '</div><div class="cmpfa-sub">' + u + '</div></div>' + filas + '</div>'; };
        var filas = ''; g.f.forEach(function(f) { filas += cmPfAntroFilaZ(f[1], d[f[0]], 1, cmPfAntroZ(f[0], d[f[0]], talla)); });
        h += card(g.t, g.u, filas);
        if (gi === 1) { var f2 = ''; [['Brazo', 'brazo'], ['Muslo', 'muslo'], ['Pierna', 'pierna']].forEach(function(x) { f2 += cmPfAntroFilaZ(x[0] + ' <span style="color:#94a3b8">· ' + cmPfAntroTxt(c['area_' + x[1]], 1) + ' cm²</span>', c['pc_' + x[1]], 1, cmPfAntroZ('pc_' + x[1], c['pc_' + x[1]], talla)); }); h += card('Perímetros corregidos y área muscular', 'cm', f2); }
    });
    h += '</div></div>';

    // --- Somatotipo y evolucion ---
    h += '<div class="cmpfa-g2"><div class="cmpfa-card"><h4 class="cmpfa-h">Somatotipo <span class="cmpfa-sub" style="font-weight:500">Heath-Carter</span></h4>';
    h += '<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:12px 0"><div><div class="cmpfa-num" style="font-size:26px;color:#f5c451">' + cmPfAntroTxt(c.endo, 1) + '</div><div style="font-size:12px">Endomorfia</div></div><div><div class="cmpfa-num" style="font-size:26px;color:#2dd4bf">' + cmPfAntroTxt(c.meso, 1) + '</div><div style="font-size:12px">Mesomorfia</div></div><div><div class="cmpfa-num" style="font-size:26px">' + cmPfAntroTxt(c.ecto, 1) + '</div><div style="font-size:12px">Ectomorfia</div></div></div>';
    h += cmPfAntroSomatocarta(grupo, m.id) + '<div class="cmpfa-sub" style="text-align:center;margin-top:4px">Punto verde: el jugador' + (grupo.length > 1 ? ' · puntos grises: resto del equipo en esta toma' : '') + '</div></div>';
    h += '<div class="cmpfa-card"><h4 class="cmpfa-h">Evolución entre tomas</h4>';
    if (mm.length >= 2) h += '<div style="height:230px;margin-top:10px"><canvas id="cmpf-antro-evo"></canvas></div>';
    else h += '<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:12px"><div><div class="cmpfa-cap">Peso</div><div class="cmpfa-num" style="font-size:20px">' + cmPfAntroTxt(d.weight_kg, 1) + ' kg</div></div><div><div class="cmpfa-cap">Suma 6</div><div class="cmpfa-num" style="font-size:20px">' + cmPfAntroTxt(c.suma6, 1) + ' mm</div></div><div><div class="cmpfa-cap">Perím. corr.</div><div class="cmpfa-num" style="font-size:20px">' + cmPfAntroTxt(c.suma_pc, 1) + ' cm</div></div></div><div style="margin-top:12px;padding:12px;border:1px dashed #475569;border-radius:9px;font-size:13px;line-height:1.5;color:#cbd5e1">Con la segunda toma aparecerán aquí las curvas de peso, pliegues y masa muscular, y en cada dato la diferencia con la toma anterior.</div>';
    h += '</div></div>';

    // --- En el equipo ---
    h += '<div class="cmpfa-card"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px;align-items:baseline"><h4 class="cmpfa-h">En el equipo' + (toma ? ' · Toma ' + toma.numero : '') + '</h4><div class="cmpfa-sub">' + grupo.length + (grupo.length === 1 ? ' jugador medido' : ' jugadores medidos') + '</div></div><div id="cmpf-antro-rank">' + cmPfAntroRankHtml(grupo, m.id) + '</div></div>';

    // --- Que dice la ciencia ---
    h += '<div class="cmpfa-card"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px;align-items:baseline"><h4 class="cmpfa-h">Qué dice la ciencia de estos datos</h4><div class="cmpfa-sub">Estudios con futbolistas profesionales</div></div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin-top:12px">';
    [['Qué mirar', 'Para seguir a un futbolista, la suma de pliegues detecta mejor los cambios que el porcentaje de grasa. Y siempre con la misma fórmula: entre fórmulas los resultados no son comparables.', 'Iga 2014 · Bongiovanni 2024 · Yargıç 2020'],
     ['Cuándo cambia', 'El mayor cambio llega tras la pretemporada: baja la grasa y sube la masa magra. En competición los cambios son pequeños y el peso apenas se mueve.', 'Carling 2010 · Milanese 2015 · Flannigan 2023'],
     ['Con quién comparar', 'Los valores dependen del puesto: porteros y centrales no se leen igual que extremos o medios. Cada jugador, contra su línea y contra sí mismo.', 'Carling 2010 · Owen 2018 · Slimani 2019'],
     ['Relación con el rendimiento', 'Más grasa se asocia a menos velocidad y peor capacidad de repetir sprints; más músculo en muslo y pierna, a mejor salto. Son asociaciones en grupos pequeños.', 'Brocherie 2014 · Rios-Limas 2025']].forEach(function(x) { h += '<div style="padding:12px;border-radius:9px;background:#0f172a;border:1px solid #334155"><div class="cmpfa-cap" style="color:#2dd4bf">' + x[0] + '</div><div style="font-size:12.5px;line-height:1.5;color:#cbd5e1;margin-top:5px">' + x[1] + '</div><div class="cmpfa-sub" style="margin-top:6px;font-size:11px">' + x[2] + '</div></div>'; });
    h += '</div></div></div>';
    ct.innerHTML = h;
    if (mm.length >= 2) cmPfAntroEvo(mm.slice().reverse());
}
function cmPfAntroEvo(mm) {
    var cv = document.getElementById('cmpf-antro-evo'); if (!cv || typeof Chart === 'undefined') return;
    if (window.cmPfChartAntroEvo) window.cmPfChartAntroEvo.destroy();
    var tomaDe = {}; cmPfAntroTomas.forEach(function(t) { tomaDe[t.id] = t; });
    var cc = mm.map(cmPfAntroCalcFila);
    // Cada dato como cambio en % desde la primera medicion, para que quepan todos en la misma escala
    var serie = function(l, vals, col, u) { var base = null; vals.forEach(function(v) { if (base === null && v != null) base = v; }); return { label: l, reales: vals, unidad: u, data: vals.map(function(v) { return v == null || !base ? null : Math.round((v / base - 1) * 1000) / 10; }), borderColor: col, backgroundColor: col, tension: .3, pointRadius: 4, spanGaps: true }; };
    window.cmPfChartAntroEvo = new Chart(cv, { type: 'line',
        data: { labels: mm.map(function(m) { var t = tomaDe[m.toma_id]; return (t ? 'T' + t.numero + ' · ' : '') + cmPfFormatFecha(m.measure_date).substring(0, 5); }),
            datasets: [serie('Peso', mm.map(function(m) { return m.weight_kg == null ? null : parseFloat(m.weight_kg); }), '#e2e8f0', 'kg'), serie('Muscular', cc.map(function(c) { return c.muscular_kg; }), '#2dd4bf', 'kg'), serie('Suma 6 pliegues', cc.map(function(c) { return c.suma6; }), '#f5c451', 'mm'), serie('Adiposo', cc.map(function(c) { return c.adiposo_kg; }), '#a78bfa', 'kg')] },
        options: { responsive: true, maintainAspectRatio: false,
            plugins: { legend: { labels: { color: '#cbd5e1', font: { size: 11 }, boxWidth: 12 } }, tooltip: { callbacks: { label: function(x) { var v = x.dataset.reales[x.dataIndex]; return x.dataset.label + ': ' + (v == null ? '--' : String(Math.round(v * 100) / 100).replace('.', ',') + ' ' + x.dataset.unidad) + ' (' + (x.parsed.y > 0 ? '+' : '') + String(x.parsed.y).replace('.', ',') + ' %)'; } } } },
            scales: { x: { ticks: { color: '#94a3b8' }, grid: { color: '#263449' } }, y: { title: { display: true, text: 'Cambio desde la primera medición (%)', color: '#94a3b8' }, ticks: { color: '#94a3b8' }, grid: { color: '#263449' } } } } });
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
        if (!cmPfAntroEditId) cmPfAntroSel = null;   // al guardar una nueva, se abre la nueva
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
        var va = document.getElementById('cmpf-vista-antro'); if (va && va.style.display !== 'none') cmPfAntroEqCargar();
    } catch (e) { showToast('Error: ' + (e.message || e), 'error'); }
}
document.addEventListener('input', function(ev) { var t = ev.target; if (t && t.id && t.id.indexOf('cmpf-ac-edad-') === 0) t.setAttribute('data-manual', '1'); });

// ============================================================
// VISTA DE EQUIPO (entrega 3): ranking, por lineas, comparar dos jugadores, evolucion por tomas
// ============================================================
var cmPfAntroEqToma = null, cmPfAntroEqMet = 'suma6', cmPfAntroEqA = null, cmPfAntroEqB = null;
// Todos los datos que se pueden ordenar o comparar. asc: el primero es el valor mas bajo; tol: cambio minimo que se colorea entre tomas
var CMPF_ANTRO_MET = CMPF_ANTRO_RANK.map(function(x) { return { k: x.k, l: x.l, u: x.u, d: x.d, asc: x.asc, g: 'Principales' }; }).concat([
    { k: 'muscular_kg', l: 'Tejido muscular (kg)', u: 'kg', d: 2, asc: false, g: 'Composición' }, { k: 'adiposo_kg', l: 'Tejido adiposo (kg)', u: 'kg', d: 2, asc: true, g: 'Composición' }, { k: 'oseo_kg', l: 'Tejido óseo (kg)', u: 'kg', d: 2, asc: false, g: 'Composición' }, { k: 'residual_kg', l: 'Tejido residual (kg)', u: 'kg', d: 2, asc: false, g: 'Composición' }, { k: 'lipidica_pct', l: 'Masa lipídica (2 comp.)', u: '%', d: 1, asc: true, g: 'Composición' },
    { k: 'imc', l: 'IMC', u: '', d: 2, asc: true, g: 'Índices' }, { k: 'cintura_cadera', l: 'Cintura / cadera', u: '', d: 2, asc: true, g: 'Índices' }, { k: 'cintura_talla', l: 'Cintura / talla', u: '', d: 2, asc: true, g: 'Índices' },
    { k: 'pc_brazo', l: 'Perímetro corregido de brazo', u: 'cm', d: 1, asc: false, g: 'Perímetros corregidos' }, { k: 'pc_muslo', l: 'Perímetro corregido de muslo', u: 'cm', d: 1, asc: false, g: 'Perímetros corregidos' }, { k: 'pc_pierna', l: 'Perímetro corregido de pierna', u: 'cm', d: 1, asc: false, g: 'Perímetros corregidos' },
    { k: 'endo', l: 'Endomorfia', u: '', d: 1, asc: true, g: 'Somatotipo' }, { k: 'meso', l: 'Mesomorfia', u: '', d: 1, asc: false, g: 'Somatotipo' }, { k: 'ecto', l: 'Ectomorfia', u: '', d: 1, asc: false, g: 'Somatotipo' }
]);
CMPF_ANTRO_GRUPOS.forEach(function(g, gi) { g.f.forEach(function(f) { if (f[0] === 'weight_kg') return; CMPF_ANTRO_MET.push({ k: f[0], l: (gi === 1 ? 'Pliegue · ' : gi === 2 ? 'Perímetro · ' : gi === 3 ? 'Diámetro · ' : '') + f[1], u: g.u, d: 1, asc: gi === 1, g: g.t }); }); });
function cmPfAntroMet(k) { return CMPF_ANTRO_MET.filter(function(x) { return x.k === k; })[0] || CMPF_ANTRO_MET[0]; }
function cmPfAntroLinea(pos) { var g = typeof cmPfGetPosGroup === 'function' ? cmPfGetPosGroup(String(pos || '').replace(/_/g, ' ')) : 'otro'; return { portero: 'Porteros', defensa: 'Defensas', medio: 'Medios', delantero: 'Atacantes', otro: 'Sin puesto' }[g] || 'Sin puesto'; }

// Boton y contenedor de la vista, junto a las demas vistas de Preparacion Fisica
if (typeof cmPfRenderPanel === 'function') {
    var cmPfAntroRenderPanelOrig = cmPfRenderPanel;
    cmPfRenderPanel = function(container) {
        cmPfAntroRenderPanelOrig(container);
        var tg = container.querySelector('.cmpf-vista-toggle'), vj = document.getElementById('cmpf-vista-jugadores');
        if (!tg || !vj || document.getElementById('cmpf-vista-antro')) return;
        var b = document.createElement('button'); b.className = 'cmpf-vista-btn'; b.setAttribute('data-vista', 'antro'); b.textContent = 'Antropometría'; b.onclick = function() { cmPfCambiarVista('antro'); };
        tg.appendChild(b);
        var v = document.createElement('div'); v.id = 'cmpf-vista-antro'; v.style.display = 'none'; v.innerHTML = '<div id="cmpf-antro-eq"></div>';
        vj.parentNode.insertBefore(v, vj.nextSibling);
    };
}
if (typeof cmPfCambiarVista === 'function') {
    var cmPfAntroCambiarVistaOrig = cmPfCambiarVista;
    cmPfCambiarVista = function(vista) {
        cmPfAntroCambiarVistaOrig(vista);
        var v = document.getElementById('cmpf-vista-antro'); if (v) v.style.display = vista === 'antro' ? 'block' : 'none';
        if (vista === 'antro') cmPfAntroEqCargar();
    };
}
document.addEventListener('cmTeamChanged', function() { var v = document.getElementById('cmpf-vista-antro'); if (v && v.style.display !== 'none') cmPfAntroEqPintar(); });

async function cmPfAntroEqCargar() {
    var c = document.getElementById('cmpf-antro-eq'); if (!c) return;
    c.innerHTML = '<div class="cmpf-empty"><div class="icon">...</div><p>Cargando antropometría del equipo...</p></div>';
    try {
        await cmPfAntroPreparar(true);
        var r = await Promise.all([
            supabaseClient.from('cm_pf_anthropometry').select('*').eq('club_id', clubId).eq('archived', false).not('toma_id', 'is', null),
            cmPfAntroClub ? Promise.resolve({ data: cmPfAntroClub }) : supabaseClient.from('clubs').select('name,logo_url').eq('id', clubId).maybeSingle()
        ]);
        if (r[0].error) throw r[0].error;
        cmPfAntroEquipo = r[0].data || []; cmPfAntroClub = r[1].data || null;
        if (!cmPfAntroTomas.some(function(t) { return t.id === cmPfAntroEqToma; })) cmPfAntroEqToma = cmPfAntroUltimaToma() || null;
        cmPfAntroEqPintar();
    } catch (e) { console.error('cmPfAntroEqCargar:', e); c.innerHTML = '<div class="cmpf-empty"><p>Error: ' + cmPfAntroEsc(e.message || e) + '</p></div>'; }
}
// Jugadores que se ven (equipo elegido en la cabecera) y sus valores en una toma
function cmPfAntroEqJug() { var jj = (cmPfJugadoresData || []).slice(); if (typeof cmJugadorVisible === 'function') jj = jj.filter(function(j) { return cmJugadorVisible(j.team_id ? [j.team_id] : []); }); if (cmPfFiltroEquipo !== 'all') jj = jj.filter(function(j) { return j.team_id === cmPfFiltroEquipo; }); return jj; }
function cmPfAntroEqDatos(tomaId) {
    var jug = {}; cmPfAntroEqJug().forEach(function(j) { jug[j.id] = j; });
    var visto = {}, out = [];
    cmPfAntroEquipo.forEach(function(x) {
        if (x.toma_id !== tomaId || !jug[x.player_id] || visto[x.player_id]) return; visto[x.player_id] = true;
        var c = cmPfAntroCalcFila(x); c.peso = x.weight_kg == null ? null : parseFloat(x.weight_kg);
        CMPF_ANTRO_COLS.forEach(function(k) { if (c[k] === undefined) c[k] = x[k] == null ? null : parseFloat(x[k]); });
        out.push({ id: x.id, pid: x.player_id, nombre: jug[x.player_id].name || '?', pos: jug[x.player_id].position || '', dorsal: jug[x.player_id].dorsal, talla: c.height_cm, c: c });
    });
    return out;
}
function cmPfAntroEqAbrir(pid, mid) { cmPfAbrirFicha(pid); cmPfAntroSel = mid; cmPfCambiarTab('antropometria'); }
function cmPfAntroEqSet(campo, valor) { if (campo === 'toma') cmPfAntroEqToma = valor; else if (campo === 'met') cmPfAntroEqMet = valor; else if (campo === 'a') cmPfAntroEqA = valor; else if (campo === 'b') cmPfAntroEqB = valor; cmPfAntroEqPintar(); }
function cmPfAntroEqOpcMet(sel) { var h = '', g = null; CMPF_ANTRO_MET.forEach(function(m) { if (m.g !== g) { if (g !== null) h += '</optgroup>'; g = m.g; h += '<optgroup label="' + g + '">'; } h += '<option value="' + m.k + '"' + (m.k === sel ? ' selected' : '') + '>' + m.l + '</option>'; }); return h + '</optgroup>'; }

function cmPfAntroEqPintar() {
    var ct = document.getElementById('cmpf-antro-eq'); if (!ct) return;
    cmPfAntroCss();
    var club = cmPfAntroClub || {}, sel = 'background:#0f172a;border:1px solid #334155;color:#e2e8f0;padding:7px 10px;border-radius:7px;font-size:13px;max-width:100%';
    var toma = cmPfAntroTomas.filter(function(t) { return t.id === cmPfAntroEqToma; })[0] || null;
    var h = '<div class="cmpfa">';
    h += '<div style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between"><div style="display:flex;gap:14px;align-items:center">' + (club.logo_url ? '<img src="' + cmPfAntroEsc(club.logo_url) + '" alt="Escudo" style="width:60px;height:60px;object-fit:contain">' : '') + '<div><div class="cmpfa-cap">' + cmPfAntroEsc(club.name || '') + ' · Antropometría del equipo</div><div style="font-size:24px;font-weight:700;line-height:1.2">' + (toma ? 'Toma ' + toma.numero + (toma.nombre ? ' · ' + cmPfAntroEsc(toma.nombre) : '') : 'Sin tomas') + '</div>';
    if (!toma) { ct.innerHTML = h + '</div></div><button class="cmpf-btn cmpf-btn-primary cmpf-btn-sm" onclick="cmPfAntroAbrirCarga()">Cargar medidas</button></div><div class="cmpf-empty"><p>Todavía no hay ninguna toma. Pulsa «Cargar medidas» para crear la primera.</p></div></div>'; return; }
    var datos = cmPfAntroEqDatos(toma.id), total = cmPfAntroEqJug().length;
    var fechas = cmPfAntroEquipo.filter(function(x) { return x.toma_id === toma.id; }).map(function(x) { return x.measure_date; }).sort();
    h += '<div class="cmpfa-sub">' + (fechas.length ? (fechas[0] === fechas[fechas.length - 1] ? cmPfFormatFecha(fechas[0]) : cmPfFormatFecha(fechas[0]) + ' a ' + cmPfFormatFecha(fechas[fechas.length - 1])) + ' · ' : '') + datos.length + ' de ' + total + ' jugadores medidos · temporada ' + toma.temporada + '</div></div></div>';
    h += '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center"><select style="' + sel + '" onchange="cmPfAntroEqSet(\'toma\',this.value)" aria-label="Toma">' + cmPfAntroTomas.slice().reverse().map(function(t) { return '<option value="' + t.id + '"' + (t.id === toma.id ? ' selected' : '') + '>' + cmPfAntroEsc(cmPfAntroTomaTxt(t)) + '</option>'; }).join('') + '</select><button class="cmpf-btn cmpf-btn-secondary cmpf-btn-sm" onclick="cmPfAntroAbrirCarga()">Cargar medidas</button><button class="cmpf-btn cmpf-btn-primary cmpf-btn-sm" onclick="cmPfAntroPdfEquipo()">Informe de equipo PDF</button></div></div>';
    if (!datos.length) { ct.innerHTML = h + '<div class="cmpf-empty"><p>Ningún jugador medido en esta toma todavía.</p></div></div>'; return; }

    // --- Ranking ---
    var mt = cmPfAntroMet(cmPfAntroEqMet), refS = CMPF_ANTRO_REF_SUMA[mt.k];
    var lista = datos.filter(function(g) { return g.c[mt.k] != null && !isNaN(g.c[mt.k]); }).sort(function(a, b) { return mt.asc ? a.c[mt.k] - b.c[mt.k] : b.c[mt.k] - a.c[mt.k]; });
    var vals = lista.map(function(g) { return g.c[mt.k]; }), max = (vals.length ? Math.max.apply(null, vals) : 1) * 1.08, media = vals.length ? vals.reduce(function(a, b) { return a + b; }, 0) / vals.length : null;
    h += '<div class="cmpfa-card"><div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between"><h4 class="cmpfa-h">Ranking</h4><div class="cmpfa-sub">Media del equipo: <b style="color:#e2e8f0">' + cmPfAntroTxt(media, mt.d) + (mt.u ? ' ' + mt.u : '') + '</b> · ordenado de ' + (mt.asc ? 'menor a mayor' : 'mayor a menor') + '</div></div>';
    h += '<div style="display:flex;flex-wrap:wrap;gap:6px;margin:12px 0;align-items:center">';
    CMPF_ANTRO_RANK.forEach(function(x) { h += '<button type="button" class="cmpfa-rbtn' + (x.k === mt.k ? ' sel' : '') + '" onclick="cmPfAntroEqSet(\'met\',\'' + x.k + '\')">' + x.l + '</button>'; });
    h += '<select style="' + sel + ';padding:5px 8px;font-size:12px" onchange="cmPfAntroEqSet(\'met\',this.value)" aria-label="Cualquier medida">' + cmPfAntroEqOpcMet(mt.k) + '</select></div>';
    h += '<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:13px;min-width:680px"><thead><tr class="cmpfa-cap">' + ['#', 'Jugador', 'Puesto', 'Peso', 'Suma 6', 'Adip. %', 'Musc. %', 'M/O'].map(function(t, i) { return '<th style="padding:6px 8px;text-align:' + (i > 2 ? 'right' : 'left') + ';font-size:11px">' + t + '</th>'; }).join('') + '<th style="padding:6px 8px;text-align:left;font-size:11px;width:34%">' + mt.l + (mt.u ? ' (' + mt.u + ')' : '') + '</th></tr></thead><tbody>';
    lista.forEach(function(g, i) {
        var c = g.c, v = c[mt.k], z = cmPfAntroZ(mt.k, v, g.talla), n = function(x, d) { return '<td class="cmpfa-num" style="padding:7px 8px;text-align:right">' + cmPfAntroTxt(x, d) + '</td>'; };
        h += '<tr style="border-top:1px solid #263449;cursor:pointer" onclick="cmPfAntroEqAbrir(\'' + g.pid + '\',\'' + g.id + '\')" title="Abrir su ficha"><td style="padding:7px 8px;color:#94a3b8">' + (i + 1) + '</td><td style="padding:7px 8px;font-weight:600;white-space:nowrap">' + cmPfAntroEsc(g.nombre) + '</td><td style="padding:7px 8px;color:#94a3b8;white-space:nowrap">' + cmPfAntroEsc(String(g.pos).replace(/_/g, ' ')) + '</td>' + n(c.peso, 1) + n(c.suma6, 1) + n(c.adiposo_pct, 1) + n(c.muscular_pct, 1) + n(c.musculo_oseo, 2);
        h += '<td style="padding:7px 8px"><div style="display:flex;align-items:center;gap:8px"><div style="position:relative;flex:1;height:10px;background:#0f172a;border-radius:5px;overflow:hidden">' + (refS ? '<i style="position:absolute;top:0;bottom:0;left:' + ((refS[0] - refS[1]) / max * 100).toFixed(1) + '%;width:' + (2 * refS[1] / max * 100).toFixed(1) + '%;background:#2a3a55"></i>' : '') + '<i style="position:absolute;left:0;top:2px;height:6px;border-radius:3px;width:' + Math.max(0, v / max * 100).toFixed(1) + '%;background:' + (refS && v > refS[0] + refS[1] ? '#f5c451' : '#2dd4bf') + '"></i></div><div class="cmpfa-num" style="width:48px;text-align:right">' + cmPfAntroTxt(v, mt.d) + '</div>' + (z != null ? '<div style="width:44px;text-align:right;font-size:11px;font-weight:700;color:' + cmPfAntroZCol(z) + '" title="Frente a la referencia de 2ª Federación, ajustado a la talla">' + cmPfAntroZTxt(z) + '</div>' : '') + '</div></td></tr>';
    });
    h += '</tbody></table></div><div class="cmpfa-sub" style="margin-top:8px">Pulsa un jugador para abrir su ficha.' + (refS ? ' Franja oscura: referencia de 2ª Federación (' + cmPfAntroTxt(refS[0], 2) + ' ± ' + cmPfAntroTxt(refS[1], 2) + '); en ámbar, por encima de esa franja.' : (CMPF_ANTRO_REF[mt.k] ? ' La última cifra es la puntuación frente a la referencia de 2ª Federación, ajustada a la talla.' : '')) + '</div></div>';

    // --- Por lineas ---
    var lineas = {}, orden = ['Porteros', 'Defensas', 'Medios', 'Atacantes', 'Sin puesto'];
    datos.forEach(function(g) { var l = cmPfAntroLinea(g.pos); (lineas[l] = lineas[l] || []).push(g); });
    var mets = ['peso', 'suma6', 'suma8', 'adiposo_pct', 'muscular_pct', 'musculo_oseo'].map(cmPfAntroMet);
    if (mets.every(function(x) { return x.k !== mt.k; })) mets.push(mt);
    var med = function(gs, k) { var v = gs.map(function(g) { return g.c[k]; }).filter(function(x) { return x != null && !isNaN(x); }); return v.length ? v.reduce(function(a, b) { return a + b; }, 0) / v.length : null; };
    h += '<div class="cmpfa-card"><h4 class="cmpfa-h">Por líneas</h4><div class="cmpfa-sub" style="margin-top:2px">Media de los jugadores medidos en cada línea</div><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:13px;margin-top:10px;min-width:560px"><thead><tr class="cmpfa-cap"><th style="text-align:left;padding:6px 8px;font-size:11px">Línea</th><th style="text-align:right;padding:6px 8px;font-size:11px">Jug.</th>' + mets.map(function(x) { return '<th style="text-align:right;padding:6px 8px;font-size:11px">' + x.l + '</th>'; }).join('') + '</tr></thead><tbody>';
    orden.forEach(function(l) { var gs = lineas[l]; if (!gs) return; h += '<tr style="border-top:1px solid #263449"><td style="padding:7px 8px;font-weight:600">' + l + '</td><td style="padding:7px 8px;text-align:right;color:#94a3b8">' + gs.length + '</td>' + mets.map(function(x) { return '<td class="cmpfa-num" style="padding:7px 8px;text-align:right;font-size:15px">' + cmPfAntroTxt(med(gs, x.k), x.d) + '</td>'; }).join('') + '</tr>'; });
    h += '<tr style="border-top:2px solid #334155"><td style="padding:7px 8px;font-weight:700;color:#2dd4bf">Equipo</td><td style="padding:7px 8px;text-align:right;color:#94a3b8">' + datos.length + '</td>' + mets.map(function(x) { return '<td class="cmpfa-num" style="padding:7px 8px;text-align:right;font-size:15px;color:#2dd4bf">' + cmPfAntroTxt(med(datos, x.k), x.d) + '</td>'; }).join('') + '</tr></tbody></table></div></div>';

    // --- Comparar dos jugadores ---
    var porNombre = datos.slice().sort(function(a, b) { return a.nombre.localeCompare(b.nombre); });
    var A = datos.filter(function(g) { return g.pid === cmPfAntroEqA; })[0] || porNombre[0], B = datos.filter(function(g) { return g.pid === cmPfAntroEqB; })[0] || porNombre[1] || porNombre[0];
    var opc = function(s) { return porNombre.map(function(g) { return '<option value="' + g.pid + '"' + (g.pid === s.pid ? ' selected' : '') + '>' + cmPfAntroEsc(g.nombre) + '</option>'; }).join(''); };
    h += '<div class="cmpfa-card"><h4 class="cmpfa-h">Comparar dos jugadores</h4><div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:12px 0"><span style="width:12px;height:12px;border-radius:50%;background:#2dd4bf"></span><select style="' + sel + '" onchange="cmPfAntroEqSet(\'a\',this.value)" aria-label="Primer jugador">' + opc(A) + '</select><span class="cmpfa-sub">frente a</span><span style="width:12px;height:12px;border-radius:50%;background:#f5c451"></span><select style="' + sel + '" onchange="cmPfAntroEqSet(\'b\',this.value)" aria-label="Segundo jugador">' + opc(B) + '</select></div>';
    if (datos.length < 2) h += '<div class="cmpfa-sub">Hace falta al menos otro jugador medido en esta toma.</div>';
    else {
        var bloques = [['Composición e índices', ['peso', 'suma6', 'suma8', 'muscular_pct', 'muscular_kg', 'adiposo_pct', 'adiposo_kg', 'oseo_kg', 'residual_kg', 'lipidica_pct', 'musculo_oseo', 'imc', 'cintura_cadera']], ['Pliegues (mm)', CMPF_ANTRO_GRUPOS[1].f.map(function(f) { return f[0]; })], ['Perímetros y diámetros (cm)', CMPF_ANTRO_GRUPOS[2].f.concat(CMPF_ANTRO_GRUPOS[3].f).map(function(f) { return f[0]; }).concat(['pc_brazo', 'pc_muslo', 'pc_pierna'])], ['Somatotipo', ['endo', 'meso', 'ecto']]];
        h += '<div class="cmpfa-g2">';
        bloques.forEach(function(bl) {
            h += '<div style="background:#0f172a;border:1px solid #334155;border-radius:10px;padding:12px 14px"><div style="display:grid;grid-template-columns:minmax(0,1fr) 54px minmax(60px,90px) 54px;gap:8px;align-items:center;padding-bottom:6px"><div class="cmpfa-cap" style="color:#e2e8f0">' + bl[0] + '</div><div class="cmpfa-cap" style="text-align:right;color:#2dd4bf;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + cmPfAntroEsc(A.nombre.split(' ')[0]) + '</div><div></div><div class="cmpfa-cap" style="color:#f5c451;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + cmPfAntroEsc(B.nombre.split(' ')[0]) + '</div></div>';
            bl[1].forEach(function(k) {
                var x = cmPfAntroMet(k), a = A.c[k], b = B.c[k]; if (a == null && b == null) return;
                var m2 = Math.max(a || 0, b || 0) || 1, et = x.l.replace(/^(Pliegue|Perímetro|Diámetro) · /, '');
                h += '<div style="display:grid;grid-template-columns:minmax(0,1fr) 54px minmax(60px,90px) 54px;gap:8px;align-items:center;padding:5px 0;border-top:1px solid #1e293b;font-size:12.5px"><div style="color:#cbd5e1">' + et + '</div><div class="cmpfa-num" style="text-align:right">' + cmPfAntroTxt(a, x.d) + '</div><div style="display:flex;flex-direction:column;gap:2px"><i style="display:block;height:5px;border-radius:3px;background:#2dd4bf;width:' + ((a || 0) / m2 * 100).toFixed(0) + '%"></i><i style="display:block;height:5px;border-radius:3px;background:#f5c451;width:' + ((b || 0) / m2 * 100).toFixed(0) + '%"></i></div><div class="cmpfa-num">' + cmPfAntroTxt(b, x.d) + '</div></div>';
            });
            h += '</div>';
        });
        h += '</div>';
    }
    h += '</div>';

    // --- Evolucion del equipo por tomas ---
    var tt = cmPfAntroTomas.filter(function(t) { return t.temporada === toma.temporada; }).sort(function(a, b) { return a.numero - b.numero; });
    h += '<div class="cmpfa-card"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px;align-items:baseline"><h4 class="cmpfa-h">Temporada ' + toma.temporada + ' · ' + mt.l + '</h4><div class="cmpfa-sub">Verde: mejora respecto a la toma anterior · ámbar: empeora · sin color: sin cambio apreciable o primera toma</div></div>';
    if (tt.length < 2) h += '<div style="margin-top:12px;padding:12px;border:1px dashed #475569;border-radius:9px;font-size:13px;line-height:1.5;color:#cbd5e1">Con la segunda toma aparecerá aquí una tabla con todos los jugadores y todas las tomas de la temporada (hasta 12 en pantalla), con el dato elegido arriba y su cambio de una toma a otra.</div>';
    else {
        var porT = {}; tt.forEach(function(t) { porT[t.id] = {}; cmPfAntroEqDatos(t.id).forEach(function(g) { porT[t.id][g.pid] = g; }); });
        var jug = cmPfAntroEqJug().filter(function(j) { return tt.some(function(t) { return porT[t.id][j.id]; }); });
        var tol = Math.pow(10, -mt.d) * (mt.d === 1 ? 5 : 2);   // cambio minimo que se colorea
        h += '<div style="overflow-x:auto;margin-top:12px"><table style="border-collapse:separate;border-spacing:3px;font-size:13px"><thead><tr><th style="text-align:left;padding:4px 10px 4px 2px" class="cmpfa-cap">Jugador</th>' + tt.map(function(t) { return '<th class="cmpfa-cap" style="padding:4px;min-width:56px;text-align:center">T' + t.numero + '</th>'; }).join('') + '</tr></thead><tbody>';
        jug.forEach(function(j) { var prev = null; h += '<tr><td style="padding:4px 10px 4px 2px;white-space:nowrap;font-weight:600">' + cmPfAntroEsc(j.name) + '</td>'; tt.forEach(function(t) { var g = porT[t.id][j.id], v = g ? g.c[mt.k] : null, st = 0; if (v != null && prev != null && Math.abs(v - prev) >= tol) st = ((v < prev) === mt.asc) ? 1 : 2; if (v != null) prev = v; h += '<td class="cmpfa-num" style="text-align:center;padding:7px 4px;border-radius:6px;background:' + (st === 1 ? '#123c38' : st === 2 ? '#4a3a12' : '#0f172a') + ';color:' + (st === 1 ? '#5eead4' : st === 2 ? '#f5c451' : (v == null ? '#475569' : '#cbd5e1')) + '">' + (v == null ? '—' : cmPfAntroTxt(v, mt.d)) + '</td>'; }); h += '</tr>'; });
        h += '</tbody></table></div>';
    }
    h += '</div></div>';
    ct.innerHTML = h;
}


// ============================================================
// INFORMES PDF (entrega 4): jugador y equipo. jsPDF se usa como jspdf.jsPDF
// ============================================================
var CMPF_ANTRO_C = { morado: [76, 29, 149], oro: [202, 138, 4], tinta: [30, 41, 59], gris: [100, 116, 139], linea: [226, 232, 240], suave: [245, 243, 255], verde: [13, 148, 136], ambar: [217, 119, 6], claro: [203, 213, 225], medio: [100, 116, 139], amarillo: [234, 179, 8] };
function cmPfAntroPdfTxt(s) { return String(s == null ? '' : s).replace(/−/g, '-').replace(/—/g, '-'); }
// Imagen (foto o escudo) como PNG para el PDF. Si el servidor de la imagen no deja leerla, devuelve null y el informe sale sin ella
function cmPfAntroImg(url, circulo) {
    return new Promise(function(res) {
        if (!url) { res(null); return; }
        var img = new Image(), fin = false, ok = function(v) { if (!fin) { fin = true; res(v); } };
        img.crossOrigin = 'anonymous';
        img.onload = function() {
            try {
                var lado = 320, w = img.naturalWidth, h = img.naturalHeight, cv = document.createElement('canvas'), cx;
                if (circulo) { cv.width = cv.height = lado; cx = cv.getContext('2d'); cx.beginPath(); cx.arc(lado / 2, lado / 2, lado / 2, 0, Math.PI * 2); cx.clip(); var m = Math.min(w, h); cx.drawImage(img, (w - m) / 2, (h - m) / 2, m, m, 0, 0, lado, lado); ok({ data: cv.toDataURL('image/png'), w: 1, h: 1 }); }
                else { var k = Math.min(1, 400 / Math.max(w, h)); cv.width = Math.round(w * k); cv.height = Math.round(h * k); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); ok({ data: cv.toDataURL('image/png'), w: w, h: h }); }
            } catch (e) { console.warn('cmPfAntroImg:', e); ok(null); }
        };
        img.onerror = function() { ok(null); };
        setTimeout(function() { ok(null); }, 6000);
        img.src = url + (url.indexOf('?') < 0 ? '?' : '&') + 'pdf=1';
    });
}
function cmPfAntroPdfCabecera(doc, titulo, linea2, logo) {
    var C = CMPF_ANTRO_C, W = doc.internal.pageSize.getWidth();
    doc.setFillColor.apply(doc, C.morado); doc.rect(0, 0, W, 28, 'F');
    doc.setFillColor.apply(doc, C.oro); doc.rect(0, 28, W, 1.2, 'F');
    var x = 14;
    if (logo) { var k = Math.min(20 / logo.w, 20 / logo.h), lw = logo.w * k, lh = logo.h * k; doc.setFillColor(255, 255, 255); doc.roundedRect(13, 3.5, 21, 21, 2, 2, 'F'); doc.addImage(logo.data, 'PNG', 13.5 + (20 - lw) / 2, 4 + (20 - lh) / 2, lw, lh); x = 39; }
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.text(cmPfAntroPdfTxt(titulo), x, 13);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text(cmPfAntroPdfTxt(linea2), x, 20);
}
function cmPfAntroPdfPie(doc) {
    var n = doc.internal.getNumberOfPages(), W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    for (var i = 1; i <= n; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor.apply(doc, CMPF_ANTRO_C.gris); doc.text('TopLiderCoach HUB · Informe generado el ' + new Date().toLocaleDateString('es-ES'), 14, H - 7); doc.text('Página ' + i + ' de ' + n, W - 14, H - 7, { align: 'right' }); }
}
function cmPfAntroPdfTitulo(doc, t, x, y, sub) {
    var C = CMPF_ANTRO_C; doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.setTextColor.apply(doc, C.morado); doc.text(cmPfAntroPdfTxt(t), x, y);
    if (sub) { var w = doc.getTextWidth(cmPfAntroPdfTxt(t)); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor.apply(doc, C.gris); doc.text(cmPfAntroPdfTxt(sub), x + w + 3, y); }
    doc.setDrawColor.apply(doc, C.oro); doc.setLineWidth(0.4); doc.line(x, y + 1.6, x + 12, y + 1.6);
}
// Fila de una medida con su posicion frente a la referencia
function cmPfAntroPdfFila(doc, x, y, w, etq, valor, z) {
    var C = CMPF_ANTRO_C, tx = x + w * 0.52, tw = w * 0.34, cx = tx + tw / 2;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor.apply(doc, C.tinta); doc.text(cmPfAntroPdfTxt(etq), x, y);
    doc.setFont('helvetica', 'bold'); doc.text(cmPfAntroTxt(valor, 1), x + w * 0.48, y, { align: 'right' });
    doc.setFillColor.apply(doc, C.suave); doc.rect(tx + tw / 3, y - 3, tw / 3, 3.6, 'F');
    doc.setDrawColor.apply(doc, C.linea); doc.setLineWidth(0.3); doc.line(tx, y - 1.2, tx + tw, y - 1.2);
    doc.setDrawColor.apply(doc, C.gris); doc.setLineWidth(0.25); doc.line(cx, y - 3.2, cx, y + 0.8);
    if (z != null) { var fuera = Math.abs(z) > 1, px = cx + Math.max(-3, Math.min(3, z)) / 3 * tw / 2; doc.setFillColor.apply(doc, fuera ? C.ambar : C.verde); doc.circle(px, y - 1.2, 1.15, 'F'); doc.setFontSize(7.5); doc.setTextColor.apply(doc, fuera ? C.ambar : C.verde); doc.text(cmPfAntroPdfTxt(cmPfAntroZTxt(z)), x + w, y, { align: 'right' }); }
    doc.setDrawColor.apply(doc, C.linea); doc.setLineWidth(0.1); doc.line(x, y + 1.9, x + w, y + 1.9);
}

async function cmPfAntroPdfJugador() {
    if (typeof jspdf === 'undefined') { showToast('jsPDF no disponible', 'error'); return; }
    var m = cmPfAntroFilas.filter(function(x) { return x.id === cmPfAntroSel; })[0], j = cmPfJugadorActual; if (!m || !j) return;
    showToast('Preparando el informe...', 'success');
    try {
        var club = cmPfAntroClub || {}, imgs = await Promise.all([cmPfAntroImg(club.logo_url, false), cmPfAntroImg(j.photo_url, true)]);
        var C = CMPF_ANTRO_C, doc = new jspdf.jsPDF('p', 'mm', 'a4'), W = 210, X = 14, AN = W - 28;
        var toma = cmPfAntroTomas.filter(function(t) { return t.id === m.toma_id; })[0] || null;
        var d = {}; CMPF_ANTRO_COLS.forEach(function(k) { d[k] = m[k] == null ? null : parseFloat(m[k]); });
        var c = cmPfAntroCalcFila(m), talla = d.height_cm, grupo = cmPfAntroGrupo(m), edad = m.age_years != null ? parseFloat(m.age_years) : cmPfAntroEdad(m.player_id, m.measure_date);
        var temp = cmPfAntroTemporada(m.measure_date);
        cmPfAntroPdfCabecera(doc, 'VALORACIÓN ANTROPOMÉTRICA', (club.name || j.team_name || '') + ' · Temporada ' + temp + (toma ? ' · Toma ' + toma.numero : ''), imgs[0]);
        // Jugador
        var y = 36, tx = X;
        if (imgs[1]) { doc.addImage(imgs[1].data, 'PNG', X, y, 24, 24); doc.setDrawColor.apply(doc, C.oro); doc.setLineWidth(0.6); doc.circle(X + 12, y + 12, 12, 'S'); tx = X + 29; }
        doc.setFont('helvetica', 'bold'); doc.setFontSize(20); doc.setTextColor.apply(doc, C.tinta); doc.text(cmPfAntroPdfTxt(j.name || ''), tx, y + 10);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor.apply(doc, C.gris);
        doc.text(cmPfAntroPdfTxt([j.position ? String(j.position).replace(/_/g, ' ') : null, j.dorsal ? 'n.º ' + j.dorsal : null, edad != null ? cmPfAntroTxt(edad, 1) + ' años' : null].filter(Boolean).join(' · ')), tx, y + 16);
        doc.text(cmPfAntroPdfTxt('Valorado el ' + cmPfFormatFecha(m.measure_date) + (toma && toma.evaluador ? ' por ' + toma.evaluador : '')), tx, y + 21.5);
        // Datos principales
        y = 68; var bw = (AN - 15) / 6;
        var pst = function(k) { var mt = CMPF_ANTRO_RANK.filter(function(x) { return x.k === k; })[0], p = cmPfAntroPuesto(grupo, mt, m.id); return p.n && p.de > 1 ? p.n + '.º de ' + p.de : ''; };
        [['MASA CORPORAL', cmPfAntroTxt(d.weight_kg, 1), 'kg', 'IMC ' + cmPfAntroTxt(c.imc, 2), pst('peso')], ['TALLA', cmPfAntroTxt(talla, 1), 'cm', 'Cintura/talla ' + cmPfAntroTxt(c.cintura_talla, 2), ''], ['SUMA 6 PLIEGUES', cmPfAntroTxt(c.suma6, 1), 'mm', 'Ref. 42,97 ± 9,63', pst('suma6')], ['SUMA 8 PLIEGUES', cmPfAntroTxt(c.suma8, 1), 'mm', 'Ref. 56,20 ± 12,12', pst('suma8')], ['TEJIDO MUSCULAR', cmPfAntroTxt(c.muscular_pct, 1), '%', cmPfAntroTxt(c.muscular_kg, 2) + ' kg', pst('muscular_pct')], ['TEJIDO ADIPOSO', cmPfAntroTxt(c.adiposo_pct, 1), '%', cmPfAntroTxt(c.adiposo_kg, 2) + ' kg', pst('adiposo_pct')]].forEach(function(k, i) {
            var bx = X + i * (bw + 3);
            doc.setFillColor.apply(doc, C.suave); doc.roundedRect(bx, y, bw, 24, 1.5, 1.5, 'F');
            doc.setFont('helvetica', 'bold'); doc.setFontSize(5.8); doc.setTextColor.apply(doc, C.gris); doc.text(k[0], bx + 2.5, y + 5);
            doc.setFontSize(14); doc.setTextColor.apply(doc, C.tinta); doc.text(k[1], bx + 2.5, y + 12.5); var vw = doc.getTextWidth(k[1]);
            doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor.apply(doc, C.gris); doc.text(k[2], bx + 3.5 + vw, y + 12.5);
            doc.setFontSize(6.5); doc.text(cmPfAntroPdfTxt(k[3]), bx + 2.5, y + 17.5);
            if (k[4]) { doc.setFont('helvetica', 'bold'); doc.setTextColor.apply(doc, C.morado); doc.text(k[4] + ' del equipo', bx + 2.5, y + 21.5); }
        });
        // Composicion corporal
        y = 102; cmPfAntroPdfTitulo(doc, 'Composición corporal', X, y, 'cuatro componentes · ' + cmPfAntroTxt(d.weight_kg, 2) + ' kg');
        var comp = [['Muscular', 'muscular', C.verde, 'Lee'], ['Óseo', 'oseo', C.claro, 'Rocha'], ['Residual', 'residual', C.medio, 'por diferencia'], ['Adiposo', 'adiposo', C.amarillo, 'Kerr']];
        if (c.residual_kg != null) {
            var bx2 = X; y += 6;
            comp.forEach(function(k) { var w2 = AN * Math.max(0, c[k[1] + '_pct']) / 100; doc.setFillColor.apply(doc, k[2]); doc.rect(bx2, y, Math.max(0, w2 - 0.5), 7, 'F'); bx2 += w2; });
            y += 13;
            comp.forEach(function(k, i) {
                var cx2 = X + i * (AN / 4), z = cmPfAntroZ(k[1] + '_kg', c[k[1] + '_kg'], talla);
                doc.setFillColor.apply(doc, k[2]); doc.rect(cx2, y - 2.6, 2.6, 2.6, 'F');
                doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor.apply(doc, C.gris); doc.text(k[0] + ' · ' + k[3], cx2 + 4, y);
                doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor.apply(doc, C.tinta); doc.text(cmPfAntroTxt(c[k[1] + '_pct'], 1) + ' %', cx2, y + 6.5);
                doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor.apply(doc, C.gris); doc.text(cmPfAntroTxt(c[k[1] + '_kg'], 2) + ' kg' + (z != null ? '  ·  ' + cmPfAntroPdfTxt(cmPfAntroZTxt(z)) + ' frente a ref.' : ''), cx2, y + 11);
            });
            y += 18;
        } else { doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor.apply(doc, C.gris); doc.text('Faltan medidas o la edad para calcular los cuatro componentes.', X, y + 7); y += 14; }
        doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor.apply(doc, C.tinta);
        doc.text(cmPfAntroPdfTxt('Índice músculo / óseo ' + cmPfAntroTxt(c.musculo_oseo, 2) + '     Cintura / cadera ' + cmPfAntroTxt(c.cintura_cadera, 2) + '     Cintura / talla ' + cmPfAntroTxt(c.cintura_talla, 2) + '     Masa lipídica (2 comp.) ' + cmPfAntroTxt(c.lipidica_pct, 1) + ' % · ' + cmPfAntroTxt(c.lipidica_kg, 2) + ' kg'), X, y);
        // Somatotipo
        y += 11; cmPfAntroPdfTitulo(doc, 'Somatotipo', X, y, 'Heath-Carter');
        var sy = y + 8;
        [['Endomorfia', c.endo, 'adiposidad relativa'], ['Mesomorfia', c.meso, 'robustez músculo-esquelética'], ['Ectomorfia', c.ecto, 'linealidad relativa']].forEach(function(k, i) {
            doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.setTextColor.apply(doc, i === 1 ? C.verde : C.tinta); doc.text(cmPfAntroTxt(k[1], 1), X, sy + 6 + i * 17);
            doc.setFontSize(9); doc.setTextColor.apply(doc, C.tinta); doc.text(k[0], X + 16, sy + 3 + i * 17);
            doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor.apply(doc, C.gris); doc.text(k[2], X + 16, sy + 7 + i * 17);
        });
        // Somatocarta
        var gx = X + 78, gy = y + 4, gw = 66, gh = 56, px = function(v) { return gx + (v + 8) / 16 * gw; }, py = function(v) { return gy + gh - (v + 9) / 25 * gh; };
        doc.setDrawColor.apply(doc, C.linea); doc.setLineWidth(0.25); doc.line(px(-8), py(0), px(8), py(0)); doc.line(px(0), py(-9), px(0), py(16));
        doc.setDrawColor.apply(doc, C.claro); doc.setLineWidth(0.3); doc.line(px(0), py(14), px(7.5), py(-7.5)); doc.line(px(7.5), py(-7.5), px(-7.5), py(-7.5)); doc.line(px(-7.5), py(-7.5), px(0), py(14));
        doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); doc.setTextColor.apply(doc, C.gris); doc.text('Mesomorfia', px(0), gy + 1.5, { align: 'center' }); doc.text('Endomorfia', px(-8), gy + gh + 1); doc.text('Ectomorfia', px(8), gy + gh + 1, { align: 'right' });
        var yo = null; grupo.forEach(function(g) { var q = g.c; if (q.endo == null || q.meso == null || q.ecto == null) return; var sx = q.ecto - q.endo, syv = 2 * q.meso - (q.endo + q.ecto); if (g.id === m.id) { yo = [sx, syv]; return; } doc.setFillColor.apply(doc, C.claro); doc.circle(px(sx), py(syv), 0.9, 'F'); });
        if (yo) { doc.setFillColor.apply(doc, C.verde); doc.circle(px(yo[0]), py(yo[1]), 1.6, 'F'); }
        doc.setFontSize(6.5); doc.text('Punto verde: el jugador · puntos grises: resto del equipo en esta toma', gx + gw / 2, gy + gh + 5, { align: 'center' });
        // En el equipo
        var ex = X + 152, ew = AN - 152;
        doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor.apply(doc, C.tinta); doc.text('En el equipo', ex, y + 8);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor.apply(doc, C.gris); doc.text(grupo.length + (grupo.length === 1 ? ' medido' : ' medidos'), ex, y + 12);
        CMPF_ANTRO_RANK.forEach(function(mt, i) { var p = cmPfAntroPuesto(grupo, mt, m.id), yy = y + 19 + i * 7.2; doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor.apply(doc, C.gris); doc.text(mt.l, ex, yy); doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor.apply(doc, C.morado); doc.text(p.n && p.de > 1 ? p.n + '.º de ' + p.de : '--', ex, yy + 3.6); });

        // ---- Pagina 2: medidas frente a la referencia ----
        doc.addPage(); cmPfAntroPdfCabecera(doc, cmPfAntroPdfTxt((j.name || '').toUpperCase()), 'Medidas frente a la referencia de futbolistas de 2ª Federación · ' + cmPfFormatFecha(m.measure_date), imgs[0]);
        y = 40; var cw = (AN - 10) / 2;
        var bloque = function(x, y0, tit, filas) { cmPfAntroPdfTitulo(doc, tit, x, y0); var yy = y0 + 8; filas.forEach(function(f) { cmPfAntroPdfFila(doc, x, yy, cw, f[0], f[1], f[2]); yy += 6.4; }); return yy; };
        var fl = function(gi) { return CMPF_ANTRO_GRUPOS[gi].f.map(function(f) { return [f[1], d[f[0]], cmPfAntroZ(f[0], d[f[0]], talla)]; }); };
        var y1 = bloque(X, y, 'Pliegues (mm)', fl(1));
        var y2 = bloque(X + cw + 10, y, 'Perímetros (cm)', fl(2));
        y1 = bloque(X, y1 + 6, 'Perímetros corregidos (cm) y área muscular', [['brazo', 'Brazo'], ['muslo', 'Muslo'], ['pierna', 'Pierna']].map(function(k) { return [k[1] + '  (' + cmPfAntroTxt(c['area_' + k[0]], 1) + ' cm2)', c['pc_' + k[0]], cmPfAntroZ('pc_' + k[0], c['pc_' + k[0]], talla)]; }));
        y2 = bloque(X + cw + 10, y2 + 6, 'Diámetros (cm)', fl(3));
        y = Math.max(y1, y2) + 4;
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor.apply(doc, C.gris);
        doc.text(doc.splitTextToSize('Cómo leerlo: la raya central es la media de la referencia y la franja, una desviación a cada lado. El punto es el jugador, con su medida ajustada a su talla; en ámbar cuando se aparta más de una desviación. La cifra de la derecha es esa distancia en desviaciones.', AN), X, y);
        y += 16;
        // Evolucion entre tomas
        var hist = cmPfAntroFilas.slice().sort(function(a, b) { return a.measure_date < b.measure_date ? -1 : 1; });
        cmPfAntroPdfTitulo(doc, 'Evolución entre tomas', X, y);
        if (typeof doc.autoTable === 'function') {
            var tomaDe = {}; cmPfAntroTomas.forEach(function(t) { tomaDe[t.id] = t; });
            doc.autoTable({ startY: y + 5, margin: { left: X, right: X }, theme: 'grid',
                head: [['Toma', 'Fecha', 'Peso (kg)', 'Suma 6 (mm)', 'Suma 8 (mm)', 'Muscular (kg)', 'Adiposo (kg)', 'Óseo (kg)', 'Músc./óseo', 'Somatotipo']],
                body: hist.map(function(x) { var q = cmPfAntroCalcFila(x), t = tomaDe[x.toma_id]; return [t ? 'T' + t.numero : '-', cmPfFormatFecha(x.measure_date), cmPfAntroTxt(x.weight_kg == null ? null : parseFloat(x.weight_kg), 1), cmPfAntroTxt(q.suma6, 1), cmPfAntroTxt(q.suma8, 1), cmPfAntroTxt(q.muscular_kg, 2), cmPfAntroTxt(q.adiposo_kg, 2), cmPfAntroTxt(q.oseo_kg, 2), cmPfAntroTxt(q.musculo_oseo, 2), q.endo != null && q.meso != null && q.ecto != null ? cmPfAntroTxt(q.endo, 1) + ' - ' + cmPfAntroTxt(q.meso, 1) + ' - ' + cmPfAntroTxt(q.ecto, 1) : '--']; }),
                styles: { font: 'helvetica', fontSize: 8, textColor: C.tinta, lineColor: C.linea, lineWidth: 0.1, cellPadding: 1.8, halign: 'center' }, headStyles: { fillColor: C.morado, textColor: [255, 255, 255], fontSize: 7.2, fontStyle: 'bold' }, alternateRowStyles: { fillColor: C.suave } });
        }
        cmPfAntroPdfPie(doc);
        doc.save('Antropometria_' + String(j.name || 'jugador').replace(/\s+/g, '_') + (toma ? '_T' + toma.numero : '') + '.pdf');
    } catch (e) { console.error('cmPfAntroPdfJugador:', e); showToast('Error al crear el PDF: ' + (e.message || e), 'error'); }
}

async function cmPfAntroPdfEquipo() {
    if (typeof jspdf === 'undefined') { showToast('jsPDF no disponible', 'error'); return; }
    var toma = cmPfAntroTomas.filter(function(t) { return t.id === cmPfAntroEqToma; })[0]; if (!toma) return;
    var datos = cmPfAntroEqDatos(toma.id); if (!datos.length) { showToast('No hay jugadores medidos en esta toma', 'warning'); return; }
    showToast('Preparando el informe...', 'success');
    try {
        var club = cmPfAntroClub || {}, logo = await cmPfAntroImg(club.logo_url, false), C = CMPF_ANTRO_C;
        var doc = new jspdf.jsPDF('l', 'mm', 'a4'); if (typeof doc.autoTable !== 'function') { showToast('Falta autoTable para el informe de equipo', 'error'); return; }
        var mt = cmPfAntroMet(cmPfAntroEqMet), X = 12;
        var lista = datos.slice().sort(function(a, b) { var va = a.c[mt.k], vb = b.c[mt.k]; if (va == null) return 1; if (vb == null) return -1; return mt.asc ? va - vb : vb - va; });
        var fechas = cmPfAntroEquipo.filter(function(x) { return x.toma_id === toma.id; }).map(function(x) { return x.measure_date; }).sort();
        var sub = (club.name || '') + ' · Temporada ' + toma.temporada + ' · Toma ' + toma.numero + (fechas.length ? ' · ' + (fechas[0] === fechas[fechas.length - 1] ? cmPfFormatFecha(fechas[0]) : cmPfFormatFecha(fechas[0]) + ' a ' + cmPfFormatFecha(fechas[fechas.length - 1])) : '') + ' · ' + datos.length + ' de ' + cmPfAntroEqJug().length + ' jugadores medidos' + (toma.evaluador ? ' · ' + toma.evaluador : '');
        var est = { font: 'helvetica', fontSize: 8, textColor: C.tinta, lineColor: C.linea, lineWidth: 0.1, cellPadding: 1.6, halign: 'right' }, cab = { fillColor: C.morado, textColor: [255, 255, 255], fontSize: 7, fontStyle: 'bold', halign: 'center' };
        var izq = { 1: { halign: 'left', fontStyle: 'bold' }, 2: { halign: 'left' } }, n = function(v, dd) { return cmPfAntroTxt(v, dd); };
        var med = function(gs, k) { var v = gs.map(function(g) { return g.c[k]; }).filter(function(x) { return x != null && !isNaN(x); }); return v.length ? v.reduce(function(a, b) { return a + b; }, 0) / v.length : null; };
        var pos = function(g) { return String(g.pos || '').replace(/_/g, ' '); };
        // Pagina 1: composicion
        cmPfAntroPdfCabecera(doc, 'ANTROPOMETRÍA DEL EQUIPO', sub, logo);
        cmPfAntroPdfTitulo(doc, 'Composición corporal', X, 38, 'ordenado por ' + mt.l.toLowerCase() + ', de ' + (mt.asc ? 'menor a mayor' : 'mayor a menor'));
        var k1 = [['peso', 1], ['height_cm', 1], ['suma6', 1], ['suma8', 1], ['muscular_pct', 1], ['muscular_kg', 2], ['adiposo_pct', 1], ['adiposo_kg', 2], ['oseo_kg', 2], ['residual_kg', 2], ['lipidica_pct', 1], ['musculo_oseo', 2], ['imc', 2]];
        doc.autoTable({ startY: 42, margin: { left: X, right: X }, theme: 'grid', styles: est, headStyles: cab, alternateRowStyles: { fillColor: C.suave }, columnStyles: izq,
            head: [['#', 'Jugador', 'Puesto', 'Peso', 'Talla', 'Suma 6', 'Suma 8', 'Musc. %', 'Musc. kg', 'Adip. %', 'Adip. kg', 'Óseo kg', 'Resid. kg', 'M. lip. %', 'Músc./óseo', 'IMC', 'Somatotipo']],
            body: lista.map(function(g, i) { var c = g.c; return [i + 1, g.nombre, pos(g)].concat(k1.map(function(k) { return n(c[k[0]], k[1]); })).concat([c.endo != null && c.meso != null && c.ecto != null ? n(c.endo, 1) + ' - ' + n(c.meso, 1) + ' - ' + n(c.ecto, 1) : '--']); }),
            foot: [['', 'Media del equipo', ''].concat(k1.map(function(k) { return n(med(datos, k[0]), k[1]); })).concat([''])], footStyles: { fillColor: [255, 255, 255], textColor: C.morado, fontStyle: 'bold', halign: 'right', fontSize: 8 }, showFoot: 'lastPage' });
        // Por lineas
        var y = doc.lastAutoTable.finalY + 10; if (y > 165) { doc.addPage(); cmPfAntroPdfCabecera(doc, 'ANTROPOMETRÍA DEL EQUIPO', sub, logo); y = 38; }
        cmPfAntroPdfTitulo(doc, 'Por líneas', X, y, 'media de los jugadores medidos en cada línea');
        var lineas = {}; datos.forEach(function(g) { var l = cmPfAntroLinea(g.pos); (lineas[l] = lineas[l] || []).push(g); });
        var k2 = [['peso', 1], ['suma6', 1], ['suma8', 1], ['muscular_pct', 1], ['adiposo_pct', 1], ['musculo_oseo', 2]];
        doc.autoTable({ startY: y + 4, margin: { left: X, right: X }, tableWidth: 170, theme: 'grid', styles: est, headStyles: cab, alternateRowStyles: { fillColor: C.suave }, columnStyles: { 0: { halign: 'left', fontStyle: 'bold' } },
            head: [['Línea', 'Jug.', 'Peso (kg)', 'Suma 6 (mm)', 'Suma 8 (mm)', 'Muscular (%)', 'Adiposo (%)', 'Músc./óseo']],
            body: ['Porteros', 'Defensas', 'Medios', 'Atacantes', 'Sin puesto'].filter(function(l) { return lineas[l]; }).map(function(l) { return [l, lineas[l].length].concat(k2.map(function(k) { return n(med(lineas[l], k[0]), k[1]); })); }).concat([['Equipo', datos.length].concat(k2.map(function(k) { return n(med(datos, k[0]), k[1]); }))]) });
        // Pagina de medidas
        doc.addPage(); cmPfAntroPdfCabecera(doc, 'ANTROPOMETRÍA DEL EQUIPO', sub, logo);
        cmPfAntroPdfTitulo(doc, 'Medidas', X, 38, 'pliegues en mm · perímetros y diámetros en cm');
        var cols = []; CMPF_ANTRO_GRUPOS.slice(1).forEach(function(g) { g.f.forEach(function(f) { cols.push(f); }); });
        var alfa = datos.slice().sort(function(a, b) { return a.nombre.localeCompare(b.nombre); });
        doc.autoTable({ startY: 42, margin: { left: X, right: X }, theme: 'grid', styles: Object.assign({}, est, { fontSize: 7.5, cellPadding: 1.4 }), headStyles: Object.assign({}, cab, { fontSize: 6.3 }), alternateRowStyles: { fillColor: C.suave }, columnStyles: { 0: { halign: 'left', fontStyle: 'bold' } },
            head: [[{ content: '', colSpan: 2 }, { content: 'PLIEGUES', colSpan: 8 }, { content: 'PERÍMETROS', colSpan: 6 }, { content: 'DIÁMETROS', colSpan: 3 }], ['Jugador', 'Edad'].concat(cols.map(function(f) { return f[2]; }))],
            body: alfa.map(function(g) { var fila = cmPfAntroEquipo.filter(function(x) { return x.id === g.id; })[0] || {}, ed = fila.age_years != null ? parseFloat(fila.age_years) : cmPfAntroEdad(g.pid, fila.measure_date); return [g.nombre, n(ed, 1)].concat(cols.map(function(f) { return n(g.c[f[0]], 1); })); }) });
        cmPfAntroPdfPie(doc);
        doc.save('Antropometria_equipo_T' + toma.numero + '.pdf');
    } catch (e) { console.error('cmPfAntroPdfEquipo:', e); showToast('Error al crear el PDF: ' + (e.message || e), 'error'); }
}

console.log('[Prep. Fisica] cm-pf-antro.js v4 cargado');
