// Solo para las capturas del iPhone simulado: recorre la app con el club de demostración y pide una foto en cada pantalla.
// La máquina de GitHub la añade a su copia; no va en la app que se instala.
(function () {
  window.__actividadCargado = true; // que este paseo no cuente en las estadísticas de uso
  const BASE = 'http://127.0.0.1:8123/';
  const S = localStorage, w = ms => new Promise(r => setTimeout(r, ms));
  Object.keys(S).filter(k => /avis/i.test(k)).forEach(k => S.removeItem(k));
  const di = (ruta, texto) => fetch(BASE + ruta, { method: 'POST', body: String(texto || '') }).catch(() => 0);
  addEventListener('error', e => di('nota', 'ERROR ' + e.message + ' ' + (e.filename || '').split('/').pop() + ':' + e.lineno));
  addEventListener('unhandledrejection', e => di('nota', 'PROMESA ' + String(e.reason && e.reason.message || e.reason).slice(0, 200)));
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const fuera = () => {
    const W = document.documentElement.clientWidth, o = new Set();
    for (const e of $$('body *')) {
      const r = e.getBoundingClientRect(); if (!r.width || !r.height || r.right <= W + 2 || e.closest('svg')) continue;
      let x = e.parentElement; while (x && x !== document.body && !/auto|scroll|hidden|clip/.test(getComputedStyle(x).overflowX)) x = x.parentElement;
      if (!x || x === document.body) o.add(e.tagName + '.' + String(e.className).slice(0, 30) + ' ' + Math.round(r.right));
    }
    return `ancho ${W} alto ${innerHeight} se sale: ${[...o].slice(0, 4).join(' | ') || 'nada'}`;
  };
  const foto = async n => { await w(500); await di('nota', n + ': ' + fuera()); await di('foto/' + n); };
  const bajar = async (y, s) => { (s ? $(s) : document.scrollingElement).scrollTop = y; await w(400); };
  const ir = async t => { $$('.main-tab').find(x => (x.getAttribute('onclick') || '').includes("'" + t + "'")).click(); await w(3500); await bajar(0); };
  const sub = async t => { $$('.vista-modulo.active .sub-tab').find(x => x.textContent.includes(t)).click(); await w(4000); await bajar(0); };
  const vista = async v => { cmPfCambiarVista(v); await w(5000); await bajar(0); };
  const entrar = (id, us, nombre, rol) => {
    S.setItem('hub_user', JSON.stringify({ id, name: nombre, display_name: nombre, username: us, email: us + '@toplidercoach.com', demo: true }));
    S.setItem('hub_token', 'demo'); S.setItem('tlc_demo_role', rol);
  };
  const paso = async (n, f) => { try { await f(); } catch (e) { await di('nota', 'FALLO en ' + n + ': ' + e.message); } };
  const FASES = [
    async () => {
      await w(7000); await foto('01-portada');
      await paso('portada', async () => {
        const caja = $$('body *').filter(e => e.scrollHeight > e.clientHeight + 200 && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.clientHeight > 300)[0] || document.scrollingElement;
        for (let i = 1; i < 3; i++) { caja.scrollTop = i * (innerHeight - 120); await foto('02-portada-' + i); }
      });
      await paso('suscribirme', async () => { $('.ho-botones .ho-ir').click(); await w(4000); await foto('03-suscribirse'); });
      entrar(100000017, 'demo.entrenador', 'Roberto Cifuentes', 'entrenador');
    },
    async () => {
      await w(9000); await foto('10-dashboard');
      await paso('menu', async () => { await bajar(600); await foto('11-dashboard-2'); await bajar(0); });
      await paso('menu inferior', async () => { const m = $$('body *').filter(e => !e.children.length && e.textContent.trim() === 'Menú' && e.getBoundingClientRect().width).pop(); const b = m.closest('button') || m; b.click(); await w(1200); await foto('12-menu'); $$('button').filter(x => /^[×✕✖]$/.test(x.textContent.trim()) && x.getBoundingClientRect().width).pop().click(); await w(800); });
      await paso('crear', async () => { await ir('planificador'); await foto('15-crear-sesion'); await bajar(500); await foto('16-crear-sesion-2'); await sub('Asistencia'); await foto('17-asistencia'); });
      await paso('calendario', async () => { await ir('planificador'); await sub('Calendario'); await foto('20-calendario'); });
      await paso('periodizacion', async () => { await sub('Periodización'); await foto('21-periodizacion'); });
      await paso('biblioteca', async () => { await ir('biblioteca'); await w(4000); await foto('30-biblioteca'); ($('.ejb-c') || $('#lista-ejercicios .ejercicio-card')).click(); await w(4500); await foto('31-ejercicio'); });
      await paso('partidos', async () => { await bajar(0); await ir('matchstats'); await foto('40-partidos'); $$('.vista-modulo.active button').find(b => /Nuevo Partido/.test(b.textContent)).click(); await w(1500); await foto('41-nuevo-partido'); });
      await paso('pizarra', async () => { await ir('pizarra'); await w(3000); await foto('50-pizarra'); });
      entrar(100000014, 'demo.direccion', 'Dirección Rapid Alianza', 'direccion');
    },
    async () => {
      await w(9000);
      await paso('gps', async () => { await ir('prepfisica'); await vista('sesiones'); await foto('60-gps'); $('.cmpf-ses-row').click(); await w(5500); await foto('61-gps-sesion'); });
      await di('fin');
    }
  ];
  addEventListener('DOMContentLoaded', async () => {
    const s = document.createElement('style'); s.textContent = '#tlc-inicio,#tlc-bar,#tlc-panel,[id^=tlc-tour]{display:none!important}'; document.head.append(s);
    const f = +(S.getItem('guia_fase') || 0); if (!FASES[f]) return;
    S.setItem('guia_fase', f + 1); await di('nota', 'Fase ' + f + ' ' + navigator.userAgent);
    await paso('fase ' + f, FASES[f]); if (FASES[f + 1]) location.reload();
  });
})();
