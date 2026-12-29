// Edge Function: app-avisos · notificaciones de la app y «Uso de la app» para la Administración.
// Solo cuentas de administración (la misma comprobación que la función «suscriptores»):
//   panel                       -> móviles que pueden recibir avisos, historial y si están puestas las claves
//   contar { publico, plataforma, idioma }
//   crear  { id, titulo, texto, destino, publico, plataforma, idioma, cuando }   cuando: 'AAAA-MM-DDTHH:MM' en hora de España, o nada para ahora
//   anular { id }               -> solo si todavía no ha empezado a salir
//   uso    { dias }
// claves -> si Apple y Google aceptan las claves; no enseña nada de ellas ni manda nada
// enviar -> lo llama la base de datos cada minuto si hay algo pendiente. Solo manda lo que ya está creado.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { claves, mandar, type Envio } from './moviles.ts';

const URL_BD = Deno.env.get('SUPABASE_URL')!;
const bd = createClient(URL_BD, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const ORIGENES = ['https://club.toplidercoach.com', 'https://localhost', 'capacitor://localhost'];
const bien = <T>(r: { data: T; error: unknown }) => { if (r.error) throw r.error; return r.data; };
class Fallo extends Error { constructor(public codigo: string, public http = 400) { super(codigo); } }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const uno = (v: unknown, l: string[]) => { if (v === null || v === undefined || v === '') return null; if (!l.includes(String(v))) throw new Fallo('datos'); return String(v); };

async function administrador(req: Request) {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const { data } = await bd.auth.getUser(token);
  if (data?.user) { if (data.user.app_metadata?.tlc_admin !== true) throw new Fallo('permiso', 403); return 'sb_' + data.user.id; }
  // Sesión del planificador con cuenta de WordPress: la base de datos comprueba la firma y la caducidad
  const { data: cuenta, error } = await createClient(URL_BD, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: 'Bearer ' + token } }, auth: { persistSession: false } }).rpc('ia_quien');
  if (error || typeof cuenta !== 'string' || !/^wp_\d+$/.test(cuenta)) throw new Fallo('sesion', 401);
  if (!bien(await bd.from('suscriptores_admins').select('cuenta').eq('cuenta', cuenta).eq('entra_con_hub', true).maybeSingle())) throw new Fallo('permiso', 403);
  return cuenta;
}
const filtro = (p: any, autor: string) => ({ p_publico: uno(p.publico, ['todos', 'con_sesion', 'sin_sesion', 'dormidos', 'yo']) || 'todos', p_plataforma: uno(p.plataforma, ['iphone', 'android']), p_idioma: uno(p.idioma, ['es', 'en', 'otros']), p_autor: autor });

// Hora de España a hora universal, también con el cambio de hora
function deEspana(t: string) {
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)$/.exec(t); if (!m) throw new Fallo('fecha');
  const u = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]); if (Number.isNaN(u)) throw new Fallo('fecha');
  const desfase = (x: number) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(x).map((y) => [y.type, y.value])); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - x; };
  return new Date(u - desfase(u - desfase(u)));
}
async function crear(p: any, autor: string) {
  const titulo = String(p.titulo || '').trim(), texto = String(p.texto || '').trim(), f = filtro(p, autor);
  if (!UUID.test(String(p.id)) || !titulo || titulo.length > 60 || !texto || texto.length > 180) throw new Fallo('datos');
  const cuando = p.cuando ? deEspana(String(p.cuando)) : new Date();
  if (p.cuando && (cuando.getTime() < Date.now() || cuando.getTime() > Date.now() + 366 * 86400000)) throw new Fallo('fecha');
  const c = await claves();
  if (f.p_plataforma ? c[f.p_plataforma] === 'falta_clave' : c.iphone === 'falta_clave' && c.android === 'falta_clave') throw new Fallo('claves', 409);
  bien(await bd.from('app_avisos').upsert({ id: p.id, titulo, texto, destino: uno(p.destino, ['inicio', 'crear', 'sesiones', 'calendario', 'biblioteca', 'partidos', 'pizarra', 'plantilla', 'suscripcion']) || 'inicio', publico: f.p_publico, plataforma: f.p_plataforma, idioma: f.p_idioma, programado: cuando.toISOString(), autor }, { onConflict: 'id', ignoreDuplicates: true }));
  if (!p.cuando) (globalThis as any).EdgeRuntime?.waitUntil(enviar().catch((e) => console.error('[app-avisos]', String(e?.message || e).slice(0, 300))));
  return { ok: true };
}
async function enviar() {
  const fin = Date.now() + 45000; let n = 0;
  while (Date.now() < fin) {
    const l = bien(await bd.rpc('app_avisos_tomar', { p_max: 200 })) as Envio[];
    if (!l.length) break;
    const r: unknown[] = [], cola = l.slice();
    // De cuarenta en cuarenta a la vez
    await Promise.all(Array.from({ length: 40 }, async () => { for (let e; (e = cola.shift());) r.push(await mandar(e)); }));
    bien(await bd.rpc('app_avisos_resultado', { p: r }));
    n += l.length;
    if (r.some((x: any) => x.repetir)) break; // la tienda pide calma: sigue en el próximo minuto
  }
  return { mandados: n };
}

Deno.serve(async (req) => {
  const o = req.headers.get('origin') || '', CORS = { 'Access-Control-Allow-Origin': ORIGENES.includes(o) ? o : ORIGENES[0], 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Cache-Control': 'no-store', Vary: 'Origin' };
  const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'metodo' }, 405);
  try {
    const t = await req.text(); if (t.length > 10000) return json({ error: 'grande' }, 413);
    const p = JSON.parse(t || '{}');
    if (p.accion === 'enviar') return json(await enviar());
    if (p.accion === 'claves') return json(await claves()); // solo dice si las tiendas las aceptan
    const autor = await administrador(req);
    if (p.accion === 'panel') { const [x, c] = await Promise.all([bd.rpc('app_avisos_panel', { p_autor: autor }), claves()]); return json({ ...(bien(x) as any), claves: c }); }
    if (p.accion === 'contar') { const l = bien(await bd.rpc('app_destinatarios_cuenta', filtro(p, autor))); return json(l); }
    if (p.accion === 'crear') return json(await crear(p, autor));
    if (p.accion === 'anular') { if (!UUID.test(String(p.id))) throw new Fallo('datos'); const l = bien(await bd.from('app_avisos').update({ estado: 'anulado' }).eq('id', p.id).eq('estado', 'programado').select('id')) as any[]; if (!l.length) throw new Fallo('tarde', 409); return json({ ok: true }); }
    if (p.accion === 'uso') return json(bien(await bd.rpc('app_uso', { p_dias: [7, 30, 90].includes(p.dias) ? p.dias : 30 })));
    return json({ error: 'accion' }, 400);
  } catch (e) {
    if (e instanceof Fallo) return json({ error: e.codigo }, e.http);
    console.error('[app-avisos]', String((e as Error)?.message || e).slice(0, 300));
    return json({ error: 'interno' }, 500);
  }
});
