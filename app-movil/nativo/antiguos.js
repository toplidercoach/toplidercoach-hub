// Android con un visor web antiguo: no entiende :has(), @container ni dvh, y se salta esas reglas enteras.
// Aquí se leen los estilos de la web y se escriben otra vez en una forma que sí entiende.
const vistos = new Map(); // «selector :has(dentro)» -> clase que lo sustituye
const reglas = [];

function cierre(t, i) { // t[i] es ( o {
  const a = t[i], c = a === '(' ? ')' : '}'; let n = 0, com = '';
  for (; i < t.length; i++) {
    const x = t[i];
    if (com) { if (x === '\\') i++; else if (x === com) com = ''; continue; }
    if (x === '"' || x === "'") com = x; else if (x === a) n++; else if (x === c && !--n) return i;
  }
  return t.length;
}
function partir(t, sep) {
  const r = []; let n = 0, com = '', p = 0;
  for (let i = 0; i < t.length; i++) {
    const x = t[i];
    if (com) { if (x === '\\') i++; else if (x === com) com = ''; continue; }
    if (x === '"' || x === "'") com = x; else if (x === '(' || x === '[') n++; else if (x === ')' || x === ']') n--;
    else if (!n && x === sep) { r.push(t.slice(p, i)); p = i + 1; }
  }
  return r.concat(t.slice(p));
}
const inicioTrozo = s => { let n = 0, com = ''; let p = 0; for (let i = 0; i < s.length; i++) { const x = s[i]; if (com) { if (x === com) com = ''; continue; } if (x === '"' || x === "'") com = x; else if (x === '(' || x === '[') n++; else if (x === ')' || x === ']') n--; else if (!n && /[\s>+~]/.test(x)) p = i + 1; } return p; };

function sinHas(sel) {
  let i;
  while ((i = sel.indexOf(':has(')) >= 0) {
    const f = cierre(sel, i + 4), dentro = sel.slice(i + 5, f).trim();
    let antes = sel.slice(0, i), negado = '';
    if (antes.endsWith(':not(')) { negado = ':not('; antes = antes.slice(0, -5); }
    const quien = antes.slice(inicioTrozo(antes)).trim() || '*';
    const clave = quien + ' ' + dentro;
    let clase = vistos.get(clave);
    if (!clase) { clase = 'app-h' + vistos.size; vistos.set(clave, clase); reglas.push([quien, dentro.split(',').map(x => ':scope ' + x.trim()).join(','), clase]); }
    sel = antes + negado + '.' + clase + (!negado && dentro.includes('#') ? ':not(#_)' : '') + sel.slice(f + 1);
  }
  return sel;
}
function traducir(css) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let sale = '', i = 0;
  while (i < css.length) {
    const a = css.indexOf('{', i); if (a < 0) break;
    const punto = css.lastIndexOf(';', a), cab = css.slice(punto > i ? punto + 1 : i, a).trim(), f = cierre(css, a), cuerpo = css.slice(a + 1, f);
    i = f + 1;
    if (/^@(media|supports)/.test(cab)) { const d = traducir(cuerpo); if (d) sale += cab + '{' + d + '}'; }
    else if (/^@container/.test(cab)) { if (cuerpo.includes('.eqv')) sale += cab.replace('@container', '@media').replace(/(\d+)px/, (m, n) => +n + 90 + 'px') + '{' + cuerpo + '}'; }
    else if (cab[0] !== '@') {
      const has = cab.includes(':has('), dvh = /\ddvh/.test(cuerpo);
      if (has || dvh) sale += (has ? partir(cab, ',').map(sinHas).join(',') : cab) + '{' + cuerpo.replace(/(\d)dvh/g, '$1vh') + '}';
    }
  }
  return sale;
}

let pendiente = 0;
function repasar() {
  pendiente = 0;
  for (const [quien, dentro, clase] of reglas) {
    try {
      const estan = new Set(document.getElementsByClassName(clase));
      for (const e of document.querySelectorAll(quien)) { const va = !!e.querySelector(dentro); if (va !== e.classList.contains(clase)) e.classList.toggle(clase, va); estan.delete(e); }
      estan.forEach(e => e.classList.remove(clase));
    } catch (e) { console.warn('[App] Estilo', quien, dentro, e.message); }
  }
}
const pedir = () => { if (!pendiente) pendiente = requestAnimationFrame(repasar); };

export function estilosAntiguos() {
  if (window.CSS && CSS.supports('selector(:has(a))') && CSS.supports('container-type: inline-size') && CSS.supports('height: 1dvh')) return;
  const pon = (css, antesDe) => {
    const t = traducir(css); if (!t) return;
    const s = document.createElement('style'); s.dataset.app = '1'; s.textContent = t;
    if (antesDe) antesDe.before(s); else document.head.appendChild(s);
  };
  const capa = document.querySelector('link[href="app.css"]');
  const suelto = document.createElement('style'); suelto.dataset.app = '1';
  suelto.textContent = '.eja-fit .eja-l canvas{width:auto;max-width:100%;max-height:100%}';
  document.head.appendChild(suelto);
  const leer = s => { if (!s.dataset.app && !s.dataset.appLeido) { s.dataset.appLeido = '1'; pon(s.textContent); } };
  document.querySelectorAll('link[rel="stylesheet"][href^="css/"], link[href="app.css"]').forEach(l => fetch(l.href).then(r => r.text()).then(t => { pon(t, l === capa ? null : capa); pedir(); }).catch(e => console.error('[App] Estilos', e)));
  document.querySelectorAll('style').forEach(leer);
  new MutationObserver(ms => {
    ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeName === 'STYLE') leer(n); else if (n.nodeType === 1) n.querySelectorAll('style').forEach(leer); }));
    pedir();
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
  document.addEventListener('change', pedir);
}
