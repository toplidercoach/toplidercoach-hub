// ========== EJ-REVISION.JS — Panel interno para revisar los ejercicios animados ==========
// Solo administración. Se activa con ?revisar=1 (se quita con ?revisar=0) y el permiso lo
// comprueba el servidor (función revision-animados), no esta pantalla.
// Qué hace: lista los ejercicios animados con su estado, abre cada uno en la Pizarra como
// pasos editables (un paso por segundo), y guarda la versión corregida a mano.
(function () {
'use strict';
let on = null;
try { const q = new URLSearchParams(location.search).get('revisar'); if (q !== null) localStorage.setItem('ej_revisar', q === '1' ? '1' : '0'); on = localStorage.getItem('ej_revisar'); } catch (e) {}
if (on !== '1') return;

const BASE = new URL('animados/', location.href.split(/[?#]/)[0]).href;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const avisa = (t, tipo) => (typeof ejToast === 'function' ? ejToast(t, tipo) : (typeof showToast === 'function' ? showToast(t, tipo) : console.log(t)));
const EST = { pendiente: ['Pendiente', '#64748b'], en_curso: ['A medias', '#d97706'], aprobado: ['Aprobado', '#16a34a'], descartado: ['Descartado', '#b91c1c'] };
let lista = {}, filas = {}, pubs = {}, yo = null, admins = [], actual = null, filtro = { estado: 'todos', texto: '' }, pag = 0;
const POR_PAG = 60;

async function llamar(cuerpo) {
  if (window.ejRevisionServidor) return window.ejRevisionServidor(cuerpo); // solo para pruebas en copia local
  let jwt = null;
  if (localStorage.getItem('cm_auth') === 'supabase') { const s = await supabaseClient.auth.getSession(); jwt = s.data.session && s.data.session.access_token; }
  else jwt = localStorage.getItem('hub_supabase_jwt');
  if (!jwt) return { error: 'sesion' };
  const r = await fetch(SUPABASE_URL + '/functions/v1/revision-animados', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY, Authorization: 'Bearer ' + jwt }, body: JSON.stringify(cuerpo) });
  return JSON.parse(await r.text());
}
const quien = c => { const a = admins.find(x => x.cuenta === c); return a ? (a.nombre || c) : (c || ''); };
const fecha = f => f ? new Date(f).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) : '';
const estadoDe = id => (filas[id] && filas[id].estado) || 'pendiente';

function css() {
  if (document.getElementById('erv-css')) return;
  const s = document.createElement('style'); s.id = 'erv-css';
  s.textContent = `#erv-btn{position:fixed;left:14px;bottom:14px;z-index:9000;background:#7c3aed;color:#fff;border:0;border-radius:999px;padding:10px 16px;font:600 13px system-ui,sans-serif;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.4)}
#erv{position:fixed;inset:0;z-index:9500;background:#0b1220;color:#e2e8f0;font:14px system-ui,sans-serif;display:flex;flex-direction:column}
#erv header{display:flex;gap:12px;align-items:center;padding:12px 18px;border-bottom:1px solid #1e293b;flex-wrap:wrap}
#erv h2{margin:0;font-size:18px;flex:1 1 220px}#erv button,#erv select,#erv input,#erv textarea{font:inherit}
#erv .b{background:#1e293b;color:#e2e8f0;border:1px solid #334155;border-radius:8px;padding:8px 12px;cursor:pointer}#erv .b:hover{background:#273449}#erv .b.p{background:#16a34a;border-color:#16a34a;color:#fff}#erv .b[disabled]{opacity:.45;cursor:default}
#erv .ks{display:flex;gap:8px;flex-wrap:wrap;padding:10px 18px}#erv .k{color:#e2e8f0;background:#111a2e;border:1px solid #1e293b;border-radius:10px;padding:8px 14px;cursor:pointer;min-width:96px}#erv .k b{display:block;font-size:20px}#erv .k.s{border-color:#7c3aed}
#erv .barra{display:flex;gap:10px;padding:0 18px 10px;flex-wrap:wrap;align-items:center}#erv .barra input{flex:1 1 240px;background:#111a2e;color:#e2e8f0;border:1px solid #334155;border-radius:8px;padding:8px 10px}
#erv .progreso{height:8px;background:#1e293b;border-radius:99px;overflow:hidden;flex:1 1 160px}#erv .progreso i{display:block;height:100%;background:#16a34a}
#erv main{flex:1;overflow:auto;padding:4px 18px 18px}#erv .g{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px}
#erv .c{background:#111a2e;border:1px solid #1e293b;border-radius:10px;overflow:hidden;cursor:pointer;text-align:left;color:inherit;padding:0}#erv .c:hover{border-color:#7c3aed}#erv .c img{width:100%;aspect-ratio:8/5;object-fit:cover;display:block;background:#0f3b2e}
#erv .c div{padding:8px 10px}#erv .c strong{display:block;font-size:13px;line-height:1.3;min-height:34px}#erv .et{display:inline-block;border-radius:99px;padding:2px 9px;font-size:11px;color:#fff;margin-top:6px}#erv small{color:#94a3b8}
#erv .det{position:absolute;right:0;top:0;bottom:0;width:min(460px,100%);background:#0f172a;border-left:1px solid #334155;padding:16px;overflow:auto;box-shadow:-8px 0 24px rgba(0,0,0,.5)}
#erv .det img{width:100%;border-radius:8px}#erv .det h3{margin:10px 0 4px;font-size:16px}#erv .det textarea{width:100%;min-height:70px;background:#111a2e;color:#e2e8f0;border:1px solid #334155;border-radius:8px;padding:8px;box-sizing:border-box}
#erv .det .fila{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}#erv .av{background:#3b1d1d;color:#fecaca;border-radius:8px;padding:12px;margin:18px}
#erv-bar{position:fixed;left:50%;transform:translateX(-50%);bottom:12px;z-index:9200;background:#1e1b4b;color:#e0e7ff;border:1px solid #6d28d9;border-radius:12px;padding:8px 10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;font:13px system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.5);max-width:96vw}
#erv-bar b{max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#erv-bar button{background:#312e81;color:#fff;border:1px solid #4f46e5;border-radius:8px;padding:7px 11px;cursor:pointer;font:inherit}#erv-bar button.p{background:#16a34a;border-color:#16a34a}
#erv-vid{position:fixed;right:14px;top:70px;z-index:9300;width:min(440px,90vw);background:#000;border:1px solid #6d28d9;border-radius:10px;overflow:hidden;box-shadow:0 6px 20px rgba(0,0,0,.6)}#erv-vid video{width:100%;display:block}#erv-vid div{display:flex;justify-content:space-between;align-items:center;background:#1e1b4b;color:#e0e7ff;padding:4px 8px;font:12px system-ui,sans-serif;cursor:move}#erv-vid button{background:none;border:0;color:#fff;font-size:16px;cursor:pointer}
#erv-txt{position:fixed;inset:0;z-index:9600;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center}#erv-txt>div{background:#0f172a;color:#e2e8f0;border:1px solid #334155;border-radius:12px;padding:16px;width:min(620px,94vw);font:14px system-ui,sans-serif}#erv-txt textarea{width:100%;min-height:220px;background:#111a2e;color:#e2e8f0;border:1px solid #334155;border-radius:8px;padding:8px;box-sizing:border-box;font:13px/1.5 system-ui,sans-serif}`;
  document.head.appendChild(s);
}

/* ---------- Panel ---------- */
async function abrirPanel() {
  css(); cerrarPanel();
  const d = document.createElement('div'); d.id = 'erv'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Revisión de ejercicios animados');
  d.innerHTML = '<header><h2>Revisión de ejercicios animados</h2><button class="b" data-a="cerrar">Cerrar</button></header><main><p>Cargando…</p></main>';
  document.body.appendChild(d);
  d.addEventListener('click', clicPanel); d.addEventListener('input', e => { if (e.target.id === 'erv-q') { filtro.texto = e.target.value; pag = 0; pintaLista(); } });
  let r;
  try { const l = await (await fetch(BASE + 'lista.json?t=' + Date.now())).json(); lista = l.ejercicios || {}; r = await llamar({ accion: 'lista' }); } catch (e) { r = { error: 'red' }; }
  if (!document.getElementById('erv')) return;
  if (r.error) { d.querySelector('main').innerHTML = `<div class="av">${r.error === 'permiso' ? 'Esta pantalla es solo para la administración. Tu cuenta es <b>' + esc(r.cuenta) + '</b>: pásale ese código a quien administra para que te dé de alta.' : r.error === 'sesion' ? 'Tu sesión ha caducado. Vuelve a entrar en el HUB.' : 'No se ha podido cargar la revisión. Cierra y vuelve a intentarlo.'}</div>`; return; }
  yo = r.yo; admins = r.admins || []; filas = {}; (r.filas || []).forEach(f => { filas[f.ejercicio] = f; }); pubs = {}; (r.publicados || []).forEach(f => { if (f.estado === 'publicado') pubs[f.ejercicio] = f; });
  pinta();
}
function cerrarPanel() { const d = document.getElementById('erv'); if (d) d.remove(); }
function cuenta() { const c = { todos: 0, pendiente: 0, en_curso: 0, aprobado: 0, descartado: 0 }; Object.keys(lista).forEach(id => { c.todos++; c[estadoDe(id)]++; }); return c; }
function pinta() {
  const d = document.getElementById('erv'); if (!d) return; const c = cuenta(), hechos = c.aprobado + c.descartado;
  const k = (e, n, t) => `<button class="k${filtro.estado === e ? ' s' : ''}" data-a="filtro" data-e="${e}"><b>${n}</b><small>${t}</small></button>`;
  d.querySelector('header').innerHTML = `<h2>Revisión de ejercicios animados</h2><small>${esc(yo && (yo.nombre || yo.cuenta))}</small>${porSubir().length ? `<button class="b p" data-a="subirtodos">Subir los ${porSubir().length} aprobados a la biblioteca</button>` : ''}<button class="b" data-a="siguiente">Abrir el siguiente pendiente</button><button class="b" data-a="cerrar">Cerrar</button>`;
  d.querySelector('main').innerHTML = `<div class="ks" style="padding-left:0">${k('todos', c.todos, 'Todos')}${k('pendiente', c.pendiente, 'Pendientes')}${k('en_curso', c.en_curso, 'A medias')}${k('aprobado', c.aprobado, 'Aprobados')}${k('descartado', c.descartado, 'Descartados')}</div>
  <div class="barra" style="padding-left:0"><input id="erv-q" type="search" placeholder="Buscar por entrenador, nombre o número" aria-label="Buscar" value="${esc(filtro.texto)}"><div class="progreso" title="Revisados"><i style="width:${c.todos ? (100 * hechos / c.todos).toFixed(1) : 0}%"></i></div><small>${hechos} de ${c.todos} revisados</small></div><div id="erv-l"></div>`;
  pintaLista();
}
function visibles() {
  const t = filtro.texto.trim().toLowerCase();
  return Object.keys(lista).filter(id => (filtro.estado === 'todos' || estadoDe(id) === filtro.estado) && (!t || id.includes(t) || String(lista[id].titulo).toLowerCase().includes(t))).sort((a, b) => b - a);
}
function pintaLista() {
  const l = document.getElementById('erv-l'); if (!l) return; const v = visibles(), n = Math.max(1, Math.ceil(v.length / POR_PAG)); pag = Math.min(pag, n - 1);
  l.innerHTML = (v.length ? `<div class="g">${v.slice(pag * POR_PAG, (pag + 1) * POR_PAG).map(id => { const e = EST[estadoDe(id)], f = filas[id]; return `<button class="c" data-a="detalle" data-id="${id}"><img loading="lazy" alt="" src="${BASE}${id}.jpg?v=${lista[id].version || 1}"><div><strong>${esc(lista[id].titulo)}</strong><small>N.º ${id}</small><br><span class="et" style="background:${e[1]}">${e[0]}</span>${pubs[id] ? ' <span class="et" style="background:#0e7490">En la biblioteca</span>' : ''}${f && f.por ? ` <small>${esc(quien(f.por))}, ${fecha(f.actualizado)}</small>` : ''}</div></button>`; }).join('')}</div>` : '<p>No hay ejercicios con ese filtro.</p>')
    + (n > 1 ? `<div class="barra" style="justify-content:center;padding-top:14px"><button class="b" data-a="pag" data-d="-1"${pag ? '' : ' disabled'}>Anterior</button><small>Página ${pag + 1} de ${n}</small><button class="b" data-a="pag" data-d="1"${pag < n - 1 ? '' : ' disabled'}>Siguiente</button></div>` : '');
}
function detalle(id) {
  const d = document.getElementById('erv'); if (!d) return; const v = d.querySelector('.det'); if (v) v.remove();
  const f = filas[id] || {}, e = estadoDe(id), x = document.createElement('div'); x.className = 'det';
  x.innerHTML = `<div class="fila" style="margin-top:0;justify-content:space-between"><small>N.º ${id}</small><button class="b" data-a="cerrardet">Cerrar ficha</button></div><img alt="" src="${BASE}${id}.jpg?v=${lista[id].version || 1}"><h3>${esc(lista[id].titulo)}</h3>
  <span class="et" style="background:${EST[e][1]}">${EST[e][0]}</span>${f.por ? ` <small>Último cambio: ${esc(quien(f.por))}, ${fecha(f.actualizado)}</small>` : ''}
  <div class="fila"><button class="b p" data-a="pizarra" data-id="${id}">Abrir en la pizarra</button><button class="b" data-a="inicial" data-id="${id}" title="Campo, material y fichas en su sitio, sin animación: la haces tú">Solo posición inicial</button><button class="b" data-a="borrador" data-id="${id}" title="Abre la animación automática, sin lo corregido">Borrador automático</button></div>${pubs[id] ? `<div class="fila"><span class="et" style="background:#0e7490">En la biblioteca (versión ${pubs[id].version})</span><button class="b" data-a="retirar" data-id="${id}">Quitar de la biblioteca (vuelve el antiguo)</button></div>` : ''}
  <label for="erv-nota"><small>Nota (qué falla, qué falta)</small></label><textarea id="erv-nota">${esc(f.nota || '')}</textarea>
  <div class="fila"><button class="b" data-a="estado" data-id="${id}" data-e="pendiente">Dejar pendiente</button><button class="b" data-a="estado" data-id="${id}" data-e="descartado">Descartar (se queda con imagen fija)</button></div>
  <small>«Subir a la biblioteca» está en la barra de la pizarra: sustituye al antiguo, con reproductor y 3D.</small>`;
  d.appendChild(x);
}
async function ponEstado(id, estado) {
  const nota = (document.getElementById('erv-nota') || {}).value;
  const r = await llamar({ accion: 'guardar', id: +id, estado, nota }).catch(() => ({ error: 'red' }));
  if (r.error) return avisa('No se ha podido guardar. Vuelve a intentarlo.', 'error');
  filas[id] = Object.assign(filas[id] || {}, r.fila); pinta(); detalle(id); avisa('Guardado.', 'success');
}
function clicPanel(ev) {
  const b = ev.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, id = b.dataset.id;
  if (a === 'cerrar') cerrarPanel();
  else if (a === 'filtro') { filtro.estado = b.dataset.e; pag = 0; pinta(); }
  else if (a === 'pag') { pag += +b.dataset.d; pintaLista(); document.querySelector('#erv main').scrollTop = 0; }
  else if (a === 'detalle') detalle(id);
  else if (a === 'cerrardet') b.closest('.det').remove();
  else if (a === 'estado') ponEstado(id, b.dataset.e);
  else if (a === 'pizarra') aPizarra(id, false);
  else if (a === 'inicial') aPizarra(id, 'inicial');
  else if (a === 'retirar') retirar(id);
  else if (a === 'borrador') { if (!filas[id] || !filas[id].actualizado || confirm('Se abrirá la animación automática, sin lo que hayáis corregido. Lo corregido no se borra hasta que guardes. ¿Seguir?')) aPizarra(id, true); }
  else if (a === 'subirtodos') subirAprobados();
  else if (a === 'siguiente') { const s = Object.keys(lista).filter(i => estadoDe(i) === 'pendiente').sort((x, y) => y - x)[0]; if (s) aPizarra(s, false); else avisa('No queda ninguno pendiente.', 'info'); }
}

/* ---------- En la pizarra ---------- */
async function aPizarra(id, deCero) {
  let bd = null, base = null;
  try {
    base = await (await fetch(`${BASE}pizarra/${id}.json?v=${lista[id].version || 1}`)).json();
    if (!deCero) { const r = await llamar({ accion: 'leer', id: +id }); if (r.error) throw new Error(r.error); if (r.fila && r.fila.board_data) bd = r.fila.board_data; }
  } catch (e) { console.error(e); return enFicha('No se ha podido abrir el ejercicio (' + (base ? 'servidor: ' : 'borrador: ') + (e && e.message) + '). Vuelve a intentarlo.'); }
  if (!base || !base.board_data) return enFicha('El borrador de este ejercicio no está disponible.');
  const corregido = !!bd; bd = bd || base.board_data;
  if (deCero === 'inicial') { bd = JSON.parse(JSON.stringify(base.board_data)); bd.animFrames = bd.animFrames.slice(0, 1); bd.guion = (bd.guion || []).filter(g => g.f === 0); }
  cerrarPanel();
  try { const t = document.querySelector('.main-tab.pizarra'); if (t && typeof cambiarModulo === 'function' && !document.getElementById('modulo-pizarra').classList.contains('active')) cambiarModulo('pizarra', t); } catch (e) { console.error(e); }
  for (let i = 0; i < 40 && !(document.getElementById('ej-tab-pizarra') && typeof ejP !== 'undefined'); i++) await new Promise(r => setTimeout(r, 100));
  if (!document.getElementById('ej-tab-pizarra') || typeof ejProyCargarFase !== 'function') return avisa('No se ha podido abrir la Pizarra. Entra en la pestaña Pizarra y pulsa otra vez «Revisión de animados».', 'warning');
  try {
  ejShowTab('pizarra', document.querySelector('.ej-nav-btn[title=Pizarra]'));
  ejProyCargarFase({ id: null, board_data: bd });
  if (typeof ejFrameGo === 'function' && ejP.frames.length) ejFrameGo(0);
  } catch (e) { console.error(e); return avisa('No se ha podido cargar el dibujo en la Pizarra: ' + (e && e.message), 'error'); }
  actual = { id, titulo: lista[id].titulo, video: base.video, guion: (bd.guion || []).map(g => ({ f: g.f, t: g.t })), corregido };
  barra();
}
function enFicha(t) { const d = document.querySelector('#erv .det'); if (d) { let m = d.querySelector('.av'); if (!m) { m = document.createElement('div'); m.className = 'av'; m.style.margin = '10px 0'; m.setAttribute('role', 'alert'); d.insertBefore(m, d.children[1]); } m.textContent = t; } avisa(t, 'error'); }
function barra() {
  quitaBarra(); if (!actual) return; css();
  const b = document.createElement('div'); b.id = 'erv-bar'; b.setAttribute('role', 'toolbar'); b.setAttribute('aria-label', 'Revisión');
  b.innerHTML = `<span>Revisando${actual.corregido ? ' (ya corregido)' : ''}:</span><b title="${esc(actual.titulo)}">${esc(actual.titulo)}</b>${actual.video ? '<button data-a="video">Ver vídeo original</button>' : ''}<button data-a="textos">Textos de las fases</button><button data-a="medias">Guardar a medias</button><button class="p" data-a="subir">Subir a la biblioteca</button><button data-a="salir">Volver a la lista</button>`;
  b.addEventListener('click', ev => { const x = ev.target.closest('[data-a]'); if (!x) return; const a = x.dataset.a; if (a === 'video') video(); else if (a === 'textos') textos(); else if (a === 'medias') guardar('en_curso'); else if (a === 'subir') subir(); else if (a === 'salir') salir(); });
  document.body.appendChild(b);
}
function quitaBarra() { ['erv-bar', 'erv-vid', 'erv-txt'].forEach(i => { const e = document.getElementById(i); if (e) e.remove(); }); }
function salir() { actual = null; quitaBarra(); abrirPanel(); }
function video() {
  const v0 = document.getElementById('erv-vid'); if (v0) return v0.remove();
  const v = document.createElement('div'); v.id = 'erv-vid';
  v.innerHTML = `<div><span>Vídeo original</span><button aria-label="Cerrar vídeo">×</button></div><video controls loop muted playsinline src="${esc(actual.video)}"></video>`;
  v.querySelector('button').onclick = () => v.remove(); document.body.appendChild(v);
}
function textos() {
  const n = ejP.frames.length, m = document.createElement('div'); m.id = 'erv-txt';
  m.innerHTML = `<div><h3 style="margin:0 0 6px">Textos de las fases</h3><p style="margin:0 0 8px;color:#94a3b8">Una línea por texto: el número del paso en el que aparece (de 1 a ${n}), dos puntos y el texto.</p><textarea aria-label="Textos de las fases">${esc(actual.guion.map(g => (g.f + 1) + ': ' + g.t).join('\n'))}</textarea><div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px"><button class="b" data-x="no" style="padding:8px 12px">Cancelar</button><button class="b" data-x="si" style="padding:8px 12px;background:#16a34a;color:#fff;border:0;border-radius:8px">Aceptar</button></div></div>`;
  m.addEventListener('click', ev => { const x = ev.target.dataset.x; if (!x) return; if (x === 'si') { actual.guion = m.querySelector('textarea').value.split('\n').map(l => { const k = l.match(/^\s*(\d+)\s*[:.)-]\s*(.+)$/); return k ? { f: Math.max(0, Math.min(n - 1, +k[1] - 1)), t: k[2].trim() } : null; }).filter(Boolean).sort((a, b) => a.f - b.f); avisa('Textos cambiados. Se guardan al guardar el ejercicio.', 'info'); } m.remove(); });
  document.body.appendChild(m);
}
async function guardar(estado) {
  if (!actual) return;
  if (typeof ejFrameStop === 'function') ejFrameStop();
  if (typeof ejFrameSaveCurrent === 'function' && ejP.animMode) ejFrameSaveCurrent();
  const bd = JSON.parse(JSON.stringify(ejProyBoardDataActual()));
  bd.animFrames = JSON.parse(JSON.stringify(ejP.frames)); bd.animMode = true;
  const n = bd.animFrames.length; bd.guion = actual.guion.filter(g => g.f < n);
  if (estado === 'aprobado' && n < 2) return avisa('La animación necesita al menos 2 pasos para darla por buena.', 'warning');
  const r = await llamar({ accion: 'guardar', id: +actual.id, estado, board_data: bd }).catch(() => ({ error: 'red' }));
  if (r.error) return avisa(r.error === 'grande' ? 'El dibujo es demasiado grande para guardarlo.' : 'No se ha podido guardar. No cierres la pizarra y vuelve a intentarlo.', 'error');
  filas[actual.id] = Object.assign(filas[actual.id] || {}, r.fila); actual.corregido = true;
  avisa(estado === 'aprobado' ? 'Guardado como versión buena.' : 'Guardado a medias.', 'success');
  if (estado === 'aprobado') salir(); else barra();
}

/* ---------- Subir a la biblioteca: imagen, reproductor y 3D ---------- */
function svgDe(bd, num) { // pinta el dibujo sin selección ni ayudas y devuelve el SVG y el color de cada ficha
  const svg = document.getElementById('ej-svg'), K = ['players', 'lines', 'shapes', 'texts', 'equipment', 'connections', 'showEII', 'selectedId', 'multiSel', '_exporting', 'animMode'], antes = {}; K.forEach(k => antes[k] = ejP[k]);
  const c = JSON.parse(JSON.stringify(bd)); let html = '', col = {};
  try {
    ejP.players = ejColoresResolver((c.players || []).map(p => p.gk ? Object.assign({}, p, { number: 1 }) : p)); for (const k of ['lines', 'shapes', 'texts', 'equipment', 'connections']) ejP[k] = c[k] || [];
    ejP.showEII = false; ejP.selectedId = null; ejP.multiSel = []; ejP._exporting = true; ejP.animMode = false;
    ejRenderSVG(); html = svg.innerHTML;
    for (const p of ejP.players) { const gk = p.number == 1 && p.team !== 'tarea' && !p.colorFijo, f = ejFichaColores(p, gk ? (ejEsRival(p) ? ejP.rivalGkColor : ejP.myGkColor) : p.color); col[p.id] = { c: f.fill, t: f.texto || (['yellow', 'white', 'atletico', 'juventus'].includes(p.color) ? '#1e293b' : '#fff') }; }
  } finally { K.forEach(k => ejP[k] = antes[k]); ejRenderSVG(); }
  const pre = 's' + (num || actual.id) + 'r-';
  return { html: html.replace(/>\s+</g, '><').replace(/(\s)id="([^"]+)"/g, '$1id="' + pre + '$2"').replace(/url\(#([^)]+)\)/g, 'url(#' + pre + '$1)').replace(/href="#([^"]+)"/g, 'href="#' + pre + '$1"'), col };
}
function d3De(bd, F, col, viejo, base) { // datos del 3D: lo fijo sale del original; balones, golpeos y fichas, de lo corregido
  const r3 = v => +v.toFixed(3), m = viejo.m, zx = viejo.zx, zy = viejo.zy, w = viejo.cesped.w, h = viejo.cesped.h, fx = v => r3((v - zx) / w), fy = v => r3((v - zy) / h);
  const pint = [];
  for (const s of bd.shapes || []) { if (s.type !== 'rect' && s.cx == null) continue; const p = s.type === 'rect' ? [[s.x, s.y], [s.x + s.w, s.y], [s.x + s.w, s.y + s.h], [s.x, s.y + s.h], [s.x, s.y]] : Array.from({ length: 25 }, (_, i) => [s.cx + Math.cos(i * Math.PI / 12) * s.rx, s.cy + Math.sin(i * Math.PI / 12) * s.ry]); pint.push({ p: p.map(q => [fx(q[0]), fy(q[1])]), c: s.color, g: 1, f: s.fill && s.fill !== 'none' ? s.fill : null }); }
  for (const l of bd.lines || []) if (l.x1 != null) pint.push({ p: [[fx(l.x1), fy(l.y1)], [fx(l.x2), fy(l.y2)]], c: l.color, g: 1 });
  // material y porterías: las del original que sigan en el dibujo, movidas si se han movido
  const eq0 = (base.equipment || []).filter(e => e.eqType !== 'ball'), port = [], mate = []; let ip = 0, im = 0;
  eq0.forEach(e0 => { const esPort = /^goal|smallGoal/.test(e0.eqType), o = esPort ? viejo.port[ip++] : viejo.mate[im++], e = (bd.equipment || []).find(x => x.id === e0.id); if (!o || !e) return; const n = Object.assign({}, o, { x: r3(o.x + (e.x - e0.x) / w), y: r3(o.y + (e.y - e0.y) / h) }); (esPort ? port : mate).push(n); });
  const bolas = (bd.equipment || []).filter(e => e.eqType === 'ball').map(e => e.id), n = F.length - 1, en = (f, id) => f.equipment.find(e => e.id === id);
  const mov = bolas.filter(id => F.some(f => { const q = en(f, id), o = en(F[0], id); return q && o && (q.x !== o.x || q.y !== o.y); }));
  const chut = [];
  mov.forEach(id => { for (let s = 0; s < n; s++) { const A = en(F[s], id), B = en(F[s + 1], id); if (!A || !B) continue; const l = Math.hypot(B.x - A.x, B.y - A.y); if (l * m < 2.5) continue; const J = F[s].players.map((p, i) => [Math.hypot(p.x - A.x, p.y - A.y) * m, i]).sort((a, b) => a[0] - b[0])[0]; if (!J) continue; const P = F[s + 1].players[J[1]]; if (J[0] < 4 && P && Math.hypot(P.x - B.x, P.y - B.y) * m > 3) chut.push([s, J[1], l * m > 14 ? 1 : .45]); } });
  chut.sort((a, b) => a[0] - b[0]);
  return { X: viejo.X, Y: viejo.Y, m, zx, zy, cesped: viejo.cesped, pint, mate, port, bolas: mov.concat(bolas.filter(i => !mov.includes(i))), mov: mov.length, chut, altos: [], jug: bd.players.map(p => ({ c: (col[p.id] || { c: '#1e293b' }).c, t: (col[p.id] || { t: '#fff' }).t, txt: String(p.gk ? 1 : (p.number == null ? '' : p.number)), gk: !!p.gk })) };
}
function aJpg(svgHtml) {
  return new Promise((ok, no) => { const img = new Image(), u = URL.createObjectURL(new Blob(['<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 800 500" width="800" height="500">' + svgHtml + '</svg>'], { type: 'image/svg+xml' }));
    img.onload = () => { try { const c = document.createElement('canvas'); c.width = 800; c.height = 500; const x = c.getContext('2d'); x.fillStyle = '#1a8540'; x.fillRect(0, 0, 800, 500); x.drawImage(img, 0, 0, 800, 500); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', .88).split(',')[1]); } catch (e) { no(e); } };
    img.onerror = () => { URL.revokeObjectURL(u); no(new Error('imagen')); }; img.src = u; });
}
async function paquete(id, bd, velocidad) { // lo que ve el cliente: reproductor, 3D e imagen, a partir del dibujo de la pizarra
  const v = lista[id].version || 1, viejo = await (await fetch(`${BASE}${id}.json?v=${v}`)).json(), base = await (await fetch(`${BASE}pizarra/${id}.json?v=${v}`)).json();
  const F = bd.animFrames.map(f => ({ players: (f.players || []).map(o => ({ id: o.id, x: o.x, y: o.y })), equipment: (f.equipment || []).map(o => ({ id: o.id, x: o.x, y: o.y })), trajectories: f.trajectories || [] }));
  const g = bd.guion || [], dib = svgDe(bd, id);
  const datos = { dur: Math.round((velocidad || 800) * 1.2), fases: g.length && g[0].f === 0 ? g : [{ f: 0, t: lista[id].titulo || '' }].concat(g), d3: d3De(bd, F, dib.col, viejo.d3, base.board_data), F, svg: dib.html };
  return { datos, imagen: await aJpg(dib.html) };
}
const porSubir = () => Object.keys(lista).filter(id => estadoDe(id) === 'aprobado' && !pubs[id]).sort((a, b) => a - b);
let subiendo = false;
async function subirAprobados() {
  const ids = porSubir(); if (!ids.length || subiendo) return;
  if (!confirm('Se van a subir a la biblioteca los ' + ids.length + ' ejercicios aprobados que aún no están. Sustituyen a los antiguos y los verán todos los clientes. ¿Seguir?')) return;
  try { const t = document.querySelector('.main-tab.pizarra'); if (t && typeof cambiarModulo === 'function' && !document.getElementById('modulo-pizarra').classList.contains('active')) cambiarModulo('pizarra', t); } catch (e) { console.error(e); }
  for (let i = 0; i < 40 && !(document.getElementById('ej-tab-pizarra') && typeof ejP !== 'undefined'); i++) await new Promise(r => setTimeout(r, 100));
  if (!document.getElementById('ej-tab-pizarra') || typeof ejProyCargarFase !== 'function') return avisa('No se ha podido abrir la Pizarra. Entra en la pestaña Pizarra y pulsa otra vez «Revisión de animados».', 'warning');
  try { ejShowTab('pizarra', document.querySelector('.ej-nav-btn[title=Pizarra]')); } catch (e) { console.error(e); }
  subiendo = true; const mal = []; let bien = 0;
  const pon = t => { const b = document.querySelector('#erv [data-a=subirtodos]'); if (b) { b.disabled = true; b.textContent = t; } };
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i]; pon('Subiendo ' + (i + 1) + ' de ' + ids.length + '…');
    try {
      const r = await llamar({ accion: 'leer', id: +id }); if (r.error) throw new Error(r.error);
      const g = r.fila && r.fila.board_data; if (!g || !Array.isArray(g.animFrames) || g.animFrames.length < 2) throw new Error('sin animación guardada');
      ejProyCargarFase({ id: null, board_data: g }); if (typeof ejFrameGo === 'function' && ejP.frames.length) ejFrameGo(0);
      const bd = JSON.parse(JSON.stringify(ejProyBoardDataActual())); bd.animFrames = JSON.parse(JSON.stringify(ejP.frames)); bd.animMode = true; bd.guion = (g.guion || []).filter(x => x.f < bd.animFrames.length);
      const p = await paquete(id, bd, ejP.playSpeed), s = await llamar({ accion: 'publicar', id: +id, board_data: bd, datos: p.datos, imagen: p.imagen });
      if (s.error) throw new Error(s.error);
      filas[id] = Object.assign(filas[id] || {}, s.fila); pubs[id] = s.publicado; bien++;
    } catch (e) { console.error(id, e); mal.push('N.º ' + id + ' ' + (lista[id].titulo || '') + ' (' + (e && e.message) + ')'); }
  }
  subiendo = false; pinta();
  const m = document.querySelector('#erv main'); if (m) { const a = document.createElement('div'); a.className = 'av'; a.setAttribute('role', 'status'); a.innerHTML = '<b>' + bien + ' de ' + ids.length + ' subidos a la biblioteca.</b>' + (mal.length ? ' No se han podido subir:<br>' + mal.map(esc).join('<br>') : ''); m.prepend(a); }
}
async function subir() {
  if (!actual) return;
  if (typeof ejFrameStop === 'function') ejFrameStop();
  if (typeof ejFrameSaveCurrent === 'function' && ejP.animMode) ejFrameSaveCurrent();
  if (ejP.frames.length < 2) return avisa('La animación necesita al menos 2 pasos para subirla.', 'warning');
  if (!confirm('Se va a subir a la biblioteca «' + actual.titulo + '». Sustituye al antiguo y lo verán todos los clientes. ¿Seguir?')) return;
  const b = document.querySelector('#erv-bar [data-a=subir]'); if (b) { b.disabled = true; b.textContent = 'Subiendo…'; }
  try {
    if (typeof ejFrameGo === 'function') ejFrameGo(0);
    const bd = JSON.parse(JSON.stringify(ejProyBoardDataActual())); bd.animFrames = JSON.parse(JSON.stringify(ejP.frames)); bd.animMode = true;
    const n = bd.animFrames.length; bd.guion = actual.guion.filter(g => g.f < n);
    const { datos, imagen } = await paquete(actual.id, bd, ejP.playSpeed);
    const r = await llamar({ accion: 'publicar', id: +actual.id, board_data: bd, datos, imagen });
    if (r.error) throw new Error(r.error);
    filas[actual.id] = Object.assign(filas[actual.id] || {}, r.fila); pubs[actual.id] = r.publicado;
    avisa('Subido a la biblioteca (versión ' + r.publicado.version + '). Los clientes ya ven la versión nueva.', 'success'); salir();
  } catch (e) { console.error(e); avisa('No se ha podido subir (' + (e && e.message) + '). No cierres la pizarra y vuelve a intentarlo.', 'error'); if (b) { b.disabled = false; b.textContent = 'Subir a la biblioteca'; } }
}
async function retirar(id) {
  if (!confirm('Los clientes volverán a ver el ejercicio antiguo. Lo corregido no se borra. ¿Seguir?')) return;
  const r = await llamar({ accion: 'retirar', id: +id }).catch(() => ({ error: 'red' }));
  if (r.error) return enFicha('No se ha podido quitar de la biblioteca. Vuelve a intentarlo.');
  delete pubs[id]; pinta(); detalle(id); avisa('Quitado de la biblioteca.', 'success');
}

function boton() {
  css(); if (document.getElementById('erv-btn')) return;
  const b = document.createElement('button'); b.id = 'erv-btn'; b.type = 'button'; b.textContent = 'Revisión de animados'; b.onclick = abrirPanel; document.body.appendChild(b);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boton); else boton();
window.ejRevision = { abrir: abrirPanel, aPizarra };
})();
