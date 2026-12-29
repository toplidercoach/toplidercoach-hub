/* Páginas legales: el texto está solo en español; en inglés se avisa */
(function () {
  const web = window.web, p = document.querySelector('.solo-es');
  web.repintar.push(() => { p.hidden = web.idioma !== 'en'; p.textContent = 'This document is only available in Spanish.'; p.lang = 'en'; });
  web.empieza();
  if (location.hash) { const e = document.getElementById(location.hash.slice(1)); if (e) e.scrollIntoView(); }
})();
