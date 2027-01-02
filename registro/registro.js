// Registro propio de TopLiderCoach: elegir plan, crear la cuenta y pagar en Stripe o PayPal. Sin WordPress.
// Con «?prueba» habla con el registro de pruebas (función «registro»); sin él, con el de verdad («registro/real»).
// En pruebas, o mientras el de verdad está cerrado, hace falta el pase que da el administrador (#pase=…). Los datos de la tarjeta nunca pasan por aquí.
(function () {
'use strict';
var BASE = 'https://cqteodxyvavyroxeshoz.supabase.co', CLAVE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNxdGVvZHh5dmF2eXJveGVzaG96Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjUyNzc2OTksImV4cCI6MjA4MDg1MzY5OX0.8sJC6twae2pnrf8NDVlOV2KnSOhBC1RrqWC0IiuE614';
var q = new URLSearchParams(location.search), PRUEBA = q.has('prueba'), FUNCION = PRUEBA ? 'registro' : 'registro/real';
function enlace(x) { return '?' + (PRUEBA ? 'prueba' + (x ? '&' : '') : '') + (x || ''); }
// Suscriptores de siempre: su cuenta y su suscripción están en WordPress. El plugin «tlc-baja» las enseña y las cancela.
var WP = 'https://toplidercoach.com/wp-json/', MEMBRESIA = 'https://toplidercoach.com/registrarse/tu-membresia/';
var app = document.getElementById('app'), eur = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
var PLANES = [['mensual', 'Mensual', 10.9, 'Se paga cada mes'], ['trimestral', 'Trimestral', 24, 'Cada 3 meses. Sale a 8 € al mes'], ['anual', 'Anual', 85, 'Cada año. Sale a 7,08 € al mes']];
var TIENDA = { apple: ['App Store', 'https://apps.apple.com/account/subscriptions'], google: ['Google Play', 'https://play.google.com/store/account/subscriptions'] };
var NOMBRE = {}; PLANES.forEach(function (p) { NOMBRE[p[0]] = p[1]; });
var ERROR = {
  nombre: 'Escribe tu nombre.', correo: 'Revisa el correo, no parece correcto.', clave: 'La contraseña tiene que tener 8 caracteres o más.', condiciones: 'Tienes que aceptar las condiciones para seguir.',
  ya_existe: 'Ese correo ya tiene cuenta. Entra con ella o usa otro correo.', ya_suscrito: 'Ese correo ya tiene una suscripción activa. No hace falta que pagues otra vez.',
  falta_stripe: 'El pago con tarjeta todavía no está preparado.', falta_paypal: 'El pago con PayPal todavía no está preparado.', claves_paypal_mal: 'PayPal no acepta las claves guardadas.', clave_no_es_real: 'El pago con tarjeta todavía no está preparado.', clave_no_es_de_prueba: 'La clave de Stripe guardada no es la de pruebas.',
  falta_correo: 'El envío de correos todavía no está preparado.', enlace: 'Este enlace ya se ha usado o ha caducado. Pide otro.',
  pais: 'Elige tu país.', direccion: 'Escribe tu dirección.', ciudad: 'Escribe tu ciudad.', codigo_postal: 'Revisa el código postal.',
  codigo: 'Ese código no existe o ya no vale.', codigo_plan: 'Ese código es para otro plan.', codigo_usado: 'Ya usaste ese código en tu suscripción anterior.', muchos: 'Has hecho demasiados intentos seguidos. Espera una hora y vuelve a probar.',
  pase: 'Tu pase de prueba ha caducado. Vuelve a abrir esta página desde el administrador.'
};
function el(t, p, h) {
  var e = document.createElement(t);
  for (var k in p || {}) { if (p[k] === null || p[k] === undefined) continue; if (k === 'class') e.className = p[k]; else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), p[k]); else e.setAttribute(k, p[k]); }
  [].concat(h === undefined ? [] : h).forEach(function (x) { if (x !== null && x !== undefined) e.append(x); });
  return e;
}
// Campo de contraseña con el ojo para verla
function conOjo(p) {
  var NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), b;
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
  [['M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z'], ['M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'], ['M4 20 20 4', 'raya']].forEach(function (d) { var r = document.createElementNS(NS, 'path'); r.setAttribute('d', d[0]); if (d[1]) r.setAttribute('class', d[1]); s.append(r); });
  p.setAttribute('aria-label', 'Contraseña');
  b = el('button', { type: 'button', class: 'ver', 'aria-label': 'Ver la contraseña', title: 'Ver la contraseña', onclick: function () {
    var ver = p.type === 'password', t = ver ? 'Ocultar la contraseña' : 'Ver la contraseña';
    p.type = ver ? 'text' : 'password'; b.classList.toggle('visible', ver); b.setAttribute('aria-label', t); b.title = t;
  } }, s);
  return el('span', { class: 'ojo' }, [p, b]);
}
function dia(f) { return new Date(f).toLocaleDateString('es-ES', { timeZone: 'Europe/Madrid', day: 'numeric', month: 'long', year: 'numeric' }); }
function dato(k, v) { if (!PRUEBA) k += '-real'; try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) {} return null; }
function enviar(url, datos, token) {
  return fetch(BASE + url, { method: 'POST', headers: { apikey: CLAVE, Authorization: 'Bearer ' + (token || CLAVE), 'Content-Type': 'application/json' }, body: JSON.stringify(datos) })
    .then(function (r) { return r.json().then(function (j) { if (!r.ok) { var e = new Error(j.error || 'error'); e.estado = r.status; throw e; } return j; }); });
}
function funcion(datos, token) { return enviar('/functions/v1/' + FUNCION, datos, token); }
function queja(e) { return ERROR[e.message] || 'No se ha podido hacer. Prueba otra vez en un momento.'; }
function alRegistroDeSiempre() { location.replace('https://toplidercoach.com/registrarse/?clasico=1'); }
function poner(h) { app.replaceChildren.apply(app, h); scrollTo(0, 0); }

/* ---------- Alta ---------- */
function paises() {
  var n; try { n = new Intl.DisplayNames(['es'], { type: 'region' }); } catch (e) { n = { of: function (c) { return c; } }; }
  return 'AD AE AF AG AI AL AM AO AR AT AU AW AZ BA BB BD BE BF BG BH BI BJ BM BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CK CL CM CN CO CR CV CW CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IQ IS IT JE JM JO JP KE KG KH KI KM KN KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MO MQ MR MS MT MU MV MW MX MY MZ NA NC NE NG NI NL NO NP NR NZ OM PA PE PF PG PH PK PL PR PS PT PW PY QA RE RO RS RU RW SA SB SC SE SG SI SK SL SM SN SO SR SS ST SV SX SZ TC TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VC VE VG VI VN VU WS XK YE YT ZA ZM ZW'
    .split(' ').map(function (c) { return [c, n.of(c)]; }).sort(function (a, b) { return a[1].localeCompare(b[1], 'es'); })
    .map(function (x) { return el('option', { value: x[0], selected: x[0] === 'ES' ? '' : null }, x[1]); });
}
function alta(volver, opciones) {
  var elegido = NOMBRE[q.get('plan')] ? q.get('plan') : 'anual';
  var m = el('p', { class: 'mal', role: 'alert' }), b = el('button', { class: 'btn', type: 'submit' }, 'Ir a pagar'), pp = el('input', { type: 'radio', name: 'via', value: 'paypal' }), ppT = el('span', { class: 'gris' }, 'Con tu cuenta de PayPal');
  var precio = {}, nota = {}, dto = null, cod = el('input', { name: 'codigo', id: 'codigo', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', maxlength: '30' }), dice = el('p', { class: 'gris', role: 'status' }), aplicar = el('button', { class: 'btn dos', type: 'button', onclick: ponerCodigo }, 'Aplicar');
  function pintarPrecios() {
    PLANES.forEach(function (p) {
      var n = dto && dto.precios[p[0]], hay = typeof n === 'number';
      precio[p[0]].replaceChildren.apply(precio[p[0]], hay ? [el('s', { 'aria-label': 'Antes ' + eur.format(p[2]) }, eur.format(p[2])), ' ' + eur.format(n)] : [eur.format(p[2])]);
      nota[p[0]].textContent = !hay ? p[3] : dto.dura === 'siempre' ? 'En todos los pagos' : 'El primer pago. Después, ' + eur.format(p[2]);
    });
  }
  function ponerCodigo() {
    var t = cod.value.trim(); dto = null; pintarPrecios(); dice.className = 'gris'; dice.textContent = '';
    if (!t) return;
    aplicar.disabled = true;
    funcion({ accion: 'codigo', pase: dato('pase'), codigo: t }).then(function (r) {
      if (cod.value.trim() !== t) return;
      dto = r; cod.value = r.codigo; pintarPrecios(); dice.className = 'bien';
      dice.textContent = r.porcentaje + ' % de descuento ' + (r.dura === 'siempre' ? 'en todos los pagos' : 'en el primer pago') + (r.plan ? ', solo en el plan ' + NOMBRE[r.plan].toLowerCase() : '') + '.';
    }).catch(function (e) { dice.className = 'mal'; dice.textContent = queja(e); }).then(function () { aplicar.disabled = false; });
  }
  cod.addEventListener('input', function () { dice.textContent = ''; if (dto) { dto = null; pintarPrecios(); } });
  cod.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); ponerCodigo(); } });
  function campo(t, p, nota) { var i = el('input', p); return el('label', {}, [t, p.type === 'password' ? conOjo(i) : i, nota ? el('small', {}, nota) : null]); }
  // Con PayPal los datos de factura se piden aquí. Con tarjeta los pide Stripe en su página.
  var factura = el('fieldset', { disabled: '', hidden: '' }, [el('legend', {}, 'Datos para la factura'), el('div', { class: 'campos' }, [
    el('label', {}, ['País', el('select', { name: 'pais', autocomplete: 'country' }, paises())]),
    campo('Dirección', { name: 'direccion', autocomplete: 'street-address', maxlength: '200' }),
    campo('Código postal', { name: 'codigo_postal', autocomplete: 'postal-code', maxlength: '12' }), campo('Ciudad', { name: 'ciudad', autocomplete: 'address-level2', maxlength: '100' }),
    campo('NIF', { name: 'nif', autocomplete: 'off', maxlength: '20' }, 'Opcional. Escríbelo si lo necesitas en la factura.')])]);
  function alElegir() { factura.disabled = factura.hidden = !pp.checked; }
  var f = el('form', { novalidate: '', onchange: alElegir, onsubmit: function (ev) {
    ev.preventDefault(); m.textContent = '';
    var d = Object.fromEntries(new FormData(f)); d.accion = 'crear'; d.pase = dato('pase'); d.acepta = !!d.acepta; if (volver) d.token = volver;
    b.disabled = true; b.textContent = 'Preparando el pago…';
    funcion(d).then(function (r) { location.href = r.ir; }).catch(function (e) {
      b.disabled = false; b.textContent = 'Ir a pagar'; m.textContent = queja(e);
      var c = f.elements[{ condiciones: 'acepta', ya_existe: 'correo', ya_suscrito: 'correo', codigo_plan: 'codigo', codigo_usado: 'codigo' }[e.message] || e.message]; if (c && c.focus) c.focus();
    });
  } }, [
    el('fieldset', {}, [el('legend', {}, 'Elige tu plan'), el('div', { class: 'planes' }, PLANES.map(function (p) {
      return el('label', { class: 'opcion' }, [el('input', { type: 'radio', name: 'plan', value: p[0], checked: p[0] === elegido ? '' : null }), el('b', {}, p[1]), precio[p[0]] = el('span', { class: 'precio' }, eur.format(p[2])), nota[p[0]] = el('span', { class: 'gris' }, p[3])]);
    })), el('p', { class: 'gris' }, 'Los tres dan lo mismo: acceso completo al planificador y a todos los contenidos.')]),
    volver ? null : el('fieldset', {}, [el('legend', {}, 'Tus datos'), el('div', { class: 'campos' }, [
      campo('Nombre y apellidos', { name: 'nombre', autocomplete: 'name', maxlength: '100' }), campo('Correo', { name: 'correo', type: 'email', autocomplete: 'email', maxlength: '200' }, 'Con él entrarás en tu cuenta.'),
      campo('Contraseña', { name: 'clave', type: 'password', autocomplete: 'new-password' }, '8 caracteres o más.')])]),
    el('fieldset', {}, [el('legend', {}, 'Cómo quieres pagar'), el('div', { class: 'vias' }, [
      el('label', { class: 'opcion' }, [el('input', { type: 'radio', name: 'via', value: 'tarjeta', checked: '' }), el('b', {}, 'Tarjeta'), el('span', { class: 'gris' }, 'Pago seguro con Stripe. La dirección y el NIF se piden al pagar')]),
      el('label', { class: 'opcion' }, [pp, el('b', {}, 'PayPal'), ppT])])]),
    factura,
    el('div', { class: 'codigo' }, [el('label', { for: 'codigo' }, 'Código de descuento, si tienes uno'), el('div', {}, [cod, aplicar]), dice]),
    el('div', { class: 'pagar' }, [
      el('label', { class: 'acepta' }, [el('input', { type: 'checkbox', name: 'acepta' }), el('span', {}, ['He leído y acepto los ', el('a', { href: 'https://toplidercoach.com/terminos-y-condiciones-tienda/', target: '_blank', rel: 'noopener' }, 'términos y condiciones'), ' y autorizo los cobros de la suscripción. Se renueva sola hasta que la canceles, y puedes hacerlo cuando quieras desde tu cuenta.'])]),
      m, b])
  ]);
  poner([el('h1', {}, volver ? 'Vuelve a TopLiderCoach' : 'Crea tu cuenta'), volver ? null : el('p', { class: 'gris' }, ['¿Ya tienes cuenta? ', el('a', { href: enlace('cuenta') }, 'Entra aquí'), '.']), f].filter(Boolean));
  if (q.get('codigo')) { cod.value = q.get('codigo').slice(0, 30); ponerCodigo(); }
  (opciones ? Promise.resolve(opciones) : funcion({ accion: 'opciones', pase: dato('pase') })).then(function (o) { if (!o.paypal) { pp.disabled = true; pp.parentNode.hidden = true; pp.parentNode.style.display = 'none'; } if (!o.tarjeta) m.textContent = ERROR.falta_stripe; }).catch(function (e) { m.textContent = queja(e); });
}

/* ---------- Al volver del pago ---------- */
function vuelta(id, veces) {
  if (!veces) poner([el('h1', {}, 'Confirmando tu pago…'), el('p', { class: 'gris' }, 'Tarda unos segundos. No cierres esta página.')]);
  funcion({ accion: 'estado', alta: id, pase: dato('pase') }).then(function (r) {
    if (r.entra) return poner([el('h1', {}, 'Ya tienes acceso'), el('p', {}, ['Tu plan ' + NOMBRE[r.plan].toLowerCase() + ' está activo. Entra con el correo ', el('b', {}, r.correo), ' y la contraseña que acabas de elegir.']), el('div', { class: 'botones' }, el('a', { class: 'btn', href: '../' }, 'Abrir el planificador'))]);
    if (veces >= 12) return poner([el('h1', {}, 'El pago aún no está confirmado'), el('p', {}, 'Si has terminado de pagar, espera un minuto y vuelve a mirar. No pagues otra vez.'), el('div', { class: 'botones' }, [el('button', { class: 'btn', onclick: function () { vuelta(id, 0); } }, 'Volver a mirar'), el('a', { class: 'btn dos', href: enlace('') }, 'Volver al registro')])]);
    setTimeout(function () { vuelta(id, (veces || 0) + 1); }, 2500);
  }).catch(function (e) { poner([el('h1', {}, 'No se ha podido comprobar el pago'), el('p', { class: 'mal' }, queja(e)), el('div', { class: 'botones' }, el('button', { class: 'btn', onclick: function () { vuelta(id, 0); } }, 'Volver a mirar'))]); });
}

/* ---------- Tu cuenta ---------- */
function fallo(codigo, estado) { var e = new Error(codigo); e.estado = estado; return e; }
// Primero la cuenta del registro nuevo; si no lo es, la de siempre
function identificar(correo, clave) {
  return enviar('/auth/v1/token?grant_type=password', { email: correo, password: clave }).then(function (j) {
    return funcion({ accion: 'cuenta' }, j.access_token).then(function (d) { dato('cuenta', j.access_token); return cuenta(d); });
  }).catch(function (e) {
    var otra = e.message === 'sin_suscripcion' || e.message === 'sesion';
    if (PRUEBA || !(e.estado === 400 || otra)) throw e;
    return entrarAntigua(correo, clave).catch(function (x) { throw otra && x.message === 'clave' ? fallo('sin_suscripcion', 404) : x; });
  });
}
function entrarAntigua(usuario, clave) {
  return fetch(WP + 'toplider/v1/auth', { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: usuario, password: clave }) })
    .then(function (r) { return r.json().then(function (j) {
      if (j.success && j.supabase_jwt) { dato('antigua', j.supabase_jwt); return antigua(); }
      if (r.status >= 500 || r.status === 429 || j.success) throw fallo('error', r.status);
      throw fallo(/incorrect/i.test(j.message || '') ? 'clave' : 'terminada', r.status);
    }); });
}
function whatsapp(texto) { return el('a', { href: 'https://wa.me/34611126983', target: '_blank', rel: 'noopener' }, texto); }
function entrar(aviso) {
  var c = el('input', { type: 'text', inputmode: 'email', autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false' }), p = el('input', { type: 'password', autocomplete: 'current-password' }), b = el('button', { class: 'btn', type: 'submit' }, 'Entrar'), m = el('p', { class: 'mal', role: 'alert' }, aviso || '');
  poner([el('h1', {}, 'Entra en tu cuenta'), el('form', { novalidate: '', onsubmit: function (ev) {
    ev.preventDefault(); m.textContent = ''; if (!c.value.trim() || !p.value) { m.textContent = 'Escribe tu correo y tu contraseña.'; (c.value.trim() ? p : c).focus(); return; } b.disabled = true;
    identificar(c.value.trim(), p.value).catch(function (e) {
      b.disabled = false;
      if (e.message === 'terminada') m.replaceChildren('Tu suscripción de la web no está activa. Si te siguen cobrando, ', whatsapp('escríbenos por WhatsApp'), ' y lo paramos.');
      else m.textContent = e.message === 'clave' || (PRUEBA && e.estado === 400) ? 'El correo o la contraseña no son correctos.' : e.message === 'sin_suscripcion' ? 'Esa cuenta no tiene una suscripción de la web.' : 'No se ha podido entrar. Prueba otra vez en un momento.';
    });
  } }, [el('div', { class: 'campos' }, [el('label', {}, ['Correo o usuario', c]), el('label', {}, ['Contraseña', conOjo(p)])]), el('div', { class: 'pagar' }, [m, b])]), el('p', {}, el('a', { href: enlace('olvido') }, '¿Has olvidado la contraseña?')), el('p', { class: 'gris' }, ['¿Te suscribiste en toplidercoach.com? Entra aquí con el mismo usuario y contraseña. Si la has olvidado, ', el('a', { href: MEMBRESIA + '?rcp_action=lostpassword' }, 'cámbiala en la web'), '.'])]);
  c.focus();
}
/* ---------- Tu cuenta, para los suscriptores de siempre ---------- */
/* ---------- Antes de cancelar: por qué se va y qué le ofrecemos para que se quede ---------- */
var MOTIVOS = [['precio', 'Es caro para mí'], ['poco_uso', 'No lo uso lo suficiente'], ['falta_algo', 'Me falta algo que necesito'], ['dificil', 'Me resulta difícil de usar'], ['temporal', 'Solo lo necesitaba una temporada'], ['otra_herramienta', 'Me voy a otra herramienta'], ['otro', 'Otro motivo']];
// En estos motivos hay que escribir algo para poder seguir
var CUENTANOS = { falta_algo: 'Cuéntanos qué te falta.', otra_herramienta: 'Dinos a cuál te vas y qué tiene que aquí no encuentras.', otro: 'Cuéntanos qué ha pasado.' };
var REBAJA = { mensual: 'un 30 % de descuento durante los 3 próximos meses', trimestral: 'un 25 % de descuento en tu próxima renovación', anual: 'un 20 % de descuento en tu próxima renovación' };
var REGALO = { mensual: 30, trimestral: 50, anual: 100 };
var TUTORIALES = 'https://club.toplidercoach.com/web/tutoriales.html';
// c = { hasta, token, ref, cancelar, volver }. «cancelar» hace la baja y pinta la pantalla que toque; si no se puede, rechaza con el texto que hay que enseñar.
function baja(c) {
  var r = { motivo: '', comentario: '', paso: 0, vuelve: null, avisar: false }, o = { ofertas: false }, ref = c.ref == null ? null : String(c.ref);
  function rpc(nombre, datos) { return enviar('/rest/v1/rpc/' + nombre, datos, c.token); }
  function boton(clase, texto, hecho) { var b = el('button', { type: 'button', class: clase }, texto); b.addEventListener('click', function () { hecho(); }); return b; }
  function error(m, x) { m.replaceChildren.apply(m, x instanceof Error ? [queja(x)] : [].concat(x)); }
  // Una pantalla: título, párrafos y botones. «botones» recibe cómo bloquearlos mientras se hace algo, y el sitio de los avisos; devuelve la lista.
  function pantalla(titulo, cuerpo, botones) {
    var m = el('p', { class: 'mal', role: 'alert' }), l = [];
    function mientras(promesa) { l.forEach(function (b) { b.disabled = true; }); m.textContent = ''; return promesa.catch(function (x) { l.forEach(function (b) { b.disabled = false; }); error(m, x); }); }
    l = botones(mientras, m);
    poner([el('h1', {}, titulo)].concat(cuerpo, [el('div', { class: 'pagar' }, [m, el('div', { class: 'botones' }, l)])]));
  }
  // La baja de verdad. El motivo se apunta antes; si eso falla, la baja sigue adelante.
  function cancelar() {
    return rpc('registro_motivo_baja', { p_motivo: r.motivo, p_comentario: r.comentario || null, p_ref: ref, p_vuelve: r.vuelve, p_avisar: r.avisar, p_paso: r.paso }).catch(function () {}).then(c.cancelar);
  }
  // Acepta lo que se le ofrece y no cancela
  function quedarse(nivel, opcion) {
    return rpc('registro_baja_quedarse', { p_motivo: r.motivo, p_nivel: nivel, p_opcion: opcion, p_comentario: r.comentario || null, p_ref: ref }).then(function (j) {
      if (!j || j.ok !== true) throw new Error('error');
      poner([el('h1', {}, 'Nos alegra que te quedes'), el('p', {}, 'Tu suscripción sigue activa: no has cancelado nada.'),
        el('p', {}, opcion === 'anual' ? 'Te escribimos por correo para hacer el cambio al plan anual.' : 'Te aplicamos ' + REBAJA[o.plan] + '. Lo hacemos nosotros y te escribimos por correo para confirmártelo.'),
        j.creditos > 0 ? el('p', {}, 'Ya tienes ' + j.creditos + ' créditos más para el asistente.') : null,
        nivel >= 3 ? el('p', {}, 'Y tu regalo sorpresa te llegará por correo.') : null,
        el('div', { class: 'botones' }, [el('a', { class: 'btn', href: '../' }, 'Abrir el planificador'), boton('btn dos', 'Volver a tu cuenta', c.volver)])].filter(Boolean));
    });
  }
  function salir(mientras, texto) { return boton('btn dos', texto || 'Cancelar la suscripción', function () { mientras(cancelar()); }); }
  function seguir() { return boton('btn', 'Seguir suscrito', c.volver); }
  function tutoriales(texto) { return el('a', { href: TUTORIALES, target: '_blank', rel: 'noopener' }, texto); }

  // 1. El motivo
  function motivo() {
    var m = el('p', { class: 'mal', role: 'alert' }), t = el('input', { type: 'text', maxlength: '500', autocomplete: 'off' }), b = el('button', { class: 'btn dos', type: 'submit' }, 'Continuar con la baja'), nota = el('small', {}, 'Opcional.');
    var f = el('form', { novalidate: '', onsubmit: function (ev) {
      ev.preventDefault(); m.textContent = '';
      var x = f.querySelector('input[name=motivo]:checked');
      if (!x) { m.textContent = 'Elige un motivo para poder seguir.'; f.querySelector('input[name=motivo]').focus(); return; }
      r.motivo = x.value; r.comentario = t.value.replace(/\s+/g, ' ').trim();
      if (CUENTANOS[r.motivo] && r.comentario.length < 3) { m.textContent = CUENTANOS[r.motivo]; t.focus(); return; }
      despues(function (promesa) { b.disabled = true; return promesa.catch(function (x) { b.disabled = false; error(m, x); }); });
    }, onchange: function () { var x = f.querySelector('input[name=motivo]:checked'); nota.textContent = x && CUENTANOS[x.value] ? CUENTANOS[x.value] : 'Opcional.'; } },
      [el('fieldset', {}, [el('legend', {}, 'Cuéntanos por qué te vas'), el('div', { class: 'campos' }, MOTIVOS.map(function (x) { return el('label', { class: 'opcion' }, [el('input', { type: 'radio', name: 'motivo', value: x[0] }), el('b', {}, x[1])]); }))]),
        el('div', { class: 'campos' }, el('label', {}, ['¿Quieres contarnos algo más?', t, nota])),
        el('div', { class: 'pagar' }, [m, el('div', { class: 'botones' }, [seguir(), b])])]);
    poner([el('h1', {}, '¿Seguro que quieres irte?'), el('p', { class: 'gris' }, 'Aún no has cancelado. Si cancelas, ' + (c.hasta ? 'seguirás teniendo acceso hasta el ' + c.hasta + ' y ' : '') + 'no se te cobrará más.'), f]);
  }
  // 2. Lo que se le contesta según el motivo. Si no hay nada que ofrecerle, se cancela sin más pantallas.
  function despues(mientras) {
    if (r.motivo === 'precio' && o.ofertas) return precio();
    if (r.motivo === 'otra_herramienta' && o.ofertas) return escalera(1);
    if (r.motivo === 'temporal') return temporada();
    if (r.motivo === 'poco_uso') return aviso('Antes de irte, prueba esto', [el('p', {}, 'Con el asistente, preparar una sesión completa lleva dos minutos: le dices qué quieres trabajar y te la deja hecha.'), el('p', {}, [tutoriales('Mira cómo se hace en los tutoriales'), '.'])]);
    if (r.motivo === 'dificil') return aviso('Te ayudamos a ponerlo en marcha', [el('p', {}, 'Dinos dónde te atascas y lo vemos contigo.'), el('p', {}, [whatsapp('Escríbenos por WhatsApp'), ' o mira ', tutoriales('los tutoriales'), '.'])]);
    if (r.motivo === 'falta_algo') return aviso('Gracias por decírnoslo', [el('p', {}, 'Lo hemos leído. Muchas mejoras del planificador salen de peticiones como la tuya.'), el('p', {}, [whatsapp('Si quieres, lo hablamos por WhatsApp'), '.'])]);
    mientras(cancelar());
  }
  function aviso(titulo, cuerpo) { pantalla(titulo, cuerpo, function (mientras) { return [seguir(), salir(mientras)]; }); }
  function precio() {
    pantalla('No queremos que te vayas por el precio', [el('p', {}, 'Si te quedas, te hacemos ' + REBAJA[o.plan] + '.'),
      o.plan === 'mensual' ? el('p', {}, 'O pásate al plan anual: ' + (o.origen === 'registro' ? 'son ' + eur.format(PLANES[2][2]) + ' al año, ' + eur.format(PLANES[2][2] / 12) + ' al mes.' : 'sale bastante más barato al mes.')) : null].filter(Boolean),
      function (mientras) { return [boton('btn', 'Quiero el descuento', function () { mientras(quedarse(1, 'descuento')); }), o.plan === 'mensual' ? boton('btn', 'Pasarme al plan anual', function () { mientras(quedarse(1, 'anual')); }) : null, salir(mientras, 'Cancelar igualmente')].filter(Boolean); });
  }
  function escalera(n) {
    var regalo = REGALO[o.plan] + ' créditos para el asistente';
    pantalla(['Antes de que te vayas', 'Mejoramos la oferta', 'Nuestra última oferta'][n - 1],
      [el('p', {}, n === 1 ? 'Si te quedas, te hacemos ' + REBAJA[o.plan] + '.' : n === 2 ? 'Si te quedas, te hacemos ' + REBAJA[o.plan] + ' y además te regalamos ' + regalo + '.' : 'Si te quedas: ' + REBAJA[o.plan] + ', ' + regalo + ' y un regalo sorpresa que te llegará por correo.')],
      function (mientras) { return [boton('btn', 'Me quedo', function () { mientras(quedarse(n, 'descuento')); }),
        n < 3 ? boton('btn dos', 'Sigo queriendo irme', function () { r.paso = n; escalera(n + 1); }) : boton('btn dos', 'Cancelar la suscripción', function () { r.paso = 3; mientras(cancelar()); })]; });
  }
  function temporada() {
    var min = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10), f = el('input', { type: 'date', min: min }), s = el('input', { type: 'checkbox' });
    pantalla('Gracias por este tiempo', [el('p', {}, 'Puedes volver cuando quieras.'),
      el('div', { class: 'campos' }, [el('label', {}, ['¿Cuándo piensas volver?', f, el('small', {}, 'Opcional.')]), el('label', { class: 'acepta' }, [s, el('span', {}, 'Escribidme por correo en esa fecha con una oferta para volver.')])])],
      function (mientras, m) { return [seguir(), boton('btn dos', 'Cancelar la suscripción', function () {
        if (f.value && f.value < min) { m.textContent = 'Elige una fecha a partir del ' + dia(min + 'T12:00:00') + '.'; f.focus(); return; }
        if (s.checked && !f.value) { m.textContent = 'Dinos la fecha para poder escribirte.'; f.focus(); return; }
        r.vuelve = f.value || null; r.avisar = s.checked && !!f.value; mientras(cancelar());
      })]; });
  }
  // Qué se le puede ofrecer lo dice el servidor: su plan, y si ya aceptó una oferta en los últimos 12 meses. Si no contesta, no se ofrece nada.
  poner([el('p', { class: 'gris' }, 'Cargando…')]);
  rpc('registro_baja_opciones', { p_ref: ref }).then(function (j) { if (j && REBAJA[j.plan]) o = j; }, function () {}).then(motivo);
}
function pedirAntigua(accion, datos) {
  return fetch(WP + 'tlc-baja/v1/' + accion, { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ carnet: dato('antigua') }, datos)) })
    .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw fallo(j.error || j.code || 'error', r.status); return j; }); });
}
function salirAntigua() { dato('antigua', null); entrar(); }
function enTiendas() {
  return el('p', { class: 'gris' }, ['¿Pagas en la app? Esa suscripción se cancela en ', el('a', { href: TIENDA.apple[1], target: '_blank', rel: 'noopener' }, 'App Store'), ' o en ', el('a', { href: TIENDA.google[1], target: '_blank', rel: 'noopener' }, 'Google Play'), '. Borrar la app no la cancela.']);
}
function antigua(datos) {
  return (datos ? Promise.resolve(datos) : pedirAntigua('cuenta')).then(function (d) {
    var l = d.suscripciones, entra = l.length > 0;
    poner([el('h1', {}, 'Tu cuenta'), el('p', { class: entra ? 'bien' : 'mal' }, entra ? 'Tienes acceso al planificador.' : 'Ahora mismo no tienes una suscripción activa en la web.'),
      el('dl', {}, [el('dt', {}, 'Nombre'), el('dd', {}, d.nombre), el('dt', {}, 'Correo'), el('dd', {}, d.correo)])]
      .concat(l.map(ficha), entra ? null : el('p', {}, ['Si te siguen cobrando, ', whatsapp('escríbenos por WhatsApp'), ' y lo paramos.']), enTiendas(),
        el('div', { class: 'botones' }, [entra ? el('a', { class: 'btn', href: '../' }, 'Abrir el planificador') : null, el('a', { class: 'btn dos', href: MEMBRESIA }, 'Ver mi cuenta en la web'), el('button', { type: 'button', class: 'btn dos', onclick: salirAntigua }, 'Salir')])).filter(Boolean));
  }).catch(function (e) {
    if (e.estado === 401) { dato('antigua', null); entrar('Vuelve a entrar para seguir.'); return; }
    // Sin el plugin, o si la web no contesta, se cancela donde siempre
    poner([el('h1', {}, 'Tu cuenta'), el('p', {}, 'Tu suscripción se gestiona en toplidercoach.com. Entra allí con el mismo usuario y contraseña y cancélala en «Tu membresía».'), enTiendas(),
      el('div', { class: 'botones' }, [el('a', { class: 'btn', href: MEMBRESIA }, 'Ir a «Tu membresía»'), el('button', { type: 'button', class: 'btn dos', onclick: salirAntigua }, 'Salir')])]);
  });
}
function ficha(s) {
  var m = el('p', { class: 'mal', role: 'alert' }), hasta = s.hasta ? dia(s.hasta) : null, b = null;
  var est = s.renueva ? 'Activa' + (hasta ? '. Se renueva el ' + hasta : '') : s.via === 'otra' ? 'Activa, sin cobro automático en la web' + (hasta ? '. Acaba el ' + hasta : '') : 'Cancelada' + (hasta ? '. Tienes acceso hasta el ' + hasta : '');
  // PayPal deja parar el cobro desde su propia web, por si aquí no se puede
  function ayuda() { return s.via === 'paypal' ? ['Cancélala en PayPal: entra en ', el('a', { href: 'https://www.paypal.com/myaccount/autopay/', target: '_blank', rel: 'noopener' }, 'tus pagos automáticos'), ', elige TopLiderCoach y pulsa «Cancelar».'] : ['Para cancelarla, ', whatsapp('escríbenos por WhatsApp'), ' y lo hacemos nosotros.']; }
  if (s.puede) b = el('button', { type: 'button', class: 'btn dos', onclick: function () {
    baja({ hasta: hasta, token: dato('antigua'), ref: s.id, volver: function () { antigua(); }, cancelar: function () {
      return pedirAntigua('cancelar', { id: s.id }).then(antigua, function (e) {
        if (e.estado === 401) { dato('antigua', null); entrar('Vuelve a entrar para seguir. Aún no has cancelado.'); return; }
        throw e.message === 'no_cancelada' ? ['No se ha podido cancelar. '].concat(ayuda()) : 'No sabemos si se ha cancelado. Vuelve a cargar esta página para comprobarlo.';
      });
    } });
  } }, 'Cancelar la suscripción');
  return el('section', {}, [el('h2', {}, s.plan), el('dl', {}, [['Precio', s.precio > 0 ? eur.format(s.precio) : null], ['Pagas con', { tarjeta: 'Tarjeta', paypal: 'PayPal' }[s.via]], ['Suscripción', est]].filter(function (x) { return x[1]; }).flatMap(function (x) { return [el('dt', {}, x[0]), el('dd', {}, x[1])]; })),
    m, b ? el('div', { class: 'botones' }, b) : s.renueva ? el('p', {}, ayuda()) : null]);
}
function olvido() {
  var c = el('input', { type: 'email', autocomplete: 'username' }), b = el('button', { class: 'btn', type: 'submit' }, 'Enviarme el enlace'), m = el('p', { class: 'mal', role: 'alert' });
  poner([el('h1', {}, 'Cambia tu contraseña'), el('p', { class: 'gris' }, 'Te mandamos un enlace a tu correo para elegir una nueva.'), el('form', { novalidate: '', onsubmit: function (ev) {
    ev.preventDefault(); m.textContent = ''; if (!c.value.trim()) { m.textContent = ERROR.correo; c.focus(); return; } b.disabled = true;
    funcion({ accion: 'recuperar', pase: dato('pase'), correo: c.value.trim() }).then(function () { poner([el('h1', {}, 'Mira tu correo'), el('p', {}, ['Si ', el('b', {}, c.value.trim()), ' tiene cuenta, te llegará un enlace en unos minutos. Mira también en el correo no deseado.'])]); })
      .catch(function (e) { b.disabled = false; m.textContent = queja(e); });
  } }, [el('div', { class: 'campos' }, el('label', {}, ['Correo', c])), el('div', { class: 'pagar' }, [m, b])])]);
  c.focus();
}
function claveNueva(codigo) {
  var p = el('input', { type: 'password', autocomplete: 'new-password' }), b = el('button', { class: 'btn', type: 'submit' }, 'Guardar'), m = el('p', { class: 'mal', role: 'alert' }), sesion = null;
  poner([el('h1', {}, 'Elige una contraseña nueva'), el('form', { novalidate: '', onsubmit: function (ev) {
    ev.preventDefault(); m.textContent = ''; if (p.value.length < 8) { m.textContent = ERROR.clave; p.focus(); return; } b.disabled = true;
    // El enlace se gasta al usarlo: si solo falla el guardado, se reintenta con la misma sesión
    (sesion ? Promise.resolve(sesion) : enviar('/auth/v1/verify', { type: 'recovery', token_hash: codigo }).then(function (j) { return (sesion = j.access_token); }, function (e) { throw e.estado < 500 ? new Error('enlace') : e; }))
      .then(function (t) { return fetch(BASE + '/auth/v1/user', { method: 'PUT', headers: { apikey: CLAVE, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify({ password: p.value }) }); })
      .then(function (r) { if (r.ok) return; return r.json().then(function (j) { if (j.error_code !== 'same_password') throw new Error('error'); }); })
      .then(function () { dato('cuenta', sesion); return cuenta(); }).catch(function (e) { b.disabled = false; m.textContent = queja(e); });
  } }, [el('div', { class: 'campos' }, el('label', {}, ['Contraseña nueva', conOjo(p), el('small', {}, '8 caracteres o más.')])), el('div', { class: 'pagar' }, [m, b])])]);
  p.focus();
}
function cuenta(datos) {
  if (!datos && dato('antigua')) return antigua();
  var t = dato('cuenta'); if (!t) { entrar(); return Promise.resolve(); }
  return (datos ? Promise.resolve(datos) : funcion({ accion: 'cuenta' }, t)).then(function (d) {
    var m = el('p', { class: 'mal', role: 'alert' }), bot = d.entra ? [el('a', { class: 'btn', href: '../' }, 'Abrir el planificador'), boton('btn dos', 'Ver los contenidos de la web', function (b) { hacer('web', b, function (r) { location.href = r.ir; }); })] : [];
    function hacer(accion, b, fin) { b.disabled = true; m.textContent = ''; funcion({ accion: accion }, t).then(fin).catch(function (e) { b.disabled = false; m.textContent = queja(e); }); }
    function boton(clase, texto, hecho) { var b = el('button', { type: 'button', class: clase, onclick: function () { hecho(b); } }, texto); return b; }
    if (d.estado === 'cancelado') bot.push(boton('btn', 'Volver a suscribirme', function () { alta(t); }));
    else {
      if (d.falta_direccion) bot.push(boton('btn', 'Completar mi dirección', function (b) { hacer('portal', b, function (r) { location.href = r.ir; }); }));
      if (d.via === 'tarjeta') bot.push(boton('btn dos', 'Cambiar tarjeta y ver facturas', function (b) { hacer('portal', b, function (r) { location.href = r.ir; }); }));
      if (TIENDA[d.via]) bot.push(el('a', { class: 'btn dos', href: TIENDA[d.via][1], target: '_blank', rel: 'noopener' }, 'Gestionar en ' + TIENDA[d.via][0])); // quien paga en la app solo puede cancelar en su tienda
      else if (!d.se_cancela) bot.push(boton('btn dos', 'Cancelar la suscripción', function () {
        baja({ hasta: dia(d.acceso_hasta), token: t, ref: null, volver: function () { cuenta(d); }, cancelar: function () {
          return funcion({ accion: 'cancelar' }, t).then(cuenta, function (e) {
            if (e.estado === 401) { dato('cuenta', null); entrar('Vuelve a entrar para seguir. Aún no has cancelado.'); return; }
            throw e;
          });
        } });
      }));
    }
    bot.push(boton('btn dos', 'Salir', function () { fetch(BASE + '/auth/v1/logout?scope=local', { method: 'POST', headers: { apikey: CLAVE, Authorization: 'Bearer ' + t } }).catch(function () {}); dato('cuenta', null); entrar(); }));
    var est = d.estado === 'cancelado' ? 'Terminada' : d.estado === 'pago_fallido' ? 'Ha fallado el último cobro. Cambia la tarjeta para no perder el acceso' : d.se_cancela ? 'Cancelada. Tienes acceso hasta el ' + dia(d.acceso_hasta) : 'Activa. Se renueva el ' + dia(d.acceso_hasta);
    poner([el('h1', {}, 'Tu cuenta'), el('p', { class: d.entra ? 'bien' : 'mal' }, d.entra ? 'Tienes acceso al planificador.' : 'Ahora mismo no tienes acceso al planificador.'),
      d.falta_direccion ? el('p', { class: 'mal' }, 'Nos falta tu dirección de facturación para calcular el IVA. Pulsa «Completar mi dirección» y escribe al menos tu país y tu código postal. El precio no cambia.') : null,
      el('dl', {}, [['Nombre', d.nombre], ['Correo', d.correo], ['Plan', NOMBRE[d.plan]], ['Pagas con', TIENDA[d.via] ? TIENDA[d.via][0] : d.via === 'tarjeta' ? 'Tarjeta' : 'PayPal'], ['Suscripción', est]].flatMap(function (x) { return [el('dt', {}, x[0]), el('dd', {}, x[1])]; })),
      m, el('div', { class: 'botones' }, bot), d.pagos.length ? el('h2', {}, 'Tus pagos') : null,
      d.pagos.length ? el('table', {}, el('tbody', {}, d.pagos.map(function (p) { return el('tr', {}, [el('td', {}, dia(p.fecha)), el('td', {}, { cobrado: 'Cobrado', fallido: 'No se pudo cobrar', devuelto: 'Devuelto' }[p.estado]), el('td', {}, eur.format(p.importe))]); }))) : null].filter(Boolean));
  }).catch(function (e) { if (e.estado === 401) { dato('cuenta', null); entrar('Vuelve a entrar para seguir.'); return; } if (e.message === 'sin_suscripcion') { entrar('Esa cuenta no tiene una suscripción de la web.'); return; } poner([el('h1', {}, 'Tu cuenta'), el('p', { class: 'mal' }, queja(e))]); });
}

/* ---------- Empezar ---------- */
var pase = /^#pase=([\w-]{30,100})$/.exec(location.hash);
if (pase) { dato('pase', pase[1]); history.replaceState(null, '', location.pathname + location.search); }
var nueva = /^#nueva=([\w-]{20,200})$/.exec(location.hash);
if (nueva) history.replaceState(null, '', location.pathname + (PRUEBA ? '?prueba' : ''));
if (dato('pase')) document.body.prepend(el('p', { class: 'prueba' }, PRUEBA ? 'En pruebas: aquí no se cobra dinero de verdad.' : 'Aún cerrado al público: solo lo ves tú. Aquí SÍ se cobra dinero de verdad.'));
if (nueva) claveNueva(nueva[1]);
else if (q.get('vuelta')) vuelta(q.get('vuelta'), 0);
else if (q.has('cuenta')) cuenta();
else if (q.has('olvido')) olvido();
else if (PRUEBA && !dato('pase')) alRegistroDeSiempre();
// Con el registro cerrado, o si algo falla, nadie se queda sin poder suscribirse: va a la página de siempre
else funcion({ accion: 'opciones', pase: dato('pase') }).then(function (o) { if (!o.tarjeta && !o.paypal) alRegistroDeSiempre(); else alta(null, o); }).catch(function (e) {
  if (dato('pase')) { dato('pase', null); poner([el('h1', {}, 'Vuelve a abrir esta página'), el('p', {}, queja(e))]); } else alRegistroDeSiempre();
});
})();
