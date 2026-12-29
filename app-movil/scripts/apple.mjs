// Comprueba, sin cambiar nada en Apple, que la clave de App Store Connect sirve y que la app es la de siempre.
// Nunca escribe la clave en pantalla.
import { appendFileSync } from 'node:fs';
import { createPrivateKey, sign } from 'node:crypto';
const { APPLE_CLAVE = '', APPLE_CLAVE_ID = '', APPLE_EMISOR = '' } = process.env;
const para = t => { console.log('::error::' + t); process.exit(1); };
const id = APPLE_CLAVE_ID.trim(), iss = APPLE_EMISOR.trim();
if (!APPLE_CLAVE.trim() && !id && !iss) { console.log('::notice::Todavía no están las claves de Apple: se comprueba que la app compila, sin firmarla.'); process.exit(0); }
const faltan = Object.entries({ APPLE_CLAVE: APPLE_CLAVE.trim(), APPLE_CLAVE_ID: id, APPLE_EMISOR: iss }).filter(x => !x[1]).map(x => x[0]);
if (faltan.length) para('Falta en los secretos de GitHub: ' + faltan.join(', '));
if (!/^[A-Z0-9]{10}$/.test(id)) para('APPLE_CLAVE_ID debe tener 10 letras y números.');
if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(iss)) para('APPLE_EMISOR no tiene la forma del Issuer ID (36 caracteres con guiones).');
let k; try { k = createPrivateKey(APPLE_CLAVE.trim()); } catch (e) { para('APPLE_CLAVE no está completa. Hay que pegar todo el archivo .p8, también la primera y la última línea.'); }
const b = o => Buffer.from(JSON.stringify(o)).toString('base64url'), s = Math.floor(Date.now() / 1000);
const t = b({ alg: 'ES256', kid: id, typ: 'JWT' }) + '.' + b({ iss, iat: s, exp: s + 600, aud: 'appstoreconnect-v1' });
const jwt = t + '.' + sign('sha256', Buffer.from(t), { key: k, dsaEncoding: 'ieee-p1363' }).toString('base64url');
const pide = async r => {
  const x = await fetch('https://api.appstoreconnect.apple.com/v1/' + r, { headers: { Authorization: 'Bearer ' + jwt } }), j = await x.json().catch(() => ({}));
  if (x.status === 401) para('Apple no reconoce la clave: revisa que APPLE_CLAVE_ID y APPLE_EMISOR sean los de esa misma clave.');
  if (!x.ok) para(`Apple contesta ${x.status}: ${(j.errors || []).map(e => e.code + ' ' + e.detail).join(' | ').slice(0, 400)}`);
  return j.data;
};
const app = (await pide('apps?filter[bundleId]=com.toplidercoach&fields[apps]=bundleId')).find(a => a.attributes.bundleId === 'com.toplidercoach');
if (!app) para('Esta clave no ve la app com.toplidercoach.');
if (app.id !== '6472264578') para('La app encontrada no es la ficha publicada.');
const ultimas = await pide(`builds?filter[app]=${app.id}&sort=-uploadedDate&limit=1&fields[builds]=version,uploadedDate`);
console.log('::notice::Clave de Apple correcta. Último número subido: ' + (ultimas[0] ? ultimas[0].attributes.version : 'ninguno'));
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'listo=si\n');
