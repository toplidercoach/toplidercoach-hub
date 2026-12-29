// Pregunta a Apple y a Google por una suscripción y lo devuelve igual para las dos. Nada de lo que manda el móvil se da por bueno.
import * as x509 from 'npm:@peculiar/x509@1.12.3';

export type Compra = { via: 'apple' | 'google'; sub: string; antes?: string; plan: string; estado: 'activo' | 'pago_fallido' | 'cancelado'; hasta: string; se_cancela: boolean; prueba: boolean };
export class Fallo extends Error { constructor(public codigo: string, public http = 400) { super(codigo); } }
export const PLAN: Record<string, string> = {
  'com.toplidercoach.mensual': 'mensual', 'com.toplidercoach.trimestral': 'trimestral', 'com.toplidercoach.anual': 'anual', 'com.toplidercoach.semanal': 'semanal',
  'com.toplidercoach.app.monthly': 'mensual', 'com.toplidercoach.app.quarterly': 'trimestral', 'com.toplidercoach.app.yearly': 'anual', 'com.toplidercoach.app.semanal': 'semanal',
};
const APP = { apple: 'com.toplidercoach', google: 'com.toplidercoach.app' };
const enc = new TextEncoder();
const b64u = (b: Uint8Array | string) => btoa(typeof b === 'string' ? String.fromCharCode(...enc.encode(b)) : String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deB64 = (t: string) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/').replace(/\s/g, '')), (c) => c.charCodeAt(0));
const cuerpo = (jws: string) => JSON.parse(new TextDecoder().decode(deB64(jws.split('.')[1])));
const deria = (pem: string) => deB64(pem.replace(/\\n/g, '\n').replace(/-----[^-]+-----/g, ''));
const secreto = (n: string) => { const v = Deno.env.get(n)?.trim(); if (!v) throw new Fallo('falta_clave', 503); return v; };

/* ---------- Apple ---------- */
// Huella del certificado raíz «Apple Root CA - G3»: toda firma de App Store tiene que acabar en él
let RAIZ = '63343abfb89a6a03ebb57e9b3f5fa7be7c4f5c756f3017b3a8c488c3653e9179';
export const raizDePruebas = (h: string) => { RAIZ = h; };
const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
// Comprueba que la compra la ha firmado Apple. Es lo que demuestra que quien pregunta la tiene en su móvil
export async function leerFirmaApple(jws: string) {
  try {
    const p = jws.split('.'); if (p.length !== 3 || jws.length > 20000) throw 0;
    const cab = JSON.parse(new TextDecoder().decode(deB64(p[0])));
    if (cab.alg !== 'ES256' || cab.x5c?.length !== 3) throw 0;
    const [hoja, medio, raiz] = cab.x5c.map((c: string) => new x509.X509Certificate(deB64(c)));
    if (hex(await crypto.subtle.digest('SHA-256', raiz.rawData)) !== RAIZ) throw 0;
    // Marcas de Apple: certificado para firmar compras, emitido por el intermedio de desarrolladores
    if (!hoja.getExtension('1.2.840.113635.100.6.11.1') || !medio.getExtension('1.2.840.113635.100.6.2.1')) throw 0;
    const d = cuerpo(jws), cuando = new Date(d.signedDate || Date.now());
    if (!await hoja.verify({ publicKey: await medio.publicKey.export(), date: cuando }) || !await medio.verify({ publicKey: await raiz.publicKey.export(), date: cuando })) throw 0;
    const k = await crypto.subtle.importKey('spki', hoja.publicKey.rawData, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    if (!await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, deB64(p[2]), enc.encode(p[0] + '.' + p[1]))) throw 0;
    return d;
  } catch (_) { throw new Fallo('compra_no_valida'); }
}
async function pedirApple(id: string, prueba: boolean) {
  const kid = secreto('APPLE_COMPRAS_ID'), iss = secreto('APPLE_EMISOR'), s = Math.floor(Date.now() / 1000);
  const k = await crypto.subtle.importKey('pkcs8', deria(secreto('APPLE_COMPRAS_CLAVE')), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const t = b64u(JSON.stringify({ alg: 'ES256', kid, typ: 'JWT' })) + '.' + b64u(JSON.stringify({ iss, iat: s, exp: s + 900, aud: 'appstoreconnect-v1', bid: APP.apple }));
  const jwt = t + '.' + b64u(new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, enc.encode(t))));
  const r = await fetch(`https://api.storekit${prueba ? '-sandbox' : ''}.itunes.apple.com/inApps/v1/subscriptions/${encodeURIComponent(id)}`, { headers: { Authorization: 'Bearer ' + jwt } });
  if (r.status === 404) throw new Fallo('compra_no_valida');
  if (!r.ok) { await r.body?.cancel(); throw new Error('Apple ' + r.status); }
  return await r.json();
}
// 1 activa · 2 terminada · 3 reintentando el cobro · 4 margen por cobro fallido · 5 anulada o devuelta
export async function apple(original: string, prueba: boolean): Promise<Compra> {
  if (!/^\d{5,25}$/.test(original)) throw new Fallo('compra_no_valida');
  const r = await pedirApple(original, prueba);
  if (r.bundleId !== APP.apple) throw new Fallo('compra_no_valida');
  const x = (r.data || []).flatMap((g: any) => g.lastTransactions || []).find((y: any) => y.originalTransactionId === original);
  if (!x) throw new Fallo('compra_no_valida');
  const t = cuerpo(x.signedTransactionInfo), n = x.signedRenewalInfo ? cuerpo(x.signedRenewalInfo) : {}, plan = PLAN[t.productId];
  if (!plan) throw new Fallo('compra_no_valida');
  const fin = x.status === 4 && n.gracePeriodExpiresDate ? n.gracePeriodExpiresDate : x.status === 5 ? Math.min(t.revocationDate || Date.now(), Date.now()) : t.expiresDate;
  return { via: 'apple', sub: original, plan, prueba, estado: x.status === 1 ? 'activo' : x.status === 3 || x.status === 4 ? 'pago_fallido' : 'cancelado', hasta: new Date(fin).toISOString(), se_cancela: x.status === 1 && n.autoRenewStatus === 0 };
}

/* ---------- Google ---------- */
let pase: { t: string; hasta: number } | null = null;
async function paseGoogle() {
  if (pase && pase.hasta > Date.now()) return pase.t;
  let c: any; try { c = JSON.parse(secreto('GOOGLE_COMPRAS')); } catch (e) { if (e instanceof Fallo) throw e; throw new Fallo('clave_google_mal', 503); }
  const s = Math.floor(Date.now() / 1000), k = await crypto.subtle.importKey('pkcs8', deria(c.private_key), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const t = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) + '.' + b64u(JSON.stringify({ iss: c.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: 'https://oauth2.googleapis.com/token', iat: s, exp: s + 3600 }));
  const jwt = t + '.' + b64u(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', k, enc.encode(t))));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }) });
  if (!r.ok) { await r.body?.cancel(); throw new Fallo('clave_google_mal', 503); }
  const j = await r.json(); pase = { t: j.access_token, hasta: Date.now() + (j.expires_in - 120) * 1000 };
  return pase.t;
}
export async function google(token: string): Promise<Compra> {
  if (!/^[\w.\-]{20,1000}$/.test(token)) throw new Fallo('compra_no_valida');
  const r = await fetch(`https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${APP.google}/purchases/subscriptionsv2/tokens/${encodeURIComponent(token)}`, { headers: { Authorization: 'Bearer ' + await paseGoogle() } });
  if ([400, 404, 410].includes(r.status)) { await r.body?.cancel(); throw new Fallo('compra_no_valida'); }
  if (!r.ok) { await r.body?.cancel(); throw new Error('Google ' + r.status); }
  const s = await r.json(), e = String(s.subscriptionState).replace('SUBSCRIPTION_STATE_', '');
  const l = (s.lineItems || []).filter((x: any) => PLAN[x.productId]).sort((a: any, b: any) => Date.parse(b.expiryTime || 0) - Date.parse(a.expiryTime || 0))[0];
  if (!l || !l.expiryTime || e === 'PENDING') throw new Fallo(e === 'PENDING' ? 'pago_pendiente' : 'compra_no_valida');
  const viva = Date.parse(l.expiryTime) > Date.now();
  // Cancelada quiere decir que no se renueva: conserva lo que ya ha pagado
  const estado = e === 'ACTIVE' || (e === 'CANCELED' && viva) ? 'activo' : ['IN_GRACE_PERIOD', 'ON_HOLD', 'PAUSED'].includes(e) ? 'pago_fallido' : 'cancelado';
  return { via: 'google', sub: token, antes: s.linkedPurchaseToken, plan: PLAN[l.productId], prueba: !!s.testPurchase, estado, hasta: new Date(l.expiryTime).toISOString(), se_cancela: estado === 'activo' && (e === 'CANCELED' || !l.autoRenewingPlan?.autoRenewEnabled) };
}

// Lo que manda la app: { via, jws } en iPhone, { via, token } en Android
export async function comprobar(c: any): Promise<Compra> {
  if (c?.via === 'google') return await google(String(c.token || ''));
  if (c?.via !== 'apple') throw new Fallo('compra_no_valida');
  const d = await leerFirmaApple(String(c.jws || ''));
  if (d.bundleId !== APP.apple || !['Production', 'Sandbox'].includes(d.environment)) throw new Fallo('compra_no_valida');
  if (d.inAppOwnershipType === 'FAMILY_SHARED') throw new Fallo('familia');
  return await apple(String(d.originalTransactionId), d.environment === 'Sandbox');
}

// ¿Sirven las claves guardadas? Se pregunta por una compra que no existe: si la tienda contesta «no existe», la clave vale
export async function claves() {
  const mirar = async (f: () => Promise<unknown>) => {
    try { await f(); return 'bien'; } catch (e) {
      if (e instanceof Fallo) return e.codigo === 'compra_no_valida' ? 'bien' : e.codigo;
      const m = String((e as Error)?.message); return /^(Apple|Google) \d+$/.test(m) ? m : 'clave_incompleta';
    }
  };
  return { apple: await mirar(() => pedirApple('100000000000001', false)), google: await mirar(() => google('comprobacion-de-la-clave-0123456789')) };
}
