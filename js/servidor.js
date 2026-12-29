// ========== SERVIDOR.JS - TopLiderCoach HUB ==========
// Pide al servidor lo que necesita una clave (IA, API-Football, subida de vídeos). La clave no pasa por el navegador.
// El código del otro lado está en servidor/funcion-servidor.ts
const TLC_SERVIDOR_FALLOS = {
    sesion: 'Tu sesión no está iniciada. Sal del planificador, vuelve a entrar e inténtalo otra vez.',
    tope: 'Hoy has llegado al límite diario de esta función. Mañana vuelve a estar disponible.',
    ocupada: 'El servicio está saturado. Espera unos minutos y vuelve a intentarlo.',
    grande: 'El archivo es demasiado grande.'
};
async function tlcServidor(servicio, datos) {
    let jwt = null;
    if (localStorage.getItem('cm_auth') === 'supabase') {
        const s = await supabaseClient.auth.getSession();
        jwt = s.data.session && s.data.session.access_token;
    } else jwt = localStorage.getItem('hub_supabase_jwt'); // sesion-jwt.js lo renueva si está caducado
    if (!jwt) throw new Error(TLC_SERVIDOR_FALLOS.sesion);
    return fetch(SUPABASE_URL + '/functions/v1/servidor/' + servicio, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY, Authorization: 'Bearer ' + jwt },
        body: typeof datos === 'string' ? datos : JSON.stringify(datos)
    });
}
// Igual, pero devuelve ya los datos. Si algo falla, lanza un error con un texto que se puede enseñar
async function tlcServidorDatos(servicio, datos) {
    const res = await tlcServidor(servicio, datos);
    let d = null;
    try { d = JSON.parse(await res.text()); } catch (e) { /* respuesta cortada */ }
    if (!res.ok || !d) throw new Error((d && TLC_SERVIDOR_FALLOS[d.error]) || 'El servidor no ha respondido bien (' + res.status + ')');
    return d;
}
