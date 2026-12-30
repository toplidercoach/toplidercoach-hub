// Retoques de texto para que la app se lea limpia: fuera los emojis que abren títulos y botones, y nombres cortos y con sus tildes en el plan de partido.
const EMOJI = /^(?:[\s\uFE0F\u200D]|\p{Extended_Pictographic})*\p{Extended_Pictographic}[\s\uFE0F\u200D]*(?=[\p{L}\p{N}¿¡+«(])/u;
const DONDE = 'h1,h2,h3,h4,button,label,summary,.dash-perf-title,.dash-perf-label,.dash-ins-t,#tlc-current .lbl,#planpartido-root span,#pp-tab-content div,#pp-tab-content b';
const PLAN = { scouting: 'Scouting', jugadores: 'Jugadores', fases: 'Fases', tactica: 'Plan propio', confront: 'Confrontación', abp: 'Balón parado', semana: 'Semana' };
const ACCION = [[/^ch\w*Img/, 'Imagen o vídeo'], [/^ch\w*Piz/, 'Pizarra'], [/^ch\w*Vid/, 'Mi carpeta']];
function limpiar(e) {
  for (const n of e.childNodes) {
    if (n.nodeType === 1 && /^(INPUT|I|SVG)$/i.test(n.tagName)) continue;
    if (n.nodeType !== 3) return;
    if (!n.data.trim()) continue;
    const t = n.data.replace(EMOJI, ''); if (t !== n.data) n.data = t;
    return;
  }
}
function repasar(raiz) {
  if (raiz.nodeType === 3) raiz = raiz.parentElement;
  if (!raiz || raiz.nodeType !== 1 || raiz.closest('#ej-pizarra-wrap')) return;
  if (raiz.matches(DONDE)) limpiar(raiz);
  raiz.querySelectorAll(DONDE).forEach(limpiar);
  for (const k in PLAN) { const b = document.getElementById('pp-tab-' + k); if (b && b.textContent !== PLAN[k]) b.textContent = PLAN[k]; }
  raiz.querySelectorAll('.ch-acc button').forEach(b => { const a = ACCION.find(x => x[0].test(b.getAttribute('onclick') || '')); if (a && b.textContent !== a[1]) b.textContent = a[1]; });
  const cla = document.querySelector('#matchstats-partidos button[onclick^="clasifAbrir"]'); if (cla) cla.parentElement.classList.add('app-par');
  // Confrontación: ellos y nosotros, uno debajo del otro
  const zona = document.getElementById('pp-tab-content'), conf = zona && zona.querySelector('.ch-acc') && zona.firstElementChild;
  if (conf && !conf.classList.contains('app-confront')) {
    conf.classList.add('app-confront');
    const n = document.getElementById('ch-conf-n'); if (n) n.parentElement.classList.add('app-guia');
    conf.querySelectorAll('div[style*="1fr 1fr"]').forEach(d => { if (!d.querySelector('textarea,select,button')) d.classList.add('app-quien'); });
    // El nombre de nuestro apartado ya lo dice el desplegable: no se repite al lado
    conf.querySelectorAll('div + select').forEach(x => { const v = x.previousElementSibling; if (x.selectedOptions[0] && v.textContent.trim() === x.selectedOptions[0].textContent.trim()) v.classList.add('app-repe'); });
  }
}
export function montarPulir() {
  // En un móvil no se puede conectar una carpeta del ordenador: ese botón no haría nada
  document.documentElement.classList.toggle('app-sin-carpeta', typeof window.showDirectoryPicker !== 'function');
  const caja = document.getElementById('app-container');
  new MutationObserver(ms => { const v = new Set(); ms.forEach(m => m.addedNodes.forEach(n => v.add(n))); v.forEach(repasar); }).observe(caja, { childList: true, subtree: true });
  repasar(caja);
  if (document.documentElement.classList.contains('app-ios')) fechasVacias();
}
// En iPhone una fecha sin poner es un hueco en blanco
function fechasVacias() {
  const mirar = () => document.querySelectorAll('input[type=date], input[type=time]').forEach(i => {
    if (!i.dataset.pista) i.dataset.pista = i.type === 'date' ? 'dd/mm/aaaa' : 'hh:mm';
    i.classList.toggle('app-sin-fecha', !i.value);
  });
  let t; const luego = () => { clearTimeout(t); t = setTimeout(mirar, 250); };
  ['click', 'input', 'change'].forEach(e => document.addEventListener(e, luego, true));
  new MutationObserver(luego).observe(document.body, { childList: true, subtree: true });
  mirar();
}
