// =====================================================================
// Pizarra · La sala de vídeo
// Se elige dónde se va a enseñar la jugada (proyector, WhatsApp, redes…)
// y una pantalla enseña cómo va a quedar, con el encuadre real, antes de
// crear nada. El vídeo se crea ahí mismo y la pantalla pasa a reproducirlo.
// "Acercar a la jugada" recorta el campo a la zona donde pasa todo, para
// que en vertical no quede un campo diminuto entre dos franjas.
// Se carga después de ejercicios.js y sustituye a la ventana de descarga.
// =====================================================================
var EJ_SALA_DESTINOS = [
    { k: 'proyector', n: 'Proyector o tele', d: 'Para la charla, en pantalla grande.', w: 1920, h: 1080, bps: 8e6, suf: '' },
    { k: 'whatsapp', n: 'WhatsApp', d: 'Al grupo del equipo. Pesa menos y llega antes.', w: 1280, h: 720, bps: 4e6, suf: '-whatsapp' },
    { k: 'redes', n: 'Reels, TikTok y Shorts', d: 'Vertical a pantalla completa. También historias.', w: 1080, h: 1920, bps: 8e6, suf: '-vertical', segura: true },
    { k: 'estado', n: 'Estado de WhatsApp', d: 'Vertical y ligero. Los estados admiten hasta 90 segundos.', w: 720, h: 1280, bps: 4e6, suf: '-estado', tope: 90 },
    { k: 'instagram', n: 'Publicación de Instagram', d: 'El formato alto del muro, 4:5.', w: 1080, h: 1350, bps: 7e6, suf: '-instagram' },
    { k: 'cuadrado', n: 'Cuadrado', d: 'Para X, LinkedIn y Facebook. No se recorta en ningún muro.', w: 1080, h: 1080, bps: 6e6, suf: '-cuadrado' }
];
var ejSala = { fotos: [], tic: null, paso: 0, destino: 'proyector', encuadre: 'campo', hecho: {}, urls: {}, pct: null, error: null, zonas: null };

function ejSalaDestino(k) { return EJ_SALA_DESTINOS.find(function (d) { return d.k === (k || ejSala.destino); }) || EJ_SALA_DESTINOS[0]; }
function ejSalaSinMovimiento() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
function ejSalaDuracion() {
    var segs = ejP.frames.length - 1;
    return 0.5 + Math.max(2 / EJ_VIDEO_FPS, segs * (ejP.playSpeed * 1.2 / 1000)) + 0.8;
}
function ejSalaComa(n, dec) { return n.toFixed(dec === undefined ? 1 : dec).replace('.', ','); }

// ---- Encuadres: todo el campo, lo que hay en pantalla (si hay zoom) y la zona de la jugada ----
function ejSalaZonas() {
    var W = ejP.svgW, H = ejP.svgH;
    var z = { campo: { x: 0, y: 0, w: W, h: H }, pantalla: null, jugada: null };
    var svg = document.getElementById('ej-svg');
    var vb = svg ? (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number) : [];
    if (vb.length === 4 && vb[2] > 0 && vb[3] > 0 && (vb[2] < W - 1 || vb[3] < H - 1)) z.pantalla = { x: vb[0], y: vb[1], w: vb[2], h: vb[3] };
    // Caja de todo lo que aparece en algún fotograma
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    var pt = function (x, y, m) {
        if (typeof x !== 'number' || typeof y !== 'number' || isNaN(x) || isNaN(y)) return;
        if (x - m < x0) x0 = x - m; if (y - m < y0) y0 = y - m; if (x + m > x1) x1 = x + m; if (y + m > y1) y1 = y + m;
    };
    ejP.frames.forEach(function (f) {
        (f.players || []).forEach(function (p) { pt(p.x, p.y, 34); });
        (f.equipment || []).forEach(function (e) { pt(e.x, e.y, 34); });
    });
    [['lines', 'line'], ['shapes', 'shape'], ['texts', 'text']].forEach(function (t) {
        (ejP[t[0]] || []).forEach(function (o) {
            try { ejObjPuntos({ type: t[1], obj: o }).forEach(function (p) { pt(p.x, p.y, 16); }); } catch (e) { /* objeto sin puntos */ }
        });
    });
    if (x0 !== Infinity) {
        x0 = Math.max(0, x0 - 14); y0 = Math.max(0, y0 - 14); x1 = Math.min(W, x1 + 14); y1 = Math.min(H, y1 + 14);
        if (x1 - x0 > 40 && y1 - y0 > 40) z.jugada = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    }
    return z;
}
// El recorte que se usa para un destino: la zona elegida, ensanchada hasta la forma del vídeo si cabe en el campo
function ejSalaRecorte(dest, encuadre) {
    var z = ejSala.zonas || ejSalaZonas();
    var base = z[encuadre] || z.campo;
    if (encuadre !== 'jugada') return base;
    var W = ejP.svgW, H = ejP.svgH, a = dest.w / dest.h;
    var w = base.w, h = base.h;
    if (w / h < a) w = h * a; else h = w / a;
    if (w > W) { w = W; h = Math.min(H, Math.max(base.h, w / a)); }
    if (h > H) { h = H; w = Math.min(W, Math.max(base.w, h * a)); }
    var cx = base.x + base.w / 2, cy = base.y + base.h / 2;
    var x = Math.max(0, Math.min(W - w, cx - w / 2)), y = Math.max(0, Math.min(H - h, cy - h / 2));
    return { x: x, y: y, w: w, h: h };
}
// ¿Merece la pena ofrecer "acercar"? Solo si la jugada no ocupa ya casi todo el campo
function ejSalaAcercarSirve() {
    var z = ejSala.zonas;
    return !!(z && z.jugada && (z.jugada.w < ejP.svgW * 0.82 || z.jugada.h < ejP.svgH * 0.82));
}

// ---- Una imagen de cada fotograma, con el campo entero y sin tocar la pizarra ----
async function ejSalaCapturar() {
    var estado = null, fotos = [];
    try {
        if (ejP.isPlaying) ejFrameStop();
        ejFrameSaveCurrent();
        await ejPrecargarFotosJugadores();
        estado = { frame: ejP.currentFrame, sel: ejP.selectedId, tipo: ejP.selectedType, multi: ejP.multiSel, exp: ejP._exporting };
        ejP.selectedId = null; ejP.multiSel = []; ejP._exporting = true; ejP._animDom = null; ejP._giros = null;
        var svg = document.getElementById('ej-svg');
        var total = ejP.frames.length;
        var indices = [];
        if (total <= 16) { for (var i = 0; i < total; i++) indices.push(i); }
        else { for (var k = 0; k < 16; k++) indices.push(Math.round(k * (total - 1) / 15)); }
        for (var n = 0; n < indices.length; n++) {
            ejFrameRestore(ejP.frames[indices[n]]);
            ejRenderSVG();
            var copia = svg.cloneNode(true);
            copia.setAttribute('viewBox', '0 0 ' + ejP.svgW + ' ' + ejP.svgH);
            copia.setAttribute('width', ejP.svgW); copia.setAttribute('height', ejP.svgH);
            copia.removeAttribute('style');
            fotos.push({ n: indices[n] + 1, src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(copia)) });
        }
    } finally {
        ejP._giros = null;
        if (estado) {
            ejP._exporting = estado.exp || false;
            ejP.currentFrame = Math.min(estado.frame, ejP.frames.length - 1);
            ejFrameRestore(ejP.frames[ejP.currentFrame]);
            ejP.selectedId = estado.sel; ejP.selectedType = estado.tipo; ejP.multiSel = estado.multi || [];
            ejRenderSVG(); ejRenderTimeline();
        }
    }
    return fotos;
}

// ---- Crear el MP4. Es ejVideoCrear con dos añadidos: el recorte del campo y la calidad según el destino ----
async function ejSalaCrear(f, recorte, alAvanzar) {
    var estado = null, salida = null, blob = null;
    try {
        var M = await ejVideoLib();
        if (typeof VideoEncoder === 'undefined' || !(await M.canEncodeVideo('avc', { width: f.w, height: f.h }))) {
            throw new Error('Este navegador no puede crear el vídeo. Prueba con Chrome o Edge actualizados.');
        }
        if (ejP.isPlaying) ejFrameStop();
        ejFrameSaveCurrent();
        await ejPrecargarFotosJugadores();
        estado = { frame: ejP.currentFrame, sel: ejP.selectedId, tipo: ejP.selectedType, multi: ejP.multiSel, exp: ejP._exporting };
        ejP.selectedId = null; ejP.multiSel = []; ejP._exporting = true; ejP._animDom = null; ejP._giros = null;

        var svg = document.getElementById('ej-svg');
        var lienzo = document.createElement('canvas');
        lienzo.width = f.w; lienzo.height = f.h;
        var ctx = lienzo.getContext('2d');
        var fondo = ejFondoColor(); if (fondo === 'grid') fondo = '#fbfcfe';
        // El recorte entra entero, centrado, sin deformarse
        var esc = Math.min(f.w / recorte.w, f.h / recorte.h);
        var dw = Math.round(recorte.w * esc), dh = Math.round(recorte.h * esc), dx = Math.round((f.w - dw) / 2), dy = Math.round((f.h - dh) / 2);
        var pintar = async function () {
            ejRenderSVG();
            var copia = svg.cloneNode(true);
            copia.setAttribute('viewBox', recorte.x + ' ' + recorte.y + ' ' + recorte.w + ' ' + recorte.h);
            copia.setAttribute('preserveAspectRatio', 'none');
            copia.setAttribute('width', dw); copia.setAttribute('height', dh);
            copia.removeAttribute('style');
            var img = new Image();
            img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(copia));
            await img.decode();
            ctx.fillStyle = fondo; ctx.fillRect(0, 0, f.w, f.h);
            ctx.drawImage(img, dx, dy, dw, dh);
        };

        salida = new M.Output({ format: new M.Mp4OutputFormat(), target: new M.BufferTarget() });
        var fuente = new M.CanvasSource(lienzo, { codec: 'avc', bitrate: f.bps || 8e6 });
        salida.addVideoTrack(fuente, { frameRate: EJ_VIDEO_FPS });
        var fuenteAudio = null, golpes = [], segSonido = -1;
        if (ejSonidoActivo() && M.canEncodeAudio && typeof OfflineAudioContext !== 'undefined') {
            var codecAudio = (await M.canEncodeAudio('aac')) ? 'aac' : ((await M.canEncodeAudio('opus')) ? 'opus' : null);
            if (codecAudio) { fuenteAudio = new M.AudioBufferSource({ codec: codecAudio, bitrate: 128e3 }); salida.addAudioTrack(fuenteAudio); }
        }
        await salida.start();

        // Medio segundo quieto al principio, el movimiento, y casi un segundo quieto al final
        var segs = ejP.frames.length - 1;
        var nIni = Math.round(0.5 * EJ_VIDEO_FPS), nFin = Math.round(0.8 * EJ_VIDEO_FPS);
        var nMov = Math.max(2, Math.round(segs * (ejP.playSpeed * 1.2 / 1000) * EJ_VIDEO_FPS));
        var total = nIni + nMov + nFin;
        for (var i = 0; i < total; i++) {
            if (ejP._videoCancelar) break;
            var quieto = (i > 0 && i < nIni) || i > nIni + nMov;
            if (!quieto) { ejAnimPosicionar(i < nIni ? 0 : Math.min(1, (i - nIni) / nMov)); await pintar(); }
            if (fuenteAudio && i >= nIni && i <= nIni + nMov && ejP.currentFrame !== segSonido) {
                segSonido = ejP.currentFrame;
                if (ejAnimGolpeEn(segSonido)) golpes.push(i / EJ_VIDEO_FPS);
            }
            await fuente.add(i / EJ_VIDEO_FPS, 1 / EJ_VIDEO_FPS);
            if (alAvanzar && (i % 3 === 0 || i === total - 1)) alAvanzar(Math.round((i + 1) / total * 100));
        }
        if (fuenteAudio && !ejP._videoCancelar) {
            var off = new OfflineAudioContext(2, Math.ceil(total / EJ_VIDEO_FPS * 48000), 48000);
            golpes.forEach(function (t) { ejSonidoGolpe(off, t); });
            await fuenteAudio.add(await off.startRendering());
        }
        if (ejP._videoCancelar) { await salida.cancel(); }
        else { await salida.finalize(); blob = new Blob([salida.target.buffer], { type: 'video/mp4' }); }
    } catch (e) {
        try { if (salida && salida.state !== 'finalized' && salida.state !== 'canceled') await salida.cancel(); } catch (e2) { /* ya cerrada */ }
        throw e;
    } finally {
        ejP._giros = null;
        if (estado) {
            ejP._exporting = estado.exp || false;
            ejP.currentFrame = Math.min(estado.frame, ejP.frames.length - 1);
            ejFrameRestore(ejP.frames[ejP.currentFrame]);
            ejP.selectedId = estado.sel; ejP.selectedType = estado.tipo; ejP.multiSel = estado.multi || [];
            ejRenderSVG(); ejRenderTimeline();
        }
    }
    return blob;
}

// ---- Pintado ----
function ejSalaClave() { return ejSala.destino + '/' + ejSala.encuadre; }
// El pase de fotogramas dentro de la pantalla, con el mismo recorte que tendrá el vídeo
function ejSalaPaseHtml(dest) {
    var r = ejSalaRecorte(dest, ejSala.encuadre);
    var a = dest.w / dest.h;
    var s = Math.min(1 / r.w, (1 / a) / r.h);
    var anchoPc = r.w * s * 100, altoPc = r.h * s / (1 / a) * 100;
    var img = 'width:' + (ejP.svgW / r.w * 100).toFixed(3) + '%;height:' + (ejP.svgH / r.h * 100).toFixed(3) + '%;left:' + (-r.x / r.w * 100).toFixed(3) + '%;top:' + (-r.y / r.h * 100).toFixed(3) + '%';
    return '<span class="ejs-recorte" style="width:' + anchoPc.toFixed(3) + '%;height:' + altoPc.toFixed(3) + '%">'
        + ejSala.fotos.map(function (f, i) { return '<img alt="" draggable="false" class="' + (i === ejSala.paso ? 'on' : '') + '" style="' + img + '" src="' + f.src + '">'; }).join('') + '</span>';
}
function ejSalaIconoForma(d) {
    var a = d.w / d.h, w = a >= 1 ? 26 : Math.round(26 * a), h = a >= 1 ? Math.round(26 / a) : 26;
    return '<span class="ejs-forma"><i style="width:' + w + 'px;height:' + h + 'px"></i></span>';
}
function ejSalaPintar() {
    var m = document.querySelector('#ej-video-modal.ejs');
    if (!m) return;
    var dest = ejSalaDestino();
    var fondo = ejFondoColor(); if (fondo === 'grid') fondo = '#fbfcfe';
    var dur = ejSalaDuracion();
    var clave = ejSalaClave();
    var hecho = ejSala.hecho[clave];
    var creando = ejSala.pct !== null;
    var nombre = ejVideoNombre().replace(/\.mp4$/, dest.suf + '.mp4');
    var peso = dest.bps * dur / 8 / 1048576;
    var vertical = dest.h > dest.w;

    // Lista de destinos
    var lista = EJ_SALA_DESTINOS.map(function (d) {
        var listo = Object.keys(ejSala.hecho).some(function (c) { return c.indexOf(d.k + '/') === 0; });
        return '<button type="button" class="ejs-destino' + (d.k === dest.k ? ' on' : '') + '" aria-pressed="' + (d.k === dest.k) + '"' + (creando ? ' disabled' : '') + ' onclick="ejSalaElegir(\'' + d.k + '\')">'
            + ejSalaIconoForma(d) + '<span class="ejs-destino-txt"><b>' + d.n + '</b><span>' + d.d + '</span></span>'
            + (listo ? '<em class="ejs-hecho">Hecho</em>' : '<em>' + d.w + ' × ' + d.h + '</em>') + '</button>';
    }).join('');

    // Encuadre
    var z = ejSala.zonas || {};
    var enc = [['campo', 'Todo el campo']];
    if (z.pantalla) enc.push(['pantalla', 'Como lo tengo en pantalla']);
    if (ejSalaAcercarSirve()) enc.push(['jugada', 'Acercar a la jugada']);
    var encuadre = enc.length > 1
        ? '<div class="ejs-encuadre"><b>Encuadre</b><div class="ejs-seg" role="group" aria-label="Encuadre">' + enc.map(function (e) {
            return '<button type="button" class="' + (ejSala.encuadre === e[0] ? 'on' : '') + '" aria-pressed="' + (ejSala.encuadre === e[0]) + '"' + (creando ? ' disabled' : '') + ' onclick="ejSalaEncuadre(\'' + e[0] + '\')">' + e[1] + '</button>';
        }).join('') + '</div></div>'
        : '';

    // Pantalla
    var cristal;
    if (hecho) cristal = '<video controls autoplay loop muted playsinline src="' + hecho.url + '"></video>';
    else {
        cristal = ejSalaPaseHtml(dest)
            + (dest.segura ? '<span class="ejs-segura arriba"></span><span class="ejs-segura abajo"><i>Aquí las redes ponen sus botones y textos</i></span>' : '')
            + (creando ? '<span class="ejs-capa"><span class="ejs-pct">' + ejSala.pct + ' %</span><span class="ejs-barra"><i style="width:' + ejSala.pct + '%"></i></span></span>' : '');
    }
    var forma = vertical ? 'vertical' : (dest.w === dest.h ? 'cuadrada' : 'horizontal');

    // Pie de la pantalla: qué va a salir y el botón
    var avisos = [];
    if (dest.tope && dur > dest.tope) avisos.push('Dura más de ' + dest.tope + ' segundos: WhatsApp cortará el estado.');
    if (ejSala.error) avisos.push(ejEscXml(ejSala.error));
    var accion;
    if (creando) accion = '<span class="ejs-estado">Creando el vídeo…</span><button type="button" class="ejs-btn" onclick="ejVideoCancelar()">Cancelar</button>';
    else if (hecho) accion = '<span class="ejs-estado bien">Vídeo listo, ' + ejSalaComa(hecho.mb) + ' MB</span><a class="ejs-btn pri" download="' + hecho.nombre + '" href="' + hecho.url + '">Descargar otra vez</a>';
    else accion = '<button type="button" class="ejs-btn pri grande" onclick="ejVideoExportar()">Crear el vídeo</button>';

    m.querySelector('.ejs-cuerpo').innerHTML =
        '<div class="ejs-lista"><b class="ejs-pregunta">¿Dónde lo vas a enseñar?</b>' + lista + '</div>'
        + '<div class="ejs-escenario">'
        + '<div class="ejs-marco ' + forma + (hecho ? ' lista' : '') + '" style="--a:' + (dest.w / dest.h).toFixed(4) + '"><span class="ejs-cristal" style="background:' + fondo + '">' + cristal + '</span></div>'
        + encuadre
        + '<p class="ejs-ficha">' + dest.w + ' × ' + dest.h + ', unos ' + ejSalaComa(dur) + ' segundos' + (ejSonidoActivo() ? ', con sonido' : ', sin sonido') + (hecho ? '' : ', alrededor de ' + ejSalaComa(Math.max(0.1, peso)) + ' MB') + '. Se guarda como <b>' + ejEscXml(nombre) + '</b>.</p>'
        + (avisos.length ? '<p class="ejs-aviso">' + avisos.join(' ') + '</p>' : '')
        + '<div class="ejs-accion">' + accion + '</div>'
        + '</div>';
}
function ejSalaElegir(k) { if (ejSala.pct !== null) return; ejSala.destino = k; ejSala.error = null; ejSalaPintar(); }
function ejSalaEncuadre(e) { if (ejSala.pct !== null) return; ejSala.encuadre = e; ejSala.error = null; ejSalaPintar(); }

// La jugada pasa sola por la pantalla y por la tira
function ejSalaPase() {
    clearInterval(ejSala.tic);
    if (ejSala.fotos.length < 2 || ejSalaSinMovimiento()) return;
    ejSala.tic = setInterval(function () {
        var m = document.querySelector('#ej-video-modal.ejs');
        if (!m) { clearInterval(ejSala.tic); return; }
        ejSala.paso = (ejSala.paso + 1) % ejSala.fotos.length;
        m.querySelectorAll('.ejs-recorte img').forEach(function (img, i) { img.classList.toggle('on', i === ejSala.paso); });
        m.querySelectorAll('.ejs-foto').forEach(function (f, i) { f.classList.toggle('on', i === ejSala.paso); });
    }, 900);
}

// ---- Abrir y cerrar ----
async function ejVideoAbrir() {
    if (ejP._videoHaciendo || ejP._exportingVideo) return;
    if (!ejP.animMode || ejP.frames.length < 2) { ejToast('Para sacar un vídeo hacen falta al menos 2 fotogramas.', 'warning'); return; }
    ejVideoCerrar();
    ejSala.hecho = {}; ejSala.urls = {}; ejSala.pct = null; ejSala.error = null; ejSala.paso = 0;
    ejSala.zonas = ejSalaZonas();
    ejSala.encuadre = ejSala.zonas.pantalla ? 'pantalla' : 'campo';
    try { ejSala.destino = localStorage.getItem('ej_sala_destino') || 'proyector'; } catch (e) { ejSala.destino = 'proyector'; }
    if (!EJ_SALA_DESTINOS.some(function (d) { return d.k === ejSala.destino; })) ejSala.destino = 'proyector';
    try { ejSala.fotos = await ejSalaCapturar(); }
    catch (e) { console.error('ejSalaCapturar:', e); ejSala.fotos = []; }
    var tira = ejSala.fotos.map(function (f, i) {
        return '<span class="ejs-foto' + (i === 0 ? ' on' : '') + '"><img alt="" draggable="false" src="' + f.src + '"><i>' + f.n + '</i></span>';
    }).join('');
    var m = document.createElement('div');
    m.id = 'ej-video-modal';
    m.className = 'ejs';
    m.setAttribute('role', 'dialog');
    m.setAttribute('aria-modal', 'true');
    m.setAttribute('aria-label', 'Tu jugada en vídeo');
    m.innerHTML = '<div class="ejs-cab"><div><h2>Tu jugada en vídeo</h2>'
        + '<p>' + ejP.frames.length + ' fotogramas. Elige dónde la vas a enseñar y mira cómo queda antes de crearla. No hace falta guardar el ejercicio.</p></div>'
        + '<button type="button" class="ejs-cerrar" onclick="ejVideoCerrar()" aria-label="Cerrar"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>'
        + '<div class="ejs-cuerpo"></div>'
        + '<div class="ejs-tira" aria-hidden="true"><span class="ejs-tira-txt">Así pasa la jugada</span><div class="ejs-tira-fotos">' + tira + '</div></div>';
    document.body.appendChild(m);
    ejSalaPintar();
    var cerrar = m.querySelector('.ejs-cerrar');
    if (cerrar) cerrar.focus();
    ejSalaPase();
}
function ejVideoCerrar() {
    if (ejP._videoHaciendo) ejVideoCancelar();
    clearInterval(ejSala.tic);
    var m = document.getElementById('ej-video-modal');
    if (m) m.remove();
    Object.keys(ejSala.hecho || {}).forEach(function (c) { try { URL.revokeObjectURL(ejSala.hecho[c].url); } catch (e) { /* ya liberada */ } });
    ejSala.hecho = {};
    if (ejP._videoUrlLocal) { try { URL.revokeObjectURL(ejP._videoUrlLocal); } catch (e) { /* ya liberada */ } ejP._videoUrlLocal = null; }
}
document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && document.querySelector('#ej-video-modal.ejs') && !ejP._videoHaciendo) ejVideoCerrar();
});

// ---- Crear el vídeo del destino elegido, dentro de la pantalla ----
async function ejVideoExportar() {
    var m = document.querySelector('#ej-video-modal.ejs');
    if (!m) { await ejVideoAbrir(); return; }
    if (ejP._videoHaciendo || ejP._exportingVideo) return;
    if (!ejP.animMode || ejP.frames.length < 2) { ejVideoCerrar(); return; }
    var dest = ejSalaDestino(), clave = ejSalaClave();
    if (ejSala.hecho[clave]) return;
    var recorte = ejSalaRecorte(dest, ejSala.encuadre);
    try { localStorage.setItem('ej_sala_destino', dest.k); } catch (e) { /* sin almacenamiento */ }
    ejP._videoHaciendo = true; ejP._videoCancelar = false;
    ejSala.pct = 0; ejSala.error = null;
    ejSalaPintar();
    var blob = null, fallo = null;
    try {
        blob = await ejSalaCrear(dest, recorte, function (pc) {
            ejSala.pct = pc;
            var mm = document.querySelector('#ej-video-modal.ejs');
            if (!mm) return;
            var t = mm.querySelector('.ejs-pct'), b = mm.querySelector('.ejs-barra i');
            if (t) t.textContent = pc + ' %';
            if (b) b.style.width = pc + '%';
        });
    } catch (e) { console.error('ejVideoExportar:', e); fallo = e; }
    ejP._videoHaciendo = false;
    ejSala.pct = null;
    if (!document.querySelector('#ej-video-modal.ejs')) return; // se cerró mientras se creaba
    if (fallo) { ejSala.error = fallo.message || String(fallo); ejSalaPintar(); return; }
    if (!blob) { ejSalaPintar(); ejToast('Vídeo cancelado.', 'info'); return; }
    var url = URL.createObjectURL(blob);
    var nombre = ejVideoNombre().replace(/\.mp4$/, dest.suf + '.mp4');
    ejSala.hecho[clave] = { url: url, nombre: nombre, mb: blob.size / 1048576 };
    ejSalaPintar();
    var a = document.createElement('a');
    a.href = url; a.download = nombre;
    document.body.appendChild(a); a.click(); a.remove();
}
