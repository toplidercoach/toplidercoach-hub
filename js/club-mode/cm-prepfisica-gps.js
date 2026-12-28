// ========== CM-PREPFISICA-GPS.JS - Importador de dispositivos GPS (v5, multimarca) ==========
// Importa el CSV que exporta la plataforma del GPS con todos los jugadores de una sesion.
// Reconoce la marca sola, por las columnas del archivo:
//   - 'dispositivo' : formato del dispositivo TopLiderCoach (separador ';', campos entrecomillados,
//                     columnas "Player No.", "Player Name", "Time Played", "Distance (m)"...).
//   - 'soccerlab'   : exportacion de SoccerLab (separador ',', linea entera entre comillas,
//                     columnas name, time_active, totaldistance, walkdistance...).
//   - 'ubiko'       : exportacion de UBIKO (separador ';', decimales con coma, distancias en km,
//                     columnas session, task, date, position, dorsal, player...). Es el GPS de los
//                     porteros: se anade a la sesion del mismo dia que ya exista.
//   - 'soccerlab_xlsx' : Excel de sesion de SoccerLab ("Events progress": una hoja por sesion con la
//                     fecha en el nombre, metricas en filas y jugadores en columnas). Es el archivo
//                     que da la sesion correcta; se lee con SheetJS, que se carga solo al usarlo.
//   - 'dispositivo_xlsx' : Excel del dispositivo TopLiderCoach. Mismas columnas que su CSV. La hoja
//                     "Global" es el total de la sesion y cada una de las demas hojas es un ejercicio.
// v5: el Excel del dispositivo se importa entero de una vez: la hoja "Global" como sesion (segmento
//     TOTAL) y cada hoja de ejercicio como actividad de esa sesion, vinculada al banco de ejercicios
//     (se propone sola con la sesion planificada del dia y se puede corregir antes de importar).
// v4: minutos de SoccerLab = duracion de la sesion (como calcula SoccerLab sus m/min), no el tiempo
//     activo; minutos editables en la vista previa (en partidos hay que poner los jugados); avisos
//     antes de importar (velocidades imposibles, sesiones mezcladas, datos ya importados).
// Empareja jugadores por: 1) emparejamiento recordado de otras importaciones, 2) dorsal,
// 3) nombre exacto, 4) nombre contenido, 5) nombre parecido (se marca "Revisar").
// Guarda en las tablas existentes cm_pf_gps_sessions + cm_pf_gps_player_data (segmento TOTAL).
// Lo que una marca trae de mas va a extra_metrics; no quedan columnas vacias de otras marcas.
// No modifica cm-prepfisica.js: inyecta su boton envolviendo cmPfRenderPanel.

var cmPfDev = {
    formato: null,      // 'dispositivo' | 'soccerlab' | 'soccerlab_xlsx' | 'ubiko'
    archivo: '',        // nombre del archivo subido
    eventos: [],        // sesiones que trae un Excel de SoccerLab: [{nombre, fecha, titulo, filas}]
    eventoIdx: 0,
    avisos: [],         // avisos del archivo (se confirman antes de importar)
    duplicado: null,    // sesion del club que ya tiene estos mismos datos
    filas: [],          // filas normalizadas del CSV
    fechaCsv: null,     // YYYY-MM-DD detectada
    tituloCsv: '',      // sugerido desde el nombre del archivo
    jugadores: [],      // [{id, name, dorsal}]
    asignacion: {},     // indice de fila -> player_id | '' (no importar)
    metodo: {},         // indice de fila -> 'alias' | 'dorsal' | 'nombre' | 'aprox' | ''
    sesionesDia: [],    // sesiones GPS ya existentes en la fecha elegida (para anadir los porteros)
    actividades: [],    // ejercicios del Excel del dispositivo: [{hoja, filas, ref, nombre, metodo, incluir}]
    hojaTotal: '',      // nombre de la hoja que se usa como total de la sesion
    planEj: [],         // ejercicios de la sesion planificada ese dia: [{ref, nombre}]
    planNombre: '',     // nombre de esa sesion planificada
    banco: null,        // banco de ejercicios del club: [{ref, nombre}]
    actRecordados: null,// hoja normalizada -> {ref, nombre} (vinculos de importaciones anteriores)
    actCargando: false,
    actTurno: 0
};

var CMPF_DEV_FORMATOS = {
    dispositivo: {
        etiqueta: 'Dispositivo TopLiderCoach',
        source: 'device_csv',
        nota: 'Zonas: 0-7 / 7-14 / 14-19 / 19-25 / +25 km/h (la Z5 se calcula por diferencia con la distancia total). HSR = HID &gt;19 &middot; Sprint = HID &gt;24. Los HID &gt;21 y acc/dec a 2,5 y 4 m/s&sup2; se guardan en metricas extra.'
    },
    dispositivo_xlsx: {
        etiqueta: 'Dispositivo TopLiderCoach (Excel)',
        source: 'device_csv',
        marca: 'dispositivo',
        nota: 'Excel del dispositivo: la hoja "Global" es el total de la sesion y cada una de las demas hojas es un ejercicio. Zonas: 0-7 / 7-14 / 14-19 / 19-25 / +25 km/h (la Z5 se calcula por diferencia con la distancia total). HSR = HID &gt;19 &middot; Sprint = HID &gt;24. Los HID &gt;21 y acc/dec a 2,5 y 4 m/s&sup2; se guardan en metricas extra.'
    },
    soccerlab: {
        etiqueta: 'SoccerLab',
        source: 'soccerlab_csv',
        nota: 'Zonas: andar 0-7,2 / trote 7,2-14,4 / carrera 14,4-20,1 / sprint 20,1-25 / sprint alto +25 km/h. HSR = distancia a mas de 20,1 &middot; Sprint = distancia a mas de 25 (high intensity). Acc y Dec = totales (&gt;2 m/s&sup2;). Minutos = duracion de la sesion, como calcula SoccerLab sus m/min (en partidos se propone el tiempo en movimiento: cambialo por los minutos jugados). Pulso, TRIMP, cambios de direccion, impactos y el resto se guardan en metricas extra. Los jugadores con menos de 1 minuto activo no se importan.'
    },
    soccerlab_xlsx: {
        etiqueta: 'SoccerLab (Excel de sesion)',
        source: 'soccerlab_xlsx',
        marca: 'soccerlab',
        nota: 'Excel "Events progress" de SoccerLab. Zonas: andar / trote / carrera / sprint 20,1-25 / sprint alto +25 km/h. HSR = distancia a mas de 20,1 &middot; Sprint = distancia a mas de 25 (high intensity). Acc y Dec = totales (&gt;2 m/s&sup2;). Minutos = duracion de la sesion (en partidos se propone el tiempo en movimiento: cambialo por los minutos jugados). Este Excel no trae pulso, Player Load ni numero de sprints. Los jugadores sin tiempo activo no se importan.'
    },
    ubiko: {
        etiqueta: 'UBIKO (porteros)',
        source: 'ubiko_csv',
        nota: 'Se importa la fila "Total" de cada jugador (las distancias de UBIKO vienen en km y se guardan en metros). HSR y Sprint = los que calcula UBIKO. Acc y Dec = explosivas; las medias, el pulso por zonas y el resto se guardan en metricas extra. En el informe de la sesion estos jugadores salen en la tabla "Porteros", aparte de los de campo.'
    }
};

// ---------- Inyeccion del boton en la barra de filtros de Sesiones GPS ----------
(function () {
    function inyectarBoton() {
        if (document.getElementById('cmpf-btn-import-dev')) return;
        var barra = document.querySelector('.cmpf-ses-filtros');
        if (!barra) return;
        var btnConfig = barra.querySelector('button[onclick*="cmPfToggleConfig"]');
        var b = document.createElement('button');
        b.className = 'cmpf-btn cmpf-btn-warning cmpf-btn-sm';
        b.id = 'cmpf-btn-import-dev';
        b.textContent = 'Importar dispositivo';
        b.onclick = cmPfDevAbrir;
        if (btnConfig) barra.insertBefore(b, btnConfig);
        else barra.appendChild(b);
    }

    function envolver() {
        if (typeof cmPfRenderPanel !== 'function') return false;
        var orig = cmPfRenderPanel;
        cmPfRenderPanel = function (c) {
            orig(c);
            inyectarBoton();
        };
        return true;
    }

    var intentos = 0;
    var t = setInterval(function () {
        intentos++;
        if (envolver() || intentos > 600) {
            clearInterval(t);
            inyectarBoton();
        }
    }, 300);
})();

// ---------- Utilidades de parseo ----------
function cmPfDevParseLinea(linea) {
    // Campos entrecomillados separados por ';'
    var out = [];
    var re = /"([^"]*)"/g, m;
    while ((m = re.exec(linea)) !== null) out.push(m[1]);
    return out;
}

function cmPfDevParseTiempo(t) {
    // "49' 43''" -> minutos decimales
    if (!t) return null;
    var m = String(t).match(/(\d+)'\s*(\d+)?/);
    if (!m) return null;
    return parseInt(m[1]) + (m[2] ? parseInt(m[2]) / 60 : 0);
}

function cmPfDevParseFecha(f) {
    // "08/08/2026 12:30" -> "2026-08-08"
    if (!f) return null;
    var m = String(f).match(/(\d{2})\/(\d{2})\/(\d{4})/);
    if (!m) return null;
    return m[3] + '-' + m[2] + '-' + m[1];
}

function cmPfDevNum(v) {
    if (v === undefined || v === null || v === '') return null;
    var n = parseFloat(String(v).replace(',', '.'));
    return isNaN(n) ? null : n;
}

function cmPfDevRed(v, dec) {
    if (v === null || v === undefined) return null;
    var f = Math.pow(10, dec || 0);
    return Math.round(v * f) / f;
}

// Nombre normalizado: mayusculas, sin acentos, solo letras y numeros separados por un espacio
function cmPfDevNorm(s) {
    return (s || '').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/[^A-Z0-9]+/g, ' ').trim();
}

// Texto del archivo: UTF-8 si es valido; si no, Windows-1252 (asi no se rompen la ñ ni los acentos)
function cmPfDevDecodificar(buffer) {
    var texto;
    try {
        texto = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    } catch (e) {
        texto = new TextDecoder('windows-1252').decode(buffer);
    }
    return texto.replace(/^﻿/, '');
}

// ---------- Archivo de una marca que aun no esta preparada ----------
// Error que, en vez de un mensaje suelto, enseña el aviso con las formas de contacto.
function cmPfDevSinMarca(texto) {
    var err = new Error(texto);
    err.sinMarca = true;
    return err;
}

// Aviso para cualquier importador de GPS de Prep. Fisica. extra: frase propia de cada importador (opcional).
function cmPfDevAvisoMarca(nombre, extra) {
    var esc = function (s) { return String(s || '').replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
    var correo = 'administracion@toplidercoach.com';
    var msg = encodeURIComponent('Hola, el HUB no reconoce el archivo de mi GPS. Mi marca es: ');
    var boton = 'display:inline-flex;align-items:center;min-height:44px;padding:8px 16px;border-radius:8px;color:#fff;font-size:14px;font-weight:700;text-decoration:none;';
    var p = '<p style="margin:0;color:#e8e3d3;font-size:14px;line-height:1.5;overflow-wrap:anywhere">';
    return '<div class="cmpfdev-sinmarca" role="alert" style="background:#2b2410;border:1px solid #d9a520;border-radius:10px;padding:14px;margin-top:10px;display:grid;gap:10px;text-align:left">' +
        '<b style="color:#fde68a;font-size:16px;overflow-wrap:anywhere">No reconocemos este archivo de GPS: ' + esc(nombre) + '</b>' +
        p + 'Todavía no está preparado para tu marca de GPS. Ponte en contacto con nosotros y envíanos un archivo como este: con él lo actualizamos para tu marca y te avisamos.</p>' +
        '<div style="display:flex;flex-wrap:wrap;gap:8px">' +
            '<a href="https://wa.me/34611126983?text=' + msg + '" target="_blank" rel="noopener" style="' + boton + 'background:#15803d">Escribir por WhatsApp</a>' +
            '<a href="mailto:' + correo + '?subject=' + encodeURIComponent('Mi GPS no se reconoce') + '&amp;body=' + msg + '" style="' + boton + 'background:#334155">Escribir por correo</a>' +
        '</div>' +
        p + 'Correo: ' + correo + '</p>' +
        (extra ? p + extra + '</p>' : '') +
    '</div>';
}

// ---------- Deteccion de formato ----------
function cmPfDevDetectar(cabecera) {
    var disp = cmPfDevParseLinea(cabecera);
    if (disp.indexOf('Player No.') !== -1 && disp.indexOf('Player Name') !== -1) return 'dispositivo';
    var ub = cabecera.replace(/"/g, '').toLowerCase().split(';').map(function (c) { return c.trim(); });
    if (ub.indexOf('player') !== -1 && ub.indexOf('task') !== -1 && ub.indexOf('total_distance') !== -1 && ub.indexOf('num_acc_expl') !== -1) return 'ubiko';
    var sl = cabecera.replace(/"/g, '').toLowerCase().split(',').map(function (c) { return c.trim(); });
    if (sl.indexOf('name') !== -1 && sl.indexOf('totaldistance') !== -1 && sl.indexOf('time_active') !== -1) return 'soccerlab';
    return null;
}

// ---------- Parseo: dispositivo TopLiderCoach ----------
// cab: nombres de columna; registros: una lista de valores por jugador. Sirve igual para el CSV
// (todo texto) que para el Excel (numeros ya como numeros).
function cmPfDevParsearDispositivoTabla(cab, registros) {
    cab = cab.map(function (c) { return String(c === null || c === undefined ? '' : c).trim(); });
    var idx = {};
    cab.forEach(function (c, i) { if (c && idx[c] === undefined) idx[c] = i; });

    var requeridas = ['Player No.', 'Player Name', 'Time Played', 'Distance (m)'];
    for (var r = 0; r < requeridas.length; r++) {
        if (idx[requeridas[r]] === undefined) throw cmPfDevSinMarca('Formato no reconocido: falta la columna "' + requeridas[r] + '"');
    }

    // Localizar columnas por patron (los umbrales podrian variar entre exportaciones)
    var col = function (patron) {
        for (var i = 0; i < cab.length; i++) { if (cab[i].indexOf(patron) === 0) return i; }
        return -1;
    };
    var cHid19 = col('HID distance (> 19'), cHid21 = col('HID distance (> 21'), cHid24 = col('HID distance (> 24');
    var cSpr = col('# of Sprints'), cVmax = col('Max Speed'), cVavg = col('Avg Speed');
    var cAcc25 = col('# of Accelerations (> 2.5'), cAcc30 = col('# of Accelerations (> 3'), cAcc40 = col('# of Accelerations (> 4');
    var cDec25 = col('# of Decelerations (> 2.5'), cDec30 = col('# of Decelerations (> 3'), cDec40 = col('# of Decelerations (> 4');
    var cR1 = col('Distance Speed Range (0'), cR2 = col('Distance Speed Range (7'), cR3 = col('Distance Speed Range (14'), cR4 = col('Distance Speed Range (19');
    var txt = function (x) { return String(x === null || x === undefined ? '' : x).trim(); };

    var filas = [], fecha = null;
    for (var li = 0; li < registros.length; li++) {
        var v = registros[li] || [];
        if (v.length < 5) continue;
        var nombre = txt(v[idx['Player Name']]);
        if (!nombre) continue;
        if (!fecha && idx['Activity Date'] !== undefined) fecha = cmPfDevParseFecha(v[idx['Activity Date']]);

        var td = cmPfDevNum(v[idx['Distance (m)']]);
        var minutos = cmPfDevParseTiempo(v[idx['Time Played']]);
        var z1 = cR1 >= 0 ? cmPfDevNum(v[cR1]) : null;
        var z2 = cR2 >= 0 ? cmPfDevNum(v[cR2]) : null;
        var z3 = cR3 >= 0 ? cmPfDevNum(v[cR3]) : null;
        var z4 = cR4 >= 0 ? cmPfDevNum(v[cR4]) : null;
        // Z5 (+25 km/h) por diferencia con la distancia total (verificado con datos reales)
        var z5 = null;
        if (td !== null && z1 !== null && z2 !== null && z3 !== null && z4 !== null) {
            z5 = Math.max(0, Math.round((td - z1 - z2 - z3 - z4) * 100) / 100);
        }
        var acc25 = cAcc25 >= 0 ? cmPfDevNum(v[cAcc25]) : null, acc40 = cAcc40 >= 0 ? cmPfDevNum(v[cAcc40]) : null;
        var dec25 = cDec25 >= 0 ? cmPfDevNum(v[cDec25]) : null, dec40 = cDec40 >= 0 ? cmPfDevNum(v[cDec40]) : null;

        filas.push({
            dorsal_csv: txt(v[idx['Player No.']]),
            nombre_csv: nombre,
            minutos: minutos,
            duracion_sesion: null,
            inactivo: false,
            total_distance_m: td,
            hsr_distance_m: cHid19 >= 0 ? cmPfDevNum(v[cHid19]) : null,
            sprint_distance_m: cHid24 >= 0 ? cmPfDevNum(v[cHid24]) : null,
            sprint_count: cSpr >= 0 ? cmPfDevNum(v[cSpr]) : null,
            max_speed_kmh: cVmax >= 0 ? cmPfDevNum(v[cVmax]) : null,
            accel_count: cAcc30 >= 0 ? cmPfDevNum(v[cAcc30]) : null,
            decel_count: cDec30 >= 0 ? cmPfDevNum(v[cDec30]) : null,
            player_load: null,
            hr_avg: null, hr_max: null,
            z1_distance_m: z1, z2_distance_m: z2, z3_distance_m: z3, z4_distance_m: z4, z5_distance_m: z5,
            distance_per_min: (td !== null && minutos) ? Math.round(td / minutos * 10) / 10 : null,
            extra: {
                avg_speed_kmh: cVavg >= 0 ? cmPfDevNum(v[cVavg]) : null,
                hid21_m: cHid21 >= 0 ? cmPfDevNum(v[cHid21]) : null,
                acc_25: acc25 !== null ? Math.round(acc25) : null,
                acc_40: acc40 !== null ? Math.round(acc40) : null,
                dec_25: dec25 !== null ? Math.round(dec25) : null,
                dec_40: dec40 !== null ? Math.round(dec40) : null
            }
        });
    }
    return { filas: filas, fecha: fecha };
}

// CSV del dispositivo: lineas de texto con los campos entrecomillados
function cmPfDevParsearDispositivo(lineas) {
    var registros = [];
    for (var li = 1; li < lineas.length; li++) registros.push(cmPfDevParseLinea(lineas[li]));
    return cmPfDevParsearDispositivoTabla(cmPfDevParseLinea(lineas[0]), registros);
}

// ---------- Parseo: Excel del dispositivo TopLiderCoach ----------
// Fila de cabecera de una hoja del dispositivo (la que trae "Player No." y "Player Name"), o -1
function cmPfDevCabeceraDispositivo(rows) {
    for (var r = 0; r < rows.length && r < 6; r++) {
        var c = (rows[r] || []).map(function (x) { return String(x === null || x === undefined ? '' : x).trim(); });
        if (c.indexOf('Player No.') !== -1 && c.indexOf('Player Name') !== -1) return r;
    }
    return -1;
}

function cmPfDevEsExcelDispositivo(hojas) {
    return hojas.some(function (h) { return cmPfDevCabeceraDispositivo(h.rows) !== -1; });
}

// Titulo sugerido desde el nombre: "sesion_88_26-27_-_15-12-2026.xlsx" -> "sesion 88 26-27"
function cmPfDevTituloArchivo(nombre) {
    var base = String(nombre || '').replace(/\.(csv|xlsx)$/i, '');
    var corte = base.search(/[ _]-[ _]|[ _]\d{2}-\d{2}-\d{4}/);
    return (corte > 0 ? base.substring(0, corte) : base).replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
}

// hojas: [{nombre, rows}] -> {filas, fecha, titulo, hojaTotal, actividades:[{hoja, filas}]}
// La hoja "Global" es el total de la sesion (si no existe, la primera); las demas son ejercicios.
function cmPfDevParsearDispositivoExcel(hojas, nombreArchivo) {
    var leidas = [];
    hojas.forEach(function (h) {
        var c = cmPfDevCabeceraDispositivo(h.rows);
        if (c === -1) return;
        var res;
        try { res = cmPfDevParsearDispositivoTabla(h.rows[c], h.rows.slice(c + 1)); } catch (e) { return; }
        if (res.filas.length) leidas.push({ nombre: String(h.nombre || '').trim(), filas: res.filas, fecha: res.fecha });
    });
    if (!leidas.length) throw cmPfDevSinMarca('No se han podido leer jugadores en el Excel del dispositivo.');

    var iTotal = 0;
    for (var i = 0; i < leidas.length; i++) {
        if (cmPfDevNorm(leidas[i].nombre) === 'GLOBAL') { iTotal = i; break; }
    }
    var total = leidas[iTotal];
    var fecha = total.fecha;
    if (!fecha) {
        var mf = String(nombreArchivo || '').match(/(\d{2})-(\d{2})-(\d{4})/);
        if (mf) fecha = mf[3] + '-' + mf[2] + '-' + mf[1];
    }
    var actividades = [];
    leidas.forEach(function (h, j) {
        if (j !== iTotal) actividades.push({ hoja: h.nombre, filas: h.filas });
    });
    return { filas: total.filas, fecha: fecha, titulo: cmPfDevTituloArchivo(nombreArchivo), hojaTotal: total.nombre, actividades: actividades };
}

// ---------- Parseo: SoccerLab ----------
// walk + jog + run + sprint = distancia total (comprobado con archivos reales).
// 'hisprintdistance' (>25 km/h) esta DENTRO de 'sprintdistance' (>20,1) y 'speedzone_6_distance'
// dentro de 'hisprintdistance': no se suman como zonas aparte para no contar metros dos veces.
function cmPfDevParsearSoccerlab(lineas) {
    var partir = function (l) { return l.replace(/"/g, '').split(',').map(function (c) { return c.trim(); }); };
    var cab = partir(lineas[0]).map(function (c) { return c.toLowerCase(); });
    var idx = {};
    cab.forEach(function (c, i) { idx[c] = i; });

    var filas = [];
    for (var li = 1; li < lineas.length; li++) {
        var v = partir(lineas[li]);
        if (v.length < 5 || !v[idx['name']]) continue;
        var g = function (k) { return idx[k] === undefined ? null : cmPfDevNum(v[idx[k]]); };

        var td = g('totaldistance');
        var activo = g('time_active');         // tiempo en movimiento
        var dur = g('duration');               // duracion de la sesion (con ella calcula SoccerLab los m/min)
        var minutos = dur || activo;
        var sprint = g('sprintdistance');      // > 20,1 km/h (incluye el sprint alto)
        var hisprint = g('hisprintdistance');  // > 25 km/h
        var z4 = (sprint !== null && hisprint !== null) ? Math.max(0, sprint - hisprint) : sprint;
        var inactivo = (activo === null || activo < 1);

        filas.push({
            dorsal_csv: '',
            nombre_csv: v[idx['name']],
            minutos: minutos,
            min_sesion: dur, min_activo: activo,
            duracion_sesion: dur,
            inactivo: inactivo,
            total_distance_m: td,
            hsr_distance_m: sprint,
            sprint_distance_m: hisprint,
            sprint_count: g('numberofsprints'),
            max_speed_kmh: cmPfDevRed(g('maxspeed'), 2),
            accel_count: g('total_accelerations'),
            decel_count: g('total_decelerations'),
            player_load: cmPfDevRed(g('playerload3d'), 1),
            hr_avg: g('avghr'), hr_max: g('maxhr'),
            z1_distance_m: cmPfDevRed(g('walkdistance'), 1),
            z2_distance_m: cmPfDevRed(g('jogdistance'), 1),
            z3_distance_m: cmPfDevRed(g('rundistance'), 1),
            z4_distance_m: cmPfDevRed(z4, 1),
            z5_distance_m: cmPfDevRed(hisprint, 1),
            distance_per_min: (td !== null && minutos && !inactivo) ? Math.round(td / minutos * 10) / 10 : null,
            extra: {
                avg_speed_kmh: cmPfDevRed(g('avgspeed'), 2),
                hmld_m: cmPfDevRed(g('high_metabolic_load_distance'), 0),
                avg_metabolic_power: cmPfDevRed(g('mp'), 2),
                energy_expenditure: cmPfDevRed(g('energy_expenditure'), 2),
                player_load_2d: cmPfDevRed(g('playerload2d'), 1),
                z6_distance_m: cmPfDevRed(g('speedzone_6_distance'), 1),
                repeated_sprints: g('numberofrepeatedsprints'),
                hi_sprints: g('numberofhisprints'),
                acc_high: g('high_accelerations'),
                dec_high: g('high_decelerations'),
                impacts_high: g('high_impacts'),
                impacts_total: g('total_impacts'),
                cod: g('cod'),
                hr_z1_min: cmPfDevRed(g('hrzone1'), 1),
                hr_z2_min: cmPfDevRed(g('hrzone2'), 1),
                hr_z3_min: cmPfDevRed(g('hrzone3'), 1),
                hr_z4_min: cmPfDevRed(g('hrzone4'), 1),
                hr_z5_min: cmPfDevRed(g('hrzone5'), 1),
                hr_anaerobic_min: cmPfDevRed(g('hrzoneanaerobic'), 1),
                hr_trimp: cmPfDevRed(g('hrtrimp'), 1),
                hr_quality: cmPfDevRed(g('hr_quality'), 0),
                active_time_min: cmPfDevRed(activo, 1),
                session_duration_min: cmPfDevRed(dur, 1)
            }
        });
    }
    return { filas: filas, fecha: null };
}

// ---------- Parseo: Excel de sesion de SoccerLab ("Events progress") ----------
// Cada hoja es una sesion. Una fila de cabecera con "TEAM AVERAGE" y, a su derecha, un jugador por
// columna ("Alex Grachev (22927)"). Debajo, una metrica por fila: nombre, unidad y valores. Las filas
// con unidad "/min" son las relativas (bloque INTENSITY); el resto, los totales (bloque TOTAL WORK).
function cmPfDevParsearSoccerlabHoja(rows) {
    var cabIdx = -1, colEq = -1, r, c;
    for (r = 0; r < rows.length && cabIdx === -1; r++) {
        var fila0 = rows[r] || [];
        for (c = 0; c < fila0.length; c++) {
            if (String(fila0[c] === null || fila0[c] === undefined ? '' : fila0[c]).trim().toUpperCase() === 'TEAM AVERAGE') { cabIdx = r; colEq = c; break; }
        }
    }
    if (cabIdx === -1 || colEq < 2) throw new Error('La hoja no tiene el formato de sesión de SoccerLab');
    var cab = rows[cabIdx];
    var jugadores = [];
    for (c = colEq + 1; c < cab.length; c++) {
        var nom = String(cab[c] === null || cab[c] === undefined ? '' : cab[c]).replace(/\s*\(\d+\)\s*$/, '').trim();
        if (nom) jugadores.push({ col: c, nombre: nom });
    }
    var tot = {}, rel = {};
    for (r = cabIdx + 1; r < rows.length; r++) {
        var fila = rows[r] || [];
        var met = String(fila[colEq - 2] === null || fila[colEq - 2] === undefined ? '' : fila[colEq - 2]).trim().toLowerCase();
        if (!met) continue;
        var uni = String(fila[colEq - 1] === null || fila[colEq - 1] === undefined ? '' : fila[colEq - 1]).trim().toLowerCase();
        var mapa = uni.indexOf('/min') !== -1 ? rel : tot;
        if (!mapa[met]) mapa[met] = fila;
    }
    if (!tot['totaldistance']) throw new Error('La hoja no trae la distancia total');

    var filas = [];
    jugadores.forEach(function (j) {
        var g = function (k) { return tot[k] ? cmPfDevNum(tot[k][j.col]) : null; };
        var td = g('totaldistance');
        var dur = g('duration');
        var activo = g('time_active');
        var sprint = g('sprintdistance');      // > 20,1 km/h (incluye el sprint alto)
        var hisprint = g('hisprintdistance');  // > 25 km/h
        var z4 = (sprint !== null && hisprint !== null) ? Math.max(0, sprint - hisprint) : sprint;
        var inactivo = activo !== null ? activo < 1 : (td === null || td < 50);
        var minutos = dur || activo;
        filas.push({
            dorsal_csv: '',
            nombre_csv: j.nombre,
            minutos: minutos,
            min_sesion: dur, min_activo: activo,
            duracion_sesion: dur,
            inactivo: inactivo,
            total_distance_m: td,
            hsr_distance_m: sprint,
            sprint_distance_m: hisprint,
            sprint_count: null,
            max_speed_kmh: cmPfDevRed(g('maxspeed'), 2),
            accel_count: g('total_accelerations'),
            decel_count: g('total_decelerations'),
            player_load: null,
            hr_avg: null, hr_max: null,
            z1_distance_m: cmPfDevRed(g('walkdistance'), 1),
            z2_distance_m: cmPfDevRed(g('jogdistance'), 1),
            z3_distance_m: cmPfDevRed(g('rundistance'), 1),
            z4_distance_m: cmPfDevRed(z4, 1),
            z5_distance_m: cmPfDevRed(hisprint, 1),
            distance_per_min: (td !== null && minutos && !inactivo) ? Math.round(td / minutos * 10) / 10 : null,
            extra: {
                active_time_min: cmPfDevRed(activo, 1),
                session_duration_min: cmPfDevRed(dur, 1)
            }
        });
    });
    return filas;
}

// hojas: [{nombre, rows}] -> sesiones del archivo: [{nombre, fecha, titulo, filas}]
function cmPfDevParsearSoccerlabExcel(hojas, nombreArchivo) {
    var eventos = [];
    hojas.forEach(function (h) {
        var m = String(h.nombre || '').match(/^(\d{4})-(\d{2})-(\d{2})\s*(.*)$/);
        if (!m) return;                              // "Sum of all events" y otras hojas resumen
        var filas;
        try { filas = cmPfDevParsearSoccerlabHoja(h.rows); } catch (e) { return; }
        if (filas.length) eventos.push({ nombre: h.nombre, fecha: m[1] + '-' + m[2] + '-' + m[3], titulo: (m[4] || '').trim(), filas: filas });
    });
    if (!eventos.length) {
        // Ninguna hoja lleva la fecha en el nombre: se usa la primera que se pueda leer y la fecha del archivo
        var mf = String(nombreArchivo || '').match(/(\d{4})(\d{2})(\d{2})T\d{6}/);
        for (var i = 0; i < hojas.length && !eventos.length; i++) {
            try {
                var f2 = cmPfDevParsearSoccerlabHoja(hojas[i].rows);
                if (f2.length) eventos.push({ nombre: hojas[i].nombre, fecha: mf ? mf[1] + '-' + mf[2] + '-' + mf[3] : null, titulo: '', filas: f2 });
            } catch (e) { /* siguiente hoja */ }
        }
    }
    if (!eventos.length) throw cmPfDevSinMarca('No se reconoce el Excel. Se admiten el Excel del dispositivo TopLiderCoach y el Excel de sesión de SoccerLab ("Events progress").');
    return eventos;
}

// Lector de Excel (SheetJS): se descarga la primera vez que se sube un .xlsx
var cmPfDevXlsxProm = null;
function cmPfDevCargarXlsx() {
    if (typeof XLSX !== 'undefined') return Promise.resolve();
    if (cmPfDevXlsxProm) return cmPfDevXlsxProm;
    cmPfDevXlsxProm = new Promise(function (ok, ko) {
        var s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
        s.onload = function () { ok(); };
        s.onerror = function () { cmPfDevXlsxProm = null; ko(new Error('No se ha podido cargar el lector de Excel. Comprueba la conexion y vuelve a intentarlo.')); };
        document.head.appendChild(s);
    });
    return cmPfDevXlsxProm;
}

// ---------- Parseo: UBIKO ----------
// Una fila por jugador y tarea ("Periodo 1", "Total"...), mas una fila resumen sin jugador que se ignora.
// Se importa la fila "Total" de cada jugador (o la unica que tenga). Distancias en km -> metros.
// La fecha viene como mes/dia/ano ("11/12/2026" = 12 de noviembre): se comprueba con el dia de la
// semana si la sesion se llama LUNES, MARTES... y, si no cuadra ninguna lectura, se usa mes/dia.
function cmPfDevFechaUbiko(txt, nombreSesion) {
    var m = (txt || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (!m) return null;
    var a = parseInt(m[1]), b = parseInt(m[2]), y = parseInt(m[3]);
    var iso = function (mes, dia) { return y + '-' + ('0' + mes).slice(-2) + '-' + ('0' + dia).slice(-2); };
    var valida = function (mes, dia) { return mes >= 1 && mes <= 12 && dia >= 1 && dia <= 31; };
    var mesDia = valida(a, b) ? iso(a, b) : null;     // 11/12 -> 12 de noviembre
    var diaMes = valida(b, a) ? iso(b, a) : null;     // 11/12 -> 11 de diciembre
    if (!mesDia) return diaMes;
    if (!diaMes || mesDia === diaMes) return mesDia;
    var dias = ['DOMINGO', 'LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO'];
    var ns = cmPfDevNorm(nombreSesion);
    var diaDe = function (f) { return dias[new Date(f + 'T12:00:00').getDay()]; };
    var casaMD = ns.indexOf(diaDe(mesDia)) !== -1, casaDM = ns.indexOf(diaDe(diaMes)) !== -1;
    if (casaDM && !casaMD) return diaMes;
    return mesDia;
}

function cmPfDevParsearUbiko(lineas) {
    var partir = function (l) { return l.replace(/"/g, '').split(';').map(function (c) { return c.trim(); }); };
    var cab = partir(lineas[0]).map(function (c) { return c.toLowerCase(); });
    var idx = {};
    cab.forEach(function (c, i) { idx[c] = i; });

    // Agrupar por jugador y quedarse con la fila "Total" (o la primera si no hay Total)
    var porJugador = {}, orden = [], sesion = '', fechaTxt = '';
    for (var li = 1; li < lineas.length; li++) {
        var v = partir(lineas[li]);
        var nombre = v[idx['player']];
        if (!nombre) continue;                       // fila resumen del grupo
        if (!sesion) sesion = v[idx['session']] || '';
        if (!fechaTxt) fechaTxt = v[idx['date']] || '';
        var clave = (v[idx['dorsal']] || '') + '|' + nombre;
        var esTotal = String(v[idx['task']] || '').toLowerCase() === 'total';
        if (!porJugador[clave]) { porJugador[clave] = v; orden.push(clave); }
        else if (esTotal) porJugador[clave] = v;
    }

    var filas = [];
    orden.forEach(function (clave) {
        var v = porJugador[clave];
        var g = function (k) { return idx[k] === undefined ? null : cmPfDevNum(v[idx[k]]); };
        var km = function (k) { var n = g(k); return n === null ? null : Math.round(n * 1000); };
        var minutos = g('time');
        var td = km('total_distance');
        var pl = g('player_load');
        var inactivo = (minutos === null || minutos < 1);
        var mmin = g('minute_distance');
        if (mmin === null && td !== null && minutos && !inactivo) mmin = td / minutos;

        filas.push({
            dorsal_csv: v[idx['dorsal']] || '',
            dorsal_debil: true,                      // el dorsal de UBIKO puede no ser el de la plantilla: manda el nombre
            nombre_csv: v[idx['player']],
            minutos: minutos,
            duracion_sesion: minutos,
            inactivo: inactivo,
            total_distance_m: td,
            hsr_distance_m: km('hsr'),
            sprint_distance_m: km('distance_vrange6'),
            sprint_count: g('sprints'),
            max_speed_kmh: cmPfDevRed(g('max_speed'), 2),
            accel_count: g('num_acc_expl'),
            decel_count: g('num_dec_expl'),
            player_load: (pl !== null && pl > 0) ? cmPfDevRed(pl, 1) : null,
            hr_avg: g('hr_avg'), hr_max: g('hr_max'),
            z1_distance_m: km('distance_vrange1'),
            z2_distance_m: km('distance_vrange2'),
            z3_distance_m: km('distance_vrange3'),
            z4_distance_m: km('distance_vrange4'),
            z5_distance_m: km('distance_vrange5'),
            distance_per_min: inactivo ? null : cmPfDevRed(mmin, 1),
            extra: {
                avg_speed_kmh: cmPfDevRed(g('average_speed'), 2),
                z6_distance_m: km('distance_vrange6'),
                acc_med: g('num_acc'),
                dec_med: g('num_dec'),
                max_acc: cmPfDevRed(g('max_acc'), 2),
                max_dec: cmPfDevRed(g('max_dec'), 2),
                num_hsr: g('num_hsr'),
                hmld_m: km('hmld'),
                hr_z1_pct: cmPfDevRed(g('hr_percent_z1'), 1),
                hr_z2_pct: cmPfDevRed(g('hr_percent_z2'), 1),
                hr_z3_pct: cmPfDevRed(g('hr_percent_z3'), 1),
                hr_z4_pct: cmPfDevRed(g('hr_percent_z4'), 1),
                active_time_min: cmPfDevRed(g('active_time'), 1),
                effective_time_min: cmPfDevRed(g('effective_time'), 1),
                posicion_gps: v[idx['position']] || null
            }
        });
    });
    return { filas: filas, fecha: cmPfDevFechaUbiko(fechaTxt, sesion), titulo: sesion };
}

// Fecha y titulo desde el nombre del archivo de SoccerLab: "SOCCERLAB_20261109T171925.937794MONSCALPE.csv"
function cmPfDevNombreSoccerlab(nombre) {
    var base = (nombre || '').replace(/\.csv$/i, '');
    var m = base.match(/(\d{4})(\d{2})(\d{2})T\d{6}(?:\.\d+)?(.*)$/);
    if (!m) return { fecha: null, titulo: '' };
    var resto = (m[4] || '').replace(/_/g, ' ').trim();
    resto = resto.replace(/\s*\(\d+\)\s*$/, '').trim(); if (!/[A-Za-z]/.test(resto)) resto = '';
    return { fecha: m[1] + '-' + m[2] + '-' + m[3], titulo: resto };
}

// ---------- Parseo general: devuelve {formato, filas, fecha, titulo} o lanza Error ----------
function cmPfDevParsear(texto, nombreArchivo) {
    var lineas = texto.split(/\r?\n/).filter(function (l) { return l.trim() !== ''; });
    if (!lineas.length) throw new Error('El CSV no tiene datos');
    if (lineas.length < 2 && !cmPfDevDetectar(lineas[0])) throw cmPfDevSinMarca('Formato no reconocido');
    if (lineas.length < 2) throw new Error('El CSV no tiene datos');

    var formato = cmPfDevDetectar(lineas[0]);
    if (!formato) throw cmPfDevSinMarca('Formato no reconocido. Marcas admitidas: dispositivo TopLiderCoach (CSV o Excel), SoccerLab (CSV o Excel de sesión) y UBIKO.');

    var res, fecha, titulo;
    if (formato === 'soccerlab') {
        res = cmPfDevParsearSoccerlab(lineas);
        var n = cmPfDevNombreSoccerlab(nombreArchivo);
        fecha = n.fecha; titulo = n.titulo;
    } else if (formato === 'ubiko') {
        res = cmPfDevParsearUbiko(lineas);
        fecha = res.fecha; titulo = res.titulo;
    } else {
        res = cmPfDevParsearDispositivo(lineas);
        fecha = res.fecha;
        // Titulo sugerido desde el nombre: "Pretemporada_RSG_B-PCF_-_09-08..." -> "Pretemporada RSG B-PCF"
        var base = (nombreArchivo || '').replace(/\.csv$/i, '');
        var corte = base.search(/_-_|_\d{2}-\d{2}-\d{4}/);
        titulo = (corte > 0 ? base.substring(0, corte) : base).replace(/_/g, ' ').trim();
    }
    if (res.filas.length === 0) throw cmPfDevSinMarca('No se han podido leer filas del CSV');
    return { formato: formato, filas: res.filas, fecha: fecha, titulo: titulo };
}

// ---------- Emparejado de jugadores ----------
function cmPfDevLev(a, b) {
    if (a === b) return 0;
    var prev = [], i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
        var cur = [i];
        for (j = 1; j <= b.length; j++) {
            cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
        }
        prev = cur;
    }
    return prev[b.length];
}

function cmPfDevTokenIgual(a, b) {
    if (a === b) return true;
    var corto = Math.min(a.length, b.length);
    if (corto >= 7) return cmPfDevLev(a, b) <= 2;
    if (corto >= 5) return cmPfDevLev(a, b) <= 1;
    return false;
}

// Devuelve {asignacion:{i:pid|''}, metodo:{i:'alias'|'dorsal'|'nombre'|'aprox'|''}}
function cmPfDevEmparejar(filas, jugadores, alias) {
    alias = alias || {};
    var asignacion = {}, metodo = {};
    var porId = {};
    jugadores.forEach(function (j) { porId[j.id] = j; });
    var tokens = function (s) { return cmPfDevNorm(s).split(' ').filter(function (t) { return t.length >= 3; }); };

    filas.forEach(function (f, i) {
        var pid = '', met = '';
        var nc = cmPfDevNorm(f.nombre_csv);

        // 1) Emparejamiento recordado
        if (nc && alias[nc] && porId[alias[nc]]) { pid = alias[nc]; met = 'alias'; }

        // 2) Dorsal exacto (si el dorsal del archivo es fiable)
        if (!pid && !f.dorsal_debil) {
            var d = parseInt(f.dorsal_csv);
            if (!isNaN(d)) {
                var porDorsal = jugadores.filter(function (j) { return j.dorsal === d; });
                if (porDorsal.length === 1) { pid = porDorsal[0].id; met = 'dorsal'; }
            }
        }

        // 3) Nombre exacto  4) nombre contenido
        if (!pid && nc) {
            var exacto = jugadores.filter(function (j) { return cmPfDevNorm(j.name) === nc; });
            if (exacto.length === 1) { pid = exacto[0].id; met = 'nombre'; }
            else {
                var cont = jugadores.filter(function (j) {
                    var nj = cmPfDevNorm(j.name);
                    return nj && (nj.indexOf(nc) !== -1 || nc.indexOf(nj) !== -1);
                });
                if (cont.length === 1) { pid = cont[0].id; met = 'nombre'; }
            }
        }

        // 5) Nombre parecido: el jugador con mas palabras en comun, si es el unico mejor
        if (!pid && nc) {
            var tc = tokens(f.nombre_csv);
            var mejor = 0, candidatos = [];
            jugadores.forEach(function (j) {
                var tj = tokens(j.name);
                var n = 0;
                tc.forEach(function (a) { if (tj.some(function (b) { return cmPfDevTokenIgual(a, b); })) n++; });
                if (n > mejor) { mejor = n; candidatos = [j]; }
                else if (n === mejor && n > 0) candidatos.push(j);
            });
            if (mejor > 0 && candidatos.length === 1) { pid = candidatos[0].id; met = 'aprox'; }
        }

        // 6) Dorsal poco fiable (UBIKO): solo si el nombre no ha servido, y se marca para revisar
        if (!pid && f.dorsal_debil) {
            var d2 = parseInt(f.dorsal_csv);
            if (!isNaN(d2)) {
                var porDorsal2 = jugadores.filter(function (j) { return j.dorsal === d2; });
                if (porDorsal2.length === 1) { pid = porDorsal2[0].id; met = 'aprox'; }
            }
        }

        // Sin actividad: no se importa por defecto (el usuario puede asignarlo a mano)
        if (f.inactivo) { pid = ''; met = ''; }

        asignacion[i] = pid;
        metodo[i] = met;
    });

    // Un mismo jugador no puede quedar asignado a dos filas por parecido: se deja la primera
    var usados = {};
    filas.forEach(function (f, i) {
        var p = asignacion[i];
        if (!p) return;
        if (usados[p] !== undefined && metodo[i] === 'aprox') { asignacion[i] = ''; metodo[i] = ''; return; }
        usados[p] = i;
    });

    return { asignacion: asignacion, metodo: metodo };
}

function cmPfDevAlias() {
    return (typeof cmPfGpsConfig !== 'undefined' && cmPfGpsConfig && cmPfGpsConfig.import_aliases) || {};
}

// ---------- Abrir modal ----------
function cmPfDevAbrir() {
    cmPfDevCerrar();
    var ov = document.createElement('div');
    ov.id = 'cmpfdev-overlay';
    ov.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,.7);z-index:9500;display:flex;justify-content:center;align-items:flex-start;padding:30px;overflow-y:auto';
    ov.onclick = function (e) { if (e.target === ov) cmPfDevCerrar(); };
    ov.innerHTML =
    '<style>' +
        '.cmpfdev-modal{background:#0f172a;border-radius:14px;width:100%;max-width:860px;max-height:90vh;overflow-y:auto;border:1px solid #fbbf24;padding:22px}' +
        '.cmpfdev-modal h3{color:#e2e8f0;font-size:18px;margin:0}' +
        '.cmpfdev-tabla{width:100%;border-collapse:collapse;margin-top:12px;font-size:12px}' +
        '.cmpfdev-tabla th{color:#94a3b8;text-align:left;padding:6px 8px;border-bottom:1px solid #334155;font-size:11px;text-transform:uppercase;letter-spacing:.5px}' +
        '.cmpfdev-tabla td{color:#e2e8f0;padding:6px 8px;border-bottom:1px solid #1e293b}' +
        '.cmpfdev-tabla select{background:#1e293b;border:1px solid #334155;color:#e2e8f0;padding:4px 6px;border-radius:5px;font-size:12px;max-width:180px}' +
        '.cmpfdev-warn{background:#451a03;color:#fcd34d;padding:2px 8px;border-radius:4px;font-size:10px;font-weight:700}' +
        '.cmpfdev-ok{background:#052e16;color:#86efac;padding:2px 8px;border-radius:4px;font-size:10px;font-weight:700}' +
        '.cmpfdev-off{background:#1e293b;color:#94a3b8;padding:2px 8px;border-radius:4px;font-size:10px;font-weight:700}' +
        '.cmpfdev-marca{display:inline-block;background:#1e3a5f;color:#93c5fd;padding:3px 10px;border-radius:5px;font-size:11px;font-weight:700;margin-bottom:12px}' +
    '</style>' +
    '<div class="cmpfdev-modal">' +
        '<div style="display:flex;justify-content:space-between;align-items:center">' +
            '<h3>Importar sesión del dispositivo GPS</h3>' +
            '<button style="background:none;border:none;color:#94a3b8;font-size:20px;cursor:pointer" onclick="cmPfDevCerrar()">x</button>' +
        '</div>' +
        '<p style="color:#94a3b8;font-size:13px;margin:6px 0 14px">Sube el archivo que exporta la plataforma de tu GPS (todos los jugadores de la sesión en un archivo). La marca se reconoce sola: dispositivo TopLiderCoach (CSV o Excel; con el Excel entran también los ejercicios, uno por hoja), SoccerLab (CSV o el Excel de sesión "Events progress") y UBIKO (porteros).</p>' +
        '<input type="file" id="cmpfdev-file" accept=".csv,.xlsx" style="color:#e2e8f0;font-size:13px" onchange="cmPfDevLeerArchivo(this)">' +
        '<div id="cmpfdev-contenido" style="margin-top:16px"></div>' +
    '</div>';
    document.body.appendChild(ov);
}

function cmPfDevCerrar() {
    var ov = document.getElementById('cmpfdev-overlay');
    if (ov) ov.remove();
    cmPfDev.formato = null;
    cmPfDev.filas = [];
    cmPfDev.asignacion = {};
    cmPfDev.metodo = {};
    cmPfDev.sesionesDia = [];
    cmPfDev.archivo = '';
    cmPfDev.eventos = [];
    cmPfDev.eventoIdx = 0;
    cmPfDev.avisos = [];
    cmPfDev.duplicado = null;
    cmPfDev.actividades = [];
    cmPfDev.hojaTotal = '';
    cmPfDev.planEj = [];
    cmPfDev.planNombre = '';
    cmPfDev.banco = null;
    cmPfDev.actRecordados = null;
    cmPfDev.actCargando = false;
    cmPfDev.actTurno++;
}

// ---------- Leer y parsear el archivo ----------
function cmPfDevLeerArchivo(input) {
    var file = input.files && input.files[0];
    if (!file) return;

    var esExcel = /\.xlsx$/i.test(file.name);
    var fallo = function (err) {
        var c = document.getElementById('cmpfdev-contenido');
        if (err && err.sinMarca && c) {
            c.innerHTML = cmPfDevAvisoMarca(file.name, 'Las marcas que ya funcionan son: dispositivo TopLiderCoach (CSV o Excel), SoccerLab (CSV o Excel de sesión) y UBIKO.' + (/\.csv$/i.test(file.name) ? ' Mientras tanto, puedes meterlo con el botón «Importar CSV» y elegir tú qué es cada columna.' : ''));
            input.value = '';   // para poder volver a elegir el mismo archivo
            return;
        }
        showToast((err && err.message) ? err.message : 'Error leyendo el archivo', 'error');
    };
    var reader = new FileReader();
    reader.onload = function (e) {
        try {
            cmPfDev.archivo = file.name;
            cmPfDev.eventos = [];
            cmPfDev.eventoIdx = 0;
            cmPfDev.actividades = [];
            cmPfDev.hojaTotal = '';
            cmPfDev.actRecordados = null;
            if (esExcel) {
                var cont = document.getElementById('cmpfdev-contenido');
                if (cont) cont.innerHTML = '<p style="color:#94a3b8;font-size:13px">Leyendo el Excel...</p>';
                cmPfDevCargarXlsx().then(function () {
                    var wb = XLSX.read(new Uint8Array(e.target.result), { type: 'array' });
                    var hojas = wb.SheetNames.map(function (n) {
                        return { nombre: n, rows: XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: null }) };
                    });
                    if (cmPfDevEsExcelDispositivo(hojas)) {
                        // Excel del dispositivo: hoja "Global" = sesion, resto de hojas = ejercicios
                        var rd = cmPfDevParsearDispositivoExcel(hojas, file.name);
                        cmPfDev.formato = 'dispositivo_xlsx';
                        cmPfDev.filas = rd.filas;
                        cmPfDev.fechaCsv = rd.fecha;
                        cmPfDev.tituloCsv = rd.titulo || '';
                        cmPfDev.hojaTotal = rd.hojaTotal;
                        cmPfDev.actividades = rd.actividades.map(function (a) {
                            return { hoja: a.hoja, filas: a.filas, ref: '', nombre: '', metodo: '', incluir: true };
                        });
                        cmPfDevCargarJugadoresYRender();
                        return;
                    }
                    cmPfDev.eventos = cmPfDevParsearSoccerlabExcel(hojas, file.name);
                    cmPfDevUsarEvento(0);
                }).catch(function (err) {
                    var c2 = document.getElementById('cmpfdev-contenido');
                    if (c2) c2.innerHTML = '';
                    fallo(err);
                });
                return;
            }
            var texto = cmPfDevDecodificar(e.target.result);
            var res = cmPfDevParsear(texto, file.name);
            cmPfDev.formato = res.formato;
            cmPfDev.filas = res.filas;
            cmPfDev.fechaCsv = res.fecha;
            cmPfDev.tituloCsv = res.titulo || '';
            cmPfDevCargarJugadoresYRender();
        } catch (err) { fallo(err); }
    };
    reader.readAsArrayBuffer(file);
}

// Sesion elegida dentro de un Excel de SoccerLab (una hoja por sesion)
function cmPfDevUsarEvento(i) {
    var ev = cmPfDev.eventos[i];
    if (!ev) return;
    cmPfDev.eventoIdx = i;
    cmPfDev.formato = 'soccerlab_xlsx';
    cmPfDev.filas = ev.filas;
    cmPfDev.fechaCsv = ev.fecha;
    cmPfDev.tituloCsv = ev.titulo || '';
    cmPfDevCargarJugadoresYRender();
}

// ---------- Minutos: editables en la vista previa ----------
function cmPfDevEsSoccerlab() { return cmPfDev.formato === 'soccerlab' || cmPfDev.formato === 'soccerlab_xlsx'; }

function cmPfDevRecalc(f) {
    f.distance_per_min = (f.total_distance_m !== null && f.minutos && !f.inactivo) ? Math.round(f.total_distance_m / f.minutos * 10) / 10 : null;
}

function cmPfDevPintarMin(i) {
    var f = cmPfDev.filas[i];
    var inp = document.getElementById('cmpfdev-min-' + i);
    if (inp && document.activeElement !== inp) inp.value = (f.minutos !== null && f.minutos !== undefined) ? Math.round(f.minutos) : '';
    var c = document.getElementById('cmpfdev-mm-' + i);
    if (c) c.textContent = (f.distance_per_min !== null && f.distance_per_min !== undefined) ? f.distance_per_min : '-';
}

function cmPfDevMin(i, valor) {
    var f = cmPfDev.filas[i];
    if (!f) return;
    var n = cmPfDevNum(valor);
    f.minutos = (n !== null && n > 0) ? n : null;
    f.min_editado = true;
    cmPfDevRecalc(f);
    cmPfDevPintarMin(i);
}

// SoccerLab no exporta los minutos jugados: en entrenos se usa la duracion de la sesion y en partidos
// se propone el tiempo en movimiento, que hay que corregir con los minutos reales de cada jugador.
function cmPfDevTipoCambiado() {
    var tipo = (document.getElementById('cmpfdev-tipo') || {}).value || 'training';
    var nota = document.getElementById('cmpfdev-aviso-partido');
    if (nota) nota.style.display = (tipo === 'match' && cmPfDevEsSoccerlab()) ? 'block' : 'none';
    if (!cmPfDevEsSoccerlab()) return;
    cmPfDev.filas.forEach(function (f, i) {
        if (f.min_editado) return;
        var m = tipo === 'match' ? (f.min_activo || f.min_sesion) : (f.min_sesion || f.min_activo);
        f.minutos = m || null;
        cmPfDevRecalc(f);
        cmPfDevPintarMin(i);
    });
}

// ---------- Avisos del archivo ----------
function cmPfDevAvisosArchivo() {
    var av = [];
    var act = cmPfDev.filas.filter(function (f) { return !f.inactivo; });
    var rapidos = act.filter(function (f) { return f.max_speed_kmh !== null && f.max_speed_kmh > 40; }).length;
    if (rapidos) av.push(rapidos + (rapidos === 1 ? ' jugador con' : ' jugadores con') + ' velocidad máxima por encima de 40 km/h. No es un dato real: el archivo puede traer varias sesiones mezcladas o un fallo del GPS.');
    var durs = act.map(function (f) { return f.duracion_sesion; }).filter(function (d) { return d; });
    if (durs.length) {
        var mx = Math.max.apply(null, durs), mn = Math.min.apply(null, durs);
        if (mx > 150) av.push('La sesión dura ' + Math.round(mx) + ' minutos. Comprueba que el archivo es de una sola sesión y no de varias sumadas.');
        else if (mn > 0 && mx > mn * 1.8) av.push('Los jugadores tienen duraciones muy distintas (de ' + Math.round(mn) + ' a ' + Math.round(mx) + ' minutos). Comprueba que el archivo es de una sola sesión.');
    }
    return av;
}

function cmPfDevPintarAvisos() {
    var av = cmPfDevAvisosArchivo();
    var d = cmPfDev.duplicado;
    if (d) {
        var fd = typeof cmPfFormatFecha === 'function' ? cmPfFormatFecha(d.session_date) : d.session_date;
        av.push('Estos mismos datos ya estan importados en la sesión del ' + fd + ' (' + String(d.title || (d.opponent ? 'vs ' + d.opponent : 'sin titulo')).replace(/</g, '&lt;') + '). Si es el mismo archivo, no lo importes otra vez.');
    }
    cmPfDev.avisos = av;
    var caja = document.getElementById('cmpfdev-avisos');
    if (!caja) return;
    caja.innerHTML = av.length
        ? '<div style="background:#450a0a;border:1px solid #b91c1c;color:#fecaca;border-radius:8px;padding:10px 12px;font-size:12px;margin-bottom:12px"><b>Revisa este archivo antes de importar</b><ul style="margin:6px 0 0 18px;padding:0">' +
            av.map(function (a) { return '<li style="margin-bottom:3px">' + a + '</li>'; }).join('') + '</ul></div>'
        : '';
}

// Sesion del club que ya tiene estos mismos datos (misma distancia en los mismos jugadores)
function cmPfDevSesionRepetida(pares, datos) {
    var cuenta = {};
    (datos || []).forEach(function (d) {
        var td = Math.round(parseFloat(d.total_distance_m));
        if (pares.some(function (p) { return p.pid === d.player_id && p.td === td; })) cuenta[d.session_id] = (cuenta[d.session_id] || 0) + 1;
    });
    var minimo = Math.max(3, Math.ceil(pares.length * 0.6));
    var mejor = null;
    Object.keys(cuenta).forEach(function (sid) {
        if (cuenta[sid] >= minimo && (mejor === null || cuenta[sid] > cuenta[mejor])) mejor = sid;
    });
    return mejor;
}

async function cmPfDevBuscarDuplicado() {
    cmPfDev.duplicado = null;
    try {
        var pares = [];
        cmPfDev.filas.forEach(function (f, i) {
            var p = cmPfDev.asignacion[i];
            if (p && f.total_distance_m !== null && f.total_distance_m > 100) pares.push({ pid: p, td: Math.round(f.total_distance_m) });
        });
        if (pares.length < 3) return;
        var r = await supabaseClient.from('cm_pf_gps_player_data').select('session_id, player_id, total_distance_m')
            .eq('club_id', clubId).eq('segment_name', 'TOTAL').eq('archived', false)
            .in('player_id', pares.map(function (p) { return p.pid; }))
            .in('total_distance_m', pares.map(function (p) { return p.td; }));
        var sid = cmPfDevSesionRepetida(pares, r.data);
        if (!sid) return;
        var s = await supabaseClient.from('cm_pf_gps_sessions').select('id, session_date, title, opponent, archived').eq('id', sid).maybeSingle();
        if (s.data && !s.data.archived) cmPfDev.duplicado = s.data;
    } catch (e) { /* sin comprobacion de duplicados: el importador funciona igual */ }
    cmPfDevPintarAvisos();
}

// ---------- Emparejar jugadores y renderizar vista previa ----------
async function cmPfDevCargarJugadoresYRender() {
    var cont = document.getElementById('cmpfdev-contenido');
    if (cont) cont.innerHTML = '<p style="color:#94a3b8;font-size:13px">Emparejando jugadores...</p>';

    try {
        var pr = await supabaseClient.from('club_players')
            .select('id, name').eq('club_id', clubId).eq('active', true).order('name');
        var sr = await supabaseClient.from('club_player_seasons')
            .select('player_id, shirt_number').eq('club_id', clubId).eq('active', true);
        var dorsalMap = {};
        (sr.data || []).forEach(function (s) {
            if (s.shirt_number !== null && s.shirt_number !== undefined) dorsalMap[s.player_id] = s.shirt_number;
        });
        cmPfDev.jugadores = (pr.data || []).map(function (p) {
            return { id: p.id, name: p.name, dorsal: dorsalMap[p.id] !== undefined ? dorsalMap[p.id] : null };
        });

        var em = cmPfDevEmparejar(cmPfDev.filas, cmPfDev.jugadores, cmPfDevAlias());
        cmPfDev.asignacion = em.asignacion;
        cmPfDev.metodo = em.metodo;
        cmPfDev.duplicado = null;

        cmPfDevRenderPreview();
        cmPfDevBuscarDuplicado();
    } catch (e) {
        if (cont) cont.innerHTML = '<p style="color:#fca5a5;font-size:13px">Error: ' + (e.message || e) + '</p>';
    }
}

function cmPfDevAsignar(i, valor) {
    cmPfDev.asignacion[i] = valor;
    cmPfDev.metodo[i] = valor ? 'manual' : '';
}

function cmPfDevRenderPreview() {
    var cont = document.getElementById('cmpfdev-contenido');
    if (!cont) return;
    var fmt = CMPF_DEV_FORMATOS[cmPfDev.formato] || CMPF_DEV_FORMATOS.dispositivo;

    // Equipo: si el club solo tiene uno, o hay uno elegido en la cabecera, se preselecciona
    var equipos = (typeof cmPfEquipos !== 'undefined' ? cmPfEquipos : []);
    var equipoSel = '';
    if (typeof cmState !== 'undefined' && cmState && cmState.equipoSeleccionado && cmState.equipoSeleccionado.id) equipoSel = cmState.equipoSeleccionado.id;
    else if (equipos.length === 1) equipoSel = equipos[0].id;
    var equiposOpts = '<option value="">-- Equipo --</option>';
    equipos.forEach(function (t) {
        equiposOpts += '<option value="' + t.id + '"' + (t.id === equipoSel ? ' selected' : '') + '>' + t.name + (t.category ? ' (' + t.category + ')' : '') + '</option>';
    });

    var nInactivos = cmPfDev.filas.filter(function (f) { return f.inactivo; }).length;

    var h = '<div class="cmpfdev-marca">Formato detectado: ' + fmt.etiqueta + ' &middot; ' + cmPfDev.filas.length + ' jugadores' +
        (nInactivos ? ' (' + nInactivos + ' sin actividad)' : '') + '</div>';

    // Excel con varias sesiones: se importa una cada vez
    if (cmPfDev.formato === 'soccerlab_xlsx' && cmPfDev.eventos.length > 1) {
        h += '<div class="cmpf-form-group" style="max-width:420px"><label>Sesión del archivo (' + cmPfDev.eventos.length + ')</label><select onchange="cmPfDevUsarEvento(parseInt(this.value))">';
        cmPfDev.eventos.forEach(function (ev, i) {
            h += '<option value="' + i + '"' + (i === cmPfDev.eventoIdx ? ' selected' : '') + '>' + String(ev.nombre).replace(/</g, '&lt;') + '</option>';
        });
        h += '</select><div style="color:#64748b;font-size:11px;margin-top:4px">El archivo trae varias sesiones. Importa una, y vuelve a subirlo para la siguiente.</div></div>';
    }
    h += '<div id="cmpfdev-avisos"></div>';

    h += '<div class="cmpf-form-row-4" style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px">' +
        '<div class="cmpf-form-group"><label>Tipo</label><select id="cmpfdev-tipo" onchange="cmPfDevTipoCambiado()"><option value="training">Entreno</option><option value="match">Partido</option></select></div>' +
        '<div class="cmpf-form-group"><label>Fecha</label><input type="date" id="cmpfdev-fecha" value="' + (cmPfDev.fechaCsv || '') + '"></div>' +
        '<div class="cmpf-form-group"><label>Título</label><input type="text" id="cmpfdev-titulo" value="' + cmPfDev.tituloCsv.replace(/"/g, '&quot;') + '"></div>' +
        '<div class="cmpf-form-group"><label>Rival</label><input type="text" id="cmpfdev-rival"></div>' +
    '</div>' +
    '<div class="cmpf-form-group" style="max-width:280px"><label>Equipo</label><select id="cmpfdev-equipo">' + equiposOpts + '</select></div>';

    // UBIKO es el GPS de los porteros: lo normal es anadirlos a la sesion de ese dia que ya tiene a los de campo
    if (cmPfDev.formato === 'ubiko') {
        h += '<div class="cmpf-form-group" style="max-width:520px"><label>Añadir a la sesión</label><select id="cmpfdev-sesion"><option value="">Cargando sesiones de ese día...</option></select>' +
            '<div style="color:#64748b;font-size:11px;margin-top:4px">Si eliges una sesión existente, los porteros se suman a ella y el título, tipo y rival de arriba no se usan.</div></div>';
    }

    h += '<div id="cmpfdev-aviso-partido" style="display:none;background:#451a03;border:1px solid #b45309;color:#fcd34d;border-radius:8px;padding:10px 12px;font-size:12px;margin:4px 0 8px"><b>Partido:</b> SoccerLab no exporta los minutos jugados. La columna Min propone el tiempo en movimiento, que se queda corto. Escribe los minutos reales de cada jugador (los del acta) antes de importar: con ellos se calculan los m/min y el perfil de partido a 90\'.</div>';

    // Tabla de jugadores
    h += '<table class="cmpfdev-tabla"><thead><tr>' +
        '<th>Archivo</th><th>Jugador del club</th><th>Min</th><th>Dist</th><th>m/min</th><th>Vmax</th><th>Calidad</th>' +
        '</tr></thead><tbody>';

    cmPfDev.filas.forEach(function (f, i) {
        var opts = '<option value="">-- No importar --</option>';
        cmPfDev.jugadores.forEach(function (j) {
            var sel = cmPfDev.asignacion[i] === j.id ? ' selected' : '';
            opts += '<option value="' + j.id + '"' + sel + '>' + (j.dorsal !== null ? j.dorsal + ' - ' : '') + j.name + '</option>';
        });

        var calidad = '<span class="cmpfdev-ok">OK</span>';
        if (f.inactivo) {
            calidad = '<span class="cmpfdev-off" title="Menos de 1 minuto activo: no se importa">Sin actividad</span>';
        } else if (f.distance_per_min !== null && f.distance_per_min > 160) {
            calidad = '<span class="cmpfdev-warn" title="Ritmo fisicamente improbable: revisa si el dispositivo quedo encendido">' + f.distance_per_min + ' m/min</span>';
        } else if (!cmPfDev.asignacion[i]) {
            calidad = '<span class="cmpfdev-warn">Sin emparejar</span>';
        } else if (cmPfDev.metodo[i] === 'aprox') {
            calidad = '<span class="cmpfdev-warn" title="Emparejado por nombre parecido: comprueba que es el jugador correcto. Al importar se recordara.">Revisar</span>';
        }

        h += '<tr' + (f.inactivo ? ' style="opacity:.55"' : '') + '>' +
            '<td>' + (f.dorsal_csv ? f.dorsal_csv + ' - ' : '') + f.nombre_csv + '</td>' +
            '<td><select onchange="cmPfDevAsignar(' + i + ',this.value)">' + opts + '</select></td>' +
            '<td><input type="number" min="0" step="1" id="cmpfdev-min-' + i + '" value="' + (f.minutos !== null && f.minutos !== undefined ? Math.round(f.minutos) : '') + '" onchange="cmPfDevMin(' + i + ',this.value)" title="Minutos del jugador en la sesión. Puedes corregirlos." style="width:58px;background:#1e293b;border:1px solid #334155;color:#e2e8f0;padding:4px 6px;border-radius:5px;font-size:12px"></td>' +
            '<td>' + (f.total_distance_m !== null ? Math.round(f.total_distance_m) + ' m' : '-') + '</td>' +
            '<td id="cmpfdev-mm-' + i + '">' + (f.distance_per_min !== null && f.distance_per_min !== undefined ? f.distance_per_min : '-') + '</td>' +
            '<td>' + (f.max_speed_kmh !== null ? f.max_speed_kmh : '-') + '</td>' +
            '<td>' + calidad + '</td>' +
        '</tr>';
    });
    h += '</tbody></table>';

    if (cmPfDev.actividades.length) h += '<div id="cmpfdev-actividades" style="margin-top:18px"></div>';

    h += '<p style="color:#64748b;font-size:11px;margin-top:10px">' + fmt.nota + '</p>';

    h += '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px">' +
        '<button class="cmpf-btn cmpf-btn-secondary cmpf-btn-sm" onclick="cmPfDevCerrar()">Cancelar</button>' +
        '<button class="cmpf-btn cmpf-btn-success cmpf-btn-sm" id="cmpfdev-btn-guardar" onclick="cmPfDevGuardar()">Importar sesión</button>' +
    '</div>';

    cont.innerHTML = h;
    cmPfDevPintarAvisos();
    cmPfDevTipoCambiado();

    if (cmPfDev.formato === 'ubiko') {
        var fe = document.getElementById('cmpfdev-fecha');
        if (fe) fe.onchange = cmPfDevCargarSesionesDia;
        cmPfDevCargarSesionesDia();
    }

    // Excel del dispositivo: ejercicios (una hoja cada uno) con su vinculo al banco
    if (cmPfDev.actividades.length) {
        var fe2 = document.getElementById('cmpfdev-fecha');
        if (fe2) fe2.onchange = cmPfDevActCargar;
        cmPfDevActCargar();
    }
}

// Sesiones GPS que ya existen en la fecha elegida (para sumar los porteros a la de los jugadores de campo)
async function cmPfDevCargarSesionesDia() {
    var sel = document.getElementById('cmpfdev-sesion');
    if (!sel) return;
    var fecha = (document.getElementById('cmpfdev-fecha') || {}).value;
    cmPfDev.sesionesDia = [];
    if (fecha) {
        try {
            var r = await supabaseClient.from('cm_pf_gps_sessions').select('id, session_type, title, opponent, source')
                .eq('club_id', clubId).eq('session_date', fecha).or('archived.is.null,archived.eq.false').order('created_at');
            cmPfDev.sesionesDia = r.data || [];
        } catch (e) { cmPfDev.sesionesDia = []; }
    }
    sel = document.getElementById('cmpfdev-sesion');
    if (!sel) return;
    var o = '';
    cmPfDev.sesionesDia.forEach(function (s) {
        var nombre = (s.session_type === 'match' ? 'Partido' : 'Entreno') + ' - ' + (s.title || (s.opponent ? 'vs ' + s.opponent : 'sin titulo'));
        o += '<option value="' + s.id + '">' + nombre.replace(/</g, '&lt;') + '</option>';
    });
    o += '<option value="">' + (cmPfDev.sesionesDia.length ? 'Crear una sesion nueva' : 'No hay sesion ese dia: se creara una nueva') + '</option>';
    sel.innerHTML = o;
    // Por defecto, la que no sea de UBIKO (la de los jugadores de campo); si no, la primera
    var pref = cmPfDev.sesionesDia.filter(function (s) { return s.source !== 'ubiko_csv'; })[0] || cmPfDev.sesionesDia[0];
    sel.value = pref ? pref.id : '';
}

// ---------- Ejercicios de la sesion: hojas del Excel del dispositivo ----------
function cmPfDevEsc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Clave de un jugador del archivo (dorsal + nombre): une las filas de cada hoja con las de "Global"
function cmPfDevActClave(f) {
    var d = parseInt(f.dorsal_csv);
    return (isNaN(d) ? '' : d) + '|' + cmPfDevNorm(f.nombre_csv);
}

var CMPF_DEV_ACT_VACIAS = { DEL: 1, LOS: 1, LAS: 1, CON: 1, POR: 1, PARA: 1, UNA: 1, UNO: 1, QUE: 1, SIN: 1 };
function cmPfDevActTokens(s) {
    return cmPfDevNorm(s).split(' ').filter(function (t) { return t.length >= 3 && !CMPF_DEV_ACT_VACIAS[t]; });
}

// Parecido entre el nombre de la hoja y el de un ejercicio: 100 = igual, 50 = uno contiene al otro,
// y si no, el numero de palabras en comun ("pase" y "pases" cuentan como la misma)
function cmPfDevActPuntos(hoja, nombre) {
    var a = cmPfDevNorm(hoja), b = cmPfDevNorm(nombre);
    if (!a || !b) return 0;
    if (a === b) return 100;
    if (a.length >= 4 && b.length >= 4 && (a.indexOf(b) !== -1 || b.indexOf(a) !== -1)) return 50;
    var ta = cmPfDevActTokens(hoja), tb = cmPfDevActTokens(nombre), n = 0;
    ta.forEach(function (x) {
        var hay = tb.some(function (y) {
            if (x === y) return true;
            if (Math.min(x.length, y.length) >= 4 && (x.indexOf(y) === 0 || y.indexOf(x) === 0)) return true;
            return cmPfDevTokenIgual(x, y);
        });
        if (hay) n++;
    });
    return n;
}

// El ejercicio mas parecido de una lista [{ref, nombre}], solo si es el unico mejor y llega al minimo
function cmPfDevActMejor(hoja, lista, minimo) {
    var mejor = 0, cands = [];
    (lista || []).forEach(function (e) {
        var p = cmPfDevActPuntos(hoja, e.nombre);
        if (p > mejor) { mejor = p; cands = [e]; }
        else if (p === mejor && p > 0) cands.push(e);
    });
    if (mejor >= minimo && cands.length === 1) return { ej: cands[0], puntos: mejor };
    return null;
}

// Propone el ejercicio de cada hoja: 1) el vinculo usado en otra importacion, 2) la sesion planificada
// de ese dia, 3) el banco (solo si el nombre coincide bien). Lo elegido a mano no se toca.
function cmPfDevActProponer() {
    var rec = cmPfDev.actRecordados || {};
    cmPfDev.actividades.forEach(function (a) {
        if (a.metodo === 'manual') return;
        a.ref = ''; a.nombre = ''; a.metodo = '';
        var r = rec[cmPfDevNorm(a.hoja)];
        if (r && r.ref) { a.ref = r.ref; a.nombre = r.nombre; a.metodo = 'recordado'; return; }
        var m = cmPfDevActMejor(a.hoja, cmPfDev.planEj, 1);
        if (m) { a.ref = m.ej.ref; a.nombre = m.ej.nombre; a.metodo = m.puntos >= 50 ? 'plan' : 'aprox'; return; }
        m = cmPfDevActMejor(a.hoja, cmPfDev.banco, 2);
        if (m) { a.ref = m.ej.ref; a.nombre = m.ej.nombre; a.metodo = m.puntos >= 100 ? 'banco' : 'aprox'; }
    });
}

// Carga la sesion planificada del dia (solo lectura), el banco y los vinculos de otras importaciones
async function cmPfDevActCargar() {
    if (!cmPfDev.actividades.length) return;
    var turno = ++cmPfDev.actTurno;
    cmPfDev.actCargando = true;
    cmPfDevActPintar();

    var fecha = (document.getElementById('cmpfdev-fecha') || {}).value || cmPfDev.fechaCsv;
    var plan = [], planNombre = '';
    try {
        if (fecha) {
            var r = await supabaseClient.from('training_sessions')
                .select('id, name, warm_up, main_part, cool_down')
                .eq('club_id', clubId).eq('session_date', fecha)
                .order('created_at', { ascending: false }).limit(1);
            var ts = (r.data && r.data[0]) || null;
            if (ts) {
                planNombre = ts.name || '';
                var vistos = {};
                ['warm_up', 'main_part', 'cool_down'].forEach(function (sec) {
                    (Array.isArray(ts[sec]) ? ts[sec] : []).forEach(function (ej) {
                        if (!ej || ej.id === undefined || ej.id === null) return;
                        var ref = String(ej.id);
                        if (vistos[ref]) return;
                        vistos[ref] = true;
                        plan.push({ ref: ref, nombre: ej.titulo || 'Ejercicio' });
                    });
                });
            }
        }
    } catch (e) { console.warn('[PrepFisica] No se pudo leer la sesión planificada', e); }

    var banco = cmPfDev.banco;
    if (!banco) {
        try {
            var filtros = ['club_id.eq.' + clubId];
            if (typeof usuario !== 'undefined' && usuario && usuario.id) filtros.push('coach_id.eq.' + String(usuario.id));
            var rb = await supabaseClient.from('custom_exercises').select('id, name').or(filtros.join(',')).order('name');
            if (rb.error) throw rb.error;
            banco = (rb.data || []).map(function (e) { return { ref: String(e.id), nombre: e.name || 'Ejercicio' }; });
        } catch (e) { console.warn('[PrepFisica] No se pudo leer el banco de ejercicios', e); banco = null; }
    }

    var recordados = cmPfDev.actRecordados;
    if (!recordados) {
        recordados = {};
        try {
            var claves = cmPfDev.actividades.map(function (a) { return cmPfDevNorm(a.hoja); }).filter(function (k) { return k; });
            if (claves.length) {
                var rr = await supabaseClient.from('cm_pf_gps_player_data')
                    .select('activity_ref, extra_metrics')
                    .eq('club_id', clubId).not('activity_ref', 'is', null)
                    .in('extra_metrics->>gps_sheet', claves).limit(1000);
                (rr.data || []).forEach(function (d) {
                    var em = d.extra_metrics || {};
                    if (em.gps_sheet && d.activity_ref) recordados[em.gps_sheet] = { ref: String(d.activity_ref), nombre: em.activity_name || '' };
                });
            }
        } catch (e) { /* sin vinculos recordados: se propone por nombre */ }
    }

    if (turno !== cmPfDev.actTurno) return;       // se ha cambiado la fecha o el archivo mientras cargaba
    cmPfDev.planEj = plan;
    cmPfDev.planNombre = planNombre;
    if (banco) cmPfDev.banco = banco;
    // El nombre bueno de un vinculo recordado es el que tenga hoy el ejercicio
    var nombres = {};
    (banco || []).forEach(function (e) { nombres[e.ref] = e.nombre; });
    plan.forEach(function (e) { nombres[e.ref] = e.nombre; });
    Object.keys(recordados).forEach(function (k) {
        if (nombres[recordados[k].ref]) recordados[k].nombre = nombres[recordados[k].ref];
        if (!recordados[k].nombre) delete recordados[k];
    });
    cmPfDev.actRecordados = recordados;
    cmPfDev.actCargando = false;
    cmPfDevActProponer();
    cmPfDevActPintar();
}

function cmPfDevActElegir(i, ref) {
    var a = cmPfDev.actividades[i];
    if (!a) return;
    var nombre = '';
    (cmPfDev.planEj || []).concat(cmPfDev.banco || []).forEach(function (e) { if (!nombre && e.ref === ref) nombre = e.nombre; });
    if (ref && !nombre && a.ref === ref) nombre = a.nombre;
    a.ref = ref || '';
    a.nombre = ref ? nombre : '';
    a.metodo = 'manual';
    cmPfDevActPintar();
}

function cmPfDevActIncluir(i, si) {
    var a = cmPfDev.actividades[i];
    if (!a) return;
    a.incluir = !!si;
    cmPfDevActPintar();
}

// Media de un dato entre los jugadores que hicieron el ejercicio
function cmPfDevActMedia(filas, campo) {
    var v = filas.map(function (f) { return f[campo]; }).filter(function (x) { return x !== null && x !== undefined && x > 0; });
    if (!v.length) return null;
    return v.reduce(function (s, x) { return s + x; }, 0) / v.length;
}

function cmPfDevActPintar() {
    var caja = document.getElementById('cmpfdev-actividades');
    if (!caja) return;
    var acts = cmPfDev.actividades;
    if (!acts.length) { caja.innerHTML = ''; return; }

    var h = '<div style="color:#e2e8f0;font-size:14px;font-weight:700">Ejercicios de la sesión (' + acts.length + ')</div>' +
        '<p style="color:#94a3b8;font-size:12px;margin:4px 0 0">Cada hoja del Excel es un ejercicio. La hoja "' + cmPfDevEsc(cmPfDev.hojaTotal) + '" es el total de la sesión (la tabla de arriba). ' +
        'Comprueba que cada hoja apunta al ejercicio correcto de tu banco: así sus datos van a la ficha GPS de ese ejercicio.</p>';

    if (cmPfDev.actCargando) {
        caja.innerHTML = h + '<p style="color:#94a3b8;font-size:12px;margin-top:8px">Buscando la sesión planificada de ese día y el banco de ejercicios...</p>';
        return;
    }

    h += '<p style="color:#64748b;font-size:11px;margin:4px 0 0">' +
        (cmPfDev.planEj.length ? 'Sesión planificada ese día: <b style="color:#cbd5e1">' + cmPfDevEsc(cmPfDev.planNombre || 'sin nombre') + '</b> (' + cmPfDev.planEj.length + ' ejercicios).'
            : 'No hay sesion planificada en el HUB para ese dia: elige cada ejercicio en el banco.') + '</p>';

    var enPlan = {}, enBanco = {};
    cmPfDev.planEj.forEach(function (e) { enPlan[e.ref] = true; });
    (cmPfDev.banco || []).forEach(function (e) { enBanco[e.ref] = true; });

    h += '<table class="cmpfdev-tabla"><thead><tr><th></th><th>Hoja del Excel</th><th>Ejercicio del banco</th><th>Jug.</th><th>Min</th><th>Dist. media</th><th>Estado</th></tr></thead><tbody>';
    var sumaMedias = 0;
    acts.forEach(function (a, i) {
        var opts = '<option value="">-- Sin vincular (se guarda con el nombre de la hoja) --</option>';
        if (a.ref && !enPlan[a.ref] && !enBanco[a.ref]) opts += '<option value="' + cmPfDevEsc(a.ref) + '" selected>' + cmPfDevEsc(a.nombre) + '</option>';
        if (cmPfDev.planEj.length) {
            opts += '<optgroup label="Sesión planificada de ese día">';
            cmPfDev.planEj.forEach(function (e) {
                opts += '<option value="' + cmPfDevEsc(e.ref) + '"' + (a.ref === e.ref ? ' selected' : '') + '>' + cmPfDevEsc(e.nombre) + '</option>';
            });
            opts += '</optgroup>';
        }
        var resto = (cmPfDev.banco || []).filter(function (e) { return !enPlan[e.ref]; });
        if (resto.length) {
            opts += '<optgroup label="Banco de ejercicios">';
            resto.forEach(function (e) {
                opts += '<option value="' + cmPfDevEsc(e.ref) + '"' + (a.ref === e.ref ? ' selected' : '') + '>' + cmPfDevEsc(e.nombre) + '</option>';
            });
            opts += '</optgroup>';
        }

        var estado;
        if (!a.incluir) estado = '<span class="cmpfdev-off">No se importa</span>';
        else if (!a.ref) estado = '<span class="cmpfdev-warn" title="Sin vincular al banco: se guarda en la sesión, pero sus datos no van a ninguna ficha de ejercicio">Sin vincular</span>';
        else if (a.metodo === 'aprox') estado = '<span class="cmpfdev-warn" title="Propuesto por nombre parecido: comprueba que es el ejercicio correcto">Revisar</span>';
        else if (a.metodo === 'recordado') estado = '<span class="cmpfdev-ok" title="Es el ejercicio que elegiste para esta hoja en otra importación">Recordado</span>';
        else estado = '<span class="cmpfdev-ok">Vinculado</span>';

        var hechos = a.filas.filter(function (f) { return f.total_distance_m !== null && f.total_distance_m > 0; });
        var mDist = cmPfDevActMedia(hechos, 'total_distance_m'), mMin = cmPfDevActMedia(hechos, 'minutos');
        if (a.incluir && mDist) sumaMedias += mDist;

        h += '<tr' + (a.incluir ? '' : ' style="opacity:.55"') + '>' +
            '<td><input type="checkbox"' + (a.incluir ? ' checked' : '') + ' onchange="cmPfDevActIncluir(' + i + ',this.checked)" title="Importar este ejercicio"></td>' +
            '<td>' + cmPfDevEsc(a.hoja) + '</td>' +
            '<td><select style="max-width:300px" onchange="cmPfDevActElegir(' + i + ',this.value)"' + (a.incluir ? '' : ' disabled') + '>' + opts + '</select></td>' +
            '<td>' + hechos.length + '</td>' +
            '<td>' + (mMin ? (Math.round(mMin * 10) / 10) + "'" : '-') + '</td>' +
            '<td>' + (mDist ? Math.round(mDist) + ' m' : '-') + '</td>' +
            '<td>' + estado + '</td>' +
        '</tr>';
    });
    h += '</tbody></table>';

    // Comprobacion: los ejercicios, sumados, deberian dar el total de la sesion
    var mTotal = cmPfDevActMedia(cmPfDev.filas, 'total_distance_m');
    if (mTotal && sumaMedias) {
        var pct = Math.round(sumaMedias / mTotal * 100);
        h += '<p style="color:#64748b;font-size:11px;margin-top:8px">Comprobación: los ejercicios marcados suman ' + Math.round(sumaMedias) + ' m de media por jugador, el ' + pct + ' % de los ' + Math.round(mTotal) + ' m de la sesión.</p>';
    }
    caja.innerHTML = h;
}

// Guarda cada hoja de ejercicio como un segmento de la sesion. Si el ejercicio ya estaba en la sesion
// (mismo nombre de segmento), no se repite. Devuelve {ejercicios, filas, yaEstaban, sinVincular}.
async function cmPfDevActGuardar(sid) {
    var out = { ejercicios: 0, filas: 0, yaEstaban: 0, sinVincular: 0 };
    var acts = cmPfDev.actividades.filter(function (a) { return a.incluir; });
    if (!acts.length) return out;

    // Jugador del club de cada fila del archivo (el emparejamiento hecho en la tabla de la sesion)
    var pidDe = {};
    cmPfDev.filas.forEach(function (f, i) {
        if (cmPfDev.asignacion[i]) pidDe[cmPfDevActClave(f)] = cmPfDev.asignacion[i];
    });

    var ex = await supabaseClient.from('cm_pf_gps_player_data').select('segment_name')
        .eq('session_id', sid).eq('archived', false).neq('segment_name', 'TOTAL');
    if (ex.error) throw ex.error;
    var yaHay = {};
    (ex.data || []).forEach(function (r) { yaHay[r.segment_name] = true; });

    var usados = {}, rows = [];
    acts.forEach(function (a) {
        var base = (a.ref && a.nombre) ? a.nombre : a.hoja;
        if (cmPfDevNorm(base) === 'TOTAL') base = base + ' (ejercicio)';
        // Si dos hojas apuntan al mismo ejercicio (se hizo dos veces), la segunda lleva (2)
        var seg = base, n = 2;
        while (usados[seg]) { seg = base + ' (' + n + ')'; n++; }
        usados[seg] = true;
        if (yaHay[seg]) { out.yaEstaban++; return; }

        var antes = rows.length;
        a.filas.forEach(function (f) {
            var pid = pidDe[cmPfDevActClave(f)];
            if (!pid) return;
            if (!(f.total_distance_m > 0) || !f.minutos) return;      // no hizo este ejercicio
            var row = cmPfDevFilaBD(f, pid, sid);
            row.segment_name = seg;
            row.activity_ref = a.ref || null;
            row.extra_metrics.duration_exact_min = Math.round(f.minutos * 100) / 100;
            row.extra_metrics.activity_name = base;
            row.extra_metrics.gps_sheet = cmPfDevNorm(a.hoja);
            rows.push(row);
        });
        if (rows.length > antes) {
            out.ejercicios++;
            if (!a.ref) out.sinVincular++;
        }
    });

    if (rows.length) {
        var res = await supabaseClient.from('cm_pf_gps_player_data').upsert(rows, { onConflict: 'session_id,player_id,segment_name' });
        if (res.error) throw res.error;
        out.filas = rows.length;
    }
    return out;
}

// ---------- Fila de la tabla cm_pf_gps_player_data a partir de una fila normalizada ----------
function cmPfDevFilaBD(f, pid, sid) {
    var ent = function (v) { return (v !== null && v !== undefined) ? Math.round(v) : null; };
    var extra = { distance_per_min: f.distance_per_min };
    Object.keys(f.extra || {}).forEach(function (k) { extra[k] = f.extra[k]; });
    var marca = (CMPF_DEV_FORMATOS[cmPfDev.formato] || {}).marca || cmPfDev.formato;
    if (marca && marca !== 'dispositivo') extra.gps_brand = marca;
    return {
        club_id: clubId, session_id: sid, player_id: pid, segment_name: 'TOTAL', archived: false, archived_at: null,
        total_distance_m: ent(f.total_distance_m),
        hsr_distance_m: ent(f.hsr_distance_m),
        sprint_distance_m: ent(f.sprint_distance_m),
        max_speed_kmh: f.max_speed_kmh,
        sprint_count: ent(f.sprint_count),
        accel_count: ent(f.accel_count),
        decel_count: ent(f.decel_count),
        player_load: f.player_load,
        hr_avg: ent(f.hr_avg),
        hr_max: ent(f.hr_max),
        duration_min: ent(f.minutos),
        z1_distance_m: f.z1_distance_m, z2_distance_m: f.z2_distance_m,
        z3_distance_m: f.z3_distance_m, z4_distance_m: f.z4_distance_m,
        z5_distance_m: f.z5_distance_m,
        extra_metrics: extra,
        notes: null
    };
}

// ---------- Recordar el emparejamiento nombre-del-CSV -> jugador para la proxima vez ----------
async function cmPfDevGuardarAlias() {
    try {
        if (typeof cmPfGpsConfig === 'undefined' || !cmPfGpsConfig) return;
        var alias = {};
        var previos = cmPfGpsConfig.import_aliases || {};
        Object.keys(previos).forEach(function (k) { alias[k] = previos[k]; });
        var cambios = 0;
        cmPfDev.filas.forEach(function (f, i) {
            var pid = cmPfDev.asignacion[i];
            var k = cmPfDevNorm(f.nombre_csv);
            if (!pid || !k) return;
            if (alias[k] !== pid) { alias[k] = pid; cambios++; }
        });
        if (!cambios) return;
        var r = await supabaseClient.from('cm_pf_gps_config')
            .update({ import_aliases: alias, updated_at: new Date().toISOString() }).eq('club_id', clubId);
        if (!r.error) cmPfGpsConfig.import_aliases = alias;
    } catch (e) { console.warn('[PrepFisica] No se pudo recordar el emparejamiento', e); }
}

// ---------- Guardar ----------
async function cmPfDevGuardar() {
    var fecha = (document.getElementById('cmpfdev-fecha') || {}).value;
    if (!fecha) { showToast('Indica la fecha'); return; }
    var tipo = (document.getElementById('cmpfdev-tipo') || {}).value || 'training';
    var titulo = ((document.getElementById('cmpfdev-titulo') || {}).value || '').trim();
    var rival = ((document.getElementById('cmpfdev-rival') || {}).value || '').trim();
    var tid = (document.getElementById('cmpfdev-equipo') || {}).value || null;
    var fmt = CMPF_DEV_FORMATOS[cmPfDev.formato] || CMPF_DEV_FORMATOS.dispositivo;

    var seleccionadas = cmPfDev.filas.filter(function (f, i) { return cmPfDev.asignacion[i]; });
    if (seleccionadas.length === 0) { showToast('No hay ningún jugador emparejado'); return; }

    // Un jugador del club no puede recibir dos filas del CSV
    var visto = {}, repetido = null;
    cmPfDev.filas.forEach(function (f, i) {
        var p = cmPfDev.asignacion[i];
        if (!p) return;
        if (visto[p]) repetido = f.nombre_csv;
        visto[p] = true;
    });
    if (repetido) { showToast('Hay un jugador del club asignado a dos filas del archivo (' + repetido + ')', 'error'); return; }

    // Avisos del archivo: hay que confirmarlos
    if (cmPfDev.avisos && cmPfDev.avisos.length) {
        var txtAv = cmPfDev.avisos.map(function (a) { return '- ' + a.replace(/&lt;/g, '<'); }).join('\n\n');
        if (!confirm('Este archivo tiene avisos:\n\n' + txtAv + '\n\n¿Importarlo de todas formas?')) return;
    }
    // Partido de SoccerLab sin tocar los minutos: se avisa, porque el perfil de partido depende de ellos
    if (tipo === 'match' && cmPfDevEsSoccerlab()) {
        var tocados = cmPfDev.filas.some(function (f, i) { return cmPfDev.asignacion[i] && f.min_editado; });
        if (!tocados && !confirm('No has cambiado los minutos de ningún jugador.\n\nSoccerLab no exporta los minutos jugados: lo que hay ahora es el tiempo en movimiento, que se queda corto.\n\n¿Importar el partido así?')) return;
    }

    // Ejercicios del Excel sin vincular al banco: se avisa, porque sus datos no iran a ninguna ficha
    var actsSel = cmPfDev.actividades.filter(function (a) { return a.incluir; });
    var actsSueltas = actsSel.filter(function (a) { return !a.ref; });
    if (actsSueltas.length && !confirm('Hay ' + actsSueltas.length + (actsSueltas.length === 1 ? ' ejercicio sin vincular' : ' ejercicios sin vincular') + ' al banco:\n\n' +
        actsSueltas.map(function (a) { return '- ' + a.hoja; }).join('\n') +
        '\n\nSe guardaran en la sesión con el nombre de la hoja, pero sus datos no iran a ninguna ficha de ejercicio.\n\n¿Importar así?')) return;

    var btn = document.getElementById('cmpfdev-btn-guardar');
    if (btn) { btn.disabled = true; btn.textContent = 'Importando...'; }

    try {
        // Reutilizar sesion existente (misma fecha+tipo+titulo) o crearla
        // (una sesion eliminada/archivada no se reutiliza: se crea una nueva limpia)
        var sesionElegida = (document.getElementById('cmpfdev-sesion') || {}).value || '';
        var sr = { data: null };
        if (sesionElegida) {
            sr = { data: { id: sesionElegida } };
        } else {
            var q = supabaseClient.from('cm_pf_gps_sessions').select('id')
                .eq('club_id', clubId).eq('session_date', fecha).eq('session_type', tipo);
            q = titulo ? q.eq('title', titulo) : q.is('title', null);
            sr = await q.or('archived.is.null,archived.eq.false').limit(1).maybeSingle();
        }
        var sid;
        var durMax = 0;
        cmPfDev.filas.forEach(function (f) {
            var d = f.duracion_sesion || f.minutos;
            if (d && d > durMax) durMax = d;
        });
        if (sr.data) {
            sid = sr.data.id;
        } else {
            var ins = await supabaseClient.from('cm_pf_gps_sessions').insert({
                club_id: clubId, session_date: fecha, session_type: tipo,
                title: titulo || null, opponent: rival || null, team_id: tid,
                duration_min: durMax ? Math.round(durMax) : null, source: fmt.source,
                import_file_name: cmPfDev.archivo || null
            }).select('id').single();
            if (ins.error) throw ins.error;
            sid = ins.data.id;
        }

        // Evitar duplicados: jugadores que ya tienen TOTAL en esta sesion
        var ex = await supabaseClient.from('cm_pf_gps_player_data').select('player_id')
            .eq('session_id', sid).eq('segment_name', 'TOTAL').eq('archived', false);
        var yaExisten = {};
        (ex.data || []).forEach(function (r) { yaExisten[r.player_id] = true; });

        var rows = [], saltados = 0;
        cmPfDev.filas.forEach(function (f, i) {
            var pid = cmPfDev.asignacion[i];
            if (!pid) return;
            if (yaExisten[pid]) { saltados++; return; }
            rows.push(cmPfDevFilaBD(f, pid, sid));
        });

        if (rows.length === 0 && !actsSel.length) {
            showToast(saltados > 0 ? 'Todos los jugadores ya estaban importados en esta sesion' : 'Nada que importar');
            if (btn) { btn.disabled = false; btn.textContent = 'Importar sesión'; }
            return;
        }

        // upsert: si el jugador tenia un registro archivado (borrado) en esta sesion, se sustituye por el nuevo
        if (rows.length) {
            var res = await supabaseClient.from('cm_pf_gps_player_data').upsert(rows, { onConflict: 'session_id,player_id,segment_name' });
            if (res.error) throw res.error;
        }

        // Ejercicios del Excel del dispositivo: un segmento por hoja
        var ra = await cmPfDevActGuardar(sid);

        await cmPfDevGuardarAlias();

        var msg = rows.length + ' jugadores importados' + (saltados > 0 ? ' (' + saltados + ' ya existian)' : '');
        if (actsSel.length) {
            msg += ' · ' + ra.ejercicios + (ra.ejercicios === 1 ? ' ejercicio anadido' : ' ejercicios anadidos');
            if (ra.yaEstaban) msg += ' (' + ra.yaEstaban + ' ya estaban)';
            if (ra.sinVincular) msg += ' · ' + ra.sinVincular + ' sin vincular';
        }
        showToast(msg);
        cmPfDevCerrar();
        if (typeof cmPfCargarSesiones === 'function') cmPfCargarSesiones();
        if (typeof cmPfSes2SincronizarMinutos === 'function') cmPfSes2SincronizarMinutos(sid, true);
    } catch (e) {
        showToast('Error importando: ' + (e.message || e), 'error');
        if (btn) { btn.disabled = false; btn.textContent = 'Importar sesión'; }
    }
}

console.log('[PrepFisica] cm-prepfisica-gps.js v5 cargado (importador multimarca: dispositivo CSV/Excel con ejercicios + SoccerLab CSV/Excel + UBIKO)');
