// ========== EJ-CONTROL-IA.JS — Control del negocio de los créditos ==========
// Solo para las cuentas administradoras: el permiso lo comprueba el servidor, no esta pantalla.
// Se carga después de ej-crear-ia.js, del que usa la ventana.
(function () {
'use strict';
const A = window.ejAnimarIA, V = window.ejCrearIA; if (!A || !V) return;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v, d) => { const t = Math.abs(v).toFixed(d), [a, b] = t.split('.'); return (v < 0 && +t ? '−' : '') + a.replace(/\B(?=(\d{3})+$)/g, '.') + (b ? ',' + b : ''); };
const eur = v => num(+v, 2) + ' €', ent = v => num(+v, 0);
const QUE = { sesion: 'Preparar una sesión', crear: 'Pedir 3 propuestas', ajustar: 'Cambiar una tarea', animar: 'Animar', rival: 'Informe de rival' };
const MINIMO = 30;            // créditos gastados en 30 días para fiarse de la media
const REFERENCIA = 0.022;     // € por crédito, medidos el 27/12/2026 con Sonnet 5.6 (sin uso suficiente todavía)
const CSS = `#eia .ks{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:16px}#eia .k{background:#1e293b;border-radius:12px;padding:14px 16px}#eia .k span{display:block;font-size:14px;color:#cbd5e1}#eia .k b{display:block;font-size:26px;line-height:1.3;color:#fff;font-variant-numeric:tabular-nums}#eia .k small{font-size:13px;color:#a9b6c9}#eia .k.fin{outline:2px solid #a78bfa}
#eia .dosc{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin-bottom:16px}#eia .tb{overflow-x:auto}#eia .tb table{width:100%;border-collapse:collapse}#eia .tb th,#eia .tb td{text-align:right;padding:8px 0 8px 14px;border-bottom:1px solid #334155;white-space:nowrap;font-variant-numeric:tabular-nums}#eia .tb th{font-size:13px;font-weight:600;color:#a9b6c9}#eia .tb th:first-child,#eia .tb td:first-child{text-align:left;padding-left:0}#eia .tb .neg{color:#fca5a5}
#eia .bien{background:#0f3b2e;color:#bbf7d0;border-radius:8px;padding:10px 12px;margin-bottom:14px}@media (max-width:900px){#eia .ks{grid-template-columns:repeat(2,minmax(0,1fr))}#eia .dosc{grid-template-columns:minmax(0,1fr)}}@media (max-width:420px){#eia .k b{font-size:21px}}`;

// Las cuentas, separadas de la pantalla para poder comprobarlas
function cuentas(d) {
  const fiable = d.coste30.creditos >= MINIMO, porCredito = fiable ? d.coste30.gasto / d.coste30.creditos : REFERENCIA;
  const precio = parseFloat(String(d.precio).replace(',', '.')) || 0, netoPaquete = precio / (1 + d.iva / 100) - precio * 0.015 - 0.25;
  const costePaquete = porCredito * d.paquete, apartar = d.pendientes.comprados * porCredito;
  return { fiable, porCredito, netoPaquete, costePaquete, apartar, queda: d.total.neto - d.total.gasto - apartar, aguanta: netoPaquete / costePaquete, hoy: d.hoy_usd / d.tope_usd };
}
function avisos(d, c) {
  const a = [];
  if (c.costePaquete >= c.netoPaquete) a.push(`<b>Estás perdiendo dinero con cada paquete.</b> Servirlo cuesta ${eur(c.costePaquete)} y de él te quedan ${eur(c.netoPaquete)}. Sube el precio o cambia a un modelo más barato.`);
  else if (c.costePaquete > d.aviso) a.push(`<b>Ha subido el coste.</b> Servir un paquete cuesta ${eur(c.costePaquete)}, por encima de tu aviso de ${eur(d.aviso)}. Todavía ganas ${eur(c.netoPaquete - c.costePaquete)} en cada uno.`);
  if (c.hoy >= 1) a.push(`<b>Hoy se ha llegado al tope diario</b> de ${num(d.tope_usd, 0)} $. Nadie puede usar los créditos hasta mañana.`);
  else if (c.hoy >= .8) a.push(`<b>Hoy se ha gastado el ${ent(c.hoy * 100)} % del tope diario</b> de ${num(d.tope_usd, 0)} $. Si se alcanza, la función se para para todos hasta mañana.`);
  if (d.total.sin_importe) a.push(`Hay ${d.total.sin_importe} compras sin importe guardado: míralas en Stripe, porque aquí cuentan como 0 €.`);
  return a;
}
const tabla = (cab, filas, vacio) => (filas.length ? `<div class="tb"><table><thead><tr>${cab.map(x => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${filas.map(f => `<tr>${f.map(x => `<td${/^−/.test(x) ? ' class="neg"' : ''}>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : `<p class="t">${vacio}</p>`);
const mes = m => { const t = new Date(m + '-15T12:00:00').toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }); return t[0].toUpperCase() + t.slice(1); };
const fecha = f => new Date(f + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });

function html(d) {
  const c = cuentas(d), av = avisos(d, c), t = d.total, k = (n, v, s, x) => `<div class="k${x || ''}"><span>${n}</span><b>${v}</b><small>${s}</small></div>`;
  return `${av.map(x => `<div class="av" role="alert">${x}</div>`).join('') || `<div class="bien">Todo en orden. Servir un paquete te cuesta ${eur(c.costePaquete)} y ganas ${eur(c.netoPaquete - c.costePaquete)} en cada uno${c.fiable ? '' : ' (estimado con las pruebas, hasta que haya más uso)'}.</div>`}
  <div class="ks">${k('Te queda después de IVA y Stripe', eur(t.neto), `${ent(t.paquetes)} ${t.paquetes === 1 ? 'compra' : 'compras'}, ${eur(t.cobrado)} cobrados`)}${k('Gastado en Claude', eur(t.gasto), `Incluye los regalos. Pruebas aparte: ${eur(d.pruebas)}`)}${k('Apartado para créditos vendidos', eur(c.apartar), `${ent(d.pendientes.comprados)} créditos pagados y sin usar`)}${k('Beneficio', eur(c.queda), 'Lo primero menos los otros dos', ' fin')}</div>
  <div class="dosc"><div class="c"><h3>Mes a mes</h3>${tabla(['Mes', 'Altas', 'Compras', 'Te queda', 'Claude', 'Diferencia'], d.meses.map(m => [mes(m.mes), ent(m.altas), ent(m.paquetes), eur(m.neto), eur(m.gasto), eur(m.neto - m.gasto)]), 'Todavía no hay movimientos.')}</div>
  <div class="c"><h3>Si Claude te costara más</h3>${tabla(['Coste', 'Servir un paquete', 'Ganas en cada uno'], [1, 2, 3, 4].map(x => [x === 1 ? 'Como ahora' : 'Por ' + x, eur(c.costePaquete * x), eur(c.netoPaquete - c.costePaquete * x)]), '')}<p class="t" style="margin:10px 0 0">Aguantas hasta que el coste se multiplique por ${num(c.aguanta, 1)}.</p></div>
  <div class="c"><h3>Lo que cuesta cada cosa (30 días)</h3>${tabla(['Acción', 'Veces', 'Devueltas', 'Coste medio', 'La más cara'], d.acciones.map(x => [esc(QUE[x.accion] || x.accion), ent(x.veces), ent(x.fallos), num(x.medio * 100, 1) + ' cént.', num(x.maximo * 100, 1) + ' cént.']), 'Nadie lo ha usado en los últimos 30 días.')}</div>
  <div class="c"><h3>Quién gasta más (30 días)</h3>${tabla(['Cuenta', 'Créditos', 'Coste para ti'], d.mayores.map(x => [esc(x.cuenta.replace(/^wp_/, 'Usuario web ').replace(/^sb_(.{8}).*/, 'Usuario club $1')), ent(x.creditos || 0), eur(x.gasto)]), 'Nadie lo ha usado en los últimos 30 días.')}<p class="t" style="margin:10px 0 0">${ent(d.cuentas)} cuentas abiertas. Les quedan ${ent(d.pendientes.regalo)} créditos de regalo, que costarían ${eur(d.pendientes.regalo * c.porCredito)} si los gastan.</p></div></div>
  <div class="c"><h3>Con qué se calcula</h3><p>Hoy se han gastado ${num(d.hoy_usd, 2)} $ de un tope de ${num(d.tope_usd, 0)} $. Cambio usado: 1 $ = ${eur(d.cambio)}. IVA del ${num(d.iva, 0)} %. Stripe, 1,5 % más 0,25 € por compra: con tarjetas de fuera de Europa cobra más.</p><p>${d.precio_modelo ? `Modelo ${esc(d.modelo)}, a ${d.precio_modelo[0]} $ y ${d.precio_modelo[1]} $ por millón de unidades de texto de entrada y salida. Precios revisados el ${esc(fecha(d.precio_revisado))}.` : `El modelo ${esc(d.modelo)} no tiene precio apuntado.`} Si Claude cambia sus precios hay que actualizarlos aquí: esta pantalla no se entera sola.</p><p style="margin:0"><a style="color:#c4b5fd" target="_blank" rel="noopener" href="https://platform.claude.com/docs/en/about-claude/pricing">Ver los precios de Claude</a> · <a style="color:#c4b5fd" target="_blank" rel="noopener" href="https://platform.claude.com/spending/spend-limits">Ver tu límite de gasto en Claude</a></p></div>`;
}
async function abrir() {
  const v = V.ventana('Control del negocio'); if (!v) return;
  if (!document.getElementById('eik-css')) { const s = document.createElement('style'); s.id = 'eik-css'; s.textContent = CSS; document.head.appendChild(s); }
  v.$('.cr').remove(); v.pon = () => {};
  const carga = async () => { let r; try { r = await A.llamar({ accion: 'panel' }); } catch (e) { r = { error: 'red' }; } if (!v.vivo) return; v.cuerpo.innerHTML = r.error ? `<div class="av">${r.error === 'permiso' ? 'Esta pantalla es solo para la administración.' : 'No se han podido cargar los números. Cierra la ventana y vuelve a intentarlo.'}</div>` : html(r); };
  v.cuerpo.innerHTML = '<p class="t">Haciendo cuentas…</p>'; await carga();
}
window.ejControlIA = { abrir, cuentas, avisos };
})();
