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
// Sesión del planificador (cuenta de WordPress). El servidor decide si esa cuenta puede ver esto.
function hub() { try { return localStorage.getItem('cm_auth') === 'supabase' ? null : localStorage.getItem('hub_supabase_jwt'); } catch (e) { return null; } }
function auth(tipo, datos) {
  return fetch(BASE + '/auth/v1/token?grant_type=' + tipo, { method: 'POST', headers: { apikey: CLAVE, 'Content-Type': 'application/json' }, body: JSON.stringify(datos) })
    .then(function (r) { return r.json().then(function (j) { if (!r.ok) { var e = new Error(j.error_code || j.msg || 'error'); e.estado = r.status; throw e; } guardar(j); return j; }); });
}
function funcion(datos, token) {
  var cual = datos.para || 'suscriptores'; // «registro» y «registro/real» son las funciones del registro nuevo
  return fetch(BASE + '/functions/v1/' + cual, { method: 'POST', headers: { apikey: CLAVE, Authorization: 'Bearer ' + (token || CLAVE), 'Content-Type': 'application/json' }, body: JSON.stringify(datos) })
    .then(function (r) { return r.json().then(function (j) { if (!r.ok) { var e = new Error(j.error || 'error'); e.estado = r.status; throw e; } return j; }); });
}
function pedir(datos) {
  var s = sesion(), h = s ? null : hub();
  if (h) return funcion(datos, h).catch(function (e) { if (e.estado === 403) entrar(); else if (e.estado === 401) entrar('Tu sesión del planificador ha caducado. Vuelve a entrar en el planificador, o entra aquí si tienes cuenta propia.'); throw e; });
  if (!s) { entrar(); return Promise.reject(new Error('sin sesión')); }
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
    .catch(function (e) { if (!sesion() && (!hub() || e.estado === 401 || e.estado === 403)) return; app.replaceChildren(el('div', { class: 'espera' }, [el('p', {}, e.message === 'permiso' ? 'Esta cuenta no es de administración.' : 'No se han podido cargar los datos.'), el('button', { class: 'btn', onclick: cargar }, 'Probar otra vez'), ' ', el('button', { class: 'btn dos', onclick: salir }, 'Salir')])); });
}
function salir() { var s = sesion(); if (s) fetch(BASE + '/auth/v1/logout?scope=local', { method: 'POST', headers: { apikey: CLAVE, Authorization: 'Bearer ' + s.a } }).catch(function () {}); guardar(null); D = null; entrar(); }
function tabla(cab, filas) { return el('div', { class: 'tabla' }, el('table', {}, [el('thead', {}, el('tr', {}, cab.map(function (c) { return el('th', { class: c[1] || null, scope: 'col' }, c[0]); }))), el('tbody', {}, filas)])); }
function fila(c) { return el('tr', {}, c.map(function (x) { return Array.isArray(x) && x.clase ? el('td', { class: x.clase }, x) : el('td', {}, x); })); }
function cl(clase, x) { var a = [].concat(x); a.clase = clase; return a; }
function cifra(t, v, s) { return el('div', { class: 'cifra' }, [el('span', { class: 'gris' }, t), el('b', {}, v), s ? el('span', { class: 'gris' }, s) : null]); }
function suma(l) { return eur.format(l.reduce(function (a, p) { return a + (+p.precio || 0); }, 0)); }
function aStripe(p) { return p && /^cus_/.test(p.cliente || '') ? el('a', { href: 'https://dashboard.stripe.com/customers/' + encodeURIComponent(p.cliente), target: '_blank', rel: 'noopener noreferrer' }, 'Ver en Stripe') : null; }

/* ---------- Registro nuevo: el de verdad arriba y el de pruebas, sin dinero, debajo ---------- */
var PASOS = [
  ['alta', 'Alta con tarjeta: se cobra y se crea la cuenta', null, function (r) { return r.estado === 'activo' && r.cuenta && r.cobrados === 1 && r.entra; }],
  ['renueva', 'Pasa un mes: se renueva y sigue entrando', ['avanzar'], function (r) { return r.estado === 'activo' && r.cobrados === 2 && r.entra; }],
  ['falla', 'La tarjeta falla: queda avisado y conserva unos días de acceso', ['tarjeta_mala', 'avanzar'], function (r) { return r.estado === 'pago_fallido' && r.fallidos === 1 && r.entra; }],
  ['arregla', 'Cambia la tarjeta: se cobra lo pendiente', ['tarjeta_buena'], function (r) { return r.estado === 'activo' && r.cobrados === 3 && r.fallidos === 0 && r.entra; }],
  ['cancela', 'Cancela: no se le corta lo que ya ha pagado', ['cancelar'], function (r) { return r.se_cancela && r.estado === 'activo' && r.entra; }],
  ['termina', 'Llega la fecha: pierde el acceso y no se cobra más', ['avanzar'], function (r) { return r.estado === 'cancelado' && r.cobrados === 3 && !r.entra; }]
];
var PLAN = { mensual: 'Mensual', trimestral: 'Trimestral', anual: 'Anual' };
var FALTA = { codigo_nombre: 'El código tiene que tener entre 3 y 30 letras o números, sin espacios.', codigo_porcentaje: 'El descuento tiene que ir del 5 al 90 %.', codigo_fecha: 'La fecha tiene que ser futura.', codigo_usos: 'El máximo de usos tiene que ser un número.', codigo_repetido: 'Ese código ya existe.', falta_stripe: 'Falta guardar la clave de pruebas de Stripe.', falta_paypal: 'Faltan las claves de PayPal.', falta_correo: 'Falta el buzón de los correos.', clave_no_es_real: 'La clave de Stripe guardada no es la de cobros reales. No se ha usado.', clave_no_es_de_prueba: 'La clave de Stripe guardada no es la de pruebas. No se ha usado.', claves_paypal_mal: 'PayPal no acepta las claves guardadas.' };
function reg(d) { d.para = 'registro'; return pedir(d); }
function regReal(d) { d.para = 'registro/real'; return pedir(d); }
function tablaAltas(l) {
  return tabla([['Nombre'], ['Correo'], ['Plan'], ['Pago'], ['Estado'], ['Acceso hasta'], ['Alta']], l.map(function (a) {
    return fila([a.nombre, a.correo, PLAN[a.plan] + (a.codigo ? ' · ' + a.codigo : ''), a.via === 'tarjeta' ? 'Tarjeta' : 'PayPal', { sin_terminar: 'Sin terminar', activo: a.se_cancela ? 'Cancelado, aún entra' : 'Activo', pago_fallido: 'Cobro fallido', cancelado: 'Terminado' }[a.estado], cl('f', dia(a.acceso_hasta)), cl('f', hora(a.creado))]);
  }));
}
// Se abre la pestaña antes de pedir el pase para que el navegador no la bloquee
function abrirConPase(pide, ruta) {
  var v = window.open('', '_blank'); if (v) v.opener = null;
  return pide({ accion: 'pase' }).then(function (j) { var u = new URL(ruta + '#pase=' + j.pase, location.href).href; if (v) v.location.replace(u); else location.href = u; }, function (e) { if (v) v.close(); throw e; });
}
function registroReal(c) {
  var m = el('p', { class: 'mal', role: 'alert' }), zona = el('div', {}, el('p', { class: 'gris' }, 'Cargando…'));
  c.append(el('h1', {}, 'Registro nuevo'), m, zona);
  function hacer(b, f) { b.disabled = true; m.textContent = ''; return f().catch(function (e) { m.textContent = FALTA[e.message] || 'No se ha podido hacer. Prueba otra vez.'; }).then(function () { b.disabled = false; }); }
  function ver() {
    return regReal({ accion: 'panel' }).then(function (r) {
      var listo = r.stripe === 'lista' && r.paypal === 'lista' && r.correo === 'lista';
      var probar = el('button', { class: 'btn dos', type: 'button', disabled: r.stripe === 'lista' || r.paypal === 'lista' ? null : '', onclick: function () { hacer(probar, function () { return abrirConPase(regReal, '../registro/'); }); } }, 'Probarlo yo antes');
      var abrir = el('button', { class: 'btn', type: 'button', disabled: listo || r.abierto ? null : '', onclick: function () {
        if (!abrir.dataset.si) { abrir.dataset.si = '1'; abrir.textContent = r.abierto ? 'Sí, cerrar' : 'Sí, abrir y cobrar de verdad'; return; }
        hacer(abrir, function () { return regReal({ accion: 'abrir', si: !r.abierto }).then(ver); });
      } }, r.abierto ? 'Cerrar el registro' : 'Abrir al público');
      zona.replaceChildren(
        el('p', { class: r.abierto ? 'bien' : 'gris' }, r.abierto ? 'Abierto. Los clientes nuevos se suscriben aquí y se les cobra de verdad.' : 'Cerrado. Quien llegue va a la página de registro de siempre.'),
        el('div', { class: 'cifras' }, [cifra('Tarjeta (Stripe)', r.stripe === 'lista' ? 'Lista' : 'Falta la clave', r.stripe === 'otra' ? 'La guardada no es la de cobros reales' : null), cifra('PayPal', r.paypal === 'lista' ? 'Listo' : 'Faltan las claves'), cifra('Correos a los clientes', r.correo === 'lista' ? 'Listos' : 'Falta el buzón')]),
        el('div', { class: 'filtros' }, [abrir, probar]), el('p', { class: 'gris' }, '«Probarlo yo antes» cobra de verdad: usa tu tarjeta y luego devuélvete el pago desde Stripe o PayPal.'),
        el('h2', {}, 'Altas'), r.altas.length ? tablaAltas(r.altas) : el('p', { class: 'gris' }, 'Todavía no hay ninguna.'));
    }).catch(function (e) { zona.replaceChildren(); m.textContent = 'No se ha podido cargar. Prueba otra vez.'; });
  }
  ver();
}
function registro(c) {
  var m = el('p', { class: 'mal', role: 'alert' }), lista = el('ol', { class: 'claves' }), zona = el('div', {}, el('p', { class: 'gris' }, 'Cargando…'));
  registroReal(c);
  c.append(el('h1', {}, 'Pruebas'), el('p', { class: 'gris' }, 'El mismo registro con dinero de mentira. Los clientes no lo ven.'), m, zona);
  function mal(e) { m.textContent = FALTA[e.message] || 'No se ha podido hacer. Prueba otra vez.'; }
  function ocupado(b, f) { b.disabled = true; m.textContent = ''; return f().catch(mal).then(function () { b.disabled = false; }); }
  function ver() {
    return reg({ accion: 'panel' }).then(function (r) {
      var lista_ok = r.stripe === 'lista';
      var abrir = el('button', { class: 'btn', type: 'button', disabled: lista_ok ? null : '', onclick: function () {
        ocupado(abrir, function () { return abrirConPase(reg, '../registro/?prueba'); });
      } }, 'Abrir el registro de prueba');
      var auto = el('button', { class: 'btn dos', type: 'button', disabled: lista_ok ? null : '', onclick: function () { ocupado(auto, probar).then(ver); } }, 'Hacer la prueba automática');
      var borrar = el('button', { class: 'btn dos', type: 'button', onclick: function () { if (!borrar.dataset.si) { borrar.dataset.si = '1'; borrar.textContent = 'Sí, borrar las ' + r.altas.length + ' altas de prueba'; return; } ocupado(borrar, function () { return reg({ accion: 'borrar_pruebas' }).then(ver); }); } }, 'Borrar las pruebas');
      zona.replaceChildren(
        el('div', { class: 'cifras' }, [cifra('Tarjeta (Stripe de pruebas)', r.stripe === 'lista' ? 'Lista' : 'Falta la clave', r.stripe === 'otra' ? 'La guardada no es la de pruebas' : null), cifra('PayPal de pruebas', r.paypal === 'lista' ? 'Listo' : 'Faltan las claves'), cifra('Correos a los clientes', r.correo === 'lista' ? 'Listos' : 'Falta el buzón')]),
        el('div', { class: 'filtros' }, [abrir, auto]), el('p', { class: 'gris' }, 'Tarjeta que acepta el pago: 4242 4242 4242 4242, con cualquier fecha futura y cualquier código. Tarjeta que lo rechaza: 4000 0000 0000 0002. Usa un correo que no tenga ya cuenta.'), lista,
        el('h2', {}, 'Altas de prueba'),
        r.altas.length ? tablaAltas(r.altas) : el('p', { class: 'gris' }, 'Todavía no hay ninguna.'));
      if (r.altas.length) zona.append(el('div', { class: 'filtros' }, borrar));
      zona.append(codigos(r.codigos || []));
    }).catch(function (e) { zona.replaceChildren(); mal(e); });
  }
  function codigos(l) {
    var f = el('form', { class: 'filtros alta-codigo', novalidate: '', onsubmit: function (ev) {
      ev.preventDefault(); var d = Object.fromEntries(new FormData(f)); d.accion = 'codigo_crear'; if (d.caduca) d.caduca += 'T21:59:59Z';
      ocupado(b, function () { return reg(d).then(ver); });
    } }), b = el('button', { class: 'btn', type: 'submit' }, 'Crear código');
    function campo(t, c) { return el('label', {}, [t, c]); }
    function elige(n, o) { return el('select', { name: n }, o.map(function (x) { return el('option', { value: x[0] }, x[1]); })); }
    f.append(campo('Código', el('input', { name: 'codigo', maxlength: '30', autocomplete: 'off' })), campo('Descuento (%)', el('input', { name: 'porcentaje', type: 'number', min: '5', max: '90' })), campo('Se aplica', elige('dura', [['primero', 'Primer pago'], ['siempre', 'Todos los pagos']])),
      campo('Plan', elige('plan', [['', 'Los tres']].concat(Object.keys(PLAN).map(function (k) { return [k, PLAN[k]]; })))), campo('Último día (opcional)', el('input', { name: 'caduca', type: 'date' })), campo('Usos máx. (opcional)', el('input', { name: 'max_usos', type: 'number', min: '1' })), b);
    return el('section', {}, [el('h2', {}, 'Códigos de descuento'), el('p', { class: 'gris' }, 'Valen igual con tarjeta y con PayPal, en el registro de verdad y en las pruebas. Los de la web actual siguen aparte.'), f,
      l.length ? tabla([['Código'], ['Descuento'], ['Plan'], ['Último día'], ['Usos', 'n'], ['Estado'], ['']], l.map(function (c) {
        var x = el('button', { class: 'btn dos', type: 'button', onclick: function () { ocupado(x, function () { return reg({ accion: 'codigo_activo', codigo: c.codigo, activo: !c.activo }).then(ver); }); } }, c.activo ? 'Apagar' : 'Encender');
        return fila([c.codigo, c.porcentaje + ' % ' + (c.dura === 'siempre' ? 'en todos los pagos' : 'en el primer pago'), c.plan ? PLAN[c.plan] : 'Los tres', c.caduca ? cl('f', dia(c.caduca)) : 'Sin fecha', cl('n', c.usos + (c.max_usos ? ' de ' + c.max_usos : '')), c.activo ? 'Encendido' : 'Apagado', x]);
      })) : el('p', { class: 'gris' }, 'Todavía no hay ninguno.')]);
  }
  function hasta(id, vale) {
    var fin = Date.now() + 150000;
    return (function mirar() { return new Promise(function (s) { setTimeout(s, 3000); }).then(function () { return reg({ accion: 'simular', paso: 'ver', alta: id }); }).then(function (r) { if (r.listo && vale(r)) return r; if (Date.now() > fin) throw new Error('tarda'); return mirar(); }); })();
  }
  function probar() {
    var id, li = PASOS.map(function (p) { return el('li', { class: 'gris' }, p[1]); }); lista.replaceChildren.apply(lista, li);
    return PASOS.reduce(function (antes, p, i) {
      return antes.then(function () {
        li[i].textContent = p[1] + ' … probando';
        var hecho = p[2] ? p[2].reduce(function (x, paso) { return x.then(function () { return reg({ accion: 'simular', paso: paso, alta: id }); }); }, Promise.resolve()) : reg({ accion: 'simular', paso: 'alta' }).then(function (r) { id = r.alta; });
        return hecho.then(function () { return hasta(id, p[3]); }).then(function () { li[i].className = 'bien'; li[i].textContent = p[1] + ' ✓'; }, function (e) { li[i].className = 'mal'; li[i].textContent = p[1] + ': no ha salido bien'; throw e; });
      });
    }, Promise.resolve());
  }
  ver();
}

/* ---------- Vistas ---------- */
var VISTAS = [['resumen', 'Resumen'], ['estadisticas', 'Estadísticas'], ['uso', 'Uso de la web y la app'], ['avisos', 'Notificaciones'], ['gente', 'Suscriptores'], ['pagos', 'Pagos y bajas'], ['revisar', 'Para revisar'], ['cancelados', 'Cancelados que aún entran'], ['registro', 'Registro nuevo']];
function pintar() {
  var c = D.config || {}, cuerpo = el('main');
  // En el móvil, las secciones van en un desplegable: en fila no caben
  var elegir = el('select', { class: 'elegir', 'aria-label': 'Sección', onchange: function () { vista = elegir.value; tope = 100; pintar(); scrollTo(0, 0); } }, VISTAS.map(function (v) { return el('option', { value: v[0] }, v[1]); })); elegir.value = vista;
  app.replaceChildren(el('div', { class: 'barra' }, el('div', {}, [el('div', { class: 'marca' }, 'TopLiderCoach'), el('nav', { 'aria-label': 'Secciones' }, VISTAS.map(function (v) { return el('button', { type: 'button', 'aria-current': v[0] === vista ? 'page' : null, onclick: function () { vista = v[0]; tope = 100; pintar(); scrollTo(0, 0); } }, v[1]); })), elegir, sesion() ? el('button', { class: 'btn dos', type: 'button', onclick: salir }, 'Salir') : null])), cuerpo);
  ({ resumen: resumen, estadisticas: estadisticas, uso: uso, avisos: avisos, gente: gente, pagos: pagos, revisar: revisar, cancelados: cancelados, registro: registro })[vista](cuerpo);
  var h = cuerpo.querySelector('h1'), fila1 = el('div', { class: 'titulo' }); h.replaceWith(fila1); fila1.append(h, el('button', { class: 'btn dos', type: 'button', id: 'pdf', hidden: vista === 'avisos' ? '' : null, disabled: vista === 'estadisticas' && !D.est || vista === 'uso' && !usoDatos[usoDias] ? '' : null, onclick: imprimir }, 'Guardar en PDF'));
  if (['registro', 'uso', 'avisos'].indexOf(vista) < 0) cuerpo.append(el('p', { class: 'gris' }, 'Datos de las ' + hora(c.ultima_web) + '. Se actualizan solos cada hora.' + (c.ultimo_error ? ' En la última copia falló: ' + c.ultimo_error : '')));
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
  var caja = el('div', { id: 'lista' }), planes = []; (D.gente || []).forEach(function (p) { if (p.plan && planes.indexOf(p.plan) < 0) planes.push(p.plan); });
  function sel(k, n, o) { var s = el('select', { 'aria-label': n, onchange: function () { F[k] = s.value; tope = 100; lista(caja); } }, o.map(function (x) { return el('option', { value: x[0] }, x[1]); })); s.value = F[k]; return s; }
  var q = el('input', { type: 'search', placeholder: 'Buscar por nombre o correo', 'aria-label': 'Buscar por nombre o correo', oninput: function () { F.q = q.value; tope = 100; lista(caja); } }); q.value = F.q;
  T.append(el('h1', {}, 'Suscriptores'), el('div', { class: 'filtros' }, [q, sel('ver', 'Acceso', [['dentro', 'Con acceso'], ['fuera', 'Sin acceso'], ['nouso', 'Pagan y no usan el planificador'], ['', 'Todos']]),
    sel('cobra', 'Forma de pago', [['', 'Cualquier forma de pago']].concat(Object.keys(PAGA).map(function (k) { return [k, PAGA[k]]; }))), sel('plan', 'Plan', [['', 'Todos los planes']].concat(planes.sort().map(function (x) { return [x, x]; })))]), caja);
  lista(caja);
  if (D.uso_desde) T.append(el('p', { class: 'gris' }, 'El uso del planificador se apunta desde el ' + dia(D.uso_desde) + '. «No» quiere decir que no ha entrado desde ese día; de antes no hay datos.'));
}
function lista(caja) {
  var q = F.q.trim().toLowerCase(), k = orden[0], l = (D.gente || []).filter(function (p) {
    return (!q || ((p.nombre || '') + ' ' + (p.email || '')).toLowerCase().indexOf(q) >= 0) && (!F.cobra || p.cobra === F.cobra) && (!F.plan || p.plan === F.plan) && (F.ver === '' || (F.ver === 'dentro' ? p.entra : F.ver === 'fuera' ? !p.entra : p.entra && p.renueva && !p.uso));
  });
  l.sort(function (a, b) { var x = a[k], y = b[k]; if (x === y) return 0; if (x === null || x === undefined) return 1; if (y === null || y === undefined) return -1; return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'es')) * orden[1]; });
  caja.replaceChildren(el('p', { class: 'gris' }, [num.format(l.length) + (l.length === 1 ? ' resultado' : ' resultados') + filtros() + '.', el('span', { class: 'pantalla' }, ' Pulsa un nombre para ver sus pagos.')]), tabla(COL.concat([['notas', 'Notas', 'papel']]).map(function (c) { return [el('button', { type: 'button', onclick: function () { orden = [c[0], orden[0] === c[0] ? -orden[1] : 1]; lista(caja); } }, c[1] + (k === c[0] ? (orden[1] > 0 ? ' ↑' : ' ↓') : '')), c[2]]; }), l.slice(0, tope).map(function (p) {
    var tr = fila([[el('button', { type: 'button', class: 'nombre', onclick: function () { ficha(tr, p); } }, p.nombre || p.email || 'Sin nombre'), p.email && p.email !== p.nombre ? el('div', { class: 'gris' }, p.email) : null], [p.plan || '—', p.nueva ? el('div', { class: 'gris' }, 'Registro nuevo') : null], cl('n', eur.format(p.precio || 0)), PAGA[p.cobra] || '—',
      [ESTADO[p.estado] || p.estado, p.fallo ? el('div', { class: 'mal' }, 'Cobro fallido') : null], cl('f', p.fecha ? [dia(p.fecha), el('div', { class: 'gris' }, p.renueva ? 'renueva' : 'acaba')] : ['Sin fecha']), cl('f', dia(p.desde)), cl('n', eur.format(p.total || 0)), cl('f', p.uso ? dia(p.uso) : 'No'), cl('papel', '')]);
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
      el('p', {}, otra ? 'Tiene otro acceso activo: si cierras este, seguirá entrando.' : 'No tiene otro acceso activo.'), el('p', {}, p.uso ? 'Usó el planificador el ' + dia(p.uso) + '.' : 'Último uso del planificador: no se sabe. Solo se apunta desde el ' + dia(D.uso_desde) + ' y desde entonces no ha entrado.'), h]),
      el('div', { class: 'botones' }, [boton('cerrar', 'Cerrar acceso'), boton('dejar', 'Dejarle entrar'), el('button', { type: 'button', class: 'nombre', onclick: function () { historial(x.membership_id, h, p); } }, 'Ver pagos'), m])]));
    marcar();
  });
  if (!l.length) T.append(el('p', {}, 'No queda nadie en esta situación.'));
}

/* ---------- Guardar en PDF: usa la ventana de imprimir del navegador ---------- */
function filtros() {
  var x = [{ dentro: 'con acceso', fuera: 'sin acceso', nouso: 'pagan y no usan el planificador' }[F.ver], F.cobra && PAGA[F.cobra], F.plan, F.q.trim() && '«' + F.q.trim() + '»'].filter(Boolean);
  return x.length ? ' (' + x.join(', ') + ')' : '';
}
function imprimir() {
  var titulo = document.title, antes = tope, nombre = VISTAS.filter(function (v) { return v[0] === vista; })[0][1];
  if (vista === 'gente') { tope = Infinity; lista(document.getElementById('lista')); }
  var cerrados = [].slice.call(document.querySelectorAll('details:not([open])')); cerrados.forEach(function (d) { d.open = true; });
  document.title = 'TopLiderCoach - ' + nombre + ' - ' + new Date().toLocaleDateString('sv-SE');
  addEventListener('afterprint', function () {
    document.title = titulo; cerrados.forEach(function (d) { d.open = false; });
    if (vista === 'gente') { tope = antes; lista(document.getElementById('lista')); }
  }, { once: true });
  window.print();
}

/* ---------- Estadísticas ---------- */
var NOTA_ANOS = 'Cuotas del club cobradas con tarjeta y PayPal, sin los cobros devueltos. No entran la tienda, TactiClip ni lo que se paga en la app de Apple y Google. Los cobros empiezan en marzo de 2023: los de antes están en otra cuenta de Stripe. «Clientes nuevos» y «Se van» salen de la lista de la web, que no tiene a algunos clientes antiguos.';
function svg(t, p, h) { var e = document.createElementNS('http://www.w3.org/2000/svg', t); for (var k in p) e.setAttribute(k, p[k]); [].concat(h === undefined ? [] : h).forEach(function (x) { e.append(x); }); return e; }
function escala(max) { var b = Math.pow(10, Math.floor(Math.log10(max || 1))), paso = [0.25, 0.5, 1, 2, 2.5].map(function (x) { return x * b; }).filter(function (x) { return max / x <= 5 && x >= 1; })[0] || Math.max(1, b); return { paso: paso, tope: Math.ceil((max || 1) / paso) * paso }; }
// Gráfico de columnas o de línea. series: [{ n: nombre, v: valores }], con null donde no hay dato.
function grafico(titulo, etiquetas, series, f, linea) {
  var movil = innerWidth <= 700, W = movil ? 340 : 760, H = 250, x0 = movil ? 38 : 58, y0 = 214, alto = 190, banda = (W - x0 - 14) / etiquetas.length, todos = [].concat.apply([], series.map(function (s) { return s.v; })).filter(function (v) { return v !== null; });
  var e = escala(Math.max.apply(null, todos.concat(1))), y = function (v) { return y0 - v / e.tope * alto; }, g = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': titulo });
  for (var v = 0; v <= e.tope + 0.001; v += e.paso) g.append(svg('line', { x1: x0, x2: W - 8, y1: y(v), y2: y(v), class: 'eje' }), svg('text', { x: x0 - 8, y: y(v) + 4, 'text-anchor': 'end' }, num.format(v)));
  var saltar = Math.ceil(etiquetas.length / (movil ? 6 : 13)), pocas = etiquetas.length < 7, ancho = Math.max(2, Math.min(pocas ? 64 : 20, (banda - (banda < 16 ? 2 : 10)) / series.length - 2));
  etiquetas.forEach(function (t, i) { if (i % saltar === 0) g.append(svg('text', { x: x0 + banda * (i + 0.5), y: H - 14, 'text-anchor': 'middle' }, t)); });
  series.forEach(function (s, k) {
    if (linea) {
      var pts = s.v.map(function (v, i) { return [x0 + banda * (i + 0.5), y(v)]; }), u = pts[pts.length - 1];
      g.append(svg('polyline', { points: pts.map(function (q) { return q.join(','); }).join(' '), class: 'linea s' + (k + 1) }), svg('circle', { cx: u[0], cy: u[1], r: series.length > 1 ? 4 : 5, class: 'punto s' + (k + 1) }));
      if (series.length === 1) g.append(svg('text', { x: u[0], y: u[1] - 12, 'text-anchor': 'end', class: 'fuerte' }, f(s.v[s.v.length - 1])));
      return;
    }
    s.v.forEach(function (v, i) {
      if (!v) return;
      var a = x0 + banda * (i + 0.5) + (k - series.length / 2) * (ancho + 2) + 1, b = y(v), q = Math.min(4, y0 - b, ancho / 2);
      g.append(svg('path', { class: 'barra-g s' + (k + 1), d: 'M' + a + ' ' + y0 + 'V' + (b + q) + 'q0 ' + -q + ' ' + q + ' ' + -q + 'h' + (ancho - 2 * q) + 'q' + q + ' 0 ' + q + ' ' + q + 'V' + y0 + 'z' }));
      if (pocas && series.length === 1) g.append(svg('text', { x: a + ancho / 2, y: b - 8, 'text-anchor': 'middle', class: 'fuerte' }, f(v)));
    });
  });
  var globo = el('div', { class: 'globo', hidden: '' }), caja = el('div', { class: 'lienzo' }, [g, globo]);
  etiquetas.forEach(function (t, i) {
    var z = svg('rect', { x: x0 + banda * i, y: y0 - alto, width: banda, height: alto, class: 'zona' });
    z.addEventListener('pointerenter', function () { globo.replaceChildren(el('b', {}, t)); series.forEach(function (s) { if (s.v[i] !== null) globo.append(el('div', {}, (series.length > 1 ? s.n + ': ' : '') + f(s.v[i]))); }); globo.hidden = false; globo.style.left = Math.min(84, Math.max(8, (x0 + banda * (i + 0.5)) / W * 100)) + '%'; });
    g.append(z);
  });
  g.addEventListener('pointerleave', function () { globo.hidden = true; });
  return el('figure', {}, [el('figcaption', {}, titulo), series.length > 1 ? el('div', { class: 'leyenda' }, series.map(function (s, k) { return el('span', {}, [el('i', { class: 's' + (k + 1) }), s.n]); })) : null, caja]);
}
function pct(a, b) { return b ? Math.round(a / b * 100) + ' %' : '—'; }
function cambio(a, b, alReves) { if (!b) return '—'; var d = Math.round((a - b) / b * 100); return el('span', { class: d === 0 ? null : (d > 0) === !alReves ? 'bien' : 'mal' }, (d > 0 ? '+' : '') + num.format(d) + ' %'); }
function estadisticas(T) {
  T.append(el('h1', {}, 'Estadísticas'));
  if (!D.est) {
    var esp = el('p', { class: 'espera' }, 'Calculando…'); T.append(esp);
    pedir({ accion: 'estadisticas' }).then(function (j) { D.est = j; if (vista === 'estadisticas') pintar(); }).catch(function () { esp.textContent = 'No se han podido calcular. Vuelve a pulsar «Estadísticas».'; });
    return;
  }
  var E = D.est, P = E.periodos, M = E.meses, ult = M[M.length - 1], tres = M.slice(-4, -1), sum = function (l, k) { return l.reduce(function (a, m) { return a + +m[k]; }, 0); };
  var corto = function (m, a) { return new Date(m + 'T12:00:00').toLocaleDateString('es-ES', a ? { month: 'short', year: '2-digit' } : { month: 'short' }); };
  var ano = +ult.mes.slice(0, 4), de = function (a, k) { return Array.from({ length: 12 }, function (_, i) { var x = M.filter(function (m) { return m.mes.slice(0, 7) === a + '-' + ('0' + (i + 1)).slice(-2); })[0]; return x ? +x[k] : null; }); };

  // Lo que se ve en los datos, en frases
  var nota = [], dif = P.ano_antes.ingresos ? Math.round((P.ano.ingresos / P.ano_antes.ingresos - 1) * 100) : null, tipos = E.tipos || [];
  if (dif !== null) nota.push('Este año has ingresado ' + eur.format(P.ano.ingresos) + ', un ' + Math.abs(dif) + ' % ' + (dif >= 0 ? 'más' : 'menos') + ' que en las mismas fechas de ' + (ano - 1) + '.');
  var en = sum(tres, 'nuevos'), sa = sum(tres, 'bajas');
  nota.push('En los tres últimos meses completos entraron ' + num.format(en) + ' clientes y se fueron ' + num.format(sa) + (sa > en ? ': la base ha bajado en ' + num.format(sa - en) + '.' : ': la base ha crecido en ' + num.format(en - sa) + '.'));
  nota.push('Este mes han entrado ' + num.format(ult.nuevos) + ' clientes nuevos. La media de los tres meses anteriores es de ' + num.format(Math.round(en / 3)) + '.');
  if (tipos.length > 1) { var a1 = tipos[0], z1 = tipos[tipos.length - 1]; nota.push('Quien empieza con el plan ' + a1.tipo.toLowerCase() + ' es quien más aguanta: siguen ' + pct(a1.m13, a1.n) + ' pasados 13 meses. Con el ' + z1.tipo.toLowerCase() + ', ' + pct(z1.m13, z1.n) + '.'); }
  var g = (D.gente || []).filter(function (p) { return p.entra && p.renueva; }), no = g.filter(function (p) { return !p.uso; });
  if (g.length && D.uso_desde) nota.push(num.format(no.length) + ' de los ' + num.format(g.length) + ' clientes que pagan no han abierto el planificador desde el ' + dia(D.uso_desde) + ', que es cuando se empezó a apuntar.');
  T.append(el('h2', {}, 'Lo más importante'), el('ul', { class: 'claves' }, nota.map(function (n) { return el('li', {}, n); })));

  var filasC = [['Ingresos', 'ingresos', eur], ['Cobros', 'cobros', num], ['Clientes nuevos', 'nuevos', num], ['Clientes que se van', 'bajas', num, true]];
  T.append(el('h2', {}, 'Comparado con el año pasado'), tabla([[''], ['Este año', 'n'], ['Año pasado, mismas fechas', 'n'], ['Cambio', 'n'], ['Este mes', 'n'], ['Mismo mes, año pasado', 'n'], ['Cambio', 'n']], filasC.map(function (q) {
    var v = function (k) { return q[2].format(P[k][q[1]]); };
    return fila([q[0], cl('n', v('ano')), cl('n', v('ano_antes')), cl('n', cambio(P.ano[q[1]], P.ano_antes[q[1]], q[3])), cl('n', v('mes')), cl('n', v('mes_ano_antes')), cl('n', cambio(P.mes[q[1]], P.mes_ano_antes[q[1]], q[3]))]);
  })));

  var u12 = M.slice(-12), anos = [];
  M.forEach(function (m) { var a = +m.mes.slice(0, 4), x = anos[anos.length - 1]; if (!x || x.a !== a) anos.push(x = { a: a, m: [], inicio: +m.inicio }); x.m.push(m); });
  anos.forEach(function (x, i) { ['ingresos', 'cobros', 'fallidos', 'devueltos', 'nuevos', 'bajas'].forEach(function (k) { x[k] = sum(x.m, k); }); x.fin = anos[i + 1] ? anos[i + 1].inicio : x.inicio + x.nuevos - x.bajas; });
  var primero = new Date(M[0].mes + 'T12:00:00').toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }), parcial = function (x) { return x.a + (x.a === ano ? ' (hasta hoy)' : x.m.length < 12 ? ' (desde ' + new Date(x.m[0].mes + 'T12:00:00').toLocaleDateString('es-ES', { month: 'long' }) + ')' : ''); };
  T.append(el('div', { class: 'graficos' }, [
    grafico('Ingresos por mes, en euros', Array.from({ length: 12 }, function (_, i) { return corto('2026-' + ('0' + (i + 1)).slice(-2) + '-01'); }), [{ n: String(ano), v: de(ano, 'ingresos') }, { n: String(ano - 1), v: de(ano - 1, 'ingresos') }], function (v) { return eur.format(v); }),
    grafico('Clientes nuevos y clientes que se van', u12.map(function (m) { return corto(m.mes); }), [{ n: 'Nuevos', v: u12.map(function (m) { return +m.nuevos; }) }, { n: 'Se van', v: u12.map(function (m) { return +m.bajas; }) }], function (v) { return num.format(v); }),
    grafico('Clientes de pago al empezar cada mes, desde ' + primero, M.map(function (m) { return corto(m.mes, true); }), [{ n: 'Clientes', v: M.map(function (m) { return +m.inicio; }) }], function (v) { return num.format(v); }, true),
    grafico('Ingresos por año, en euros', anos.map(function (x) { return String(x.a); }), [{ n: 'Ingresos', v: anos.map(function (x) { return x.ingresos; }) }], function (v) { return eur.format(v); })]));

  T.append(el('h2', {}, 'Todos los años'), tabla([['Año'], ['Ingresos', 'n'], ['Cambio', 'n'], ['Cobros', 'n'], ['Devueltos', 'n'], ['Clientes nuevos', 'n'], ['Se van', 'n'], ['Clientes al acabar', 'n']], anos.slice().reverse().map(function (x) {
    var antes = anos[anos.indexOf(x) - 1];
    return fila([cl('f', parcial(x)), cl('n', eur.format(x.ingresos)), cl('n', antes && antes.m.length === 12 ? x.a === ano ? cambio(P.ano.ingresos, P.ano_antes.ingresos) : cambio(x.ingresos, antes.ingresos) : '—'), cl('n', num.format(x.cobros)), cl('n', num.format(x.devueltos)), cl('n', num.format(x.nuevos)), cl('n', num.format(x.bajas)), cl('n', num.format(x.fin))]);
  })), el('p', { class: 'gris' }, NOTA_ANOS));
  T.append(el('h2', {}, 'Ingresos mes a mes, todos los años'), tabla([['Mes']].concat(anos.map(function (x) { return [String(x.a), 'n']; })), Array.from({ length: 12 }, function (_, i) {
    return fila([new Date(2026, i, 15).toLocaleDateString('es-ES', { month: 'long' })].concat(anos.map(function (x) { var v = de(x.a, 'ingresos')[i]; return cl('n', v === null ? '—' : eur.format(v)); })));
  }).concat([el('tr', { class: 'total' }, [el('td', {}, 'Total')].concat(anos.map(function (x) { return el('td', { class: 'n' }, eur.format(x.ingresos)); })))])));

  T.append(el('h2', {}, 'Qué plan conserva más clientes'), tabla([['Plan con el que empezaron'], ['Clientes', 'n'], ['Siguen a los 13 meses', 'n'], ['Total pagado de media', 'n']], tipos.map(function (t) { return fila([t.tipo, cl('n', num.format(t.n)), cl('n', pct(t.m13, t.n)), cl('n', eur.format(t.media))]); })), el('p', { class: 'gris' }, 'Clientes que empezaron a pagar hace entre 13 y 37 meses. Son 13 meses para dar tiempo a la primera renovación anual.'));
  T.append(el('h2', {}, 'Cuántos siguen con el paso del tiempo'), tabla([['Empezaron a pagar en'], ['Clientes', 'n'], ['A los 3 meses', 'n'], ['A los 6 meses', 'n'], ['A los 13 meses', 'n'], ['Siguen hoy', 'n']], (E.grupos || []).map(function (q) {
    var x = function (v) { return cl('n', v === null ? '—' : pct(v, q.n)); };
    return fila([['enero a marzo', 'abril a junio', 'julio a septiembre', 'octubre a diciembre'][Math.floor((+q.desde.slice(5, 7) - 1) / 3)] + ' de ' + q.desde.slice(0, 4), cl('n', num.format(q.n)), x(q.m3), x(q.m6), x(q.m13), x(q.siguen)]);
  })), el('p', { class: 'gris' }, 'Una raya significa que todavía no ha pasado ese tiempo para todo el grupo.'));
  T.append(el('h2', {}, 'Todos los meses'), el('details', {}, [el('summary', {}, 'Ver la tabla completa, con cobros fallidos y devueltos'), el('div', {}, tabla([['Mes'], ['Ingresos', 'n'], ['Cobros', 'n'], ['Fallidos', 'n'], ['Devueltos', 'n'], ['Nuevos', 'n'], ['Se van', 'n'], ['Clientes al empezar', 'n'], ['Se van, sobre el total', 'n']], M.slice().reverse().map(function (m) {
    return fila([cl('f', corto(m.mes, true)), cl('n', eur.format(m.ingresos))].concat(['cobros', 'fallidos', 'devueltos', 'nuevos', 'bajas', 'inicio'].map(function (k) { return cl('n', num.format(m[k])); }), [cl('n', m.inicio ? (m.bajas / m.inicio * 100).toLocaleString('es-ES', { maximumFractionDigits: 1 }) + ' %' : '—')]));
  })))]));
}

/* ---------- Uso de la app y de la web ---------- */
var SECCION = {
  'dashboard': 'Dashboard', 'pizarra': 'Pizarra', 'planificador/crear': 'Crear sesión', 'planificador/mis-sesiones': 'Mis sesiones', 'planificador/calendario': 'Calendario', 'planificador/periodizacion': 'Periodización', 'planificador/cargas': 'Cargas',
  'planificador/modelo-juego': 'Modelo de juego', 'planificador/asistencia': 'Asistencia', 'planificador/comparador': 'Comparador', 'planificador/enlaces-wellness': 'Enlaces de wellness', 'planificador/biblioteca': 'Biblioteca', 'biblioteca': 'Biblioteca',
  'matchstats/partidos': 'Partidos', 'matchstats/planpartido': 'Plan de partido', 'matchstats/estadisticas': 'Estadísticas de partidos', 'matchstats/analisis': 'Análisis postpartido', 'matchstats/analisisrival': 'Análisis del rival', 'matchstats/rivales': 'Rivales', 'matchstats/rellenar': 'Rellenar datos con IA',
  'config/plantilla': 'Plantilla', 'config/equipacion': 'Equipación', 'config/datos': 'Datos del equipo', 'config/temporadas': 'Temporadas', 'prepfisica': 'Preparación física y GPS', 'staff': 'Asistentes de IA', 'docs': 'Documentos', 'tutoriales': 'Tutoriales', 'creditos': 'Créditos', 'fisio': 'Fisioterapia', 'medico': 'Médico',
  'dd': 'Dirección deportiva', 'scouting': 'Scouting', 'familias': 'Familias', 'patrocinadores': 'Patrocinadores', 'pagos': 'Pagos del club', 'economico': 'Económico', 'misgastos': 'Mis gastos', 'utillero': 'Utillero', 'club': 'Club', 'cumplimiento_rfef': 'Cumplimiento RFEF'
}, SITIO = { app_iphone: 'App de iPhone', app_android: 'App de Android', web_pc: 'Web en el ordenador', web_movil: 'Web en el móvil o la tableta' };
var usoDias = 30, usoDatos = {};
function seccion(m, s) { return SECCION[m + '/' + s] || SECCION[m] || (m + (s ? ' / ' + s : '')); }
function tiempo(s) { s = Math.round(s / 60); return s < 60 ? s + ' min' : num.format(Math.floor(s / 60)) + ' h' + (s < 600 && s % 60 ? ' ' + s % 60 + ' min' : ''); }
function conBarra(v, tope, texto) { var b = el('span', { class: 'medida' }); b.style.width = Math.max(2, v / tope * 100) + '%'; return cl('n ancha', [texto, b]); }
// En el móvil cada fila de la tabla se ve como una ficha, con el nombre de cada dato
function fichas(cab, filas) { filas.forEach(function (f) { cab.forEach(function (c, i) { if (i && c[0]) f.children[i].setAttribute('data-l', c[0]); }); }); var t = tabla(cab, filas); t.classList.add('fichas'); return t; }
function avisoClaro(t) { return el('p', { class: 'nota' }, t); }
function uso(T) {
  var U = usoDatos[usoDias];
  T.append(el('h1', {}, 'Uso de la web y la app'), el('div', { class: 'filtros opciones', role: 'group', 'aria-label': 'Periodo' }, [7, 30, 90].map(function (n) { return el('button', { type: 'button', class: 'op', 'aria-pressed': String(n === usoDias), onclick: function () { usoDias = n; pintar(); } }, n + ' días'); })));
  if (!U) {
    var esp = el('p', { class: 'espera' }, 'Calculando…'), n = usoDias; T.append(esp);
    pedir({ para: 'app-avisos', accion: 'uso', dias: n }).then(function (j) { usoDatos[n] = j; if (vista === 'uso' && usoDias === n) pintar(); }).catch(function () { esp.textContent = 'No se ha podido calcular. Vuelve a pulsar «Uso de la web y la app».'; });
    return;
  }
  var app = (U.sitios || []).some(function (x) { return /^app/.test(x.sitio); });
  if (!app) T.append(avisoClaro('De momento, todos estos datos son de la web. La app nueva de iPhone y Android saldrá aquí, por separado, cuando la usen los clientes. La app actual de GoodBarber no se cuenta.'));
  var A = U.ahora, B = U.antes, hoy = new Date(U.dias[U.dias.length - 1].dia + 'T12:00:00Z'), desde = U.desde ? new Date(U.desde) : null;
  var llevamos = desde ? Math.floor((hoy - desde) / 86400000) + 1 : 0, comparable = llevamos >= usoDias * 2, corto = llevamos < usoDias;
  if (!A.personas) { T.append(el('p', { class: 'gris' }, 'No hay nada apuntado en estos días.')); return; }
  if (corto) T.append(avisoClaro('El uso se apunta desde el ' + dia(U.desde) + ', así que todavía no hay ' + usoDias + ' días. Lo de aquí abajo es lo que llevamos.'));
  function antes(k) { return comparable && B[k] ? el('span', {}, [cambio(A[k], B[k]), ' que los ' + usoDias + ' días anteriores']) : null; }
  T.append(el('div', { class: 'cifras' }, [cifra('Personas distintas', num.format(A.personas), antes('personas')), cifra('Han entrado hoy', num.format(U.hoy)), cifra('Veces que han entrado', num.format(A.visitas), antes('visitas')), cifra('Tiempo de cada vez', tiempo(A.segundos / A.visitas), 'De media')]));

  var dias = U.dias.slice(0, -1).filter(function (d) { return !desde || new Date(d.dia + 'T23:59:59Z') >= desde; });
  var fecha = function (d) { return new Date(d + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }); };
  var series = [{ n: 'Web', v: dias.map(function (d) { return d.web; }) }]; if (app) series.push({ n: 'App', v: dias.map(function (d) { return d.app; }) });
  T.append(el('div', { class: 'graficos' }, [grafico('Personas por día, hasta ayer', dias.map(function (d) { return fecha(d.dia); }), series, function (v) { return num.format(v); }, dias.length > 31 || innerWidth <= 700 && dias.length > 14),
    grafico('A qué hora entran (hora de España)', U.horas.map(function (_, h) { return h + ' h'; }), [{ n: 'Entradas', v: U.horas }], function (v) { return num.format(v) + (v === 1 ? ' entrada' : ' entradas'); })]));
  var mejor = U.horas.indexOf(Math.max.apply(null, U.horas));
  T.append(el('p', { class: 'gris' }, 'La hora con más gente es de ' + mejor + ' a ' + (mejor + 1) + '. Es buen momento para mandar una notificación.'));

  T.append(el('h2', {}, 'Desde dónde entran'), fichas([['Dónde'], ['Personas', 'n'], ['Veces', 'n'], ['Tiempo total', 'n']], (U.sitios || []).map(function (x) { return fila([SITIO[x.sitio], conBarra(x.personas, U.sitios[0].personas, num.format(x.personas)), cl('n', num.format(x.visitas)), cl('n', tiempo(x.segundos))]); })),
    el('p', { class: 'gris' }, 'Una persona que usa el ordenador y el móvil cuenta en las dos filas.'));

  // Dos nombres internos pueden ser la misma sección
  var junto = {}, orden = []; (U.secciones || []).forEach(function (x) { var k = seccion(x.modulo, x.subtab), y = junto[k]; if (!y) { junto[k] = y = { n: k, p: 0, s: 0 }; orden.push(y); } y.p = Math.max(y.p, x.personas); y.s += x.segundos; });
  orden.sort(function (a, b) { return b.s - a.s; });
  function filas(l) { return fichas([['Sección'], ['Tiempo', 'n'], ['Personas', 'n'], ['De cada 100 personas', 'n']], l.map(function (x) { return fila([x.n, conBarra(x.s, orden[0].s, tiempo(x.s)), cl('n', num.format(x.p)), cl('n', num.format(Math.round(x.p / A.personas * 100)))]); })); }
  T.append(el('h2', {}, 'Qué secciones usan'), filas(orden.slice(0, 12)));
  if (orden.length > 12) T.append(el('details', { class: 'mas' }, [el('summary', {}, 'Ver las otras ' + (orden.length - 12)), el('div', {}, filas(orden.slice(12)))]));

  var R = U.repiten;
  T.append(el('h2', {}, 'Cuánto vuelven'), el('div', { class: 'cifras' }, [cifra('Entraron un solo día', num.format(R.uno), pct(R.uno, A.personas) + ' de las personas'), cifra('De 2 a 4 días', num.format(R.pocos), pct(R.pocos, A.personas)), cifra('5 días o más', num.format(R.muchos), pct(R.muchos, A.personas))]));
}

/* ---------- Notificaciones ---------- */
var PUBLICO = [['todos', 'Todos los que tienen la app'], ['con_sesion', 'Con la sesión iniciada'], ['sin_sesion', 'Sin iniciar sesión'], ['dormidos', 'No la abren hace 30 días']];
var DESTINO = [['inicio', 'La app, en el inicio'], ['crear', 'Crear sesión'], ['sesiones', 'Mis sesiones'], ['calendario', 'Calendario'], ['biblioteca', 'Biblioteca de ejercicios'], ['partidos', 'Partidos'], ['pizarra', 'Pizarra'], ['plantilla', 'Plantilla'], ['suscripcion', 'Los planes de suscripción']];
var ESTADO_A = { programado: 'Programada', enviando: 'Saliendo', enviado: 'Enviada', anulado: 'Anulada' };
var MOTIVO = { ya_no_existe: 'ya no tienen la app', sin_permiso: 'han quitado el permiso', falta_clave: 'falta conectar', clave_mal: 'la clave no vale', sin_respuesta: 'no contestó la tienda', cortado: 'se cortó el envío' };
var AV_D = null, borrador = null, avReloj = 0;
function nuevoId() { return crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, function (c) { return (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16); }); }
function traerAvisos() { return pedir({ para: 'app-avisos', accion: 'panel' }).then(function (j) { AV_D = j; return j; }); }
function de(l, k) { var x = l.filter(function (y) { return y[0] === k; })[0]; return x ? x[1] : k; }
function avisos(T) {
  T.append(el('h1', {}, 'Notificaciones'));
  if (!AV_D) {
    var esp = el('p', { class: 'espera' }, 'Cargando…'); T.append(esp);
    traerAvisos().then(function () { if (vista === 'avisos') pintar(); }).catch(function () { esp.textContent = 'No se han podido cargar. Vuelve a pulsar «Notificaciones».'; });
    return;
  }
  var M = AV_D.moviles, K = AV_D.claves, b = borrador = borrador || { id: nuevoId(), titulo: '', texto: '', destino: 'inicio', publico: 'todos', plataforma: '', idioma: '', cuando: 'ahora', dia: '', hora: '20:00' };
  [['iphone', 'iPhone'], ['android', 'Android']].forEach(function (x) { if (K[x[0]] !== 'bien') T.append(avisoClaro(K[x[0]] === 'falta_clave' ? 'Falta conectar los avisos de ' + x[1] + '. Hasta entonces no sale nada a esos móviles.' : K[x[0]] === 'sin_respuesta' ? 'Ahora no se puede comprobar la conexión con ' + x[1] + '.' : 'La clave de ' + x[1] + ' no funciona (' + K[x[0]] + '). Hay que revisarla antes de enviar.')); });
  T.append(el('div', { class: 'cifras' }, [cifra('Pueden recibir notificaciones', num.format(M.avisos), 'De ' + num.format(M.app) + ' móviles con la app'), cifra('iPhone', num.format(M.iphone)), cifra('Android', num.format(M.android)), cifra('Con la sesión iniciada', num.format(M.con_sesion), num.format(M.sin_sesion) + ' sin iniciar')]));

  /* Escribir */
  function campo(t, c, ayuda) { return el('label', {}, [t, c, ayuda || null]); }
  function elige(k, o) { var s = el('select', { onchange: function () { b[k] = s.value; if (k === 'cuando') fechas.hidden = s.value === 'ahora'; cuenta(); } }, o.map(function (x) { return el('option', { value: x[0] }, x[1]); })); s.value = b[k]; return s; }
  function letras(k, tope, e) { var n = el('span', { class: 'gris' }, b[k].length + ' de ' + tope); e.value = b[k]; e.maxLength = tope; e.addEventListener('input', function () { b[k] = e.value; n.textContent = e.value.length + ' de ' + tope; ver(); }); return [e, n]; }
  var tit = letras('titulo', 60, el('input', { type: 'text', placeholder: 'Por ejemplo: Nuevos rondos' })), txt = letras('texto', 180, el('textarea', { rows: '3', placeholder: 'Por ejemplo: Tres rondos para trabajar la salida de balón. Míralos antes de tu próxima sesión.' }));
  var d = el('input', { type: 'date', oninput: function () { b.dia = d.value; ver(); } }), h = el('input', { type: 'time', oninput: function () { b.hora = h.value; ver(); } }); d.value = b.dia; h.value = b.hora;
  var fechas = el('div', { class: 'par' }, [campo('Día', d), campo('Hora de España', h)]); fechas.hidden = b.cuando === 'ahora';
  var pt = el('strong'), px = el('div'), total = el('b'), reparto = el('p', { class: 'gris' }), m = el('p', { class: 'mal', role: 'alert' }), n = null, turno = 0;
  var mandar = el('button', { class: 'btn', type: 'button', onclick: function () { if (!mandar.dataset.si) { mandar.dataset.si = '1'; ver(); atras.focus(); return; } guardarAviso(mandar, b, false); } }), atras = el('button', { class: 'btn dos', type: 'button', onclick: function () { delete mandar.dataset.si; ver(); mandar.focus(); } }, 'Volver'), seguro = el('p');
  var probar = el('button', { class: 'btn dos', type: 'button', onclick: function () { guardarAviso(probar, { id: nuevoId(), titulo: b.titulo, texto: b.texto, destino: b.destino, publico: 'yo', cuando: 'ahora' }, true); } }, 'Enviármela solo a mí');
  function cuandoEs() { return b.cuando === 'ahora' ? 'ahora mismo' : b.dia && b.hora ? 'el ' + b.dia.split('-').reverse().join('/') + ' a las ' + b.hora : ''; }
  function ver() {
    pt.textContent = b.titulo || 'Título'; px.textContent = b.texto || 'Aquí verás tu mensaje';
    var escrito = b.titulo.trim() && b.texto.trim(), si = !!mandar.dataset.si, t = n ? (K.iphone === 'bien' ? n.iphone : 0) + (K.android === 'bien' ? n.android : 0) : 0;
    total.textContent = n ? num.format(t) : '…'; reparto.textContent = n ? num.format(n.iphone) + ' iPhone y ' + num.format(n.android) + ' Android' + (t < n.iphone + n.android ? '. Solo cuentan los que ya están conectados.' : '') : '';
    mandar.disabled = !escrito || !t || !cuandoEs(); probar.disabled = !escrito || !M.yo; if (mandar.disabled) { delete mandar.dataset.si; si = false; }
    mandar.textContent = si ? (b.cuando === 'ahora' ? 'Sí, enviar a ' + num.format(t) : 'Sí, programar') : b.cuando === 'ahora' ? 'Enviar' : 'Programar';
    atras.hidden = seguro.hidden = !si; probar.hidden = si; seguro.textContent = 'Saldrá ' + cuandoEs() + ' a ' + num.format(t) + (t === 1 ? ' móvil.' : ' móviles.') + (b.cuando === 'ahora' ? ' Una vez enviada no se puede retirar.' : ' Hasta entonces la puedes anular.');
  }
  function cuenta() { var yo = ++turno; n = null; delete mandar.dataset.si; ver(); pedir({ para: 'app-avisos', accion: 'contar', publico: b.publico, plataforma: b.plataforma, idioma: b.idioma }).then(function (j) { if (yo === turno) { n = j; ver(); } }).catch(function () { if (yo === turno) m.textContent = 'No se ha podido contar a cuántos llega. Prueba otra vez.'; }); }
  function guardarAviso(boton, x, prueba) {
    m.textContent = ''; boton.disabled = true;
    pedir({ para: 'app-avisos', accion: 'crear', id: x.id, titulo: x.titulo, texto: x.texto, destino: x.destino, publico: x.publico, plataforma: x.plataforma, idioma: x.idioma, cuando: x.cuando === 'ahora' ? null : x.dia + 'T' + x.hora })
      .then(function () { if (!prueba) borrador = null; return traerAvisos(); }).then(function () { if (vista === 'avisos') { pintar(); var l = document.getElementById('historial'); if (l) l.scrollIntoView({ block: 'start' }); } })
      .catch(function (e) { boton.disabled = false; m.textContent = e.message === 'fecha' ? 'Ese día y esa hora ya han pasado, o faltan más de un año.' : e.message === 'claves' ? 'Todavía no está conectado el envío a esos móviles.' : 'No se ha podido guardar. Prueba otra vez: no se enviará dos veces.'; });
  }
  T.append(el('h2', {}, 'Escribir una notificación'), el('div', { class: 'escribir' }, [
    el('div', { class: 'formulario' }, [campo('Título', tit[0], tit[1]), campo('Mensaje', txt[0], txt[1]), el('div', { class: 'par' }, [campo('A quién', elige('publico', PUBLICO)), campo('En qué móviles', elige('plataforma', [['', 'iPhone y Android'], ['iphone', 'Solo iPhone'], ['android', 'Solo Android']])), campo('Idioma del móvil', elige('idioma', [['', 'Todos'], ['es', 'Español'], ['en', 'Inglés'], ['otros', 'Otros idiomas']])), campo('Al tocarla se abre', elige('destino', DESTINO)), campo('Cuándo', elige('cuando', [['ahora', 'Ahora'], ['dia', 'Otro día']]))]), fechas]),
    el('div', { class: 'envio' }, [el('p', { class: 'gris' }, 'Así se verá'), el('div', { class: 'previa' }, [el('div', {}, [pt, el('span', {}, 'ahora')]), px]), el('p', {}, [total, ' móviles la recibirán']), reparto, seguro, el('div', { class: 'botones' }, [mandar, atras, probar]), m,
      M.yo ? null : el('p', { class: 'gris' }, 'Para enviártela solo a ti, abre antes la app en tu móvil, entra con tu cuenta de administración y acepta las notificaciones.')])]));

  /* Historial */
  T.append(el('h2', { id: 'historial' }, 'Enviadas y programadas'));
  if (!AV_D.avisos.length) T.append(el('p', { class: 'gris' }, 'Todavía no has enviado ninguna.'));
  else T.append(fichas([['Mensaje'], ['Cuándo'], ['A quién'], ['iPhone', 'n'], ['Android', 'n'], ['La abren', 'n'], ['Estado']], AV_D.avisos.map(function (a) {
    var ok = a.iphone + a.android, mal = a.iphone_mal + a.android_mal, x = a.estado !== 'programado' ? null : el('button', { class: 'btn dos', type: 'button', onclick: function () {
      if (!x.dataset.si) { x.dataset.si = '1'; x.textContent = 'Sí, anular'; return; }
      x.disabled = true; pedir({ para: 'app-avisos', accion: 'anular', id: a.id }).catch(function () {}).then(traerAvisos).then(function () { if (vista === 'avisos') pintar(); });
    } }, 'Anular');
    function lado(k) { return a.plataforma && a.plataforma !== k || a.estado === 'programado' || a.estado === 'anulado' ? '—' : num.format(a[k]); }
    return fila([el('div', { class: 'mensaje' }, [el('strong', {}, a.titulo), el('div', { class: 'gris' }, a.texto), mal ? el('div', { class: 'mal' }, 'No llegó a ' + num.format(mal) + ': ' + Object.keys(a.motivos || {}).map(function (k) { return (MOTIVO[k] || k) + ' (' + num.format(a.motivos[k]) + ')'; }).join(', ')) : null]),
      cl('f', hora(a.programado)), a.publico === 'yo' ? 'Solo a ti' : de(PUBLICO, a.publico) + (a.idioma ? ', ' + { es: 'en español', en: 'en inglés', otros: 'otros idiomas' }[a.idioma] : ''), cl('n', lado('iphone')), cl('n', lado('android')), cl('n', ok ? num.format(a.abiertos) + ' (' + pct(a.abiertos, ok) + ')' : '—'), el('div', {}, [ESTADO_A[a.estado] + (a.estado === 'enviando' && a.quedan ? ', faltan ' + num.format(a.quedan) : ''), x ? ' ' : null, x])]);
  })));
  cuenta();
  // Mientras está saliendo una, la tabla se pone al día sola (sin tocar lo que se está escribiendo)
  clearTimeout(avReloj);
  if (AV_D.avisos.some(function (a) { return a.estado === 'enviando' || a.estado === 'programado' && new Date(a.programado) <= new Date(); })) avReloj = setTimeout(function mira() {
    if (vista !== 'avisos') return;
    if (/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName) || mandar.dataset.si) { avReloj = setTimeout(mira, 5000); return; }
    traerAvisos().then(function () { if (vista === 'avisos') pintar(); }).catch(function () {});
  }, 5000);
}

var t = /^#activar=([A-Za-z0-9_-]{40,})$/.exec(location.hash);
if (t) activar(t[1]); else if (sesion() || hub()) cargar(); else entrar();
})();
