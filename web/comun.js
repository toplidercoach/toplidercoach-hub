/* Web pública de TopLiderCoach: idioma, menú y aviso de precio por país */
(function () {
  const raiz = document.getElementById('tlc');
  const web = window.web = { idioma: 'es', repintar: [] };
  // Los vídeos y las imágenes se buscan junto a este archivo, esté donde esté pegada la página
  const base = new URL('.', document.currentScript.src).href;
  web.archivo = p => /^https?:/.test(p) ? p : base + p;
  const EN = window.TEXTOS_EN || {};
  const limpio = s => s.replace(/\s+/g, ' ').trim();
  web.t = s => web.idioma === 'en' && EN[limpio(s)] !== undefined ? EN[limpio(s)] : s;
  web.quieto = matchMedia('(prefers-reduced-motion: reduce)');

  // Los textos en español se leen de la propia página. Lo que pinta el código lleva data-js y se traduce al pintarlo
  const textos = [], atributos = [];
  const paseo = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  while (paseo.nextNode()) { const n = paseo.currentNode; if (limpio(n.data) && !n.parentElement.closest('[data-js],script,style')) textos.push([n, n.data]); }
  raiz.querySelectorAll('[aria-label]').forEach(e => { if (!e.closest('[data-js]')) atributos.push([e, e.getAttribute('aria-label')]); });
  const titulo = document.title;
  web.sinTraducir = () => [...textos.map(x => limpio(x[1])), ...atributos.map(x => limpio(x[1])), titulo].filter(s => EN[s] === undefined && /[a-záéíóú]{2}/i.test(s));

  web.ponIdioma = (id, guardar) => {
    web.idioma = id === 'en' ? 'en' : 'es';
    document.documentElement.lang = web.idioma;
    textos.forEach(([n, s]) => { const k = limpio(s); n.data = web.idioma === 'es' || EN[k] === undefined ? s : s.match(/^\s*/)[0] + EN[k] + s.match(/\s*$/)[0]; });
    atributos.forEach(([e, s]) => e.setAttribute('aria-label', web.t(s)));
    document.title = web.t(titulo);
    document.querySelectorAll('[data-idioma]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.idioma === web.idioma)));
    if (guardar) try { localStorage.setItem('tlc_idioma', web.idioma); } catch (e) {}
    web.repintar.forEach(f => f());
  };
  document.querySelectorAll('[data-idioma]').forEach(b => b.addEventListener('click', () => web.ponIdioma(b.dataset.idioma, true)));

  // Ventanas: Esc y el botón Cerrar vienen de serie; se añade pulsar fuera
  web.ventana = d => {
    d.addEventListener('click', e => {
      if (e.target.closest('[data-cerrar]')) return d.close();
      if (e.target !== d) return;
      const r = d.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
    });
  };
  const menu = document.getElementById('menu');
  web.ventana(menu);
  raiz.querySelector('[data-abrir-menu]').addEventListener('click', () => menu.showModal());
  menu.addEventListener('click', e => { const a = e.target.closest('a'); if (a && a.origin === location.origin && a.pathname.replace(/index\.html$/, '') === location.pathname.replace(/index\.html$/, '')) menu.close(); });

  // El aviso de ParityDeals se pone arriba del todo: la página baja lo que mida para que no tape el menú
  const AVISO = '#parity-deals-banner,[class*="paritydeals"],[id*="parity"]';
  let medido = null;
  const ojo = window.ResizeObserver && new ResizeObserver(() => { document.body.style.paddingTop = medido && medido.isConnected ? medido.offsetHeight + 'px' : ''; });
  const busca = () => {
    const a = document.querySelector('body ' + AVISO.split(',').join(',body '));
    if (a === medido) return;
    if (medido) ojo.unobserve(medido);
    medido = a;
    if (a) { a.classList.add('aviso-pais'); ojo.observe(a); } else document.body.style.paddingTop = '';
  };
  if (ojo) new MutationObserver(busca).observe(document.body, { childList: true, subtree: true });

  // Idioma: el de la dirección (?lang=en o /en/), el último elegido o español
  let id = new URLSearchParams(location.search).get('lang') || (/^\/en(\/|$)/.test(location.pathname) ? 'en' : null);
  if (!id) try { id = localStorage.getItem('tlc_idioma'); } catch (e) {}
  web.empieza = () => web.ponIdioma(id || 'es', false); // lo llama cada página cuando ya está todo listo
})();
