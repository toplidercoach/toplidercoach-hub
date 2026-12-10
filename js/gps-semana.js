// ========== GPS-SEMANA.JS (v1.2) - Cargas de la semana (vista del entrenador) ==========
// Se pinta arriba de la pestaña "Cargas" del Planificador. Resume el microciclo día a día
// (objetivo, planificado y real del equipo), el total de la semana y a quién conviene mirar.
// No calcula nada por su cuenta: usa el mismo cálculo que Periodización (pdzCargaMicro, en
// pdz-carga.js), así que las cifras son las mismas que en "Carga por jugador y día".
// Necesita cargados: periodizacion.js, pdz-carga.js y cargas.js. Solo lee datos.

var gpsSem = { micros: null, club: null, idx: -1, dato: 'td', datos: null, periodo: null, cargando: false, error: '', turno: 0 };

var GPSSEM_MET = [
    { k: 'td',     lbl: 'Distancia',        uni: 'm' },
    { k: 'hsr',    lbl: 'Alta velocidad',   uni: 'm' },
    { k: 'sprint', lbl: 'Sprint',           uni: 'm' },
    { k: 'accdec', lbl: 'Acel. + desacel.', uni: '' },
    { k: 'srpe',   lbl: 'Esfuerzo (RPE)',   uni: 'UA' }
];
var GPSSEM_LEJOS = 15;   // % fuera de su objetivo a partir del cual se avisa de un jugador

function gpsSemEsc(t) { return String(t === null || t === undefined ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function gpsSemFmt(v) { return (v === null || v === undefined || isNaN(v)) ? '-' : String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
function gpsSemMet(k) { return GPSSEM_MET.filter(function (m) { return m.k === k; })[0] || GPSSEM_MET[0]; }
function gpsSemVal(v, k) { var m = gpsSemMet(k); return gpsSemFmt(v) + (m.uni ? ' ' + m.uni : ''); }
function gpsSemHoy() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function gpsSemDia(iso, largo) {
    var d = new Date(iso + 'T12:00:00');
    var n = largo ? ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'] : ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    return n[d.getDay()] + ' ' + d.getDate();
}
function gpsSemFecha(iso) { var p = String(iso || '').split('-'); return p.length === 3 ? parseInt(p[2], 10) + '/' + parseInt(p[1], 10) : ''; }

// ---------- Datos ----------
async function gpsSemCargarMicros() {
    if (gpsSem.micros && gpsSem.club === clubId) return;
    var q = supabaseClient.from('training_periods').select('id, name, date_start, date_end').eq('club_id', clubId).eq('type', 'micro');
    if (typeof seasonId !== 'undefined' && seasonId) q = q.eq('season_id', seasonId);
    var r = await q.order('date_start');
    if (r.error) throw r.error;
    gpsSem.micros = r.data || [];
    gpsSem.club = clubId;
    var hoy = gpsSemHoy(), idx = -1;
    gpsSem.micros.forEach(function (p, i) { if (p.date_start <= hoy) idx = i; });   // el que contiene hoy o, si no, el último ya empezado
    gpsSem.idx = idx === -1 ? (gpsSem.micros.length ? 0 : -1) : idx;
}

// Lanza el cálculo de Periodización para un microciclo y devuelve sus datos (pdzCg.datos)
async function gpsSemCalcular(periodo) {
    if (typeof pdzCargaMicro !== 'function' || typeof pdzCg === 'undefined') throw new Error('falta pdz-carga.js');
    var temporal = null;
    if (document.getElementById('pdz-carga-periodo')) {
        // Hay un detalle abierto en Periodización: se cierra para que no muestre la carga de otra semana
        var det = document.getElementById('pdz-detalle-area');
        if (det) det.style.display = 'none';
    } else {
        temporal = document.createElement('div');
        temporal.id = 'pdz-carga-periodo';
        temporal.style.display = 'none';
        document.body.appendChild(temporal);
    }
    try { await pdzCargaMicro(periodo); }
    finally { if (temporal) temporal.remove(); }
    if (pdzCg.periodo !== periodo || !pdzCg.datos) throw new Error('no se pudo calcular la carga de la semana');
    return pdzCg.datos;
}

// ---------- Mismas reglas que pdz-carga.js, a nivel de equipo y de jugador ----------
function gpsSemDiaPost(D, m) {
    var dp = null;
    D.dias.forEach(function (f) {
        if (dp) return;
        var lab = D.mdLabel[f] || '';
        if (lab !== 'MD+1' && lab !== 'MD+2') return;
        if (D.jugadores.some(function (j) { var c = (D.datos[j.id] || {})[f]; return c && c[m] > 0; })) dp = f;
    });
    if (!dp && D.plan) D.dias.forEach(function (f) { if (dp || D.fechasPartido[f]) return; var lab = D.mdLabel[f] || ''; if ((lab === 'MD+1' || lab === 'MD+2') && D.plan[f]) dp = f; });
    return dp;
}
function gpsSemBandaPost(D, f, grupo, m) {
    var ov = D.bandasDia || {}, k = grupo === 'C' ? f + '#C' : f;
    if (ov[k] && ov[k][m]) return ov[k][m];
    var kc = grupo === 'C' ? 'MD+1C' : 'MD+1';
    return (D.bandas && D.bandas[kc]) ? (D.bandas[kc][m] || null) : null;
}
function gpsSemGrupoPost(D, jid, f) {
    var fp = D.fechaPrevia || null;
    D.dias.forEach(function (x) { if (D.fechasPartido[x] && x < f) fp = x; });
    if (!fp) return null;
    var min = (D.minPartido[jid] || {})[fp];
    if (min === undefined || min === null) return null;
    return min >= (D.minRec || 45) ? 'R' : 'C';
}
// Banda [min %, max %] de un día. jid = null → equipo (el día post-partido usa la de recuperación)
function gpsSemBanda(D, f, m, diaPost, jid) {
    if (!D.bandas || m === 'srpe') return null;
    var lab = D.mdLabel[f] || '';
    if (lab === 'MD' || D.fechasPartido[f]) return null;
    if (f === diaPost) {
        if (!jid) return gpsSemBandaPost(D, f, 'R', m);
        var g = gpsSemGrupoPost(D, jid, f);
        return g ? gpsSemBandaPost(D, f, g, m) : null;
    }
    if (lab === 'MD+1' || lab === 'MD+2') return null;
    var ov = D.bandasDia || {};
    if (ov[f] && ov[f][m]) return ov[f][m];
    if (!lab) return null;
    return D.bandas[lab] ? (D.bandas[lab][m] || null) : null;
}
function gpsSemObj(banda, ref) { return (banda && ref > 0) ? [banda[0] / 100 * ref, banda[1] / 100 * ref] : null; }

// Relación esfuerzo / distancia del jugador ese día frente a su media de los 28 días previos (igual que Periodización)
function gpsSemIE(D, jid, f) {
    var c = (D.datos[jid] || {})[f];
    if (!c || !(c.uakm > 0)) return null;
    var lim = new Date(f + 'T12:00:00'); lim.setDate(lim.getDate() - 28);
    var desde = lim.getFullYear() + '-' + String(lim.getMonth() + 1).padStart(2, '0') + '-' + String(lim.getDate()).padStart(2, '0');
    var prev = (D.histIE[jid] || []).filter(function (x) { return x.fecha < f && x.fecha >= desde; }).map(function (x) { return x.uakm; });
    if (prev.length < 3) return null;
    var media = prev.reduce(function (a, b) { return a + b; }, 0) / prev.length;
    var sd = Math.sqrt(prev.reduce(function (a, b) { return a + Math.pow(b - media, 2); }, 0) / prev.length);
    sd = Math.max(sd, media * 0.08);
    var z = (c.uakm - media) / sd;
    return { tipo: z >= 1 ? 'fatiga' : (z <= -1 ? 'sobrado' : 'ok'), pct: Math.round((c.uakm / media - 1) * 100) };
}

// ---------- Jugador por jugador: cada uno contra SU partido (perfil a 90 min) ----------
// Devuelve los días con GPS y una fila por jugador con lo real, el % de su partido y su objetivo propio.
function gpsSemJugadores(D, m, diaPost, refEquipo) {
    var hoy = gpsSemHoy();
    var dias = D.dias.filter(function (f) {
        if (D.fechasPartido[f] || f > hoy) return false;
        return D.jugadores.some(function (j) { var c = (D.datos[j.id] || {})[f]; return c && c.gpsReal && c[m] > 0; });
    });
    var filas = [];
    D.jugadores.forEach(function (j) {
        var p = D.perfil ? D.perfil[j.id] : null;
        var propia = !!(p && p[m] > 0);
        var ref = propia ? p[m] : refEquipo;
        var fila = { id: j.id, nombre: j.nombre, ref: ref, propia: propia, flojo: propia && !(p.nReales >= 2 || p.pctReal >= 60), nPartidos: propia ? p.n : 0,
            celdas: {}, real: 0, lo: 0, hi: 0, nCon: 0, nSin: 0, saldo: null };
        dias.forEach(function (f) {
            var c = (D.datos[j.id] || {})[f];
            var v = (c && c.gpsReal && c[m] > 0) ? c[m] : null;
            var grupo = f === diaPost ? gpsSemGrupoPost(D, j.id, f) : null;
            var obj = gpsSemObj(gpsSemBanda(D, f, m, diaPost, j.id), ref);
            var est = null;
            if (v !== null && obj) est = Math.round(v) < Math.round(obj[0]) ? 'bajo' : (Math.round(v) > Math.round(obj[1]) ? 'alto' : 'ok');
            fila.celdas[f] = { v: v, pct: (v !== null && ref > 0) ? v / ref * 100 : null, obj: obj, est: est, grupo: grupo };
            if (v !== null) { fila.real += v; fila.nCon++; } else fila.nSin++;
            if (obj) { fila.lo += obj[0]; fila.hi += obj[1]; }
        });
        if (fila.nCon && fila.hi > 0) {
            var r = Math.round(fila.real), lo = Math.round(fila.lo), hi = Math.round(fila.hi);
            fila.saldo = r < lo ? r - lo : (r > hi ? r - hi : 0);
        }
        filas.push(fila);
    });
    // Primero a quien más le falta, después los que están en objetivo, después los que se pasan; al final los que no tienen GPS
    filas.sort(function (a, b) {
        var sa = a.nCon ? 0 : 1, sb = b.nCon ? 0 : 1;
        if (sa !== sb) return sa - sb;
        var pa = (a.saldo === null || !a.lo) ? 0 : a.saldo / a.lo, pb = (b.saldo === null || !b.lo) ? 0 : b.saldo / b.lo;
        return pa - pb || a.nombre.localeCompare(b.nombre, 'es');
    });
    return { dias: dias, filas: filas };
}

function gpsSemTablaJugadores(J, D, m) {
    if (!J || !J.dias.length) return '';
    var COL = { ok: '#15803d', bajo: '#b45309', alto: '#1d4ed8' }, FLE = { ok: '', bajo: ' ↓', alto: ' ↑' };
    var th = 'padding:8px 10px;font-size:11px;font-weight:700;color:#475569;text-transform:uppercase;border-bottom:2px solid #e2e8f0;white-space:nowrap;text-align:center';
    var td = 'padding:7px 10px;border-bottom:1px solid #f1f5f9;text-align:center;white-space:nowrap;vertical-align:top';
    var h = '<div class="gpssem-caja" style="margin-top:14px"><div style="font-size:15px;font-weight:700">Jugador por jugador</div>' +
        '<div style="font-size:12px;color:#475569;margin:3px 0 10px">Cada jugador comparado con <strong>su propio partido</strong> (lo que él da en 90 minutos). Debajo de cada cifra, el porcentaje de su partido. ' +
        '<span style="color:#15803d;font-weight:700">Verde</span> = dentro de su objetivo · <span style="color:#b45309;font-weight:700">↓</span> por debajo · <span style="color:#1d4ed8;font-weight:700">↑</span> por encima. Ordenado por a quién le falta más.</div>' +
        '<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr>' +
        '<th style="' + th + ';text-align:left">Jugador</th><th style="' + th + '">Su partido (90 min)</th>' +
        J.dias.map(function (f) { return '<th style="' + th + '">' + gpsSemDia(f) + (D.mdLabel[f] ? '<div style="font-weight:600;color:#6d28d9;text-transform:none">' + gpsSemEsc(D.mdLabel[f]) + '</div>' : '') + '</th>'; }).join('') +
        '<th style="' + th + '">Semana hasta hoy</th><th style="' + th + ';text-align:left">Para compensar</th></tr></thead><tbody>';
    J.filas.forEach(function (r) {
        h += '<tr><td style="' + td + ';text-align:left;font-weight:600">' + gpsSemEsc(r.nombre) + '</td>';
        h += '<td style="' + td + '">' + (r.ref > 0 ? gpsSemVal(r.ref, m) : '—') +
            (!r.propia ? '<div style="font-size:11px;color:#6d28d9" title="Este jugador no tiene partidos medidos con GPS: se usa la media del equipo">media del equipo</div>'
                : (r.flojo ? '<div style="font-size:11px;color:#b45309" title="Perfil con pocos minutos reales de partido: tómalo como orientativo">orientativo · ' + r.nPartidos + ' part.</div>' : '<div style="font-size:11px;color:#64748b">' + r.nPartidos + ' part.</div>')) + '</td>';
        J.dias.forEach(function (f) {
            var c = r.celdas[f];
            if (c.v === null) { h += '<td style="' + td + ';color:#94a3b8">sin dato</td>'; return; }
            var tit = c.obj ? 'Su objetivo: ' + gpsSemFmt(c.obj[0]) + ' – ' + gpsSemVal(c.obj[1], m) : 'Sin objetivo para él este día';
            h += '<td style="' + td + '" title="' + tit + '"><strong>' + gpsSemFmt(c.v) + '</strong>' +
                '<div style="font-size:11px;font-weight:700;color:' + (c.est ? COL[c.est] : '#64748b') + '">' + (c.pct !== null ? Math.round(c.pct) + ' %' : '') + (c.est ? FLE[c.est] : '') + '</div>' +
                (c.grupo ? '<div style="font-size:10px;color:#64748b">' + (c.grupo === 'R' ? 'recuperación' : 'compensación') + '</div>' : '') + '</td>';
        });
        if (!r.nCon) { h += '<td style="' + td + ';color:#94a3b8">—</td><td style="' + td + ';text-align:left;color:#94a3b8">Sin GPS esta semana</td></tr>'; return; }
        h += '<td style="' + td + '"><strong>' + gpsSemVal(r.real, m) + '</strong>' + (r.hi > 0 ? '<div style="font-size:11px;color:#64748b">objetivo ' + gpsSemFmt(r.lo) + ' – ' + gpsSemFmt(r.hi) + '</div>' : '') + '</td>';
        var txt, col;
        if (r.saldo === null) { txt = 'Sin objetivo'; col = '#64748b'; }
        else if (r.saldo === 0) { txt = 'En su objetivo'; col = COL.ok; }
        else if (r.saldo < 0) { txt = 'Le faltan ' + gpsSemVal(-r.saldo, m); col = COL.bajo; }
        else { txt = 'Le sobran ' + gpsSemVal(r.saldo, m); col = COL.alto; }
        h += '<td style="' + td + ';text-align:left;font-weight:700;color:' + col + '">' + txt + (r.nSin ? '<div style="font-size:11px;font-weight:400;color:#64748b">' + r.nSin + (r.nSin === 1 ? ' día' : ' días') + ' sin dato GPS</div>' : '') + '</td></tr>';
    });
    return h + '</tbody></table></div></div>';
}

// ---------- Resumen de la semana ----------
function gpsSemResumen(D, m) {
    var hoy = gpsSemHoy(), esGps = m !== 'srpe';
    var ref = (esGps && D.perfilEquipo) ? (D.perfilEquipo[m] || 0) : 0;
    var diaPost = esGps ? gpsSemDiaPost(D, m) : null;
    var tot = { objLo: 0, objHi: 0, hayObj: false, plan: 0, hayPlan: false, real: 0, hayReal: false };

    var dias = D.dias.map(function (f) {
        var d = { f: f, lab: D.mdLabel[f] || '', partido: D.fechasPartido[f] || null, hoy: f === hoy, pasado: f < hoy, haySesion: !!(D.plan && D.plan[f]), obj: null, objC: null, plan: null, planSin: 0, real: null, nJug: 0, estado: '', tono: 'gris' };
        if (d.partido) { d.estado = 'Día de partido'; return d; }

        var vals = [];
        D.jugadores.forEach(function (j) { var c = (D.datos[j.id] || {})[f]; if (c && c[m] > 0 && (m === 'srpe' || c.gpsReal)) vals.push(c[m]); });
        if (vals.length) { d.real = vals.reduce(function (a, b) { return a + b; }, 0) / vals.length; d.nJug = vals.length; d.haySesion = true; }
        if (!d.haySesion) { d.estado = 'Sin sesión'; return d; }

        if (esGps) {
            d.obj = gpsSemObj(gpsSemBanda(D, f, m, diaPost, null), ref);
            if (f === diaPost) d.objC = gpsSemObj(gpsSemBandaPost(D, f, 'C', m), ref);
            if (f === diaPost && d.real !== null) {
                // Día post-partido: unos recuperan y otros compensan, así que cada grupo se compara con su propio objetivo
                var gr = { R: [], C: [] };
                D.jugadores.forEach(function (j) {
                    var c = (D.datos[j.id] || {})[f];
                    if (!(c && c[m] > 0 && c.gpsReal)) return;
                    var g = gpsSemGrupoPost(D, j.id, f);
                    if (g) gr[g].push(c[m]);
                });
                var med = function (a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : null; };
                d.grupos = [{ lbl: 'Recuperación', v: med(gr.R), n: gr.R.length, obj: d.obj }, { lbl: 'Compensación', v: med(gr.C), n: gr.C.length, obj: d.objC }].filter(function (g) { return g.n > 0; });
            }
            var p = D.plan ? D.plan[f] : null;
            if (p && p.nCon) { d.plan = p[m] || 0; d.planSin = p.nSin || 0; }
            else if (p) d.planSin = p.nSin || 0;
        }
        var falta = function (v) { return d.obj ? (v < Math.round(d.obj[0]) ? Math.round(d.obj[0]) - v : (v > Math.round(d.obj[1]) ? -(v - Math.round(d.obj[1])) : 0)) : null; };
        if (d.real !== null && d.grupos) {
            if (!d.grupos.length) d.estado = 'Faltan los minutos del partido anterior para separar recuperación y compensación';
            else {
                var fuera = d.grupos.map(function (g) {
                    if (!g.obj) return null;
                    var v = Math.round(g.v), lo = Math.round(g.obj[0]), hi = Math.round(g.obj[1]);
                    if (v < lo) return g.lbl + ': ' + gpsSemVal(lo - v, m) + ' por debajo de su mínimo';
                    if (v > hi) return g.lbl + ': ' + gpsSemVal(v - hi, m) + ' por encima de su máximo';
                    return null;
                }).filter(function (x) { return x; });
                if (fuera.length) { d.estado = fuera.join(' · '); d.tono = 'mal'; }
                else { d.estado = d.grupos.length > 1 ? 'Los dos grupos en objetivo' : 'En objetivo'; d.tono = 'ok'; }
            }
        } else if (d.real !== null) {
            var fr = falta(Math.round(d.real));
            if (fr === null) { d.estado = d.nJug + ' jugadores'; }
            else if (fr === 0) { d.estado = 'En objetivo'; d.tono = 'ok'; }
            else if (fr > 0) { d.estado = gpsSemVal(fr, m) + ' por debajo del mínimo del objetivo'; d.tono = 'mal'; }
            else { d.estado = gpsSemVal(-fr, m) + ' por encima del máximo del objetivo'; d.tono = 'mal'; }
        } else if (esGps && (d.pasado || d.hoy)) {
            d.estado = d.hoy ? 'Pendiente de importar el GPS' : 'Sin GPS de esta sesión'; d.tono = 'mal';
        } else if (!esGps) {
            d.estado = (d.pasado || d.hoy) ? 'Sin esfuerzo (RPE) registrado' : 'Aún no se ha entrenado';
            if (d.pasado) d.tono = 'mal';
        } else if (d.plan !== null) {
            var fp = falta(Math.round(d.plan));
            if (fp === null) d.estado = 'Planificado';
            else if (fp === 0) { d.estado = 'Planificado en objetivo'; d.tono = 'ok'; }
            else if (fp > 0) { d.estado = 'Faltan ' + gpsSemVal(fp, m) + ' por planificar'; d.tono = 'mal'; }
            else { d.estado = 'Sobran ' + gpsSemVal(-fp, m) + ' en lo planificado'; d.tono = 'mal'; }
        } else { d.estado = d.planSin ? 'Ejercicios sin medición GPS' : 'Sesión sin planificar'; d.tono = d.obj ? 'mal' : 'gris'; }

        if (d.obj) { tot.objLo += d.obj[0]; tot.objHi += d.obj[1]; tot.hayObj = true; }
        if (d.plan !== null) { tot.plan += d.plan; tot.hayPlan = true; }
        if (d.real !== null) { tot.real += d.real; tot.hayReal = true; }
        return d;
    });

    // Jugador por jugador contra su propio partido, y cuántos cumplen cada día
    var jug = esGps ? gpsSemJugadores(D, m, diaPost, ref) : null;
    if (jug) dias.forEach(function (d) {
        if (jug.dias.indexOf(d.f) === -1) return;
        var n = { ok: 0, bajo: 0, alto: 0 };
        jug.filas.forEach(function (r) { var c = r.celdas[d.f]; if (c && c.est) n[c.est]++; });
        if (n.ok + n.bajo + n.alto) d.cumplen = n;
    });

    // Avisos por jugador
    var avisos = [];
    D.jugadores.forEach(function (j) {
        var fat = [], sob = [], sv = 0, slo = 0, shi = 0;
        D.dias.forEach(function (f) {
            if (D.fechasPartido[f] || f > hoy) return;
            var c = (D.datos[j.id] || {})[f];
            if (!c || !c.gpsReal) return;
            var ie = gpsSemIE(D, j.id, f);
            if (ie && ie.tipo === 'fatiga') fat.push({ f: f, pct: ie.pct });
            if (ie && ie.tipo === 'sobrado') sob.push({ f: f, pct: ie.pct });
            if (esGps && c[m] > 0) {
                var refJ = (D.perfil[j.id] && D.perfil[j.id][m] > 0) ? D.perfil[j.id][m] : ref;
                var o = gpsSemObj(gpsSemBanda(D, f, m, diaPost, j.id), refJ);
                if (o) { sv += c[m]; slo += o[0]; shi += o[1]; }
            }
        });
        if (fat.length) avisos.push({ orden: 1, tipo: 'Fatiga', color: '#991b1b', fondo: '#fee2e2', id: j.id, nombre: j.nombre,
            texto: 'Esfuerzo alto para lo que corrió ' + (fat.length === 1 ? 'el ' + gpsSemDia(fat[0].f, true) + ' (+' + fat[0].pct + ' % sobre su media).' : 'en ' + fat.length + ' sesiones de esta semana.') });
        if (slo > 0 && sv < slo * (1 - GPSSEM_LEJOS / 100)) avisos.push({ orden: 2, tipo: 'Lejos', color: '#92400e', fondo: '#fef3c7', id: j.id, nombre: j.nombre,
            texto: 'Lleva un ' + Math.round((1 - sv / slo) * 100) + ' % menos de ' + gpsSemMet(m).lbl.toLowerCase() + ' que el mínimo de su objetivo.' });
        else if (shi > 0 && sv > shi * (1 + GPSSEM_LEJOS / 100)) avisos.push({ orden: 2, tipo: 'Se pasa', color: '#92400e', fondo: '#fef3c7', id: j.id, nombre: j.nombre,
            texto: 'Lleva un ' + Math.round((sv / shi - 1) * 100) + ' % más de ' + gpsSemMet(m).lbl.toLowerCase() + ' que el máximo de su objetivo.' });
        if (sob.length && !fat.length) avisos.push({ orden: 3, tipo: 'Va sobrado', color: '#1e40af', fondo: '#dbeafe', id: j.id, nombre: j.nombre,
            texto: 'Esfuerzo bajo para lo que corrió ' + (sob.length === 1 ? 'el ' + gpsSemDia(sob[0].f, true) : 'en ' + sob.length + ' sesiones') + '; admite más carga.' });
    });
    // Quién entrenó con GPS el último día y no ha rellenado su esfuerzo
    var ultimo = null;
    D.dias.forEach(function (f) { if (f <= hoy && !D.fechasPartido[f] && D.jugadores.some(function (j) { var c = (D.datos[j.id] || {})[f]; return c && c.gpsReal; })) ultimo = f; });
    if (ultimo) {
        var sin = D.jugadores.filter(function (j) { var c = (D.datos[j.id] || {})[ultimo]; return c && c.gpsReal && (c.rpe === null || c.rpe === undefined); });
        if (sin.length) avisos.push({ orden: 4, tipo: 'Sin dato', color: '#334155', fondo: '#e2e8f0', id: null, nombre: sin.length === 1 ? sin[0].nombre : sin[0].nombre + ' y ' + (sin.length - 1) + ' más',
            texto: 'No ' + (sin.length === 1 ? 'ha rellenado' : 'han rellenado') + ' el esfuerzo (RPE) del ' + gpsSemDia(ultimo, true) + '.', titulo: sin.map(function (j) { return j.nombre; }).join(', ') });
    }
    avisos.sort(function (a, b) { return a.orden - b.orden || a.nombre.localeCompare(b.nombre, 'es'); });
    return { dias: dias, tot: tot, avisos: avisos, esGps: esGps, ref: ref, jug: jug };
}

// ---------- Pintar ----------
function gpsSemInit() {
    var cargas = document.getElementById('cargas-contenido');
    if (!cargas || !cargas.parentNode) return;
    if (!document.getElementById('gps-semana-root')) {
        var root = document.createElement('div');
        root.id = 'gps-semana-root';
        cargas.parentNode.insertBefore(root, cargas);
    }
    gpsSemCargar(false);
}

async function gpsSemCargar(forzar) {
    if (typeof clubId === 'undefined' || !clubId || typeof supabaseClient === 'undefined') return;
    var turno = ++gpsSem.turno;
    gpsSem.cargando = true; gpsSem.error = '';
    gpsSemRender();
    try {
        var idxAntes = gpsSem.idx, teniaMicros = !!gpsSem.micros && gpsSem.club === clubId;
        if (forzar) gpsSem.micros = null;
        await gpsSemCargarMicros();
        if (teniaMicros && idxAntes >= 0 && idxAntes < gpsSem.micros.length) gpsSem.idx = idxAntes;
        var periodo = gpsSem.micros[gpsSem.idx] || null;
        var datos = periodo ? await gpsSemCalcular(periodo) : null;
        if (turno !== gpsSem.turno) return;
        gpsSem.periodo = periodo; gpsSem.datos = datos;
    } catch (e) {
        if (turno !== gpsSem.turno) return;
        console.error('[GpsSemana]', e);
        gpsSem.datos = null;
        gpsSem.error = 'No se pudo calcular la carga de la semana: ' + (e.message || e);
    }
    gpsSem.cargando = false;
    gpsSemRender();
}

function gpsSemRender() {
    var root = document.getElementById('gps-semana-root');
    if (!root) return;
    var css = '<style>' +
        '.gpssem{color:#0f172a;margin-bottom:22px;font-family:inherit}.gpssem *{box-sizing:border-box}' +
        '.gpssem-caja{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:16px 18px}' +
        '.gpssem-seg{display:inline-flex;background:#e2e8f0;border-radius:8px;padding:3px;gap:2px;flex-wrap:wrap}' +
        '.gpssem-seg button{border:0;background:transparent;color:#334155;font-size:13px;padding:7px 12px;border-radius:6px;cursor:pointer;font-family:inherit}' +
        '.gpssem-seg button.on{background:#fff;color:#0f172a;font-weight:600}' +
        '.gpssem-btn{border:1px solid #94a3b8;background:#fff;color:#0f172a;font-size:13px;font-weight:600;padding:8px 12px;border-radius:8px;cursor:pointer;font-family:inherit;min-height:36px}' +
        '.gpssem-btn:disabled{opacity:.4;cursor:default}' +
        '.gpssem-dias{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}' +
        '.gpssem-dia{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:6px;min-height:172px}' +
        '.gpssem-dia.hoy{border:2px solid #6d28d9}' +
        '.gpssem-2{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:16px;margin-top:14px}' +
        '</style>';

    var P = gpsSem.periodo, D = gpsSem.datos, m = gpsSem.dato;
    var n = gpsSem.micros ? gpsSem.micros.length : 0;
    var sub = P ? gpsSemEsc(P.name) + ' · ' + gpsSemFecha(P.date_start) + ' – ' + gpsSemFecha(P.date_end) : '';
    if (D) { var prox = D.dias.filter(function (f) { return D.fechasPartido[f]; }); if (prox.length) sub += ' · partido el ' + gpsSemDia(prox[0], true) + ' contra ' + gpsSemEsc(D.fechasPartido[prox[0]]); }
    var cab = '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px"><div style="flex:1;min-width:240px">' +
        '<h2 style="margin:0;font-size:22px;font-weight:700;color:#0f172a">Carga de la semana</h2>' +
        '<div style="font-size:13px;color:#475569;margin-top:3px">' + (sub || 'Media del equipo, día a día') + '</div></div>' +
        '<div class="gpssem-seg">' + GPSSEM_MET.map(function (x) { return '<button class="' + (x.k === m ? 'on' : '') + '" onclick="gpsSemSetDato(\'' + x.k + '\')">' + x.lbl + '</button>'; }).join('') + '</div>' +
        '<button class="gpssem-btn" aria-label="Semana anterior" title="Semana anterior" onclick="gpsSemMover(-1)"' + (gpsSem.idx <= 0 ? ' disabled' : '') + '>‹</button>' +
        '<button class="gpssem-btn" aria-label="Semana siguiente" title="Semana siguiente" onclick="gpsSemMover(1)"' + (gpsSem.idx >= n - 1 ? ' disabled' : '') + '>›</button>' +
        '<button class="gpssem-btn" onclick="gpsSemCargar(true)">Actualizar</button>' +
        (document.getElementById('gps-comparador-root') ? '<button class="gpssem-btn" onclick="gpsSemIrComparador()">Comparar semanas</button>' : '') + '</div>';

    var cuerpo;
    if (gpsSem.error) cuerpo = '<div class="gpssem-caja" style="color:#b91c1c;font-size:13px">' + gpsSemEsc(gpsSem.error) + '</div>';
    else if (gpsSem.cargando && !D) cuerpo = '<div class="gpssem-caja" style="color:#475569;font-size:13px">Calculando la carga de la semana…</div>';
    else if (!P) cuerpo = '<div class="gpssem-caja" style="color:#475569;font-size:13px">Todavía no hay microciclos. Créalos en la pestaña Periodización para ver aquí la carga de cada semana.</div>';
    else if (!D) cuerpo = '';
    else cuerpo = gpsSemHtml(D, m) ;

    root.innerHTML = css + '<div class="gpssem"' + (gpsSem.cargando && D ? ' style="opacity:.55"' : '') + '>' + cab + cuerpo + '</div>' +
        '<div style="font-size:15px;font-weight:700;color:#0f172a;margin:0 0 10px">Carga acumulada por jugador (esfuerzo de las últimas semanas)</div>';
}

function gpsSemHtml(D, m) {
    var R = gpsSemResumen(D, m), met = gpsSemMet(m);
    if (R.esGps && !D.gpsClub) return '<div class="gpssem-caja" style="color:#475569;font-size:13px">Este club todavía no tiene datos GPS. Elige «Esfuerzo (RPE)» para ver la carga de la semana con el esfuerzo de los jugadores.</div>';
    var TONO = { ok: '#15803d', mal: '#b45309', gris: '#475569' };
    var escala = 1;
    R.dias.forEach(function (d) { escala = Math.max(escala, d.obj ? d.obj[1] : 0, d.objC ? d.objC[1] : 0, d.real || 0, d.plan || 0); });
    escala *= 1.08;
    var puede = typeof pdzPlanDiaAbrir === 'function';

    var tarjetas = R.dias.map(function (d) {
        var h = '<div class="gpssem-dia' + (d.hoy ? ' hoy' : '') + '">' +
            '<div style="display:flex;align-items:baseline;gap:6px;flex-wrap:wrap"><span style="font-size:13px;font-weight:700">' + gpsSemDia(d.f) + (d.hoy ? ' · hoy' : '') + '</span>' +
            (d.partido ? '<span style="font-size:11px;font-weight:700;color:#92400e;background:#fef3c7;border-radius:999px;padding:2px 7px">Partido</span>' : (d.lab ? '<span style="font-size:11px;font-weight:700;color:#4c1d95;background:#ede9fe;border-radius:999px;padding:2px 7px">' + gpsSemEsc(d.lab) + '</span>' : '')) + '</div>';
        if (d.partido) h += '<div style="font-size:12px;color:#475569">' + gpsSemEsc(d.partido) + '</div>';
        else if (d.haySesion) {
            if (R.esGps) {
                var pos = function (v) { return Math.max(0, Math.min(100, v / escala * 100)); };
                var marca = d.real !== null ? d.real : d.plan;
                if (d.grupos) marca = (d.grupos[0] && d.grupos[0].lbl === 'Recuperación') ? d.grupos[0].v : null;
                h += '<div style="position:relative;height:14px;background:#e2e8f0;border-radius:4px;margin-top:4px">' +
                    (d.obj ? '<div title="Objetivo del día" style="position:absolute;top:0;bottom:0;left:' + pos(d.obj[0]) + '%;width:' + Math.max(2, pos(d.obj[1]) - pos(d.obj[0])) + '%;background:#a7f3d0;border-radius:4px"></div>' : '') +
                    (marca !== null ? '<div title="' + (d.real !== null ? 'Real' : 'Planificado') + '" style="position:absolute;top:-3px;bottom:-3px;left:calc(' + pos(marca) + '% - 2px);width:4px;border-radius:2px;background:' + (d.real !== null ? TONO[d.tono] : '#6d28d9') + '"></div>' : '') + '</div>';
                h += '<div style="font-size:11px;color:#475569">' + (d.obj ? (d.objC ? 'Recuperación ' : 'Objetivo ') + gpsSemFmt(d.obj[0]) + ' – ' + gpsSemVal(d.obj[1], m) : 'Sin objetivo para este día') + '</div>';
                if (d.objC) h += '<div style="font-size:11px;color:#475569">Compensación ' + gpsSemFmt(d.objC[0]) + ' – ' + gpsSemVal(d.objC[1], m) + '</div>';
                h += '<div style="font-size:12px">Planificado <strong>' + (d.plan !== null ? gpsSemVal(d.plan, m) : '—') + '</strong>' + (d.planSin ? '<span title="' + d.planSin + ' ejercicio(s) de la sesión sin medición GPS: no cuentan" style="color:#b45309;font-weight:700;cursor:help"> *</span>' : '') + '</div>';
            }
            if (d.grupos && d.grupos.length) d.grupos.forEach(function (g) { h += '<div style="font-size:12px">Real ' + g.lbl.toLowerCase() + ' <strong>' + gpsSemVal(g.v, m) + '</strong><span style="color:#475569"> · ' + g.n + ' jug.</span></div>'; });
            else h += '<div style="font-size:12px">Real <strong>' + (d.real !== null ? gpsSemVal(d.real, m) : '—') + '</strong>' + (d.real !== null ? '<span style="color:#475569"> · ' + d.nJug + ' jug.</span>' : '') + '</div>';
        }
        if (d.cumplen) { var nT = d.cumplen.ok + d.cumplen.bajo + d.cumplen.alto;
            h += '<div style="font-size:12px;border-top:1px solid #e2e8f0;padding-top:6px">En su objetivo propio <strong>' + d.cumplen.ok + ' de ' + nT + '</strong>' +
                ((d.cumplen.bajo || d.cumplen.alto) ? '<div style="font-size:11px;color:#475569">' + [d.cumplen.bajo ? d.cumplen.bajo + ' por debajo' : '', d.cumplen.alto ? d.cumplen.alto + ' por encima' : ''].filter(function (x) { return x; }).join(' · ') + '</div>' : '') + '</div>'; }
        h += '<div style="margin-top:auto;font-size:12px;font-weight:600;color:' + TONO[d.tono] + '">' + gpsSemEsc(d.estado) + '</div>';
        if (R.esGps && puede && d.haySesion && !d.partido && D.plan && D.plan[d.f]) h += '<button class="gpssem-btn" style="font-size:12px;padding:6px 10px;min-height:32px" onclick="pdzPlanDiaAbrir(\'' + d.f + '\')">' + (d.pasado ? 'Ver el día' : 'Planificar') + '</button>';
        return h + '</div>';
    }).join('');

    var T = R.tot, total = '';
    if (R.esGps && (T.hayObj || T.hayReal || T.hayPlan)) {
        var estadoT = '', colorT = '#cbd5e1';
        if (T.hayObj && T.hayPlan) {
            var pl = Math.round(T.plan), lo = Math.round(T.objLo), hi = Math.round(T.objHi);
            if (pl < lo) { estadoT = 'A lo planificado le faltan ' + gpsSemVal(lo - pl, m); colorT = '#fde68a'; }
            else if (pl > hi) { estadoT = 'A lo planificado le sobran ' + gpsSemVal(pl - hi, m); colorT = '#fde68a'; }
            else { estadoT = 'Lo planificado está dentro del objetivo'; colorT = '#a7f3d0'; }
        }
        total = '<div style="background:#0f172a;color:#e2e8f0;border-radius:12px;padding:12px 18px;display:flex;align-items:center;gap:8px 26px;flex-wrap:wrap;font-size:13px;margin-top:10px">' +
            '<strong style="font-size:14px;color:#fff">Total de la semana</strong>' +
            (T.hayObj ? '<span>Objetivo <strong style="color:#fff">' + gpsSemFmt(T.objLo) + ' – ' + gpsSemVal(T.objHi, m) + '</strong></span>' : '') +
            (T.hayPlan ? '<span>Planificado <strong style="color:#fff">' + gpsSemVal(T.plan, m) + '</strong></span>' : '') +
            '<span>Real hasta hoy <strong style="color:#fff">' + (T.hayReal ? gpsSemVal(T.real, m) : '—') + '</strong></span>' +
            (estadoT ? '<span style="margin-left:auto;color:' + colorT + ';font-weight:600">' + estadoT + '</span>' : '') + '</div>';
    } else if (!R.esGps && T.hayReal) {
        total = '<div style="background:#0f172a;color:#e2e8f0;border-radius:12px;padding:12px 18px;font-size:13px;margin-top:10px"><strong style="font-size:14px;color:#fff">Total de la semana</strong> &nbsp; Esfuerzo medio acumulado <strong style="color:#fff">' + gpsSemVal(T.real, m) + '</strong> <span style="color:#cbd5e1">(RPE × minutos, media de los jugadores)</span></div>';
    }

    var avisos = R.avisos.length ? R.avisos.slice(0, 10).map(function (a) {
        return '<div style="display:flex;align-items:center;gap:12px;padding:10px 12px;background:#f8fafc;border-radius:8px"' + (a.titulo ? ' title="' + gpsSemEsc(a.titulo) + '"' : '') + '>' +
            '<span style="font-size:11px;font-weight:700;color:' + a.color + ';background:' + a.fondo + ';border-radius:6px;padding:4px 8px;width:92px;text-align:center;flex-shrink:0">' + a.tipo + '</span>' +
            '<div style="flex:1;min-width:0"><div style="font-size:13px;font-weight:600">' + gpsSemEsc(a.nombre) + '</div><div style="font-size:12px;color:#475569">' + gpsSemEsc(a.texto) + '</div></div>' +
            (a.id && typeof cgVerJugador === 'function' ? '<button class="gpssem-btn" style="font-size:12px;padding:6px 10px;min-height:32px" onclick="gpsSemVerJugador(\'' + a.id + '\')">Ver carga</button>' : '') + '</div>';
    }).join('') + (R.avisos.length > 10 ? '<div style="font-size:12px;color:#475569">y ' + (R.avisos.length - 10) + ' avisos más.</div>' : '')
        : '<div style="font-size:13px;color:#475569">Nada que destacar esta semana con los datos que hay.</div>';
    var cajaAvisos = '<div class="gpssem-caja" style="display:flex;flex-direction:column;gap:8px"><div style="font-size:15px;font-weight:700">A quién mirar</div>' + avisos + '</div>';

    var notas = [];
    if (R.esGps && R.ref > 0) notas.push('Las tarjetas de arriba dan la foto del grupo: la media del equipo frente a un porcentaje del partido medio del equipo (' + gpsSemVal(R.ref, m) + ' en 90 minutos).');
    if (R.esGps) notas.push('La tabla «Jugador por jugador» aplica ese mismo porcentaje al partido de cada uno. «En su objetivo propio» cuenta cuántos lo cumplieron ese día. Los porcentajes se ajustan en Periodización, botón «Objetivos».');
    if (R.esGps) notas.push('«Para compensar» suma los objetivos propios de los días con GPS hasta hoy y lo compara con lo que lleva el jugador. Un día sin dato cuenta como no hecho.');
    if (R.esGps) notas.push('«Planificado» suma lo que suelen dar los ejercicios de la sesión que tienen medición GPS. Un asterisco indica ejercicios sin medir, que no cuentan.');
    if (R.esGps) notas.push('El día después del partido hay dos objetivos: recuperación para los que jugaron ' + (D.minRec || 45) + ' minutos o más y compensación para el resto. Cada grupo se compara con el suyo.');
    notas.push('«Fatiga» y «Va sobrado» comparan el esfuerzo que marcó el jugador con lo que corrió, frente a su propia media de las últimas cuatro semanas. Hace falta que haya GPS y esfuerzo (RPE) de ese día.');
    var cajaNotas = '<div class="gpssem-caja"><div style="font-size:15px;font-weight:700;margin-bottom:8px">Cómo leer esta pantalla</div><ul style="margin:0;padding-left:18px;font-size:12px;color:#334155;line-height:1.6">' + notas.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>' +
        '</div>';

    return '<div class="gpssem-dias">' + tarjetas + '</div>' + total + gpsSemTablaJugadores(R.jug, D, m) + '<div class="gpssem-2">' + cajaAvisos + cajaNotas + '</div>';
}

// ---------- Acciones ----------
function gpsSemSetDato(k) { gpsSem.dato = k; gpsSemRender(); }
function gpsSemMover(delta) {
    if (!gpsSem.micros) return;
    var i = gpsSem.idx + delta;
    if (i < 0 || i >= gpsSem.micros.length) return;
    gpsSem.idx = i;
    gpsSemCargar(false);
}
function gpsSemVerJugador(id) {
    if (typeof cgJugadores !== 'undefined' && cgJugadores[id]) cgVerJugador(id);
    else if (typeof showToast === 'function') showToast('Ese jugador aún no tiene esfuerzo (RPE) registrado en las últimas semanas', 'warning');
}
function gpsSemIrComparador() {
    var botones = document.querySelectorAll('button.sub-tab');
    for (var i = 0; i < botones.length; i++) { if ((botones[i].getAttribute('onclick') || '').indexOf("'comparador'") !== -1) { botones[i].click(); return; } }
}

console.log('[GpsSemana] gps-semana.js v1.2 cargado');
