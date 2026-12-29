// Edge Function: app-compras · une las suscripciones de App Store y Google Play con una cuenta de TopLiderCoach.
// La cuenta es la misma del registro propio (registro_altas), así que las claves valen en la app y en la web.
//   comprobar { compra }                                   -> si está activa y si ya tiene cuenta
//   crear     { compra, correo, nombre, clave, acepta, codigo } -> cuenta nueva. Si ese correo ya fue cliente, pide el código que se le manda
//   enlazar   { compra, correo, clave }                    -> une la compra a una cuenta que ya existe
//   repasar                                                -> lo llama la base de datos cada hora: vuelve a preguntar por las que vencen
//   claves                                                 -> dice si las tiendas aceptan las claves guardadas, sin enseñarlas
// Compras de prueba (TestFlight, Prueba interna y revisión de Apple): van a cuentas de modo «prueba», aparte de las reales.
import { createClient } from 'npm:@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@6';
import { apple, claves, comprobar, type Compra, Fallo, google } from './tiendas.ts';

const URL_BD = Deno.env.get('SUPABASE_URL')!, MAESTRA = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const bd = createClient(URL_BD, MAESTRA, { auth: { persistSession: false } });
const ORIGENES = ['https://localhost', 'capacitor://localhost'];
const bien = <T>(r: { data: T; error: unknown }) => { if (r.error) throw r.error; return r.data; };
const ahora = () => new Date().toISOString();
const MARGEN = 2 * 86400000; // el mismo del registro: la tienda puede tardar en apuntar una renovación
const viva = (c: { estado: string; hasta: string; se_cancela: boolean }) => (c.estado === 'activo' ? Date.parse(c.hasta) + (c.se_cancela ? 0 : MARGEN) > Date.now() : c.estado === 'pago_fallido' && Date.parse(c.hasta) > Date.now());
const tapado = (c: string) => c.replace(/^(.)(.*)(@.)(.*)(\.[^.]+)$/, (_, a, _b, d, _e, f) => a + '•••' + d + '•••' + f);

async function huella(t: string) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode('app-compras:' + MAESTRA), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');
}
async function limite(que: string, quien: string, max: number) {
  if (!bien(await bd.rpc('registro_intento', { p_clave: 'app-' + que + ':' + (await huella(quien)).slice(0, 32), p_max: max }))) throw new Fallo('muchos', 429);
}
function conexion(req: Request) {
  const ip = req.headers.get('cf-connecting-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'sin-ip';
  return ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip;
}

/* ---------- La suscripción en registro_altas ---------- */
const campos = (c: Compra) => ({ sub_id: c.sub, plan: c.plan, estado: c.estado, acceso_hasta: c.hasta, se_cancela: c.se_cancela, cambiado: ahora() });
async function buscar(c: Compra) {
  const l = bien(await bd.from('registro_altas').select('*').in('sub_id', c.antes ? [c.sub, c.antes] : [c.sub]).eq('via', c.via)) as any[];
  return l.find((a) => a.sub_id === c.sub) || l[0] || null;
}
async function ponerAlDia(c: Compra) {
  const a = await buscar(c);
  if (a) bien(await bd.from('registro_altas').update(campos(c)).eq('id', a.id));
  return a;
}
// Primero «sin terminar» y luego activa: así sale el aviso de alta, y sub_id único impide usar una compra para dos cuentas
async function apuntar(c: Compra, d: Record<string, unknown>) {
  // Un intento anterior que se quedó a medias no debe bloquear la compra
  bien(await bd.from('registro_altas').delete().eq('sub_id', c.sub).is('usuario', null).lt('creado', new Date(Date.now() - 60000).toISOString()));
  const r = await bd.from('registro_altas').insert({ modo: c.prueba ? 'prueba' : 'real', via: c.via, plan: c.plan, sub_id: c.sub, estado: 'sin_terminar', ...d }).select('id').single();
  if ((r.error as any)?.code === '23505') throw new Fallo('ya_enlazada', 409);
  return (bien(r) as any).id as string;
}
const activar = async (id: string, c: Compra, usuario: string) => { bien(await bd.from('registro_altas').update({ ...campos(c), usuario }).eq('id', id)); };
async function comprada(p: any) {
  const c = await comprobar(p.compra);
  if (!viva(c)) throw new Fallo('no_activa', 409);
  if ((await ponerAlDia(c))?.usuario) throw new Fallo('ya_enlazada', 409);
  return c;
}

/* ---------- Correo ---------- */
const limpio = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
async function enviar(para: string, asunto: string, titulo: string, parrafos: string[]) {
  const u = Deno.env.get('REGISTRO_CORREO_USUARIO')?.trim(), k = Deno.env.get('REGISTRO_CORREO_CLAVE')?.trim();
  if (!u || !k) throw new Fallo('falta_correo', 503);
  const html = `<div style="background:#f1f5f9;padding:28px 14px;font-family:Arial,sans-serif;color:#0f172a"><div style="max-width:520px;margin:0 auto;background:#fff;border-radius:12px;padding:30px"><p style="margin:0 0 20px;font-weight:bold">TopLiderCoach</p><h1 style="font-size:24px;line-height:1.25;margin:0 0 16px">${limpio(titulo)}</h1>${parrafos.map((x) => `<p style="font-size:16px;line-height:1.55;margin:0 0 14px">${limpio(x)}</p>`).join('')}</div></div>`;
  const t = nodemailer.createTransport({ host: Deno.env.get('REGISTRO_CORREO_SERVIDOR')?.trim() || 'smtp.hostinger.com', port: 465, secure: true, connectionTimeout: 10000, socketTimeout: 15000, auth: { user: u, pass: k } });
  await t.sendMail({ from: { name: 'TopLiderCoach', address: u }, to: para, subject: asunto, html, text: [titulo, ...parrafos].join('\n\n') });
}
// Seis cifras que valen entre 30 y 60 minutos, solo para ese correo y esa compra. No hace falta guardarlas
const codigoDe = async (correo: string, sub: string, tramo: number) => String(parseInt((await huella(`codigo|${correo}|${sub}|${tramo}`)).slice(0, 12), 16) % 1000000).padStart(6, '0');
const tramo = () => Math.floor(Date.now() / 1800000);

/* ---------- Acciones ---------- */
async function verCompra(p: any) {
  const c = await comprobar(p.compra), a = await ponerAlDia(c);
  return { activa: viva(c), plan: c.plan, hasta: c.hasta, cuenta: a?.usuario ? tapado(a.correo) : null };
}
async function crear(p: any) {
  const correo = String(p.correo || '').trim().toLowerCase(), nombre = String(p.nombre || '').trim().replace(/\s+/g, ' '), clave = String(p.clave || '');
  if (nombre.length < 2 || nombre.length > 100) throw new Fallo('nombre');
  if (correo.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) throw new Fallo('correo');
  if (clave.length < 8 || new TextEncoder().encode(clave).length > 72) throw new Fallo('clave');
  if (p.acepta !== true) throw new Fallo('condiciones');
  await limite('correo', correo, 12);
  const c = await comprada(p);
  if (bien(await bd.rpc('tlc_auth_id_por_email', { p_email: correo }))) throw new Fallo('ya_existe', 409);
  // Quien ya fue cliente conserva su número, y con él todo lo que tenía guardado. Antes demuestra que ese correo es suyo
  const viejo = (bien(await bd.from('suscriptores').select('wp_user_id').ilike('email', correo.replace(/[\\%_]/g, '\\$&')).not('wp_user_id', 'is', null).order('creado', { ascending: false }).limit(1)) as any[])[0];
  if (viejo) {
    const n = String(p.codigo || '').replace(/\D/g, '');
    if (!n) {
      await limite('codigo', correo, 4);
      await enviar(correo, 'Tu código de TopLiderCoach', await codigoDe(correo, c.sub, tramo()), ['Escribe este código en la app para recuperar lo que ya tenías guardado. Vale durante 30 minutos.', 'Si no lo has pedido tú, no hagas nada.']);
      return { codigo: true };
    }
    await limite('acierto', correo, 6);
    if (n !== await codigoDe(correo, c.sub, tramo()) && n !== await codigoDe(correo, c.sub, tramo() - 1)) throw new Fallo('codigo');
  }
  const id = await apuntar(c, { correo, nombre, acepta_condiciones: ahora() });
  const r = await bd.auth.admin.createUser({ email: correo, password: clave, email_confirm: true, app_metadata: { tlc_registro: c.prueba ? 'prueba' : 'real', wp_user_id: viejo ? Number(viejo.wp_user_id) : bien(await bd.rpc('registro_numero')) }, user_metadata: { nombre } } as any);
  if (r.error) {
    bien(await bd.from('registro_altas').delete().eq('id', id).is('usuario', null));
    if ((r.error as any).code === 'email_exists') throw new Fallo('ya_existe', 409);
    if ((r.error as any).code === 'weak_password') throw new Fallo('clave');
    throw r.error;
  }
  await activar(id, c, r.data.user!.id);
  return { ok: true };
}
async function enlazar(p: any) {
  const correo = String(p.correo || '').trim().toLowerCase();
  await limite('correo', correo, 12);
  const c = await comprada(p), modo = c.prueba ? 'prueba' : 'real';
  const { data, error } = await createClient(URL_BD, Deno.env.get('SUPABASE_ANON_KEY')!, { auth: { persistSession: false } }).auth.signInWithPassword({ email: correo, password: String(p.clave || '') });
  if (error || !data.user) throw new Fallo('clave_mal', 403);
  if (data.user.app_metadata?.tlc_registro !== modo) throw new Fallo(data.user.app_metadata?.tlc_registro ? 'otro_modo' : 'es_club', 409);
  const antes = (bien(await bd.from('registro_altas').select('nombre').eq('usuario', data.user.id).order('creado', { ascending: false }).limit(1)) as any[])[0];
  const id = await apuntar(c, { correo, nombre: antes?.nombre || data.user.user_metadata?.nombre || correo, acepta_condiciones: ahora() });
  await activar(id, c, data.user.id);
  return { ok: true };
}
async function repasar() {
  // Las que vencen pronto o acaban de vencer, cada hora; el resto, una vez al día por si hay bajas o devoluciones
  const l = bien(await bd.from('registro_altas').select('id, via, sub_id, modo, acceso_hasta').in('via', ['apple', 'google']).in('estado', ['activo', 'pago_fallido'])
    .or(`acceso_hasta.lt.${new Date(Date.now() + 3600000).toISOString()},cambiado.lt.${new Date(Date.now() - 86400000).toISOString()}`).lt('cambiado', new Date(Date.now() - 1500000).toISOString()).order('acceso_hasta').limit(80)) as any[];
  let mal = 0;
  for (const a of l) {
    try { const c = a.via === 'apple' ? await apple(a.sub_id, a.modo === 'prueba') : await google(a.sub_id); bien(await bd.from('registro_altas').update(campos(c)).eq('id', a.id)); }
    catch (e) {
      mal++; console.error('[app-compras] repasar', String((e as Error).message).slice(0, 120));
      if (e instanceof Fallo && e.http === 503) break; // sin claves no se cierra a nadie
    }
  }
  return { miradas: l.length, mal };
}

Deno.serve(async (req) => {
  const o = req.headers.get('origin') || '', CORS = { 'Access-Control-Allow-Origin': ORIGENES.includes(o) ? o : ORIGENES[0], 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Cache-Control': 'no-store', Vary: 'Origin' };
  const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'metodo' }, 405);
  try {
    const t = await req.text(); if (t.length > 40000) return json({ error: 'grande' }, 413);
    const p = JSON.parse(t || '{}');
    if (p.accion === 'repasar') { await limite('repasar', 'todos', 6); return json(await repasar()); }
    if (p.accion === 'claves') { await limite('claves', 'todos', 20); return json(await claves()); }
    await limite('conexion', conexion(req), 60);
    if (p.accion === 'comprobar') return json(await verCompra(p));
    if (p.accion === 'crear') return json(await crear(p));
    if (p.accion === 'enlazar') return json(await enlazar(p));
    return json({ error: 'accion' }, 400);
  } catch (e) {
    if (e instanceof Fallo) return json({ error: e.codigo }, e.http);
    console.error('[app-compras]', String((e as Error)?.message || e).slice(0, 300));
    return json({ error: 'interno' }, 500);
  }
});
