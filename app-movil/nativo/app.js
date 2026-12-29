// Capa de la app: hace que el planificador web se comporte como una app de móvil.
// Se carga después de jsPDF y antes de los módulos del planificador.
// En un navegador normal también funciona (sirve para probar).
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Printer } from '@capgo/capacitor-printer';
import { ScreenOrientation } from '@capacitor/screen-orientation';
import { Share } from '@capacitor/share';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { estilosAntiguos } from './antiguos.js';

const NATIVA = Capacitor.isNativePlatform();
const $ = (s, r = document) => r.querySelector(s);
document.documentElement.classList.add('app-nativa', 'app-' + Capacitor.getPlatform());

function aviso(texto) {
  let t = $('#app-aviso');
  if (!t) { t = document.createElement('div'); t.id = 'app-aviso'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = texto;
  t.classList.add('on');
  clearTimeout(aviso.t);
  aviso.t = setTimeout(() => t.classList.remove('on'), 4500);
}

/* ---------- Enlaces ---------- */
// http(s) se abre en el navegador interno; el resto (WhatsApp, teléfono, correo) en su propia app
const abrirWindow = window.open.bind(window);
const EN_SU_APP = /^(https:\/\/(wa\.me|api\.whatsapp\.com)\/|whatsapp:|tel:|mailto:|sms:)/i;
function abrirFuera(url) {
  if (!NATIVA || EN_SU_APP.test(url)) { abrirWindow(url, '_blank'); return; }
  Browser.open({ url }).catch(() => abrirWindow(url, '_system'));
}

/* ---------- Archivos: guardar o compartir ---------- */
const aBase64 = blob => new Promise((ok, mal) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result).split(',')[1] || '');
  r.onerror = () => mal(r.error);
  r.readAsDataURL(blob);
});
const TROZO = 3 * 1024 * 1024; // múltiplo de 3, para poder unir los trozos; evita quedarse sin memoria con vídeos

async function entregarArchivo(blob, nombre) {
  const limpio = String(nombre || 'archivo').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-');
  if (!NATIVA) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = limpio; a.dataset.appDirecto = '1';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    return;
  }
  const destino = { path: 'descargas/' + limpio, directory: Directory.Cache };
  try {
    await Filesystem.writeFile({ ...destino, data: await aBase64(blob.slice(0, TROZO)), recursive: true });
    for (let i = TROZO; i < blob.size; i += TROZO) await Filesystem.appendFile({ ...destino, data: await aBase64(blob.slice(i, i + TROZO)) });
    const { uri } = await Filesystem.getUri(destino);
    await Share.share({ title: limpio, files: [uri], dialogTitle: 'Guardar o compartir' });
  } catch (e) {
    if (/cancel/i.test(String(e && e.message))) return; // ha cerrado el menú de compartir
    console.error('[App] No se pudo entregar el archivo', e);
    aviso('No se pudo guardar el archivo. Inténtalo otra vez.');
  }
}

// Los PDF del planificador (doc.save) salen por el menú de guardar o compartir
const jsPDF = window.jspdf && window.jspdf.jsPDF;
if (jsPDF) {
  jsPDF.API.events.push(['initialized', function () {
    this.save = function (nombre) { entregarArchivo(this.output('blob'), nombre || 'documento.pdf'); return this; };
  }]);
}

function descargarEnlace(a) {
  const nombre = a.getAttribute('download') || 'archivo';
  // Se pide en el momento: la web borra el archivo temporal nada más pulsar
  fetch(a.href).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); })
    .then(b => entregarArchivo(b, nombre))
    .catch(e => { console.error('[App] Descarga', e); aviso('No se pudo descargar el archivo.'); });
}
// Enlaces creados por código y pulsados sin estar en la página
const clicOriginal = HTMLAnchorElement.prototype.click;
HTMLAnchorElement.prototype.click = function () {
  if (this.hasAttribute('download') && !this.dataset.appDirecto && /^(blob|data):/.test(this.href)) return descargarEnlace(this);
  return clicOriginal.call(this);
};
document.addEventListener('click', ev => {
  const a = ev.target.closest && ev.target.closest('a[href]');
  if (!a || a.dataset.appDirecto || ev.defaultPrevented) return;
  if (a.hasAttribute('download') && /^(blob|data):/.test(a.href)) { ev.preventDefault(); descargarEnlace(a); return; }
  if (/^(https?|whatsapp|tel|mailto|sms):/i.test(a.href) && !a.href.startsWith(location.origin + '/')) { ev.preventDefault(); abrirFuera(a.href); }
});

/* ---------- Ventanas emergentes: informes y documentos ---------- */
// En una app no hay pestañas: los informes se ven en una hoja a pantalla completa
const hojas = [];
function abrirHoja() {
  const caja = document.createElement('div');
  caja.className = 'app-hoja';
  caja.innerHTML = '<div class="app-hoja-barra"><button type="button" class="cerrar">Cerrar</button><button type="button" class="imprimir">Imprimir o PDF</button></div><iframe title="Informe"></iframe>';
  document.body.appendChild(caja);
  const marco = $('iframe', caja);
  const cerrar = () => { const i = hojas.indexOf(cerrar); if (i >= 0) hojas.splice(i, 1); caja.remove(); ventana.closed = true; };
  hojas.push(cerrar);
  const imprimir = () => {
    if (!NATIVA) { marco.contentWindow.print(); return; }
    // Una copia con los campos tal como los ha dejado la persona
    const original = marco.contentDocument.documentElement, copia = original.cloneNode(true);
    const campos = copia.querySelectorAll('input,textarea,select');
    original.querySelectorAll('input,textarea,select').forEach((c, i) => {
      if (c.type === 'checkbox' || c.type === 'radio') campos[i].toggleAttribute('checked', c.checked);
      else if (c.tagName === 'TEXTAREA') campos[i].textContent = c.value;
      else if (c.tagName === 'SELECT') [...campos[i].options].forEach((o, n) => o.toggleAttribute('selected', n === c.selectedIndex));
      else campos[i].setAttribute('value', c.value);
    });
    copia.querySelectorAll('script').forEach(s => s.remove());
    Printer.printHtml({ name: marco.contentDocument.title || 'TopLiderCoach', html: '<!DOCTYPE html>' + copia.outerHTML })
      .catch(e => { console.error('[App] Imprimir', e); aviso('No se pudo abrir la impresión.'); });
  };
  $('.cerrar', caja).onclick = cerrar;
  $('.imprimir', caja).onclick = imprimir;
  const irA = url => { cerrar(); abrirFuera(new URL(url, location.href).href); };
  const ventana = {
    closed: false, opener: null,
    get document() {
      marco.contentWindow.print = imprimir; // los informes llaman a print() desde dentro
      return marco.contentDocument;
    },
    location: { replace: irA, assign: irA, set href(u) { irA(u); }, get href() { return 'about:blank'; } },
    close: cerrar, print: imprimir, focus() {}, addEventListener() {}
  };
  return ventana;
}
window.open = (url, destino, opciones) => {
  if (!url || url === 'about:blank') return abrirHoja();
  abrirFuera(new URL(url, location.href).href);
  return null;
};

/* ---------- Barra inferior ---------- */
const ICO = {
  dashboard: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  planificador: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  pizarra: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/><circle cx="12" cy="12" r="3"/>',
  matchstats: '<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 21h8"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>'
};
const BARRA = [['dashboard', 'Inicio'], ['planificador', 'Planificar'], ['pizarra', 'Pizarra'], ['matchstats', 'Partidos'], ['menu', 'Menú']];
const pestana = id => $('.main-tab.' + id);
const disponible = t => t && t.dataset.cmLocked !== '1' && !/display\s*:\s*none/.test(t.getAttribute('style') || '');

function montarBarra() {
  const barra = document.createElement('nav');
  barra.id = 'app-barra';
  barra.setAttribute('aria-label', 'Secciones principales');
  for (const [id, nombre] of BARRA) {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.id = id;
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICO[id]}</svg><span>${nombre}</span>`;
    b.onclick = () => {
      if (id === 'menu') { const m = $('#tlc-nav-btn'); if (m) m.click(); return; }
      const t = pestana(id);
      if (disponible(t)) { t.click(); window.scrollTo(0, 0); }
    };
    barra.appendChild(b);
  }
  document.body.appendChild(barra);
  const refrescar = () => {
    const app = $('#app-container'), dentro = !!app && app.style.display !== 'none';
    document.body.classList.toggle('app-dentro', dentro);
    document.body.classList.toggle('app-con-equipos', !!$('#cm-team-selector'));
    const piz = pestana('pizarra');
    document.body.classList.toggle('app-en-pizarra', !!piz && piz.classList.contains('active'));
    let alguna = false;
    for (const b of barra.children) {
      if (b.dataset.id === 'menu') continue;
      const t = pestana(b.dataset.id), activa = !!t && t.classList.contains('active');
      b.hidden = !disponible(t);
      b.classList.toggle('on', activa);
      if (activa) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
      alguna = alguna || activa;
    }
    barra.lastChild.classList.toggle('on', !alguna);
  };
  const mira = new MutationObserver(refrescar);
  mira.observe($('#app-container'), { attributes: true, attributeFilter: ['style'] });
  mira.observe($('.header-right'), { childList: true });
  mira.observe($('.main-tabs'), { attributes: true, childList: true, subtree: true, attributeFilter: ['class', 'style', 'data-cm-locked'] });
  refrescar();
}

/* ---------- Móviles antiguos ---------- */
// Los círculos y cuadrados de color (🟢 🟡 🟥 🟨) no existen hasta Android 10: se pintan con un signo normal
const SIGNOS = { '🟢': ['●', '#22c55e'], '🟡': ['●', '#eab308'], '🟥': ['■', '#dc2626'], '🟨': ['■', '#eab308'] };
const SIGNO = /🟢|🟡|🟥|🟨/u;
function dibujaColor(signo) {
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  c.canvas.width = c.canvas.height = 24;
  c.font = '18px sans-serif'; c.textBaseline = 'top'; c.fillText(signo, 0, 0);
  const d = c.getImageData(0, 0, 24, 24).data;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 100 && d[i + 1] > 60) return true; // sin el emoji solo hay negro
  return false;
}
function cambiarSignos(raiz) {
  const textos = [];
  if (raiz.nodeType === 3) textos.push(raiz);
  else if (raiz.nodeType === 1) { const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT); while (w.nextNode()) textos.push(w.currentNode); }
  for (const t of textos) {
    if (!SIGNO.test(t.data) || !t.parentNode || /^(SCRIPT|STYLE|TEXTAREA)$/.test(t.parentNode.nodeName)) continue;
    if (t.parentNode.nodeName === 'OPTION') { t.data = t.data.replace(/🟢|🟡|🟥|🟨/gu, x => SIGNOS[x][0]); continue; }
    const partes = t.data.split(/(🟢|🟡|🟥|🟨)/u).filter(Boolean).map(x => {
      if (!SIGNOS[x]) return x;
      const s = document.createElement('span'); s.textContent = SIGNOS[x][0]; s.style.color = SIGNOS[x][1]; return s;
    });
    t.replaceWith(...partes);
  }
}
function signosAntiguos() {
  if (dibujaColor('🟢')) return;
  cambiarSignos(document.body);
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(cambiarSignos))).observe(document.body, { childList: true, subtree: true });
}

/* ---------- Tablas anchas y pestañas ---------- */
// Una tabla más ancha que el móvil se desliza dentro de su caja, sin mover la página
function vigilarTablas() {
  const movil = matchMedia('(max-width: 900px)');
  const marca = c => c.classList.toggle('app-sigue', c.scrollWidth - c.clientWidth - c.scrollLeft > 8);
  const seDesliza = e => /auto|scroll/.test(getComputedStyle(e).overflowX);
  let espera = 0;
  const mirar = () => {
    espera = 0;
    if (!movil.matches) return;
    document.querySelectorAll('.vista-modulo.active table').forEach(t => {
      if (!t.offsetParent) return;
      let c = t.parentElement;
      while (c && !seDesliza(c) && !c.classList.contains('vista-modulo')) c = c.parentElement;
      if (!c || c.classList.contains('vista-modulo')) { c = t.parentElement; c.classList.add('app-desliza'); }
      if (!c.dataset.appTabla) { c.dataset.appTabla = '1'; c.addEventListener('scroll', () => marca(c), { passive: true }); }
      marca(c);
    });
    document.querySelectorAll('.vista-modulo.active .sub-tabs').forEach(c => {
      if (!c.dataset.appTabla) { c.dataset.appTabla = '1'; c.addEventListener('scroll', () => marca(c), { passive: true }); }
      marca(c);
    });
  };
  const pedir = () => { if (!espera) espera = setTimeout(mirar, 120); };
  new MutationObserver(pedir).observe($('#app-container'), { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
  addEventListener('resize', pedir);
  pedir();
}
// La pestaña elegida se ve entera y su nombre sale arriba
function seguirPestana() {
  document.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('.sub-tab, .vista-modulo [class$="-tabs"] > *');
    if (!b) return;
    setTimeout(() => {
      const caja = b.parentElement;
      if (caja && caja.scrollWidth > caja.clientWidth) caja.scrollTo({ left: b.offsetLeft - caja.offsetLeft - (caja.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });
      const s = $('#tlc-current .lbl small');
      if (s && b.classList.contains('sub-tab')) s.textContent = b.textContent.replace(/\s+/g, ' ').trim();
    }, 60);
  }, true);
}

/* ---------- Chat dentro del menú: el botón flotante tapaba otros botones ---------- */
function chatEnMenu() {
  const poner = () => {
    const cajon = $('#tlc-drawer'), btn = $('#cm-chat-btn'), mb = $('#app-barra [data-id="menu"]');
    const aviso = $('#cm-chat-badge'), n = aviso && !aviso.classList.contains('hidden') ? aviso.textContent : '';
    if (mb && (mb.dataset.avisos || '') !== n) { if (n) mb.dataset.avisos = n; else delete mb.dataset.avisos; }
    if (!cajon || !btn || !cajon.querySelector('.hd') || cajon.querySelector('.app-chat')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'it app-chat'; b.textContent = '💬 Mensajes del club';
    if (n) { const s = document.createElement('span'); s.textContent = n; b.appendChild(s); }
    b.onclick = () => { cajon.querySelector('.hd button').click(); if (!$('#cm-chat-panel').classList.contains('open')) btn.click(); };
    cajon.querySelector('.hd').after(b);
  };
  // El cajón se vuelve a pintar cada vez que se abre, y el aviso de mensajes cambia solo
  let visto = null, conta = null;
  const mira = new MutationObserver(poner);
  const buscar = () => {
    const c = $('#tlc-drawer'), a = $('#cm-chat-badge');
    if (c && c !== visto) { visto = c; mira.observe(c, { childList: true }); poner(); }
    if (a && a !== conta) { conta = a; mira.observe(a, { attributes: true, childList: true }); poner(); }
  };
  new MutationObserver(buscar).observe(document.body, { childList: true });
  buscar();
}

/* ---------- Pizarra: poner la pantalla en horizontal ---------- */
let girada = false;
function botonGirar() {
  const b = document.createElement('button');
  b.id = 'app-girar'; b.type = 'button'; b.textContent = 'Poner en horizontal';
  b.onclick = () => ScreenOrientation.lock({ orientation: 'landscape' }).then(() => { girada = true; })
    .catch(e => { console.error('[App] Girar', e); aviso('No se pudo girar la pantalla. Gira el teléfono con el giro automático activado.'); });
  document.body.appendChild(b);
  const mirar = () => {
    const piz = document.body.classList.contains('app-en-pizarra'), caja = $('#ej-tab-pizarra');
    document.body.classList.toggle('app-ve-campo', piz && !!caja && caja.offsetHeight > 0);
    if (girada && !piz) { // al salir de la pizarra vuelve a vertical y luego manda el teléfono
      girada = false;
      ScreenOrientation.lock({ orientation: 'portrait' }).then(() => setTimeout(() => { if (!girada) ScreenOrientation.unlock(); }, 1500)).catch(() => {});
    }
  };
  let espera = 0;
  new MutationObserver(() => { if (!espera) espera = setTimeout(() => { espera = 0; mirar(); }, 100); })
    .observe($('#app-container'), { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
}

/* ---------- Sin conexión ---------- */
function vigilarConexion() {
  const c = document.createElement('div');
  c.id = 'app-sin-red';
  c.setAttribute('role', 'status');
  c.textContent = 'Sin conexión. Lo que hagas ahora no se guardará.';
  document.body.appendChild(c);
  const mira = () => document.body.classList.toggle('sin-red', !navigator.onLine);
  addEventListener('online', mira); addEventListener('offline', mira); mira();
}

/* ---------- Botón atrás de Android ---------- */
function atras() {
  if (hojas.length) { hojas[hojas.length - 1](); return; }
  if (document.body.classList.contains('tlc-drawer-open')) { $('#tlc-drawer-veil').click(); return; }
  const adm = $('#tlc-adm[open]'), chat = $('#cm-chat-panel.open');
  if (adm) { adm.close(); return; }
  if (chat) { chat.querySelector('.cm-chat-header button[title="Cerrar"], .cm-chat-header button:last-child').click(); return; }
  const antes = document.body.innerHTML.length;
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  if (document.body.innerHTML.length !== antes) return; // Escape ha cerrado una ventana
  const inicio = pestana('dashboard');
  if (disponible(inicio) && !inicio.classList.contains('active') && document.body.classList.contains('app-dentro')) { inicio.click(); return; }
  App.minimizeApp();
}

function arrancar() {
  estilosAntiguos();
  montarBarra();
  vigilarTablas();
  seguirPestana();
  botonGirar();
  chatEnMenu();
  vigilarConexion();
  signosAntiguos();
  // Teclado del móvil: «Ir» entra directamente
  $('#login-container').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); document.activeElement.blur(); window.login(); } });
  $('#username').setAttribute('autocapitalize', 'none');
  if (!NATIVA) return;
  App.addListener('backButton', atras);
  StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
  setTimeout(() => SplashScreen.hide().catch(() => {}), 250);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar); else arrancar();
window.__app = { entregarArchivo, atras, cambiarSignos, dibujaColor };
