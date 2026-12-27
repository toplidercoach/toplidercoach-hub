// Jugadores del equipo seleccionado (Modo Club multi-equipo): ids de players o null si no hay que filtrar

// Carga (RPE x minutos) por jugador y dia, igual que la pantalla Cargas: entrenamientos y
// partidos (con los minutos jugados). Devuelve { jugador: { 'AAAA-MM-DD': carga } }.
async function dashCargasMapa(clubId, desde, hoy) {
    const cargas = {};
    const suma = (jid, fecha, v) => { (cargas[jid] || (cargas[jid] = {}))[fecha] = ((cargas[jid][fecha]) || 0) + v; };
    const { data: ses } = await supabaseClient.from('training_sessions').select('id, session_date, duration_minutes').eq('club_id', clubId).gte('session_date', desde).lte('session_date', hoy);
    const sesMap = {}; (ses || []).forEach(s => { sesMap[s.id] = s; });
    if (ses && ses.length) {
        const r = await supabaseClient.from('asistencia_sesiones').select('sesion_id, jugador_id, asistio, rpe, duracion_real').in('sesion_id', ses.map(s => s.id));
        (r.data || []).forEach(a => {
            const s = sesMap[a.sesion_id];
            if (!s || !a.asistio || a.rpe === null || a.rpe === undefined) return;
            suma(a.jugador_id, s.session_date, a.rpe * (a.duracion_real || s.duration_minutes || 0));
        });
    }
    const { data: partidos } = await supabaseClient.from('matches').select('id, match_date').eq('club_id', clubId).gte('match_date', desde).lte('match_date', hoy);
    if (partidos && partidos.length) {
        const pMap = {}; partidos.forEach(p => { pMap[p.id] = p; });
        const idsP = partidos.map(p => p.id);
        const rp = await supabaseClient.from('asistencia_partidos').select('partido_id, jugador_id, asistio, rpe, duracion_real').in('partido_id', idsP);
        const rm = await supabaseClient.from('match_player_stats').select('match_id, player_id, minutes_played').in('match_id', idsP);
        const minJug = {};
        (rm.data || []).forEach(m => { if (m.minutes_played !== null && m.minutes_played !== undefined) minJug[m.match_id + '|' + m.player_id] = m.minutes_played; });
        (rp.data || []).forEach(a => {
            const p = pMap[a.partido_id];
            if (!p || !a.asistio || a.rpe === null || a.rpe === undefined) return;
            const mj = minJug[a.partido_id + '|' + a.jugador_id];
            suma(a.jugador_id, p.match_date, a.rpe * (mj !== undefined ? mj : (a.duracion_real || 90)));
        });
    }
    return cargas;
}
// Dias desde el primer registro del jugador (el ACWR no es fiable con menos de 21)
function dashHistDias(mapaJug, hoy) {
    const fechas = Object.keys(mapaJug || {}).sort();
    if (!fechas.length) return 0;
    return Math.floor((new Date(hoy + 'T12:00:00') - new Date(fechas[0] + 'T12:00:00')) / 86400000) + 1;
}
async function dashIdsJugadoresEquipo() {
    try {
        if (typeof cmFiltroEquipoOr !== 'function' || !cmFiltroEquipoOr()) return null;
        var sid = (document.getElementById('dashboard-temporada') && document.getElementById('dashboard-temporada').value) || seasonId;
        if (!sid) return null;
        var r = await cmAplicarFiltroEquipo(supabaseClient.from('season_players').select('player_id').eq('season_id', sid));
        return (r.data || []).map(function (x) { return x.player_id; }).filter(Boolean);
    } catch (e) { return null; }
}
// ========== DASHBOARD.JS - TopLiderCoach HUB ==========
registrarModulo('dashboard', function() { cargarSelectorTemporadasDashboard(); cargarDashboard(); });
registrarInit(function() { cargarSelectorTemporadasDashboard(); cargarDashboard(); });

async function cargarSelectorTemporadasDashboard() {
    const select = document.getElementById('dashboard-temporada');
    if (!select) return;
    const { data: temporadas } = await supabaseClient.from('seasons').select('*').eq('club_id', clubId).order('start_date', { ascending: false });
    select.innerHTML = '<option value="">Todas</option>';
    if (temporadas) temporadas.forEach(t => { const o = document.createElement('option'); o.value = t.id; o.textContent = t.name; if (t.id === seasonId) o.selected = true; select.appendChild(o); });
}

async function cargarDashboard() {
    cargarHeroBanner();
    await cargarDatosPartidosDashboard();
    await cargarTopPerformers();
    await cargarEstadoPlantilla();
    await cargarDatosEntrenamientosDashboard();
    await cargarProximosEventos();
    await cargarAlertasWellness();
}

function cargarHeroBanner() {
    const logoEl = document.getElementById('dash-club-logo');
    const nameEl = document.getElementById('dash-club-name');
    if (clubData) {
        nameEl.textContent = clubData.name || 'Mi Equipo';
        logoEl.innerHTML = clubData.logo_url ? `<img src="${clubData.logo_url}" alt="">` : '⚽';
    }
}

function actualizarHeroStats(pj,v,e,d,gf,gc) {
    document.getElementById('dh-pj').textContent = pj;
    document.getElementById('dh-v').textContent = v;
    document.getElementById('dh-e').textContent = e;
    document.getElementById('dh-d').textContent = d;
    document.getElementById('dh-gf').textContent = gf;
    document.getElementById('dh-gc').textContent = gc;
    const dif = gf - gc;
    const difEl = document.getElementById('dh-dif');
    difEl.textContent = (dif >= 0 ? '+' : '') + dif;
    difEl.style.color = dif >= 0 ? '#22c55e' : '#ef4444';
    document.getElementById('dh-pct').textContent = (pj > 0 ? Math.round((v/pj)*100) : 0) + '%';
}

async function cargarDatosPartidosDashboard() {
    const tempId = document.getElementById('dashboard-temporada')?.value || seasonId;
    let query = supabaseClient.from('matches').select('*').eq('club_id', clubId).order('match_date', { ascending: false });
    if (tempId) query = query.eq('season_id', tempId);
    const { data: partidos } = await query;
    if (!partidos || partidos.length === 0) { actualizarHeroStats(0,0,0,0,0,0); mostrarSinDatosPartidos(); return; }
    const pj = partidos.filter(p => p.result);
    const v = pj.filter(p => p.result === 'win').length, e = pj.filter(p => p.result === 'draw').length, d = pj.filter(p => p.result === 'loss').length;
    const gf = pj.reduce((s,p) => s + (p.team_goals||0), 0), gc = pj.reduce((s,p) => s + (p.opponent_goals||0), 0);
    actualizarHeroStats(pj.length, v, e, d, gf, gc);
    const difEl = document.getElementById('dash-diferencia-goles');
    if (difEl) { difEl.textContent = (gf-gc >= 0 ? '+' : '') + (gf-gc); difEl.style.color = gf>=gc ? '#22c55e' : '#ef4444'; }
    const jugados = pj.slice(0,5), pend = partidos.filter(p => !p.result).reverse().slice(0,5);
    mostrarUltimosPartidos([...jugados,...pend].sort((a,b) => new Date(a.match_date)-new Date(b.match_date)).slice(-10));
    crearGraficosResultadosPorCompeticion(pj);
    crearGraficoGoles(gf, gc);
}

function mostrarSinDatosPartidos() {
    const d = document.getElementById('dash-diferencia-goles'); if(d) d.textContent = '+0';
    document.getElementById('dash-ultimos-partidos').innerHTML = '<div class="sin-datos"><div class="icono">⚽</div><p>No hay partidos registrados</p></div>';
    crearGraficosResultadosPorCompeticion([]);
    crearGraficoGoles(0, 0);
}

// ========== TOP PERFORMERS ==========
async function cargarTopPerformers() {
    const tempId = document.getElementById('dashboard-temporada')?.value || seasonId;
    const grid = document.getElementById('dash-perf-grid');
    const container = document.getElementById('dash-performers');
    if (!grid || !tempId) { if(container) container.style.display='none'; return; }
    let qStats = supabaseClient.from('match_player_stats').select('player_id, minutes_played, goals, assists, yellow_cards, red_cards, matches!inner(season_id, team_id)').eq('matches.season_id', tempId);
    const fEq = (typeof cmFiltroEquipoTabla === 'function') ? cmFiltroEquipoTabla() : null;
    if (fEq) qStats = qStats.or(fEq, { foreignTable: 'matches' });
    const { data: stats } = await qStats;
    if (!stats || stats.length === 0) { container.style.display='none'; return; }
    const agg = {};
    stats.forEach(s => { const pid = s.player_id; if (!agg[pid]) agg[pid]={pj:0,min:0,g:0,a:0}; if(s.minutes_played>0) agg[pid].pj++; agg[pid].min+=s.minutes_played||0; agg[pid].g+=s.goals||0; agg[pid].a+=s.assists||0; });
    const playerIds = Object.keys(agg);
    const { data: players } = await supabaseClient.from('players').select('id, name, photo_url, position').in('id', playerIds);
    const pm = {}; (players||[]).forEach(p => pm[p.id]=p);
    const topG = Object.entries(agg).sort((a,b)=>b[1].g-a[1].g)[0];
    const topA = Object.entries(agg).sort((a,b)=>b[1].a-a[1].a)[0];
    const topM = Object.entries(agg).sort((a,b)=>b[1].min-a[1].min)[0];
    const topP = Object.entries(agg).sort((a,b)=>b[1].pj-a[1].pj)[0];
    const perfs = [
        {label:'Máx. Goleador',icon:'⚽',pid:topG?.[0],val:topG?.[1]?.g||0,unit:'goles',color:'#22c55e'},
        {label:'Máx. Asistente',icon:'👟',pid:topA?.[0],val:topA?.[1]?.a||0,unit:'asist.',color:'#3b82f6'},
        {label:'Más Minutos',icon:'⏱️',pid:topM?.[0],val:topM?.[1]?.min||0,unit:'min',color:'#8b5cf6'},
        {label:'Más Partidos',icon:'🏟️',pid:topP?.[0],val:topP?.[1]?.pj||0,unit:'PJ',color:'#f59e0b'}
    ];
    if (!perfs.some(p=>p.val>0)) { container.style.display='none'; return; }
    container.style.display = '';
    grid.innerHTML = perfs.filter(p=>p.val>0).map(p => {
        const pl = pm[p.pid]||{};
        const nombre = pl.name ? pl.name.split(' ').pop().toUpperCase() : '—';
        const foto = pl.photo_url ? `<img src="${pl.photo_url}" alt="">` : `<div class="dash-perf-nofoto">${(pl.name||'?').charAt(0)}</div>`;
        return `<div class="dash-perf-card" style="--perf-color:${p.color}"><div class="dash-perf-foto">${foto}</div><div class="dash-perf-info"><div class="dash-perf-name">${nombre}</div><div class="dash-perf-pos">${pl.position||''}</div></div><div class="dash-perf-stat"><span class="dash-perf-val">${p.val}</span><span class="dash-perf-unit">${p.unit}</span></div><div class="dash-perf-label">${p.icon} ${p.label}</div></div>`;
    }).join('');
}

// ========== ESTADO PLANTILLA ==========
async function cargarEstadoPlantilla() {
    const c = document.getElementById('dash-squad-status'); if(!c) return;
    let qSp = supabaseClient.from('season_players').select('shirt_number, players(id, name, photo_url, position, status)').eq('season_id', seasonId).order('shirt_number');
    if (typeof cmAplicarFiltroEquipo === 'function') qSp = cmAplicarFiltroEquipo(qSp); // mi equipo + cedidos
    const { data: sp } = await qSp;
    if (!sp || sp.length===0) { c.innerHTML='<div class="sin-datos"><div class="icono">👥</div><p>Sin plantilla</p></div>'; return; }
    const inj = sp.filter(s=>s.players?.status==='injured'), sus = sp.filter(s=>s.players?.status==='suspended'), avail = sp.filter(s=>s.players?.status==='available'||!s.players?.status);
    if (inj.length===0 && sus.length===0) { c.innerHTML=`<div class="dash-squad-ok"><div class="dash-squad-ok-icon">✅</div><div class="dash-squad-ok-text">Plantilla completa</div><div class="dash-squad-ok-count">${avail.length} disponibles</div></div>`; return; }
    let html = `<div class="dash-squad-summary"><span class="dash-sq-avail">${avail.length} disp.</span>${inj.length?`<span class="dash-sq-inj">${inj.length} lesion.</span>`:''}${sus.length?`<span class="dash-sq-sus">${sus.length} sanc.</span>`:''}</div>`;
    [...inj.map(s=>({...s,tipo:'injured'})),...sus.map(s=>({...s,tipo:'suspended'}))].forEach(s => {
        const j=s.players||{};
        const foto=j.photo_url?`<img src="${j.photo_url}" alt="">`:`<span>${(j.name||'?').charAt(0)}</span>`;
        html+=`<div class="dash-sq-player ${s.tipo==='injured'?'inj':'sus'}"><div class="dash-sq-foto">${foto}</div><div class="dash-sq-info"><div class="dash-sq-name">${j.name||''}</div><div class="dash-sq-pos">${j.position||''} · #${s.shirt_number||'-'}</div></div><div class="dash-sq-badge ${s.tipo==='injured'?'inj':'sus'}">${s.tipo==='injured'?'🏥 Lesión':'⛔ Sanción'}</div></div>`;
    });
    c.innerHTML = html;
}

// ========== ÚLTIMOS PARTIDOS ==========
function mostrarUltimosPartidos(partidos) {
    const c = document.getElementById('dash-ultimos-partidos');
    if (!partidos||partidos.length===0) { c.innerHTML='<div class="sin-datos"><div class="icono">⚽</div><p>No hay partidos</p></div>'; return; }
    const miEsc = clubData?.logo_url?`<img src="${clubData.logo_url}" alt="" class="escudo-mini">`:'<span class="escudo-placeholder">🏠</span>';
    const miN = clubData?.name||'Mi Equipo';
    c.innerHTML = partidos.map(p => {
        const loc=p.home_away==='home', jug=!!p.result;
        const fechaStr = new Date(p.match_date).toLocaleDateString('es-ES',{day:'2-digit',month:'short',year:'numeric'}).toUpperCase();
        let comp = p.competition||''; if(comp&&p.round) comp+='. '+p.round;
        const rivEsc = p.opponent_logo?`<img src="${p.opponent_logo}" alt="" class="escudo-mini">`:'<span class="escudo-placeholder">🏟️</span>';
        let centro='';
        if(jug){const gf=p.team_goals||0,gc=p.opponent_goals||0;centro=`<span class="match-score">${loc?gf+'-'+gc:gc+'-'+gf}</span>`;}
        else{centro=`<span class="match-time">${p.kick_off_time?p.kick_off_time.slice(0,5):'TBD'}</span>`;}
        const badge=jug?`<span class="match-badge badge-${p.result==='win'?'win':p.result==='draw'?'draw':'loss'}"></span>`:'';
        return `<div class="match-row ${jug?'played':'upcoming'}" onclick="verPartido('${p.id}')">${badge}${comp?`<div class="match-competition">${comp}</div>`:''}<div class="match-teams"><div class="match-team left"><span class="team-name">${loc?miN:p.opponent}</span>${loc?miEsc:rivEsc}</div><div class="match-center">${centro}</div><div class="match-team right">${loc?rivEsc:miEsc}<span class="team-name">${loc?p.opponent:miN}</span></div></div><div class="match-date">${fechaStr}</div></div>`;
    }).join('');
}

// ========== CHARTS ==========
let chartsCompeticion = [];
function crearGraficosResultadosPorCompeticion(pj) {
    chartsCompeticion.forEach(c=>c.destroy()); chartsCompeticion=[];
    const tv=pj.filter(p=>p.result==='win').length,te=pj.filter(p=>p.result==='draw').length,td=pj.filter(p=>p.result==='loss').length,tp=tv+te+td;
    const ctx=document.getElementById('chart-resultados-total');
    if(ctx){const ch=crearDonut(ctx,tv,te,td);if(ch)chartsCompeticion.push(ch);}
    const st=document.getElementById('stats-total');if(st)st.innerHTML=`<span class="donut-stat-line">${tp}PJ · ${tv}V · ${te}E · ${td}D</span>`;
    const porComp={};pj.forEach(p=>{const c=p.competition||'Sin clasificar';if(!porComp[c])porComp[c]=[];porComp[c].push(p);});
    const cont=document.getElementById('donuts-competiciones');if(!cont)return;cont.innerHTML='';
    Object.keys(porComp).sort().forEach(comp=>{
        const ps=porComp[comp],v=ps.filter(p=>p.result==='win').length,e=ps.filter(p=>p.result==='draw').length,d=ps.filter(p=>p.result==='loss').length,n=v+e+d;
        const cid='chart-comp-'+comp.replace(/\s+/g,'-').toLowerCase();
        const w=document.createElement('div');w.className='resultado-donut mini';
        w.innerHTML=`<canvas id="${cid}"></canvas><div class="donut-label">${comp}</div><div class="donut-stats"><span class="donut-stat-line">${n}PJ·${v}V·${e}E·${d}D</span></div>`;
        cont.appendChild(w);const cx=document.getElementById(cid);if(cx){const ch=crearDonut(cx,v,e,d);if(ch)chartsCompeticion.push(ch);}
    });
}

function crearDonut(ctx,vic,emp,der) {
    const t=vic+emp+der;
    if(t===0) return new Chart(ctx,{type:'doughnut',data:{labels:['Sin partidos'],datasets:[{data:[1],backgroundColor:['#e5e7eb'],borderWidth:0}]},options:{responsive:true,maintainAspectRatio:true,plugins:{legend:{display:false},tooltip:{enabled:false}}}});
    const ctp={id:'centerText',afterDraw:function(chart){const{ctx:c,chartArea}=chart;const cx=(chartArea.left+chartArea.right)/2,cy=(chartArea.top+chartArea.bottom)/2;c.save();c.textAlign='center';c.textBaseline='middle';const big=chart.canvas.parentElement.classList.contains('principal');c.font='bold '+(big?'22px':'16px')+' system-ui';c.fillStyle='#22c55e';c.fillText(Math.round((vic/t)*100)+'%',cx,cy-6);c.font=(big?'11px':'9px')+' system-ui';c.fillStyle='#9ca3af';c.fillText('victorias',cx,cy+12);c.restore();}};
    return new Chart(ctx,{type:'doughnut',data:{labels:['Victorias','Empates','Derrotas'],datasets:[{data:[vic,emp,der],backgroundColor:['#22c55e','#f59e0b','#ef4444'],borderWidth:2,borderColor:'#fff',hoverOffset:4}]},options:{responsive:true,maintainAspectRatio:true,cutout:'68%',plugins:{legend:{display:false},tooltip:{callbacks:{label:function(c){return c.label+': '+c.raw+' ('+Math.round((c.raw/t)*100)+'%)';}}}}},plugins:[ctp]});
}

function crearGraficoGoles(f,c) {
    const ctx=document.getElementById('chart-goles');if(!ctx)return;
    if(chartGoles)chartGoles.destroy();
    chartGoles=new Chart(ctx,{type:'bar',data:{labels:['A favor','En contra','Diferencia'],datasets:[{data:[f,c,f-c],backgroundColor:['#22c55e','#ef4444',f>=c?'#3b82f6':'#f97316'],borderRadius:8,barThickness:50}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{y:{beginAtZero:true,grid:{color:'#f0f0f0'}},x:{grid:{display:false}}}}});
}

// ========== ENTRENAMIENTOS ==========
async function cargarDatosEntrenamientosDashboard() {
    const now=new Date(),ini=new Date(now.getFullYear(),now.getMonth(),1).toLocaleDateString('en-CA'),fin=new Date(now.getFullYear(),now.getMonth()+1,0).toLocaleDateString('en-CA');
    const{data:ses}=await supabaseClient.from('training_sessions').select('id').eq('club_id',clubId).gte('session_date',ini).lte('session_date',fin);
    const n=ses?.length||0;document.getElementById('dash-sesiones').textContent=n;
    if(n===0){document.getElementById('dash-asistencia-media').textContent='-';document.getElementById('dash-wellness-medio').textContent='-';return;}
    const{data:att}=await supabaseClient.from('attendance').select('asistio, wellness').in('sesion_id',ses.map(s=>s.id));
    if(att&&att.length>0){const tot=att.length,ok=att.filter(a=>a.asistio).length;document.getElementById('dash-asistencia-media').textContent=Math.round((ok/tot)*100)+'%';const wv=att.filter(a=>a.wellness).map(a=>a.wellness);document.getElementById('dash-wellness-medio').textContent=wv.length>0?(wv.reduce((a,b)=>a+b,0)/wv.length).toFixed(1):'-';}
    else{document.getElementById('dash-asistencia-media').textContent='-';document.getElementById('dash-wellness-medio').textContent='-';}
}

// ========== PRÓXIMOS EVENTOS ==========
async function cargarProximosEventos() {
    const c=document.getElementById('dash-proximos-eventos');const n=new Date();const hoy=n.getFullYear()+'-'+String(n.getMonth()+1).padStart(2,'0')+'-'+String(n.getDate()).padStart(2,'0');
    const{data:pa}=await supabaseClient.from('matches').select('*').eq('club_id',clubId).gte('match_date',hoy).is('result',null).order('match_date').limit(3);
    const{data:se}=await supabaseClient.from('training_sessions').select('*').eq('club_id',clubId).gte('session_date',hoy).order('session_date').limit(3);
    const ev=[];
    (pa||[]).forEach(p=>ev.push({tipo:'partido',fecha:p.match_date,titulo:`vs ${p.opponent}`,sub:p.home_away==='home'?'Local':'Visitante',hora:p.kick_off_time?p.kick_off_time.slice(0,5):''}));
    (se||[]).forEach(s=>ev.push({tipo:'sesion',fecha:s.session_date,titulo:s.name,sub:s.objective||'Entrenamiento',hora:s.hora_inicio||''}));
    ev.sort((a,b)=>new Date(a.fecha)-new Date(b.fecha));
    if(ev.length===0){c.innerHTML='<div class="sin-datos"><div class="icono">📅</div><p>No hay eventos próximos</p></div>';return;}
    c.innerHTML=ev.slice(0,5).map(e=>{const f=new Date(e.fecha+'T12:00:00');return`<div class="evento-item ${e.tipo}"><div class="evento-fecha"><div class="dia">${f.getDate()}</div><div class="mes">${f.toLocaleDateString('es-ES',{month:'short'}).toUpperCase()}</div></div><div class="evento-info"><div class="titulo">${e.titulo}</div><div class="subtitulo">${e.sub}${e.hora?' - '+e.hora:''}</div></div><div class="evento-tipo ${e.tipo}">${e.tipo==='partido'?'⚽':'🏃'}</div></div>`;}).join('');
}

// ========== ALERTAS WELLNESS ==========
async function cargarAlertasWellness() {
    const c=document.getElementById('dash-alertas-wellness');
    const{data:us}=await supabaseClient.from('training_sessions').select('id').eq('club_id',clubId).order('session_date',{ascending:false}).limit(1).single();
    if(!us){c.innerHTML='<div class="sin-datos"><div class="icono">✅</div><p>Sin datos recientes</p></div>';return;}
    const{data:att}=await supabaseClient.from('attendance').select('wellness, estado_muscular, jugador_id, players(name)').eq('sesion_id',us.id).eq('asistio',true);
    if(!att||att.length===0){c.innerHTML='<div class="sin-datos"><div class="icono">✅</div><p>Sin registros</p></div>';return;}
    const al=[];
    att.forEach(a=>{if(a.wellness&&a.wellness<=5)al.push({j:a.players?.name||'Jugador',t:'Wellness bajo',v:a.wellness,cl:a.wellness<=3?'':'warning'});if(a.estado_muscular&&a.estado_muscular>=6)al.push({j:a.players?.name||'Jugador',t:'Daño muscular',v:a.estado_muscular,cl:a.estado_muscular>=8?'':'warning'});});
    if(al.length===0){c.innerHTML='<div class="sin-datos"><div class="icono">✅</div><p>¡Equipo en buenas condiciones!</p></div>';return;}
    c.innerHTML=al.slice(0,5).map(a=>`<div class="alerta-item ${a.cl}"><div><div class="jugador-nombre">${a.j}</div><div class="alerta-detalle">${a.t}</div></div><div class="valor">${a.v}</div></div>`).join('');
}
// ================================================================
// DASHBOARD 2.0 - Arreglos de datos + fila de widgets CRM
// (las funciones con el mismo nombre sustituyen a las antiguas)
// ================================================================

// --- ARREGLO 1: asistencia y wellness del mes (tabla correcta) ---
async function cargarDatosEntrenamientosDashboard() {
    const now = new Date();
    const ini = new Date(now.getFullYear(), now.getMonth(), 1).toLocaleDateString('en-CA');
    const fin = new Date(now.getFullYear(), now.getMonth() + 1, 0).toLocaleDateString('en-CA');
    const { data: ses } = await supabaseClient.from('training_sessions').select('id').eq('club_id', clubId).gte('session_date', ini).lte('session_date', fin);
    const n = (ses && ses.length) || 0;
    const elS = document.getElementById('dash-sesiones');
    if (elS) elS.textContent = n;
    const elA = document.getElementById('dash-asistencia-media');
    const elW = document.getElementById('dash-wellness-medio');
    if (n === 0) { if (elA) elA.textContent = '-'; if (elW) elW.textContent = '-'; return; }
    const { data: att } = await supabaseClient.from('asistencia_sesiones').select('asistio, sueno, fatiga, estres').in('sesion_id', ses.map(s => s.id));
    if (att && att.length > 0) {
        const ok = att.filter(a => a.asistio).length;
        if (elA) elA.textContent = Math.round((ok / att.length) * 100) + '%';
        const medias = att.map(a => {
            const v = [a.sueno, a.fatiga, a.estres].filter(x => x !== null && x !== undefined);
            return v.length ? v.reduce((x, y) => x + y, 0) / v.length : null;
        }).filter(x => x !== null);
        if (elW) elW.textContent = medias.length ? (medias.reduce((x, y) => x + y, 0) / medias.length).toFixed(1) : '-';
    } else { if (elA) elA.textContent = '-'; if (elW) elW.textContent = '-'; }
}

// --- ARREGLO 2: alertas de bienestar (tabla y campos correctos) ---
async function cargarAlertasWellness() {
    const c = document.getElementById('dash-alertas-wellness');
    if (!c) return;
    const { data: us } = await supabaseClient.from('training_sessions').select('id, session_date').eq('club_id', clubId).lte('session_date', new Date().toLocaleDateString('en-CA')).order('session_date', { ascending: false }).limit(1).maybeSingle();
    if (!us) { c.innerHTML = '<div class="sin-datos"><div class="icono">✅</div><p>Sin datos recientes</p></div>'; return; }
    const { data: att } = await supabaseClient.from('asistencia_sesiones').select('jugador_id, sueno, fatiga, estres, estado_muscular').eq('sesion_id', us.id);
    if (!att || att.length === 0) { c.innerHTML = '<div class="sin-datos"><div class="icono">✅</div><p>Sin registros</p></div>'; return; }
    const ids = [...new Set(att.map(a => a.jugador_id))];
    const nombres = {};
    if (ids.length) {
        const { data: jugs } = await supabaseClient.from('players').select('id, name').in('id', ids);
        (jugs || []).forEach(j => { nombres[j.id] = j.name; });
    }
    const al = [];
    att.forEach(a => {
        const v = [a.sueno, a.fatiga, a.estres].filter(x => x !== null && x !== undefined);
        const bien = v.length ? v.reduce((x, y) => x + y, 0) / v.length : null;
        if (bien !== null && bien <= 5) al.push({ j: nombres[a.jugador_id] || 'Jugador', t: 'Bienestar bajo', v: bien.toFixed(1), cl: bien <= 3.5 ? '' : 'warning' });
        if (a.estado_muscular !== null && a.estado_muscular >= 6) al.push({ j: nombres[a.jugador_id] || 'Jugador', t: 'Daño muscular', v: a.estado_muscular, cl: a.estado_muscular >= 8 ? '' : 'warning' });
    });
    if (al.length === 0) { c.innerHTML = '<div class="sin-datos"><div class="icono">✅</div><p>¡Equipo en buenas condiciones!</p></div>'; return; }
    c.innerHTML = al.slice(0, 5).map(a => '<div class="alerta-item ' + a.cl + '"><div><div class="jugador-nombre">' + a.j + '</div><div class="alerta-detalle">' + a.t + '</div></div><div class="valor">' + a.v + '</div></div>').join('');
}

// --- NUEVO: fila de widgets CRM (racha, cargas, carga semanal, cumpleanos) ---
function dashInyectarEstilosInsights() {
    if (document.getElementById('dash-ins-styles')) return;
    const st = document.createElement('style');
    st.id = 'dash-ins-styles';
    st.textContent = '.dash-ins-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(215px,1fr));gap:14px;margin-bottom:18px}' +
        '.dash-ins{background:#fff;border:1px solid #e9ecf2;border-radius:14px;padding:14px 16px;box-shadow:0 2px 10px rgba(15,23,42,.05)}' +
        '.dash-ins-t{font-size:11px;font-weight:800;color:#8a93a6;text-transform:uppercase;letter-spacing:.5px;margin-bottom:9px;display:flex;align-items:center;gap:6px}' +
        '.dash-racha{display:flex;gap:6px}.dash-racha span{width:30px;height:30px;border-radius:8px;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:13px}' +
        '.dash-ch{display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:7px;font-size:12px;font-weight:800;margin:0 5px 5px 0}' +
        '.dash-cumple{display:flex;align-items:center;gap:8px;padding:4px 0;font-size:13px;color:#374151}' +
        '.dash-cumple b{color:#26215C}.dash-ins-big{font-size:26px;font-weight:900;color:#26215C;line-height:1.1}' +
        '.dash-ins-sub{font-size:11px;color:#9ca3af;margin-top:3px}' +
        '.dash-ins-link{margin-top:8px;font-size:11.5px;color:#7c3aed;font-weight:700;cursor:pointer;display:inline-block}';
    document.head.appendChild(st);
}

function dashISO(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function dashAddDias(iso, n) { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return dashISO(d); }

async function cargarInsightsDashboard() {
    dashInyectarEstilosInsights();
    const grid = document.querySelector('#modulo-dashboard .dash-main-grid');
    if (!grid) return;
    let row = document.getElementById('dash-ins-row');
    if (!row) {
        row = document.createElement('div');
        row.id = 'dash-ins-row';
        row.className = 'dash-ins-row';
        grid.parentElement.insertBefore(row, grid);
    }
    row.innerHTML = '<div class="dash-ins"><div class="dash-ins-t">🔥 Racha (últimos 5)</div><div class="dash-racha" id="dash-ins-racha"><span style="background:#e5e7eb;color:#9ca3af">-</span></div></div>' +
        '<div class="dash-ins"><div class="dash-ins-t">🚦 Estado de cargas (ACWR)</div><div id="dash-ins-cargas" style="font-size:12px;color:#9ca3af">Calculando...</div><span class="dash-ins-link" onclick="dashIrACargas()">Ver panel de cargas →</span></div>' +
        '<div class="dash-ins"><div class="dash-ins-t">💪 Carga equipo · 7 días</div><div class="dash-ins-big" id="dash-ins-carga7">-</div><div class="dash-ins-sub" id="dash-ins-carga7-sub">media UA por jugador</div></div>' +
        '<div class="dash-ins"><div class="dash-ins-t" style="display:flex;justify-content:space-between;align-items:center;gap:6px">🎂 Próximos cumpleaños <button onclick="dashCumplesPDF()" style="background:#26215C;color:#fff;border:none;border-radius:6px;padding:3px 9px;font-size:11px;cursor:pointer;font-weight:700">📄 PDF</button></div><div id="dash-ins-cumples" style="font-size:12px;color:#9ca3af">-</div></div>';

    // Racha: ultimos 5 partidos con resultado
    try {
        const { data: pj } = await supabaseClient.from('matches').select('result, opponent, match_date').eq('club_id', clubId).not('result', 'is', null).order('match_date', { ascending: false }).limit(5);
        const el = document.getElementById('dash-ins-racha');
        if (pj && pj.length) {
            el.innerHTML = pj.reverse().map(p => {
                const col = p.result === 'win' ? '#22c55e' : (p.result === 'draw' ? '#f59e0b' : '#ef4444');
                const letra = p.result === 'win' ? 'V' : (p.result === 'draw' ? 'E' : 'D');
                return '<span style="background:' + col + '" title="vs ' + (p.opponent || '') + '">' + letra + '</span>';
            }).join('');
        } else { el.innerHTML = '<span style="background:#e5e7eb;color:#9ca3af;width:auto;padding:0 10px;font-size:11px;font-weight:600">Sin partidos jugados</span>'; }
    } catch (e) {}

    // Cargas: ACWR de cada jugador (35 dias de datos)
    try {
        const hoy = dashISO(new Date());
        const desde = dashAddDias(hoy, -35);
        const cargas = await dashCargasMapa(clubId, desde, hoy);
        let acum = 0;
        let opt = 0, aten = 0, riesgo = 0, agudaTotal = 0, nJug = 0;
        Object.keys(cargas).forEach(jid => {
            let aguda = 0, total28 = 0;
            for (let i = 0; i < 28; i++) {
                const v = cargas[jid][dashAddDias(hoy, -i)] || 0;
                total28 += v;
                if (i < 7) aguda += v;
            }
            if (total28 <= 0) return;
            nJug++;
            agudaTotal += aguda;
            if (dashHistDias(cargas[jid], hoy) < 21) { acum++; return; }
            const acwr = aguda / (total28 / 4);
            if (acwr > 1.5) riesgo++;
            else if (acwr < 0.8 || acwr > 1.3) aten++;
            else opt++;
        });
        const elC = document.getElementById('dash-ins-cargas');
        if (nJug === 0) { elC.innerHTML = '<span style="font-size:12px;color:#9ca3af">Aún sin registros de RPE</span>'; }
        else {
            elC.innerHTML = '<span class="dash-ch" style="background:#dcfce7;color:#15803d">🟢 ' + opt + ' óptimo</span>' +
                '<span class="dash-ch" style="background:#fef3c7;color:#b45309">🟡 ' + aten + ' atención</span>' +
                '<span class="dash-ch" style="background:#fee2e2;color:#b91c1c">🔴 ' + riesgo + ' riesgo</span>' +
                (acum > 0 ? '<span class="dash-ch" style="background:#f3f4f6;color:#6b7280" title="Hacen falta 3 semanas de registros para que el dato sea fiable">⏳ ' + acum + ' acumulando historial</span>' : '');
        }
        const el7 = document.getElementById('dash-ins-carga7');
        if (el7) el7.textContent = nJug > 0 ? Math.round(agudaTotal / nJug) + ' UA' : '-';
    } catch (e) {}

    // Cumpleanos en los proximos 30 dias
    try {
        let qCumple = supabaseClient.from('players').select('name, birth_date').eq('club_id', clubId).not('birth_date', 'is', null);
        const idsEq = await dashIdsJugadoresEquipo();
        if (idsEq) qCumple = qCumple.in('id', idsEq.length ? idsEq : ['00000000-0000-0000-0000-000000000000']);
        const { data: jugs } = await qCumple;
        const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
        const lista = [];
        (jugs || []).forEach(j => {
            const b = new Date(j.birth_date + 'T12:00:00');
            let prox = new Date(hoy.getFullYear(), b.getMonth(), b.getDate());
            if (prox < hoy) prox = new Date(hoy.getFullYear() + 1, b.getMonth(), b.getDate());
            const dias = Math.round((prox - hoy) / 86400000);
            lista.push({ n: j.name, dias: dias, edad: prox.getFullYear() - b.getFullYear() });
        });
        lista.sort((a, b) => a.dias - b.dias);
        const el = document.getElementById('dash-ins-cumples');
        if (!lista.length) { el.innerHTML = '<span style="font-size:12px;color:#9ca3af">Sin fechas de nacimiento</span>'; }
        else {
            el.innerHTML = lista.slice(0, 3).map(c => '<div class="dash-cumple">🎂 <b>' + c.n + '</b> · ' + (c.dias === 0 ? '¡HOY!' : 'en ' + c.dias + ' día' + (c.dias === 1 ? '' : 's')) + ' (' + c.edad + ')</div>').join('');
        }
    } catch (e) {}
}

function dashIrACargas() {
    const tabPlan = document.querySelector('.main-tab[onclick*="planificador"]');
    if (tabPlan) tabPlan.click();
    setTimeout(function() {
        const sub = document.querySelector('.sub-tab[onclick*="\'cargas\'"]');
        if (sub) sub.click();
    }, 300);
}

// Enganche: cada vez que se recargue el dashboard, se anade la fila nueva
const _cargarDashboardOriginal = cargarDashboard;
cargarDashboard = async function() {
    await _cargarDashboardOriginal();
    cargarInsightsDashboard();
};
// --- PDF de cumpleaños (solo nueva incorporación y en propiedad) ---
async function dashCumplesPDF() {
    try {
        let qPdfC = supabaseClient
            .from('players')
            .select('id, name, shirt_number, birth_date, acquisition')
            .eq('club_id', clubId)
            .in('acquisition', ['nueva_incorporacion', 'propiedad'])
            .not('birth_date', 'is', null);
        const idsEqPdf = await dashIdsJugadoresEquipo();
        if (idsEqPdf) qPdfC = qPdfC.in('id', idsEqPdf.length ? idsEqPdf : ['00000000-0000-0000-0000-000000000000']);
        const { data: jugs } = await qPdfC;

        let lista = jugs || [];
        if (typeof seasonId !== 'undefined' && seasonId) {
            const { data: sps } = await supabaseClient
                .from('season_players')
                .select('player_id, shirt_number')
                .eq('season_id', seasonId);
            const mapa = {};
            (sps || []).forEach(sp => { mapa[sp.player_id] = sp; });
            lista = lista.filter(j => mapa[j.id]);
            lista.forEach(j => { if (mapa[j.id] && mapa[j.id].shirt_number) j.shirt_number = mapa[j.id].shirt_number; });
        }

        if (!lista.length) { showToast('No hay jugadores de nueva incorporación o en propiedad con fecha de nacimiento', 'warning'); return; }

        const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
        const filas = lista.map(function(j) {
            const b = new Date(j.birth_date + 'T12:00:00');
            let prox = new Date(hoy.getFullYear(), b.getMonth(), b.getDate());
            if (prox < hoy) prox = new Date(hoy.getFullYear() + 1, b.getMonth(), b.getDate());
            const dias = Math.round((prox - hoy) / 86400000);
            return {
                dorsal: j.shirt_number || '-',
                nombre: j.name,
                nac: b.toLocaleDateString('es-ES'),
                cumple: prox.toLocaleDateString('es-ES'),
                dias: dias,
                edad: prox.getFullYear() - b.getFullYear(),
                origen: j.acquisition === 'propiedad' ? 'En propiedad' : 'Nueva incorporación'
            };
        }).sort(function(a, b) { return a.dias - b.dias; });

        const doc = new jspdf.jsPDF();
        doc.setFontSize(16); doc.setTextColor(30, 41, 59);
        doc.text('Cumpleaños de la plantilla', 14, 18);
        doc.setFontSize(10); doc.setTextColor(100, 116, 139);
        doc.text('Ordenado por próximo cumpleaños · ' + new Date().toLocaleDateString('es-ES'), 14, 25);
        doc.autoTable({
            startY: 30,
                      head: [['Dorsal', 'Jugador', 'Nacimiento', 'Próximo cumpleaños', 'Cumple']],
                      body: filas.map(function(f) { return [f.dorsal, f.nombre, f.nac, f.cumple, f.edad]; }),
            styles: { fontSize: 9, textColor: [30, 41, 59] },
            headStyles: { fillColor: [0, 0, 0], textColor: [255, 255, 255] }
        });
        doc.save('cumpleanos_plantilla.pdf');
    } catch (e) {
        console.error('Error generando PDF de cumpleaños:', e);
        showToast('Error al generar el PDF: ' + e.message, 'error');
    }
}

// ================================================================
// INFORME DEL DASHBOARD EN PDF (un folio A4 para imprimir)
// Boton "Informe PDF" junto al selector de temporada
// ================================================================
var DASH_PDF = {
    ink: [15, 23, 42], txt: [51, 65, 85], gris: [100, 116, 139], suave: [148, 163, 184], linea: [226, 232, 240], fondo: [244, 246, 250],
    marca: [38, 33, 92], v: [22, 163, 74], e: [245, 158, 11], d: [220, 38, 38], azul: [37, 99, 235], blanco: [255, 255, 255]
};
function dashPdfFecha(iso) { return new Date(String(iso).slice(0, 10) + 'T12:00:00'); }
function dashPdfAbrev(nombre) {
    var t = String(nombre || '').replace(/[.,]/g, ' ').split(/\s+/).filter(function (w) { return w && !/^(c|d|f|s|u|a|cd|cf|ud|sd|ad|cp|rc|rcd|sad|club|real|atletico|atlético|deportivo|deportiva|union|unión|sociedad|sporting|racing|de|del|la|el|los|las)$/i.test(w); });
    function limpia(w) { return String(w || '').replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g, ''); }
    var base = '';
    for (var i = 0; i < t.length && base.length < 3; i++) base = limpia(t[i]);
    if (base.length < 3) base = limpia(String(nombre || '').replace(/\b(C|D|F|S|U|A)\.?\s*/g, ''));
    if (base.length < 2) base = limpia(nombre) || '?';
    return base.slice(0, 3).toUpperCase();
}
// Carga una imagen como data URL (redonda si se pide). Devuelve null si no se puede.
function dashPdfImg(url, redonda) {
    return new Promise(function (resolve) {
        if (!url) { resolve(null); return; }
        var img = new Image();
        if (String(url).indexOf('data:') !== 0) img.crossOrigin = 'anonymous';
        img.onload = function () {
            try {
                var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, c = document.createElement('canvas'), ctx;
                if (redonda) {
                    var sz = 180, m = Math.min(w, h); c.width = sz; c.height = sz; ctx = c.getContext('2d');
                    ctx.beginPath(); ctx.arc(sz / 2, sz / 2, sz / 2, 0, Math.PI * 2); ctx.closePath(); ctx.clip();
                    ctx.drawImage(img, (w - m) / 2, Math.max(0, (h - m) / 4), m, m, 0, 0, sz, sz);
                } else {
                    var k = Math.min(1, 360 / Math.max(w, h)); c.width = Math.round(w * k); c.height = Math.round(h * k);
                    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
                }
                resolve({ data: c.toDataURL('image/png'), w: c.width, h: c.height });
            } catch (e) { resolve(null); }
        };
        img.onerror = function () { resolve(null); };
        img.src = url;
    });
}

// ---------- 1) Reunir los datos (los mismos que pinta el dashboard) ----------
async function dashInformeDatos() {
    var sel = document.getElementById('dashboard-temporada');
    var tempId = (sel && sel.value) || seasonId;
    var D = { club: (clubData && clubData.name) || 'Mi Equipo', temporada: '', hoy: dashISO(new Date()), logo: null };
    if (sel && sel.selectedIndex >= 0 && sel.value) D.temporada = sel.options[sel.selectedIndex].textContent;
    D.logo = await dashPdfImg(clubData && clubData.logo_url, false);

    // Partidos
    var q = supabaseClient.from('matches').select('*').eq('club_id', clubId).order('match_date', { ascending: true });
    if (tempId) q = q.eq('season_id', tempId);
    var rp = await q;
    D.partidos = rp.data || [];

    // Destacados
    D.destacados = [];
    try {
        if (tempId) {
            var qs = supabaseClient.from('match_player_stats').select('player_id, minutes_played, goals, assists, matches!inner(season_id, team_id)').eq('matches.season_id', tempId);
            var fEq = (typeof cmFiltroEquipoTabla === 'function') ? cmFiltroEquipoTabla() : null;
            if (fEq) qs = qs.or(fEq, { foreignTable: 'matches' });
            var rs = await qs; var agg = {};
            (rs.data || []).forEach(function (s) { var a = agg[s.player_id] || (agg[s.player_id] = { pj: 0, min: 0, g: 0, a: 0 }); if (s.minutes_played > 0) a.pj++; a.min += s.minutes_played || 0; a.g += s.goals || 0; a.a += s.assists || 0; });
            var ids = Object.keys(agg);
            if (ids.length) {
                var rj = await supabaseClient.from('players').select('id, name, photo_url, position').in('id', ids);
                var pm = {}; (rj.data || []).forEach(function (p) { pm[p.id] = p; });
                var defs = [['g', 'Máximo goleador', 'goles', DASH_PDF.v], ['a', 'Máximo asistente', 'asist.', DASH_PDF.azul], ['min', 'Más minutos', 'min', DASH_PDF.marca], ['pj', 'Más partidos', 'PJ', DASH_PDF.e]];
                for (var i = 0; i < defs.length; i++) {
                    var k = defs[i][0]; var top = ids.slice().sort(function (x, y) { return agg[y][k] - agg[x][k]; })[0];
                    if (!top || !agg[top][k]) continue;
                    var pl = pm[top] || {};
                    D.destacados.push({ etiqueta: defs[i][1], unidad: defs[i][2], color: defs[i][3], valor: agg[top][k], nombre: pl.name || '-', pos: pl.position || '', foto: await dashPdfImg(pl.photo_url, true) });
                }
            }
        }
    } catch (e) { console.warn('Informe PDF · destacados:', e); }

    // Plantilla
    D.plantilla = { disp: 0, bajas: [] };
    try {
        var qp = supabaseClient.from('season_players').select('shirt_number, players(id, name, position, status)').eq('season_id', seasonId).order('shirt_number');
        if (typeof cmAplicarFiltroEquipo === 'function') qp = cmAplicarFiltroEquipo(qp);
        var rpl = await qp;
        (rpl.data || []).forEach(function (s) {
            var j = s.players || {};
            if (j.status === 'injured' || j.status === 'suspended') D.plantilla.bajas.push({ nombre: j.name || '', pos: j.position || '', dorsal: s.shirt_number, tipo: j.status });
            else if (j.status === 'available' || !j.status) D.plantilla.disp++;
        });
    } catch (e) { console.warn('Informe PDF · plantilla:', e); }

    // Entrenamiento del mes
    D.mes = { nombre: new Date().toLocaleDateString('es-ES', { month: 'long' }), sesiones: 0, asistencia: null, bienestar: null };
    try {
        var now = new Date();
        var ini = dashISO(new Date(now.getFullYear(), now.getMonth(), 1)), fin = dashISO(new Date(now.getFullYear(), now.getMonth() + 1, 0));
        var rse = await supabaseClient.from('training_sessions').select('id').eq('club_id', clubId).gte('session_date', ini).lte('session_date', fin);
        var ses = rse.data || []; D.mes.sesiones = ses.length;
        if (ses.length) {
            var ra = await supabaseClient.from('asistencia_sesiones').select('asistio, sueno, fatiga, estres').in('sesion_id', ses.map(function (s) { return s.id; }));
            var att = ra.data || [];
            if (att.length) {
                D.mes.asistencia = Math.round(att.filter(function (a) { return a.asistio; }).length / att.length * 100);
                var med = att.map(function (a) { var v = [a.sueno, a.fatiga, a.estres].filter(function (x) { return x !== null && x !== undefined; }); return v.length ? v.reduce(function (x, y) { return x + y; }, 0) / v.length : null; }).filter(function (x) { return x !== null; });
                if (med.length) D.mes.bienestar = med.reduce(function (x, y) { return x + y; }, 0) / med.length;
            }
        }
    } catch (e) { console.warn('Informe PDF · entrenamiento:', e); }

    // Cargas (ACWR) con los ultimos 35 dias
    D.cargas = null;
    try {
        var desde = dashAddDias(D.hoy, -35);
        var cg = await dashCargasMapa(clubId, desde, D.hoy);
        var opt = 0, aten = 0, riesgo = 0, agudaT = 0, n = 0;
        Object.keys(cg).forEach(function (jid) {
            var aguda = 0, t28 = 0;
            for (var i2 = 0; i2 < 28; i2++) { var v = cg[jid][dashAddDias(D.hoy, -i2)] || 0; t28 += v; if (i2 < 7) aguda += v; }
            if (t28 <= 0) return; n++; agudaT += aguda;
            if (dashHistDias(cg[jid], D.hoy) < 21) return;
            var acwr = aguda / (t28 / 4);
            if (acwr > 1.5) riesgo++; else if (acwr < 0.8 || acwr > 1.3) aten++; else opt++;
        });
        if (n > 0) D.cargas = { opt: opt, aten: aten, riesgo: riesgo, carga7: Math.round(agudaT / n) };
    } catch (e) { console.warn('Informe PDF · cargas:', e); }

    // Alertas de bienestar de la ultima sesion
    D.alertas = []; D.alertasFecha = null;
    try {
        var ru = await supabaseClient.from('training_sessions').select('id, session_date').eq('club_id', clubId).lte('session_date', D.hoy).order('session_date', { ascending: false }).limit(1).maybeSingle();
        if (ru.data) {
            D.alertasFecha = ru.data.session_date;
            var rw = await supabaseClient.from('asistencia_sesiones').select('jugador_id, sueno, fatiga, estres, estado_muscular').eq('sesion_id', ru.data.id);
            var aw = rw.data || [], idsW = aw.map(function (a) { return a.jugador_id; }).filter(function (x, i3, arr) { return arr.indexOf(x) === i3; }), nom = {};
            if (idsW.length) { var rn = await supabaseClient.from('players').select('id, name').in('id', idsW); (rn.data || []).forEach(function (j) { nom[j.id] = j.name; }); }
            aw.forEach(function (a) {
                var v = [a.sueno, a.fatiga, a.estres].filter(function (x) { return x !== null && x !== undefined; });
                var bien = v.length ? v.reduce(function (x, y) { return x + y; }, 0) / v.length : null;
                if (bien !== null && bien <= 5) D.alertas.push({ nombre: nom[a.jugador_id] || 'Jugador', tipo: 'Bienestar bajo', valor: bien.toFixed(1), grave: bien <= 3.5 });
                if (a.estado_muscular !== null && a.estado_muscular !== undefined && a.estado_muscular >= 6) D.alertas.push({ nombre: nom[a.jugador_id] || 'Jugador', tipo: 'Daño muscular', valor: String(a.estado_muscular), grave: a.estado_muscular >= 8 });
            });
        }
    } catch (e) { console.warn('Informe PDF · alertas:', e); }

    // Proximos cumpleaños
    D.cumples = [];
    try {
        var qc = supabaseClient.from('players').select('name, birth_date').eq('club_id', clubId).not('birth_date', 'is', null);
        var idsEq = await dashIdsJugadoresEquipo();
        if (idsEq) qc = qc.in('id', idsEq.length ? idsEq : ['00000000-0000-0000-0000-000000000000']);
        var rcu = await qc; var hoy0 = new Date(); hoy0.setHours(0, 0, 0, 0);
        (rcu.data || []).forEach(function (j) {
            var b = dashPdfFecha(j.birth_date), prox = new Date(hoy0.getFullYear(), b.getMonth(), b.getDate());
            if (prox < hoy0) prox = new Date(hoy0.getFullYear() + 1, b.getMonth(), b.getDate());
            D.cumples.push({ nombre: j.name, dias: Math.round((prox - hoy0) / 86400000), edad: prox.getFullYear() - b.getFullYear(), fecha: prox.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) });
        });
        D.cumples.sort(function (a, b) { return a.dias - b.dias; });
        D.cumples = D.cumples.slice(0, 3);
    } catch (e) { console.warn('Informe PDF · cumpleaños:', e); }
    return D;
}

// ---------- 2) Dibujar el folio ----------
function dashInformeDibujar(doc, D) {
    var C = DASH_PDF, W = 210, H = 297, M = 12, CW = W - M * 2;
    function fill(c) { doc.setFillColor(c[0], c[1], c[2]); }
    function stroke(c) { doc.setDrawColor(c[0], c[1], c[2]); }
    function font(sz, st, c) { doc.setFontSize(sz); doc.setFont('helvetica', st || 'normal'); if (c) doc.setTextColor(c[0], c[1], c[2]); }
    function cabe(t, maxW) { t = String(t === null || t === undefined ? '' : t); if (doc.getTextWidth(t) <= maxW) return t; while (t.length > 1 && doc.getTextWidth(t + '…') > maxW) t = t.slice(0, -1); return t.replace(/\s+$/, '') + '…'; }
    function espaciado(t, x, y, cs, opt) { doc.setCharSpace(cs); doc.text(t, x, y, opt || {}); doc.setCharSpace(0); }
    function titulo(t, x, y, w, extra) {
        font(7.5, 'bold', C.marca); espaciado(t.toUpperCase(), x, y, 0.45);
        var tw = doc.getTextWidth(t.toUpperCase()) + t.length * 0.45 + 3;
        stroke(C.linea); doc.setLineWidth(0.3); doc.line(x + tw, y - 1, x + w, y - 1);
        if (extra) { font(6.5, 'normal', C.suave); var ew = doc.getTextWidth(extra); fill(C.blanco); doc.rect(x + w - ew - 2, y - 3, ew + 2, 4, 'F'); doc.text(extra, x + w, y, { align: 'right' }); }
    }
    // Barra V/E/D proporcional
    function barraVED(x, y, w, h, v, e, d, conNumeros) {
        var t = v + e + d; if (!t) { fill(C.linea); doc.roundedRect(x, y, w, h, h / 2, h / 2, 'F'); return; }
        var r = Math.min(h / 2, 2.2);
        fill(C.linea); doc.roundedRect(x, y, w, h, r, r, 'F');
        var partes = [[v, C.v, 'V'], [e, C.e, 'E'], [d, C.d, 'D']].filter(function (p) { return p[0] > 0; });
        var gap = 0.6, util = w - gap * (partes.length - 1), cx = x;
        partes.forEach(function (p, i) {
            var pw = util * p[0] / t; fill(p[1]);
            if (partes.length === 1) doc.roundedRect(cx, y, pw, h, r, r, 'F');
            else if (i === 0) { doc.roundedRect(cx, y, pw, h, r, r, 'F'); doc.rect(cx + pw - Math.min(r, pw / 2), y, Math.min(r, pw / 2), h, 'F'); }
            else if (i === partes.length - 1) { doc.roundedRect(cx, y, pw, h, r, r, 'F'); doc.rect(cx, y, Math.min(r, pw / 2), h, 'F'); }
            else doc.rect(cx, y, pw, h, 'F');
            if (conNumeros && pw > 9) { font(h * 1.55, 'bold', C.blanco); doc.text(p[0] + ' ' + p[2], cx + pw / 2, y + h / 2 + h * 0.2, { align: 'center' }); }
            cx += pw + gap;
        });
    }
    function ved(lista) { var o = { pj: lista.length, v: 0, e: 0, d: 0, gf: 0, gc: 0 }; lista.forEach(function (p) { if (p.result === 'win') o.v++; else if (p.result === 'draw') o.e++; else o.d++; o.gf += p.team_goals || 0; o.gc += p.opponent_goals || 0; }); o.pts = o.v * 3 + o.e; return o; }
    function colorRes(r) { return r === 'win' ? C.v : (r === 'draw' ? C.e : C.d); }
    function letraRes(r) { return r === 'win' ? 'V' : (r === 'draw' ? 'E' : 'D'); }

    var jug = (D.partidos || []).filter(function (p) { return p.result; });
    var pend = (D.partidos || []).filter(function (p) { return !p.result && String(p.match_date) >= D.hoy; });
    var T = ved(jug);

    // ===== CABECERA =====
    var x0 = M;
    if (D.logo && D.logo.data) { try { var lh = 20, lw = lh * D.logo.w / D.logo.h; if (lw > 24) { lw = 24; lh = lw * D.logo.h / D.logo.w; } doc.addImage(D.logo.data, 'PNG', M, 9 + (20 - lh) / 2, lw, lh); x0 = M + lw + 5; } catch (e) { } }
    font(6.8, 'bold', C.marca); espaciado('INFORME DE SITUACIÓN DEL EQUIPO', x0, 14, 0.7);
    font(21, 'bold', C.ink); doc.text(cabe(String(D.club).toUpperCase(), W - M - x0 - 46), x0, 23);
    font(8.5, 'normal', C.gris); doc.text('Temporada ' + (D.temporada || '') + '  ·  ' + T.pj + ' partido' + (T.pj === 1 ? '' : 's') + ' jugado' + (T.pj === 1 ? '' : 's'), x0, 28.6);
    var fh = dashPdfFecha(D.hoy);
    font(21, 'bold', C.ink); doc.text(String(fh.getDate()), W - M, 23, { align: 'right' });
    var wd = doc.getTextWidth(String(fh.getDate()));
    font(7.5, 'bold', C.marca); doc.text(fh.toLocaleDateString('es-ES', { month: 'long' }).toUpperCase(), W - M - wd - 2, 18.6, { align: 'right' });
    font(7.5, 'normal', C.gris); doc.text(String(fh.getFullYear()), W - M - wd - 2, 22.6, { align: 'right' });
    font(7, 'normal', C.suave); doc.text(fh.toLocaleDateString('es-ES', { weekday: 'long' }), W - M, 28.6, { align: 'right' });
    fill(C.ink); doc.rect(M, 32.5, CW, 0.9, 'F'); fill(C.marca); doc.rect(M, 32.5, 34, 0.9, 'F');

    // ===== BALANCE =====
    var y = 40;
    var pct = T.pj ? Math.round(T.v / T.pj * 100) : 0;
    font(46, 'bold', C.ink); doc.text(String(pct), M - 0.8, y + 16.5);
    var wp = doc.getTextWidth(String(pct));
    font(18, 'bold', C.suave); doc.text('%', M + wp, y + 16.5);
    font(6.8, 'bold', C.gris); espaciado('DE VICTORIAS', M, y + 22, 0.5);
    var bx = M + 50, bw = CW - 50;
    barraVED(bx, y + 1.5, bw, 8.5, T.v, T.e, T.d, true);
    var dif = T.gf - T.gc;
    var cifras = [[String(T.pj), 'JUGADOS', C.ink], [String(T.gf), 'A FAVOR', C.ink], [String(T.gc), 'EN CONTRA', C.ink], [(dif >= 0 ? '+' : '') + dif, 'DIFERENCIA', dif >= 0 ? C.v : C.d], [T.pj ? (T.gf / T.pj).toFixed(1).replace('.', ',') : '-', 'GOLES/PARTIDO', C.ink]];
    var cwz = (bw - 40) / cifras.length;
    cifras.forEach(function (s, i) {
        var cx = bx + i * cwz;
        if (i) { stroke(C.linea); doc.setLineWidth(0.25); doc.line(cx - 2.5, y + 13.5, cx - 2.5, y + 22.5); }
        font(15, 'bold', s[2]); doc.text(s[0], cx, y + 19);
        font(5.6, 'bold', C.suave); espaciado(s[1], cx, y + 22.6, 0.25);
    });
    // Racha
    var racha = jug.slice(-5), rx = W - M - 5 * 6.8 + 1;
    font(5.6, 'bold', C.suave); espaciado('ÚLTIMOS 5', rx, y + 22.6, 0.25);
    racha.forEach(function (p, i) { fill(colorRes(p.result)); doc.roundedRect(rx + i * 6.8, y + 13.2, 5.8, 5.8, 1.3, 1.3, 'F'); font(8, 'bold', C.blanco); doc.text(letraRes(p.result), rx + i * 6.8 + 2.9, y + 17.25, { align: 'center' }); });
    if (!racha.length) { font(7, 'normal', C.suave); doc.text('Sin partidos', rx, y + 17.5); }

    // ===== PARTIDO A PARTIDO =====
    y = 71;
    titulo('La temporada, partido a partido', M, y, CW, 'Barra = diferencia de goles  ·  punto lleno = en casa, hueco = fuera');
    var n = jug.length, top = y + 5, base = top + 16, maxH = 13.5;
    fill(C.fondo); doc.roundedRect(M, top - 1.5, CW, 40, 2, 2, 'F');
    if (!n) { font(8, 'normal', C.suave); doc.text('Todavía no hay partidos jugados en esta temporada', W / 2, base + 2, { align: 'center' }); }
    else {
        var colW = Math.min(9.5, (CW - 8) / n), gx = M + 4 + ((CW - 8) - colW * n) / 2;
        var maxDif = 1; jug.forEach(function (p) { maxDif = Math.max(maxDif, Math.abs((p.team_goals || 0) - (p.opponent_goals || 0))); });
        stroke(C.suave); doc.setLineWidth(0.25); doc.line(M + 3, base, W - M - 3, base);
        var acum = 0, pts = [];
        jug.forEach(function (p, i) {
            var cx = gx + i * colW + colW / 2, df = (p.team_goals || 0) - (p.opponent_goals || 0), bwid = Math.max(1.6, Math.min(5.2, colW - 1.6)), col = colorRes(p.result);
            fill(col);
            if (df === 0) doc.roundedRect(cx - bwid / 2, base - 0.9, bwid, 1.8, 0.5, 0.5, 'F');
            else { var bh = Math.max(2.2, maxH * Math.abs(df) / maxDif); doc.roundedRect(cx - bwid / 2, df > 0 ? base - bh : base, bwid, bh, 0.7, 0.7, 'F'); }
            if (colW >= 4.2) {
                var bh2 = df === 0 ? 0.9 : Math.max(2.2, maxH * Math.abs(df) / maxDif);
                font(Math.min(5.6, colW * 0.95), 'bold', C.txt); doc.text((p.team_goals || 0) + '-' + (p.opponent_goals || 0), cx, df >= 0 ? base - bh2 - 0.9 : base + bh2 + 2.6, { align: 'center' });
            }
            // rival y casa/fuera
            var yy = base + maxH + 3.6;
            if (colW >= 4.6) { font(Math.min(5.2, colW * 0.82), 'bold', C.gris); doc.text(dashPdfAbrev(p.opponent), cx, yy, { align: 'center' }); }
            if (p.home_away === 'home') { fill(C.ink); doc.circle(cx, yy + 2.2, 0.75, 'F'); } else { stroke(C.gris); doc.setLineWidth(0.25); fill(C.fondo); doc.circle(cx, yy + 2.2, 0.75, 'FD'); }
        });
    }

    // ===== DOS COLUMNAS =====
    y = 119; var colA = M, wA = 92, colB = M + wA + 6, wB = CW - wA - 6;
    // --- Ultimos resultados ---
    titulo('Últimos resultados', colA, y, wA);
    var ult = jug.slice(-5).reverse(), ry = y + 4.2;
    if (!ult.length) { font(7.5, 'normal', C.suave); doc.text('Sin partidos jugados', colA, ry + 4); }
    ult.forEach(function (p, i) {
        var yy = ry + i * 7.4;
        if (i) { stroke(C.linea); doc.setLineWidth(0.2); doc.line(colA, yy - 0.9, colA + wA, yy - 0.9); }
        fill(colorRes(p.result)); doc.roundedRect(colA, yy, 5.4, 5.4, 1.2, 1.2, 'F'); font(7.5, 'bold', C.blanco); doc.text(letraRes(p.result), colA + 2.7, yy + 3.85, { align: 'center' });
        font(8.6, 'bold', C.ink); doc.text(cabe(p.opponent || '-', wA - 44), colA + 8, yy + 2.9);
        font(5.8, 'normal', C.suave); doc.text(cabe((p.home_away === 'home' ? 'En casa' : 'Fuera') + (p.competition ? '  ·  ' + p.competition : '') + (p.round ? '  ·  ' + p.round : ''), wA - 44), colA + 8, yy + 5.6);
        font(11, 'bold', C.ink); doc.text((p.team_goals || 0) + ' - ' + (p.opponent_goals || 0), colA + wA - 16, yy + 4.1, { align: 'right' });
        font(6.2, 'normal', C.gris); doc.text(dashPdfFecha(p.match_date).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }).replace('.', ''), colA + wA, yy + 3.9, { align: 'right' });
    });
    // --- Proximos partidos ---
    var py = y + 44.5;
    titulo('Próximos partidos', colA, py, wA);
    var prox = pend.slice(0, 3);
    if (!prox.length) { font(7.5, 'normal', C.suave); doc.text('No hay partidos pendientes', colA, py + 8); }
    prox.forEach(function (p, i) {
        var yy = py + 4 + i * 8.6, f = dashPdfFecha(p.match_date);
        fill(i === 0 ? C.marca : C.fondo); doc.roundedRect(colA, yy, 11, 7.4, 1.4, 1.4, 'F');
        font(9.5, 'bold', i === 0 ? C.blanco : C.ink); doc.text(String(f.getDate()), colA + 5.5, yy + 4.1, { align: 'center' });
        font(4.6, 'bold', i === 0 ? [200, 196, 235] : C.gris); doc.text(f.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '').toUpperCase(), colA + 5.5, yy + 6.5, { align: 'center' });
        font(8.6, 'bold', C.ink); doc.text(cabe((p.home_away === 'home' ? 'vs ' : '@ ') + (p.opponent || '-'), wA - 32), colA + 14, yy + 3.4);
        font(5.8, 'normal', C.suave); doc.text(cabe((p.home_away === 'home' ? 'En casa' : 'Fuera') + (p.competition ? '  ·  ' + p.competition : '') + (p.round ? '  ·  ' + p.round : ''), wA - 32), colA + 14, yy + 6.2);
        font(8, 'bold', C.gris); doc.text(p.kick_off_time ? String(p.kick_off_time).slice(0, 5) : '', colA + wA, yy + 3.4, { align: 'right' });
        font(5.8, 'normal', C.suave); doc.text(f.toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', ''), colA + wA, yy + 6.2, { align: 'right' });
    });

    // --- Por competicion ---
    titulo('Por competición', colB, y, wB);
    var porC = {}; jug.forEach(function (p) { var k = p.competition || 'Sin clasificar'; (porC[k] || (porC[k] = [])).push(p); });
    var comps = Object.keys(porC).sort(function (a, b) { return porC[b].length - porC[a].length; }).slice(0, 4);
    var cy = y + 4.6;
    if (!comps.length) { font(7.5, 'normal', C.suave); doc.text('Sin datos', colB, cy + 3); }
    comps.forEach(function (k, i) {
        var r = ved(porC[k]), yy = cy + i * 8.3;
        font(7.4, 'bold', C.ink); doc.text(cabe(k, wB - 30), colB, yy + 2.4);
        font(6.2, 'normal', C.gris); doc.text(r.pj + ' PJ  ·  ' + r.gf + '-' + r.gc, colB + wB, yy + 2.4, { align: 'right' });
        barraVED(colB, yy + 3.7, wB - 15, 2.6, r.v, r.e, r.d, false);
        font(6.4, 'bold', C.txt); doc.text(r.v + 'V ' + r.e + 'E ' + r.d + 'D', colB + wB, yy + 6, { align: 'right' });
    });
    // --- Casa / fuera ---
    var hy = y + 4.6 + Math.max(1, comps.length) * 8.3 + 4.4;
    titulo('En casa y fuera', colB, hy, wB);
    [['En casa', 'home'], ['Fuera', 'away']].forEach(function (d, i) {
        var r = ved(jug.filter(function (p) { return (p.home_away === 'home') === (d[1] === 'home'); })), yy = hy + 4 + i * 7.2;
        font(7.4, 'bold', C.ink); doc.text(d[0], colB, yy + 3.1);
        barraVED(colB + 15, yy + 0.4, wB - 50, 3.6, r.v, r.e, r.d, false);
        font(6.4, 'bold', C.txt); doc.text(r.v + 'V ' + r.e + 'E ' + r.d + 'D', colB + wB - 15.5, yy + 3.2, { align: 'right' });
        font(6.2, 'normal', C.gris); doc.text(r.gf + '-' + r.gc, colB + wB, yy + 3.2, { align: 'right' });
    });

    // --- Datos clave ---
    var dk = hy + 4 + 2 * 7.2 + 4.6;
    titulo('Datos clave', colB, dk, wB);
    var pc = jug.filter(function (p) { return (p.opponent_goals || 0) === 0; }).length, marca = jug.filter(function (p) { return (p.team_goals || 0) > 0; }).length;
    var inv = 0; for (var q = jug.length - 1; q >= 0 && jug[q].result !== 'loss'; q--) inv++;
    var mejor = null; jug.forEach(function (p) { var df = (p.team_goals || 0) - (p.opponent_goals || 0); if (df > 0 && (!mejor || df > mejor.df || (df === mejor.df && (p.team_goals || 0) > (mejor.p.team_goals || 0)))) mejor = { df: df, p: p }; });
    var claves = [[String(pc), 'PORTERÍAS A CERO'], [String(marca), 'PARTIDOS MARCANDO'], [String(inv), 'SEGUIDOS SIN PERDER'], [mejor ? (mejor.p.team_goals || 0) + '-' + (mejor.p.opponent_goals || 0) : '-', mejor ? 'MAYOR VICTORIA · ' + dashPdfAbrev(mejor.p.opponent) : 'MAYOR VICTORIA']];
    var kw = wB / 4;
    claves.forEach(function (s, i) { var x = colB + i * kw; if (i) { stroke(C.linea); doc.setLineWidth(0.25); doc.line(x - 1.6, dk + 3.6, x - 1.6, dk + 14.5); } font(13, 'bold', C.ink); doc.text(s[0], x, dk + 9.6); font(4.4, 'bold', C.suave); var ls = doc.splitTextToSize(s[1], kw - 2.5); doc.text(ls.slice(0, 2), x, dk + 12.6); });

    // ===== DESTACADOS =====
    y = 198; titulo('Jugadores destacados', M, y, CW);
    var dest = D.destacados || [];
    if (!dest.length) { font(7.5, 'normal', C.suave); doc.text('Sin estadísticas de jugadores en esta temporada', M, y + 9); }
    var nd = Math.max(3, Math.min(4, dest.length)), dw = (CW - (nd - 1) * 4) / nd;
    dest.slice(0, 4).forEach(function (p, i) {
        var x = M + i * (dw + 4), yy = y + 4;
        stroke(C.linea); doc.setLineWidth(0.3); fill(C.blanco); doc.roundedRect(x, yy, dw, 21, 2, 2, 'FD');
        fill(p.color); doc.roundedRect(x, yy, dw, 1.3, 0.6, 0.6, 'F');
        var ok = false;
        if (p.foto && p.foto.data) { try { doc.addImage(p.foto.data, 'PNG', x + 3, yy + 4.6, 13, 13); ok = true; } catch (e) { } }
        if (!ok) { fill(C.fondo); doc.circle(x + 9.5, yy + 11.1, 6.5, 'F'); font(11, 'bold', C.suave); doc.text(String(p.nombre || '?').charAt(0).toUpperCase(), x + 9.5, yy + 13, { align: 'center' }); }
        stroke(p.color); doc.setLineWidth(0.5); doc.circle(x + 9.5, yy + 11.1, 6.5, 'S');
        font(5.4, 'bold', p.color); espaciado(p.etiqueta.toUpperCase(), x + 19, yy + 6.2, 0.25);
        font(8.2, 'bold', C.ink); doc.text(cabe(String(p.nombre || '').split(' ').slice(-1)[0].toUpperCase(), dw - 21), x + 19, yy + 10.6);
        font(15, 'bold', C.ink); var vt = String(p.valor); doc.text(vt, x + 19, yy + 17.6);
        var vw = doc.getTextWidth(vt); font(6.2, 'normal', C.gris); doc.text(p.unidad, x + 19 + vw + 1.2, yy + 17.6);
    });

    // ===== TRES COLUMNAS =====
    y = 231; var w3 = (CW - 12) / 3, c1 = M, c2 = M + w3 + 6, c3 = M + (w3 + 6) * 2;
    // --- Plantilla ---
    var pl = D.plantilla || { disp: 0, bajas: [] }, les = pl.bajas.filter(function (b) { return b.tipo === 'injured'; }), san = pl.bajas.filter(function (b) { return b.tipo === 'suspended'; });
    titulo('Plantilla', c1, y, w3);
    font(26, 'bold', C.v); doc.text(String(pl.disp), c1 - 0.4, y + 13);
    var wdp = doc.getTextWidth(String(pl.disp));
    font(7, 'bold', C.txt); doc.text('disponibles', c1 + wdp + 1.5, y + 9.4);
    font(6.2, 'normal', C.gris); doc.text(les.length + ' lesionado' + (les.length === 1 ? '' : 's') + '  ·  ' + san.length + ' sancionado' + (san.length === 1 ? '' : 's'), c1 + wdp + 1.5, y + 13);
    var by = y + 18.5;
    if (!pl.bajas.length) { font(7, 'normal', C.suave); doc.text('Sin lesionados ni sancionados', c1, by + 1); }
    pl.bajas.slice(0, 7).forEach(function (b, i) {
        var yy = by + i * 5, col = b.tipo === 'injured' ? C.d : C.e;
        fill(col); doc.roundedRect(c1, yy - 2.5, 1.3, 3.4, 0.5, 0.5, 'F');
        font(7.2, 'bold', C.ink); doc.text(cabe(b.nombre, w3 - 20), c1 + 3, yy);
        font(5.8, 'bold', col); doc.text(b.tipo === 'injured' ? 'LESIÓN' : 'SANCIÓN', c1 + w3, yy, { align: 'right' });
    });
    if (pl.bajas.length > 7) { font(6, 'normal', C.suave); doc.text('y ' + (pl.bajas.length - 7) + ' más', c1 + 3, by + 35); }

    // --- Entrenamiento y cargas ---
    var mes = D.mes || {};
    titulo('Entrenamiento · ' + (mes.nombre || 'mes'), c2, y, w3);
    var tri = [[String(mes.sesiones || 0), 'SESIONES'], [mes.asistencia === null || mes.asistencia === undefined ? '-' : mes.asistencia + '%', 'ASISTENCIA'], [mes.bienestar === null || mes.bienestar === undefined ? '-' : mes.bienestar.toFixed(1).replace('.', ','), 'BIENESTAR']];
    tri.forEach(function (s, i) { var x = c2 + i * (w3 / 3); if (i) { stroke(C.linea); doc.setLineWidth(0.25); doc.line(x - 1.8, y + 4.5, x - 1.8, y + 14); } font(14, 'bold', C.ink); doc.text(s[0], x, y + 10.4); font(5.2, 'bold', C.suave); espaciado(s[1], x, y + 13.8, 0.2); });
    var ky = y + 21.5;
    titulo('Cargas (ACWR)', c2, ky, w3);
    if (!D.cargas) { font(7, 'normal', C.suave); doc.text('Aún sin registros de RPE', c2, ky + 6.5); }
    else {
        var cz = [[D.cargas.opt, 'óptimo', C.v], [D.cargas.aten, 'atención', C.e], [D.cargas.riesgo, 'riesgo', C.d]], tt = cz[0][0] + cz[1][0] + cz[2][0], xx = c2, gp = 0.6, ut = w3 - gp * 2;
        cz.forEach(function (z) {
            var zw = Math.max(tt ? ut * z[0] / tt : ut / 3, 0); if (z[0] > 0) { fill(z[2]); doc.rect(xx, ky + 3.6, zw, 2.6, 'F'); xx += zw + gp; }
        });
        cz.forEach(function (z, i) { var x = c2 + i * (w3 / 3); font(11, 'bold', z[2]); doc.text(String(z[0]), x, ky + 12); var nw = doc.getTextWidth(String(z[0])); font(6, 'normal', C.gris); doc.text(z[1], x + nw + 1, ky + 12); });
        font(6.4, 'normal', C.gris); doc.text('Carga media 7 días:', c2, ky + 17.2); var lw2 = doc.getTextWidth('Carga media 7 días: ');
        font(7.2, 'bold', C.ink); doc.text(D.cargas.carga7 + ' UA por jugador', c2 + lw2, ky + 17.2);
    }

    // --- Bienestar y cumpleaños ---
    titulo('Alertas de bienestar', c3, y, w3, D.alertasFecha ? 'sesión ' + dashPdfFecha(D.alertasFecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }).replace('.', '') : '');
    var al = D.alertas || [], ay = y + 6.2;
    if (!al.length) { fill([220, 252, 231]); doc.roundedRect(c3, y + 3.4, w3, 7.4, 1.5, 1.5, 'F'); font(7, 'bold', [21, 128, 61]); doc.text('Equipo en buenas condiciones', c3 + 3, y + 8.1); }
    al.slice(0, 5).forEach(function (a, i) {
        var yy = ay + i * 4.9, col = a.grave ? C.d : C.e;
        fill(col); doc.roundedRect(c3, yy - 2.5, 1.3, 3.4, 0.5, 0.5, 'F');
        font(7, 'bold', C.ink); doc.text(cabe(a.nombre, w3 - 31), c3 + 3, yy);
        font(5.8, 'normal', C.gris); doc.text(a.tipo, c3 + w3 - 8, yy, { align: 'right' });
        font(7.4, 'bold', col); doc.text(String(a.valor).replace('.', ','), c3 + w3, yy, { align: 'right' });
    });
    if (al.length > 5) { font(5.8, 'normal', C.suave); doc.text('y ' + (al.length - 5) + ' alerta' + (al.length - 5 === 1 ? '' : 's') + ' más', c3 + 3, ay + 5 * 4.9 - 0.4); }
    var uy = y + 34.5;
    titulo('Próximos cumpleaños', c3, uy, w3);
    var cu = D.cumples || [];
    if (!cu.length) { font(7, 'normal', C.suave); doc.text('Sin fechas de nacimiento', c3, uy + 6); }
    cu.slice(0, 3).forEach(function (c, i) {
        var yy = uy + 5.6 + i * 4.6;
        font(7, 'bold', C.ink); doc.text(cabe(c.nombre, w3 - 28), c3, yy);
        font(6, 'normal', C.gris); doc.text(c.fecha + '  ·  ' + c.edad + ' años', c3 + w3, yy, { align: 'right' });
    });

    // ===== PIE =====
    stroke(C.linea); doc.setLineWidth(0.3); doc.line(M, H - 11.5, W - M, H - 11.5);
    font(6.2, 'normal', C.suave); doc.text('Documento interno del cuerpo técnico  ·  ' + D.club, M, H - 7.6);
    doc.text('TopLiderCoach HUB', W - M, H - 7.6, { align: 'right' });
}

// ---------- 3) Generar y descargar ----------
async function dashInformePDF() {
    var b = document.getElementById('dash-btn-informe'), txt = b ? b.innerHTML : '';
    try {
        if (b) { b.disabled = true; b.style.opacity = '.6'; b.textContent = 'Generando...'; }
        var D = await dashInformeDatos();
        var doc = new jspdf.jsPDF('p', 'mm', 'a4');
        dashInformeDibujar(doc, D);
        doc.save('Informe_' + String(D.club).replace(/[^A-Za-z0-9]+/g, '_') + '_' + D.hoy + '.pdf');
        showToast('Informe generado', 'success');
    } catch (e) {
        console.error('Informe PDF del dashboard:', e);
        showToast('Error al generar el informe: ' + e.message, 'error');
    } finally {
        if (b) { b.disabled = false; b.style.opacity = '1'; b.innerHTML = txt; }
    }
}
// Boton junto al selector de temporada
function dashInformeBoton() {
    if (document.getElementById('dash-btn-informe')) return;
    var sel = document.getElementById('dashboard-temporada');
    var b = document.createElement('button');
    b.id = 'dash-btn-informe'; b.type = 'button'; b.title = 'Descargar el informe del equipo en PDF para imprimir';
    b.onclick = dashInformePDF;
    b.style.cssText = 'display:inline-flex;align-items:center;gap:7px;margin-left:10px;padding:8px 14px;background:#26215C;color:#fff;border:none;border-radius:9px;font-size:13px;font-weight:700;cursor:pointer;vertical-align:middle;white-space:nowrap;box-shadow:0 2px 8px rgba(38,33,92,.25)';
    b.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>Informe PDF';
    if (sel && sel.parentElement) sel.insertAdjacentElement('afterend', b);
    else { var m = document.getElementById('modulo-dashboard'); if (m) { b.style.margin = '0 0 12px'; m.insertBefore(b, m.firstChild); } }
}
const _cargarDashboardConInforme = cargarDashboard;
cargarDashboard = async function () { dashInformeBoton(); await _cargarDashboardConInforme(); };
