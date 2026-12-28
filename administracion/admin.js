// Administrador propio de TopLiderCoach: suscriptores, pagos y bajas. No depende de WordPress.
// Aquí no hay ningún dato de clientes: todo lo da la función «suscriptores», y solo a la cuenta de administración.
(function () {
'use strict';
var BASE = 'https://cqteodxyvavyroxeshoz.supabase.co', CLAVE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNxdGVvZHh5dmF2eXJveGVzaG96Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjUyNzc2OTksImV4cCI6MjA4MDg1MzY5OX0.8sJC6twae2pnrf8NDVlOV2KnSOhBC1RrqWC0IiuE614', GUARDA = 'tlc-administracion';
var app = document.getElementById('app'), D = null, vista = 'resumen', orden = ['fecha', 1], tope = 100, F = { q: '', ver: 'dentro', cobra: '', plan: '' };
var eur = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', useGrouping: 'always' }), num = new Intl.NumberFormat('es-ES', { useGrouping: 'always' });

function el(t, p, h) {
  var e = document.createElement(t);
  for (var k in p || {}) { if (p[k] === null || p[k] === undefined) continue; if (k === 'class') e.className = p[k]; else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), p[k]); else e.setAttribute(k, p[k]); }
  [].concat(h === undefined ? [] : h).forEach(function (x) { if (x !== null && x !== undefined) e.append(x); });
  return e;
}
function dia(f) { return f ? new Date(f).toLocaleDateString('es-ES', { timeZone: 'Europe/Madrid', day: '2-digit', month: '2-digit', year: 'numeric' }) : '—'; }
function hora(f) { return f ? new Date(f).toLocaleString('es-ES', { timeZone: 'Europe/Madrid', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'nunca'; }
function mesDe(f) { return f ? new Date(f).toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' }).slice(0, 7) : ''; }

/* ---------- Entrar ---------- */
function sesion() { try { return JSON.parse(localStorage.getItem(GUARDA)); } catch (e) { return null; } }
function guardar(s) { if (s) localStorage.setItem(GUARDA, JSON.stringify({ a: s.access_token, r: s.refresh_token })); else localStorage.removeItem(GUARDA); }
function auth(tipo, datos) {
  return fetch(BASE + '/auth/v1/token?grant_type=' + tipo, { method: 'POST', headers: { apikey: CLAVE, 'Content-Type': 'application/json' }, body: JSON.stringify(datos) })
    .then(function (r) { return r.json().then(function (j) { if (!r.ok) { var e = new Error(j.error_code || j.msg || 'error'); e.estado = r.status; throw e; } guardar(j); return j; }); });
}
function funcion(datos, token) {
  return fetch(BASE + '/functions/v1/suscriptores', { method: 'POST', headers: { apikey: CLAVE, Authorization: 'Bearer ' + (token || CLAVE), 'Content-Type': 'application/json' }, body: JSON.stringify(datos) })
    .then(function (r) { return r.json().then(function (j) { if (!r.ok) { var e = new Error(j.error || 'error'); e.estado = r.status; throw e; } return j; }); });
}
function pedir(datos) {
  var s = sesion(); if (!s) { entrar(); return Promise.reject(new Error('sin sesión')); }
  return funcion(datos, s.a).catch(function (e) {
    if (e.estado !== 401) throw e;
    return auth('refresh_token', { refresh_token: s.r }).then(function (j) { return funcion(datos, j.access_token); }).catch(function (e2) {
      if (e2.estado >= 400 && e2.estado < 500) { guardar(null); entrar('Vuelve a entrar para seguir.'); } throw e2;
    });
  });
}
function entrar(aviso) {
  var c = el('input', { type: 'email', name: 'email', autocomplete: 'username', required: '' }), p = el('input', { type: 'password', name: 'password', autocomplete: 'current-password', required: '' });
  var b = el('button', { class: 'btn', type: 'submit' }, 'Entrar'), m = el('p', { class: 'mal', role: 'alert' }, aviso || '');
  app.replaceChildren(el('div', { class: 'entrada' }, [el('h1', {}, 'Administración'), el('p', { class: 'gris' }, 'TopLiderCoach. Solo para la cuenta de administración.'),
    el('form', { onsubmit: function (ev) {
      ev.preventDefault(); b.disabled = true; m.textContent = '';
      auth('password', { email: c.value.trim(), password: p.value }).then(cargar).catch(function (e) { b.disabled = false; m.textContent = e.estado === 400 ? 'El correo o la contraseña no son correctos.' : e.estado === 429 ? 'Demasiados intentos. Espera unos minutos.' : 'No se ha podido entrar. Prueba otra vez.'; });
    } }, [el('label', {}, ['Correo', c]), el('label', {}, ['Contraseña', p]), b, m])]));
  c.focus();
}
function activar(token) {
  var p = el('input', { type: 'password', autocomplete: 'new-password', minlength: '12', required: '' }), q = el('input', { type: 'password', autocomplete: 'new-password', minlength: '12', required: '' });
  var b = el('button', { class: 'btn', type: 'submit' }, 'Crear mi acceso'), m = el('p', { class: 'mal', role: 'alert' });
  app.replaceChildren(el('div', { class: 'entrada' }, [el('h1', {}, 'Crea tu acceso'), el('p', { class: 'gris' }, 'Elige una contraseña de 12 caracteres o más, que no uses en otro sitio. Solo la sabrás tú.'),
    el('form', { onsubmit: function (ev) {
      ev.preventDefault(); m.textContent = '';
      if (p.value !== q.value) { m.textContent = 'Las dos contraseñas no son iguales.'; return; }
      b.disabled = true;
      funcion({ accion: 'activar', token: token, password: p.value }).then(function (r) { history.replaceState(null, '', location.pathname); return auth('password', { email: r.email, password: p.value }); }).then(cargar)
        .catch(function (e) { b.disabled = false; m.textContent = e.message === 'enlace' ? 'Este enlace ya se ha usado o ha caducado. Pide otro.' : e.message === 'corta' ? 'La contraseña tiene que tener 12 caracteres o más.' : 'No se ha podido crear. Prueba otra vez.'; });
    } }, [el('label', {}, ['Contraseña nueva', p]), el('label', {}, ['Repítela', q]), b, m])]));
  p.focus();
}

/* ---------- Datos ---------- */
var PAGA = { stripe: 'Tarjeta', paypal: 'PayPal', mano: 'Puesto a mano', prueba: 'Prueba gratis' }, ESTADO = { active: 'Activo', cancelled: 'Cancelado', expired: 'Caducado', pending: 'Sin terminar' };
var AV = {
  devuelto_vivo: ['Se le devolvió el dinero, pero Stripe le volverá a cobrar', 1], paga_no_entra: ['Paga y no puede entrar', 1], dos_cobros: ['Tiene dos suscripciones cobrándose a la vez', 1], cobro_fallido: ['Ha fallado el último cobro', 1],
  paypal_parado: ['Tiene acceso por PayPal, pero no se ve un pago reciente'], entra_sin_cobro: ['Entra, pero su suscripción de Stripe ya no existe o ha terminado'], sin_enlazar: ['Paga en Stripe y no sabemos qué cuenta es'],
  fecha_distinta: ['La fecha de fin no coincide con la de Stripe'], sin_fin: ['Activo sin fecha de fin']
};
function cargar() {
  app.replaceChildren(el('p', { class: 'espera' }, 'Cargando suscriptores…'));
  return pedir({ accion: 'panel' }).then(function (j) { D = j; D.porId = {}; (D.gente || []).forEach(function (p) { D.porId[p.m] = p; }); pintar(); })
    .catch(function (e) { if (!sesion()) return; app.replaceChildren(el('div', { class: 'espera' }, [el('p', {}, e.message === 'permiso' ? 'Esta cuenta no es de administración.' : 'No se han podido cargar los datos.'), el('button', { class: 'btn', onclick: cargar }, 'Probar otra vez'), ' ', el('button', { class: 'btn dos', onclick: salir }, 'Salir')])); });
}
function salir() { var s = sesion(); if (s) fetch(BASE + '/auth/v1/logout?scope=local', { method: 'POST', headers: { apikey: CLAVE, Authorization: 'Bearer ' + s.a } }).catch(function () {}); guardar(null); D = null; entrar(); }
function tabla(cab, filas) { return el('div', { class: 'tabla' }, el('table', {}, [el('thead', {}, el('tr', {}, cab.map(function (c) { return el('th', { class: c[1] || null, scope: 'col' }, c[0]); }))), el('tbody', {}, filas)])); }
function fila(c) { return el('tr', {}, c.map(function (x) { return Array.isArray(x) && x.clase ? el('td', { class: x.clase }, x) : el('td', {}, x); })); }
function cl(clase, x) { var a = [].concat(x); a.clase = clase; return a; }
function cifra(t, v, s) { return el('div', { class: 'cifra' }, [el('span', { class: 'gris' }, t), el('b', {}, v), s ? el('span', { class: 'gris' }, s) : null]); }
function suma(l) { return eur.format(l.reduce(function (a, p) { return a + (+p.precio || 0); }, 0)); }
function aStripe(p) { return p && /^cus_/.test(p.cliente || '') ? el('a', { href: 'https://dashboard.stripe.com/customers/' + encodeURIComponent(p.cliente), target: '_blank', rel: 'noopener noreferrer' }, 'Ver en Stripe') : null; }

/* ---------- Vistas ---------- */
var VISTAS = [['resumen', 'Resumen'], ['gente', 'Suscriptores'], ['pagos', 'Pagos y bajas'], ['revisar', 'Para revisar'], ['cancelados', 'Cancelados que aún entran']];
function pintar() {
  var c = D.config || {}, cuerpo = el('main');
  app.replaceChildren(el('div', { class: 'barra' }, el('div', {}, [el('div', { class: 'marca' }, 'TopLiderCoach'), el('nav', { 'aria-label': 'Secciones' }, VISTAS.map(function (v) { return el('button', { type: 'button', 'aria-current': v[0] === vista ? 'page' : null, onclick: function () { vista = v[0]; tope = 100; pintar(); scrollTo(0, 0); } }, v[1]); })), el('button', { class: 'btn dos', type: 'button', onclick: salir }, 'Salir')])), cuerpo);
  ({ resumen: resumen, gente: gente, pagos: pagos, revisar: revisar, cancelados: cancelados })[vista](cuerpo);
  cuerpo.append(el('p', { class: 'gris' }, 'Datos de las ' + hora(c.ultima_web) + '. Se actualizan solos cada hora.' + (c.ultimo_error ? ' En la última copia falló: ' + c.ultimo_error : '')));
}
function resumen(T) {
  var g = D.gente || [], h = D.hoy || {}, m0 = (D.meses || [])[0] || {}, ya = Date.now(), este = mesDe(new Date()), s = new Date(); s.setDate(1); s.setMonth(s.getMonth() + 1); var otro = mesDe(s);
  var ren = g.filter(function (p) { return p.renueva && p.fecha; }), mes = ren.filter(function (p) { return mesDe(p.fecha) === este && new Date(p.fecha) >= ya; }), sig = ren.filter(function (p) { return mesDe(p.fecha) === otro; }), dentro = g.filter(function (p) { return p.entra; });
  T.append(el('h1', {}, 'Resumen'), el('div', { class: 'cifras' }, [
    cifra('Accesos activos', num.format(h.accesos || 0)), cifra('Ingreso mensual equivalente', eur.format(h.mensual || 0), 'Los pagos anuales, repartidos por meses'),
    cifra('Clientes nuevos este mes', num.format(m0.nuevos || 0)), cifra('Clientes que se han ido este mes', num.format(m0.bajas || 0)),
    cifra('Renuevan en lo que queda de mes', num.format(mes.length), suma(mes)), cifra('Renuevan el mes que viene', num.format(sig.length), suma(sig))]));
  var planes = {}; dentro.forEach(function (p) { var x = planes[p.plan || 'Sin plan'] = planes[p.plan || 'Sin plan'] || { t: 0 }; x.t++; x[p.cobra] = (x[p.cobra] || 0) + 1; });
  T.append(el('h2', {}, 'Accesos por plan y forma de pago'), tabla([['Plan'], ['Tarjeta', 'n'], ['PayPal', 'n'], ['Puesto a mano', 'n'], ['Prueba gratis', 'n'], ['Total', 'n']], Object.keys(planes).sort(function (a, b) { return planes[b].t - planes[a].t; }).map(function (k) { var x = planes[k]; return fila([k].concat(['stripe', 'paypal', 'mano', 'prueba', 't'].map(function (q) { return cl('n', num.format(x[q] || 0)); }))); })));
  T.append(el('h2', {}, 'Próximas renovaciones'), tabla([['Fecha'], ['Cliente'], ['Plan'], ['Cómo paga'], ['Importe', 'n']], ren.filter(function (p) { return new Date(p.fecha) >= ya; }).sort(function (a, b) { return new Date(a.fecha) - new Date(b.fecha); }).slice(0, 12).map(function (p) { return fila([cl('f', dia(p.fecha)), p.nombre || p.email || '—', p.plan || '—', PAGA[p.cobra], cl('n', eur.format(p.precio || 0))]); })));
}
var COL = [['nombre', 'Cliente'], ['plan', 'Plan'], ['precio', 'Precio', 'n'], ['cobra', 'Cómo paga'], ['estado', 'Estado'], ['fecha', 'Renueva o acaba'], ['desde', 'Desde'], ['total', 'Total pagado', 'n'], ['uso', 'Usó el planificador']];
function gente(T) {
  var caja = el('div'), planes = []; (D.gente || []).forEach(function (p) { if (p.plan && planes.indexOf(p.plan) < 0) planes.push(p.plan); });
  function sel(k, n, o) { var s = el('select', { 'aria-label': n, onchange: function () { F[k] = s.value; tope = 100; lista(caja); } }, o.map(function (x) { return el('option', { value: x[0] }, x[1]); })); s.value = F[k]; return s; }
  var q = el('input', { type: 'search', placeholder: 'Buscar por nombre o correo', 'aria-label': 'Buscar por nombre o correo', oninput: function () { F.q = q.value; tope = 100; lista(caja); } }); q.value = F.q;
  T.append(el('h1', {}, 'Suscriptores'), el('div', { class: 'filtros' }, [q, sel('ver', 'Acceso', [['dentro', 'Con acceso'], ['fuera', 'Sin acceso'], ['nouso', 'Pagan y no usan el planificador'], ['', 'Todos']]),
    sel('cobra', 'Forma de pago', [['', 'Cualquier forma de pago']].concat(Object.keys(PAGA).map(function (k) { return [k, PAGA[k]]; }))), sel('plan', 'Plan', [['', 'Todos los planes']].concat(planes.sort().map(function (x) { return [x, x]; })))]), caja);
  lista(caja);
  if (D.uso_desde) T.append(el('p', { class: 'gris' }, 'El uso del planificador se mide desde el ' + dia(D.uso_desde) + '.'));
}
function lista(caja) {
  var q = F.q.trim().toLowerCase(), k = orden[0], l = (D.gente || []).filter(function (p) {
    return (!q || ((p.nombre || '') + ' ' + (p.email || '')).toLowerCase().indexOf(q) >= 0) && (!F.cobra || p.cobra === F.cobra) && (!F.plan || p.plan === F.plan) && (F.ver === '' || (F.ver === 'dentro' ? p.entra : F.ver === 'fuera' ? !p.entra : p.entra && p.renueva && !p.uso));
  });
  l.sort(function (a, b) { var x = a[k], y = b[k]; if (x === y) return 0; if (x === null || x === undefined) return 1; if (y === null || y === undefined) return -1; return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'es')) * orden[1]; });
  caja.replaceChildren(el('p', { class: 'gris' }, num.format(l.length) + (l.length === 1 ? ' resultado' : ' resultados') + '. Pulsa un nombre para ver sus pagos.'), tabla(COL.map(function (c) { return [el('button', { type: 'button', onclick: function () { orden = [c[0], orden[0] === c[0] ? -orden[1] : 1]; lista(caja); } }, c[1] + (k === c[0] ? (orden[1] > 0 ? ' ↑' : ' ↓') : '')), c[2]]; }), l.slice(0, tope).map(function (p) {
    var tr = fila([[el('button', { type: 'button', class: 'nombre', onclick: function () { ficha(tr, p); } }, p.nombre || p.email || 'Sin nombre'), p.email && p.email !== p.nombre ? el('div', { class: 'gris' }, p.email) : null], p.plan || '—', cl('n', eur.format(p.precio || 0)), PAGA[p.cobra] || '—',
      [ESTADO[p.estado] || p.estado, p.fallo ? el('div', { class: 'mal' }, 'Cobro fallido') : null], cl('f', p.fecha ? [dia(p.fecha), el('div', { class: 'gris' }, p.renueva ? 'renueva' : 'acaba')] : ['Sin fecha']), cl('f', dia(p.desde)), cl('n', eur.format(p.total || 0)), cl('f', p.uso ? dia(p.uso) : 'No')]);
    return tr;
  })));
  if (l.length > tope) caja.append(el('p', {}, el('button', { type: 'button', class: 'btn dos', onclick: function () { tope += 200; lista(caja); } }, 'Ver más')));
}
var PAGO = { complete: 'Cobrado', refunded: 'Devuelto', pending: 'Sin terminar', failed: 'Fallido', abandoned: 'Abandonado' };
function historial(m, sitio, p) {
  sitio.textContent = 'Cargando…';
  pedir({ accion: 'ficha', m: m }).then(function (f) {
    var ca = f.cambios || [], pa = f.pagos || [];
    sitio.replaceChildren(el('div', {}, [aStripe(p), pa.length ? el('ul', {}, pa.map(function (x) { return el('li', {}, dia(x.fecha) + ' · ' + eur.format(x.importe) + ' · ' + (PAGO[x.estado] || x.estado)); })) : el('p', {}, 'No tiene pagos apuntados.'),
      ca.length ? el('ul', {}, ca.map(function (x) { return el('li', {}, dia(x.fecha) + ' · ' + x.que + ': ' + (ESTADO[x.antes] || x.antes || '—') + ' → ' + (ESTADO[x.despues] || x.despues || '—')); })) : null]));
  }).catch(function () { sitio.textContent = 'No se han podido cargar sus pagos. Prueba otra vez.'; });
}
function ficha(tr, p) {
  var n = tr.nextSibling; if (n && n.dataset && n.dataset.f) { n.remove(); return; }
  var td = el('td', { colspan: COL.length }); tr.after(el('tr', { 'data-f': '1' }, td)); historial(p.m, td, p);
}
function pagos(T) {
  var ms = D.meses || [], max = Math.max.apply(null, ms.map(function (m) { return +m.stripe + +m.paypal; }).concat(1));
  T.append(el('h1', {}, 'Pagos y bajas'), el('h2', {}, 'Mes a mes'), tabla([['Mes'], ['Clientes nuevos', 'n'], ['Se fueron', 'n'], ['Diferencia', 'n'], ['Con tarjeta', 'n'], ['Con PayPal', 'n'], ['Total cobrado', 'n']], ms.map(function (m) {
    var t = +m.stripe + +m.paypal, d = m.nuevos - m.bajas, b = el('span', { class: 'medida' }); b.style.width = Math.round(t / max * 110) + 'px';
    return fila([new Date(m.mes + 'T12:00:00').toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }), cl('n', num.format(m.nuevos)), cl('n', num.format(m.bajas)), cl('n', el('span', { class: d < 0 ? 'mal' : 'bien' }, (d > 0 ? '+' : '') + num.format(d))), cl('n', eur.format(m.stripe)), cl('n', eur.format(m.paypal)), cl('n', [eur.format(t), b])]);
  })), el('p', { class: 'gris' }, 'Cliente nuevo: el mes de su primer pago. Se fue: el mes en que acabó su último acceso, si ya había pagado alguna vez.'));
  var ya = Date.now(), mas = ya + 30 * 864e5, van = (D.gente || []).filter(function (p) { return p.entra && !p.renueva && p.cobra !== 'prueba' && p.cobra !== 'mano' && p.fecha && new Date(p.fecha) < mas; }).sort(function (a, b) { return new Date(a.fecha) - new Date(b.fecha); });
  T.append(el('h2', {}, 'Se van en los próximos 30 días: ' + van.length), van.length ? tabla([['Acaba'], ['Cliente'], ['Plan'], ['Cómo pagaba'], ['Total pagado', 'n']], van.map(function (p) { return fila([cl('f', dia(p.fecha)), [p.nombre || '—', el('div', { class: 'gris' }, p.email || '')], p.plan || '—', PAGA[p.cobra], cl('n', eur.format(p.total || 0))]); })) : el('p', {}, 'Nadie.'));
  T.append(el('h2', {}, 'Últimos cambios'), (D.cambios || []).length ? tabla([['Cuándo'], ['Cliente'], ['Qué'], ['Antes'], ['Ahora']], D.cambios.map(function (c) { return fila([cl('f', hora(c.fecha)), c.nombre || '—', c.que, ESTADO[c.antes] || c.antes || '—', ESTADO[c.despues] || c.despues || '—']); })) : el('p', {}, 'Todavía no hay cambios desde que se creó la lista.'));
}
function revisar(T) {
  var por = {}; (D.avisos || []).forEach(function (a) { if (a.tipo === 'sin_fin' && (D.porId[a.m] || {}).estado === 'cancelled') return; (por[a.tipo] = por[a.tipo] || []).push(a); });
  T.append(el('h1', {}, 'Para revisar'), el('p', { class: 'gris' }, 'Casos en los que el acceso y los cobros no coinciden.'));
  var hay = Object.keys(AV).filter(function (k) { return por[k]; }); if (!hay.length) T.append(el('p', {}, 'Todo cuadra.'));
  hay.forEach(function (k) {
    T.append(el('details', {}, [el('summary', { class: AV[k][1] ? 'mal' : null }, AV[k][0] + ': ' + por[k].length), el('div', {}, tabla([['Cliente'], ['Plan'], ['Detalle'], ['']], por[k].map(function (a) { return fila([[a.nombre || '—', a.email ? el('div', { class: 'gris' }, a.email) : null], a.plan || '—', a.detalle || '', aStripe(D.porId[a.m]) || '']); })))]));
  });
}
function cancelados(T) {
  var l = D.sinfin || [], cuenta = el('p', { class: 'gris' });
  function contar() { var n = l.filter(function (x) { return D.decisiones[x.membership_id]; }).length; cuenta.textContent = 'Has decidido ' + n + ' de ' + l.length + '.'; }
  T.append(el('h1', {}, 'Cancelados que aún entran'), el('p', {}, 'Estas personas cancelaron hace tiempo, pero su acceso se quedó sin fecha de fin y siguen pudiendo entrar. Marca qué hacemos con cada una. Tu elección se guarda, pero no cierra nada todavía.'), cuenta); contar();
  l.forEach(function (x) {
    var p = D.porId[x.membership_id] || {}, h = el('div'), m = el('span', { class: 'mal', role: 'alert' }), bs = {};
    function marcar() { ['cerrar', 'dejar'].forEach(function (d) { bs[d].setAttribute('aria-pressed', D.decisiones[x.membership_id] === d ? 'true' : 'false'); }); contar(); }
    function boton(d, t) { return bs[d] = el('button', { type: 'button', class: 'btn dos', onclick: function () { m.textContent = ''; var nueva = D.decisiones[x.membership_id] === d ? null : d; pedir({ accion: 'decidir', m: x.membership_id, decision: nueva }).then(function () { if (nueva) D.decisiones[x.membership_id] = nueva; else delete D.decisiones[x.membership_id]; marcar(); }).catch(function () { m.textContent = 'No se ha guardado. Prueba otra vez.'; }); } }, t); }
    var otra = (D.gente || []).some(function (o) { return o.u && o.u === p.u && o.m !== p.m && o.entra; });
    T.append(el('section', { class: 'persona' }, [el('div', {}, [el('h3', {}, p.nombre || p.email || 'Sin nombre'), el('p', { class: 'gris' }, p.email || ''), el('p', {}, (p.plan || '') + ', ' + eur.format(p.precio || 0) + '. Alta el ' + dia(p.desde) + ', canceló el ' + dia(x.cancelado) + '.'),
      el('p', {}, x.st_fin ? 'Lo último que pagó le daba acceso hasta el ' + dia(x.st_fin) + '.' : 'En Stripe ya no aparece su suscripción, así que no se sabe hasta cuándo pagó.'),
      el('p', {}, otra ? 'Tiene otro acceso activo: si cierras este, seguirá entrando.' : 'No tiene otro acceso activo.'), el('p', {}, p.uso ? 'Usó el planificador el ' + dia(p.uso) + '.' : 'No ha usado el planificador desde el ' + dia(D.uso_desde) + '.'), h]),
      el('div', { class: 'botones' }, [boton('cerrar', 'Cerrar acceso'), boton('dejar', 'Dejarle entrar'), el('button', { type: 'button', class: 'nombre', onclick: function () { historial(x.membership_id, h, p); } }, 'Ver pagos'), m])]));
    marcar();
  });
  if (!l.length) T.append(el('p', {}, 'No queda nadie en esta situación.'));
}

var t = /^#activar=([A-Za-z0-9_-]{40,})$/.exec(location.hash);
if (t) activar(t[1]); else if (sesion()) cargar(); else entrar();
})();
