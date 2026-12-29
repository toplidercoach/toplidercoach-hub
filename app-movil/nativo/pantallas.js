// Pantallas que en el móvil necesitan otra forma, no solo otro tamaño: calendario, periodización, biblioteca y sesión de GPS.
import { repasarTablas } from './tablas.js';
const crea = (e, c, t) => { const x = document.createElement(e); if (c) x.className = c; if (t !== undefined) x.textContent = t; return x; };
const boton = (c, t, f) => { const b = crea('button', c, t); b.type = 'button'; b.onclick = f; return b; };
const movil = () => innerWidth <= 600, dos = n => String(n).padStart(2, '0');
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

// ---------- Calendario: el mes en pequeño y, debajo, la semana elegida con los nombres completos ----------
let semana = null, mesVisto = '';
function calendario() {
  const g = document.getElementById('calendario-unificado'); if (!g || !g.children.length) return;
  if (!g._app) { g._app = true; g.addEventListener('click', e => { if (!movil()) return; const d = e.target.closest('.calendario-dia'); e.preventDefault(); e.stopPropagation(); if (!d || !d.dataset.s) return; semana = +d.dataset.s; elegir(g); }, true); }
  if (g.firstElementChild.dataset.app) return;
  g.firstElementChild.dataset.app = '1';
  const dias = [...g.querySelectorAll('.calendario-dia')], mes = (document.getElementById('mes-actual-calendario') || {}).textContent;
  dias.forEach((d, k) => {
    d.dataset.s = Math.floor(k / 7); d.dataset.k = k % 7;
    d.querySelectorAll('.cal-evento').forEach(v => {
      const n = (v.querySelector('.cal-evento-nombre') || v).textContent.trim(), num = /(\d+)\D*$/.exec(n);
      v.dataset.c = v.classList.contains('cal-sesion') ? (num && num[1].length < 4 ? num[1] : n.slice(0, 3)) : v.classList.contains('cal-partido') ? v.querySelector('.cal-partido-resultado').textContent.trim() : [...n][0];
      if (!/cal-(sesion|partido)/.test(v.className)) v.classList.add('app-marca');
    });
  });
  if (mes !== mesVisto || semana === null) { mesVisto = mes; const hoy = g.querySelector('.calendario-dia.hoy'); semana = hoy ? +hoy.dataset.s : dias.filter(d => d.dataset.s === '0' && !d.classList.contains('otro-mes')).length < 3 ? 1 : 0; }
  elegir(g);
}
function elegir(g) {
  let a = document.getElementById('app-semana'); if (!a) { a = crea('div'); a.id = 'app-semana'; g.after(a); }
  a.textContent = ''; const dias = [...g.querySelectorAll('.calendario-dia')]; dias.forEach(d => d.classList.toggle('app-elegido', +d.dataset.s === semana));
  const suyos = dias.filter(d => +d.dataset.s === semana && !d.classList.contains('otro-mes')); if (!suyos.length) return;
  const n = d => d.querySelector('.numero').textContent.trim();
  a.append(crea('h3', '', suyos.length > 1 ? `Semana del ${n(suyos[0])} al ${n(suyos[suyos.length - 1])}` : `Día ${n(suyos[0])}`));
  suyos.forEach(d => {
    const f = crea('div', 'dia' + (d.classList.contains('hoy') ? ' hoy' : '')), c = crea('div', 'cosas'), q = crea('span', 'q'); q.append(crea('small', '', DIAS[d.dataset.k]), n(d));
    d.querySelectorAll('.cal-evento').forEach(v => { const k = v.cloneNode(true); k.removeAttribute('data-c'); if (k.classList.contains('app-marca')) k.removeAttribute('style'); c.append(k); });
    if (!c.firstChild) c.append(crea('span', 'nada', 'Sin nada apuntado'));
    const mas = d.querySelector('[onclick^="calAbrirMenuMarcador"]'), b = crea('button', 'mas', '+'); b.type = 'button'; b.setAttribute('aria-label', 'Marcar el día ' + n(d)); if (mas) b.setAttribute('onclick', mas.getAttribute('onclick'));
    f.append(q, c, b); a.append(f);
  });
}

// ---------- Periodización: la temporada de arriba abajo, sin deslizar hacia los lados ----------
const corta = s => { const d = new Date(s + 'T12:00:00'); return d.getDate() + '/' + (d.getMonth() + 1); };
const iso = d => d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate());
const mas = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
const lunes = s => mas(s, -((new Date(s + 'T12:00:00').getDay() + 6) % 7));
const COLOR = { macro: '#c2410c', meso: '#17693a', micro: '#17693a' };
function temporada() {
  const caja = document.getElementById('pdz-timeline'), z = window.pdz; if (!caja || !z || !caja.firstElementChild || caja.querySelector('.app-temp')) return;
  const P = z.periodos || []; if (!P.length) return;
  const hoy = iso(new Date()), por = t => P.filter(p => p.type === t).sort((a, b) => a.date_start < b.date_start ? -1 : 1), ahora = p => p.date_start <= hoy && p.date_end >= hoy;
  const macros = por('macro'), mesos = por('meso'), micros = por('micro'), t = crea('div', 'app-temp'), vieja = caja.firstElementChild;
  vieja.classList.add('app-solo-ancho');
  const ver = p => () => { window.pdzMostrarDetalle(p.id); t.querySelectorAll('.on').forEach(x => x.classList.remove('on')); t.querySelectorAll(`[data-p="${p.id}"]`).forEach(x => x.classList.add('on')); setTimeout(() => { const d = document.getElementById('pdz-detalle-area'); if (d) scrollTo({ top: d.getBoundingClientRect().top + scrollY - 92, behavior: 'smooth' }); }, 60); };
  // La temporada entera en una tira fina, con la marca de hoy
  const a = P.reduce((m, p) => p.date_start < m ? p.date_start : m, P[0].date_start), f = P.concat(z.temporada && z.temporada.end_date ? [{ date_end: z.temporada.end_date }] : []).reduce((m, p) => p.date_end > m ? p.date_end : m, P[0].date_end);
  const ms = s => +new Date(s + 'T12:00:00'), pc = s => Math.max(0, Math.min(100, (ms(s) - ms(a)) / (ms(f) - ms(a) || 1) * 100)), tira = crea('div', 'tira');
  (mesos.length ? mesos : macros).forEach(p => { const x = crea('i'); x.style.left = pc(p.date_start) + '%'; x.style.width = Math.max(1, pc(mas(p.date_end, 1)) - pc(p.date_start)) + '%'; x.style.background = p.color || COLOR.meso; tira.append(x); });
  if (hoy >= a && hoy <= f) { const x = crea('b'); x.style.left = pc(hoy) + '%'; tira.append(x); }
  const pie = crea('div', 'pie'); pie.append(crea('span', '', corta(a)), crea('span', '', 'Hoy, ' + corta(hoy)), crea('span', '', corta(f))); t.append(tira, pie);
  const avisos = [...vieja.querySelectorAll('div')].find(d => /^\s*⚠/.test(d.textContent) && d.style.borderRadius); if (avisos) { const d = crea('details', 'avisos'); d.append(crea('summary', '', 'Hay ' + avisos.children.length + (avisos.children.length === 1 ? ' aviso de fechas' : ' avisos de fechas'))); [...avisos.children].forEach(x => d.append(crea('p', '', x.textContent.replace('⚠', '').trim()))); t.append(d); }
  const dentro = (p, l) => l.find(m => p.date_start >= m.date_start && p.date_start <= m.date_end);
  const cab = (p, c) => { const b = boton('cab ' + c, undefined, ver(p)), i = crea('i'); i.style.background = p.color || COLOR[p.type]; b.dataset.p = p.id; b.append(i, crea('b', '', p.name), crea('span', '', corta(p.date_start) + ' a ' + corta(p.date_end))); return b; };
  const casillas = (l, m) => {
    const c = crea('div', 'sem'); l.forEach(p => { const n = /\d+/.exec(p.name), b = boton('mic' + (ahora(p) ? ' ahora' : '') + (p.date_end < hoy ? ' ya' : ''), undefined, ver(p)); b.dataset.p = p.id; b.append(crea('b', '', n ? n[0] : p.name.slice(0, 3)), crea('small', '', corta(p.date_start))); b.setAttribute('aria-label', p.name); b.style.setProperty('--c', p.color || COLOR.micro); c.append(b); });
    // Solo la primera semana libre: las demás van saliendo según se rellenan
    if (m) for (let s = lunes(m.date_start); s <= m.date_end; s = mas(s, 7)) if (!micros.some(p => p.date_start <= mas(s, 6) && p.date_end >= s)) { c.append(boton('mic nuevo', '+ Semana del ' + corta(s), () => window.pdzNuevoEnSemana('micro', s, mas(s, 6)))); break; }
    return c;
  };
  const bloque = m => { const b = crea('div', 'meso' + (ahora(m) ? ' ahora' : '')); b.append(cab(m, 'me'), casillas(micros.filter(p => dentro(p, mesos) === m), m)); return b; };
  const usados = new Set();
  macros.forEach(M => { t.append(cab(M, 'ma')); mesos.filter(m => dentro(m, macros) === M).forEach(m => { usados.add(m); t.append(bloque(m)); }); });
  mesos.filter(m => !usados.has(m)).forEach(m => t.append(bloque(m)));
  const solos = micros.filter(p => !dentro(p, mesos)); if (solos.length) { const b = crea('div', 'meso'); b.append(crea('p', 'suelto', mesos.length ? 'Microciclos sin mesociclo' : 'Microciclos'), casillas(solos)); t.append(b); }
  caja.append(t);
}
function periodo() {
  const d = document.getElementById('pdz-detalle-area'); if (!d) return;
  d.querySelectorAll('button[onclick^="pdzMostrarFormulario"]').forEach(b => { const f = b.parentElement; if (f.classList.contains('app-acc')) return; f.classList.add('app-acc'); f.parentElement.classList.add('app-cab'); const e = f.querySelector('[onclick^="pdzEliminarPeriodo"]'); if (e) f.append(e); const x = [...f.children].find(q => q.tagName === 'BUTTON' && q.textContent.trim().length < 2); if (x) { x.classList.add('app-x'); x.setAttribute('aria-label', 'Cerrar'); } });
  d.querySelectorAll('button[onclick^="pdzCgCambiarMetrica"]').forEach(b => { const f = b.parentElement; if (f.classList.contains('app-metricas')) return; f.classList.add('app-metricas');
    const m = [...f.querySelectorAll('[onclick^="pdzCgCambiarMetrica"]')], s = crea('select'); s.setAttribute('aria-label', 'Dato'); m.forEach((x, k) => { const o = crea('option', '', x.textContent); o.value = k; s.append(o); if (/700/.test(x.style.fontWeight)) s.value = k; x.classList.add('app-tapada'); }); s.onchange = () => m[+s.value].click(); f.prepend(s); });
}

// Los títulos vienen en mayúsculas: se leen mejor en minúscula, con los nombres propios y las siglas como estaban
const SIGLAS = /^(ABP|PSG|MD|FC|CF|ACB|GPS|TV|UD|RCD|[A-Z]{1,2}\d+|\d.*|.)$/;
function titulo(t, quien) {
  if (t !== t.toUpperCase()) return t;
  const nombres = (quien || '').toUpperCase().split(/\s+/), l = t.split(/(\s+)/).map(p => { const limpia = p.replace(/[^\p{L}\p{N}]/gu, ''); if (/^\d+X\d+/.test(limpia)) return p.toLowerCase(); if (/[«"]/.test(p) || (SIGLAS.test(limpia) && !/^[AYEOU]$/.test(limpia))) return p; const q = p.toLowerCase(); return nombres.includes(limpia) ? q.replace(/\p{L}/u, x => x.toUpperCase()) : q; }).join('');
  return l.replace(/\p{L}/u, x => x.toUpperCase());
}
// ---------- Biblioteca: dos columnas y los filtros recogidos ----------
function biblioteca() {
  const v = document.getElementById('planificador-biblioteca'), f = v && v.querySelector('.ejb-f'); if (!f) return;
  if (!f._app) {
    f._app = true; const l = crea('div', 'app-bib'), b = boton('filtros', 'Filtros', () => { const x = f.classList.toggle('app-abierto'); b.setAttribute('aria-expanded', x); }), solo = f.querySelector('.ejb-solo').parentNode, n = v.querySelector('.ejb-n');
    f.querySelector('input[type=search]').after(l); l.append(b, solo, n); [...solo.childNodes].forEach(x => { if (x.nodeType === 3) x.data = 'Animados'; });
    const cuenta = () => { const k = [...f.querySelectorAll('select')].filter(s => s.value).length; b.textContent = k ? 'Filtros (' + k + ')' : 'Filtros'; b.classList.toggle('on', !!k); };
    f.addEventListener('change', cuenta); f.addEventListener('click', () => setTimeout(cuenta)); cuenta();
  }
  const h2 = v.querySelector('.ejb-ficha h2'); if (h2 && !h2.dataset.app) { h2.dataset.app = '1'; const d = v.querySelector('.ejb-dat dd'); h2.textContent = titulo(h2.textContent, d ? d.textContent : ''); }
  v.querySelectorAll('.ejb-c:not([data-app])').forEach(c => {
    c.dataset.app = '1'; const s = c.querySelectorAll('small'), p = (s[0] ? s[0].textContent : '').split(' · '), jug = p.find(x => /jug\.$/.test(x)), dif = p.find(x => /^Dif\. /.test(x)), quien = p.find(x => x !== jug && x !== dif), pie = crea('span', 'pie');
    if (quien) pie.append(crea('span', 'quien', quien)); if (jug) pie.append(crea('span', 'jug', parseInt(jug) + (/\+/.test(jug) ? '+' : '')));
    if (dif) { const d = crea('span', 'dif'), k = parseInt(dif.slice(5)) || 0; d.setAttribute('aria-label', 'Dificultad ' + k); for (let x = 1; x <= 5; x++) d.append(crea('i', x <= k ? 'on' : '')); pie.append(d); }
    const h = c.querySelector('b'); if (h) h.textContent = titulo(h.textContent, quien); if (s[0]) s[0].replaceWith(pie); const e = c.querySelector('.eja-tag'); if (e) { e.classList.add(/Vídeo/.test(e.textContent) ? 'vid' : 'ani'); e.removeAttribute('style'); e.textContent = /Vídeo/.test(e.textContent) ? 'Vídeo' : 'Animado'; }
  });
}

// ---------- Sesión de GPS: los avisos juntos por motivo y las opciones recogidas ----------
const MOTIVOS = [[/posible fatiga/, 'Posible fatiga', 'rojo'], [/ritmo muy por debajo/, 'Ritmo muy por debajo del grupo', 'rojo'], [/exposici[oó]n/, 'Cerca de su velocidad máxima', 'ambar'], [/volumen \+/, 'Más volumen que su media de 4 semanas', 'ambar'], [/va sobrado/, 'Van sobrados respecto a su media', ''], [/GPS sin RPE/, 'Sin esfuerzo (RPE) apuntado', 'ambar']];
function sesionGps() {
  const o = document.getElementById('cmpfses2-overlay'); if (!o || o.dataset.app) return; o.dataset.app = '1';
  const v = o.querySelector('.cmpfses2-vistas'), ch = o.querySelector('.cmpfses2-chips');
  if (v) { [...v.children].forEach(b => { if (b.textContent === 'Tabla') b.textContent = 'Jugadores'; if (/^vs 4 sem/.test(b.textContent)) b.textContent = 'Comparar con 4 semanas'; });
    const b = boton('cmpfses2-vbtn app-mas-op', 'Más opciones', () => { const x = v.classList.toggle('app-mas'); b.setAttribute('aria-expanded', x); }); v.insertBefore(b, v.lastElementChild); }
  const x = o.querySelector('[onclick^="cmPfSes2Cerrar"]'); if (x) { x.textContent = '✕'; x.classList.add('app-cierra'); x.setAttribute('aria-label', 'Cerrar'); }
  if (!ch) return;
  const top = crea('div', 'app-top'), av = crea('div', 'app-avisos'), grupos = MOTIVOS.map(() => []);
  ch.querySelectorAll('.cmpfses2-chip').forEach(c => {
    const t = c.textContent.trim(), k = MOTIVOS.findIndex(m => m[0].test(t)), m = /^(Vmax del día|Más volumen|Mayor ritmo): (.+?) ([\d.,]+(?: ?(?:m\/min|m|km\/h)\b)?)(.*)$/.exec(t);
    if (m && c.querySelector('b')) { const d = crea('div'); d.append(crea('small', '', m[1] === 'Vmax del día' ? 'Más rápido' : m[1]), crea('b', '', m[3].replace(/(\d)m$/, '$1 m') + (m[1] === 'Vmax del día' ? ' km/h' : '')), crea('span', '', m[2] + (/record/.test(m[4]) ? ', récord' : ''))); top.append(d); }
    else if (k >= 0) { const q = t.indexOf(': '), x = /[+-]?\d+(?:[.,]\d+)?%|\(([^)]+m\/min)\)/.exec(t.slice(q)); grupos[k].push([t.slice(0, q), x ? x[1] || x[0] : '']); }
    else grupos.push([[t, '']]);
  });
  grupos.forEach((g, k) => { if (!g.length) return; const m = MOTIVOS[k] || [0, 'Aviso', '']; const d = crea('details', m[2]), s = crea('summary'), l = crea('div', 'quienes'); s.append(crea('b', '', g.length), m[1]); g.forEach(x => { const e = crea('span', '', x[0]); if (x[1]) e.append(crea('b', '', ' ' + x[1])); l.append(e); }); d.append(s, l); av.append(d); });
  ch.replaceWith(top, av);
}

const CLARAS = '#periodizacion-root, .cmpf-wrap, .cmpf-ficha-overlay, body > [id^="cmpf"], body > [id^="pdz"], body > [id^="ejusos"], body > [style*="z-index:9500"], body > [style*="z-index: 9500"]';
function todo() {
  document.querySelectorAll(CLARAS).forEach(e => e.classList.add('app-claro'));
  document.querySelectorAll('.cmpf-player-meta').forEach(m => m.childNodes.forEach(n => { if (n.nodeType === 3 && n.data.includes('_')) n.data = n.data.replace(/_/g, ' '); }));
  calendario(); temporada(); periodo(); biblioteca(); sesionGps(); repasarTablas();
}
export function montarPantallas() {
  let pide = 0; const pronto = () => { if (!pide) pide = requestAnimationFrame(() => { pide = 0; try { todo(); } catch (e) { console.warn('pantallas', e); } }); };
  new MutationObserver(pronto).observe(document.body, { childList: true, subtree: true });
  addEventListener('resize', pronto); pronto();
}
