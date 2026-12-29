/* Home del entrenador: pizarra, selector, ejercicios, asistente y precios */
(function () {
const { t, quieto, archivo } = window.web;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (tag, at = {}, txt) => { const e = document.createElement(tag); for (const k in at) e.setAttribute(k, at[k]); if (txt != null) e.textContent = txt; return e; };
const marca = (botones, i, clase) => botones.forEach((b, k) => { b.classList.toggle(clase, k === i); b.setAttribute('aria-pressed', String(k === i)); });
const arranca = v => { if (quieto.matches) return; v.muted = true; const p = v.play(); if (p) p.catch(() => {}); };

/* ---------- Datos ---------- */
// Parte, nombre, frase y pantallas
const AREAS = [
  ["entrenos", "Mis entrena­mientos", "Planifica la temporada y cada sesión, y compara lo que has hecho.", ["Crear sesión", "Mis sesiones", "Calendario", "Periodización", "Modelo de juego", "Comparador"]],
  ["jugadores", "Mis jugadores", "La plantilla de cada temporada, quién viene a entrenar y cómo llega cada jugador.", ["Plantilla", "Temporadas", "Asistencia", "Enlaces de wellness"]],
  ["carga", "La carga y el físico", "El esfuerzo de cada sesión y los datos del GPS, jugador por jugador.", ["Cargas RPE", "Sesiones GPS", "Perfil de partido", "Antropometría"]],
  ["partidos", "Mis partidos", "El calendario, las estadísticas y lo que sacas de cada partido.", ["Partidos", "Estadísticas", "Análisis postpartido", "Plan de partido"]],
  ["rivales", "Mis rivales", "El informe de cada rival, con su dossier en PDF.", ["Scouting", "Jugadores", "Partidos observados", "Fases del juego", "Balón parado"]],
  ["pizarra", "Mi pizarra y mis ejercicios", "Dibuja y anima tus tareas, guárdalas en tu banco y explícalas en la pizarra de vestuario.", ["Pizarra", "Ficha", "Banco de ejercicios", "Comunidad", "Pizarra de vestuario"]],
  ["documentos", "Mis docu­mentos", "Convocatorias, autorizaciones, viajes e informes, archivados por categorías y a mano.", ["Documentos"]],
  ["ia", "Mi cuerpo técnico de IA", "Tres asistentes para planificar, analizar y resolver dudas tácticas.", ["Johan", "Valeri", "Arrigo"]]
];
// parte:pantalla → vídeo, portada y segundos
const CLIPS = {
  "documentos:0": ["media/documentos-0.mp4", "media/documentos-0.jpg", 13],
  "ia:0": ["media/ia-0.mp4", "media/ia-0.jpg", 9],
  "ia:1": ["media/ia-1.mp4", "media/ia-1.jpg", 10],
  "ia:2": ["media/ia-2.mp4", "media/ia-2.jpg", 6],
  "entrenos:0": ["media/entrenos-0.mp4", "media/entrenos-0.jpg", 12],
  "entrenos:1": ["media/entrenos-1.mp4", "media/entrenos-1.jpg", 14],
  "entrenos:2": ["media/entrenos-2.mp4", "media/entrenos-2.jpg", 12],
  "carga:0": ["media/carga-0.mp4", "media/carga-0.jpg", 12],
  "carga:1": ["media/carga-1.mp4", "media/carga-1.jpg", 12],
  "carga:2": ["media/carga-2.mp4", "media/carga-2.jpg", 11],
  "carga:3": ["media/carga-3.mp4", "media/carga-3.jpg", 12],
  "jugadores:0": ["media/jugadores-0.mp4", "media/jugadores-0.jpg", 9],
  "jugadores:2": ["media/jugadores-2.mp4", "media/jugadores-2.jpg", 14],
  "jugadores:3": ["media/jugadores-3.mp4", "media/jugadores-3.jpg", 14],
  "entrenos:3": ["media/entrenos-3.mp4", "media/entrenos-3.jpg", 14],
  "entrenos:4": ["media/entrenos-4.mp4", "media/entrenos-4.jpg", 12],
  "entrenos:5": ["media/entrenos-5.mp4", "media/entrenos-5.jpg", 12],
  "jugadores:1": ["media/jugadores-1.mp4", "media/jugadores-1.jpg", 9],
  "partidos:1": ["media/partidos-1.mp4", "media/partidos-1.jpg", 12],
  "partidos:2": ["media/partidos-2.mp4", "media/partidos-2.jpg", 14],
  "partidos:3": ["media/partidos-3.mp4", "media/partidos-3.jpg", 12],
  "rivales:0": ["media/rivales-0.mp4", "media/rivales-0.jpg", 16],
  "rivales:1": ["media/rivales-1.mp4", "media/rivales-1.jpg", 10],
  "rivales:2": ["media/rivales-2.mp4", "media/rivales-2.jpg", 8],
  "rivales:3": ["media/rivales-3.mp4", "media/rivales-3.jpg", 5],
  "rivales:4": ["media/rivales-4.mp4", "media/rivales-4.jpg", 5],
  "pizarra:0": ["media/pizarra-0.mp4", "media/pizarra-0.jpg", 12],
  "pizarra:1": ["media/pizarra-1.mp4", "media/pizarra-1.jpg", 14],
  "pizarra:2": ["media/pizarra-2.mp4", "media/pizarra-2.jpg", 12],
  "pizarra:3": ["media/pizarra-3.mp4", "media/pizarra-3.jpg", 9],
  "pizarra:4": ["media/pizarra-4.mp4", "media/pizarra-4.jpg", 13],
  "partidos:0": ["media/partidos-0.mp4", "media/partidos-0.jpg", 12]
};
// Ejercicio, tema, entrenador, sus tres vistas (vídeo y portada) y qué pasa en cada segundo
const EJ = [
  ["Posesión 5x5+1 y ataque 6x5", "Posesión", "Arteta", [["media/ejercicio-1-pizarra.mp4", "media/ejercicio-1-pizarra.jpg"], ["media/ejercicio-1-3d.mp4", "media/ejercicio-1-3d.jpg"], ["media/ejercicio-1-cerca.mp4", "media/ejercicio-1-cerca.jpg"]], [[0.0, "Posesión 5 contra 5 con un comodín dentro del rectángulo."], [3.0, "Los rojos mueven el balón apoyándose en el comodín."], [6.0, "Completan los pases: los cinco rojos y el comodín salen a atacar la portería."], [9.0, "Ataque 6 contra 5 frente a la línea de cuatro y el mediocentro."], [12.0, "Circulan de lado a lado para mover al bloque defensivo."], [14.0, "Pase al hueco y remate: gol."], [17.0, "Todos vuelven a su posición inicial."]]],
  ["Rueda de pases en «T»", "Ruedas de pases", "Maresca", [["media/ejercicio-2-pizarra.mp4", "media/ejercicio-2-pizarra.jpg"], ["media/ejercicio-2-3d.mp4", "media/ejercicio-2-3d.jpg"], ["media/ejercicio-2-cerca.mp4", "media/ejercicio-2-cerca.jpg"]], [[0.0, "El jugador de la base juega con el del centro y recibe la devolución."], [1.0, "Pase largo al jugador de arriba, que descarga de cara sobre el del centro."], [4.0, "El del centro abre al lado derecho de la T."], [5.0, "Pared: el de la derecha juega con el de arriba y recibe por dentro."], [7.0, "Cambio de orientación al lado izquierdo."], [8.0, "Pared en la izquierda con el jugador de arriba."], [10.0, "Pase de vuelta a la base. Cada jugador rota a la posición siguiente."], [12.0, "Segunda repetición con los jugadores en sus nuevas posiciones."], [16.0, "Se abre a la derecha y se combina con el de arriba."], [19.0, "Cambio al lado izquierdo y pared."], [22.0, "El balón vuelve a la base para empezar otra vez."]]],
  ["Rondo 3 zonas", "Rondos", "Chivu", [["media/ejercicio-3-pizarra.mp4", "media/ejercicio-3-pizarra.jpg"], ["media/ejercicio-3-3d.mp4", "media/ejercicio-3-3d.jpg"], ["media/ejercicio-3-cerca.mp4", "media/ejercicio-3-cerca.jpg"]], [[0.0, "Rondo 4 contra 2 en la zona de arriba: los azules conservan el balón con el apoyo exterior."], [4.0, "Circulación rápida para atraer a los dos defensores rojos."], [6.0, "Pase a la zona alejada, superando la zona central."], [7.0, "Los azules se trasladan a la otra zona y siguen la posesión ante los dos rojos que esperaban."], [10.0, "Roban los rojos y conectan con sus compañeros de la zona contraria."], [11.0, "Cambio de papeles: ahora los cuatro rojos conservan y dos azules presionan."], [15.0, "Los rojos circulan con el apoyo exterior."], [17.0, "Nuevo cambio de zona."], [19.0, "El juego sigue alternando zonas y papeles."]]],
  ["Secuencia de progresión", "Ruedas de pases", "Simeone", [["media/ejercicio-4-pizarra.mp4", "media/ejercicio-4-pizarra.jpg"], ["media/ejercicio-4-3d.mp4", "media/ejercicio-4-3d.jpg"], ["media/ejercicio-4-cerca.mp4", "media/ejercicio-4-cerca.jpg"]], [[0.0, "Inicio en el vértice inferior del rombo: pase al compañero más cercano."], [1.0, "Tercer hombre: el balón busca al jugador central del rombo."], [2.0, "Pase de ruptura: recibe tras un desmarque corto y controla orientado."], [3.0, "Juega al sector exterior izquierdo."], [4.0, "Combinación de pases entre los jugadores de banda."], [8.0, "El balón vuelve al inicio del circuito."], [9.0, "Nueva secuencia, ahora hacia el sector derecho."], [12.0, "Combinación exterior por la derecha."], [16.0, "Vuelta al punto de partida."]]]
];
// Encargo, créditos, qué hace, otros costes, vídeo y portada. Los créditos salen de la tabla ia_config: si cambian allí, cambiarlos aquí
const ENC = [
  ["Preparar la sesión completa", 5, "Escribes qué quieres trabajar y marcas quién entrena. Te propone el calentamiento, la parte principal y la parte final, con sus dibujos y sus minutos.", "Cambiar una tarea de la propuesta: 1 crédito.", "media/asistente-1.mp4", "media/asistente-1.jpg"],
  ["Diseñar una tarea", 3, "Le cuentas qué quieres entrenar, cuántos sois y qué día es. Dibuja tres tareas, con su espacio, sus tiempos y sus reglas, y eliges una.", "Cambiarla con una frase: 1 crédito. Animarla: 2 créditos.", "media/asistente-2.mp4", "media/asistente-2.jpg"],
  ["Hacer el informe del rival", 10, "Metes sus actas en PDF y sale el informe: sus resultados, en qué minutos marca y encaja, los minutos de cada jugador y las claves para prepararlo.", "Un solo precio por rival. También rellena su ficha y, si quieres, tu plan de partido.", "media/asistente-3.mp4", "media/asistente-3.jpg"],
  ["Hacer el informe de tu partido", 10, "Metes el GPS, el acta y las estadísticas. Salen los datos de cada jugador, cómo cambió el ritmo en cada fase y una propuesta para la semana siguiente.", "Informe aparte de un jugador: 3 créditos.", "media/asistente-4.mp4", "media/asistente-4.jpg"]
];
const PLANES = {
  mensual: ['10,90 €', 'Pagas mes a mes y cancelas cuando quieras.'],
  trimestral: ['8,00 €', 'Son 24 € cada tres meses. Ahorras un 27 % frente al pago mensual.'],
  anual: ['7,08 €', 'Son 85 € una vez al año. Ahorras un 35 % frente al pago mensual.']
};

/* ---------- Pizarra ---------- */
const campo = $('[data-pizarra]'), aviso = $('[data-aviso]');
const inicio = () => [
  ['1', 'b', .5, .07], ['4', 'b', .41, .3], ['5', 'b', .6, .3], ['9', 'a', .5, .46], ['7', 'a', .22, .34, .14, .62],
  ['11', 'a', .82, .56], ['8', 'a', .36, .74], ['10', 'a', .64, .74], ['', 'balon', .31, .68]
].map(([num, eq, x, y, ox, oy]) => ({ num, eq, x, y, ox: ox ?? x, oy: oy ?? y }));
let fichas = inicio(), coge = null, sel = null, foco = 0, movio = false, ini = null;
const nombreF = f => (t({ a: 'Jugador', b: 'Rival', balon: 'Balón' }[f.eq]) + ' ' + f.num).trim();
const rastros = fichas.map(() => campo.appendChild(el('div', { 'aria-hidden': 'true', class: 'rastro', style: 'position:absolute;height:0;border-top:3px dashed #F4E84A;transform-origin:0 50%' })));
const botones = fichas.map((f, i) => campo.appendChild(el('button', { type: 'button', class: 't ficha' + (i === 4 ? ' pista' : ''), style: `position:absolute;width:${f.eq === 'balon' ? 'clamp(24px,7%,30px)' : 'clamp(36px,11%,46px)'};aspect-ratio:1;padding:0;border-radius:50%;border:3px solid #12301B;background:${{ a: '#FFFFFF', b: '#F4E84A', balon: '#FF7A1A' }[f.eq]};color:#12301B;font-size:clamp(18px,2vw,26px);line-height:1;touch-action:none;user-select:none` }, f.num)));
const pista = campo.appendChild(el('span', { 'aria-hidden': 'true', class: 'pistatxt', style: 'position:absolute;left:22%;top:34%;transform:translate(calc(-100% - 32px),-50%);background:#FFFFFF;color:#12301B;font-size:14px;font-weight:700;padding:4px 9px;border-radius:4px;pointer-events:none' }));
function pintaCampo() {
  const w = campo.clientWidth, h = campo.clientHeight;
  fichas.forEach((f, i) => {
    const b = botones[i], r = rastros[i].style, dx = (f.x - f.ox) * w, dy = (f.y - f.oy) * h, largo = Math.hypot(dx, dy);
    b.style.left = f.x * 100 + '%'; b.style.top = f.y * 100 + '%'; b.tabIndex = i === foco ? 0 : -1;
    b.classList.toggle('cogida', coge === i || sel === i);
    b.setAttribute('aria-label', nombreF(f) + '. ' + t('Flechas para mover, Intro para pasar a la siguiente ficha'));
    r.display = largo > 26 ? '' : 'none'; r.left = f.ox * 100 + '%'; r.top = f.oy * 100 + '%'; r.width = largo + 'px'; r.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
  });
  pista.textContent = t('Arrástrame');
}
const lleva = (i, x, y) => { const lim = v => Math.min(.96, Math.max(.04, v)); fichas[i].x = lim(x); fichas[i].y = lim(y); };
const llevaA = (i, e) => { const r = campo.getBoundingClientRect(); lleva(i, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); };
const tocado = () => { pista.hidden = true; botones[4].classList.remove('pista'); };
botones.forEach((b, i) => {
  b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch (x) {} movio = false; ini = [e.clientX, e.clientY]; coge = i; foco = i; sel = null; tocado(); pintaCampo(); });
  b.addEventListener('keydown', e => {
    const d = { ArrowLeft: [-.03, 0], ArrowRight: [.03, 0], ArrowUp: [0, -.03], ArrowDown: [0, .03] }[e.key];
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); foco = (i + 1) % fichas.length; pintaCampo(); botones[foco].focus(); return; }
    if (!d) return;
    e.preventDefault(); tocado(); lleva(i, fichas[i].x + d[0], fichas[i].y + d[1]); pintaCampo(); aviso.textContent = nombreF(fichas[i]) + ' ' + t('movido');
  });
});
campo.addEventListener('pointermove', e => { if (coge == null || !movio && Math.hypot(e.clientX - ini[0], e.clientY - ini[1]) < 7) return; movio = true; llevaA(coge, e); pintaCampo(); });
const suelta = () => { if (coge == null) return; sel = movio ? null : coge; coge = null; pintaCampo(); };
campo.addEventListener('pointerup', suelta); campo.addEventListener('pointercancel', suelta);
campo.addEventListener('pointerdown', e => { if (sel == null) return; llevaA(sel, e); sel = null; pintaCampo(); aviso.textContent = t('Ficha colocada'); });
$('[data-recolocar]').addEventListener('click', () => { fichas = inicio(); coge = sel = null; pintaCampo(); aviso.textContent = t('Fichas recolocadas'); });
addEventListener('resize', pintaCampo);

/* ---------- Qué quieres tener controlado ---------- */
const det = $('[data-detalle]'), zoom = $('#zoom'), clip = $('.clip', det), vid = $('video', clip), vidZ = $('video', zoom), subs = $('.dsubs', det);
const areas = $$('[data-area]'), vistas = new Set([0]);
let A = 0, S = 0, auto = !quieto.matches, aLaVista = false, reloj = 0, dentro = -1;
const paso = d => {
  const n = AREAS[A][3].length;
  if (d > 0) return S < n - 1 ? [A, S + 1] : [(A + 1) % AREAS.length, 0];
  if (S > 0) return [A, S - 1];
  const a = (A + AREAS.length - 1) % AREAS.length; return [a, AREAS[a][3].length - 1];
};
const ponVideo = (v, c, texto) => { if (v.getAttribute('src') !== archivo(c[0])) { v.poster = archivo(c[1]); v.src = archivo(c[0]); } v.setAttribute('aria-label', t('Vídeo del planificador:') + ' ' + texto); };
const corre = () => auto && aLaVista && !zoom.open;
function pintaSelector() {
  const [id, nombre, frase, pant] = AREAS[A], c = CLIPS[id + ':' + S], [sa, ss] = paso(1);
  marca(areas, A, 'activa'); areas.forEach((b, i) => b.classList.toggle('vista', vistas.has(i)));
  $('.dtit', det).textContent = t(nombre); $('.dfrase', det).textContent = t(frase);
  subs.setAttribute('aria-label', t('Pantallas de esta parte'));
  if (dentro !== A) { dentro = A; subs.replaceChildren(...pant.map((_, i) => { const b = el('button', { type: 'button', class: 'sub' }); b.onclick = () => ir(A, i); return b; })); }
  [...subs.children].forEach((b, i) => { b.textContent = t(pant[i]); b.style.setProperty('--d', CLIPS[id + ':' + i][2] + 's'); b.classList.toggle('auto', i === S && corre()); });
  marca([...subs.children], S, 'on');
  $$('[data-sub]').forEach(e => { e.textContent = t(pant[S]); });
  $('[data-pos]', det).textContent = `${S + 1} ${t('de')} ${pant.length}`;
  $('[data-grande]', det).textContent = t('Ver en grande'); $('[data-tuto]', det).textContent = t('Ver el tutorial completo');
  $$('[data-ant]').forEach(e => { e.textContent = t('Anterior'); });
  $$('[data-sig]').forEach(e => { e.textContent = t('Siguiente:') + ' ' + t(sa === A ? AREAS[sa][3][ss] : AREAS[sa][1]); });
  $('[data-auto]', det).textContent = t(auto ? 'Pausar' : 'Que pase solo');
  $('[data-cerrar]', zoom).textContent = t('Cerrar'); zoom.setAttribute('aria-label', t(pant[S]));
  $('[data-resumen]').textContent = vistas.size === AREAS.length ? t('Ya has visto las ocho partes. Todas van incluidas por 7,08 € al mes.') : t('Has visto {n} de 8 partes. Todas van incluidas por 7,08 € al mes.').replace('{n}', vistas.size);
  ponVideo(vid, c, t(pant[S])); if (zoom.open) ponVideo(vidZ, c, t(pant[S]));
}
function mueve() {
  clearTimeout(reloj); pintaSelector();
  if (zoom.open) { vid.pause(); arranca(vidZ); } else { vidZ.pause(); aLaVista ? arranca(vid) : vid.pause(); }
  if (corre()) reloj = setTimeout(() => { [A, S] = paso(1); entra(); mueve(); }, CLIPS[AREAS[A][0] + ':' + S][2] * 1000);
}
const entra = () => { vistas.add(A); const b = clip.classList.contains('ea'); clip.classList.toggle('ea', !b); clip.classList.toggle('eb', b); };
const ir = (a, s) => { A = a; S = s; auto = false; entra(); mueve(); };
areas.forEach((b, i) => b.addEventListener('click', () => { ir(i, 0); if (matchMedia('(max-width: 640px)').matches) det.scrollIntoView({ block: 'start', behavior: quieto.matches ? 'auto' : 'smooth' }); }));
$$('[data-ant]').forEach(b => b.addEventListener('click', () => ir(...paso(-1))));
$$('[data-sig]').forEach(b => b.addEventListener('click', () => ir(...paso(1))));
$('[data-auto]', det).addEventListener('click', () => { auto = !auto; mueve(); });
vid.addEventListener('pause', () => { if (auto && aLaVista && !zoom.open && !vid.ended && !document.hidden && vid.readyState > 2 && !quieto.matches && vid.matches(':hover')) { auto = false; clearTimeout(reloj); pintaSelector(); } });
window.web.ventana(zoom);
$('[data-grande]', det).addEventListener('click', () => { auto = false; zoom.showModal(); mueve(); });
zoom.addEventListener('close', mueve);
new IntersectionObserver(e => { aLaVista = e[0].isIntersecting; mueve(); }, { threshold: .05 }).observe($('[data-selector]'));

/* ---------- Ejercicios ---------- */
const ejs = $$('[data-ej]'), vis = $$('[data-vista]'), vidE = $('[data-ej-vid]');
let E = 0, V = 0, F = -1, ejVisto = false;
function pintaFase() {
  const fases = EJ[E][4]; let f = 0;
  fases.forEach((x, i) => { if (vidE.currentTime >= x[0] - .02) f = i; });
  F = f; $('[data-ej-fase]').textContent = t(fases[f][1]);
}
function pintaEjercicio() {
  const x = EJ[E], quien = t(x[0]) + ', ' + (window.web.idioma === 'en' ? 'by' : 'de') + ' ' + x[2];
  marca(ejs, E, 'on'); marca(vis, V, 'on');
  vidE.setAttribute('aria-label', quien + ', ' + t('en vista') + ' ' + t(['Pizarra', '3D', '3D de cerca'][V]));
  $('[data-ej-nombre]').textContent = quien; pintaFase();
}
// Las tres vistas duran lo mismo: al cambiar de vista sigue en el mismo momento de la jugada
function ponEjercicio(e, v) {
  const sigue = e === E ? vidE.currentTime : 0;
  if (e !== E || v !== V) {
    E = e; V = v; vidE.poster = sigue ? '' : archivo(EJ[E][3][V][1]); vidE.src = archivo(EJ[E][3][V][0]);
    if (sigue) vidE.addEventListener('loadedmetadata', () => { vidE.currentTime = sigue; }, { once: true });
  }
  pintaEjercicio(); arranca(vidE);
}
ejs.forEach((b, i) => b.addEventListener('click', () => ponEjercicio(i, V)));
vis.forEach((b, i) => b.addEventListener('click', () => ponEjercicio(E, i)));
vidE.addEventListener('timeupdate', () => { const fs = EJ[E][4], k = vidE.currentTime; if (k < fs[F][0] - .02 || F < fs.length - 1 && k >= fs[F + 1][0]) pintaFase(); });
new IntersectionObserver(e => { const ve = e[0].isIntersecting; if (ve === ejVisto) return; ejVisto = ve; ve ? arranca(vidE) : vidE.pause(); }, { threshold: .4 }).observe(vidE);

/* ---------- Asistente experto ---------- */
const encs = $$('[data-enc]'), creds = $$('.cred'), vidA = $('[data-asi]');
let N = 0;
function pintaAsistente() {
  const x = ENC[N];
  marca(encs, N, 'on');
  $('[data-asi-frase]').textContent = t(x[2]); $('[data-asi-extra]').textContent = t(x[3]);
  $('[data-asi-cuenta]').textContent = t('Este encargo gasta {a}. Te quedarían {b}.').replace('{a}', x[1]).replace('{b}', 30 - x[1]);
  creds.forEach((c, i) => c.classList.toggle('gastado', i >= 30 - x[1]));
  vidA.setAttribute('aria-label', t('Vídeo del asistente experto:') + ' ' + t(x[0]).toLowerCase());
}
encs.forEach((b, i) => b.addEventListener('click', () => { if (i !== N) { N = i; vidA.poster = archivo(ENC[i][5]); vidA.src = archivo(ENC[i][4]); } pintaAsistente(); arranca(vidA); }));

/* ---------- Precios ---------- */
const planes = $$('[data-plan]'), precio = $('[data-precio]');
let P = 'anual', cambios = 0;
function pintaPrecio() {
  // El registro se abre con el plan que se ha elegido aquí
  $$('[data-alta]').forEach(a => { a.href = a.href.replace(/plan=\w+/, 'plan=' + P); });
  marca(planes, planes.findIndex(b => b.dataset.plan === P), 'on');
  precio.textContent = t(PLANES[P][0]); $('[data-nota]').textContent = t(PLANES[P][1]);
}
planes.forEach(b => b.addEventListener('click', () => { P = b.dataset.plan; cambios++; precio.classList.toggle('pa', cambios % 2 === 1); precio.classList.toggle('pb', cambios % 2 === 0); pintaPrecio(); }));

window.web.repintar.push(pintaCampo, pintaSelector, pintaEjercicio, pintaAsistente, pintaPrecio);
window.web.datos = { AREAS, EJ, ENC, PLANES };
window.web.empieza();
})();
