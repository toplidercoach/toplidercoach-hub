// ========== RELLENAR-DATOS.JS — pestaña «Rellenar datos» de Gestión de Competición ==========
// Se meten las actas y los pantallazos de un rival y se rellenan Rivales, Análisis de Rivales y, si se quiere, Plan de Partido.
// Los PDF los lee el navegador (js/rd-lector.js); los pantallazos, la función rellenar-datos de Supabase, que también cobra
// los créditos y guarda las actas ya leídas. El informe lo monta js/rd-informe.js.
// Oculta como el resto de funciones con créditos: solo sale con ?animaria=1 (ver js/ej-animar-ia.js).
(function () {
'use strict';
const A = window.ejAnimarIA, C = window.ejCrearIA, L = window.rdLector, I = window.rdInforme;
if (!A || !C || !L || !I) return;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const una = (n, s, p) => `${n} ${n === 1 ? s : p || s + 's'}`, copia = o => (o === undefined ? undefined : JSON.parse(JSON.stringify(o))), vacio = v => v == null || v === '' || v === 0 || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length);
const estable = v => (v && typeof v === 'object' ? (Array.isArray(v) ? '[' + v.map(estable).join() + ']' : '{' + Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => k + ':' + estable(v[k])).join() + '}') : JSON.stringify(v === undefined ? null : v)), igual = (a, b) => estable(a) === estable(b);
const club = () => window.clubId || (typeof clubId !== 'undefined' ? clubId : null), PEND = () => 'rd_pendiente_' + club();
const POS = ['Portero', 'Lateral Dcho.', 'Lateral Izdo.', 'Central', 'Central Dcho.', 'Central Izdo.', 'LT Dcho.', 'LT Izdo.', 'Mediocentro', 'MCD', 'MCO', 'Mediapunta', 'Interior', 'Ext Dcho.', 'Ext Izdo.', 'Delantero', '2º Punta'];
const FORM_PLAN = ['1-4-3-3', '1-4-4-2', '1-4-2-3-1', '1-4-1-4-1', '1-3-5-2', '1-3-4-3', '1-5-3-2', '1-5-4-1', '1-4-5-1', '1-4-4-1-1'];

const CSS = `:is(#rd-root,#pa-root)[hidden]{display:none}:is(#rd-root,#pa-root):not([hidden]){background:#0f172a;color:#e2e8f0;border-radius:12px;padding:20px;display:flex;flex-direction:column;gap:18px;font-size:16px;line-height:1.45}:is(#rd-root,#pa-root) *{box-sizing:border-box}:is(#rd-root,#pa-root) h2,:is(#rd-root,#pa-root) h3,:is(#rd-root,#pa-root) p{margin:0}
:is(#rd-root,#pa-root) .fila{display:flex;flex-wrap:wrap;gap:10px;align-items:center}:is(#rd-root,#pa-root) .cab{justify-content:space-between}:is(#rd-root,#pa-root) .cab h2{font-size:22px;color:#fff}:is(#rd-root,#pa-root) .t{color:#a9b7ca}:is(#rd-root,#pa-root) .cj{background:#1e293b;border:1px solid #334155;border-radius:12px;padding:18px;display:flex;flex-direction:column;gap:14px;min-width:0}:is(#rd-root,#pa-root) .cj>h3{font-size:19px;color:#fff;display:flex;gap:10px;align-items:center}:is(#rd-root,#pa-root) .cj>h3 span{width:28px;height:28px;flex:none;border-radius:50%;background:#047857;display:grid;place-items:center;font-size:15px}
:is(#rd-root,#pa-root) button,:is(#rd-root,#pa-root) .bt{font:inherit;font-weight:700;min-height:44px;padding:9px 18px;border:0;border-radius:8px;background:#334155;color:#fff;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;justify-content:center}:is(#rd-root,#pa-root) button.pri,:is(#rd-root,#pa-root) .bt.pri{background:#15803d}:is(#rd-root,#pa-root) button.mor{background:#7c3aed}:is(#rd-root,#pa-root) button.az{background:#2563eb}:is(#rd-root,#pa-root) button:disabled{background:#475569;color:#cbd5e1;cursor:not-allowed}:is(#rd-root,#pa-root) button.mini{min-height:44px;min-width:44px;padding:4px 8px;background:none;color:#cbd5e1;font-weight:400;text-decoration:underline}
:is(#rd-root,#pa-root) :focus-visible{outline:3px solid #f59e0b;outline-offset:2px}:is(#rd-root,#pa-root) select,:is(#rd-root,#pa-root) input[type=text],:is(#rd-root,#pa-root) input[type=number],:is(#rd-root,#pa-root) input[type=time]{color-scheme:dark;font:inherit;min-height:44px;padding:8px 12px;background:#0f172a;border:1px solid #64748b;border-radius:8px;color:#e2e8f0;max-width:100%}:is(#rd-root,#pa-root) label.et{display:flex;flex-direction:column;gap:5px;flex:1 1 260px;min-width:0;color:#cbd5e1}
:is(#rd-root,#pa-root) .sue{border:2px dashed #60a5fa;border-radius:12px;padding:24px 18px;display:flex;flex-direction:column;align-items:center;gap:12px;text-align:center;background:#16233a}:is(#rd-root,#pa-root) .sue.enc{background:#1e3a5f;border-color:#93c5fd}:is(#rd-root,#pa-root) .sue strong{font-size:18px}
:is(#rd-root,#pa-root) .arc{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px;max-height:420px;overflow:auto}:is(#rd-root,#pa-root) .ar1{background:#0f172a;border:1px solid #334155;border-radius:10px;padding:10px 6px 10px 12px;display:flex;gap:6px;align-items:center;justify-content:space-between;min-width:0}:is(#rd-root,#pa-root) .ar1 div{min-width:0;font-size:14px}:is(#rd-root,#pa-root) .ar1 b{display:block;font-size:15px;overflow-wrap:anywhere}
:is(#rd-root,#pa-root) .ok{color:#86efac}:is(#rd-root,#pa-root) .oj{color:#fde68a}:is(#rd-root,#pa-root) .mal{color:#fca5a5}:is(#rd-root,#pa-root) .des{display:flex;flex-wrap:wrap;gap:10px}:is(#rd-root,#pa-root) .de{background:#0f172a;border:1px solid #475569;border-radius:10px;padding:14px;display:flex;gap:12px;align-items:flex-start;flex:1 1 270px;cursor:pointer}:is(#rd-root,#pa-root) .de.si{border-color:#10b981}:is(#rd-root,#pa-root) .de input{width:22px;height:22px;flex:none;accent-color:#10b981}:is(#rd-root,#pa-root) .de strong{display:block;font-size:17px;margin-bottom:4px}
:is(#rd-root,#pa-root) .du{background:#2b2410;border:1px solid #a16207;border-radius:10px;padding:14px;display:flex;flex-direction:column;gap:10px}:is(#rd-root,#pa-root) .du ul{margin:0;padding-left:20px}:is(#rd-root,#pa-root) .du .lin{display:flex;gap:10px;align-items:center;justify-content:space-between;max-width:440px;padding:3px 0}:is(#rd-root,#pa-root) .du .lin span{min-width:0;overflow-wrap:anywhere}:is(#rd-root,#pa-root) .du .lin input{flex:none}:is(#rd-root,#pa-root) .us{display:flex;gap:10px;align-items:center;min-height:44px;cursor:pointer}:is(#rd-root,#pa-root) .us input{width:22px;height:22px;flex:none}:is(#rd-root,#pa-root) .du input[type=number]{width:78px}:is(#rd-root,#pa-root) .du summary{cursor:pointer;min-height:44px;display:flex;align-items:center;font-weight:700;text-decoration:underline}
:is(#rd-root,#pa-root) .bar{height:10px;border-radius:5px;background:#334155;overflow:hidden}:is(#rd-root,#pa-root) .bar i{display:block;height:100%;width:30%;background:#10b981;border-radius:5px;transition:width .3s}:is(#rd-root,#pa-root) .bar.sin i{animation:rdva 1.6s ease-in-out infinite alternate}@keyframes rdva{to{margin-left:70%}}@media (prefers-reduced-motion:reduce){:is(#rd-root,#pa-root) .bar.sin i{animation:none;width:100%}}
:is(#rd-root,#pa-root) .ant{display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap;border-top:1px solid #334155;padding-top:10px}@media (max-width:520px){:is(#rd-root,#pa-root){padding:14px 10px;border-radius:0}:is(#rd-root,#pa-root) .cj{padding:14px 12px}:is(#rd-root,#pa-root) .fila>button.pri,:is(#rd-root,#pa-root) .fila>button.mor{width:100%}}
.rd-que{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}.rd-que button{font:inherit;font-size:16px;font-weight:700;min-height:48px;padding:10px 22px;border:1px solid #475569;border-radius:10px;background:#1e293b;color:#cbd5e1;cursor:pointer}.rd-que button[aria-pressed=true]{background:#047857;border-color:#10b981;color:#fff}.rd-que :focus-visible{outline:3px solid #f59e0b;outline-offset:2px}@media (max-width:520px){.rd-que button{flex:1 1 100%}}`;

/* ---------- 1. Servidor ---------- */
async function llamar(cuerpo, fn) {
  let jwt = null;
  if (localStorage.getItem('cm_auth') === 'supabase') { const s = await supabaseClient.auth.getSession(); jwt = s.data.session && s.data.session.access_token; } else jwt = localStorage.getItem('hub_supabase_jwt');
  if (!jwt) return { error: 'sesion' };
  const r = await fetch(SUPABASE_URL + '/functions/v1/' + (fn || 'rellenar-datos'), { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY, Authorization: 'Bearer ' + jwt }, body: JSON.stringify(cuerpo) });
  return JSON.parse(await r.text());
}
const FALLO = { nada: 'No se ha podido leer nada que sirva y se te han devuelto los créditos. Prueba con capturas más grandes o con el acta en PDF.', muchos: 'Son demasiados archivos para un informe.', grande: 'Los pantallazos ocupan demasiado. Quita alguno y vuelve a intentarlo.', red: 'No hay conexión con el servidor. Vuelve a intentarlo.', datos: 'Falta algún archivo que se pueda leer.' };
const fallo = e => FALLO[e] || A.fallo(e);
async function pedir(cuerpo, fn) { // si se corta la conexión se repite la misma petición, que no se cobra dos veces
  let r = null;
  for (let k = 0; k < 20; k++) { try { r = await llamar(cuerpo, fn); } catch (e) { r = null; } if (r && !(k && r.error === 'en_curso')) break; await new Promise(f => setTimeout(f, 8000)); }
  return r || { error: 'red' };
}
const q = async p => { const r = await p; if (r.error) throw r.error; return r.data; };

/* ---------- 2. Estado ---------- */
let st = null, est = null, equipos = [], partidos = [], raiz = null;
const nuevo = () => ({ paso: 'archivos', archivos: [], sel: '', texto: '', oficial: '', conGuardadas: true, peticion: null, lecturas: null, dest: { riv: true, ana: true, plan: false }, compra: false, aviso: '', ocupado: null, res: null });
let S0 = null; const cta = () => C.saldo() || S0, saldo = () => { const s = cta(); return s ? s.saldo : null; };
const actasNuevas = () => st.archivos.filter(a => a.acta), imagenes = () => st.archivos.filter(a => a.img);
const miClub = () => (typeof clubData !== 'undefined' && clubData && clubData.name) || '';
const equipoSel = () => equipos.find(e => 'e:' + e.id === st.sel) || null;
const nombreRival = () => { const e = equipoSel(); return e ? e.nombre : st.sel.startsWith('a:') ? st.sel.slice(2) : st.sel === 'n' ? st.texto.trim() : ''; };
function equiposEnActas() { const m = new Map(); [...actasNuevas().map(a => a.acta.datos), ...((st.lecturas || []).filter(x => x.acta).map(x => x.acta.datos))].forEach(d => [d.local.nombre, d.visitante.nombre].forEach(n => { const k = L.claveEquipo(n), o = m.get(k) || { nombre: n, n: 0 }; o.n++; m.set(k, o); })); return [...m.values()].sort((a, b) => b.n - a.n || (L.mismoEquipo(a.nombre, miClub()) ? 1 : 0) - (L.mismoEquipo(b.nombre, miClub()) ? 1 : 0)); }
// «Unionistas B» y «Unionistas de Salamanca C.F. "B"»: mismas palabras aunque a uno le falten, pero la B tiene que coincidir
function encaja(a, b) { const x = L.claveEquipo(a).split(' '), y = L.claveEquipo(b).split(' '); if (x.includes('b') !== y.includes('b')) return false; const [c, g] = x.length <= y.length ? [x, y] : [y, x]; return c.every(p => g.includes(p)); }
// Elige el rival: el equipo que más se repite en las actas, y su ficha si ya existe
function detectar() {
  const E = equiposEnActas(), O = E.filter(e => !L.mismoEquipo(e.nombre, miClub())), nom = nombreRival();
  if (!st.sel && O.length && (O.length === 1 || O[0].n > O[1].n)) { const f = equipos.find(e => L.mismoEquipo(e.nombre, O[0].nombre)) || (l => (l.length === 1 ? l[0] : null))(equipos.filter(e => encaja(e.nombre, O[0].nombre))); st.sel = f ? 'e:' + f.id : 'a:' + O[0].nombre; st.oficial = O[0].nombre; return; }
  if (!nom) { st.oficial = ''; return; }
  const G = est ? est.actas.flatMap(a => [a.local, a.visitante]) : [], T = [...E.map(e => e.nombre), ...G], ya = T.find(t => t === st.oficial && encaja(t, nom)); if (ya) return;
  const ex = T.find(t => L.mismoEquipo(t, nom)), ap = [...new Map(T.filter(t => encaja(t, nom)).map(t => [L.claveEquipo(t), t])).values()]; st.oficial = ex || (ap.length === 1 ? ap[0] : '') || (st.sel.startsWith('a:') ? nom : '');
}
const temporada = f => (f ? +f.slice(0, 4) - (+f.slice(5, 7) < 7 ? 1 : 0) : null);
function guardadas() { // actas ya leídas de este rival, de la misma temporada y sin las que se acaban de volver a meter
  if (!est || !st.oficial) return []; const g = est.actas.filter(a => L.mismoEquipo(a.local, st.oficial) || L.mismoEquipo(a.visitante, st.oficial)), F = actasNuevas().map(a => a.acta.datos.fecha).concat(g.map(a => a.fecha)).filter(Boolean).sort(), t = temporada(F[F.length - 1]), ya = new Set(actasNuevas().map(a => a.acta.clave));
  return g.filter(a => (!a.fecha || temporada(a.fecha) === t) && !ya.has(a.clave));
}
const delRival = d => st.oficial && (L.mismoEquipo(d.local.nombre, st.oficial) || L.mismoEquipo(d.visitante.nombre, st.oficial));

/* ---------- 3. Meter archivos ---------- */
async function meter(lista) {
  const files = [...lista]; if (!files.length || st.ocupado) return; const S = st, fuera = [];
  for (let k = 0; k < files.length; k++) {
    if (st !== S) return; const f = files[k], a = { id: crypto.randomUUID(), nombre: f.name, que: '', nota: '', tono: 'ok' };
    st.ocupado = `Abriendo ${k + 1} de ${files.length}…`; st.parte = k / files.length; if (k % 3 === 0) pintar(); await new Promise(r => setTimeout(r));
    if (st.archivos.some(x => x.nombre === f.name && x.peso === f.size)) continue; a.peso = f.size;
    try {
      if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
        const r = await L.leerPdf(f);
        if (r.acta) {
          for (const acta of r.actas) {
            if (actasNuevas().length >= est.max_pdf) { fuera.push(f.name); break; }
            const b = { ...a, id: crypto.randomUUID() }; if (st.archivos.some(x => x.acta && x.acta.clave === acta.clave)) st.archivos.push({ ...b, nombre: r.actas.length > 1 ? `${f.name} (J${acta.datos.jornada || '?'})` : f.name, nota: 'Repetida: ese partido ya está', tono: 'oj', que: 'Acta repetida' }); else st.archivos.push({ ...b, acta });
          }
        } else for (const m of await L.paginasAImagen(r)) { if (imagenes().length >= est.max_img) { fuera.push(f.name); break; } st.archivos.push({ ...a, id: crypto.randomUUID(), img: m, que: 'PDF sin texto de acta', nota: 'Se leerá como pantallazo' }); }
      } else {
        if (imagenes().length >= est.max_img) { fuera.push(f.name); continue; }
        const m = await L.aJpeg(f); st.archivos.push({ ...a, img: m, que: 'Pantallazo', nota: Math.max(m.w, m.h) < 900 ? 'Es pequeño: puede leerse mal' : 'Listo para leer', tono: Math.max(m.w, m.h) < 900 ? 'oj' : 'ok' });
      }
    } catch (e) { console.warn('Rellenar datos:', e); a.que = 'No se puede abrir'; a.nota = /clave|password/i.test(e.message || '') ? 'Tiene contraseña' : 'Prueba con PDF, JPG o PNG'; a.tono = 'mal'; st.archivos.push(a); }
  }
  if (st !== S) return; st.ocupado = null; st.peticion = null; st.aviso = fuera.length ? `Se han quedado fuera ${una(fuera.length, 'archivo')} por el tope de ${est.max_pdf} actas en PDF y ${est.max_img} pantallazos.` : ''; detectar(); pintar();
}

/* ---------- 4. Leer y calcular ---------- */
const PENDIENTES = () => { try { return JSON.parse(localStorage.getItem(PEND()) || '[]'); } catch (e) { return []; } }, quitaPend = r => localStorage.setItem(PEND(), JSON.stringify(PENDIENTES().filter(p => p.peticion !== r)));
async function traer(ids) { const out = []; for (let i = 0; i < ids.length; i += 10) { const r = await llamar({ accion: 'actas_leer', ids: ids.slice(i, i + 10) }); if (r.error) throw new Error(fallo(r.error)); out.push(...r.actas); } return out; }
async function leer() {
  if (saldo() != null && saldo() < est.coste) { st.compra = true; pintar(); raiz.querySelector('.com').scrollIntoView({ block: 'nearest' }); return; }
  const S = st, G = st.conGuardadas ? guardadas() : [], im = imagenes(); st.peticion = st.peticion || crypto.randomUUID(); st.aviso = ''; st.ocupado = im.length ? 'Leyendo los archivos. Suele tardar menos de un minuto; no cierres esta pestaña.' : 'Preparando los datos…'; st.parte = null; pintar();
  const pdfs = Math.min(est.max_pdf, actasNuevas().length + G.length), r = await pedir({ accion: 'preparar', peticion: st.peticion, pdfs, imagenes: im.map(a => a.img.b64), club_id: club() }); if (st !== S) return;
  if (r.saldo != null && cta()) { cta().saldo = r.saldo; A.avisaSaldo(r.saldo); }
  if (r.error) { st.ocupado = null; if (r.error !== 'en_curso' && r.error !== 'red') st.peticion = null; if (r.error === 'sin_saldo') st.compra = true; else st.aviso = fallo(r.error); return pintar(); }
  try {
    st.lecturas = lecturas(r.lecturas, im); st.guardadas = await traer(G.map(g => g.id)); if (st !== S) return;
    await guardarActas(); const claves = todas().map(a => a.clave);
    localStorage.setItem(PEND(), JSON.stringify([...PENDIENTES().filter(p => p.peticion !== st.peticion).slice(-9), { peticion: st.peticion, pdfs, claves, sel: st.sel, texto: st.texto, oficial: st.oficial, nombre: nombreRival() || st.oficial, cuando: Date.now() }]));
    st.ocupado = null; st.paso = 'revisar'; detectar(); preparaRevision(); pintar(); raiz.querySelector('[data-p="3"]').scrollIntoView({ block: 'start' });
  } catch (e) { console.error('Rellenar datos:', e); st.ocupado = null; st.aviso = 'Se ha cortado la conexión. Vuelve a pulsar el botón: no se cobra dos veces.'; pintar(); }
}
function lecturas(l, im) { return (l || []).map((x, k) => { const nombre = im[k] ? im[k].nombre : 'Pantallazo ' + (k + 1); if (!x || x.tipo === 'otro') return { nombre, tipo: 'nada', dudas: [] }; const o = { nombre, tipo: x.tipo, dudas: x.dudas || [], alineacion: x.alineacion, clasificacion: x.clasificacion, plantilla: x.plantilla }; if (x.tipo === 'acta') { if (!x.acta) o.tipo = 'nada'; else if (![x.acta.local, x.acta.visitante].some(e => e.titulares.length || e.suplentes.length) && !x.acta.goles.length) o.tipo = 'nada'; /* sin alineación ni goles no es un partido: saldría como un 0-0 inventado */ else o.acta = L.actaDeLectura(x.acta); } return o; }); }
async function guardarActas() { // las actas en PDF y las de pantallazo quedan guardadas para el próximo rival
  const ya = new Set(est.actas.map(a => a.clave)), l = [...actasNuevas().map(a => a.acta), ...st.lecturas.filter(x => x.acta && x.acta.datos.fecha && !ya.has(x.acta.clave)).map(x => x.acta)];
  for (let i = 0; i < l.length; i += 8) { const r = await llamar({ accion: 'actas_guardar', actas: l.slice(i, i + 8) }); if (r.error === 'llena') { st.aviso = 'No caben más actas guardadas. El informe sigue igual.'; return; } if (r.error) throw new Error(r.error); }
}
function todas() { // un acta por partido: manda el PDF, después la guardada y por último la del pantallazo
  const m = new Map(), mete = a => { const d = a.datos, k = [...m.values()].find(o => o.clave === a.clave || (o.datos.jornada && o.datos.jornada === d.jornada && L.mismoEquipo(o.datos.local.nombre, d.local.nombre) && L.mismoEquipo(o.datos.visitante.nombre, d.visitante.nombre) && temporada(o.datos.fecha) === temporada(d.fecha))); if (!k) m.set(a.clave, a); };
  actasNuevas().forEach(a => mete(a.acta)); (st.guardadas || []).forEach(mete); (st.lecturas || []).forEach(x => x.acta && mete(x.acta)); return [...m.values()];
}
const deEste = () => todas().filter(a => delRival(a.datos) && a.datos.goles_local != null);
function calcular() {
  const cl = st.lecturas.flatMap(x => x.clasificacion || []), R = L.analizar(deEste(), st.oficial || nombreRival(), 90, cl); if (!R.clasif) R.clasif = cl.find(c => encaja(c.equipo, st.oficial || nombreRival())) || null; return R;
}
const palabras = t => L.norm(t).split(' ').filter(p => p.length > 1);
// ¿Son la misma persona? «Juan Perez» y «PEREZ GIL, JUAN»
function misma(a, da, b, db) { const x = palabras(a), y = palabras(b), [c, g] = x.length <= y.length ? [x, y] : [y, x], n = c.filter(p => g.some(z => z === p || (p.length > 4 && L.parecido(z, p) < 2))).length; if (!c.length) return 0; if (n === c.length && n > 1) return 3; const d = da != null && db != null && String(da).trim() !== '' && String(da).trim() === String(db).trim(); return d && n ? 2 : 0; }
function busca(l, nombre, dorsal, usados) { let m = null, v = 0; l.forEach(j => { if (usados && usados.has(j)) return; const s = misma(j.nombre || j.name, j.dorsal != null ? j.dorsal : j.number, nombre, dorsal); if (s > v) { v = s; m = j; } }); return m; }
function preparaRevision() {
  st.lecturas.forEach(x => { if (x.tipo === 'alineacion' && x.alineacion && x.usar == null) { const R = calcular(), J = x.alineacion.jugadores, eq = x.alineacion.equipo, n = J.filter(j => busca(R.jugadores, j.nombre, j.dorsal)).length; x.usar = eq ? encaja(eq, st.oficial || nombreRival()) || n > 5 : !R.jugadores.length || n > 5; x.casan = n; } if (x.tipo === 'plantilla' && x.plantilla && x.usar == null) x.usar = !x.plantilla.equipo || encaja(x.plantilla.equipo, nombreRival() || st.oficial) || encaja(x.plantilla.equipo, st.oficial || nombreRival()); });
}
const alineacion = () => { const x = st.lecturas.find(x => x.tipo === 'alineacion' && x.usar && x.alineacion && x.alineacion.jugadores.length); return x ? x.alineacion : null; };
function lineasDe(al) { const m = {}; al.jugadores.forEach(j => (m[j.linea] = m[j.linea] || []).push(j)); return Object.keys(m).map(Number).sort((a, b) => a - b).map(k => m[k].sort((a, b) => a.orden - b.orden)); }
const sistemaDe = al => { const l = lineasDe(al); return l.length > 2 && l[0].length === 1 ? l.map(x => x.length).join('-') : null; }; // lo que dicen los jugadores, no el rótulo
function puesto(n, i, li, tot) { // línea de n jugadores, posición i de izquierda a derecha
  if (li === 0) return 'Portero'; if (li === 1) return n > 3 && (i === 0 || i === n - 1) ? (i ? 'Lateral Dcho.' : 'Lateral Izdo.') : 'Central'; if (li === tot - 1) return n === 3 && i !== 1 ? (i ? 'Ext Dcho.' : 'Ext Izdo.') : 'Delantero'; return n > 3 && (i === 0 || i === n - 1) ? '' : 'Mediocentro';
}
const enPlan = () => { const n = [nombreRival(), st.oficial].filter(Boolean), hoy = new Date().toISOString().slice(0, 10); return partidos.filter(p => !p.result && n.some(x => encaja(x, p.opponent))).sort((a, b) => (a.match_date < hoy) - (b.match_date < hoy) || (a.match_date < b.match_date ? -1 : 1))[0] || null; };

/* ---------- 5. Rellenar, con vuelta atrás ---------- */
// Cada cambio se apunta en «ops». Al deshacer se recupera el valor de antes solo si nadie lo ha tocado después.
function apunta() {
  const ops = []; return { ops,
    async mete(tabla, fila) { const d = await q(supabaseClient.from(tabla).insert(fila).select('*').single()); ops.push({ t: tabla, id: d.id, nueva: d }); return d; },
    async cambia(tabla, viejo, cambios) { const antes = {}; Object.keys(cambios).forEach(k => antes[k] = viejo[k] === undefined ? null : viejo[k]); if (!Object.keys(cambios).length) return; ops.push({ t: tabla, id: viejo.id, antes: copia(antes), despues: copia(cambios) }); const u = { ...cambios }; if (tabla !== 'jugadores_rivales') u.updated_at = new Date().toISOString(); const d = await q(supabaseClient.from(tabla).update(u).eq('id', viejo.id).select('id')); if (!d || !d.length) throw new Error('No se ha podido guardar en ' + tabla); } };
}
const IGNORA = ['updated_at', 'created_at'];
async function deshacer(ops) {
  let queda = 0;
  for (const o of ops.slice().reverse()) {
    const f = (await q(supabaseClient.from(o.t).select('*').eq('id', o.id)))[0]; if (!f) continue;
    if (o.nueva) {
      if (Object.keys(o.nueva).some(k => !IGNORA.includes(k) && !igual(f[k], o.nueva[k]))) { queda++; continue; }
      if (o.t === 'equipos_rivales' && ((await q(supabaseClient.from('jugadores_rivales').select('id').eq('equipo_rival_id', o.id).limit(1))).length || (await q(supabaseClient.from('analista_dossiers').select('id').eq('equipo_rival_id', o.id).limit(1))).length)) { queda++; continue; }
      await q(supabaseClient.from(o.t).delete().eq('id', o.id)); continue;
    }
    const u = {};
    Object.keys(o.despues).forEach(k => {
      const a = o.antes[k], z = o.despues[k], y = f[k];
      if (igual(y, z)) { u[k] = a; return; }
      if (Array.isArray(z) && k === 'partidos') { const mios = z.filter(e => !(a || []).some(x => igual(x, e))), r = (y || []).filter(e => !mios.some(x => igual(x, e))); queda += mios.filter(m => !(y || []).some(e => igual(e, m))).length ? 1 : 0; u[k] = r; return; }
      if (z && y && typeof z === 'object' && !Array.isArray(z) && typeof y === 'object') { const n = copia(y); Object.keys(z).forEach(s => { if (igual(z[s], (a || {})[s])) return; if (!igual(y[s], z[s])) { queda++; return; } if (a && a[s] !== undefined) n[s] = a[s]; else delete n[s]; }); u[k] = n; return; }
      queda++;
    });
    if (Object.keys(u).length) { if (o.t !== 'jugadores_rivales') u.updated_at = new Date().toISOString(); await q(supabaseClient.from(o.t).update(u).eq('id', o.id)); }
  }
  return queda;
}
async function rellenar() {
  if (st.ocupado) return; const S = st, R = calcular(), D = { ...st.dest }; if (D.plan && !enPlan()) D.plan = false;
  st.aviso = ''; st.ocupado = 'Rellenando y escribiendo las claves. Suele tardar menos de un minuto; no cierres esta pestaña.'; st.parte = null; pintar();
  let claves = null;
  if (R.partidos.length) { const h = L.hechos(R); while (JSON.stringify(h).length > 38000 && h.partidos.length > 5) h.partidos.shift(); const r = await pedir({ accion: 'redactar', peticion: st.peticion, hechos: h }); claves = I.revisarClaves(r.claves, R); }
  const n = I.nombres(R), P = apunta(), al = alineacion(), sist = al && sistemaDe(al), texto = t => I.pon(t, R, n); let eq = equipoSel(), res = { jug: 0, act: 0, par: 0, plan: 0 }; const puso = {};
  try {
    if (D.riv || D.ana || D.plan) {
      if (!eq && (D.riv || D.ana)) { const nom = nombreRival() || st.oficial, m = partidos.find(p => L.mismoEquipo(p.opponent, nom)); eq = await P.mete('equipos_rivales', { club_id: club(), nombre: m ? m.opponent : nom }); }
      // Jugadores: los de las actas, más los que solo salen en la alineación o en la plantilla
      const G = R.jugadores.map(q => ({ nombre: L.nombreBonito(q.nombre), dorsal: String(q.dorsal), foto: q.foto, pj: q.pj, minutos: q.total, goles: q.goles, posicion: R.partidos.some(p => p.portero === q.id) ? 'Portero' : '', stats: true })), us = new Set();
      const suma = (nombre, dorsal, x) => { if (!nombre) return null; let g = busca(G, nombre, dorsal); if (!g) G.push(g = { nombre: L.nombreBonito(nombre), dorsal: dorsal != null ? String(dorsal) : '', posicion: '' }); Object.keys(x).forEach(k => { if (vacio(g[k]) && !vacio(x[k])) g[k] = x[k]; }); return g; };
      if (al) { const Li = lineasDe(al); Li.forEach((l, li) => l.forEach((j, i) => { j.g = suma(j.nombre, j.dorsal, { posicion: sist ? puesto(l.length, i, li, Li.length) : '' }); })); }
      st.lecturas.filter(x => x.tipo === 'plantilla' && x.usar && x.plantilla).forEach(x => x.plantilla.jugadores.forEach(j => suma(j.nombre, j.dorsal, { posicion: POS.includes(j.posicion) ? j.posicion : '', ...(j.partidos != null || j.minutos != null ? { pj: j.partidos, minutos: j.minutos, goles: j.goles, stats: true } : {}) })));
      let hay = eq ? await q(supabaseClient.from('jugadores_rivales').select('*').eq('equipo_rival_id', eq.id)) : [];
      if (D.riv || D.ana) {
        const antes = await anterior(eq.id); // lo que dejó el asistente la última vez sí se puede actualizar
        for (const g of G) {
          const j = busca(hay, g.nombre, g.dorsal, us);
          if (j) { us.add(j); g.fila = j; if (!D.riv) continue; const c = {}; if (vacio(j.dorsal) && g.dorsal) c.dorsal = g.dorsal; if (vacio(j.posicion) && g.posicion) c.posicion = g.posicion; if (vacio(j.foto_url) && g.foto) c.foto_url = g.foto; if (g.stats) ['pj', 'minutos', 'goles'].forEach(k => { if (g[k] != null && j[k] !== g[k] && (vacio(j[k]) || (antes[j.id] && antes[j.id][k] === j[k]))) c[k] = g[k]; }); if (Object.keys(c).length) { await P.cambia('jugadores_rivales', j, c); Object.assign(j, c); res.act++; } if (g.stats) { const w = {}; ['pj', 'minutos', 'goles'].forEach(k => { if (k in c || (antes[j.id] && antes[j.id][k] === j[k])) w[k] = j[k]; }); puso[j.id] = w; } }
        }
        if (D.riv) { const f = G.filter(g => !g.fila); if (f.length) { const d = await q(supabaseClient.from('jugadores_rivales').insert(f.map(g => ({ equipo_rival_id: eq.id, nombre: g.nombre, dorsal: g.dorsal || null, posicion: g.posicion || null, foto_url: g.foto || null, pj: g.stats ? g.pj : null, minutos: g.stats ? g.minutos : null, goles: g.stats ? g.goles : null }))).select('*')); d.forEach(x => P.ops.push({ t: 'jugadores_rivales', id: x.id, nueva: x })); f.forEach(g => { g.fila = d.find(x => x.nombre === g.nombre && (x.dorsal || '') === g.dorsal); if (g.stats && g.fila) puso[g.fila.id] = { pj: g.pj, minutos: g.minutos, goles: g.goles }; }); res.jug = f.length; } }
      }
      const once = p => p.once.map(id => n[id]).join(', ');
      if (D.ana) {
        const N = R.partidos.map(p => ({ fecha: p.fecha || '', contra: p.contra, condicion: p.casa ? 'local' : 'visitante', resultado: `${p.local}-${p.visitante}`, competicion: [p.competicion, p.j && 'J' + p.j].filter(Boolean).join(' · '), video_url: '', notas: `Once: ${once(p)}.${p.goles.length ? ' Goles: ' + p.goles.map(g => `${g.m}' ${g.mio ? (g.id ? n[g.id] : 'propia puerta') : 'en contra'}`).join(', ') + '.' : ''}` }));
        const v = (await q(supabaseClient.from('analista_dossiers').select('*').eq('club_id', club()).eq('equipo_rival_id', eq.id)))[0], s = {}, s0 = (v && v.scouting) || {};
        const add = N.filter(p => !((v && v.partidos) || []).some(o => (o.fecha && o.fecha === p.fecha) || (o.contra && encaja(o.contra, p.contra) && o.condicion === p.condicion))); res.par = add.length;
        if (claves) { if (!s0.fuertes && claves.fuertes) s.fuertes = texto(claves.fuertes); if (!s0.debiles && claves.debiles) s.debiles = texto(claves.debiles); if (!s0.clave && claves.vigilar.length) s.clave = claves.vigilar.map(x => texto(`{${x.dorsal}}: ${x.motivo}`)).join('\n'); }
        if (sist && !s0.sistema && vacio(s0.alineacion) && typeof AR_FORMACIONES !== 'undefined' && AR_FORMACIONES.includes(sist)) { s.sistema = sist; s.alineacion = {}; lineasDe(al).forEach((l, li) => l.forEach((j, i) => { const f = j.g && j.g.fila; if (f) s.alineacion[li ? `l${li - 1}-${i}` : 'gk'] = [f.id]; })); }
        if (!v) await P.mete('analista_dossiers', { club_id: club(), equipo_rival_id: eq.id, scouting: s, fases: [], abps: [], partidos: add }); else { const c = {}; if (Object.keys(s).length) c.scouting = { ...s0, ...s }; if (add.length) c.partidos = [...(v.partidos || []), ...add]; await P.cambia('analista_dossiers', v, c); }
      }
      if (D.plan) {
        const m = enPlan(), v = (await q(supabaseClient.from('match_plans').select('*').eq('match_id', m.id)))[0], jug = copia((v && v.rival_players) || []), wm = copia((v && v.weekly_map) || {}), c = {}, ix = new Map(), dos = new Set();
        G.forEach(g => { let j = busca(jug, g.nombre, g.dorsal, dos); if (!j) jug.push(j = { name: g.nombre, number: g.dorsal ? parseInt(g.dorsal, 10) : null, position: (g.fila && g.fila.posicion) || g.posicion || '', foot: (g.fila && g.fila.pie) || '', year: (g.fila && g.fila.anio) || '', club_from: '', games: g.stats ? g.pj : null, minutes: g.stats ? g.minutos : null, goals: g.stats ? g.goles : null, analysis: (g.fila && g.fila.analisis) || '', photo: (g.fila && g.fila.foto_url) || g.foto || '', vigilantes: [], media: [] }); dos.add(j); ix.set(g, jug.indexOf(j)); });
        if (jug.length !== ((v && v.rival_players) || []).length) c.rival_players = jug;
        const rec = wm.rival_recent || [], sitio = R.partidos.slice(-5).filter(p => !rec.some(r => (r.fecha && r.fecha === p.fecha) || (r.opponent && encaja(r.opponent, p.contra) && r.resultado === `${p.local}-${p.visitante}`))).reverse().slice(0, Math.max(0, 5 - rec.length)); let toca = false;
        if (sitio.length) { wm.rival_recent = [...sitio.map(p => ({ opponent: p.contra, fecha: p.fecha || '', resultado: `${p.local}-${p.visitante}`, local: p.casa ? 'local' : 'visitante', formation: '', lineup: {}, notas: 'Once: ' + once(p) })), ...rec].sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '')); res.plan = sitio.length; toca = true; }
        if (sist && FORM_PLAN.includes(sist) && !(v && v.rival_formation) && vacio(wm.rival_lineup)) { c.rival_formation = sist; wm.rival_lineup = {}; lineasDe(al).forEach((l, li) => l.forEach((j, i) => { if (ix.has(j.g)) wm.rival_lineup[`${li}_${i}`] = [ix.get(j.g)]; })); toca = true; }
        if (toca) c.weekly_map = wm;
        if (v) await P.cambia('match_plans', v, c); else await P.mete('match_plans', { club_id: club(), season_id: m.season_id, match_id: m.id, status: 'draft', ...c });
        D.partido = m.opponent;
      }
    }
  } catch (e) {
    console.error('Rellenar datos:', e); let m = 'No se ha podido rellenar y se ha dejado todo como estaba. Vuelve a intentarlo: no gasta más créditos.';
    try { if (await deshacer(P.ops)) m = 'No se ha podido terminar de rellenar. Revisa Rivales y vuelve a intentarlo: no gasta más créditos.'; } catch (e2) { m = 'Se ha cortado la conexión a medias. Revisa Rivales y vuelve a pulsar: lo que ya esté no se repite, y no gasta más créditos.'; }
    if (st === S) { st.ocupado = null; st.aviso = m; pintar(); } return;
  }
  const inf = R.partidos.length ? { R, claves, extra: { clasif: R.clasif, alineacion: al ? { sistema: sist, lineas: lineasDe(al).map(l => l.map(j => (j.dorsal != null ? j.dorsal + ' ' : '') + j.nombre)) } : null }, equipo: st.oficial || nombreRival() } : null;
  if (al) al.jugadores.forEach(j => delete j.g);
  const sitios = [D.riv && 'Rivales', D.ana && 'Análisis de Rivales', D.plan && 'Plan de Partido'].filter(Boolean), js = R.partidos.map(p => p.j).filter(Boolean), nombre = (eq && eq.nombre) || nombreRival() || st.oficial;
  const datos = { resumen: { partidos: R.partidos.length, de: js.length ? Math.min(...js) : null, a: js.length ? Math.max(...js) : null, sitios, informe: !!inf, deshecho: false }, informe: inf, ops: P.ops, puso };
  let g = { error: 'red' }; try { g = await llamar({ accion: 'guardar', peticion: S.peticion, datos, equipo_id: eq ? eq.id : null, equipo: nombre }); } catch (e) { /* se avisa abajo */ }
  if (!g.error) quitaPend(S.peticion);
  if (st !== S) return; st.ocupado = null; st.paso = 'hecho'; st.res = { datos, nombre, res, sitios, guardado: !g.error }; await cargar(true); refrescar(D, S); pintar(); raiz.querySelector('[data-p="4"]').scrollIntoView({ block: 'nearest' });
}
async function anterior(eqId) { // números que puso el asistente en informes anteriores de este rival
  const o = {}, r = (est.rivales || []).filter(x => x.equipo_id === eqId && x.club_id === club() && x.ref !== st.peticion && !(x.resumen && x.resumen.deshecho))[0]; if (!r) return o;
  const d = await llamar({ accion: 'abrir', peticion: r.ref }); if (d.error || !d.datos) return o;
  return d.datos.puso || o;
}
function refrescar(D, S) { // si el Plan de Partido de ese rival está abierto, se vuelve a cargar para que no pise lo nuevo
  try { if (typeof pp !== 'undefined' && pp.planActual && document.getElementById('pp-partido-select') && document.getElementById('pp-partido-select').value) ppSeleccionarPartido(); } catch (e) { /* no estaba abierto */ }
}
async function deshacerDe(ref, datos, nombre, equipoId) {
  if (!(await showConfirm(`¿Deshacer lo rellenado de ${nombre}? Lo que hayas cambiado tú después se queda.`))) return false;
  const queda = await deshacer(datos.ops || []); datos.resumen.deshecho = true; datos.ops = []; datos.puso = {}; await llamar({ accion: 'guardar', peticion: ref, datos, equipo_id: equipoId || null, equipo: nombre }); refrescar(); A.avisa(queda ? 'Deshecho. Lo que habías cambiado tú se ha quedado.' : 'Deshecho: todo está como antes.', 'success'); return true;
}
function verInforme(inf) { if (!I.abrir(inf)) A.avisa('El navegador ha bloqueado la ventana del informe. Permite las ventanas emergentes de esta página y vuelve a pulsar.', 'warning'); }

/* ---------- 6. Pantalla ---------- */
const jornadas = l => { const n = l.map(a => a.jornada).filter(x => x != null).sort((a, b) => a - b); return n.length ? 'J' + n.join(', J') : ''; };
function vArchivo(a) { const d = a.acta && a.acta.datos, no = d && st.sel && st.oficial && !delRival(d), que = d ? `${d.jornada ? 'J' + d.jornada + ': ' : ''}${d.local.nombre} ${d.goles_local ?? '?'}-${d.goles_visitante ?? '?'} ${d.visitante.nombre}` : a.nombre, nota = d ? (no ? 'No juega este rival: se guarda para otro día' : d.avisos.length ? d.avisos[0] : 'Acta leída') : `${a.que}. ${a.nota}`; return `<div class="ar1"><div><b>${esc(que)}</b><span class="${d ? (no || d.avisos.length ? 'oj' : 'ok') : a.tono}">${esc(nota)}</span></div>${st.paso === 'archivos' && !st.ocupado ? `<button type="button" class="mini" data-quita="${a.id}" aria-label="Quitar ${esc(a.nombre)}">Quitar</button>` : ''}</div>`; }
function vRival() {
  const E = equiposEnActas().filter(e => !equipos.some(x => L.mismoEquipo(x.nombre, e.nombre))), o = (v, t) => `<option value="${esc(v)}"${st.sel === v ? ' selected' : ''}>${esc(t)}</option>`, nom = nombreRival(), e = equipoSel(), T = [...new Map([...equiposEnActas().map(x => x.nombre), ...(st.oficial ? [st.oficial] : [])].map(t => [L.claveEquipo(t), t])).values()];
  const dudoso = nom && e && T.length && !L.mismoEquipo(nom, st.oficial), fijo = st.paso !== 'archivos' || st.ocupado;
  return `<div class="cj" data-p="1"><h3><span>1</span>Qué rival es</h3><div class="fila" style="align-items:flex-end"><label class="et">Equipo<select data-x="sel"${fijo ? ' disabled' : ''}>${o('', 'Detectarlo por las actas')}${equipos.length ? `<optgroup label="Ya en Rivales">${equipos.map(x => o('e:' + x.id, x.nombre)).join('')}</optgroup>` : ''}${E.length ? `<optgroup label="En las actas que has metido">${E.map(x => o('a:' + x.nombre, x.nombre)).join('')}</optgroup>` : ''}${o('n', 'Otro equipo nuevo')}</select></label>${st.sel === 'n' ? `<label class="et">Nombre del equipo<input type="text" data-x="texto" maxlength="80" value="${esc(st.texto)}"${fijo ? ' disabled' : ''}></label>` : ''}${dudoso ? `<label class="et">Cómo sale en las actas<select data-x="oficial"${fijo ? ' disabled' : ''}><option value="">Elige</option>${T.map(t => `<option${t === st.oficial ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>` : ''}</div>
  <p class="t">${!nom ? 'Si metes las actas, el asistente ve solo qué equipo es. También puedes elegirlo tú.' : e ? `${esc(nom)} ya está en Rivales: se completará su ficha.` : `${esc(nom)} no está en Rivales. Se creará su ficha.`}</p></div>`;
}
function vArchivos() {
  const G = guardadas(), nA = actasNuevas().length, nI = imagenes().length, util = nI || deLista().length || (st.conGuardadas && G.length), listo = nombreRival() && util && !(equipoSel() && nA && !st.oficial), caro = saldo() != null && saldo() < est.coste;
  const por = !util ? (nA && nombreRival() ? 'En estas actas no juega el rival elegido.' : 'Mete al menos un archivo.') : !nombreRival() ? 'Elige arriba qué rival es.' : equipoSel() && nA && !st.oficial ? 'Elige arriba cómo sale el rival en las actas.' : '';
  return `<div class="cj" data-p="2"><h3><span>2</span>Mete los archivos</h3>${st.paso === 'archivos' ? `<div class="sue"><strong>Arrastra aquí las actas y los pantallazos</strong><span class="t" style="max-width:640px">Actas en PDF, alineaciones, clasificación o plantilla. Todo junto y en cualquier orden. Si tienes varias actas en un solo PDF, también vale. Caben ${est.max_pdf} actas en PDF y ${est.max_img} pantallazos por informe. El acta, mejor en PDF: se lee entera y sin errores.</span><button type="button" class="az" data-x="elegir"${st.ocupado ? ' disabled' : ''}>Elegir archivos</button><input type="file" multiple accept="application/pdf,image/*" data-x="file" hidden></div>` : ''}
  ${G.length && st.paso === 'archivos' ? `<label class="de ${st.conGuardadas ? 'si' : ''}" style="flex:none"><input type="checkbox" data-x="guard"${st.conGuardadas ? ' checked' : ''}${st.ocupado ? ' disabled' : ''}><span><strong>Usar ${una(G.length, 'acta')} que ya tienes guardada${G.length > 1 ? 's' : ''}</strong><span class="t">${jornadas(G)}. No hace falta que las vuelvas a subir: mete solo las que falten.</span></span></label>` : ''}
  ${st.archivos.length ? `<p class="t">${[nA && una(nA, 'acta') + ' en PDF', nI && una(nI, 'pantallazo')].filter(Boolean).join(' y ') || 'Ningún archivo que se pueda leer'}</p><div class="arc" tabindex="0" role="region" aria-label="Archivos que has metido">${st.archivos.map(vArchivo).join('')}</div>` : ''}
  ${st.paso === 'archivos' && !st.ocupado ? `<div class="fila"><button type="button" class="mor" data-x="leer"${listo ? '' : ' disabled'}>Leer y preparar todo (${C.cred(est.coste)})</button><span class="t">${por || (caro ? `Tienes ${C.cred(saldo())}. Necesitas ${est.coste}.` : 'Precio único por rival: leer los archivos, rellenar los datos y el informe. Si falla, se devuelven.')}</span></div>` : ''}</div>`;
}
const deLista = () => actasNuevas().filter(a => !st.oficial || delRival(a.acta.datos));
function vDudas() {
  return st.lecturas.map((x, k) => {
    if (x.tipo === 'nada') return `<div class="du"><strong>${esc(x.nombre)}: no se ha podido usar</strong><span class="t">No parece un acta, una alineación, una clasificación ni una plantilla, o no se lee. El resto sigue adelante.</span></div>`;
    const T = { acta: 'Acta', alineacion: 'Alineación', clasificacion: 'Clasificación', plantilla: 'Plantilla' }[x.tipo], av = [...x.dudas, ...(x.acta ? x.acta.datos.avisos : [])]; let h = '';
    if (x.acta) {
      const d = x.acta.datos, usada = todas().includes(x.acta), num = (v, r, t) => `<input type="number" min="0" max="120" value="${v == null ? '' : v}" data-ed="${k}|${r}" aria-label="${esc(t)}">`;
      if (!usada) return `<div class="du"><strong>${esc(T)} de ${esc(x.nombre)}: ese partido ya lo tienes en PDF o guardado, y se usa esa lectura.</strong></div>`; if (!delRival(d)) return `<div class="du"><strong>${esc(T)} de ${esc(x.nombre)}: no juega este rival y no se usa ahora.</strong></div>`;
      const lado = L.mismoEquipo(d.local.nombre, st.oficial) ? 'local' : 'visitante', e = d[lado], nom = z => { const j = [...e.titulares, ...e.suplentes].find(p => p.dorsal === z); return j ? L.nombreCorto(j.nombre) : '?'; };
      h = `<details${x.abierto ? ' open' : ''} data-det="${k}"><summary>Ver y corregir los minutos</summary>${d.goles.map((g, i) => `<div class="lin"><span>Gol de ${esc(L.nombreCorto(g.nombre))}</span>${num(g.minuto, `goles.${i}.minuto`, 'Minuto del gol de ' + g.nombre)}</div>`).join('')}${e.cambios.map((c, i) => `<div class="lin"><span>Entra ${esc(nom(c.entra))} (${c.entra}), sale ${esc(nom(c.sale))} (${c.sale})</span>${num(c.minuto, `${lado}.cambios.${i}.minuto`, 'Minuto del cambio')}</div>`).join('')}${e.tarjetas.filter(t => t.dorsal != null).map(t => `<div class="lin"><span>${t.color === 'roja' ? 'Roja' : 'Amarilla'} a ${esc(L.nombreCorto(t.nombre))}</span>${num(t.minuto, `${lado}.tarjetas.${e.tarjetas.indexOf(t)}.minuto`, 'Minuto de la tarjeta')}</div>`).join('')}</details>`;
    }
    if (x.tipo === 'alineacion' && x.alineacion) h = `<label class="us"><input type="checkbox" data-usar="${k}"${x.usar ? ' checked' : ''}> Es una alineación de ${esc(nombreRival() || st.oficial)}</label><details${x.abierto ? ' open' : ''} data-det="${k}"><summary>Ver y corregir los dorsales${sistemaDe(x.alineacion) ? ` (${sistemaDe(x.alineacion)})` : ''}</summary>${x.alineacion.jugadores.map((j, i) => `<div class="lin"><span>${esc(j.nombre)}</span><input type="number" min="1" max="99" value="${j.dorsal == null ? '' : j.dorsal}" data-ed="${k}|al.${i}" aria-label="Dorsal de ${esc(j.nombre)}"></div>`).join('')}</details>`;
    if (x.tipo === 'plantilla' && x.plantilla) h = `<label class="us"><input type="checkbox" data-usar="${k}"${x.usar ? ' checked' : ''}> Usar estos ${una(x.plantilla.jugadores.length, 'jugador', 'jugadores')} para ${esc(nombreRival() || st.oficial)}</label>`;
    if (x.tipo === 'clasificacion' && !av.length) return `<p class="ok">Clasificación leída: ${una(x.clasificacion.length, 'equipo')}.</p>`;
    return `<div class="du"><strong>${T} de ${esc(x.nombre)}${av.length ? ': revisa esto' : ''}</strong>${av.length ? `<ul>${av.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}${h}</div>`;
  }).join('');
}
function vRevisar() {
  const R = calcular(), al = alineacion(), m = enPlan(), av = [...deEste().filter(a => a.datos.origen === 'pdf').flatMap(a => a.datos.avisos.map(t => `J${a.datos.jornada || '?'}. ${t}`)), ...R.avisos.map(a => `J${R.partidos[a.i].j || '?'}. ${a.texto}`)], D = st.dest, pl = st.lecturas.some(x => x.tipo === 'plantilla' && x.usar), algo = R.jugadores.length || al || pl, ult = Math.min(5, R.partidos.length);
  const de = (k, t, d, no) => `<label class="de ${D[k] && !no ? 'si' : ''}"><input type="checkbox" data-de="${k}"${D[k] && !no ? ' checked' : ''}${no ? ' disabled' : ''}><span><strong>${t}</strong><span class="t">${d}</span></span></label>`, n = ['riv', 'ana'].filter(k => D[k]).length + (D.plan && m ? 1 : 0);
  return `<div class="cj" data-p="3"><h3><span>3</span>Revisa y elige qué rellenar</h3>${R.partidos.length ? `<p class="ok">${una(R.partidos.length, 'partido')} de ${esc(st.oficial)} (${R.partidos.map(p => (p.j ? 'J' + p.j : p.fecha)).join(', ')}) y ${una(R.jugadores.length, 'jugador', 'jugadores')}.</p>` : '<p class="oj">No hay ninguna acta de este rival, así que no habrá minutos, goles ni informe. Se rellena lo que se haya leído.</p>'}${av.length ? `<div class="du"><strong>Datos que no cuadran en las actas</strong><ul>${av.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}${vDudas()}
  <div class="des">${de('riv', 'Rivales', 'Jugadores con dorsal y foto, y sus partidos, minutos y goles.')}${de('ana', 'Análisis de Rivales', `${R.partidos.length ? una(R.partidos.length, 'partido observado', 'partidos observados') + ', puntos fuertes y débiles' : 'Ficha de scouting'}${al ? ' y la alineación dibujada' : ''}.`)}${de('plan', 'Plan de Partido (si quieres)', m ? `Partido del ${m.match_date.split('-').reverse().join('/')}: ${ult ? (ult === 1 ? 'el último partido' : `los últimos ${ult} partidos`) + ' del rival con su once' : 'jugadores del rival'}${al ? ' y la alineación prevista' : ''}.` : 'No tienes ningún partido por jugar contra este rival en Partidos.', !m)}</div>
  <p class="t">Lo que ya escribiste tú se respeta: solo se completan los huecos y se suman jugadores nuevos.${al ? '' : ' El acta no trae el sistema ni las posiciones.'}</p>${st.ocupado ? '' : `<div class="fila"><button type="button" class="pri" data-x="rellenar"${algo && (n || R.partidos.length) ? '' : ' disabled'}>${n ? 'Rellenar' : 'Hacer solo el informe'}</button><button type="button" data-x="luego">Dejarlo para luego</button><span class="t">Ya está pagado: esto no gasta más.</span></div>`}</div>`;
}
function vHecho() {
  const r = st.res, d = r.datos, x = r.res, l = [x.jug && una(x.jug, 'jugador nuevo', 'jugadores nuevos'), x.act && una(x.act, 'ficha completada', 'fichas completadas'), x.par && una(x.par, 'partido observado', 'partidos observados'), x.plan && una(x.plan, 'partido') + ' en el plan'].filter(Boolean);
  return `<div class="cj" data-p="4"><h3><span>4</span>Listo</h3><p role="status" class="ok"><b>${d.resumen.deshecho ? 'Deshecho. El informe sigue aquí.' : r.sitios.length ? `Rellenado: ${r.sitios.join(', ')}.${l.length ? ' ' + l.join(', ') + '.' : ' Ya lo tenías todo: no había nada que añadir.'}` : 'Informe preparado.'}</b></p>${r.guardado ? '' : '<p class="oj">No se ha podido guardar una copia del informe. Descárgalo ahora, antes de salir.</p>'}<div class="fila">${d.informe ? '<button type="button" class="mor" data-x="informe">Descargar informe del rival</button>' : ''}${d.ops.length ? '<button type="button" data-x="deshacer">Deshacer lo rellenado</button>' : ''}<button type="button" data-x="otro">Empezar con otro rival</button></div></div>`;
}
function vAnteriores() {
  const l = (est.rivales || []).filter(r => r.club_id === club() && r.resumen && !(st.res && r.ref === st.peticion)); if (st.paso !== 'archivos' && st.paso !== 'hecho') return '';
  return (st.ocupado ? [] : PENDIENTES().filter(p => p.peticion !== st.peticion)).map(p => `<div class="cj" style="border-color:#a16207"><h3>Tienes un informe a medias: ${esc(p.nombre)}</h3><p class="t">Ya está pagado. Puedes seguir donde lo dejaste.</p><div class="fila"><button type="button" class="pri" data-seguir="${p.peticion}">Seguir con ${esc(p.nombre)}</button></div></div>`).join('') + (l.length ? `<div class="cj"><h3>Informes que ya tienes</h3><p class="t">Volver a descargarlos no gasta créditos.</p>${l.slice(0, 15).map(r => `<div class="ant"><div><b>${esc(r.equipo)}</b><br><span class="t">${new Date(r.creado).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })} · ${una(r.resumen.partidos, 'partido')}${r.resumen.a ? `, hasta la J${r.resumen.a}` : ''}${r.resumen.deshecho ? ' · deshecho' : ''}</span></div><div class="fila">${r.resumen.informe ? `<button type="button" data-inf="${r.ref}">Descargar informe</button>` : ''}${r.resumen.sitios.length && !r.resumen.deshecho ? `<button type="button" class="mini" data-desh="${r.ref}">Deshacer</button>` : ''}</div></div>`).join('')}</div>` : '');
}
function pintar() {
  if (!raiz) return; const f = document.activeElement, clave = f && raiz.contains(f) ? ['data-x', 'data-de', 'data-ed', 'data-usar'].map(k => f.getAttribute(k) != null && `[${k}="${f.getAttribute(k)}"]`).find(Boolean) : null, arc = raiz.querySelector('.arc'), y = arc ? arc.scrollTop : 0;
  const S = cta(), s = saldo();
  raiz.innerHTML = `<div class="fila cab"><div><h2>Rellena datos con el asistente</h2><p class="t">Mete las actas una vez y se rellena todo lo del rival.</p></div></div>
  <div class="com">${st.compra && S ? `<div class="cj" style="border-color:#10b981"><h3>${s < est.coste ? `Te faltan ${C.cred(est.coste - s)} para preparar este rival` : 'Ya tienes créditos suficientes'}</h3>${s < est.coste ? `<div>${A.htmlComprar(S)}</div>` : ''}<div class="fila"><button type="button" data-x="nocompra">${s < est.coste ? 'Ahora no' : 'Seguir'}</button></div></div>` : ''}</div>
  ${vRival()}${vArchivos()}${st.ocupado ? `<div class="cj"><p role="status">${esc(st.ocupado)}</p><div class="bar ${st.parte == null ? 'sin' : ''}"><i${st.parte == null ? '' : ` style="width:${Math.max(4, Math.round(st.parte * 100))}%"`}></i></div></div>` : ''}${st.aviso ? `<p role="alert" class="oj">${esc(st.aviso)}</p>` : ''}${st.paso === 'revisar' ? vRevisar() : ''}${st.paso === 'hecho' ? vHecho() : ''}${vAnteriores()}<p class="t" style="font-size:14px">Los pantallazos se leen y las claves se redactan con inteligencia artificial. Repasa los datos antes de usarlos.</p>`;
  const a2 = raiz.querySelector('.arc'); if (a2) a2.scrollTop = y; if (clave) { const n = raiz.querySelector(clave); if (n && !n.disabled) n.focus({ preventScroll: true }); }
}
function pulsar(e) {
  const b = e.target.closest('button'); if (!b || b.disabled) return; const x = b.dataset.x, D = st.res && st.res.datos;
  if (b.dataset.quita) { st.archivos = st.archivos.filter(a => a.id !== b.dataset.quita); st.peticion = null; if (st.sel.startsWith('a:') && !equiposEnActas().some(q => q.nombre === st.sel.slice(2))) { st.sel = ''; st.oficial = ''; } detectar(); return pintar(); }
  if (b.dataset.inf || b.dataset.desh) return antiguo(b, b.dataset.inf || b.dataset.desh, !!b.dataset.inf);
  if (x === 'elegir') raiz.querySelector('[data-x=file]').click(); else if (x === 'leer') leer(); else if (x === 'rellenar') rellenar();  else if (x === 'nocompra') { st.compra = false; pintar(); } else if (x === 'informe') verInforme(D.informe); else if (x === 'otro') { st = nuevo(); pintar(); raiz.scrollIntoView({ block: 'start' }); } else if (x === 'luego') { st = nuevo(); pintar(); } else if (b.dataset.seguir) seguir(b.dataset.seguir);
  else if (x === 'deshacer') { b.disabled = true; deshacerDe(st.peticion, D, st.res.nombre, null).then(ok => (ok ? cargar(true) : 0)).catch(err => { console.error(err); A.avisa('No se ha podido deshacer. Vuelve a intentarlo.', 'error'); }).then(pintar); }
}
async function antiguo(b, ref, inf) {
  b.disabled = true; let d; try { d = await llamar({ accion: 'abrir', peticion: ref }); } catch (e) { d = { error: 'red' }; } b.disabled = false; if (d.error || !d.datos) return A.avisa(fallo(d.error || 'red'), 'error');
  if (inf) { if (!I.abrir(d.datos.informe)) { b.textContent = 'Abrir informe'; b.removeAttribute('data-inf'); b.onclick = ev => { ev.stopPropagation(); verInforme(d.datos.informe); }; A.avisa('Informe listo: pulsa «Abrir informe».', 'success'); } return; }
  try { if (await deshacerDe(ref, d.datos, d.equipo, d.equipo_id)) { await cargar(true); pintar(); } } catch (e) { console.error(e); A.avisa('No se ha podido deshacer. Vuelve a intentarlo.', 'error'); }
}
async function seguir(ref) { // informe pagado que se quedó a medias: el servidor devuelve la misma lectura sin cobrar
  const p = PENDIENTES().find(x => x.peticion === ref); if (!p) return; const S = st = nuevo(); Object.assign(st, { peticion: p.peticion, sel: p.sel, texto: p.texto, oficial: p.oficial, ocupado: 'Recuperando el informe…', parte: null }); pintar();
  try {
    const ids = est.actas.filter(a => p.claves.includes(a.clave)).map(a => a.id), [r, g] = await Promise.all([pedir({ accion: 'preparar', peticion: p.peticion, pdfs: Math.max(1, p.pdfs), imagenes: [], club_id: club() }), traer(ids)]); if (st !== S) return; if (r.error) throw new Error(r.error);
    st.guardadas = g; st.lecturas = lecturas(r.lecturas, []); if (st.sel.startsWith('e:') && !equipoSel()) st.sel = 'a:' + p.oficial; st.ocupado = null; st.paso = 'revisar'; preparaRevision();
  } catch (e) { if (st !== S) return; st = nuevo(); st.aviso = e.message === 'devuelto' ? 'Ese informe no se terminó y se te devolvieron los créditos.' : 'No se ha podido recuperar. Vuelve a intentarlo en un momento.'; if (e.message === 'devuelto') quitaPend(p.peticion); }
  pintar();
}
function cambiar(e) {
  const t = e.target, x = t.dataset.x;
  if (x === 'file') { const f = [...t.files]; t.value = ''; return meter(f); }
  if (x === 'sel') { st.sel = t.value; st.oficial = ''; detectar(); } else if (x === 'oficial') st.oficial = t.value; else if (x === 'texto') { st.texto = t.value; st.oficial = ''; detectar(); } else if (x === 'guard') st.conGuardadas = t.checked;
  else if (t.dataset.de) st.dest[t.dataset.de] = t.checked; else if (t.dataset.usar) st.lecturas[+t.dataset.usar].usar = t.checked;
  else if (t.dataset.ed) {
    const [k, r] = t.dataset.ed.split('|'), l = st.lecturas[+k], v = t.value === '' ? null : Math.max(0, Math.min(120, parseInt(t.value, 10)));
    if (r.startsWith('al.')) l.alineacion.jugadores[+r.slice(3)].dorsal = v; else if (v == null) return pintar(); else { const c = r.split('.'); let o = l.acta.datos; c.slice(0, -1).forEach(p => o = o[p]); o[c[c.length - 1]] = v; const cl = l.acta.clave; l.acta = L.actaDeLectura(l.acta.datos); l.acta.clave = cl; if (l.acta.datos.fecha) llamar({ accion: 'actas_guardar', actas: [l.acta] }).catch(() => 0); }
    l.abierto = true;
  } else return;
  pintar();
}
async function cargar(solo) { // precio, topes, actas guardadas e informes; y los equipos y partidos del club
  const [e, eq, pa] = await Promise.all([llamar({ accion: 'estado' }), q(supabaseClient.from('equipos_rivales').select('id, nombre').eq('club_id', club()).order('nombre')), q(supabaseClient.from('matches').select('id, opponent, match_date, result, season_id').eq('club_id', club()))]);
  if (e.error) { if (solo) return; throw Object.assign(new Error(e.error), { servidor: e.error }); }
  est = e; equipos = eq || []; partidos = (pa || []).filter(p => typeof seasonId === 'undefined' || !seasonId || p.season_id === seasonId);
}
let deClub = null;
async function abrir() {
  raiz = document.getElementById('rd-root'); if (!raiz) return; if (st && (st.ocupado || (deClub === club() && est && (st.archivos.length || st.paso !== 'archivos')))) { try { if (!st.ocupado) await cargar(true); } catch (e) { /* se sigue con lo que hay */ } return pintar(); }
  raiz.innerHTML = '<p class="t">Cargando…</p>';
  try { deClub = club(); await Promise.all([cargar(), saldoNuevo()]); st = nuevo(); pintar(); } catch (e) { console.error('Rellenar datos:', e); raiz.innerHTML = `<p class="oj">${esc(e.servidor ? fallo(e.servidor) : 'No se ha podido cargar. Vuelve a abrir la pestaña.')}</p>`; }
}
const entrar = () => (raiz && raiz.hidden ? window.paPartido.abrir() : abrir()); // según lo elegido arriba
async function saldoNuevo() { const r = await A.llamar({ accion: 'saldo' }), s = C.saldo(); if (r.error) return; S0 = r; if (s) Object.assign(s, r); A.avisaSaldo(r.saldo); }
function poner() { // la pestaña se añade sola, al final de la fila
  const b = document.querySelector('.matchstats-subtabs'), z = document.getElementById('matchstats-analisisrival'); if (!b || !z || document.getElementById('matchstats-rellenar')) return;
  const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s);
  const t = document.createElement('button'); t.type = 'button'; t.className = 'sub-tab'; t.setAttribute('onclick', "cambiarSubTab('matchstats', 'rellenar', this)"); t.innerHTML = '<svg class="ti" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v10M8 10l4 4 4-4M5 19h14"/></svg>Rellenar datos'; b.appendChild(t);
  const v = document.createElement('div'); v.id = 'matchstats-rellenar'; v.className = 'vista-contenido'; v.innerHTML = '<div class="rd-que" role="group" aria-label="Qué quieres preparar"><button type="button" data-que="rival" aria-pressed="true">Informe de rival</button><button type="button" data-que="partido" aria-pressed="false">Nuestro partido</button></div><div id="rd-root"></div><div id="pa-root" hidden></div>'; z.after(v); raiz = v.querySelector('#rd-root');
  const PA = window.paPartido, que = v.querySelector('.rd-que'); if (PA) { PA.poner(v.querySelector('#pa-root')); que.onclick = e => { const b = e.target.closest('button'); if (b) { que.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); raiz.hidden = b.dataset.que !== 'rival'; v.lastChild.hidden = !raiz.hidden; entrar(); } }; } else que.remove();
  raiz.addEventListener('click', pulsar); raiz.addEventListener('change', cambiar);
  raiz.addEventListener('toggle', e => { const k = e.target.dataset && e.target.dataset.det; if (k != null && st && st.lecturas) st.lecturas[+k].abierto = e.target.open; }, true);
  ['dragover', 'dragleave', 'drop'].forEach(n => raiz.addEventListener(n, e => { if (!st || st.paso !== 'archivos' || !e.dataTransfer || ![...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); const c = raiz.querySelector('.sue'); if (c) c.classList.toggle('enc', n === 'dragover'); if (n === 'drop') meter(e.dataTransfer.files); }));
  window.addEventListener('focus', async () => { if (!st || !st.compra || !raiz.offsetParent) return; try { await saldoNuevo(); pintar(); } catch (e) { /* sin conexión */ } });
  registrarSubTab('matchstats', 'rellenar', entrar);
}
window.rdDatos = { llamar, pedir, fallo, q, club, encaja, miClub, saldoNuevo, saldo, cta };
if (!A.activo()) return;
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', poner); else poner();
})();
