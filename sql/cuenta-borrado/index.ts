// Edge Function: cuenta-borrado · quita del almacenamiento los archivos de las cuentas ya eliminadas.
// La llama la base de datos de noche. No admite datos de fuera: solo borra lo apuntado en cuentas_borrado_archivos.
// Lo que falla se queda apuntado y se vuelve a intentar.
import { createClient } from 'npm:@supabase/supabase-js@2';

const si = (o: unknown) => new Response(JSON.stringify(o), { headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return si({ ok: false });
  const bd = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  let quitados = 0, fallos = 0;
  const { data, error } = await bd.from('cuentas_borrado_archivos').select('bucket, ruta').order('apuntado').limit(1000);
  if (error) { console.error('[cuenta-borrado]', error.message); return si({ error: 'interno' }); }
  const grupos: Record<string, string[]> = {};
  for (const a of data) (grupos[a.bucket] ||= []).push(a.ruta);
  for (const [bucket, rutas] of Object.entries(grupos)) for (let i = 0; i < rutas.length; i += 50) {
    const lote = rutas.slice(i, i + 50);
    const r = await bd.storage.from(bucket).remove(lote);
    const e = r.error || (await bd.from('cuentas_borrado_archivos').delete().eq('bucket', bucket).in('ruta', lote)).error;
    if (e) { fallos += lote.length; console.error('[cuenta-borrado]', bucket, e.message); } else quitados += lote.length;
  }
  return si({ quitados, fallos });
});
