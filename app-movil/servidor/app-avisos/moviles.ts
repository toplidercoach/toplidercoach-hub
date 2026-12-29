// Manda un aviso a un móvil: directo a Apple (iPhone) o por Firebase de Google (Android).
// Secretos: APPLE_AVISOS_CLAVE, APPLE_AVISOS_ID y GOOGLE_AVISOS. Mientras falten, no sale nada a esa plataforma.
export type Envio = { id: number; aviso: string; plataforma: 'iphone' | 'android'; token: string | null; titulo: string; texto: string; destino: string; intentos: number };
export type Resultado = { id: number; ok: boolean; error?: string; baja?: boolean; repetir?: boolean; token?: string | null };
const EQUIPO = 'CR2Z3353H5', APP = 'com.toplidercoach';
let APNS = 'https://api.push.apple.com', FCM = 'https://fcm.googleapis.com';
export const servidoresDePrueba = (a: string, f: string) => { APNS = a; FCM = f; };
class Falta extends Error {}
const enc = new TextEncoder();
const b64u = (b: Uint8Array | string) => btoa(String.fromCharCode(...(typeof b === 'string' ? enc.encode(b) : b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deria = (pem: string) => Uint8Array.from(atob(pem.replace(/\\n/g, '\n').replace(/-----[^-]+-----/g, '').replace(/\s/g, '')), (c) => c.charCodeAt(0));
const secreto = (n: string) => { const v = Deno.env.get(n)?.trim(); if (!v) throw new Falta('falta_clave'); return v; };

// Los pases se guardan mientras valen. Apple no admite que se cambien más de una vez cada 20 minutos
const guarda: Record<string, { t: Promise<string>; hasta: number }> = {};
function pase(que: string, minutos: number, hacer: () => Promise<string>) {
  const g = guarda[que]; if (g && g.hasta > Date.now()) return g.t;
  const t = hacer(); guarda[que] = { t, hasta: Date.now() + minutos * 60000 };
  t.catch(() => { delete guarda[que]; });
  return t;
}
const paseApple = () => pase('apple', 40, async () => {
  const kid = secreto('APPLE_AVISOS_ID'), k = await crypto.subtle.importKey('pkcs8', deria(secreto('APPLE_AVISOS_CLAVE')), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const t = b64u(JSON.stringify({ alg: 'ES256', kid })) + '.' + b64u(JSON.stringify({ iss: EQUIPO, iat: Math.floor(Date.now() / 1000) }));
  return t + '.' + b64u(new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, enc.encode(t))));
});
const cuentaGoogle = () => { try { return JSON.parse(secreto('GOOGLE_AVISOS')); } catch (e) { if (e instanceof Falta) throw e; throw new Error('clave_mal'); } };
const paseGoogle = () => pase('google', 50, async () => {
  const c = cuentaGoogle(), s = Math.floor(Date.now() / 1000), k = await crypto.subtle.importKey('pkcs8', deria(c.private_key), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const t = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) + '.' + b64u(JSON.stringify({ iss: c.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: s, exp: s + 3600 }));
  const jwt = t + '.' + b64u(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', k, enc.encode(t))));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }) });
  const j = await r.json(); if (!j.access_token) throw new Error('clave_mal');
  return j.access_token;
});

async function aApple(e: Envio) {
  const r = await fetch(`${APNS}/3/device/${e.token}`, { method: 'POST', signal: AbortSignal.timeout(15000),
    headers: { authorization: 'bearer ' + await paseApple(), 'apns-topic': APP, 'apns-push-type': 'alert', 'apns-priority': '10', 'apns-expiration': String(Math.floor(Date.now() / 1000) + 86400), 'apns-collapse-id': e.aviso },
    body: JSON.stringify({ aps: { alert: { title: e.titulo, body: e.texto }, sound: 'default' }, aviso: e.aviso, destino: e.destino }) });
  if (r.ok) { await r.body?.cancel(); return ''; }
  return String((await r.json().catch(() => ({}))).reason || 'Apple ' + r.status);
}
async function aGoogle(e: Envio, probar = false) {
  const r = await fetch(`${FCM}/v1/projects/${cuentaGoogle().project_id}/messages:send`, { method: 'POST', signal: AbortSignal.timeout(15000), headers: { Authorization: 'Bearer ' + await paseGoogle(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...(probar ? { validate_only: true } : {}), message: { token: e.token, notification: { title: e.titulo, body: e.texto }, data: { aviso: e.aviso, destino: e.destino }, android: { priority: 'HIGH', ttl: '86400s', notification: { channel_id: 'novedades', tag: e.aviso } } } }) });
  if (r.ok) { await r.body?.cancel(); return ''; }
  const j = (await r.json().catch(() => ({}))).error || {}, d = (j.details || []).find((x: any) => x.errorCode);
  return String(d?.errorCode || j.status || 'Google ' + r.status);
}
// Direcciones que ya no existen: la app se borró o el móvil cambió
const NO_EXISTE = ['Unregistered', 'BadDeviceToken', 'DeviceTokenNotForTopic', 'ExpiredToken', 'UNREGISTERED', 'SENDER_ID_MISMATCH'];
const CALMA = ['TooManyRequests', 'ServiceUnavailable', 'InternalServerError', 'Shutdown', 'QUOTA_EXCEEDED', 'RESOURCE_EXHAUSTED', 'UNAVAILABLE', 'INTERNAL'];
export async function mandar(e: Envio): Promise<Resultado> {
  if (!e.token) return { id: e.id, ok: false, error: 'sin_permiso' };
  let error: string;
  try { error = await (e.plataforma === 'iphone' ? aApple(e) : aGoogle(e)); }
  catch (x) { error = x instanceof Falta ? 'falta_clave' : (x as Error).message === 'clave_mal' ? 'clave_mal' : 'sin_respuesta'; } // sin respuesta pudo llegar: no se repite
  if (!error) return { id: e.id, ok: true };
  if (NO_EXISTE.includes(error)) return { id: e.id, ok: false, error: 'ya_no_existe', baja: true, token: e.token };
  return { id: e.id, ok: false, error, repetir: CALMA.includes(error) && e.intentos < 3 };
}
// Comprueba las claves contra Apple y Google con una dirección inventada: no le llega nada a nadie
let vistas: { r: Record<string, string>; hasta: number } | null = null;
export async function claves() {
  if (vistas && vistas.hasta > Date.now()) return vistas.r;
  const falso = { id: 0, aviso: '00000000-0000-4000-8000-000000000000', titulo: 'Prueba', texto: 'Prueba', destino: 'inicio', intentos: 1 };
  const mira = async (f: () => Promise<string>, buenas: string[]) => { try { const e = await f(); return !e || buenas.includes(e) ? 'bien' : e; } catch (x) { return x instanceof Falta ? 'falta_clave' : (x as Error).message === 'clave_mal' ? 'clave_mal' : 'sin_respuesta'; } };
  const [iphone, android] = await Promise.all([mira(() => aApple({ ...falso, plataforma: 'iphone', token: '0'.repeat(64) }), ['BadDeviceToken']), mira(() => aGoogle({ ...falso, plataforma: 'android', token: 'x' }, true), ['INVALID_ARGUMENT', 'UNREGISTERED'])]);
  vistas = { r: { iphone, android }, hasta: Date.now() + (iphone === 'bien' && android === 'bien' ? 600000 : 20000) };
  return vistas.r;
}
