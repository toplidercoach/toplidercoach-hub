/* Página para pedir que se elimine la cuenta sin tener la app (lo exige Google Play).
   Comprueba el usuario igual que el planificador (primero WordPress y después Supabase) y usa la misma función
   del servidor que la app: cuenta_borrado. No guarda la contraseña ni deja la sesión abierta en este navegador. */
(function () {
  'use strict';
  const web = window.web, t = web.t, caja = document.getElementById('baja');
  const WP = 'https://toplidercoach.com/wp-json/toplider/v1/auth';
  const BASE = 'https://cqteodxyvavyroxeshoz.supabase.co';
  const CLAVE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNxdGVvZHh5dmF2eXJveGVzaG96Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjUyNzc2OTksImV4cCI6MjA4MDg1MzY5OX0.8sJC6twae2pnrf8NDVlOV2KnSOhBC1RrqWC0IiuE614';
  let paso = 'entrar', carnet = '', cuenta = '', borrarEl = '', error = '', ocupado = false;

  const mandar = (url, datos, token) => fetch(url, {
    method: 'POST', cache: 'no-store',
    headers: url === WP ? { 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json', apikey: CLAVE, Authorization: 'Bearer ' + (token || CLAVE) },
    body: JSON.stringify(datos)
  });

  async function entrar(usuario, clave) {
    let sinRed = false;
    try {
      const d = await (await mandar(WP, { username: usuario, password: clave })).json();
      if (d.success && d.supabase_jwt) return { carnet: d.supabase_jwt, cuenta: (d.user && (d.user.email || d.user.name)) || usuario };
    } catch (e) { sinRed = true; }
    const r = await mandar(BASE + '/auth/v1/token?grant_type=password', { email: usuario, password: clave });
    const s = await r.json();
    if (r.ok && s.access_token) return { carnet: s.access_token, cuenta: (s.user && s.user.email) || usuario };
    throw new Error(sinRed || r.status >= 500 || r.status === 429 ? 'red' : 'clave');
  }
  async function servidor(accion) {
    const r = await mandar(BASE + '/rest/v1/rpc/cuenta_borrado', { p_accion: accion }, carnet);
    if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? 'sesion' : 'red');
    return r.json();
  }

  const MENSAJES = {
    clave: 'El usuario o la contraseña no son correctos. Si no puedes entrar, escríbenos al correo de más abajo.',
    red: 'Ahora no podemos atender la petición. Vuelve a intentarlo en un momento.',
    sesion: 'Ha pasado demasiado tiempo. Vuelve a escribir tu contraseña.'
  };
  const el = (tipo, props, ...hijos) => { const e = Object.assign(document.createElement(tipo), props); e.append(...hijos); return e; };
  const fecha = d => { const [a, m, x] = d.split('-').map(Number); return new Date(a, m - 1, x).toLocaleDateString(web.idioma === 'en' ? 'en-GB' : 'es-ES', { day: 'numeric', month: 'long', year: 'numeric' }); };
  const boton = (texto, clase, alPulsar) => el('button', { type: alPulsar ? 'button' : 'submit', className: 'b2 ' + clase, textContent: t(texto), onclick: alPulsar || null });

  // Hace una cosa con el servidor, con los botones parados mientras tanto
  async function hacer(f) {
    if (ocupado) return;
    ocupado = true; error = '';
    caja.querySelectorAll('button').forEach(b => { b.disabled = true; });
    const aviso = caja.querySelector('.mal'); if (aviso) aviso.textContent = '';
    const antes = paso;
    try { await f(); } catch (e) {
      error = MENSAJES[e.message] ? e.message : 'red';
      if (error === 'sesion') { paso = 'entrar'; carnet = ''; }
    }
    ocupado = false;
    if (paso === antes && error) { // se queda lo que ya había escrito
      caja.querySelectorAll('button').forEach(b => { b.disabled = false; });
      const a = caja.querySelector('.mal'); a.textContent = t(MENSAJES[error]);
      return;
    }
    pintar(); caja.querySelector('h2').focus();
  }
  const ver = r => { if (r.pedida) { borrarEl = r.borrar_el; paso = 'pedida'; } else paso = 'confirmar'; };

  function pintar() {
    const h2 = s => el('h2', { textContent: t(s), tabIndex: -1 }), p = s => el('p', { textContent: t(s) });
    const mal = el('p', { className: 'mal', textContent: error ? t(MENSAJES[error]) : '' }); mal.setAttribute('role', 'alert');
    const quien = () => el('p', {}, t('Cuenta:') + ' ', el('b', { textContent: cuenta }));
    if (paso === 'entrar') {
      const viejo = caja.querySelector('input[name=usuario]');
      const u = el('input', { name: 'usuario', type: 'text', required: true, autocomplete: 'username', autocapitalize: 'none', spellcheck: false, value: viejo ? viejo.value : cuenta });
      const c = el('input', { name: 'clave', type: 'password', required: true, autocomplete: 'current-password' });
      const f = el('form', { onsubmit: e => { e.preventDefault(); hacer(async () => { const s = await entrar(u.value.trim(), c.value); carnet = s.carnet; cuenta = s.cuenta; ver(await servidor('ver')); }); } },
        el('label', {}, t('Correo o usuario'), u), el('label', {}, t('Contraseña'), c), mal, el('div', { className: 'pie' }, boton('Continuar', 'verde')));
      caja.replaceChildren(h2('Pide que se elimine tu cuenta'), p('Entra con el mismo usuario y la misma contraseña que usas en la app o en la web. Todavía no se elimina nada: antes te pediremos que lo confirmes.'), f);
    } else if (paso === 'confirmar') {
      const si = el('input', { type: 'checkbox' }), rojo = boton('Eliminar mi cuenta', 'rojo', () => { if (si.checked) hacer(async () => ver(await servidor('pedir'))); });
      rojo.disabled = true; si.onchange = () => { rojo.disabled = !si.checked; };
      caja.replaceChildren(h2('¿Seguro que quieres eliminarla?'), quien(),
        p('Se eliminarán tu usuario y todo lo que has guardado: jugadores, sesiones, ejercicios propios, partidos e informes. Después no se puede recuperar.'),
        p('Tu suscripción no se cancela sola. Cancélala donde la contrataste para que no te vuelvan a cobrar.'),
        el('label', { className: 'marca' }, si, el('span', { textContent: t('Entiendo que perderé todos mis datos') })), mal,
        el('div', { className: 'pie' }, boton('Cancelar', '', salir), rojo));
    } else if (paso === 'pedida') {
      caja.replaceChildren(h2('Has pedido eliminar tu cuenta'), quien(),
        el('p', {}, t('Borraremos tus datos como tarde el') + ' ', el('b', { textContent: fecha(borrarEl) }), '.'),
        p('Hasta entonces puedes entrar, sacar lo que quieras guardar o cambiar de idea.'), mal,
        el('div', { className: 'pie' }, boton('No eliminar mi cuenta', '', () => hacer(async () => { const r = await servidor('anular'); if (r.pedida) throw new Error('red'); paso = 'anulada'; })), boton('Salir', 'verde', salir)));
    } else {
      caja.replaceChildren(h2('Tu cuenta sigue activa'), quien(), p('Hemos anulado la petición. No se borrará nada.'), el('div', { className: 'pie' }, boton('Salir', 'verde', salir)));
    }
  }
  function salir() { paso = 'entrar'; carnet = cuenta = borrarEl = error = ''; caja.replaceChildren(); pintar(); caja.querySelector('h2').focus(); }

  web.repintar.push(pintar);
  web.empieza();
})();
