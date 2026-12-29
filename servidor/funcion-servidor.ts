// Edge Function de Supabase: «servidor»
// Hace de intermediario con los servicios de fuera: el navegador pide aquí las cosas.
//   POST /servidor/ia         { messages, temperature, max_tokens } -> { texto }        (Groq: cuerpo técnico y calendarios)
//   POST /servidor/futbol     { ruta: '/teams?search=...' }         -> respuesta de API-Football
//   POST /servidor/miniatura  { svg, id }                           -> respuesta de upload-thumbnail.php
//   POST /servidor/video      { video, id }                         -> respuesta del servidor de vídeo
//   POST /servidor/video-web  { video, id }                         -> respuesta de upload-video.php (reserva)
// Secretos (Supabase > Edge Functions > Secrets): GROQ_CLAVE, APISPORTS_CLAVE, SUBIDA_CLAVE.
// Se despliega sin verify_jwt: aquí se comprueba quién es con ia_quien(), igual que en taller-ia.
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Expose-Headers': 'retry-after' };
const json = (o: unknown, status = 200, mas: Record<string, string> = {}) => new Response(JSON.stringify(o), { status, headers: { ...CORS, ...mas, 'Content-Type': 'application/json' } });
const env = (k: string, d = '') => (Deno.env.get(k) || d).trim();

const MODELO = 'openai/gpt-oss-120b';
// Usos por cuenta y día: de sobra para un entrenador, y un freno si alguien abusa
const TOPE: Record<string, number> = { ia: 400, futbol: 60, miniatura: 600, video: 200, 'video-web': 200 };
const MB = 1024 * 1024;
// Un vídeo de 50 MB ocupa unos 67 MB al enviarlo como texto
const PESO: Record<string, number> = { ia: MB / 2, futbol: 2000, miniatura: 15 * MB, video: 70 * MB, 'video-web': 70 * MB };
// Las únicas consultas de API-Football que hace el planificador
const RUTAS_FUTBOL = /^\/(teams\?search=[^&#]{3,90}|fixtures\?team=\d{1,9}&season=\d{4}(&last=\d{1,2})?|fixtures\/(events|lineups|statistics)\?fixture=\d{1,12})$/;

const servicioIA = env('GROQ_URL', 'https://api.groq.com/openai/v1/chat/completions');
const servicioFutbol = env('APISPORTS_URL', 'https://v3.football.api-sports.io');
const DESTINO: Record<string, string> = {
  miniatura: env('MINIATURA_URL', 'https://toplidercoach.com/wp-content/uploads/ejercicios/upload-thumbnail.php'),
  video: env('VIDEO_URL', 'https://gpu.toplidercoach.com/upload-video'),
  'video-web': env('VIDEO_WEB_URL', 'https://toplidercoach.com/wp-content/uploads/ejercicios/upload-video.php'),
};

async function ia(d: any) {
  const m = d?.messages;
  const vale = Array.isArray(m) && m.length > 0 && m.length <= 200 && m.every((x: any) => ['system', 'user', 'assistant'].includes(x?.role) && typeof x.content === 'string');
  if (!vale) return json({ error: 'datos' }, 400);
  const n = (v: unknown, a: number, b: number, def: number) => { const x = Number(v); return v != null && Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : def; };
  const r = await fetch(servicioIA, {
    method: 'POST', headers: { Authorization: 'Bearer ' + env('GROQ_CLAVE'), 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: MODELO, messages: m.map((x: any) => ({ role: x.role, content: x.content })), temperature: n(d.temperature, 0, 1, 0.7), max_tokens: Math.round(n(d.max_tokens, 1, 4000, 2500)) }),
  });
  if (!r.ok) {
    console.error('[servidor] ia', r.status, (await r.text()).slice(0, 300));
    // 429 = saturada: el planificador espera lo que diga retry-after y vuelve a probar
    return r.status === 429 ? json({ error: 'ocupada' }, 429, r.headers.get('retry-after') ? { 'retry-after': r.headers.get('retry-after')! } : {}) : json({ error: 'ia' }, 502);
  }
  return json({ texto: (await r.json())?.choices?.[0]?.message?.content || '' });
}

async function futbol(d: any) {
  const ruta = String(d?.ruta || '');
  if (!RUTAS_FUTBOL.test(ruta)) return json({ error: 'datos' }, 400);
  const r = await fetch(servicioFutbol + ruta, { headers: { 'x-apisports-key': env('APISPORTS_CLAVE') } });
  if (!r.ok) { console.error('[servidor] futbol', r.status); return json({ error: 'futbol' }, 502); }
  const x = await r.json();
  return json({ errors: x.errors, response: x.response });
}

// El archivo pasa de largo, sin guardarlo en memoria. Convertir un vídeo puede tardar: se mandan espacios para que no se corte la conexión
function subir(que: string, req: Request) {
  const cab: Record<string, string> = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env('SUBIDA_CLAVE') };
  const peso = req.headers.get('content-length'); if (peso) cab['Content-Length'] = peso;
  const trabajo = (async () => {
    try {
      const r = await fetch(DESTINO[que], { method: 'POST', headers: cab, body: req.body, duplex: 'half' } as RequestInit);
      const t = await r.text();
      if (!r.ok) { console.error('[servidor]', que, r.status, t.slice(0, 200)); return { ok: false, error: 'El servidor de archivos ha respondido ' + r.status }; }
      const x = JSON.parse(t);
      return x?.ok ? { ok: true, url: x.url } : { ok: false, error: String(x?.error || 'El servidor no ha admitido el archivo').slice(0, 200) };
    } catch (e) { console.error('[servidor]', que, (e as Error)?.message); return { ok: false, error: 'No se ha podido subir el archivo' }; }
  })();
  const enc = new TextEncoder(); let reloj: number;
  return new Response(new ReadableStream({
    async start(c) {
      reloj = setInterval(() => { try { c.enqueue(enc.encode(' ')); } catch { clearInterval(reloj); } }, 5000);
      const r = await trabajo; clearInterval(reloj);
      try { c.enqueue(enc.encode(JSON.stringify(r))); c.close(); } catch { /* ventana cerrada */ }
    },
    cancel() { clearInterval(reloj); },
  }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'metodo' }, 405);
  const que = new URL(req.url).pathname.split('/').filter(Boolean).pop() || '';
  if (!Object.hasOwn(TOPE, que)) return json({ error: 'accion' }, 404);
  try {
    const peso = Number(req.headers.get('content-length') || 0);
    if (peso > PESO[que]) return json({ error: 'grande' }, 413);

    // Quién es. Un carnet caducado se dice con «jwt expired»: sesion-jwt.js lo renueva y repite la petición
    const url = env('SUPABASE_URL');
    const { data: cuenta, error: eQ } = await createClient(url, env('SUPABASE_ANON_KEY'), { global: { headers: { Authorization: req.headers.get('authorization') || '' } } }).rpc('ia_quien');
    if (!cuenta) return json({ error: 'sesion', detalle: /expired/i.test(eQ?.message || '') ? 'jwt expired' : '' }, 401);
    const { data: puede, error: eC } = await createClient(url, env('SUPABASE_SERVICE_ROLE_KEY')).rpc('servidor_contar', { p_cuenta: cuenta, p_servicio: que, p_tope: TOPE[que] });
    if (eC) throw eC;
    if (!puede) return json({ error: 'tope' }, 403);

    if (DESTINO[que]) return subir(que, req);
    const raw = await req.text();
    if (raw.length > PESO[que]) return json({ error: 'grande' }, 413);
    let d; try { d = JSON.parse(raw); } catch { return json({ error: 'datos' }, 400); }
    return await (que === 'ia' ? ia(d) : futbol(d));
  } catch (e) {
    console.error('[servidor]', que, (e as Error)?.message || e);
    return json({ error: 'interno' }, 500);
  }
});
