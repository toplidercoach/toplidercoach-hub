// ========== PLANPARTIDO.JS - TopLiderCoach HUB ==========
var pp = {planActual:null,partidoActual:null,rivalActual:null,jugadorEditIdx:-1,semana:{dias:[],sesiones:[],microciclo:null},objEditIdx:-1,plantilla:[],abpEditIdx:-1};
var PP_POSICIONES = ['Portero','Lateral Dcho.','Lateral Izdo.','Central','Central Dcho.','Central Izdo.','LT Dcho.','LT Izdo.','Mediocentro','MCD','MCO','Mediapunta','Interior','Ext Dcho.','Ext Izdo.','Delantero','2º Punta'];
var PP_LINEAS = {porteros:{label:'Porteros',color:'#22c55e',posiciones:['Portero']},defensas:{label:'Línea defensiva',color:'#3b82f6',posiciones:['Lateral Dcho.','Lateral Izdo.','Central','Central Dcho.','Central Izdo.','LT Dcho.','LT Izdo.']},medios:{label:'Línea medio campo',color:'#f59e0b',posiciones:['Mediocentro','MCD','MCO','Mediapunta','Interior']},delanteros:{label:'Línea delanteros',color:'#ef4444',posiciones:['Ext Dcho.','Ext Izdo.','Delantero','2º Punta']}};
var PP_FASES_DEFAULT = ['Fase ofensiva: saque portero','Fase ofensiva: inicios de juego','Fase ofensiva: ataque posicional','Fase ofensiva: fase de finalización','Transición ataque - defensa','Fase defensiva: saque portero rival','Fase defensiva: presión alta','Fase defensiva: bloque medio','Fase defensiva: bloque bajo','Fase defensiva: defensa posicional','Transición defensa - ataque','Otros aspectos a tener en cuenta'].map(function(t,i){return{id:'f'+i,title:t,notes:'',media:[]}});
var PP_ORIENTACIONES = ['Descanso','Introduccion Aerobica','Fuerza','Resistencia','Velocidad','Activacion','Tactica','Recuperacion'];
var PP_CONTENIDOS = [
    {id:'indoor_pre',label:'Indoor / Pre sesión',color:'#f97316'},
    {id:'activador',label:'Activador Campo',color:'#eab308'},
    {id:'principales',label:'Principales Campo',color:'#22c55e'},
    {id:'post',label:'Post Sesión',color:'#3b82f6'}
];
var PP_MAX_MEDIA_POR_FASE = 8;
var _ppJugadorMedia = [];
var _ppJugadorPhoto = '';
var _ppAbpForm = null;
var _ppObjEjercicios = [];

var PP_OUR_SECTIONS = [
    {type:'title',label:'SISTEMA DE JUEGO',color:'#ec4899'},
    {id:'sys_inicial',title:'Sistema inicial',color:'#ec4899'},
    {id:'sys_variantes',title:'Variantes de sistema / Plan B',color:'#ec4899'},
    {type:'title',label:'ASPECTOS OFENSIVOS',color:'#22c55e'},
    {id:'of_reinicios',title:'Reinicios del juego desde portero',color:'#22c55e'},
    {id:'of_construccion',title:'Construcción del juego',color:'#22c55e'},
    {id:'of_posesion',title:'Posesión zona intermedia',color:'#22c55e'},
    {id:'of_finalizacion',title:'Juego en zona de finalización',color:'#22c55e'},
    {type:'title',label:'ASPECTOS DEFENSIVOS',color:'#3b82f6'},
    {id:'df_reinicios',title:'Presión a reinicios del juego',color:'#3b82f6'},
    {id:'df_presion',title:'Presión alta',color:'#3b82f6'},
    {id:'df_medio',title:'Bloque medio',color:'#3b82f6'},
    {id:'df_bajo',title:'Bloque bajo',color:'#3b82f6'},
    {type:'title',label:'TRANSICIONES',color:'#f59e0b'},
    {id:'tr_of_df',title:'Transición ofensivo a defensivo',color:'#f59e0b'},
    {id:'tr_df_of',title:'Transición defensivo a ofensivo',color:'#f59e0b'},
    {type:'title',label:'CONSIGNAS',color:'#a855f7'},
    {id:'consignas',title:'Consignas principales / Resumen',color:'#a855f7'}
];

// === CONFRONTACION: fase del rival <-> apartado del plan propio ===
var PP_PAIR_DEFAULT = [
    {re:/ofensiva.*saque/i, id:'df_reinicios'},
    {re:/ofensiva.*inicio/i, id:'df_presion'},
    {re:/ofensiva.*posicional/i, id:'df_medio'},
    {re:/ofensiva.*finaliz/i, id:'df_bajo'},
    {re:/transici.*ataque.*defensa/i, id:'tr_df_of'},
    {re:/defensiva.*saque/i, id:'of_reinicios'},
    {re:/defensiva.*presi/i, id:'of_construccion'},
    {re:/defensiva.*bloque medio/i, id:'of_posesion'},
    {re:/defensiva.*(bloque bajo|posicional)/i, id:'of_finalizacion'},
    {re:/transici.*defensa.*ataque/i, id:'tr_of_df'},
    {re:/otros/i, id:'consignas'}
];
function ppPairDe(fase){
    if(fase.pair==='none')return null;
    if(fase.pair)return fase.pair;
    for(var i=0;i<PP_PAIR_DEFAULT.length;i++){if(PP_PAIR_DEFAULT[i].re.test(fase.title||''))return PP_PAIR_DEFAULT[i].id}
    return null;
}
function ppSeccionPropia(id){for(var i=0;i<PP_OUR_SECTIONS.length;i++){if(PP_OUR_SECTIONS[i].id===id)return PP_OUR_SECTIONS[i]}return null}
function ppMediaMini(media,soloLectura){
    if(!media||!media.length)return '';
    var h='<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">';
    media.forEach(function(m){
        if(m.type==='image'&&m.url)h+='<img src="'+ppEsc(m.url)+'" title="'+ppEsc(m.title||'')+'" onclick="ppMostrarVisor(this.src)" style="width:72px;height:50px;object-fit:cover;border-radius:4px;border:1px solid #334155;cursor:pointer">';
        else if(m.url)h+='<a href="'+m.url+'" target="_blank" style="display:inline-flex;align-items:center;justify-content:center;width:72px;height:50px;background:#0f172a;border:1px solid #334155;border-radius:4px;color:#94a3b8;font-size:18px;text-decoration:none" title="'+ppEsc(m.title||'Video')+'">🎬</a>';
    });
    return h+'</div>';
}
function ppRenderConfront(){
    var fases=ppGetFases();var our=ppGetOurPhases();
    var ta='width:100%;padding:8px 10px;background:#0f172a;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px;resize:vertical;font-family:inherit';
    var h='<div style="background:#0f172a;border:1px solid #1e3a5f;border-radius:12px;padding:20px"><h3 style="margin:0 0 6px;color:#e2e8f0;font-size:16px">⚔️ Confrontación: ellos vs nosotros</h3><p style="margin:0 0 16px;font-size:12px;color:#64748b">Cada fase del rival frente a nuestra respuesta. Se edita aquí mismo y se guarda en las pestañas Fases y Plan Táctico. Cambia la pareja con el desplegable de cada fila.</p>';
    h+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:8px"><div style="font-size:12px;font-weight:700;color:#f87171;text-transform:uppercase;letter-spacing:.5px">🔴 Rival: '+ppEsc((pp.partidoActual&&pp.partidoActual.opponent)||'')+'</div><div style="font-size:12px;font-weight:700;color:#4ade80;text-transform:uppercase;letter-spacing:.5px">🟢 Nosotros</div></div>';
    var usadas={};
    fases.forEach(function(f,i){
        var pid=ppPairDe(f);var sec=pid?ppSeccionPropia(pid):null;if(sec)usadas[sec.id]=true;
        var od=sec?(our[sec.id]||{notes:'',media:[]}):null;
        var sel='<select onchange="ppGuardarPair('+i+',this.value)" style="background:#0f172a;border:1px solid #334155;color:#94a3b8;border-radius:6px;font-size:11px;padding:3px 6px;max-width:100%"><option value="none"'+(!sec?' selected':'')+'>— Sin pareja —</option>';
        PP_OUR_SECTIONS.forEach(function(s){if(s.type==='title'){sel+='<optgroup label="'+ppEsc(s.label)+'">';return}sel+='<option value="'+s.id+'"'+(sec&&sec.id===s.id?' selected':'')+'>'+ppEsc(s.title)+'</option>'});
        sel+='</select>';
        h+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;align-items:stretch">';
        h+='<div style="background:#1e293b;border-left:4px solid #ef4444;border-radius:0 8px 8px 0;padding:12px"><div style="font-size:13px;font-weight:600;color:#e2e8f0;margin-bottom:8px">'+ppEsc(f.title)+'</div><textarea rows="4" placeholder="Que hace el rival..." onchange="ppGuardarFase('+i+',this.value)" style="'+ta+'">'+ppEsc(f.notes)+'</textarea>'+ppMediaMini(f.media)+'</div>';
        if(sec)h+='<div style="background:#1e293b;border-left:4px solid #22c55e;border-radius:0 8px 8px 0;padding:12px"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px"><div style="font-size:13px;font-weight:600;color:#e2e8f0">'+ppEsc(sec.title)+'</div>'+sel+'</div><textarea rows="4" placeholder="Que hacemos nosotros..." onchange="ppGuardarOurFase(\''+sec.id+'\',this.value)" style="'+ta+'">'+ppEsc(od.notes)+'</textarea>'+ppMediaMini(od.media)+'</div>';
        else h+='<div style="background:#0f172a;border:1px dashed #334155;border-radius:8px;padding:12px;display:flex;flex-direction:column;justify-content:center;gap:8px"><div style="font-size:12px;color:#64748b;text-align:center">Sin respuesta emparejada</div>'+sel+'</div>';
        h+='</div>';
    });
    var sueltas=PP_OUR_SECTIONS.filter(function(s){return !s.type&&!usadas[s.id]&&our[s.id]&&our[s.id].notes});
    if(sueltas.length){
        h+='<div style="margin-top:16px;font-size:12px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:.5px">Apartados propios sin fase rival enfrente</div>';
        sueltas.forEach(function(s){h+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:8px"><div></div><div style="background:#1e293b;border-left:4px solid #22c55e;border-radius:0 8px 8px 0;padding:12px"><div style="font-size:13px;font-weight:600;color:#e2e8f0;margin-bottom:8px">'+ppEsc(s.title)+'</div><textarea rows="3" onchange="ppGuardarOurFase(\''+s.id+'\',this.value)" style="'+ta+'">'+ppEsc(our[s.id].notes)+'</textarea></div></div>'});
    }
    return h+'</div>';
}
async function ppGuardarPair(i,secId){var f=ppGetFases();f[i].pair=secId||'none';if(await ppGuardarFasesArray(f))ppMostrarTab('confront')}

var PP_ABP_ROLES_OF = ['remate','ejecuta','rechace','atras','en_corto'];
var PP_ABP_ROLES_OF_LABELS = {remate:'Remate',ejecuta:'Ejecuta',rechace:'Rechace',atras:'Atras',en_corto:'En corto'};
var PP_ABP_ROLES_DF = ['palo','corta','al_saque','zona','rechace','arriba'];
var PP_ABP_ROLES_DF_LABELS = {palo:'Palo',corta:'Corta',al_saque:'Al saque',zona:'Zona',rechace:'Rechace',arriba:'Arriba'};

// === UTILIDADES ===
// Nombre corto: el primer apellido (antes salia el segundo)
function ppNombreCorto(n){var p=String(n||'?').trim().split(/\s+/);return p.length>=3?p[p.length-2]:p[p.length-1]}
// El plan de un partido no se crea en la base al elegirlo: se crea la primera vez que se guarda algo.
// Todos los guardados pasan por aqui antes de escribir.
var ppPlanCreando=null;
async function ppPlanReal(){
    var pl=pp.planActual;
    if(pl&&pl._pendiente){
        if(!ppPlanCreando)ppPlanCreando=(async function(){
            var r=await supabaseClient.from('match_plans').insert({club_id:pl.club_id,season_id:pl.season_id,match_id:pl.match_id,status:'draft'}).select().single();
            if(r.error&&r.error.code==='23505'){r=await supabaseClient.from('match_plans').select('*').eq('match_id',pl.match_id).single()}
            if(r.error)throw r.error;
            pl.id=r.data.id;pl.created_at=r.data.created_at;pl.updated_at=r.data.updated_at;delete pl._pendiente;
        })();
        try{await ppPlanCreando}finally{ppPlanCreando=null}
    }
    return supabaseClient;
}
function ppEsc(s){if(!s)return '';return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
function ppSelectFormacion(id,val,onch){var fs=['1-4-3-3','1-4-4-2','1-4-2-3-1','1-4-1-4-1','1-3-5-2','1-3-4-3','1-5-3-2','1-5-4-1','1-4-5-1','1-4-4-1-1'];var h='<select id="'+id+'" onchange="'+onch+'" style="width:100%;max-width:300px;padding:8px 12px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:14px"><option value="">Seleccionar...</option>';fs.forEach(function(f){h+='<option value="'+f+'"'+(val===f?' selected':'')+'>'+f+'</option>'});return h+'</select>'}
function ppComprimirImagen(file,maxW){return new Promise(function(resolve,reject){var img=new Image();img.onload=function(){var w=img.width,h=img.height;if(w>maxW){h=Math.round(h*(maxW/w));w=maxW}var c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(img,0,0,w,h);resolve(c.toDataURL('image/jpeg',0.85))};img.onerror=function(){reject(new Error('Error imagen'))};img.src=URL.createObjectURL(file)})}
async function ppGuardarCampo(campo,valor){if(!pp.planActual)return;try{var up={updated_at:new Date().toISOString()};up[campo]=valor||null;var{error}=await (await ppPlanReal()).from('match_plans').update(up).eq('id',pp.planActual.id);if(error)throw error;pp.planActual[campo]=valor||null}catch(e){showToast('Error: '+e.message)}}

async function ppCargarPlantilla(){if(!seasonId)return;try{var qPl=supabaseClient.from('season_players').select('id,shirt_number,players(name,position,photo_url,status,fecha_baja)').eq('season_id',seasonId).order('shirt_number',{ascending:true});if(typeof cmAplicarFiltroEquipo==='function')qPl=cmAplicarFiltroEquipo(qPl);var{data,error}=await qPl;if(error)throw error;pp.plantilla=(data||[]).map(function(sp){return{id:String(sp.id),number:sp.shirt_number,name:sp.players?sp.players.name:'?',position:sp.players?sp.players.position:'',photo:sp.players?sp.players.photo_url:'',baja:(sp.players&&sp.players.status==='baja')?(sp.players.fecha_baja||'0000-00-00'):null}});pp.plantillaTodos=pp.plantilla.slice();ppAplicarBajas()}catch(e){pp.plantilla=[]}}
// Deja en pp.plantilla solo los jugadores activos en la fecha del partido seleccionado (o hoy si no hay partido)
function ppAplicarBajas(){var f=(pp.partidoActual&&pp.partidoActual.match_date)||new Date().toISOString().slice(0,10);pp.plantilla=(pp.plantillaTodos||pp.plantilla||[]).filter(function(j){return !(j.baja&&f>=j.baja)})}

// === VISOR ===
function ppMostrarVisor(src,texto){var prev=document.getElementById('pp-img-viewer');if(prev)prev.remove();var ov=document.createElement('div');ov.id='pp-img-viewer';ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.9);z-index:999999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:20px;cursor:pointer';ov.onclick=function(e){if(e.target===ov||e.target.id==='pp-visor-x')ov.remove()};var h='<img src="'+src+'" style="max-width:92vw;max-height:'+(texto?'58vh':'90vh')+';border-radius:8px;box-shadow:0 4px 20px rgba(0,0,0,0.5)">';if(texto)h+='<div style="background:rgba(15,23,42,.96);border:1px solid #334155;border-radius:12px;padding:16px 22px;color:#e2e8f0;font-size:20px;line-height:1.6;max-width:920px;width:92vw;max-height:28vh;overflow-y:auto;white-space:pre-wrap;cursor:auto">'+ppEsc(texto)+'</div>';h+='<div id="pp-visor-x" style="position:absolute;top:16px;right:20px;color:#fff;font-size:26px;cursor:pointer">\u2715</div>';ov.innerHTML=h;document.body.appendChild(ov)}
function ppVerImagen(i){var m=_ppJugadorMedia[i];if(m&&m.url)ppMostrarVisor(m.url)}
function ppVerImagenFase(fi,mi){var f=ppGetFases();if(f[fi]&&f[fi].media&&f[fi].media[mi])ppMostrarVisor(f[fi].media[mi].url)}
function ppVerImagenOur(secId,mi){var phases=ppGetOurPhases();var sec=phases[secId];if(sec&&sec.media&&sec.media[mi])ppMostrarVisor(sec.media[mi].url)}

// === SUBIDA GENERICA ===
async function ppSubirArchivo(file,title,btn,pa,pb,pt,callback){if(file.size>50*1024*1024){showToast('Max 50MB');return}btn.disabled=true;btn.textContent='Preparando...';pa.style.display='block';pb.style.width='30%';pt.textContent='Leyendo...';try{if(file.type.startsWith('image/')){pb.style.width='60%';pt.textContent='Comprimiendo...';var dataUrl=await ppComprimirImagen(file,1200);pb.style.width='100%';pt.textContent='Listo';callback(dataUrl,'image')}else{var b64=await new Promise(function(r,j){var rd=new FileReader();rd.onload=function(){r(rd.result.split(',')[1])};rd.onerror=function(){j(new Error('Error'))};rd.readAsDataURL(file)});pb.style.width='50%';pt.textContent='Subiendo...';btn.textContent='Subiendo...';var res=await fetch('https://toplidercoach.com/wp-content/uploads/ejercicios/upload-video.php',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer toplider_thumb_2026'},body:JSON.stringify({video:b64,id:'pp_'+Date.now()})});pb.style.width='90%';pt.textContent='Procesando...';var data=await res.json();if(data.ok&&data.url){pb.style.width='100%';callback(String(data.url).replace('https://pub-a95e6c53293a451bb169a1f278ab9546.r2.dev','https://toplidercoach-media.www-toplidercoach.workers.dev'),'video')}else throw new Error(data.error||'Error')}}catch(e){showToast('Error: '+e.message);btn.disabled=false;btn.textContent='Subir archivo'}}

// === MODAL MEDIA ===
function ppAbrirModalMedia(overlayId,onSave){var prev=document.getElementById(overlayId);if(prev)prev.remove();var ov=document.createElement('div');ov.id=overlayId;ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px';ov.onclick=function(e){if(e.target===ov)ov.remove()};ov.innerHTML='<div style="background:#0f172a;border:1px solid #1e3a5f;border-radius:12px;max-width:480px;width:100%;padding:24px"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px"><h3 style="margin:0;color:#e2e8f0;font-size:16px">Añadir video o imagen</h3><button onclick="document.getElementById(\''+overlayId+'\').remove()" style="background:none;border:none;color:#9ca3af;font-size:20px;cursor:pointer">✕</button></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px"><button onclick="ppModalMediaModo(\''+overlayId+'\',\'url\')" id="'+overlayId+'-btn-url" style="padding:16px;background:#1e3a5f;border:2px solid #3b82f6;color:#93c5fd;border-radius:10px;cursor:pointer;font-size:13px;font-weight:600">🔗 Pegar URL</button><button onclick="ppModalMediaModo(\''+overlayId+'\',\'file\')" id="'+overlayId+'-btn-file" style="padding:16px;background:#1e293b;border:2px solid #334155;color:#9ca3af;border-radius:10px;cursor:pointer;font-size:13px;font-weight:600">📁 Subir archivo</button></div><div id="'+overlayId+'-url-area"><div style="margin-bottom:10px"><label style="font-size:12px;color:#9ca3af;display:block;margin-bottom:4px">URL</label><input type="text" id="'+overlayId+'-url" placeholder="https://..." style="width:100%;padding:8px 12px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px"></div><div style="margin-bottom:12px"><label style="font-size:12px;color:#9ca3af;display:block;margin-bottom:4px">Título</label><input type="text" id="'+overlayId+'-title" style="width:100%;padding:8px 12px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px"></div><button id="'+overlayId+'-url-btn" style="width:100%;padding:10px;background:#3b82f6;border:none;color:#fff;border-radius:8px;cursor:pointer;font-size:13px;font-weight:600">Añadir</button></div><div id="'+overlayId+'-file-area" style="display:none"><div style="margin-bottom:10px"><label style="font-size:12px;color:#9ca3af;display:block;margin-bottom:4px">Título</label><input type="text" id="'+overlayId+'-file-title" style="width:100%;padding:8px 12px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px"></div><div style="margin-bottom:12px"><input type="file" id="'+overlayId+'-file-input" accept="video/*,image/*" style="width:100%;padding:8px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px"></div><div id="'+overlayId+'-progress" style="display:none;margin-bottom:12px"><div style="background:#1e293b;border-radius:4px;overflow:hidden;height:6px"><div id="'+overlayId+'-pbar" style="height:100%;background:#3b82f6;width:0%;transition:width 0.3s"></div></div><div id="'+overlayId+'-ptext" style="font-size:11px;color:#64748b;margin-top:4px;text-align:center"></div></div><button id="'+overlayId+'-upload-btn" style="width:100%;padding:10px;background:#f97316;border:none;color:#fff;border-radius:8px;cursor:pointer;font-size:13px;font-weight:600">Subir archivo</button></div></div>';document.body.appendChild(ov);document.getElementById(overlayId+'-url-btn').onclick=function(){var url=document.getElementById(overlayId+'-url').value.trim();if(!url){showToast('URL obligatoria');return}var title=document.getElementById(overlayId+'-title').value.trim()||'';var tipo='link';if(url.match(/\.(mp4|mov|webm)$/i)||url.indexOf('youtube')>=0||url.indexOf('youtu.be')>=0||url.indexOf('veo.co')>=0)tipo='video';else if(url.match(/\.(jpg|jpeg|png|gif|webp)$/i))tipo='image';onSave(url,title,tipo);document.getElementById(overlayId).remove()};document.getElementById(overlayId+'-upload-btn').onclick=function(){var fi=document.getElementById(overlayId+'-file-input');var file=fi.files[0];if(!file){showToast('Selecciona archivo');return}var title=document.getElementById(overlayId+'-file-title').value.trim()||file.name;ppSubirArchivo(file,title,document.getElementById(overlayId+'-upload-btn'),document.getElementById(overlayId+'-progress'),document.getElementById(overlayId+'-pbar'),document.getElementById(overlayId+'-ptext'),function(url,tipo){onSave(url,title,tipo);document.getElementById(overlayId).remove()})}}
function ppModalMediaModo(oid,m){var u=document.getElementById(oid+'-url-area'),f=document.getElementById(oid+'-file-area'),bu=document.getElementById(oid+'-btn-url'),bf=document.getElementById(oid+'-btn-file');if(m==='url'){u.style.display='block';f.style.display='none';bu.style.background='#1e3a5f';bu.style.borderColor='#3b82f6';bu.style.color='#93c5fd';bf.style.background='#1e293b';bf.style.borderColor='#334155';bf.style.color='#9ca3af'}else{u.style.display='none';f.style.display='block';bf.style.background='#1e3a5f';bf.style.borderColor='#f97316';bf.style.color='#fdba74';bu.style.background='#1e293b';bu.style.borderColor='#334155';bu.style.color='#9ca3af'}}

// === ALINEACION VISUAL ===
function ppParseFormacion(str){if(!str)return null;var nums=str.split('-').map(Number);if(nums.length<3)return null;var all=[];for(var i=0;i<nums.length;i++){var yP=i===0?88:88-(i*(73/(nums.length-1)));for(var j=0;j<nums[i];j++){var c=nums[i];var xP=c===1?50:c===2?35+j*30:c===3?22+j*28:c===4?14+j*24:10+j*(80/(c-1));all.push({slotId:i+'_'+j,x:xP,y:yP,lineIdx:i})}}return all}
// ========== SQUAD BUILDER — REEMPLAZA FUNCIONES DE ALINEACION ==========
// Sustituir en planpartido.js las funciones: ppRenderCampo, ppRenderAlineacion, ppAbrirSelectorSlot, ppAsignarSlot
// Busca cada funcion antigua y reemplazala por la nueva version aqui

// --- UTILIDAD: migrar formato viejo (valor unico) a nuevo (array) ---
function ppSlotsPropios(formacion,fConPortero){var f=String(formacion||'').trim().replace(/^1-/,'');var mapa=(typeof FORMACIONES_MAPA!=='undefined')?FORMACIONES_MAPA[f]:null;if(mapa&&mapa.length)return mapa.map(function(p,i){return{slotId:'p_'+i,x:p.x,y:p.y,lineIdx:p.tipo==='POR'?0:1}});return ppParseFormacion(fConPortero)} function ppMigrarLineup(lineup){
    if(!lineup)return{};
    var nuevo={};
    Object.keys(lineup).forEach(function(k){
        var v=lineup[k];
        if(v===null||v===undefined){nuevo[k]=[]}
        else if(Array.isArray(v)){nuevo[k]=v}
        else{nuevo[k]=[v]}
    });
    return nuevo;
}

// --- RENDER CAMPO con listas de jugadores por posicion ---
function ppShowTooltip(evt,idx){var jug=pp.planActual.rival_players||[];var j=jug[idx];if(!j)return;var prev=document.getElementById('pp-tooltip');if(prev)prev.remove();var t=document.createElement('div');t.id='pp-tooltip';var info=[];if(j.position)info.push(j.position);if(j.foot)info.push('Pie: '+j.foot);if(j.year)info.push('Nac: '+j.year);var stats=[];if(j.games)stats.push('PJ:'+j.games);if(j.minutes)stats.push(j.minutes+"'");if(j.goals)stats.push(j.goals+' gol'+(j.goals>1?'es':''));t.innerHTML=(j.photo?'<img src="'+j.photo+'" style="width:42px;height:42px;border-radius:50%;object-fit:cover;margin-bottom:6px;border:2px solid #f59e0b;display:block">':'')+'<div style="font-weight:700;font-size:13px;margin-bottom:4px;color:#f59e0b">'+(j.number?'#'+j.number+' ':'')+ppEsc(j.name)+'</div>'+(info.length?'<div style="font-size:11px;color:#94a3b8;margin-bottom:4px">'+ppEsc(info.join(' · '))+'</div>':'')+(stats.length?'<div style="font-size:11px;color:#60a5fa;margin-bottom:4px">'+stats.join(' · ')+'</div>':'')+(j.analysis?'<div style="font-size:11px;color:#cbd5e1;line-height:1.4;max-height:80px;overflow:hidden">'+ppEsc(j.analysis)+'</div>':'');t.style.cssText='position:fixed;z-index:99999;background:#0f172a;border:1px solid #1e3a5f;border-radius:10px;padding:10px 14px;max-width:260px;box-shadow:0 8px 24px rgba(0,0,0,0.6);pointer-events:none';var r=evt.target.getBoundingClientRect();t.style.left=Math.min(r.left,window.innerWidth-280)+'px';t.style.top=(r.top-10)+'px';t.style.transform='translateY(-100%)';document.body.appendChild(t)}
function ppHideTooltip(){var t=document.getElementById('pp-tooltip');if(t)t.remove()}
function ppRenderCampo(slots,lineup,jug,size,target){
    var lu=ppMigrarLineup(lineup);
    var click=size!=='big';
    var bw=size==='big'?3:2;
    var maxW=size==='big'?600:500;
    var h='<div style="position:relative;width:100%;max-width:'+maxW+'px;margin:0 auto;aspect-ratio:68/105;background:linear-gradient(180deg,#15803d 0%,#16a34a 25%,#15803d 50%,#16a34a 75%,#15803d 100%);border:'+bw+'px solid rgba(255,255,255,0.4);border-radius:12px;overflow:visible;box-shadow:inset 0 0 40px rgba(0,0,0,0.15)">';
    h+='<div style="position:absolute;top:50%;left:0;right:0;height:2px;background:rgba(255,255,255,0.35)"></div>';
    h+='<div style="position:absolute;top:50%;left:50%;width:90px;height:90px;border:2px solid rgba(255,255,255,0.3);border-radius:50%;transform:translate(-50%,-50%)"></div>';
    h+='<div style="position:absolute;top:50%;left:50%;width:6px;height:6px;background:rgba(255,255,255,0.4);border-radius:50%;transform:translate(-50%,-50%)"></div>';
    h+='<div style="position:absolute;top:0;left:50%;width:132px;height:44px;border:2px solid rgba(255,255,255,0.3);border-bottom:2px solid rgba(255,255,255,0.3);transform:translateX(-50%);border-top:none;border-radius:0 0 4px 4px"></div>';
    h+='<div style="position:absolute;top:0;left:50%;width:60px;height:20px;border:2px solid rgba(255,255,255,0.25);transform:translateX(-50%);border-top:none;border-radius:0 0 4px 4px"></div>';
    h+='<div style="position:absolute;bottom:0;left:50%;width:132px;height:44px;border:2px solid rgba(255,255,255,0.3);border-top:2px solid rgba(255,255,255,0.3);transform:translateX(-50%);border-bottom:none;border-radius:4px 4px 0 0"></div>';
    h+='<div style="position:absolute;bottom:0;left:50%;width:60px;height:20px;border:2px solid rgba(255,255,255,0.25);transform:translateX(-50%);border-bottom:none;border-radius:4px 4px 0 0"></div>';
    slots.forEach(function(s){
        var asignados=lu[s.slotId]||[];
        var tieneJugadores=asignados.length>0;
        var gk=s.lineIdx===0;
        h+='<div style="position:absolute;left:'+s.x+'%;top:'+s.y+'%;transform:translate(-50%,-50%);text-align:center;z-index:2;width:max-content">';
        if(tieneJugadores){
            var multi=asignados.filter(function(q){return q!==undefined&&q!==null&&jug[q]}).length>1;
            h+='<div style="display:flex;flex-direction:row;flex-wrap:nowrap;justify-content:center;align-items:flex-start;gap:'+(multi?2:4)+'px;'+(multi?'background:rgba(15,23,42,0.45);border:1px dashed rgba(255,255,255,0.45);border-radius:12px;padding:4px 3px 3px':'')+'">';
            asignados.forEach(function(pi){
                var p=(pi!==undefined&&pi!==null&&jug[pi])?jug[pi]:null;
                if(!p)return;
                var bg=gk?'linear-gradient(135deg,#d97706,#b45309)':'linear-gradient(135deg,#2563eb,#1d4ed8)';
                var cs=size==='big'?(multi?44:56):(multi?32:40),fs=size==='big'?(multi?10:12):(multi?8:9);h+='<div'+(click?' onclick="ppAbrirSelectorSlot(\''+s.slotId+'\','+(target===undefined?'null':target)+')"':'')+' style="display:flex;flex-direction:column;align-items:center;width:'+(cs+16)+'px;cursor:'+(click?'pointer':'default')+';transition:transform 0.15s" onmouseenter="this.style.transform=\'scale(1.08)\';ppShowTooltip(event,'+pi+')" onmouseleave="this.style.transform=\'scale(1)\';ppHideTooltip()">';
                h+='<div style="position:relative;width:'+cs+'px;height:'+cs+'px"><div style="width:100%;height:100%;border-radius:50%;background:'+bg+';border:2px solid rgba(255,255,255,0.85);box-shadow:0 2px 8px rgba(0,0,0,0.45);overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:'+Math.round(cs*0.42)+'px;font-weight:800;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,0.4)">'+(p.photo?'<img src="'+p.photo+'" style="width:100%;height:100%;object-fit:cover">':(p.number||'?'))+'</div>'+(p.photo&&p.number?'<div style="position:absolute;right:-4px;bottom:-2px;min-width:16px;height:16px;padding:0 3px;border-radius:8px;background:#0f172a;border:1px solid rgba(255,255,255,0.6);color:#fbbf24;font-size:9px;font-weight:800;display:flex;align-items:center;justify-content:center">'+p.number+'</div>':'')+'</div><div style="margin-top:3px;background:rgba(15,23,42,0.85);color:#fff;font-size:'+fs+'px;font-weight:700;padding:1px 6px;border-radius:4px;max-width:'+(cs+20)+'px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center">'+ppEsc(ppNombreCorto(p.name))+'</div>';
                h+='</div>';
            });
            h+='</div>';
        }else{
            h+='<div'+(click?' onclick="ppAbrirSelectorSlot(\''+s.slotId+'\','+(target===undefined?'null':target)+')"':'')+' style="width:34px;height:34px;background:rgba(255,255,255,0.12);border:2px dashed rgba(255,255,255,0.35);border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:700;color:rgba(255,255,255,0.45);margin:0 auto;cursor:'+(click?'pointer':'default')+';transition:all 0.2s;box-shadow:0 2px 6px rgba(0,0,0,0.2)" onmouseenter="this.style.borderColor=\'rgba(255,255,255,0.7)\';this.style.background=\'rgba(255,255,255,0.2)\'" onmouseleave="this.style.borderColor=\'rgba(255,255,255,0.35)\';this.style.background=\'rgba(255,255,255,0.12)\'">+</div>';
        }
        h+='</div>';
    });
    return h+'</div>';
}

// --- RENDER ALINEACION (seccion scouting) ---
function ppRenderAlineacion(){
    var p=pp.planActual;
    if(!p||!p.rival_formation)return '<div style="padding:16px;background:#1e293b;border-radius:8px;text-align:center;color:#475569;font-size:12px;margin-top:12px">Selecciona formación</div>';
    var s=ppParseFormacion(p.rival_formation);
    if(!s)return '';
    var lineup=ppMigrarLineup((p.weekly_map&&p.weekly_map.rival_lineup)||{});
    var rec=(p.weekly_map&&p.weekly_map.rival_recent)||[];
    var btnCopiar=rec.length?'<button onclick="ppCopiarPrevistaDe(0)" style="margin-left:10px;padding:4px 10px;background:#1e293b;border:1px solid #475569;color:#93c5fd;border-radius:6px;font-size:11px;cursor:pointer">📋 Copiar del último partido</button>':'';
    return '<div style="margin-top:16px"><h4 style="margin:0 0 10px;color:#e2e8f0;font-size:14px">Alineación prevista — '+p.rival_formation+btnCopiar+'</h4><p style="margin:0 0 10px;font-size:11px;color:#64748b">Tu predicción del once rival para este partido. Haz clic en una posición para asignar jugadores.</p>'+ppRenderCampo(s,lineup,p.rival_players||[],'normal',null)+'</div>';
}

// --- ULTIMOS PARTIDOS DEL RIVAL ---
var PP_RECENT_MAX=5;
function ppRenderRecientes(){
    var p=pp.planActual;if(!p)return '';
    var rec=(p.weekly_map&&p.weekly_map.rival_recent)||[];
    var h='<div style="margin-top:20px;border-top:1px solid #1e3a5f;padding-top:16px"><div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:6px"><h4 style="margin:0;color:#e2e8f0;font-size:14px">📅 Últimos partidos del rival</h4>'+(rec.length<PP_RECENT_MAX?'<button onclick="ppRecienteAdd()" style="padding:6px 12px;background:#3b82f6;border:none;color:#fff;border-radius:6px;font-size:12px;cursor:pointer;font-weight:600">+ Añadir partido</button>':'')+'</div><p style="margin:0 0 12px;font-size:11px;color:#64748b">Sistema y once que uso el rival en sus últimos partidos (hasta '+PP_RECENT_MAX+'). El más reciente arriba.</p>';
    if(!rec.length)h+='<div style="padding:14px;background:#1e293b;border-radius:8px;text-align:center;color:#475569;font-size:12px">Sin partidos. Pulsa "+ Añadir partido".</div>';
    rec.forEach(function(r,i){
        var abierto=pp.recentOpen===undefined?i===0:pp.recentOpen===i;
        var titulo=(r.opponent?'vs '+ppEsc(r.opponent):'Partido '+(i+1))+(r.fecha?' · '+r.fecha.split('-').reverse().join('/'):'')+(r.resultado?' · '+ppEsc(r.resultado):'')+(r.formation?' · '+r.formation:'');
        h+='<div style="background:#1e293b;border:1px solid #334155;border-radius:10px;margin-bottom:8px;overflow:hidden">';
        h+='<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px;cursor:pointer" onclick="pp.recentOpen='+(abierto?-1:i)+';ppMostrarTab(\'scouting\')"><span style="color:#e2e8f0;font-size:13px;font-weight:600">'+(abierto?'▾ ':'▸ ')+titulo+'</span><button onclick="event.stopPropagation();ppRecienteDel('+i+')" style="background:none;border:none;color:#64748b;cursor:pointer;font-size:14px" title="Eliminar">🗑</button></div>';
        if(abierto){
            var inp='width:100%;padding:7px 10px;background:#0f172a;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px';
            h+='<div style="padding:0 14px 14px"><div style="display:grid;grid-template-columns:2fr 1fr 1fr 1fr;gap:10px;margin-bottom:10px">';
            h+='<div><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Rival al que se enfrento</label><input type="text" value="'+ppEsc(r.opponent)+'" onchange="ppRecienteCampo('+i+',\'opponent\',this.value)" placeholder="Ej: Villaralbo" style="'+inp+'"></div>';
            h+='<div><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Fecha</label><input type="date" value="'+ppEsc(r.fecha)+'" onchange="ppRecienteCampo('+i+',\'fecha\',this.value)" style="'+inp+'"></div>';
            h+='<div><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Resultado</label><input type="text" value="'+ppEsc(r.resultado)+'" onchange="ppRecienteCampo('+i+',\'resultado\',this.value)" placeholder="1-2" style="'+inp+'"></div>';
            h+='<div><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Local/Visit.</label><select onchange="ppRecienteCampo('+i+',\'local\',this.value)" style="'+inp+'"><option value="local"'+(r.local!=='visitante'?' selected':'')+'>Local</option><option value="visitante"'+(r.local==='visitante'?' selected':'')+'>Visitante</option></select></div>';
            h+='</div><div style="display:grid;grid-template-columns:1fr 2fr;gap:10px;margin-bottom:10px">';
            h+='<div><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Sistema</label>'+ppSelectFormacion('pp-rec-f'+i,r.formation,'ppRecienteCampo('+i+',\'formation\',this.value)')+'</div>';
            h+='<div><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Notas</label><input type="text" value="'+ppEsc(r.notas)+'" onchange="ppRecienteCampo('+i+',\'notas\',this.value)" placeholder="Cambios, lesionados, detalles..." style="'+inp+'"></div></div>';
            var s=ppParseFormacion(r.formation);
            h+=s?ppRenderCampo(s,r.lineup||{},p.rival_players||[],'normal',i):'<div style="padding:12px;background:#0f172a;border-radius:8px;text-align:center;color:#475569;font-size:12px">Elige el sistema para colocar el once</div>';
            h+='</div>';
        }
        h+='</div>';
    });
    return h+'</div>';
}
async function ppGuardarRecientes(rec){
    var wm=pp.planActual.weekly_map||{};wm.rival_recent=rec;
    try{await (await ppPlanReal()).from('match_plans').update({weekly_map:wm,updated_at:new Date().toISOString()}).eq('id',pp.planActual.id);pp.planActual.weekly_map=wm;ppMostrarTab('scouting')}catch(e){showToast('Error: '+e.message)}
}
function ppRecienteAdd(){
    var rec=((pp.planActual.weekly_map||{}).rival_recent||[]).slice();
    if(rec.length>=PP_RECENT_MAX){showToast('Máximo '+PP_RECENT_MAX+' partidos');return}
    rec.unshift({opponent:'',fecha:'',resultado:'',local:'local',formation:pp.planActual.rival_formation||'',lineup:{},notas:''});
    pp.recentOpen=0;ppGuardarRecientes(rec);
}
async function ppRecienteDel(i){
    if(!(await showConfirm('¿Eliminar este partido del historial?')))return;
    var rec=((pp.planActual.weekly_map||{}).rival_recent||[]).slice();rec.splice(i,1);pp.recentOpen=0;ppGuardarRecientes(rec);
}
function ppRecienteCampo(i,campo,valor){
    var rec=((pp.planActual.weekly_map||{}).rival_recent||[]).slice();if(!rec[i])return;
    rec[i][campo]=valor;
    if(campo==='formation')rec[i].lineup={};
    pp.recentOpen=i;ppGuardarRecientes(rec);
}
async function ppCopiarPrevistaDe(i){
    var rec=(pp.planActual.weekly_map||{}).rival_recent||[];var r=rec[i];if(!r||!r.formation){showToast('Ese partido no tiene sistema');return}
    var wm=pp.planActual.weekly_map||{};wm.rival_lineup=JSON.parse(JSON.stringify(r.lineup||{}));
    try{
        await (await ppPlanReal()).from('match_plans').update({rival_formation:r.formation,weekly_map:wm,updated_at:new Date().toISOString()}).eq('id',pp.planActual.id);
        pp.planActual.rival_formation=r.formation;pp.planActual.weekly_map=wm;showToast('Alineación prevista copiada');ppMostrarTab('scouting');
    }catch(e){showToast('Error: '+e.message)}
}

// --- SELECTOR MULTI-JUGADOR ---
// --- Alineacion destino: null = alineacion prevista; numero = partido reciente (indice en weekly_map.rival_recent) ---
function ppGetLineup(wm){wm=wm||{};if(pp.lineupTarget===null||pp.lineupTarget===undefined)return ppMigrarLineup(wm.rival_lineup||{});var r=(wm.rival_recent||[])[pp.lineupTarget];return ppMigrarLineup((r&&r.lineup)||{})}
function ppSetLineup(wm,lu){if(pp.lineupTarget===null||pp.lineupTarget===undefined){wm.rival_lineup=lu;return}if(!wm.rival_recent)wm.rival_recent=[];if(wm.rival_recent[pp.lineupTarget])wm.rival_recent[pp.lineupTarget].lineup=lu}

function ppAbrirSelectorSlot(slotId,target){
    pp.lineupTarget=(target===undefined||target===null)?null:target;
    var jug=pp.planActual.rival_players||[];
    if(!jug.length){showToast('Añade jugadores primero en la pestaña Jugadores Rival');return}

    var lu=ppGetLineup(pp.planActual.weekly_map);
    var asignados=lu[slotId]||[];

    var prev=document.getElementById('pp-slot-overlay');if(prev)prev.remove();
    var ov=document.createElement('div');ov.id='pp-slot-overlay';
    ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px';
    ov.onclick=function(e){if(e.target===ov)ov.remove()};

    var h='<div style="background:#0f172a;border:1px solid #1e3a5f;border-radius:12px;max-width:380px;width:100%;padding:20px;max-height:75vh;overflow-y:auto">';
    h+='<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px"><h4 style="margin:0;color:#e2e8f0;font-size:14px">Asignar jugadores a posición</h4><button onclick="document.getElementById(\'pp-slot-overlay\').remove()" style="background:none;border:none;color:#9ca3af;font-size:18px;cursor:pointer">x</button></div>';
    h+='<p style="margin:0 0 12px;font-size:11px;color:#64748b">Marca los jugadores que pueden jugar en esta posición. Puedes seleccionar varios.</p>';

    // Agrupar por linea
    var lineas=[
        {label:'Porteros',color:'#22c55e',poss:PP_LINEAS.porteros.posiciones},
        {label:'Defensas',color:'#3b82f6',poss:PP_LINEAS.defensas.posiciones},
        {label:'Medios',color:'#f59e0b',poss:PP_LINEAS.medios.posiciones},
        {label:'Delanteros',color:'#ef4444',poss:PP_LINEAS.delanteros.posiciones}
    ];

    lineas.forEach(function(lin){
        var jugLin=[];
        jug.forEach(function(j,idx){if(lin.poss.indexOf(j.position)>=0)jugLin.push({j:j,idx:idx})});
        if(!jugLin.length)return;

        h+='<div style="margin-bottom:10px"><div style="display:flex;align-items:center;gap:6px;margin-bottom:6px"><div style="width:3px;height:14px;background:'+lin.color+';border-radius:2px"></div><span style="font-size:11px;font-weight:700;color:'+lin.color+';text-transform:uppercase">'+lin.label+'</span></div>';
        jugLin.forEach(function(it){
            var checked=asignados.indexOf(it.idx)>=0;
            h+='<label style="display:flex;align-items:center;gap:10px;padding:8px 10px;background:'+(checked?'#1e3a5f':'#1e293b')+';border:1px solid '+(checked?'#3b82f6':'#334155')+';border-radius:8px;margin-bottom:4px;cursor:pointer" onmouseenter="this.style.borderColor=\'#3b82f6\'" onmouseleave="this.style.borderColor=\''+(checked?'#3b82f6':'#334155')+'\'">';
            h+='<input type="checkbox" data-idx="'+it.idx+'" '+(checked?'checked':'')+' style="accent-color:#3b82f6;width:16px;height:16px">';
            h+='<div style="width:28px;height:28px;background:#0f172a;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;color:#f59e0b;flex-shrink:0">'+(it.j.number||'?')+'</div>';
            h+='<div><div style="font-size:13px;color:#e2e8f0;font-weight:600">'+ppEsc(it.j.name)+'</div><div style="font-size:10px;color:#94a3b8">'+ppEsc(it.j.position||'')+'</div></div>';
            h+='</label>';
        });
        h+='</div>';
    });

    // Jugadores sin posicion asignada
    var sinPos=[];
    jug.forEach(function(j,idx){
        var enLinea=false;
        lineas.forEach(function(lin){if(lin.poss.indexOf(j.position)>=0)enLinea=true});
        if(!enLinea)sinPos.push({j:j,idx:idx});
    });
    if(sinPos.length){
        h+='<div style="margin-bottom:10px"><div style="font-size:11px;font-weight:700;color:#9ca3af;margin-bottom:6px">OTROS</div>';
        sinPos.forEach(function(it){
            var checked=asignados.indexOf(it.idx)>=0;
            h+='<label style="display:flex;align-items:center;gap:10px;padding:8px 10px;background:'+(checked?'#1e3a5f':'#1e293b')+';border:1px solid '+(checked?'#3b82f6':'#334155')+';border-radius:8px;margin-bottom:4px;cursor:pointer">';
            h+='<input type="checkbox" data-idx="'+it.idx+'" '+(checked?'checked':'')+' style="accent-color:#3b82f6;width:16px;height:16px">';
            h+='<div style="width:28px;height:28px;background:#0f172a;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;color:#f59e0b;flex-shrink:0">'+(it.j.number||'?')+'</div>';
            h+='<div><div style="font-size:13px;color:#e2e8f0;font-weight:600">'+ppEsc(it.j.name)+'</div><div style="font-size:10px;color:#94a3b8">'+ppEsc(it.j.position||'Sin posicion')+'</div></div>';
            h+='</label>';
        });
        h+='</div>';
    }

    h+='<div style="display:flex;gap:8px;margin-top:14px">';
    h+='<button onclick="ppLimpiarSlot(\''+slotId+'\')" style="flex:1;padding:8px;background:#1e293b;border:1px solid #475569;color:#9ca3af;border-radius:6px;cursor:pointer;font-size:12px">Vaciar posición</button>';
    h+='<button onclick="ppGuardarSlotMulti(\''+slotId+'\')" style="flex:1;padding:8px;background:#3b82f6;border:none;color:#fff;border-radius:6px;cursor:pointer;font-size:12px;font-weight:600">Guardar</button>';
    h+='</div></div>';

    ov.innerHTML=h;
    document.body.appendChild(ov);
}

// --- GUARDAR SELECCION MULTIPLE ---
async function ppGuardarSlotMulti(slotId){
    var ov=document.getElementById('pp-slot-overlay');
    if(!ov)return;
    var checks=ov.querySelectorAll('input[type="checkbox"][data-idx]');
    var seleccionados=[];
    checks.forEach(function(cb){
        if(cb.checked)seleccionados.push(parseInt(cb.getAttribute('data-idx')));
    });

    var wm=pp.planActual.weekly_map||{};
    var lu=ppGetLineup(wm);
    lu[slotId]=seleccionados;
    ppSetLineup(wm,lu);

    try{
        await (await ppPlanReal()).from('match_plans').update({weekly_map:wm,updated_at:new Date().toISOString()}).eq('id',pp.planActual.id);
        pp.planActual.weekly_map=wm;
        ov.remove();
        ppMostrarTab('scouting');
    }catch(e){showToast('Error: '+e.message)}
}

// --- LIMPIAR POSICION ---
async function ppLimpiarSlot(slotId){
    var wm=pp.planActual.weekly_map||{};
    var lu=ppGetLineup(wm);
    lu[slotId]=[];
    ppSetLineup(wm,lu);

    try{
        await (await ppPlanReal()).from('match_plans').update({weekly_map:wm,updated_at:new Date().toISOString()}).eq('id',pp.planActual.id);
        pp.planActual.weekly_map=wm;
        var ov=document.getElementById('pp-slot-overlay');if(ov)ov.remove();
        ppMostrarTab('scouting');
    }catch(e){showToast('Error: '+e.message)}
}

// --- MANTENER ppAsignarSlot como legacy por si se usa en otro sitio ---
async function ppAsignarSlot(slotId,pi){
    var wm=pp.planActual.weekly_map||{};
    var lu=ppGetLineup(wm);
    if(pi===null)lu[slotId]=[];
    else{if(!lu[slotId])lu[slotId]=[];if(lu[slotId].indexOf(pi)<0)lu[slotId].push(pi)}
    ppSetLineup(wm,lu);
    try{
        await (await ppPlanReal()).from('match_plans').update({weekly_map:wm,updated_at:new Date().toISOString()}).eq('id',pp.planActual.id);
        pp.planActual.weekly_map=wm;
        var ov=document.getElementById('pp-slot-overlay');if(ov)ov.remove();
        ppMostrarTab('scouting');
    }catch(e){showToast('Error: '+e.message)}
}
// === INIT ===
function ppMostrarGuia(){var prev=document.getElementById('pp-guia-overlay');if(prev)prev.remove();var ov=document.createElement('div');ov.id='pp-guia-overlay';ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px';ov.onclick=function(e){if(e.target===ov)ov.remove()};ov.innerHTML='<div style="background:#0f172a;border:1px solid #1e3a5f;border-radius:16px;max-width:640px;width:100%;max-height:85vh;display:flex;flex-direction:column"><div style="padding:20px 24px;border-bottom:1px solid #1e3a5f;display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0;color:#f59e0b;font-size:18px">? Guía rápida — Plan de Partido</h3><button onclick="document.getElementById(\'pp-guia-overlay\').remove()" style="background:none;border:none;color:#9ca3af;font-size:22px;cursor:pointer">x</button></div><div style="flex:1;overflow-y:auto;padding:20px 24px;color:#e2e8f0;font-size:13px;line-height:1.7"><p style="color:#94a3b8;margin:0 0 16px">Prepara cada partido de forma organizada: scouting, táctica, ABPs y planificación semanal.</p><div style="margin-bottom:18px"><div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><div style="width:6px;height:6px;background:#3b82f6;border-radius:50%"></div><span style="font-weight:700;color:#93c5fd">1. Selecciona partido</span></div><p style="margin:0 0 0 14px;color:#94a3b8">Elige un partido pendiente (sin resultado) del desplegable.</p></div><div style="margin-bottom:18px"><div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><div style="width:6px;height:6px;background:#22c55e;border-radius:50%"></div><span style="font-weight:700;color:#86efac">2. Scouting Rival</span></div><p style="margin:0 0 0 14px;color:#94a3b8">Formación, estilo, puntos fuertes y debiles. Campo visual para asignar jugadores a posiciones.</p></div><div style="margin-bottom:18px"><div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><div style="width:6px;height:6px;background:#f59e0b;border-radius:50%"></div><span style="font-weight:700;color:#fcd34d">3. Jugadores Rival</span></div><p style="margin:0 0 0 14px;color:#94a3b8">Crea la plantilla rival con dorsal, posición, estadísticas, análisis y archivos multimedia (video/imagen).</p></div><div style="margin-bottom:18px"><div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><div style="width:6px;height:6px;background:#ef4444;border-radius:50%"></div><span style="font-weight:700;color:#fca5a5">4. Fases del Juego Rival</span></div><p style="margin:0 0 0 14px;color:#94a3b8">6 fases predefinidas (ofensivas, defensivas, transiciones). Notas de texto + imagenes/videos por fase (max 8).</p></div><div style="margin-bottom:18px"><div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><div style="width:6px;height:6px;background:#a855f7;border-radius:50%"></div><span style="font-weight:700;color:#c4b5fd">5. Plan Táctico Propio</span></div><p style="margin:0 0 0 14px;color:#94a3b8">Tu plan de juego: ofensivo (verde), defensivo (azul), transiciones (dorado) y consignas (morado). Con imagenes/videos.</p></div><div style="margin-bottom:18px"><div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><div style="width:6px;height:6px;background:#ec4899;border-radius:50%"></div><span style="font-weight:700;color:#f9a8d4">6. ABPs</span></div><p style="margin:0 0 0 14px;color:#94a3b8">Acciones a balón parado ofensivas y defensivas. Roles, marcas, imagen táctica, sena, explicación. PDF individual y resumen por jugador.</p></div><div style="margin-bottom:18px"><div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><div style="width:6px;height:6px;background:#06b6d4;border-radius:50%"></div><span style="font-weight:700;color:#67e8f9">7. Integración en Semana</span></div><p style="margin:0 0 0 14px;color:#94a3b8">Mapa semanal MD-6 a MD. Orientaciones, objetivos por contenido, vinculación de ejercicios (TopLiderCoach + propios). PDF semanal.</p></div><div style="background:#1e293b;border:1px solid #334155;border-radius:10px;padding:14px;margin-bottom:12px"><div style="font-weight:700;color:#f59e0b;margin-bottom:6px">Salidas</div><p style="margin:0;color:#94a3b8"><span style="color:#c4b5fd;font-weight:600">PDF:</span> Documento completo con portada, escudos, scouting, jugadores, fases, plan táctico, ABPs y semana.<br><span style="color:#6ee7b7;font-weight:600">Charla:</span> Presentación a pantalla completa para proyector. Flechas o barra espaciadora para navegar, Escape para salir.</p></div><div style="background:#1e293b;border:1px solid #334155;border-radius:10px;padding:14px"><div style="font-weight:700;color:#f59e0b;margin-bottom:6px">Estados del plan</div><p style="margin:0;color:#94a3b8"><span style="color:#94a3b8">Borrador</span> → <span style="color:#4ade80">Listo</span> → <span style="color:#60a5fa">Presentado</span>. Solo informativos, no bloquean nada.</p></div></div></div>';document.body.appendChild(ov)}
function initPlanPartido(){var r=document.getElementById('planpartido-root');if(!r)return;ppRenderMain();ppCargarPartidosPendientes();ppCargarPlantilla()}
function ppRenderMain(){var r=document.getElementById('planpartido-root');if(!r)return;r.innerHTML='<div style="max-width:1200px;margin:0 auto;padding:10px 0"><div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;flex-wrap:wrap;gap:10px"><h2 style="margin:0;font-size:20px;color:#0f172a">📋 Plan de Partido</h2><div style="display:flex;align-items:center;gap:8px"><button onclick="ppMostrarGuia()" style="padding:6px 14px;background:#1e293b;border:1px solid #7c3aed;color:#c4b5fd;border-radius:8px;cursor:pointer;font-size:12px;font-weight:600">? Guía rápida</button><div id="pp-status-badge"></div></div></div><div style="background:#0f172a;border:1px solid #1e3a5f;border-radius:12px;padding:16px;margin-bottom:16px"><label style="font-size:13px;color:#9ca3af;display:block;margin-bottom:6px">Selecciona el próximo partido:</label><select id="pp-partido-select" onchange="ppSeleccionarPartido()" style="width:100%;padding:10px 14px;background:#1e293b;border:1px solid #334155;border-radius:8px;color:#e2e8f0;font-size:14px"><option value="">-- Elige partido --</option></select></div><div id="pp-contenido" style="display:none"></div></div>'}
async function ppCargarPartidosPendientes(){if(!clubId||!seasonId)return;var s=document.getElementById('pp-partido-select');if(!s)return;try{var{data:p,error}=await supabaseClient.from('matches').select('*').eq('club_id',clubId).eq('season_id',seasonId).order('match_date',{ascending:false});if(error)throw error;if(!p||!p.length){s.innerHTML='<option value="">-- Sin partidos --</option>';return}var h='<option value="">-- Elige partido --</option>';var ppOpt=function(m){var f=new Date(m.match_date+'T12:00:00');return '<option value="'+m.id+'">'+['Dom','Lun','Mar','Mie','Jue','Vie','Sab'][f.getDay()]+' '+f.getDate()+'/'+(f.getMonth()+1)+(m.kick_off_time?' '+m.kick_off_time.slice(0,5):'')+' — '+(m.home_away==='home'?'vs ':'@ ')+ppEsc(m.opponent)+(m.competition?' · '+ppEsc(m.competition):'')+(m.result?' ('+ppEsc(m.result)+')':'')+'</option>'};var ppPend=p.filter(function(m){return !m.result}).reverse(),ppJug=p.filter(function(m){return !!m.result});if(ppPend.length)h+='<optgroup label="Por jugar">'+ppPend.map(ppOpt).join('')+'</optgroup>';if(ppJug.length)h+='<optgroup label="Ya jugados">'+ppJug.map(ppOpt).join('')+'</optgroup>';s.innerHTML=h}catch(e){showToast('Error: '+e.message)}}
async function ppSeleccionarPartido(){var s=document.getElementById('pp-partido-select'),mid=s.value,c=document.getElementById('pp-contenido');if(!mid){c.style.display='none';pp.planActual=null;pp.partidoActual=null;ppRenderStatusBadge();return}c.style.display='block';c.innerHTML='<div style="text-align:center;padding:40px;color:#64748b">Cargando...</div>';try{var{data:par}=await supabaseClient.from('matches').select('*').eq('id',mid).single();pp.partidoActual=par;ppAplicarBajas();var{data:riv}=await supabaseClient.from('opponents').select('*').eq('club_id',clubId).eq('name',par.opponent).single();pp.rivalActual=riv||{name:par.opponent};if(!pp.rivalActual.logo_url&&par.opponent_logo)pp.rivalActual.logo_url=par.opponent_logo;var{data:plan,error:e2}=await supabaseClient.from('match_plans').select('*').eq('match_id',mid).single();if(e2&&e2.code==='PGRST116'){plan={id:null,_pendiente:true,club_id:clubId,season_id:seasonId,match_id:mid,status:'draft',rival_players:[],tactical_phases:[],weekly_objectives:[],weekly_map:{},linked_exercises:[],linked_abps:[],tacticlip_videos:[]}}else if(e2)throw e2;pp.planActual=plan;ppRenderContenido()}catch(e){c.innerHTML='<div style="text-align:center;padding:40px;color:#ef4444">'+e.message+'</div>'}}

// === CABECERA + STATUS ===
function ppRenderCabecera(){var p=pp.partidoActual;if(!p)return '';var f=new Date(p.match_date+'T12:00:00');var fl=f.toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long',year:'numeric'});var eL=p.home_away==='home';var h=p.kick_off_time?p.kick_off_time.slice(0,5):'';var co=p.competition||'';var eR=(pp.rivalActual&&pp.rivalActual.logo_url)?'<img src="'+pp.rivalActual.logo_url+'" style="width:48px;height:48px;object-fit:contain;border-radius:8px">':'<div style="width:48px;height:48px;background:#1e293b;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:24px">🛡️</div>';var eP=(clubData&&clubData.logo_url)?'<img src="'+clubData.logo_url+'" style="width:48px;height:48px;object-fit:contain;border-radius:8px">':'<div style="width:48px;height:48px;background:#1e293b;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:24px">🏠</div>';return '<div style="background:linear-gradient(135deg,#0f172a,#1e293b);border:1px solid #1e3a5f;border-radius:12px;padding:20px;margin-bottom:16px"><div style="display:flex;align-items:center;justify-content:center;gap:20px;flex-wrap:wrap"><div style="text-align:center">'+(eL?eP:eR)+'<div style="font-size:14px;font-weight:700;color:#e2e8f0;margin-top:6px">'+(eL?((clubData&&clubData.name)||'Mi Equipo'):p.opponent)+'</div></div><div style="text-align:center;padding:0 10px"><div style="font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:1px">'+co+'</div><div style="font-size:24px;font-weight:700;color:#f59e0b;margin:4px 0">VS</div><div style="font-size:13px;color:#94a3b8">'+fl+'</div>'+(h?'<div style="font-size:13px;color:#94a3b8">'+h+'h</div>':'')+'</div><div style="text-align:center">'+(eL?eR:eP)+'<div style="font-size:14px;font-weight:700;color:#e2e8f0;margin-top:6px">'+(eL?p.opponent:((clubData&&clubData.name)||'Mi Equipo'))+'</div></div></div></div>'}
function ppRenderStatusBadge(){var b=document.getElementById('pp-status-badge');if(!b)return;if(!pp.planActual){b.innerHTML='';return}var s=pp.planActual.status;var c={draft:{bg:'#1e293b',bc:'#475569',tc:'#94a3b8',l:'📝 Borrador'},ready:{bg:'#052e16',bc:'#15803d',tc:'#4ade80',l:'✅ Listo'},presented:{bg:'#172554',bc:'#1d4ed8',tc:'#60a5fa',l:'📊 Presentado'}}[s]||{bg:'#1e293b',bc:'#475569',tc:'#94a3b8',l:'📝 Borrador'};b.innerHTML='<div style="display:flex;align-items:center;gap:8px"><span style="padding:5px 14px;background:'+c.bg+';border:1px solid '+c.bc+';color:'+c.tc+';border-radius:20px;font-size:12px;font-weight:600">'+c.l+'</span><select onchange="ppCambiarEstado(this.value)" style="padding:5px 8px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#94a3b8;font-size:11px"><option value="draft"'+(s==='draft'?' selected':'')+'>Borrador</option><option value="ready"'+(s==='ready'?' selected':'')+'>Listo</option><option value="presented"'+(s==='presented'?' selected':'')+'>Presentado</option></select></div>'}
async function ppCambiarEstado(v){if(!pp.planActual)return;try{await (await ppPlanReal()).from('match_plans').update({status:v,updated_at:new Date().toISOString()}).eq('id',pp.planActual.id);pp.planActual.status=v;ppRenderStatusBadge();if(typeof ppAddBotonesSalida==='function')ppAddBotonesSalida();showToast('Estado: '+({draft:'Borrador',ready:'Listo',presented:'Presentado'}[v]||v))}catch(e){showToast('Error: '+e.message)}}

// === TABS ===
function ppRenderContenido(){var c=document.getElementById('pp-contenido');if(!c)return;ppRenderStatusBadge();c.innerHTML=ppRenderCabecera()+'<div id="pp-tabs" style="display:flex;gap:4px;margin-bottom:16px;flex-wrap:wrap">'+ppTabBtn('scouting','🔍 Scouting Rival',true)+ppTabBtn('jugadores','👤 Jugadores Rival',false)+ppTabBtn('fases','⚽ Fases del Juego Rival',false)+ppTabBtn('tactica','⚔️ Plan Tactico Propio',false)+ppTabBtn('confront','🆚 Confrontacion',false)+ppTabBtn('abp','🎯 ABPs',false)+ppTabBtn('semana','📅 Integracion en Semana',false)+'</div><div id="pp-tab-content"></div>';ppMostrarTab('scouting')}
function ppTabBtn(id,l,a){return '<button onclick="ppMostrarTab(\''+id+'\')" id="pp-tab-'+id+'" style="padding:8px 16px;border-radius:8px;border:1px solid '+(a?'#3b82f6':'#334155')+';background:'+(a?'#1e3a5f':'#0f172a')+';color:'+(a?'#93c5fd':'#9ca3af')+';font-size:13px;font-weight:600;cursor:pointer">'+l+'</button>'}
function ppMostrarTab(t){['scouting','jugadores','fases','tactica','confront','abp','semana'].forEach(function(x){var b=document.getElementById('pp-tab-'+x);if(b){var a=x===t;b.style.borderColor=a?'#3b82f6':'#334155';b.style.background=a?'#1e3a5f':'#0f172a';b.style.color=a?'#93c5fd':'#9ca3af'}});var area=document.getElementById('pp-tab-content');if(!area)return;if(t==='scouting')area.innerHTML=ppRenderScouting();else if(t==='jugadores')area.innerHTML=ppRenderJugadores();else if(t==='fases')area.innerHTML=ppRenderFases();else if(t==='tactica')area.innerHTML=ppRenderTactica();else if(t==='confront')area.innerHTML=ppRenderConfront();else if(t==='confront')area.innerHTML=ppRenderConfront();else if(t==='abp'){area.innerHTML=ppRenderABPs();if(!pp._abpSync){pp._abpSync=true;ppAbpSincronizarPizarra().finally(function(){pp._abpSync=false})}}else if(t==='semana'){area.innerHTML='<div style="text-align:center;padding:30px;color:#64748b">Cargando...</div>';ppCargarSemana()}else if(t==='contenido')area.innerHTML=ppRenderContenidos()}

// === TAB: SCOUTING ===
function ppRenderScouting(){var p=pp.planActual;return '<div style="background:#0f172a;border:1px solid #1e3a5f;border-radius:12px;padding:20px"><div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:16px"><h3 style="margin:0;color:#e2e8f0;font-size:16px">🔍 Scouting del rival</h3><button type="button" onclick="ppTraerDelDossier()" title="Copia la formación, el estilo, los puntos fuertes y débiles y el balón parado que tengas en Análisis de Rivales. No pisa lo que ya hayas escrito aquí." style="padding:7px 12px;background:#1e293b;border:1px solid #f59e0b;color:#fbbf24;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer">📥 Traer del dossier</button></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px"><div><label style="font-size:12px;color:#9ca3af;display:block;margin-bottom:4px">Formación</label>'+ppSelectFormacion('pp-rf',p.rival_formation,"ppGuardarCampo(\'rival_formation\',this.value);setTimeout(function(){ppMostrarTab(\'scouting\')},200)")+'</div><div><label style="font-size:12px;color:#9ca3af;display:block;margin-bottom:4px">Estilo</label><input type="text" value="'+ppEsc(p.rival_style)+'" onchange="ppGuardarCampo(\'rival_style\',this.value)" placeholder="Ej: Juego directo..." style="width:100%;padding:8px 12px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:14px"></div></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:12px"><div><label style="font-size:12px;color:#9ca3af;display:block;margin-bottom:4px">💪 Fuertes</label><textarea onchange="ppGuardarCampo(\'rival_strengths\',this.value)" rows="4" style="width:100%;padding:8px 12px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px;resize:vertical">'+ppEsc(p.rival_strengths)+'</textarea></div><div><label style="font-size:12px;color:#9ca3af;display:block;margin-bottom:4px">📉 Débiles</label><textarea onchange="ppGuardarCampo(\'rival_weaknesses\',this.value)" rows="4" style="width:100%;padding:8px 12px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px;resize:vertical">'+ppEsc(p.rival_weaknesses)+'</textarea></div></div>'+ppRenderRecientes()+ppRenderAlineacion()+'</div>'}

// === TAB: JUGADORES ===
function ppRenderJugadorMedia(media){if(!media||!media.length)return '<div style="font-size:10px;color:#475569">Sin archivos</div>';var h='';media.forEach(function(m,i){var ic=m.type==='video'?'🎬':(m.type==='image'?'🖼️':'🔗');var esData=m.url&&m.url.indexOf('data:')===0;h+='<div style="display:flex;align-items:center;gap:6px;background:#0f172a;border:1px solid #334155;border-radius:6px;padding:4px 8px;font-size:11px;margin-bottom:3px"><span>'+ic+'</span><a href="'+(esData?'#':ppEsc(m.url))+'" '+(esData?'onclick="event.preventDefault();ppVerImagen('+i+')"':'target="_blank"')+' style="color:#60a5fa;text-decoration:none;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+ppEsc(m.title||'Archivo')+'</a><button onclick="ppQuitarMediaJugador('+i+')" style="background:none;border:none;color:#ef4444;cursor:pointer;font-size:13px;padding:0 2px">✕</button></div>'});return h}
function ppQuitarMediaJugador(i){_ppJugadorMedia.splice(i,1);var l=document.getElementById('ppj-media-list');if(l)l.innerHTML=ppRenderJugadorMedia(_ppJugadorMedia)}
function ppAgregarMediaJugador(){ppAbrirModalMedia('pp-jm-overlay',function(url,title,tipo){_ppJugadorMedia.push({url:url,title:title,type:tipo});var l=document.getElementById('ppj-media-list');if(l)l.innerHTML=ppRenderJugadorMedia(_ppJugadorMedia);showToast('Añadido')})}
function ppRenderJugadores(){var jug=pp.planActual.rival_players||[];var h='<div style="background:#0f172a;border:1px solid #1e3a5f;border-radius:12px;padding:20px"><div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px"><h3 style="margin:0;color:#e2e8f0;font-size:16px">👤 Jugadores ('+jug.length+')</h3><div style="display:flex;gap:8px;flex-wrap:wrap"><button onclick="ppExportarFichasVestuario()" style="padding:8px 16px;background:#b45309;border:none;color:#fff;border-radius:8px;cursor:pointer;font-size:13px;font-weight:600">📄 Fichas vestuario</button><button onclick="ppImportarPlantillaRival()" style="padding:8px 16px;background:#16a34a;border:none;color:#fff;border-radius:8px;cursor:pointer;font-size:13px;font-weight:600">📥 Importar plantilla</button><button onclick="ppAbrirFormJugador(-1)" style="padding:8px 16px;background:#3b82f6;border:none;color:#fff;border-radius:8px;cursor:pointer;font-size:13px;font-weight:600">+ Añadir</button></div></div><div id="pp-jugador-form-area" style="display:none;margin-bottom:16px"></div>';['porteros','defensas','medios','delanteros'].forEach(function(lk){var li=PP_LINEAS[lk];var jl=[];jug.forEach(function(j,i){if(li.posiciones.indexOf(j.position)>=0)jl.push({j:j,i:i})});h+='<div style="margin-bottom:16px"><div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><div style="width:4px;height:18px;background:'+li.color+';border-radius:2px"></div><span style="font-size:13px;font-weight:600;color:'+li.color+';text-transform:uppercase">'+li.label+' ('+jl.length+')</span></div>';if(!jl.length)h+='<div style="padding:12px;background:#1e293b;border-radius:8px;color:#475569;font-size:12px;text-align:center">Sin jugadores</div>';else{h+='<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:8px">';jl.forEach(function(it){h+=ppRenderJugadorCard(it.j,it.i)});h+='</div>'}h+='</div>'});var sp=[];jug.forEach(function(j,i){var en=false;Object.keys(PP_LINEAS).forEach(function(k){if(PP_LINEAS[k].posiciones.indexOf(j.position)>=0)en=true});if(!en)sp.push({j:j,i:i})});if(sp.length){h+='<div style="margin-bottom:16px"><div style="font-size:13px;font-weight:600;color:#9ca3af;margin-bottom:8px">Sin posición</div><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:8px">';sp.forEach(function(it){h+=ppRenderJugadorCard(it.j,it.i)});h+='</div></div>'}return h+'</div>'}
function ppRenderJugadorCard(j,idx){var st='';if(j.games||j.minutes||j.goals){var p=[];if(j.games)p.push('PJ:'+j.games);if(j.minutes)p.push(j.minutes+"'");if(j.goals)p.push(j.goals+' gol'+(j.goals>1?'es':''));st=p.join(' · ')}var mc=j.media&&j.media.length?'<div style="font-size:10px;color:#60a5fa;margin-top:4px">🎬 '+j.media.length+' archivo'+(j.media.length>1?'s':'')+'</div>':'';return '<div style="background:#1e293b;border:1px solid #334155;border-radius:10px;padding:12px;cursor:pointer" onclick="ppAbrirFormJugador('+idx+')" onmouseenter="this.style.borderColor=\'#3b82f6\'" onmouseleave="this.style.borderColor=\'#334155\'"><div style="display:flex;align-items:center;gap:10px;margin-bottom:6px"><div style="width:32px;height:32px;background:#0f172a;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:700;color:#f59e0b;overflow:hidden">'+(j.photo?'<img src="'+j.photo+'" style="width:100%;height:100%;object-fit:cover">':(j.number||'?'))+'</div><div style="flex:1;min-width:0"><div style="font-size:14px;font-weight:600;color:#e2e8f0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+(j.photo&&j.number?'<span style="color:#f59e0b;font-weight:800;margin-right:6px">'+j.number+'</span>':'')+ppEsc(j.name||'?')+(j.year?' <span style="color:#64748b;font-size:11px">('+j.year+')</span>':'')+'</div><div style="font-size:11px;color:#94a3b8">'+ppEsc(j.position||'')+(j.foot?' · '+j.foot:'')+'</div></div></div>'+(st?'<div style="font-size:11px;color:#64748b;margin-bottom:4px">'+st+'</div>':'')+(j.club_from?'<div style="font-size:10px;color:#475569;margin-bottom:4px">Procede: '+ppEsc(j.club_from)+'</div>':'')+(j.analysis?'<div style="font-size:11px;color:#94a3b8;line-height:1.4;max-height:44px;overflow:hidden">'+ppEsc(j.analysis)+'</div>':'<div style="font-size:11px;color:#475569;font-style:italic">Sin análisis</div>')+ppRenderVigilantesLinea(j.vigilantes)+mc+'</div>'}
function ppAbrirFormJugador(idx){pp.jugadorEditIdx=idx;var area=document.getElementById('pp-jugador-form-area');if(!area)return;var jug=pp.planActual.rival_players||[];var j=idx>=0?jug[idx]:{name:'',number:'',position:'',foot:'Diestro',year:'',club_from:'',games:'',minutes:'',goals:'',analysis:'',media:[]};_ppJugadorMedia=(j.media||[]).slice();         _ppJugadorPhoto=j.photo||'';_ppJugadorVig=(j.vigilantes||[]).slice();var esE=idx>=0;var po='<option value="">--</option>';PP_POSICIONES.forEach(function(p){po+='<option value="'+p+'"'+(j.position===p?' selected':'')+'>'+p+'</option>'});area.style.display='block';area.innerHTML='<div style="background:#0f2744;border:1px solid #1e3a5f;border-radius:10px;padding:16px"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><h4 style="margin:0;color:#e2e8f0;font-size:14px">'+(esE?'Editar':'Nuevo jugador')+'</h4><button onclick="ppCerrarFormJugador()" style="background:none;border:none;color:#9ca3af;font-size:18px;cursor:pointer">✕</button></div><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px;margin-bottom:12px"><div><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Nombre *</label><input type="text" id="ppj-name" value="'+ppEsc(j.name)+'" style="width:100%;padding:7px 10px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px"></div><div><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Dorsal</label><input type="number" id="ppj-number" value="'+(j.number||'')+'" min="1" max="99" style="width:100%;padding:7px 10px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px"></div><div><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Posición</label><select id="ppj-position" style="width:100%;padding:7px 10px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px">'+po+'</select></div><div><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Pie</label><select id="ppj-foot" style="width:100%;padding:7px 10px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px"><option value="Diestro"'+(j.foot==='Diestro'?' selected':'')+'>Diestro</option><option value="Zurdo"'+(j.foot==='Zurdo'?' selected':'')+'>Zurdo</option><option value="Ambidiestro"'+(j.foot==='Ambidiestro'?' selected':'')+'>Ambidiestro</option></select></div><div><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Año</label><input type="number" id="ppj-year" value="'+(j.year||'')+'" style="width:100%;padding:7px 10px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px"></div><div><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Procede</label><input type="text" id="ppj-club" value="'+ppEsc(j.club_from)+'" style="width:100%;padding:7px 10px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px"></div></div><div style="margin-bottom:12px"><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Foto</label><div style="display:flex;align-items:center;gap:10px"><div id="ppj-photo-preview" style="width:56px;height:56px;border-radius:50%;background:#0f172a;border:2px dashed #334155;display:flex;align-items:center;justify-content:center;overflow:hidden;flex-shrink:0">'+(_ppJugadorPhoto?'<img src="'+_ppJugadorPhoto+'" style="width:100%;height:100%;object-fit:cover">':'<span style="font-size:20px;color:#475569">📷</span>')+'</div><div style="display:flex;flex-direction:column;gap:4px"><button type="button" onclick="document.getElementById(\'ppj-photo-input\').click()" style="padding:5px 12px;background:#1e293b;border:1px solid #334155;color:#94a3b8;border-radius:6px;cursor:pointer;font-size:11px">📷 Subir foto</button>'+(_ppJugadorPhoto?'<button type="button" onclick="ppQuitarFotoJugador()" style="padding:5px 12px;background:#7f1d1d;border:1px solid #dc2626;color:#fca5a5;border-radius:6px;cursor:pointer;font-size:11px">Quitar</button>':'')+'</div></div><input type="file" id="ppj-photo-input" accept="image/*" style="display:none" onchange="ppSubirFotoJugador(this)"></div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:12px"><div><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">PJ</label><input type="number" id="ppj-games" value="'+(j.games||'')+'" min="0" style="width:100%;padding:7px 10px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px"></div><div><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Min</label><input type="number" id="ppj-minutes" value="'+(j.minutes||'')+'" min="0" style="width:100%;padding:7px 10px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px"></div><div><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Goles</label><input type="number" id="ppj-goals" value="'+(j.goals||'')+'" min="0" style="width:100%;padding:7px 10px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px"></div></div><div style="margin-bottom:12px"><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Archivos</label><div id="ppj-media-list" style="margin-bottom:6px">'+ppRenderJugadorMedia(j.media||[])+'</div><button type="button" onclick="ppAgregarMediaJugador()" style="padding:5px 12px;background:#0f172a;border:1px solid #334155;color:#94a3b8;border-radius:6px;cursor:pointer;font-size:11px">+ Añadir</button></div>'+ppRenderVigilantesPicker(_ppJugadorVig)+'<div style="margin-bottom:12px"><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Análisis</label><textarea id="ppj-analysis" rows="3" style="width:100%;padding:8px 10px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px;resize:vertical">'+ppEsc(j.analysis)+'</textarea></div><div style="display:flex;gap:8px;justify-content:flex-end">'+(esE?'<button onclick="ppEliminarJugador('+idx+')" style="padding:7px 14px;background:#7f1d1d;border:1px solid #dc2626;color:#fca5a5;border-radius:6px;cursor:pointer;font-size:12px;margin-right:auto">Eliminar</button>':'')+'<button onclick="ppCerrarFormJugador()" style="padding:7px 16px;background:#1e293b;border:1px solid #475569;color:#9ca3af;border-radius:6px;cursor:pointer;font-size:12px">Cancelar</button><button onclick="ppGuardarJugador()" style="padding:7px 16px;background:#3b82f6;border:none;color:#fff;border-radius:6px;cursor:pointer;font-size:12px;font-weight:600">'+(esE?'Guardar':'Añadir')+'</button></div></div>';area.scrollIntoView({behavior:'smooth',block:'nearest'})}
function ppCerrarFormJugador(){var a=document.getElementById('pp-jugador-form-area');if(a)a.style.display='none';pp.jugadorEditIdx=-1}
async function ppGuardarJugador(){var name=document.getElementById('ppj-name').value.trim();if(!name){showToast('Nombre obligatorio');return}var j={name:name,number:document.getElementById('ppj-number').value?parseInt(document.getElementById('ppj-number').value):null,position:document.getElementById('ppj-position').value||'',foot:document.getElementById('ppj-foot').value||'Diestro',year:document.getElementById('ppj-year').value?parseInt(document.getElementById('ppj-year').value):null,club_from:document.getElementById('ppj-club').value.trim()||'',games:document.getElementById('ppj-games').value?parseInt(document.getElementById('ppj-games').value):null,minutes:document.getElementById('ppj-minutes').value?parseInt(document.getElementById('ppj-minutes').value):null,goals:document.getElementById('ppj-goals').value?parseInt(document.getElementById('ppj-goals').value):null,analysis:document.getElementById('ppj-analysis').value.trim()||'',photo:_ppJugadorPhoto||'',vigilantes:_ppJugadorVig.slice(),media:_ppJugadorMedia.slice()};var jug=pp.planActual.rival_players||[];if(pp.jugadorEditIdx>=0)jug[pp.jugadorEditIdx]=j;else jug.push(j);try{await (await ppPlanReal()).from('match_plans').update({rival_players:jug,updated_at:new Date().toISOString()}).eq('id',pp.planActual.id);pp.planActual.rival_players=jug;showToast(pp.jugadorEditIdx>=0?'Actualizado':'Añadido');ppCerrarFormJugador();ppMostrarTab('jugadores')}catch(e){showToast('Error: '+e.message)}}
async function ppEliminarJugador(idx){if(!confirm('¿Eliminar?'))return;var jug=pp.planActual.rival_players||[];jug.splice(idx,1);try{await (await ppPlanReal()).from('match_plans').update({rival_players:jug,updated_at:new Date().toISOString()}).eq('id',pp.planActual.id);pp.planActual.rival_players=jug;ppCerrarFormJugador();ppMostrarTab('jugadores')}catch(e){showToast('Error: '+e.message)}}

// === TAB: FASES RIVAL ===
function ppGetFases(){var f=pp.planActual.tactical_phases;if(f&&Array.isArray(f)&&f.length)return f;var cd=clubData&&Array.isArray(clubData.pp_fases_default)&&clubData.pp_fases_default.length?clubData.pp_fases_default:null;if(cd)return cd.map(function(t,i){return{id:'c'+i,title:String(t),notes:'',media:[]}});return PP_FASES_DEFAULT.map(function(x){return{id:x.id,title:x.title,notes:'',media:[]}})}
function ppRenderFases(){var fases=ppGetFases();var cols=['#0f6e56','#085041','#993c1d','#0c447c','#3c3489','#712b13'];var h='<div style="background:#0f172a;border:1px solid #1e3a5f;border-radius:12px;padding:20px"><h3 style="margin:0 0 6px;color:#e2e8f0;font-size:16px">⚽ Fases del juego rival</h3><p style="margin:0 0 16px;font-size:12px;color:#64748b">Analiza cada fase. Puedes renombrar, añadir o quitar fases según tu modelo.</p><div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px"><button onclick="ppAnadirFase()" style="padding:6px 14px;background:#3b82f6;border:none;color:#fff;border-radius:8px;cursor:pointer;font-size:12px;font-weight:600">+ Añadir fase</button><button onclick="ppGuardarFasesDefecto()" style="padding:6px 14px;background:#1e293b;border:1px solid #334155;color:#94a3b8;border-radius:8px;cursor:pointer;font-size:12px" title="Los nuevos planes de partido usaran estas fases">💾 Usar como mis fases por defecto</button>'+(clubData&&clubData.pp_fases_default?'<button onclick="ppRestaurarFasesDefecto()" style="padding:6px 14px;background:none;border:1px solid #334155;color:#64748b;border-radius:8px;cursor:pointer;font-size:12px">↺ Volver a la lista estandar</button>':'')+'</div>';fases.forEach(function(f,i){var mh='';if(f.media&&f.media.length){mh='<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px">';f.media.forEach(function(m,mi){if(m.type==='image'&&m.url){mh+='<div style="display:inline-flex;flex-direction:column;align-items:center;background:#0f172a;border:1px solid #334155;border-radius:8px;padding:6px;position:relative;max-width:160px"><img src="'+m.url+'" onclick="ppVerImagenFase('+i+','+mi+')" style="width:150px;height:auto;border-radius:6px;cursor:pointer"><div style="font-size:10px;margin-top:4px;color:#94a3b8;max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+ppEsc(m.title||'')+'</div><button onclick="ppEliminarMediaFase('+i+','+mi+')" style="position:absolute;top:2px;right:2px;background:#7f1d1d;border:none;color:#fca5a5;cursor:pointer;font-size:10px;width:18px;height:18px;border-radius:50%;display:flex;align-items:center;justify-content:center">✕</button></div>'}else{mh+='<div style="display:flex;align-items:center;gap:6px;background:#0f172a;border:1px solid #334155;border-radius:6px;padding:5px 10px;font-size:11px"><span style="font-size:14px">'+(m.type==='video'?'🎬':'🔗')+'</span><a href="'+ppEsc(m.url)+'" target="_blank" style="color:#60a5fa;text-decoration:none;max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+ppEsc(m.title||'Media')+'</a><button onclick="ppEliminarMediaFase('+i+','+mi+')" style="background:none;border:none;color:#ef4444;cursor:pointer;font-size:14px">✕</button></div>'}});mh+='</div>'}h+='<div style="background:#1e293b;border-left:4px solid '+cols[i%cols.length]+';border-radius:0 8px 8px 0;padding:14px;margin-bottom:10px"><div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px"><div style="display:flex;align-items:center;gap:6px;min-width:0"><div style="font-size:13px;font-weight:600;color:#e2e8f0">'+ppEsc(f.title)+'</div><button onclick="ppRenombrarFase('+i+')" title="Renombrar" style="background:none;border:none;color:#64748b;cursor:pointer;font-size:12px;padding:2px">✏️</button><button onclick="ppEliminarFase('+i+')" title="Eliminar fase" style="background:none;border:none;color:#64748b;cursor:pointer;font-size:12px;padding:2px">🗑️</button></div><button onclick="ppAgregarMediaFase('+i+')" style="padding:4px 10px;background:#0f172a;border:1px solid #334155;color:#94a3b8;border-radius:6px;cursor:pointer;font-size:11px">+ Video/Imagen</button></div><textarea id="pp-fase-'+i+'" onchange="ppGuardarFase('+i+',this.value)" rows="3" placeholder="Notas..." style="width:100%;padding:8px 10px;background:#0f172a;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px;resize:vertical">'+ppEsc(f.notes)+'</textarea>'+mh+'</div>'});return h+'</div>'}
async function ppGuardarFase(i,v){var f=ppGetFases();f[i].notes=v||'';try{await (await ppPlanReal()).from('match_plans').update({tactical_phases:f,updated_at:new Date().toISOString()}).eq('id',pp.planActual.id);pp.planActual.tactical_phases=f}catch(e){showToast('Error: '+e.message)}}
function ppAgregarMediaFase(idx){var fc=ppGetFases()[idx];if(fc.media&&fc.media.length>=PP_MAX_MEDIA_POR_FASE){showToast('Max '+PP_MAX_MEDIA_POR_FASE);return}ppAbrirModalMedia('pp-media-overlay',function(url,title,tipo){ppSaveMediaFase(idx,url,title,tipo)})}
async function ppSaveMediaFase(idx,url,title,tipo){var f=ppGetFases();if(!f[idx].media)f[idx].media=[];f[idx].media.push({url:url,title:title,type:tipo});try{await (await ppPlanReal()).from('match_plans').update({tactical_phases:f,updated_at:new Date().toISOString()}).eq('id',pp.planActual.id);pp.planActual.tactical_phases=f;showToast('Añadido');ppMostrarTab('fases')}catch(e){showToast('Error: '+e.message)}}
async function ppEliminarMediaFase(fi,mi){var f=ppGetFases();f[fi].media.splice(mi,1);try{await (await ppPlanReal()).from('match_plans').update({tactical_phases:f,updated_at:new Date().toISOString()}).eq('id',pp.planActual.id);pp.planActual.tactical_phases=f;ppMostrarTab('fases')}catch(e){showToast('Error: '+e.message)}}

// === TAB: PLAN TACTICO PROPIO ===
function ppGetOurPhases(){return (pp.planActual.weekly_map||{}).our_phases||{}}
async function ppSaveOurPhases(phases){var wm=pp.planActual.weekly_map||{};wm.our_phases=phases;try{await (await ppPlanReal()).from('match_plans').update({weekly_map:wm,updated_at:new Date().toISOString()}).eq('id',pp.planActual.id);pp.planActual.weekly_map=wm}catch(e){showToast('Error: '+e.message)}}
function ppRenderTactica(){var p=pp.planActual;var phases=ppGetOurPhases();var h='<div style="background:#0f172a;border:1px solid #1e3a5f;border-radius:12px;padding:20px"><div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px"><h3 style="margin:0;color:#e2e8f0;font-size:16px">⚔️ Plan Táctico Propio</h3><div><label style="font-size:12px;color:#9ca3af;margin-right:8px">Formación:</label>'+ppSelectFormacion('pp-of',p.our_formation,"ppGuardarCampo(\'our_formation\',this.value)")+'</div></div>';PP_OUR_SECTIONS.forEach(function(sec){if(sec.type==='title'){h+='<div style="margin-top:16px;margin-bottom:8px;display:flex;align-items:center;gap:8px"><div style="width:4px;height:20px;background:'+sec.color+';border-radius:2px"></div><span style="font-size:14px;font-weight:700;color:'+sec.color+';text-transform:uppercase;letter-spacing:0.5px">'+sec.label+'</span></div>'}else{var data=phases[sec.id]||{notes:'',media:[]};h+='<div style="background:#1e293b;border-left:4px solid '+sec.color+';border-radius:0 8px 8px 0;padding:14px;margin-bottom:8px"><div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px"><div style="font-size:13px;font-weight:600;color:#e2e8f0">'+ppEsc(sec.title)+'</div><button onclick="ppAgregarMediaOur(\''+sec.id+'\')" style="padding:4px 10px;background:#0f172a;border:1px solid #334155;color:#94a3b8;border-radius:6px;cursor:pointer;font-size:11px">+ Video/Imagen</button></div><textarea onchange="ppGuardarOurFase(\''+sec.id+'\',this.value)" rows="3" placeholder="Notas..." style="width:100%;padding:8px 10px;background:#0f172a;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px;resize:vertical">'+ppEsc(data.notes)+'</textarea>';if(data.media&&data.media.length){h+='<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px">';data.media.forEach(function(m,mi){if(m.type==='image'&&m.url){h+='<div style="display:inline-flex;flex-direction:column;align-items:center;background:#0f172a;border:1px solid #334155;border-radius:8px;padding:6px;position:relative;max-width:160px"><img src="'+m.url+'" onclick="ppVerImagenOur(\''+sec.id+'\','+mi+')" style="width:150px;height:auto;border-radius:6px;cursor:pointer"><div style="font-size:10px;margin-top:4px;color:#94a3b8;max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+ppEsc(m.title||'')+'</div><button onclick="ppEliminarMediaOur(\''+sec.id+'\','+mi+')" style="position:absolute;top:2px;right:2px;background:#7f1d1d;border:none;color:#fca5a5;cursor:pointer;font-size:10px;width:18px;height:18px;border-radius:50%;display:flex;align-items:center;justify-content:center">✕</button></div>'}else{h+='<div style="display:flex;align-items:center;gap:6px;background:#0f172a;border:1px solid #334155;border-radius:6px;padding:5px 10px;font-size:11px"><span style="font-size:14px">'+(m.type==='video'?'🎬':'🔗')+'</span><a href="'+ppEsc(m.url)+'" target="_blank" style="color:#60a5fa;text-decoration:none">'+ppEsc(m.title||'Media')+'</a><button onclick="ppEliminarMediaOur(\''+sec.id+'\','+mi+')" style="background:none;border:none;color:#ef4444;cursor:pointer;font-size:14px">✕</button></div>'}});h+='</div>'}h+='</div>'}});return h+'</div>'}
async function ppGuardarOurFase(secId,valor){var phases=ppGetOurPhases();if(!phases[secId])phases[secId]={notes:'',media:[]};phases[secId].notes=valor||'';await ppSaveOurPhases(phases)}
function ppAgregarMediaOur(secId){ppAbrirModalMedia('pp-our-media',function(url,title,tipo){var phases=ppGetOurPhases();if(!phases[secId])phases[secId]={notes:'',media:[]};if(!phases[secId].media)phases[secId].media=[];phases[secId].media.push({url:url,title:title,type:tipo});ppSaveOurPhases(phases).then(function(){showToast('Añadido');ppMostrarTab('tactica')})})}
async function ppEliminarMediaOur(secId,mi){var phases=ppGetOurPhases();if(phases[secId]&&phases[secId].media){phases[secId].media.splice(mi,1);await ppSaveOurPhases(phases);ppMostrarTab('tactica')}}

// === TAB: ABPs ===
function ppGetAbpCards(){return((pp.planActual.weekly_map||{}).abp_cards)||[]}
async function ppSaveAbpCards(cards){var wm=pp.planActual.weekly_map||{};wm.abp_cards=cards;try{await (await ppPlanReal()).from('match_plans').update({weekly_map:wm,updated_at:new Date().toISOString()}).eq('id',pp.planActual.id);pp.planActual.weekly_map=wm}catch(e){showToast('Error: '+e.message)}}
function ppNewAbpCard(){return{id:'abp_'+Date.now(),name:'',tipo:'ofensiva',subtipo:'corner',espacio:'',perfil:'',distancia:'',of_remate:[],of_ejecuta:[],of_rechace:[],of_atras:[],of_en_corto:[],sena:'',marcas:[],df_palo:[],df_corta:[],df_al_saque:[],df_zona:[],df_rechace:[],df_arriba:[],df_barrera:[],explicacion:'',imagen:'',video:''}}
var PP_ABP_GRUPOS=[{k:'po',de:'propia',tipo:'ofensiva',label:'Ofensiva propia',color:'#22c55e'},{k:'pd',de:'propia',tipo:'defensiva',label:'Defensiva propia',color:'#3b82f6'},{k:'ro',de:'rival',tipo:'ofensiva',label:'Ofensiva rival',color:'#ef4444'},{k:'rd',de:'rival',tipo:'defensiva',label:'Defensiva rival',color:'#f59e0b'}];
function ppAbpGrupo(c){var de=(c&&c.de==='rival')?'rival':'propia';var tipo=(c&&c.tipo==='defensiva')?'defensiva':'ofensiva';for(var i=0;i<PP_ABP_GRUPOS.length;i++){if(PP_ABP_GRUPOS[i].de===de&&PP_ABP_GRUPOS[i].tipo===tipo)return PP_ABP_GRUPOS[i]}return PP_ABP_GRUPOS[0]}
function ppAbpFiltrar(k){pp.abpFiltro=k;ppMostrarTab('abp')}
function ppRenderABPs(){var cards=ppGetAbpCards();var filtro=pp.abpFiltro||'todas';var cuenta={};PP_ABP_GRUPOS.forEach(function(g){cuenta[g.k]=0});cards.forEach(function(c){cuenta[ppAbpGrupo(c).k]++});var h='<div style="background:#0f172a;border:1px solid #1e3a5f;border-radius:12px;padding:20px">';h+='<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;flex-wrap:wrap;gap:8px"><h3 style="margin:0;color:#e2e8f0;font-size:16px">🎯 Acciones a Balón Parado ('+cards.length+')</h3><div style="display:flex;gap:8px;flex-wrap:wrap"><button onclick="ppAbpImprimirAbrir()" style="padding:8px 16px;background:#0f172a;border:1px solid #7c3aed;color:#c4b5fd;border-radius:8px;cursor:pointer;font-size:12px;font-weight:600">🖨 Imprimir</button><button onclick="ppMostrarResumenJugadores()" style="padding:8px 16px;background:#0f172a;border:1px solid #f59e0b;color:#f59e0b;border-radius:8px;cursor:pointer;font-size:12px;font-weight:600">📊 Resumen jugador</button><button onclick="ppAbrirFormAbp(-1)" style="padding:8px 16px;background:#a855f7;border:none;color:#fff;border-radius:8px;cursor:pointer;font-size:13px;font-weight:600">+ Nueva ABP</button></div></div>';function chip(k,label,n,color){var on=filtro===k;return '<button onclick="ppAbpFiltrar(\''+k+'\')" style="padding:6px 12px;border-radius:16px;cursor:pointer;font-size:12px;font-weight:600;border:1px solid '+(on?color:'#334155')+';background:'+(on?color:'#1e293b')+';color:'+(on?'#0f172a':'#cbd5e1')+'">'+label+' ('+n+')</button>'}h+='<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:16px">'+chip('todas','Todas',cards.length,'#e2e8f0');PP_ABP_GRUPOS.forEach(function(g){h+=chip(g.k,g.label,cuenta[g.k],g.color)});h+='</div>';h+='<div id="pp-abp-form-area" style="display:none;margin-bottom:16px"></div>';if(!cards.length)h+='<div style="padding:16px;background:#1e293b;border-radius:8px;text-align:center;color:#94a3b8;font-size:12px">Sin ABPs todavía. Pulsa «+ Nueva ABP».</div>';PP_ABP_GRUPOS.forEach(function(g){if(filtro!=='todas'&&filtro!==g.k)return;if(filtro==='todas'&&!cuenta[g.k])return;h+='<div style="margin-bottom:20px"><div style="display:flex;align-items:center;gap:8px;margin-bottom:10px"><div style="width:4px;height:18px;background:'+g.color+';border-radius:2px"></div><span style="font-size:13px;font-weight:700;color:'+g.color+';text-transform:uppercase">'+g.label+' ('+cuenta[g.k]+')</span></div>';if(!cuenta[g.k])h+='<div style="padding:16px;background:#1e293b;border-radius:8px;text-align:center;color:#94a3b8;font-size:12px">No hay ninguna ABP de este tipo</div>';else{h+='<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:8px">';cards.forEach(function(c,i){if(ppAbpGrupo(c).k===g.k)h+=ppRenderAbpCard(c,i)});h+='</div>'}h+='</div>'});return h+'</div>'}
function ppMostrarResumenJugadores(){var cards=ppGetAbpCards().filter(function(c){return c.de!=='rival'});if(!cards.length){showToast('No hay ABPs propias');return}var jugP=pp.plantilla;var jugR=(pp.planActual.rival_players||[]).map(function(j,i){return{id:'r_'+i,number:j.number,name:j.name}});var mapa={};function addEntry(pid,abpName,rol,jugadores){if(!pid)return;if(!mapa[pid]){var p=jugadores.find(function(j){return j.id===pid});mapa[pid]={name:p?((p.number?'#'+p.number+' ':'')+p.name):pid,entries:[],esRival:jugadores===jugR}}mapa[pid].entries.push({abp:abpName,rol:rol})}cards.forEach(function(c){var tags=[c.subtipo,c.espacio,c.perfil].filter(Boolean).join(' ');var label=(c.name||'ABP')+' ('+tags+')';if(c.tipo==='ofensiva'){PP_ABP_ROLES_OF.forEach(function(r){(c['of_'+r]||[]).forEach(function(pid){addEntry(pid,label,PP_ABP_ROLES_OF_LABELS[r],jugP)})})}if(c.tipo==='defensiva'){(c.marcas||[]).forEach(function(m){if(m.propio_id){var rn=jugR.find(function(j){return j.id===m.rival_idx});addEntry(m.propio_id,label,'Marca a '+(rn?rn.name:'?'),jugP)}if(m.rival_idx){var pn=jugP.find(function(j){return j.id===m.propio_id});addEntry(m.rival_idx,label,'Marcado por '+(pn?pn.name:'?'),jugR)}});PP_ABP_ROLES_DF.forEach(function(r){(c['df_'+r]||[]).forEach(function(pid){addEntry(pid,label,PP_ABP_ROLES_DF_LABELS[r],jugP)})});(c.df_barrera||[]).forEach(function(pid){addEntry(pid,label,'Barrera',jugP)})}});var propios=[];var rivales=[];Object.keys(mapa).forEach(function(pid){if(mapa[pid].esRival)rivales.push(mapa[pid]);else propios.push(mapa[pid])});propios.sort(function(a,b){return a.name.localeCompare(b.name)});rivales.sort(function(a,b){return a.name.localeCompare(b.name)});var prev=document.getElementById('pp-resumen-overlay');if(prev)prev.remove();var ov=document.createElement('div');ov.id='pp-resumen-overlay';ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px';ov.onclick=function(e){if(e.target===ov)ov.remove()};var h='<div style="background:#0f172a;border:1px solid #1e3a5f;border-radius:12px;max-width:700px;width:100%;max-height:85vh;display:flex;flex-direction:column"><div style="padding:16px 20px;border-bottom:1px solid #1e3a5f;display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0;color:#e2e8f0;font-size:16px">📊 Resumen ABPs por jugador</h3><button onclick="ppExportarResumenPDF()" style="padding:5px 12px;background:#4c1d95;border:1px solid #7c3aed;color:#c4b5fd;border-radius:6px;cursor:pointer;font-size:11px;font-weight:600;margin-left:auto;margin-right:8px">📄 PDF</button><button onclick="document.getElementById(\'pp-resumen-overlay\').remove()" style="background:none;border:none;color:#9ca3af;font-size:20px;cursor:pointer">✕</button></div><div style="flex:1;overflow-y:auto;padding:16px 20px">';if(propios.length){h+='<div style="display:flex;align-items:center;gap:8px;margin-bottom:12px"><div style="width:4px;height:18px;background:#22c55e;border-radius:2px"></div><span style="font-size:13px;font-weight:700;color:#22c55e;text-transform:uppercase">Mi equipo</span></div>';propios.forEach(function(p){h+='<div style="background:#1e293b;border:1px solid #334155;border-radius:10px;padding:12px;margin-bottom:8px"><div style="font-size:14px;font-weight:700;color:#e2e8f0;margin-bottom:8px">'+ppEsc(p.name)+' <span style="font-size:11px;color:#64748b;font-weight:400">('+p.entries.length+' ABP'+(p.entries.length>1?'s':'')+')</span></div>';p.entries.forEach(function(e){h+='<div style="display:flex;align-items:center;gap:8px;padding:4px 8px;margin-bottom:3px;background:#0f172a;border-radius:6px;font-size:12px"><span style="color:#f59e0b;font-weight:600;min-width:100px">'+ppEsc(e.rol)+'</span><span style="color:#94a3b8">→</span><span style="color:#e2e8f0">'+ppEsc(e.abp)+'</span></div>'});h+='</div>'})}if(rivales.length){h+='<div style="display:flex;align-items:center;gap:8px;margin:16px 0 12px"><div style="width:4px;height:18px;background:#ef4444;border-radius:2px"></div><span style="font-size:13px;font-weight:700;color:#ef4444;text-transform:uppercase">Rivales</span></div>';rivales.forEach(function(p){h+='<div style="background:#1e293b;border:1px solid #334155;border-radius:10px;padding:12px;margin-bottom:8px"><div style="font-size:14px;font-weight:700;color:#e2e8f0;margin-bottom:8px">'+ppEsc(p.name)+'</div>';p.entries.forEach(function(e){h+='<div style="display:flex;align-items:center;gap:8px;padding:4px 8px;margin-bottom:3px;background:#0f172a;border-radius:6px;font-size:12px"><span style="color:#3b82f6;font-weight:600;min-width:100px">'+ppEsc(e.rol)+'</span><span style="color:#94a3b8">→</span><span style="color:#e2e8f0">'+ppEsc(e.abp)+'</span></div>'});h+='</div>'})}if(!propios.length&&!rivales.length)h+='<div style="text-align:center;padding:30px;color:#64748b">Sin jugadores asignados</div>';h+='</div></div>';ov.innerHTML=h;document.body.appendChild(ov)}
function ppExportarResumenPDF(){var cards=ppGetAbpCards().filter(function(c){return c.de!=='rival'});if(!cards.length)return;var par=pp.partidoActual;if(!par)return;var jugP=pp.plantilla;var jugR=(pp.planActual.rival_players||[]).map(function(j,i){return{id:'r_'+i,number:j.number,name:j.name}});var mapa={};function addE(pid,abpName,rol,jugs,esR){if(!pid)return;if(!mapa[pid]){var p=jugs.find(function(j){return j.id===pid});mapa[pid]={name:p?((p.number?'#'+p.number+' ':'')+p.name):pid,entries:[],esRival:esR}}mapa[pid].entries.push({abp:abpName,rol:rol})}cards.forEach(function(c){var tags=[c.subtipo,c.espacio,c.perfil].filter(Boolean).join(' ');var label=(c.name||'ABP')+' ('+tags+')';if(c.tipo==='ofensiva')PP_ABP_ROLES_OF.forEach(function(r){(c['of_'+r]||[]).forEach(function(pid){addE(pid,label,PP_ABP_ROLES_OF_LABELS[r],jugP,false)})});if(c.tipo==='defensiva'){(c.marcas||[]).forEach(function(m){if(m.propio_id){var rn=jugR.find(function(j){return j.id===m.rival_idx});addE(m.propio_id,label,'Marca a '+(rn?rn.name:'?'),jugP,false)}});PP_ABP_ROLES_DF.forEach(function(r){(c['df_'+r]||[]).forEach(function(pid){addE(pid,label,PP_ABP_ROLES_DF_LABELS[r],jugP,false)})});(c.df_barrera||[]).forEach(function(pid){addE(pid,label,'Barrera',jugP,false)})}});var propios=[];Object.keys(mapa).forEach(function(pid){if(!mapa[pid].esRival)propios.push(mapa[pid])});propios.sort(function(a,b){return a.name.localeCompare(b.name)});var doc=new jspdf.jsPDF('p','mm','a4');var eL=par.home_away==='home';var miEq=(clubData&&clubData.name)||'Mi Equipo';doc.setFillColor(15,23,42);doc.rect(0,0,210,28,'F');doc.setFillColor(168,85,247);doc.rect(0,28,210,1.5,'F');doc.setTextColor(255,255,255);doc.setFontSize(16);doc.setFont('helvetica','bold');doc.text('RESUMEN ABPs POR JUGADOR',105,11,{align:'center'});doc.setFontSize(10);doc.setFont('helvetica','normal');doc.text((eL?miEq+' vs '+par.opponent:par.opponent+' vs '+miEq),105,18,{align:'center'});doc.setFontSize(8);doc.setTextColor(180,180,200);doc.text(new Date(par.match_date+'T12:00:00').toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long',year:'numeric'}),105,24,{align:'center'});var y=36;propios.forEach(function(p){if(y>265){doc.addPage();y=15}doc.setFillColor(30,41,59);doc.roundedRect(12,y,186,8,2,2,'F');doc.setTextColor(245,158,11);doc.setFontSize(10);doc.setFont('helvetica','bold');doc.text(p.name,16,y+5.5);doc.setTextColor(148,163,184);doc.setFontSize(8);doc.setFont('helvetica','normal');doc.text(p.entries.length+' ABP'+(p.entries.length>1?'s':''),194,y+5.5,{align:'right'});y+=11;p.entries.forEach(function(e){if(y>280){doc.addPage();y=15}doc.setFillColor(241,245,249);doc.roundedRect(16,y-1,178,6,1,1,'F');doc.setFontSize(8);doc.setFont('helvetica','bold');doc.setTextColor(168,85,247);doc.text(e.rol,18,y+3);doc.setFont('helvetica','normal');doc.setTextColor(100,116,139);doc.text('→',65,y+3);doc.setTextColor(50,50,50);doc.text(e.abp,72,y+3);y+=7});y+=4});var tp=doc.internal.getNumberOfPages();for(var i=1;i<=tp;i++){doc.setPage(i);doc.setFillColor(15,23,42);doc.rect(0,287,210,10,'F');doc.setFontSize(7);doc.setTextColor(100,116,139);doc.text('TopLiderCoach — Resumen ABPs',105,292,{align:'center'});doc.text(i+'/'+tp,195,292,{align:'right'})}doc.save('Resumen_ABPs_'+par.opponent.replace(/\s+/g,'_')+'.pdf');showToast('PDF generado')}
function ppRenderAbpCard(c,idx){var tags=[c.subtipo,c.espacio,c.perfil,c.distancia].filter(Boolean).join(' · ');var hasImg=c.imagen&&c.imagen.length>50;var grp=ppAbpGrupo(c);var color=grp.color;return '<div style="background:#1e293b;border:1px solid #334155;border-radius:10px;overflow:hidden;cursor:pointer" title="'+(ppAbpTieneMedia(c)?'Clic para verla':'Clic para editarla')+'" onclick="'+(ppAbpTieneMedia(c)?'ppAbpVer':'ppAbrirFormAbp')+'('+idx+')" onmouseenter="this.style.borderColor=\''+color+'\'" onmouseleave="this.style.borderColor=\'#334155\'">'+(hasImg?'<div style="width:100%;aspect-ratio:16/9;overflow:hidden;background:#0f172a"><img src="'+c.imagen+'" style="width:100%;height:100%;object-fit:cover"></div>':ppAbpMiniHtml(c))+'<div style="padding:10px"><div style="font-size:14px;font-weight:600;color:#e2e8f0;margin-bottom:4px">'+ppEsc(c.name||'Sin nombre')+'</div><div style="font-size:11px;color:'+color+';margin-bottom:4px;font-weight:600">'+grp.label+'</div>'+(tags?'<div style="font-size:10px;color:#64748b">'+ppEsc(tags)+'</div>':'')+(c.video?'<div style="font-size:10px;color:#f97316;margin-top:4px">🎬 Video</div>':'')+'<div style="display:flex;gap:4px;margin-top:6px;flex-wrap:wrap">'+(ppAbpTieneMedia(c)?'<button onclick="event.stopPropagation();ppAbpVer('+idx+')" style="padding:3px 8px;background:#0c4a6e;border:1px solid #38bdf8;color:#bae6fd;border-radius:4px;cursor:pointer;font-size:10px;font-weight:600">▶ Ver '+(c.video?(hasImg?(c.pizarra_anim>1?'video / animacion':'video / imagen'):'video'):(c.pizarra_anim>1?'animacion':'imagen'))+'</button>':'')+'<button onclick="event.stopPropagation();ppAbrirFormAbp('+idx+')" title="Editar esta ABP" style="padding:3px 8px;background:#1e293b;border:1px solid #f59e0b;color:#fcd34d;border-radius:4px;cursor:pointer;font-size:10px;font-weight:600">✏️ Editar</button><button title="Descargar PDF" onclick="event.stopPropagation();ppExportarAbpPDF('+idx+')" style="padding:3px 8px;background:#4c1d95;border:1px solid #7c3aed;color:#c4b5fd;border-radius:4px;cursor:pointer;font-size:10px;font-weight:600">📄 PDF</button><button onclick="event.stopPropagation();ppEliminarAbp('+idx+')" style="padding:3px 8px;background:#7f1d1d;border:1px solid #dc2626;color:#fca5a5;border-radius:4px;cursor:pointer;font-size:10px">Eliminar</button></div></div></div>'}
function ppAbpPlayerSelect(id,selected,usedIds,jugadores,label){var h='<div style="margin-bottom:6px"><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">'+label+'</label><div style="display:flex;flex-wrap:wrap;gap:4px" id="'+id+'-chips">';(selected||[]).forEach(function(pid,i){var p=jugadores.find(function(j){return j.id===pid});if(p)h+='<span style="display:flex;align-items:center;gap:4px;padding:3px 8px;background:#0f172a;border:1px solid #334155;border-radius:12px;font-size:11px;color:#e2e8f0">'+(p.number?'#'+p.number+' ':'')+ppEsc(ppNombreCorto(p.name))+'<button onclick="ppAbpRemovePlayer(\''+id+'\','+i+')" style="background:none;border:none;color:#ef4444;cursor:pointer;font-size:12px;padding:0">✕</button></span>'});h+='</div><select onchange="ppAbpAddPlayer(\''+id+'\',this.value);this.value=\'\'" style="margin-top:4px;padding:5px 8px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:12px;max-width:200px"><option value="">+ Añadir...</option>';jugadores.forEach(function(j){var disabled=usedIds.indexOf(j.id)>=0;h+='<option value="'+j.id+'"'+(disabled?' disabled style="color:#475569"':'')+'>'+( j.number?'#'+j.number+' ':'')+ppEsc(j.name)+(disabled?' (asignado)':'')+'</option>'});return h+'</select></div>'}
function ppAbrirFormAbp(idx){pp.abpEditIdx=idx;var cards=ppGetAbpCards();var c=idx>=0?JSON.parse(JSON.stringify(cards[idx])):ppNewAbpCard();if(idx<0){var gf=null;PP_ABP_GRUPOS.forEach(function(g){if(g.k===pp.abpFiltro)gf=g});if(gf){c.de=gf.de;c.tipo=gf.tipo}}if(!c.de)c.de='propia';c._deRoles=c.de;_ppAbpForm=c;ppRenderAbpForm()}
function ppRenderAbpForm(){var area=document.getElementById('pp-abp-form-area');if(!area)return;var c=_ppAbpForm;if(!c)return;var esE=pp.abpEditIdx>=0;var jugPropios=pp.plantilla;var jugRivales=(pp.planActual.rival_players||[]).map(function(j,i){return{id:'r_'+i,number:j.number,name:j.name,position:j.position}});var esRiv=c.de==='rival';var jugRoles=esRiv?jugRivales:jugPropios;var usedOf=[];PP_ABP_ROLES_OF.forEach(function(r){(c['of_'+r]||[]).forEach(function(pid){if(usedOf.indexOf(pid)<0)usedOf.push(pid)})});var usedDf=[];PP_ABP_ROLES_DF.forEach(function(r){(c['df_'+r]||[]).forEach(function(pid){if(usedDf.indexOf(pid)<0)usedDf.push(pid)})});(c.df_barrera||[]).forEach(function(pid){if(usedDf.indexOf(pid)<0)usedDf.push(pid)});(c.marcas||[]).forEach(function(m){var mid=esRiv?m.rival_idx:m.propio_id;if(mid&&usedDf.indexOf(mid)<0)usedDf.push(mid)});var h='<div style="background:#0f2744;border:1px solid #1e3a5f;border-radius:10px;padding:16px"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><h4 style="margin:0;color:#e2e8f0;font-size:14px">'+(esE?'Editar ABP':'Nueva ABP')+'</h4><button onclick="ppCerrarFormAbp()" style="background:none;border:none;color:#9ca3af;font-size:18px;cursor:pointer">✕</button></div>';h+='<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin-bottom:12px"><div><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Nombre *</label><input type="text" id="ppabp-name" value="'+ppEsc(c.name)+'" style="width:100%;padding:7px 10px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px"></div><div><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Tipo</label><select id="ppabp-tipo" onchange="ppAbpTipoChange(this.value)" style="width:100%;padding:7px 10px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px"><option value="ofensiva"'+(c.tipo==='ofensiva'?' selected':'')+'>⚡ Ofensiva</option><option value="defensiva"'+(c.tipo==='defensiva'?' selected':'')+'>🛡️ Defensiva</option></select></div><div><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">De quien</label><select id="ppabp-de" onchange="ppAbpDeChange(this.value)" style="width:100%;padding:7px 10px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px"><option value="propia"'+(c.de!=='rival'?' selected':'')+'>Nuestra</option><option value="rival"'+(c.de==='rival'?' selected':'')+'>Del rival</option></select></div><div><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Subtipo</label><select id="ppabp-subtipo" style="width:100%;padding:7px 10px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px"><option value="corner"'+(c.subtipo==='corner'?' selected':'')+'>Córner</option><option value="falta"'+(c.subtipo==='falta'?' selected':'')+'>Falta</option><option value="saque_banda"'+(c.subtipo==='saque_banda'?' selected':'')+'>Saque de banda</option><option value="penalti"'+(c.subtipo==='penalti'?' selected':'')+'>Penalti</option></select></div><div><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Espacio</label><select id="ppabp-espacio" style="width:100%;padding:7px 10px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px"><option value="">--</option><option value="lateral"'+(c.espacio==='lateral'?' selected':'')+'>Lateral</option><option value="central"'+(c.espacio==='central'?' selected':'')+'>Central</option></select></div><div><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Perfil</label><select id="ppabp-perfil" style="width:100%;padding:7px 10px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px"><option value="">--</option><option value="izquierda"'+(c.perfil==='izquierda'?' selected':'')+'>Izquierda</option><option value="derecha"'+(c.perfil==='derecha'?' selected':'')+'>Derecha</option></select></div><div><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Distancia</label><select id="ppabp-distancia" style="width:100%;padding:7px 10px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px"><option value="">--</option><option value="cercana"'+(c.distancia==='cercana'?' selected':'')+'>Cercana</option><option value="media"'+(c.distancia==='media'?' selected':'')+'>Media</option><option value="lejana"'+(c.distancia==='lejana'?' selected':'')+'>Lejana</option></select></div></div>';if(c.tipo==='ofensiva'){h+='<div style="border-top:1px solid #1e3a5f;padding-top:12px;margin-bottom:12px"><div style="font-size:12px;font-weight:700;color:#22c55e;text-transform:uppercase;margin-bottom:8px">Roles ofensivos'+(esRiv?' del rival':'')+'</div>';PP_ABP_ROLES_OF.forEach(function(r){h+=ppAbpPlayerSelect('ppabp-of-'+r,c['of_'+r]||[],usedOf,jugRoles,PP_ABP_ROLES_OF_LABELS[r])});h+='<div style="margin-top:8px"><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Seña</label><input type="text" id="ppabp-sena" value="'+ppEsc(c.sena||'')+'" placeholder="Ej: Levanto el brazo..." style="width:100%;padding:7px 10px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px"></div></div>'}if(c.tipo==='defensiva'){h+='<div style="border-top:1px solid #1e3a5f;padding-top:12px;margin-bottom:12px"><div style="font-size:12px;font-weight:700;color:#3b82f6;text-transform:uppercase;margin-bottom:8px">'+(esRiv?'Marcas — que rival marca a cada jugador nuestro':'Marcas — Emparejar jugadores')+'</div>';var marcas=c.marcas||[];var usedRivals={};var usedPropiosMarca={};marcas.forEach(function(m){if(m.rival_idx)usedRivals[m.rival_idx]=true;if(m.propio_id)usedPropiosMarca[m.propio_id]=true});for(var mi=0;mi<7;mi++){var marca=marcas[mi]||{rival_idx:'',propio_id:''};h+='<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;padding:6px 10px;background:#0f172a;border:1px solid #1e293b;border-radius:6px"><span style="font-size:11px;color:#64748b;font-weight:600;min-width:60px">Marca '+(mi+1)+'</span><select id="ppabp-marca-r-'+mi+'" onchange="ppAbpMarcaChange()" style="flex:1;padding:5px 8px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:12px"><option value="">Rival...</option>';jugRivales.forEach(function(j){var yaU=usedRivals[j.id]&&marca.rival_idx!==j.id;h+='<option value="'+j.id+'"'+(marca.rival_idx===j.id?' selected':'')+(yaU?' disabled style="color:#475569"':'')+'>'+( j.number?'#'+j.number+' ':'')+ppEsc(j.name)+(yaU?' (asignado)':'')+'</option>'});h+='</select><span style="color:#f59e0b;font-size:14px">⚔️</span><select id="ppabp-marca-p-'+mi+'" onchange="ppAbpMarcaChange()" style="flex:1;padding:5px 8px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:12px"><option value="">Propio...</option>';jugPropios.forEach(function(j){var yaU=usedPropiosMarca[j.id]&&marca.propio_id!==j.id;h+='<option value="'+j.id+'"'+(marca.propio_id===j.id?' selected':'')+(yaU?' disabled style="color:#475569"':'')+'>'+( j.number?'#'+j.number+' ':'')+ppEsc(j.name)+(yaU?' (asignado)':'')+'</option>'});h+='</select></div>'}h+='<div style="font-size:12px;font-weight:700;color:#3b82f6;text-transform:uppercase;margin:12px 0 8px">Roles defensivos'+(esRiv?' del rival':'')+'</div>';PP_ABP_ROLES_DF.forEach(function(r){h+=ppAbpPlayerSelect('ppabp-df-'+r,c['df_'+r]||[],usedDf,jugRoles,PP_ABP_ROLES_DF_LABELS[r])});h+=ppAbpPlayerSelect('ppabp-df-barrera',c.df_barrera||[],usedDf,jugRoles,'Barrera (1-7)');h+='</div>'}h+='<div style="margin-bottom:12px"><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Explicación</label><textarea id="ppabp-explicacion" rows="3" style="width:100%;padding:8px 10px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px;resize:vertical">'+ppEsc(c.explicacion)+'</textarea></div>';h+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px"><div><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Imagen (PNG)</label>';if(c.imagen){h+='<div style="position:relative;display:inline-block"><img src="'+c.imagen+'" style="max-width:100%;max-height:200px;border-radius:8px;cursor:pointer" onclick="ppMostrarVisor(_ppAbpForm.imagen)"><button onclick="ppAbpQuitarImagen()" style="position:absolute;top:4px;right:4px;background:#7f1d1d;border:none;color:#fca5a5;cursor:pointer;font-size:10px;width:20px;height:20px;border-radius:50%">✕</button></div>'}else{h+='<div style="padding:20px;background:#1e293b;border:2px dashed #334155;border-radius:8px;text-align:center;cursor:pointer" onclick="document.getElementById(\'ppabp-img-input\').click()"><div style="font-size:24px;color:#475569;margin-bottom:4px">🖼️</div><div style="font-size:11px;color:#64748b">Clic para subir</div></div>'}h+='<input type="file" id="ppabp-img-input" accept="image/*" style="display:none" onchange="ppAbpSubirImagen(this)">';h+='<div style="margin-top:8px;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button onclick="ppAbpAbrirPizarra()" style="padding:6px 12px;background:#1e293b;border:1px solid #7c3aed;color:#c4b5fd;border-radius:6px;cursor:pointer;font-size:12px;font-weight:600">🎨 Desde pizarra</button>'+(c.pizarra_item_id?'<span style="font-size:11px;color:#a78bfa">Vinculada a '+ppEsc(c.pizarra_nombre||'pizarra')+' · se actualiza sola</span>':'<span style="font-size:11px;color:#64748b">Elige una fase de un proyecto de pizarra; si la editas allí, cambia aquí</span>')+'</div></div>';h+='<div><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Video</label>';if(c.video){var esDataV=c.video.indexOf('data:')===0;h+='<div style="display:flex;align-items:center;gap:8px;padding:8px;background:#1e293b;border:1px solid #334155;border-radius:6px"><span style="font-size:14px">🎬</span><a href="'+(esDataV?'#':ppEsc(c.video))+'" '+(esDataV?'':'target="_blank"')+' style="color:#60a5fa;text-decoration:none;flex:1;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+ppEsc(c.video.substring(0,60))+'</a><button onclick="_ppAbpForm.video=\'\';ppCollectAbpFormData();ppRenderAbpForm()" style="background:none;border:none;color:#ef4444;cursor:pointer;font-size:14px">✕</button></div>'}else{h+='<button onclick="ppAbpAgregarVideo()" style="padding:10px;width:100%;background:#1e293b;border:2px dashed #334155;border-radius:8px;color:#64748b;cursor:pointer;font-size:12px">🎬 Añadir video</button>'}h+='<input type="hidden" id="ppabp-video" value="'+ppEsc(c.video)+'"></div></div>';h+='<div style="display:flex;gap:8px;justify-content:flex-end">';if(esE)h+='<button onclick="ppEliminarAbp('+pp.abpEditIdx+')" style="padding:7px 14px;background:#7f1d1d;border:1px solid #dc2626;color:#fca5a5;border-radius:6px;cursor:pointer;font-size:12px;margin-right:auto">Eliminar</button>';h+='<button onclick="ppCerrarFormAbp()" style="padding:7px 16px;background:#1e293b;border:1px solid #475569;color:#9ca3af;border-radius:6px;cursor:pointer;font-size:12px">Cancelar</button><button onclick="ppGuardarAbp()" style="padding:7px 16px;background:#a855f7;border:none;color:#fff;border-radius:6px;cursor:pointer;font-size:12px;font-weight:600">'+(esE?'Guardar':'Crear ABP')+'</button></div></div>';area.style.display='block';area.innerHTML=h;area.scrollIntoView({behavior:'smooth',block:'nearest'})}
function ppAbpTipoChange(val){_ppAbpForm.tipo=val;ppCollectAbpFormData();ppRenderAbpForm()}
function ppAbpDeChange(val){ppCollectAbpFormData();var c=_ppAbpForm;if(!c)return;var antes=c._deRoles||'propia';c.de=val;if(antes!==val){PP_ABP_ROLES_OF.forEach(function(r){c['of_'+r]=[]});PP_ABP_ROLES_DF.forEach(function(r){c['df_'+r]=[]});c.df_barrera=[]}c._deRoles=val;ppRenderAbpForm()}
function ppAbpMarcaChange(){ppCollectAbpFormData();ppRenderAbpForm()}
function ppAbpAddPlayer(fieldId,playerId){if(!playerId)return;var key=fieldId.replace('ppabp-','').replace(/-/g,'_');if(!_ppAbpForm[key])_ppAbpForm[key]=[];if(_ppAbpForm[key].indexOf(playerId)<0)_ppAbpForm[key].push(playerId);ppCollectAbpFormData();ppRenderAbpForm()}
function ppAbpRemovePlayer(fieldId,idx){var key=fieldId.replace('ppabp-','').replace(/-/g,'_');if(_ppAbpForm[key])_ppAbpForm[key].splice(idx,1);ppCollectAbpFormData();ppRenderAbpForm()}
async function ppAbpSubirImagen(input){var file=input.files[0];if(!file)return;try{var dataUrl=await ppComprimirImagen(file,1400);_ppAbpForm.imagen=dataUrl;_ppAbpForm.pizarra_item_id=null;_ppAbpForm.pizarra_nombre='';_ppAbpForm.pizarra_anim=0;ppCollectAbpFormData();ppRenderAbpForm()}catch(e){showToast('Error: '+e.message)}}
function ppAbpQuitarImagen(){_ppAbpForm.imagen='';_ppAbpForm.pizarra_item_id=null;_ppAbpForm.pizarra_nombre='';_ppAbpForm.pizarra_anim=0;ppCollectAbpFormData();ppRenderAbpForm()}

// === ABP desde pizarra (proyectos) ===
// Convierte la miniatura del item (data URL o SVG en texto) a PNG data URL
function ppThumbADataUrl(thumb){
    return new Promise(function(resolve){
        if(!thumb){resolve('');return}
        var esData=thumb.trim().indexOf('data:')===0;
        if(!esData){
            // Dibujo vectorial sin medidas propias (width="100%"): darle 1200 px de ancho
            // y el alto que le corresponda segun su viewBox, para que no salga borroso
            try{
                var raiz=(thumb.match(/<svg[^>]*>/)||[''])[0];
                if(raiz){
                    var vb=(raiz.match(/viewBox="([^"]+)"/)||[])[1];
                    var p=vb?vb.trim().split(/[\s,]+/).map(Number):[];
                    var prop=(p.length===4&&p[2]>0&&p[3]>0)?p[3]/p[2]:0.625;
                    var W=1200,H=Math.round(W*prop);
                    var raiz2=raiz.replace(/\sstyle="[^"]*"/,'').replace(/\swidth="[^"]*"/,'').replace(/\sheight="[^"]*"/,'').replace('<svg','<svg width="'+W+'" height="'+H+'"');
                    thumb=thumb.replace(raiz,raiz2);
                }
            }catch(e){}
        }
        var src=esData?thumb.trim():URL.createObjectURL(new Blob([thumb],{type:'image/svg+xml'}));
        var img=new Image();
        img.onload=function(){try{var cv=document.createElement('canvas');var w=img.naturalWidth||1200,h=img.naturalHeight||750;var esc=Math.min(1,1400/w);cv.width=Math.round(w*esc);cv.height=Math.round(h*esc);var ctx=cv.getContext('2d');ctx.fillStyle='#0f4c2a';ctx.fillRect(0,0,cv.width,cv.height);ctx.drawImage(img,0,0,cv.width,cv.height);resolve(cv.toDataURL('image/jpeg',0.85))}catch(e){resolve(thumb.indexOf('data:')===0?thumb:'')}};
        img.onerror=function(){resolve('')};
        img.src=src;
    });
}
async function ppAbpAbrirPizarra(){
    ppCollectAbpFormData();
    var prev=document.getElementById('pp-piz-overlay');if(prev)prev.remove();
    var ov=document.createElement('div');ov.id='pp-piz-overlay';
    ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px';
    ov.onclick=function(e){if(e.target===ov)ov.remove()};
    ov.innerHTML='<div style="background:#0f172a;border:1px solid #1e3a5f;border-radius:14px;max-width:760px;width:100%;max-height:85vh;display:flex;flex-direction:column"><div style="padding:14px 18px;border-bottom:1px solid #1e3a5f;display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0;color:#c4b5fd;font-size:15px">🎨 Elegir fase de un proyecto de pizarra</h3><button onclick="document.getElementById(\'pp-piz-overlay\').remove()" style="background:none;border:none;color:#9ca3af;font-size:20px;cursor:pointer">×</button></div><div id="pp-piz-body" style="padding:16px;overflow-y:auto;color:#94a3b8;font-size:13px">Cargando proyectos...</div></div>';
    document.body.appendChild(ov);
    try{
        var cId=window.clubId||clubId;
        var rp=await supabaseClient.from('pizarra_proyectos').select('id, nombre').or('club_id.eq.'+cId+',coach_id.eq.'+String(usuario.id)).order('updated_at',{ascending:false});
        if(rp.error)throw rp.error;
        var proys=rp.data||[];
        if(!proys.length){document.getElementById('pp-piz-body').innerHTML='No tienes proyectos de pizarra. Crea uno en Ejercicios → Pizarra → Proyectos.';return}
        var ri=await supabaseClient.from('pizarra_proyecto_items').select('id, proyecto_id, orden, nombre, thumbnail_svg').in('proyecto_id',proys.map(function(p){return p.id})).order('orden');
        if(ri.error)throw ri.error;
        var items=ri.data||[];
        var h='';
        proys.forEach(function(p){
            var its=items.filter(function(i){return i.proyecto_id===p.id});
            if(!its.length)return;
            h+='<div style="margin-bottom:16px"><div style="font-size:13px;font-weight:700;color:#e2e8f0;margin-bottom:8px">📁 '+ppEsc(p.nombre)+'</div><div style="display:flex;flex-wrap:wrap;gap:10px">';
            its.forEach(function(it,k){
                var src=it.thumbnail_svg?(it.thumbnail_svg.trim().indexOf('data:')===0?it.thumbnail_svg.trim():'data:image/svg+xml;base64,'+btoa(unescape(encodeURIComponent(it.thumbnail_svg)))):'';
                h+='<div onclick="ppAbpElegirPizarra(\''+it.id+'\',\''+ppEsc(p.nombre).replace(/'/g,'')+' / '+ppEsc(it.nombre||('Fase '+(k+1))).replace(/'/g,'')+'\')" style="width:150px;cursor:pointer;background:#1e293b;border:1px solid #334155;border-radius:8px;padding:6px;text-align:center" onmouseenter="this.style.borderColor=\'#7c3aed\'" onmouseleave="this.style.borderColor=\'#334155\'">'+(src?'<img src="'+src+'" style="width:100%;aspect-ratio:8/5;object-fit:cover;border-radius:4px;background:#0f4c2a">':'<div style="width:100%;aspect-ratio:8/5;background:#0f4c2a;border-radius:4px"></div>')+'<div style="font-size:11px;color:#94a3b8;margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+(k+1)+'. '+ppEsc(it.nombre||'Fase '+(k+1))+'</div></div>';
            });
            h+='</div></div>';
        });
        document.getElementById('pp-piz-body').innerHTML=h||'Tus proyectos no tienen fases guardadas todavia.';
    }catch(e){document.getElementById('pp-piz-body').innerHTML='Error: '+e.message}
}
async function ppAbpElegirPizarra(itemId,nombre){
    var ov=document.getElementById('pp-piz-overlay');if(ov)ov.remove();
    try{
        var r=await supabaseClient.from('pizarra_proyecto_items').select('id, thumbnail_svg, board_data').eq('id',itemId).single();
        if(r.error)throw r.error;
        var img=await ppThumbADataUrl(r.data.thumbnail_svg);
        if(!img){showToast('Esa fase no tiene miniatura; guarda la fase en la pizarra primero');return}
        _ppAbpForm.imagen=img;_ppAbpForm.pizarra_item_id=itemId;_ppAbpForm.pizarra_nombre=nombre;_ppAbpForm.pizarra_hash=r.data.thumbnail_svg.length;_ppAbpForm.pizarra_v=2;_ppAbpForm.pizarra_anim=((r.data.board_data&&r.data.board_data.animFrames)||[]).length;
        ppRenderAbpForm();
    }catch(e){showToast('Error: '+e.message)}
}
// Al abrir la pestana ABPs: actualiza las imagenes de las ABPs vinculadas si la pizarra cambio
async function ppAbpSincronizarPizarra(){
    var cards=ppGetAbpCards();
    var vinc=cards.filter(function(c){return c.pizarra_item_id});
    if(!vinc.length)return;
    try{
        var r=await supabaseClient.from('pizarra_proyecto_items').select('id, thumbnail_svg, board_data').in('id',vinc.map(function(c){return c.pizarra_item_id}));
        if(r.error||!r.data)return;
        var cambios=0,cambiosAnim=0;
        for(var i=0;i<cards.length;i++){
            var c=cards[i];if(!c.pizarra_item_id)continue;
            var it=r.data.find(function(x){return x.id===c.pizarra_item_id});
            if(!it||!it.thumbnail_svg)continue;
            var nf=((it.board_data&&it.board_data.animFrames)||[]).length;
            if((c.pizarra_anim||0)!==nf){c.pizarra_anim=nf;cambiosAnim++}
            if(c.pizarra_hash===it.thumbnail_svg.length&&c.pizarra_v===2)continue;
            var img=await ppThumbADataUrl(it.thumbnail_svg);
            if(img){c.imagen=img;c.pizarra_hash=it.thumbnail_svg.length;c.pizarra_v=2;cambios++}
        }
        if(cambios||cambiosAnim){await ppSaveAbpCards(cards);if(cambios)showToast(cambios+' ABP actualizada'+(cambios>1?'s':'')+' desde la pizarra');if(!document.getElementById('pp-abp-form-area')||document.getElementById('pp-abp-form-area').style.display==='none')ppMostrarTab('abp')}
    }catch(e){console.warn('Sync ABP pizarra:',e)}
}
function ppAbpAgregarVideo(){ppAbrirModalMedia('pp-abp-video-overlay',function(url,title,tipo){ppCollectAbpFormData();_ppAbpForm.video=url;var hv=document.getElementById('ppabp-video');if(hv)hv.value=url;ppRenderAbpForm();showToast('Video añadido')})}
function ppCollectAbpFormData(){var c=_ppAbpForm;if(!c)return;var el;el=document.getElementById('ppabp-name');if(el)c.name=el.value;el=document.getElementById('ppabp-tipo');if(el)c.tipo=el.value;el=document.getElementById('ppabp-de');if(el)c.de=el.value;el=document.getElementById('ppabp-subtipo');if(el)c.subtipo=el.value;el=document.getElementById('ppabp-espacio');if(el)c.espacio=el.value;el=document.getElementById('ppabp-perfil');if(el)c.perfil=el.value;el=document.getElementById('ppabp-distancia');if(el)c.distancia=el.value;el=document.getElementById('ppabp-explicacion');if(el)c.explicacion=el.value;el=document.getElementById('ppabp-video');if(el)c.video=el.value.trim();el=document.getElementById('ppabp-sena');if(el)c.sena=el.value;if(c.tipo==='defensiva'){c.marcas=[];for(var mi=0;mi<7;mi++){var rEl=document.getElementById('ppabp-marca-r-'+mi);var pEl=document.getElementById('ppabp-marca-p-'+mi);if(rEl&&pEl&&(rEl.value||pEl.value))c.marcas.push({rival_idx:rEl.value||'',propio_id:pEl.value||''})}}}
function ppCerrarFormAbp(){var a=document.getElementById('pp-abp-form-area');if(a)a.style.display='none';pp.abpEditIdx=-1;_ppAbpForm=null}
async function ppGuardarAbp(){ppCollectAbpFormData();var c=_ppAbpForm;if(!c)return;if(!c.name.trim()){showToast('Nombre obligatorio');return}c.name=c.name.trim();c.explicacion=(c.explicacion||'').trim();delete c._deRoles;var cards=ppGetAbpCards();if(pp.abpEditIdx>=0)cards[pp.abpEditIdx]=c;else cards.push(c);await ppSaveAbpCards(cards);showToast(pp.abpEditIdx>=0?'Actualizada':'Creada');ppCerrarFormAbp();ppMostrarTab('abp')}
async function ppEliminarAbp(idx){if(!confirm('¿Eliminar?'))return;var cards=ppGetAbpCards();cards.splice(idx,1);await ppSaveAbpCards(cards);showToast('Eliminada');ppCerrarFormAbp();ppMostrarTab('abp')}
function ppAbpPlayerName(pid,jugadores){if(!pid)return '';function buscar(l){for(var i=0;i<(l||[]).length;i++){if(String(l[i].id)===String(pid))return l[i]}return null}var p=buscar(jugadores)||buscar(pp.plantilla);if(!p&&/^r_\d+$/.test(String(pid))&&pp.planActual){var j=(pp.planActual.rival_players||[])[parseInt(String(pid).slice(2),10)];if(j)p={number:j.number,name:j.name}}return p?((p.number?'#'+p.number+' ':'')+p.name):'(jugador no encontrado)'}
async function ppExportarAbpPDF(idx){var c=ppGetAbpCards()[idx];if(!c)return;var par=pp.partidoActual;if(!par)return;try{var doc=new jspdf.jsPDF('p','mm','a4');await ppAbpPdfDibujar(doc,c,par,'');doc.save('ABP_'+(c.name||'sin_nombre').replace(/\s+/g,'_')+'.pdf');showToast('PDF generado')}catch(e){console.error('PDF ABP:',e);showToast('Error al generar el PDF: '+e.message,'error')}}

// === TAB: SEMANA (nuevo sistema de objetivos) ===
function ppCalcularSemana(){var md=new Date(pp.partidoActual.match_date+'T12:00:00');var d=[];for(var i=6;i>=0;i--){var x=new Date(md);x.setDate(x.getDate()-i);d.push({date:x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0'),dayName:['Dom','Lun','Mar','Mie','Jue','Vie','Sab'][x.getDay()],md:i===0?'MD':'MD-'+i,dayNum:x.getDate(),month:x.getMonth()+1})}return d}
async function ppCargarSemana(){var d=ppCalcularSemana();pp.semana.dias=d;try{var{data:s}=await supabaseClient.from('training_sessions').select('id,name,session_date,rpe').eq('club_id',clubId).gte('session_date',d[0].date).lte('session_date',d[d.length-1].date).order('session_date');pp.semana.sesiones=s||[];var{data:m}=await supabaseClient.from('training_periods').select('*').eq('club_id',clubId).eq('type','micro').lte('date_start',d[d.length-1].date).gte('date_end',d[0].date).limit(1);pp.semana.microciclo=(m&&m.length)?m[0]:null}catch(e){}var a=document.getElementById('pp-tab-content');if(a)a.innerHTML=ppRenderSemana()}
function ppRenderSemana(){var d=pp.semana.dias,s=pp.semana.sesiones,mic=pp.semana.microciclo,p=pp.planActual,wm=p.weekly_map||{},ob=p.weekly_objectives||[];var h='<div style="background:#0f172a;border:1px solid #1e3a5f;border-radius:12px;padding:20px">';if(mic)h+='<div style="display:flex;align-items:center;gap:10px;margin-bottom:16px;padding:10px 14px;background:#1e293b;border-radius:8px;border-left:4px solid '+(mic.color||'#22c55e')+'"><span style="font-size:13px;font-weight:600;color:#e2e8f0">'+ppEsc(mic.name)+'</span><span style="color:#64748b;font-size:11px">Microciclo</span></div>';h+='<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px"><h3 style="margin:0;color:#e2e8f0;font-size:16px">📅 Mapa semanal</h3><button onclick="ppGenerarPDFSemanal()" style="padding:5px 12px;background:#4c1d95;border:1px solid #7c3aed;color:#c4b5fd;border-radius:6px;cursor:pointer;font-size:11px;font-weight:600">📄 PDF Semanal</button></div><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-bottom:20px">';d.forEach(function(dia){var eM=dia.md==='MD';var sd=s.filter(function(x){return x.session_date===dia.date});var or=wm[dia.md]||'';h+='<div style="background:'+(eM?'#7f1d1d':'#1e293b')+';border:1px solid '+(eM?'#ef4444':'#334155')+';border-radius:8px;padding:8px;min-height:100px"><div style="text-align:center;margin-bottom:6px"><div style="font-size:10px;color:#64748b;text-transform:uppercase">'+dia.dayName+'</div><div style="font-size:16px;font-weight:700;color:'+(eM?'#fca5a5':'#e2e8f0')+'">'+dia.dayNum+'/'+dia.month+'</div><div style="font-size:11px;font-weight:600;color:'+(eM?'#ef4444':'#f59e0b')+'">'+dia.md+'</div></div>';if(!eM){h+='<select onchange="ppGuardarOrientacion(\''+dia.md+'\',this.value)" style="width:100%;padding:3px;background:#0f172a;border:1px solid #334155;border-radius:4px;color:#94a3b8;font-size:10px;margin-bottom:4px"><option value="">Orientación...</option>';PP_ORIENTACIONES.forEach(function(o){h+='<option value="'+o+'"'+(or===o?' selected':'')+'>'+o+'</option>'});h+='</select>'}else h+='<div style="text-align:center;font-size:11px;font-weight:600;color:#ef4444;margin-bottom:4px">⚽ PARTIDO</div>';if(sd.length)sd.forEach(function(x){h+='<div onclick="cambiarModulo(\'planificador\',document.querySelector(\'.main-tab.planificador\'));setTimeout(function(){cargarSesionEnEditor(\''+x.id+'\')},300)" style="background:#0f172a;border:1px solid #334155;border-radius:4px;padding:4px 6px;margin-top:3px;cursor:pointer;font-size:10px;color:#94a3b8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">📋 '+ppEsc(x.name.substring(0,15))+(x.rpe?' <span style="color:#f59e0b">RPE:'+x.rpe+'</span>':'')+'</div>'});else if(!eM)h+='<div style="font-size:10px;color:#475569;text-align:center;margin-top:6px">Sin sesión</div>';var dayObjs=ob.filter(function(o){return o.session_day===dia.md});if(dayObjs.length){dayObjs.forEach(function(o){var cont=PP_CONTENIDOS.find(function(c){return c.id===o.contenido});var color=cont?cont.color:'#64748b';h+='<div onclick="ppAbrirFormObjetivo('+ob.indexOf(o)+')" style="background:'+color+'22;border:1px solid '+color+'44;border-radius:4px;padding:3px 6px;margin-top:3px;cursor:pointer;font-size:9px;color:'+color+';font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="'+ppEsc(o.text)+'">🎯 '+ppEsc(o.text.substring(0,18))+'</div>'})}h+='</div>'});h+='</div>';
// Objetivos
h+='<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px"><h3 style="margin:0;color:#e2e8f0;font-size:16px">🎯 Objetivos ('+ob.length+')</h3><button onclick="ppAbrirFormObjetivo(-1)" style="padding:6px 14px;background:#3b82f6;border:none;color:#fff;border-radius:6px;cursor:pointer;font-size:12px;font-weight:600">+ Añadir</button></div><div id="pp-obj-form-area" style="display:none;margin-bottom:12px"></div>';
if(!ob.length)h+='<div style="padding:20px;background:#1e293b;border-radius:8px;text-align:center;color:#475569;font-size:13px">Sin objetivos</div>';
else{h+='<div style="display:flex;flex-direction:column;gap:8px">';ob.forEach(function(o,i){
    var cont=PP_CONTENIDOS.find(function(c){return c.id===o.contenido})||{label:'',color:'#64748b'};
    var ejCount=(o.ejercicios||[]).length;
    h+='<div style="background:#1e293b;border:1px solid #334155;border-radius:10px;padding:12px;cursor:pointer" onclick="ppAbrirFormObjetivo('+i+')" onmouseenter="this.style.borderColor=\'#3b82f6\'" onmouseleave="this.style.borderColor=\'#334155\'">';
    h+='<div style="display:flex;align-items:center;gap:10px"><div style="width:4px;height:36px;background:'+cont.color+';border-radius:2px;flex-shrink:0"></div><div style="flex:1;min-width:0"><div style="font-size:14px;font-weight:600;color:#e2e8f0">'+ppEsc(o.text)+'</div>';
    h+='<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px">';
    if(cont.label)h+='<span style="padding:2px 8px;background:'+cont.color+'22;border:1px solid '+cont.color+'44;border-radius:4px;font-size:10px;color:'+cont.color+';font-weight:600">'+cont.label+'</span>';
    if(o.session_day)h+='<span style="padding:2px 8px;background:#0f172a;border:1px solid #334155;border-radius:4px;font-size:10px;color:#f59e0b;font-weight:600">'+o.session_day+'</span>';
    if(ejCount)h+='<span style="padding:2px 8px;background:#0f172a;border:1px solid #334155;border-radius:4px;font-size:10px;color:#a855f7;font-weight:600">'+ejCount+' ejercicio'+(ejCount>1?'s':'')+'</span>';
    h+='</div>';
    if(o.notas)h+='<div style="font-size:11px;color:#64748b;margin-top:4px">'+ppEsc(o.notas)+'</div>';
    h+='</div></div>';
    // Mini thumbnails
    if(o.ejercicios&&o.ejercicios.length){h+='<div style="display:flex;gap:6px;margin-top:8px;margin-left:14px">';o.ejercicios.forEach(function(ej){var thumb=ej.thumbnail_svg&&ej.thumbnail_svg.length>50?ej.thumbnail_svg:(ej.thumbnail_url?'<img src="'+ej.thumbnail_url+'" style="width:100%;height:100%;object-fit:cover">':'<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-size:12px;color:#334155">🎨</div>');h+='<div style="width:60px;height:38px;border-radius:4px;overflow:hidden;background:#0f4c2a;flex-shrink:0">'+thumb+'</div>'});h+='</div>'}
    h+='</div>';
});h+='</div>'}
return h+'</div>'}
function ppGenerarPDFSemanal() {
    if (!pp.planActual || !pp.partidoActual) return;
    var par = pp.partidoActual, plan = pp.planActual, wm = plan.weekly_map || {}, ob = plan.weekly_objectives || [];
    var dias = ppCalcularSemana();
    var doc = new jspdf.jsPDF('l', 'mm', 'a4'); // landscape
    var W = 297, H = 210;
    var eL = par.home_away === 'home';
    var miEq = (clubData && clubData.name) || 'Mi Equipo';
    var fecha = new Date(par.match_date + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });

    // Cabecera
    doc.setFillColor(15, 23, 42); doc.rect(0, 0, W, 22, 'F');
    doc.setFillColor(245, 158, 11); doc.rect(0, 22, W, 1.5, 'F');
    doc.setTextColor(255, 255, 255); doc.setFontSize(14); doc.setFont('helvetica', 'bold');
    doc.text('PLAN SEMANAL — ' + (eL ? miEq + ' vs ' + par.opponent : par.opponent + ' vs ' + miEq), W / 2, 10, { align: 'center' });
    doc.setFontSize(9); doc.setFont('helvetica', 'normal'); doc.setTextColor(180, 180, 200);
    doc.text(fecha + (par.competition ? '  ·  ' + par.competition : ''), W / 2, 17, { align: 'center' });

    // Microciclo
    var mic = pp.semana.microciclo;

    // Table config
    var startY = 28;
    var rowLabels = ['ORIENTACION', 'INDOOR / PRE SESION', 'ACTIVADOR CAMPO', 'PRINCIPALES CAMPO', 'POST SESION'];
    var contenidoIds = ['', 'indoor_pre', 'activador', 'principales', 'post'];
    var rowColors = [[168, 85, 247], [249, 115, 22], [234, 179, 8], [34, 197, 94], [59, 130, 246]];
    var labelW = 38;
    var colW = (W - labelW - 10) / 7;
    var startX = 5;
    var rowH = 28;

    // Header row (days)
    var hdrY = startY;
    doc.setFillColor(30, 41, 59); doc.rect(startX, hdrY, labelW, 14, 'F');
    doc.setTextColor(148, 163, 184); doc.setFontSize(7); doc.setFont('helvetica', 'bold');
    doc.text('SEMANA', startX + labelW / 2, hdrY + 5, { align: 'center' });
    if (mic) { doc.setFontSize(6); doc.setFont('helvetica', 'normal'); doc.text(mic.name || '', startX + labelW / 2, hdrY + 10, { align: 'center' }); }

    dias.forEach(function(dia, di) {
        var x = startX + labelW + di * colW;
        var esMD = dia.md === 'MD';
        doc.setFillColor(esMD ? 127 : 30, esMD ? 29 : 41, esMD ? 29 : 59);
        doc.rect(x, hdrY, colW, 14, 'F');
        doc.setTextColor(esMD ? 252 : 226, esMD ? 165 : 232, esMD ? 165 : 240);
        doc.setFontSize(7); doc.setFont('helvetica', 'bold');
        doc.text(dia.dayName.toUpperCase(), x + colW / 2, hdrY + 4, { align: 'center' });
        doc.setFontSize(10);
        doc.text(dia.dayNum + '/' + dia.month, x + colW / 2, hdrY + 9, { align: 'center' });
        doc.setFontSize(7); doc.setTextColor(esMD ? 239 : 245, esMD ? 68 : 158, esMD ? 68 : 11);
        doc.text(dia.md, x + colW / 2, hdrY + 13, { align: 'center' });
    });

    startY = hdrY + 16;

    // Content rows
    rowLabels.forEach(function(label, ri) {
        var y = startY + ri * rowH;
        var rc = rowColors[ri];

        // Label cell
        doc.setFillColor(rc[0], rc[1], rc[2]); doc.rect(startX, y, labelW, rowH, 'F');
        doc.setTextColor(255, 255, 255); doc.setFontSize(6); doc.setFont('helvetica', 'bold');
        var labelLines = doc.splitTextToSize(label, labelW - 4);
        var labelY = y + (rowH / 2) - (labelLines.length * 3) + 3;
        labelLines.forEach(function(ln, li) { doc.text(ln, startX + labelW / 2, labelY + li * 5, { align: 'center' }); });

        // Day cells
        dias.forEach(function(dia, di) {
            var x = startX + labelW + di * colW;
            var esMD = dia.md === 'MD';

            doc.setFillColor(di % 2 === 0 ? 241 : 248, 245, di % 2 === 0 ? 249 : 255);
            doc.rect(x, y, colW, rowH, 'F');
            doc.setDrawColor(200, 210, 220); doc.setLineWidth(0.2);
            doc.rect(x, y, colW, rowH, 'S');

            if (esMD && ri === 0) {
                doc.setFontSize(9); doc.setFont('helvetica', 'bold'); doc.setTextColor(239, 68, 68);
                doc.text('PARTIDO', x + colW / 2, y + rowH / 2 + 2, { align: 'center' });
                return;
            }

            var cellTexts = [];

            if (ri === 0) {
                // Orientacion
                var or = wm[dia.md] || '';
                if (or) cellTexts.push(or);
            } else {
                // Objectives for this day + content
                var contId = contenidoIds[ri];
                var dayObjs = ob.filter(function(o) { return o.session_day === dia.md && o.contenido === contId; });
                dayObjs.forEach(function(o) {
                    cellTexts.push(o.text);
                    if (o.ejercicios && o.ejercicios.length) {
                        o.ejercicios.forEach(function(ej) { cellTexts.push('  → ' + ej.name); });
                    }
                    if (o.notas) cellTexts.push('  (' + o.notas + ')');
                });
            }

            if (cellTexts.length) {
                doc.setFontSize(6); doc.setFont('helvetica', 'normal'); doc.setTextColor(40, 40, 50);
                var ty = y + 3;
                cellTexts.forEach(function(t) {
                    var lines = doc.splitTextToSize(t, colW - 4);
                    lines.forEach(function(ln) {
                        if (ty < y + rowH - 1) {
                            doc.text(ln, x + 2, ty + 3);
                            ty += 4;
                        }
                    });
                });
            }
        });
    });

    // Sessions row
    var sesY = startY + rowLabels.length * rowH;
    doc.setFillColor(100, 116, 139); doc.rect(startX, sesY, labelW, 12, 'F');
    doc.setTextColor(255, 255, 255); doc.setFontSize(6); doc.setFont('helvetica', 'bold');
    doc.text('SESIONES', startX + labelW / 2, sesY + 7, { align: 'center' });
    var ses = pp.semana.sesiones || [];
    dias.forEach(function(dia, di) {
        var x = startX + labelW + di * colW;
        doc.setFillColor(di % 2 === 0 ? 241 : 248, 245, di % 2 === 0 ? 249 : 255);
        doc.rect(x, sesY, colW, 12, 'F');
        doc.setDrawColor(200, 210, 220); doc.rect(x, sesY, colW, 12, 'S');
        var daySes = ses.filter(function(s) { return s.session_date === dia.date; });
        if (daySes.length) {
            doc.setFontSize(6); doc.setFont('helvetica', 'normal'); doc.setTextColor(40, 40, 50);
            daySes.forEach(function(s, si) {
                doc.text(s.name.substring(0, 20) + (s.rpe ? ' RPE:' + s.rpe : ''), x + 2, sesY + 4 + si * 4);
            });
        }
    });

    // Footer
    doc.setFillColor(15, 23, 42); doc.rect(0, H - 8, W, 8, 'F');
    doc.setFontSize(6); doc.setTextColor(100, 116, 139);
    doc.text('TopLiderCoach — Plan Semanal', W / 2, H - 3, { align: 'center' });

    doc.save('PlanSemanal_' + par.opponent.replace(/\s+/g, '_') + '.pdf');
    showToast('PDF semanal generado');
}

async function ppGuardarOrientacion(md,v){var wm=pp.planActual.weekly_map||{};wm[md]=v||'';try{await (await ppPlanReal()).from('match_plans').update({weekly_map:wm,updated_at:new Date().toISOString()}).eq('id',pp.planActual.id);pp.planActual.weekly_map=wm}catch(e){showToast('Error: '+e.message)}}

// === FORMULARIO OBJETIVO (nuevo) ===
function ppAbrirFormObjetivo(idx) {
    var oldIdx = pp.objEditIdx;
    pp.objEditIdx = idx;
    var a = document.getElementById('pp-obj-form-area'); if (!a) return;
    var ob = pp.planActual.weekly_objectives || [];
    var o = idx >= 0 ? ob[idx] : { text: '', contenido: '', session_day: '', notas: '', ejercicios: [] };
    if (oldIdx !== idx) _ppObjEjercicios = (o.ejercicios || []).slice();
    var esE = idx >= 0;
    var contOpts = '<option value="">Seleccionar...</option>';
    PP_CONTENIDOS.forEach(function(c) { contOpts += '<option value="' + c.id + '"' + (o.contenido === c.id ? ' selected' : '') + '>' + c.label + '</option>'; });
    var dO = '<option value="">Sin asignar</option>';
    pp.semana.dias.forEach(function(d) { if (d.md !== 'MD') dO += '<option value="' + d.md + '"' + (o.session_day === d.md ? ' selected' : '') + '>' + d.md + ' (' + d.dayName + ' ' + d.dayNum + '/' + d.month + ')</option>'; });
    // Render ejercicios vinculados
    var ejHtml = '';
    _ppObjEjercicios.forEach(function(ej, i) {
        var hasSvg = ej.thumbnail_svg && ej.thumbnail_svg.length > 50;
        var thumbHtml = hasSvg ? ej.thumbnail_svg : (ej.thumbnail_url ? '<img src="' + ej.thumbnail_url + '" style="width:100%;height:100%;object-fit:cover">' : '<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-size:10px;color:#334155">🎨</div>');
        var esTlc = ej.fuente === 'tlc' || (ej.id && String(ej.id).indexOf('tlc_') === 0);
        ejHtml += '<div style="display:flex;align-items:center;gap:10px;background:#0f172a;border:1px solid #334155;border-radius:8px;padding:8px 10px;margin-bottom:4px">' +
            '<div style="width:64px;height:40px;border-radius:6px;overflow:hidden;background:#0f4c2a;flex-shrink:0;cursor:pointer" onclick="ppObjVerEjercicio(' + i + ')">' + thumbHtml + '</div>' +
            '<div style="flex:1;min-width:0"><div style="font-size:12px;font-weight:600;color:#e2e8f0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + ppEsc(ej.name) + '</div>' +
            '<div style="font-size:10px;color:#64748b">' + (ej.category || '') + (esTlc ? ' <span style="color:#7c3aed">TLC</span>' : ' <span style="color:#3b82f6">Propio</span>') + '</div></div>' +
            '<button onclick="ppObjQuitarEjercicio(' + i + ')" style="background:none;border:none;color:#ef4444;cursor:pointer;font-size:14px">✕</button></div>';
    });

    a.style.display = 'block';
    a.innerHTML = '<div style="background:#0f2744;border:1px solid #1e3a5f;border-radius:10px;padding:14px">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><h4 style="margin:0;color:#e2e8f0;font-size:14px">' + (esE ? 'Editar objetivo' : 'Nuevo objetivo') + '</h4><button onclick="ppCerrarFormObjetivo()" style="background:none;border:none;color:#9ca3af;font-size:18px;cursor:pointer">✕</button></div>' +
        '<div style="margin-bottom:10px"><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Objetivo *</label><input type="text" id="ppo-text" value="' + ppEsc(o.text) + '" style="width:100%;padding:7px 10px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px"></div>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px">' +
            '<div><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Contenido</label><select id="ppo-contenido" style="width:100%;padding:7px 10px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px">' + contOpts + '</select></div>' +
            '<div><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Sesión</label><select id="ppo-day" style="width:100%;padding:7px 10px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px">' + dO + '</select></div>' +
        '</div>' +
        '<div style="margin-bottom:10px"><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Ejercicios vinculados</label>' +
            '<div id="ppo-ejercicios-list">' + ejHtml + '</div>' +
            '<button onclick="ppObjBuscarEjercicio()" style="padding:5px 12px;background:#0f172a;border:1px solid #334155;color:#94a3b8;border-radius:6px;cursor:pointer;font-size:11px;margin-top:4px">+ Vincular ejercicio</button>' +
        '</div>' +
        '<div style="margin-bottom:10px"><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">Notas</label><input type="text" id="ppo-notas" value="' + ppEsc(o.notas) + '" placeholder="Observaciones..." style="width:100%;padding:7px 10px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px"></div>' +
        '<div style="display:flex;gap:8px;justify-content:flex-end">' +
            (esE ? '<button onclick="ppEliminarObjetivo(' + idx + ')" style="padding:7px 14px;background:#7f1d1d;border:1px solid #dc2626;color:#fca5a5;border-radius:6px;cursor:pointer;font-size:12px;margin-right:auto">Eliminar</button>' : '') +
            '<button onclick="ppCerrarFormObjetivo()" style="padding:7px 16px;background:#1e293b;border:1px solid #475569;color:#9ca3af;border-radius:6px;cursor:pointer;font-size:12px">Cancelar</button>' +
            '<button onclick="ppGuardarObjetivo()" style="padding:7px 16px;background:#3b82f6;border:none;color:#fff;border-radius:6px;cursor:pointer;font-size:12px;font-weight:600">' + (esE ? 'Guardar' : 'Añadir') + '</button>' +
        '</div></div>';
    a.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function ppCerrarFormObjetivo(){var a=document.getElementById('pp-obj-form-area');if(a)a.style.display='none';pp.objEditIdx=-1;_ppObjEjercicios=[]}
function ppObjVerEjercicio(i){var ej=_ppObjEjercicios[i];if(!ej)return;if(ej.url){window.open(ej.url,'_blank')}else if(ej.fuente==='tlc'){window.open('https://toplidercoach.com/wp-json/toplider/v1/ejercicio/'+String(ej.id).replace('tlc_',''),'_blank')}else{showToast('Sin URL disponible')}}
function ppObjQuitarEjercicio(i) {
    _ppObjEjercicios.splice(i, 1);
    ppAbrirFormObjetivo(pp.objEditIdx); // re-render preserving form data
}
var _ppObjBibFuente = 'tlc';
async function ppObjBuscarEjercicio() {
    var prev = document.getElementById('pp-ej-overlay'); if (prev) prev.remove();
    var ov = document.createElement('div'); ov.id = 'pp-ej-overlay';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px';
    ov.onclick = function(e) { if (e.target === ov) ov.remove(); };
    ov.innerHTML = '<div style="background:#0f172a;border:1px solid #1e3a5f;border-radius:12px;max-width:700px;width:100%;max-height:80vh;display:flex;flex-direction:column"><div style="padding:16px 20px;border-bottom:1px solid #1e3a5f;display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0;color:#e2e8f0;font-size:16px">Vincular ejercicio</h3><button onclick="document.getElementById(\'pp-ej-overlay\').remove()" style="background:none;border:none;color:#9ca3af;font-size:20px;cursor:pointer">✕</button></div><div style="padding:12px 20px;border-bottom:1px solid #1e3a5f"><div style="display:flex;gap:6px;margin-bottom:10px"><button onclick="ppObjCambiarFuente(\'tlc\')" id="ppobj-tab-tlc" style="flex:1;padding:8px;font-size:12px;font-weight:600;border-radius:6px;border:2px solid #7c3aed;background:#7c3aed;color:#fff;cursor:pointer">TopLiderCoach</button><button onclick="ppObjCambiarFuente(\'mis\')" id="ppobj-tab-mis" style="flex:1;padding:8px;font-size:12px;font-weight:600;border-radius:6px;border:2px solid #7c3aed;background:transparent;color:#7c3aed;cursor:pointer">Mis Ejercicios</button></div><input type="text" id="pp-ej-search" oninput="clearTimeout(window._ppSearchTimer);window._ppSearchTimer=setTimeout(ppObjFiltrarActual,400)" placeholder="Buscar..." style="width:100%;padding:8px 12px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px"></div><div id="pp-ej-results" style="flex:1;overflow-y:auto;padding:12px 20px"><div style="text-align:center;padding:20px;color:#64748b">Cargando...</div></div></div>';
    document.body.appendChild(ov);
    _ppObjBibFuente = 'tlc';
    ppObjCargarTLC(1);
}
function ppObjCambiarFuente(fuente) {
    _ppObjBibFuente = fuente;
    var btlc = document.getElementById('ppobj-tab-tlc'), bmis = document.getElementById('ppobj-tab-mis');
    if (fuente === 'tlc') { btlc.style.background = '#7c3aed'; btlc.style.color = '#fff'; bmis.style.background = 'transparent'; bmis.style.color = '#7c3aed'; ppObjCargarTLC(1); }
    else { bmis.style.background = '#7c3aed'; bmis.style.color = '#fff'; btlc.style.background = 'transparent'; btlc.style.color = '#7c3aed'; ppObjCargarMis(); }
}
async function ppObjCargarTLC(pagina, append) {
    var r = document.getElementById('pp-ej-results'); if (!r) return;
    if (!append) r.innerHTML = '<div style="text-align:center;padding:20px;color:#64748b">Cargando biblioteca...</div>';
    else { var lb = r.querySelector('[data-loadmore]'); if (lb) lb.remove(); }
    try {
        var s = (document.getElementById('pp-ej-search')?.value || '').trim();
        var url = 'https://toplidercoach.com/wp-json/toplider/v1/ejercicios?page=' + pagina + '&per_page=40';
        // filtrado client-side
        var res = await fetch(url);
        var data = await res.json();
        var ejercicios=data.ejercicios||[];if(s){var sl=s.toLowerCase();ejercicios=ejercicios.filter(function(e){return((e.titulo||'')+(e.entrenador||'')+(e.tema||'')).toLowerCase().indexOf(sl)>=0})}if(!ejercicios.length){r.innerHTML='<div style="text-align:center;padding:20px;color:#64748b">Sin resultados — carga más ejercicios</div>';return}
        var yaIds = _ppObjEjercicios.map(function(e) { return 'tlc_' + e.id; });
        var h = '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px">';
        ejercicios.forEach(function(ej) {
            var yaVinc = yaIds.indexOf('tlc_' + ej.id) >= 0;
            h += '<div onclick="' + (yaVinc ? '' : 'ppObjVincularTLC(' + ej.id + ')') + '" style="background:#1e293b;border:1px solid #334155;border-radius:8px;padding:8px;cursor:' + (yaVinc ? 'not-allowed' : 'pointer') + ';opacity:' + (yaVinc ? '0.4' : '1') + '">' +
                '<div style="width:100%;aspect-ratio:8/5;border-radius:6px;overflow:hidden;background:#0f4c2a"><img src="' + (ej.imagen || 'https://via.placeholder.com/200x125?text=Sin+img') + '" style="width:100%;height:100%;object-fit:cover"></div>' +
                '<div style="font-size:11px;font-weight:600;color:#e2e8f0;margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + ppEsc(ej.titulo) + '</div>' +
                (ej.tema ? '<div style="font-size:10px;color:#64748b">' + ppEsc(ej.tema) + '</div>' : '') +
                '</div>';
        });
        h += '</div>';
        if (data.pagination && data.pagination.total_pages > pagina) {
            h += '<div style="text-align:center;margin-top:12px;padding-bottom:8px"><button onclick="ppObjCargarTLC(' + (pagina + 1) + ',true)" style="padding:8px 24px;background:#3b82f6;border:none;color:#fff;border-radius:8px;cursor:pointer;font-size:13px;font-weight:600">Cargar más (' + pagina + '/' + data.total_pages + ')</button></div>';
        }
        if (append) { var tmp = document.createElement('div'); tmp.innerHTML = h; while (tmp.firstChild) r.appendChild(tmp.firstChild); } else r.innerHTML = h;
    } catch (e) { if (!append) r.innerHTML = '<div style="color:#ef4444;text-align:center;padding:20px">Error: ' + e.message + '</div>'; }
}
async function ppObjVincularTLC(ejId) {
    try {
        var res = await fetch('https://toplidercoach.com/wp-json/toplider/v1/ejercicio/' + ejId);
        var data = await res.json();
        if (data.success && data.ejercicio) {
            var ej = data.ejercicio;
            _ppObjEjercicios.push({ id: 'tlc_' + ej.id, name: ej.titulo, category: ej.tema || '', thumbnail_svg: '', thumbnail_url: ej.imagen || '', fuente: 'tlc', url: ej.url || '' });
            var ov = document.getElementById('pp-ej-overlay'); if (ov) ov.remove();
            showToast('Ejercicio vinculado');
            ppObjRefreshForm();
        }
    } catch (e) { showToast('Error: ' + e.message); }
}
function ppObjRefreshForm() {
    var text = document.getElementById('ppo-text')?.value || '';
    var cont = document.getElementById('ppo-contenido')?.value || '';
    var day = document.getElementById('ppo-day')?.value || '';
    var notas = document.getElementById('ppo-notas')?.value || '';
    var savedEjs = _ppObjEjercicios.slice();
    ppAbrirFormObjetivo(pp.objEditIdx);
    _ppObjEjercicios = savedEjs;
    // Re-render exercise list
    var ejHtml = '';
    _ppObjEjercicios.forEach(function(ej, i) {
        var hasSvg = ej.thumbnail_svg && ej.thumbnail_svg.length > 50;
        var thumbHtml = hasSvg ? ej.thumbnail_svg : (ej.thumbnail_url ? '<img src="' + ej.thumbnail_url + '" style="width:100%;height:100%;object-fit:cover">' : '<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-size:10px;color:#334155">🎨</div>');
        var esTlc = ej.fuente === 'tlc' || (ej.id && String(ej.id).indexOf('tlc_') === 0);
        ejHtml += '<div style="display:flex;align-items:center;gap:10px;background:#0f172a;border:1px solid #334155;border-radius:8px;padding:8px 10px;margin-bottom:4px"><div style="width:64px;height:40px;border-radius:6px;overflow:hidden;background:#0f4c2a;flex-shrink:0;cursor:pointer" onclick="ppObjVerEjercicio(' + i + ')">' + thumbHtml + '</div><div style="flex:1;min-width:0"><div style="font-size:12px;font-weight:600;color:#e2e8f0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + ppEsc(ej.name) + '</div><div style="font-size:10px;color:#64748b">' + (ej.category || '') + (esTlc ? ' <span style="color:#7c3aed">TLC</span>' : ' <span style="color:#3b82f6">Propio</span>') + '</div></div><button onclick="ppObjQuitarEjercicio(' + i + ')" style="background:none;border:none;color:#ef4444;cursor:pointer;font-size:14px">✕</button></div>';
    });
    var listEl = document.getElementById('ppo-ejercicios-list');
    if (listEl) listEl.innerHTML = ejHtml;
    setTimeout(function() {
        var el;
        el = document.getElementById('ppo-text'); if (el) el.value = text;
        el = document.getElementById('ppo-contenido'); if (el) el.value = cont;
        el = document.getElementById('ppo-day'); if (el) el.value = day;
        el = document.getElementById('ppo-notas'); if (el) el.value = notas;
    }, 50);
}
async function ppObjCargarMis() {
    var r = document.getElementById('pp-ej-results'); if (!r) return;
    r.innerHTML = '<div style="text-align:center;padding:20px;color:#64748b">Cargando...</div>';
    try {
        var { data } = await supabaseClient.from('custom_exercises').select('id,name,category,tema,objectives,thumbnail_svg,animation_url').eq('coach_id', String(typeof usuario !== 'undefined' ? usuario.id : '')).order('name');
        window._ppEjCache = data || [];
        ppObjFiltrarMis();
    } catch (e) { r.innerHTML = '<div style="color:#ef4444;text-align:center;padding:20px">' + e.message + '</div>'; }
}
function ppObjFiltrarActual() { if (_ppObjBibFuente === 'tlc') ppObjCargarTLC(1); else ppObjFiltrarMis(); }
function ppObjFiltrarMis() {
    var s = (document.getElementById('pp-ej-search')?.value || '').toLowerCase();
    var r = document.getElementById('pp-ej-results'); if (!r) return;
    var yaIds = _ppObjEjercicios.map(function(e) { return e.id; });
    var f = (window._ppEjCache || []).filter(function(e) { return yaIds.indexOf(e.id) < 0 && (!s || ((e.name || '') + ' ' + (e.category || '') + ' ' + (e.tema || '')).toLowerCase().indexOf(s) >= 0); });
    if (!f.length) { r.innerHTML = '<div style="text-align:center;padding:20px;color:#64748b">Sin resultados</div>'; return; }
    var h = '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px">';
    f.forEach(function(e) {
        h += '<div onclick="ppObjVincularEjercicio(\'' + e.id + '\')" style="background:#1e293b;border:1px solid #334155;border-radius:8px;padding:8px;cursor:pointer">' +
            (e.thumbnail_svg && e.thumbnail_svg.length > 100 ? '<div style="width:100%;aspect-ratio:8/5;border-radius:6px;overflow:hidden;background:#0f4c2a">' + e.thumbnail_svg + '</div>' : '<div style="width:100%;aspect-ratio:8/5;border-radius:6px;background:#1e293b;display:flex;align-items:center;justify-content:center;font-size:20px;color:#334155">🎨</div>') +
            '<div style="font-size:11px;font-weight:600;color:#e2e8f0;margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + ppEsc(e.name) + '</div></div>';
    });
    r.innerHTML = h + '</div>';
}
function ppObjFiltrarEjercicios() {
    var s = (document.getElementById('pp-ej-search')?.value || '').toLowerCase();
    var r = document.getElementById('pp-ej-results'); if (!r) return;
    var yaIds = _ppObjEjercicios.map(function(e) { return e.id; });
    var f = (window._ppEjCache || []).filter(function(e) { return yaIds.indexOf(e.id) < 0 && (!s || ((e.name || '') + ' ' + (e.category || '') + ' ' + (e.tema || '')).toLowerCase().indexOf(s) >= 0); });
    if (!f.length) { r.innerHTML = '<div style="text-align:center;padding:20px;color:#64748b">Sin resultados</div>'; return; }
    var h = '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px">';
    f.forEach(function(e) {
        h += '<div onclick="ppObjVincularEjercicio(\'' + e.id + '\')" style="background:#1e293b;border:1px solid #334155;border-radius:8px;padding:8px;cursor:pointer" onmouseenter="this.style.borderColor=\'#3b82f6\'" onmouseleave="this.style.borderColor=\'#334155\'">' +
            (e.thumbnail_svg && e.thumbnail_svg.length > 100 ? '<div style="width:100%;aspect-ratio:8/5;border-radius:6px;overflow:hidden;background:#0f4c2a">' + e.thumbnail_svg + '</div>' : '<div style="width:100%;aspect-ratio:8/5;border-radius:6px;background:#1e293b;display:flex;align-items:center;justify-content:center;font-size:20px;color:#334155">🎨</div>') +
            '<div style="font-size:11px;font-weight:600;color:#e2e8f0;margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + ppEsc(e.name) + '</div></div>';
    });
    r.innerHTML = h + '</div>';
}
function ppObjVincularEjercicio(ejId) {
    var ej = (window._ppEjCache || []).find(function(e) { return e.id === ejId; });
    if (!ej) return;
    _ppObjEjercicios.push({ id: ej.id, name: ej.name, category: ej.category || '', thumbnail_svg: ej.thumbnail_svg || '', fuente: 'custom' });
    var ov = document.getElementById('pp-ej-overlay'); if (ov) ov.remove();
    showToast('Ejercicio vinculado');
    ppObjRefreshForm();
}
async function ppGuardarObjetivo() {
    var t = document.getElementById('ppo-text').value.trim();
    if (!t) { showToast('Obligatorio'); return; }
    var o = {
        text: t,
        contenido: document.getElementById('ppo-contenido').value || '',
        session_day: document.getElementById('ppo-day').value || '',
        notas: document.getElementById('ppo-notas').value.trim() || '',
        ejercicios: _ppObjEjercicios.slice()
    };
    var ob = pp.planActual.weekly_objectives || [];
    if (pp.objEditIdx >= 0) ob[pp.objEditIdx] = o; else ob.push(o);
    try {
        await (await ppPlanReal()).from('match_plans').update({ weekly_objectives: ob, updated_at: new Date().toISOString() }).eq('id', pp.planActual.id);
        pp.planActual.weekly_objectives = ob;
        ppCerrarFormObjetivo();
        ppCargarSemana();
    } catch (e) { showToast('Error: ' + e.message); }
}
async function ppEliminarObjetivo(i){if(!confirm('¿Eliminar?'))return;var ob=pp.planActual.weekly_objectives||[];ob.splice(i,1);try{await (await ppPlanReal()).from('match_plans').update({weekly_objectives:ob,updated_at:new Date().toISOString()}).eq('id',pp.planActual.id);pp.planActual.weekly_objectives=ob;ppCerrarFormObjetivo();ppCargarSemana()}catch(e){showToast('Error: '+e.message)}}

// === TAB: ARCHIVOS ===
function ppRenderContenidos(){var p=pp.planActual;var ejs=p.linked_exercises||[],abps=p.linked_abps||[],vids=p.tacticlip_videos||[];var h='<div style="background:#0f172a;border:1px solid #1e3a5f;border-radius:12px;padding:20px"><div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px"><h3 style="margin:0;color:#e2e8f0;font-size:16px">🎯 Ejercicios ('+ejs.length+')</h3><button onclick="ppBuscarEjercicio(\'exercise\')" style="padding:6px 14px;background:#3b82f6;border:none;color:#fff;border-radius:6px;cursor:pointer;font-size:12px;font-weight:600">+ Vincular</button></div>';if(!ejs.length)h+='<div style="padding:16px;background:#1e293b;border-radius:8px;text-align:center;color:#475569;font-size:12px;margin-bottom:20px">Vincula ejercicios</div>';else{h+='<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px;margin-bottom:20px">';ejs.forEach(function(e,i){h+=ppRenderEjCard(e,i,'exercise')});h+='</div>'}h+='<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px"><h3 style="margin:0;color:#a855f7;font-size:16px">⚽ ABPs ('+abps.length+')</h3><button onclick="ppBuscarEjercicio(\'abp\')" style="padding:6px 14px;background:#a855f7;border:none;color:#fff;border-radius:6px;cursor:pointer;font-size:12px;font-weight:600">+ Vincular</button></div>';if(!abps.length)h+='<div style="padding:16px;background:#1e293b;border-radius:8px;text-align:center;color:#475569;font-size:12px;margin-bottom:20px">Selecciona ABPs</div>';else{h+='<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px;margin-bottom:20px">';abps.forEach(function(e,i){h+=ppRenderEjCard(e,i,'abp')});h+='</div>'}h+='<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px"><h3 style="margin:0;color:#f97316;font-size:16px">🎬 Videos ('+vids.length+')</h3><button onclick="ppAgregarTactiClip()" style="padding:6px 14px;background:#f97316;border:none;color:#fff;border-radius:6px;cursor:pointer;font-size:12px;font-weight:600">+ Añadir</button></div>';if(!vids.length)h+='<div style="padding:16px;background:#1e293b;border-radius:8px;text-align:center;color:#475569;font-size:12px">Videos tácticos</div>';else{h+='<div style="display:flex;flex-direction:column;gap:6px">';vids.forEach(function(v,i){h+='<div style="display:flex;align-items:center;gap:10px;background:#1e293b;border:1px solid #334155;border-radius:8px;padding:10px 14px"><span style="font-size:14px">🎬</span><div style="flex:1"><a href="'+ppEsc(v.url)+'" target="_blank" style="color:#60a5fa;text-decoration:none;font-size:13px">'+ppEsc(v.title||v.url)+'</a></div><button onclick="ppEliminarTactiClip('+i+')" style="background:none;border:none;color:#ef4444;cursor:pointer;font-size:16px">✕</button></div>'});h+='</div>'}return h+'</div>'}
function ppRenderEjCard(ej,idx,tipo){var hs=ej.thumbnail_svg&&ej.thumbnail_svg.length>100;return '<div style="background:#0f172a;border:1px solid '+(tipo==='abp'?'#7c3aed':'#334155')+';border-radius:10px;padding:10px;position:relative"><button onclick="event.stopPropagation();ppDesvincularEjercicio('+idx+',\''+tipo+'\')" style="position:absolute;top:6px;right:6px;background:#7f1d1d;border:none;color:#fca5a5;cursor:pointer;font-size:12px;width:20px;height:20px;border-radius:50%;display:flex;align-items:center;justify-content:center;z-index:1">✕</button>'+(hs?'<div style="width:100%;aspect-ratio:8/5;border-radius:6px;overflow:hidden;background:#0f4c2a;margin-bottom:6px">'+ej.thumbnail_svg+'</div>':'<div style="width:100%;aspect-ratio:8/5;border-radius:6px;background:#1e293b;display:flex;align-items:center;justify-content:center;margin-bottom:6px;font-size:24px;color:#334155">🎨</div>')+'<div style="font-size:12px;font-weight:600;color:#e2e8f0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+ppEsc(ej.name)+'</div></div>'}
async function ppBuscarEjercicio(tipo){var prev=document.getElementById('pp-ej-overlay');if(prev)prev.remove();var ov=document.createElement('div');ov.id='pp-ej-overlay';ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px';ov.onclick=function(e){if(e.target===ov)ov.remove()};ov.innerHTML='<div style="background:#0f172a;border:1px solid #1e3a5f;border-radius:12px;max-width:700px;width:100%;max-height:80vh;display:flex;flex-direction:column"><div style="padding:16px 20px;border-bottom:1px solid #1e3a5f;display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0;color:#e2e8f0;font-size:16px">'+(tipo==='abp'?'Vincular ABP':'Vincular ejercicio')+'</h3><button onclick="document.getElementById(\'pp-ej-overlay\').remove()" style="background:none;border:none;color:#9ca3af;font-size:20px;cursor:pointer">✕</button></div><div style="padding:12px 20px;border-bottom:1px solid #1e3a5f"><input type="text" id="pp-ej-search" oninput="ppFiltrarEjercicios(\''+tipo+'\')" placeholder="Buscar..." style="width:100%;padding:8px 12px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px"></div><div id="pp-ej-results" style="flex:1;overflow-y:auto;padding:12px 20px"><div style="text-align:center;padding:20px;color:#64748b">Cargando...</div></div></div>';document.body.appendChild(ov);try{var{data}=await supabaseClient.from('custom_exercises').select('id,name,category,tema,objectives,thumbnail_svg,animation_url').eq('coach_id',String(typeof usuario!=='undefined'?usuario.id:'')).order('name');window._ppEjCache=data||[];ppFiltrarEjercicios(tipo)}catch(e){document.getElementById('pp-ej-results').innerHTML='<div style="color:#ef4444;text-align:center;padding:20px">'+e.message+'</div>'}}
function ppFiltrarEjercicios(tipo){var s=(document.getElementById('pp-ej-search')?.value||'').toLowerCase();var r=document.getElementById('pp-ej-results');if(!r)return;var ya=tipo==='abp'?(pp.planActual.linked_abps||[]):(pp.planActual.linked_exercises||[]);var ids=ya.map(function(e){return e.id});var f=(window._ppEjCache||[]).filter(function(e){return ids.indexOf(e.id)<0&&(!s||((e.name||'')+' '+(e.category||'')+' '+(e.tema||'')).toLowerCase().indexOf(s)>=0)});if(!f.length){r.innerHTML='<div style="text-align:center;padding:20px;color:#64748b">Sin resultados</div>';return}var h='<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px">';f.forEach(function(e){h+='<div onclick="ppVincularEjercicio(\''+e.id+'\',\''+tipo+'\')" style="background:#1e293b;border:1px solid #334155;border-radius:8px;padding:8px;cursor:pointer">'+(e.thumbnail_svg&&e.thumbnail_svg.length>100?'<div style="width:100%;aspect-ratio:8/5;border-radius:6px;overflow:hidden;background:#0f4c2a">'+e.thumbnail_svg+'</div>':'<div style="width:100%;aspect-ratio:8/5;border-radius:6px;background:#1e293b;display:flex;align-items:center;justify-content:center;font-size:20px;color:#334155">🎨</div>')+'<div style="font-size:11px;font-weight:600;color:#e2e8f0;margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+ppEsc(e.name)+'</div></div>'});r.innerHTML=h+'</div>'}
async function ppVincularEjercicio(ejId,tipo){var ej=(window._ppEjCache||[]).find(function(e){return e.id===ejId});if(!ej)return;var campo=tipo==='abp'?'linked_abps':'linked_exercises';var lista=pp.planActual[campo]||[];lista.push({id:ej.id,name:ej.name,category:ej.category||'',tema:ej.tema||'',objectives:ej.objectives||'',thumbnail_svg:ej.thumbnail_svg||'',animation_url:ej.animation_url||''});try{var up={updated_at:new Date().toISOString()};up[campo]=lista;await (await ppPlanReal()).from('match_plans').update(up).eq('id',pp.planActual.id);pp.planActual[campo]=lista;showToast('Vinculado');var ov=document.getElementById('pp-ej-overlay');if(ov)ov.remove();ppMostrarTab('contenido')}catch(e){showToast('Error: '+e.message)}}
async function ppDesvincularEjercicio(idx,tipo){if(!confirm('¿Desvincular?'))return;var campo=tipo==='abp'?'linked_abps':'linked_exercises';var lista=pp.planActual[campo]||[];lista.splice(idx,1);try{var up={updated_at:new Date().toISOString()};up[campo]=lista;await (await ppPlanReal()).from('match_plans').update(up).eq('id',pp.planActual.id);pp.planActual[campo]=lista;ppMostrarTab('contenido')}catch(e){showToast('Error: '+e.message)}}
function ppAgregarTactiClip(){ppAbrirModalMedia('pp-tc-overlay',function(url,title){ppSaveTactiClip(url,title,'')})}
async function ppSaveTactiClip(url,title,desc){var v=pp.planActual.tacticlip_videos||[];v.push({url:url,title:title,description:desc});try{await (await ppPlanReal()).from('match_plans').update({tacticlip_videos:v,updated_at:new Date().toISOString()}).eq('id',pp.planActual.id);pp.planActual.tacticlip_videos=v;showToast('Añadido');ppMostrarTab('contenido')}catch(e){showToast('Error: '+e.message)}}
async function ppEliminarTactiClip(i){if(!confirm('¿Eliminar?'))return;var v=pp.planActual.tacticlip_videos||[];v.splice(i,1);try{await (await ppPlanReal()).from('match_plans').update({tacticlip_videos:v,updated_at:new Date().toISOString()}).eq('id',pp.planActual.id);pp.planActual.tacticlip_videos=v;ppMostrarTab('contenido')}catch(e){showToast('Error: '+e.message)}}

// === PDF + PRESENTACION ===
function ppAddBotonesSalida(){var b=document.getElementById('pp-status-badge');if(!b||!pp.planActual)return;if(b.innerHTML.indexOf('pp-btn-pdf')>=0)return;b.innerHTML='<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap"><button id="pp-btn-pdf" onclick="ppGenerarDossierPDF()" style="padding:5px 12px;background:#4c1d95;border:1px solid #7c3aed;color:#c4b5fd;border-radius:6px;cursor:pointer;font-size:11px;font-weight:600">📄 PDF</button><button onclick="ppPresentacion()" style="padding:5px 12px;background:#065f46;border:1px solid #10b981;color:#6ee7b7;border-radius:6px;cursor:pointer;font-size:11px;font-weight:600">📺 Charla</button>'+b.innerHTML+'</div>'}

function ppLoadImg(url){return new Promise(function(resolve){if(!url){resolve(null);return}if(url.indexOf('data:')===0){resolve(url);return}var img=new Image();img.crossOrigin='anonymous';img.onload=function(){try{var c=document.createElement('canvas');c.width=img.width;c.height=img.height;c.getContext('2d').drawImage(img,0,0);resolve(c.toDataURL('image/png'))}catch(e){resolve(null)}};img.onerror=function(){resolve(null)};img.src=url})}

function ppGetImgSize(dataUrl){return new Promise(function(resolve){var img=new Image();img.onload=function(){resolve({w:img.naturalWidth,h:img.naturalHeight})};img.onerror=function(){resolve({w:4,h:3})};img.src=dataUrl})}

async function ppGenerarPDF(){
if(!pp.planActual||!pp.partidoActual)return;
showToast('Generando PDF...');
var plan=pp.planActual,par=pp.partidoActual;
var doc=new jspdf.jsPDF('p','mm','a4');
var W=210,MG=12,CW=W-MG*2;
var eL=par.home_away==='home';
var miEq=(clubData&&clubData.name)||'Mi Equipo';
var rivalNom=par.opponent||'Rival';
var fecha=new Date(par.match_date+'T12:00:00').toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
var hora=par.kick_off_time?par.kick_off_time.slice(0,5)+'h':'';

var logoClub=null,logoRival=null;
try{logoClub=await ppLoadImg(clubData&&clubData.logo_url)}catch(e){}
try{logoRival=await ppLoadImg((pp.rivalActual&&pp.rivalActual.logo_url)||par.opponent_logo)}catch(e){}

var y=0;
var cDark=[15,23,42],cAccent=[245,158,11],cGreen=[34,197,94],cBlue=[59,130,246],cRed=[239,68,68],cPurple=[168,85,247],cGray=[100,116,139];

function newPage(){doc.addPage();y=12;return y}
function checkSpace(need){if(y+need>278){newPage()}return y}

// =============================================
// PORTADA — layout vertical
// =============================================
doc.setFillColor(cDark[0],cDark[1],cDark[2]);
doc.rect(0,0,W,297,'F');
doc.setFillColor(cAccent[0],cAccent[1],cAccent[2]);
doc.rect(0,0,W,3,'F');

doc.setTextColor(cAccent[0],cAccent[1],cAccent[2]);
doc.setFontSize(11);doc.setFont('helvetica','normal');
doc.text('TOPLIDERCOACH HUB',105,28,{align:'center'});

doc.setFontSize(28);doc.setFont('helvetica','bold');
doc.setTextColor(255,255,255);
doc.text('PLAN DE PARTIDO',105,48,{align:'center'});

// Equipo local (arriba)
var localName=eL?miEq:rivalNom;
var visitName=eL?rivalNom:miEq;
var localLogo=eL?logoClub:logoRival;
var visitLogo=eL?logoRival:logoClub;

if(localLogo){try{doc.addImage(localLogo,'PNG',80,68,20,20)}catch(e){}}
doc.setFontSize(16);doc.setFont('helvetica','bold');doc.setTextColor(255,255,255);
doc.text(localName.toUpperCase(),105,96,{align:'center'});

// VS
doc.setFontSize(20);doc.setTextColor(cAccent[0],cAccent[1],cAccent[2]);doc.setFont('helvetica','bold');
doc.text('VS',105,112,{align:'center'});
doc.setDrawColor(cAccent[0],cAccent[1],cAccent[2]);doc.setLineWidth(0.3);
doc.line(50,106,90,106);doc.line(120,106,160,106);

// Equipo visitante (abajo)
if(visitLogo){try{doc.addImage(visitLogo,'PNG',80,120,20,20)}catch(e){}}
doc.setFontSize(16);doc.setFont('helvetica','bold');doc.setTextColor(255,255,255);
doc.text(visitName.toUpperCase(),105,148,{align:'center'});

// Linea separadora
doc.setDrawColor(cAccent[0],cAccent[1],cAccent[2]);doc.setLineWidth(0.5);
doc.line(60,160,150,160);

// Info partido
doc.setFontSize(12);doc.setFont('helvetica','normal');doc.setTextColor(200,210,230);
doc.text(fecha,105,172,{align:'center'});
var infoLine=[];
if(hora)infoLine.push(hora);
if(par.competition)infoLine.push(par.competition);
if(par.stadium)infoLine.push(par.stadium);
if(infoLine.length){doc.setFontSize(10);doc.text(infoLine.join('  |  '),105,180,{align:'center'})}

var statusText={draft:'BORRADOR',ready:'LISTO',presented:'PRESENTADO'}[plan.status]||'BORRADOR';
doc.setFontSize(9);doc.setTextColor(cAccent[0],cAccent[1],cAccent[2]);
doc.text(statusText,105,195,{align:'center'});

doc.setFillColor(cAccent[0],cAccent[1],cAccent[2]);
doc.rect(0,294,W,3,'F');

// =============================================
// FUNCIONES AUXILIARES (sin emoji)
// =============================================
function miniHeader(){
    doc.setFillColor(cDark[0],cDark[1],cDark[2]);doc.rect(0,0,W,20,'F');
    if(localLogo){try{doc.addImage(localLogo,'PNG',MG+2,3,14,14)}catch(e){}}
    doc.setTextColor(255,255,255);doc.setFontSize(9);doc.setFont('helvetica','bold');
    doc.text(localName,MG+20,11);
    doc.setTextColor(cAccent[0],cAccent[1],cAccent[2]);doc.setFontSize(10);
    doc.text('VS',105,11,{align:'center'});
    doc.setTextColor(255,255,255);doc.setFontSize(9);
    doc.text(visitName,W-MG-2,11,{align:'right'});
    if(visitLogo){try{doc.addImage(visitLogo,'PNG',W-MG-16,3,14,14)}catch(e){}}
    doc.setFillColor(cAccent[0],cAccent[1],cAccent[2]);doc.rect(0,20,W,1.5,'F');
}

function sectionHeader(title,color){
    checkSpace(14);
    doc.setFillColor(color[0],color[1],color[2]);
    doc.roundedRect(MG,y,CW,10,2,2,'F');
    doc.setTextColor(255,255,255);doc.setFontSize(12);doc.setFont('helvetica','bold');
    doc.text(title,MG+5,y+7);
    y+=14;
}

function subHeader(title,color){
    checkSpace(10);
    doc.setFillColor(color[0],color[1],color[2]);
    doc.rect(MG,y,3,7,'F');
    doc.setTextColor(color[0],color[1],color[2]);doc.setFontSize(10);doc.setFont('helvetica','bold');
    doc.text(title,MG+6,y+5.5);
    y+=10;
}

function textBlock(text,indent){
    if(!text)return;
    checkSpace(8);
    var ix=indent||0;
    doc.setFontSize(9);doc.setFont('helvetica','normal');doc.setTextColor(50,50,50);
    var lines=doc.splitTextToSize(text,CW-4-ix);
    lines.forEach(function(ln){
        checkSpace(4);
        doc.text(ln,MG+2+ix,y+3);
        y+=4;
    });
    y+=2;
}

async function addMediaImages(mediaArr){
    if(!mediaArr||!mediaArr.length)return;
    var imgs=mediaArr.filter(function(m){return m.type==='image'&&m.url&&m.url.length>50});
    if(!imgs.length)return;
    for(var ii=0;ii<imgs.length;ii++){
        var m=imgs[ii];
        var maxW=CW-20,maxH=80;
        try{
            var sz=await ppGetImgSize(m.url);
            var ratio=sz.w/sz.h;
            var drawW=maxW;
            var drawH=drawW/ratio;
            if(drawH>maxH){drawH=maxH;drawW=drawH*ratio}
            checkSpace(drawH+8);
            var imgX=MG+(CW-drawW)/2;
            doc.addImage(m.url,'JPEG',imgX,y,drawW,drawH);
            y+=drawH+2;
            if(m.title){
                doc.setFontSize(7);doc.setTextColor(cGray[0],cGray[1],cGray[2]);doc.setFont('helvetica','italic');
                doc.text(m.title,105,y+2,{align:'center'});
                y+=5;
            }
        }catch(e){y+=2}
    }
}

// =============================================
// PAGINA 2: SCOUTING
// =============================================
newPage();
miniHeader();
y=26;

sectionHeader('SCOUTING DEL RIVAL',cDark);

if(plan.rival_formation||plan.rival_style){
    checkSpace(12);
    doc.setFillColor(241,245,249);doc.roundedRect(MG,y,CW,10,2,2,'F');
    doc.setFontSize(9);doc.setFont('helvetica','bold');doc.setTextColor(cDark[0],cDark[1],cDark[2]);
    var formText=[];
    if(plan.rival_formation)formText.push('Formación: '+plan.rival_formation);
    if(plan.rival_style)formText.push('Estilo: '+plan.rival_style);
    doc.text(formText.join('     '),MG+5,y+6.5);
    y+=14;
}

if(plan.rival_strengths||plan.rival_weaknesses){
    checkSpace(30);
    var halfW=(CW-4)/2;
    var startY=y;
    var endY1=startY,endY2=startY;
    if(plan.rival_strengths){
        doc.setFillColor(cGreen[0],cGreen[1],cGreen[2]);doc.roundedRect(MG,y,halfW,6,1.5,1.5,'F');
        doc.setTextColor(255,255,255);doc.setFontSize(8);doc.setFont('helvetica','bold');
        doc.text('PUNTOS FUERTES',MG+3,y+4.2);
        var sy=y+9;
        doc.setFontSize(8);doc.setFont('helvetica','normal');doc.setTextColor(50,50,50);
        doc.splitTextToSize(plan.rival_strengths,halfW-6).forEach(function(ln){
            if(sy<278){doc.text(ln,MG+3,sy);sy+=3.5}
        });
        endY1=sy;
    }
    if(plan.rival_weaknesses){
        var rx=MG+halfW+4;
        doc.setFillColor(cRed[0],cRed[1],cRed[2]);doc.roundedRect(rx,startY,halfW,6,1.5,1.5,'F');
        doc.setTextColor(255,255,255);doc.setFontSize(8);doc.setFont('helvetica','bold');
        doc.text('PUNTOS DEBILES',rx+3,startY+4.2);
        var sy2=startY+9;
        doc.setFontSize(8);doc.setFont('helvetica','normal');doc.setTextColor(50,50,50);
        doc.splitTextToSize(plan.rival_weaknesses,halfW-6).forEach(function(ln){
            if(sy2<278){doc.text(ln,rx+3,sy2);sy2+=3.5}
        });
        endY2=sy2;
    }
    y=Math.max(endY1,endY2)+4;
}

// =============================================
// ---- Campo dibujado en PDF (rival o propio) ----
function pdfCampo(cx,cy,cw,ch,slots,resolver,color,titulo){
    doc.setFillColor(22,101,52);doc.roundedRect(cx,cy,cw,ch,2,2,'F');
    doc.setDrawColor(255,255,255);doc.setLineWidth(0.35);
    doc.rect(cx+2,cy+2,cw-4,ch-4);
    doc.line(cx+2,cy+ch/2,cx+cw-2,cy+ch/2);
    doc.circle(cx+cw/2,cy+ch/2,ch*0.08,'S');
    var aw=cw*0.5,ah=ch*0.13;
    doc.rect(cx+(cw-aw)/2,cy+2,aw,ah);doc.rect(cx+(cw-aw)/2,cy+ch-2-ah,aw,ah);
    var r=Math.max(2.4,Math.min(4.6,cw*0.045));
    var fs=Math.max(4,Math.min(6.5,cw*0.062));
    (slots||[]).forEach(function(s){
        var jugs=resolver(s)||[];
        var n=jugs.length;if(!n)return;
        var px=cx+cw*s.x/100,py=cy+ch*s.y/100;
        for(var k=0;k<n;k++){
            var j=jugs[k];var ox=(k-(n-1)/2)*(r*2.3);
            doc.setFillColor(color[0],color[1],color[2]);doc.setDrawColor(255,255,255);doc.setLineWidth(0.3);
            doc.circle(px+ox,py,r,'FD');
            doc.setTextColor(255,255,255);doc.setFontSize(fs);doc.setFont('helvetica','bold');
            doc.text(String(j.number||''),px+ox,py+fs*0.12,{align:'center'});
            doc.setFontSize(fs*0.85);doc.setFont('helvetica','normal');
            var nm=String(j.name||'');var partes=nm.trim().split(' ');nm=partes.length>1?partes[partes.length-1]:nm;
            if(nm.length>11)nm=nm.substring(0,10)+'.';
            doc.text(nm,px+ox,py+r+fs*0.42,{align:'center'});
        }
    });
    if(titulo){doc.setFontSize(6.5);doc.setFont('helvetica','bold');doc.setTextColor(255,255,255);doc.text(titulo,cx+cw/2,cy+ch-3.2,{align:'center'})}
}

// =============================================
// ALINEACION PREVISTA DEL RIVAL + ULTIMOS PARTIDOS
// =============================================
var jgL=plan.rival_players||[];
var slotsPrev=ppParseFormacion(plan.rival_formation);
var luPrev=ppMigrarLineup((plan.weekly_map&&plan.weekly_map.rival_lineup)||{});
var tienePrev=slotsPrev&&Object.keys(luPrev).some(function(k){return luPrev[k]&&luPrev[k].length});
if(tienePrev){
    checkSpace(112);
    subHeader('ALINEACIÓN PREVISTA — '+plan.rival_formation,cRed);
    var cwP=90,chP=100;
    pdfCampo(MG+(CW-cwP)/2,y,cwP,chP,slotsPrev,function(s){return (luPrev[s.slotId]||[]).map(function(i){return jgL[i]}).filter(Boolean)},cRed,'');
    y+=chP+6;
}
var recPdf=(plan.weekly_map&&plan.weekly_map.rival_recent)||[];
recPdf=recPdf.filter(function(r){return r.formation&&ppParseFormacion(r.formation)}).slice(0,3);
if(recPdf.length){
    checkSpace(90);
    subHeader('ÚLTIMOS PARTIDOS DEL RIVAL',cRed);
    var gap=4,cwR=(CW-gap*(recPdf.length-1))/recPdf.length,chR=Math.min(78,cwR*1.15);
    recPdf.forEach(function(r,i){
        var cx=MG+i*(cwR+gap);
        var luR=ppMigrarLineup(r.lineup||{});
        pdfCampo(cx,y,cwR,chR,ppParseFormacion(r.formation),function(s){return (luR[s.slotId]||[]).map(function(k){return jgL[k]}).filter(Boolean)},cRed,r.formation);
        doc.setFontSize(7.5);doc.setFont('helvetica','bold');doc.setTextColor(cDark[0],cDark[1],cDark[2]);
        var tit=(r.opponent?'vs '+r.opponent:'Partido '+(i+1))+(r.resultado?'  '+r.resultado:'');
        doc.text(doc.splitTextToSize(tit,cwR)[0],cx+cwR/2,y+chR+4,{align:'center'});
        doc.setFontSize(6.5);doc.setFont('helvetica','normal');doc.setTextColor(cGray[0],cGray[1],cGray[2]);
        var sub=[r.fecha?r.fecha.split('-').reverse().join('/'):'',r.local==='visitante'?'Visitante':'Local'].filter(Boolean).join(' · ');
        doc.text(sub,cx+cwR/2,y+chR+8,{align:'center'});
    });
    y+=chR+12;
}

// =============================================
// JUGADORES
// =============================================
var jg=plan.rival_players||[];
if(jg.length){
    checkSpace(14);
    sectionHeader('JUGADORES RIVAL ('+jg.length+')',cDark);

    var lineas=[
        {key:'porteros',label:'PORTEROS',color:cGreen,poss:PP_LINEAS.porteros.posiciones},
        {key:'defensas',label:'DEFENSAS',color:cBlue,poss:PP_LINEAS.defensas.posiciones},
        {key:'medios',label:'MEDIOS',color:cAccent,poss:PP_LINEAS.medios.posiciones},
        {key:'delanteros',label:'DELANTEROS',color:cRed,poss:PP_LINEAS.delanteros.posiciones}
    ];

    lineas.forEach(function(lin){
        var jugLin=jg.filter(function(j){return lin.poss.indexOf(j.position)>=0});
        if(!jugLin.length)return;
        checkSpace(10);
        subHeader(lin.label+' ('+jugLin.length+')',lin.color);

        jugLin.forEach(function(j){
            checkSpace(22);
            doc.setFillColor(cDark[0],cDark[1],cDark[2]);
            doc.circle(MG+6,y+5,4.5,'F');
            doc.setTextColor(cAccent[0],cAccent[1],cAccent[2]);doc.setFontSize(9);doc.setFont('helvetica','bold');
            doc.text(String(j.number||'?'),MG+6,y+6.2,{align:'center'});

            doc.setTextColor(cDark[0],cDark[1],cDark[2]);doc.setFontSize(10);doc.setFont('helvetica','bold');
            doc.text(j.name||'?',MG+14,y+4.5);
            doc.setFontSize(7);doc.setFont('helvetica','normal');doc.setTextColor(cGray[0],cGray[1],cGray[2]);
            var meta=[];
            if(j.position)meta.push(j.position);
            if(j.foot)meta.push(j.foot);
            if(j.year)meta.push(String(j.year));
            if(j.club_from)meta.push('Proc: '+j.club_from);
            doc.text(meta.join(' - '),MG+14,y+8);

            var stats=[];
            if(j.games)stats.push('PJ:'+j.games);
            if(j.minutes)stats.push(j.minutes+"'");
            if(j.goals)stats.push(j.goals+' gol'+(j.goals>1?'es':''));
            if(stats.length){
                doc.setFontSize(7);doc.setTextColor(cAccent[0],cAccent[1],cAccent[2]);doc.setFont('helvetica','bold');
                doc.text(stats.join(' - '),W-MG-2,y+4.5,{align:'right'});
            }
            y+=10;

            if(j.analysis){
                doc.setFontSize(8);doc.setFont('helvetica','normal');doc.setTextColor(60,60,70);
                var alines=doc.splitTextToSize(j.analysis,CW-16);
                alines.forEach(function(ln){
                    checkSpace(4);
                    doc.text(ln,MG+14,y+2);
                    y+=3.5;
                });
            }
            y+=2;
            doc.setDrawColor(226,232,240);doc.setLineWidth(0.2);
            doc.line(MG+14,y,W-MG,y);
            y+=3;
        });
    });
}

// =============================================
// NUESTRO PLAN: ALINEACION PROBABLE + CONVOCATORIA
// =============================================
var fPropia=String(par.formacion||'').trim();
if(fPropia&&!/^1-/.test(fPropia))fPropia='1-'+fPropia;
var slotsProp=ppSlotsPropios(par.formacion,fPropia);
var alSlots=Array.isArray(par.alineacion_slots)?par.alineacion_slots:[];
var convo=Array.isArray(par.convocados)?par.convocados:[];
var titu=Array.isArray(par.titulares)?par.titulares:[];
var supl=Array.isArray(par.suplentes)?par.suplentes:[];
var tieneAl=slotsProp&&alSlots.some(Boolean);
if(tieneAl||convo.length){
    newPage();miniHeader();y=26;
    sectionHeader('NUESTRO PLAN'+(par.formacion?' — '+par.formacion:''),cBlue);
    if(tieneAl){
        var cwO=100,chO=110;
        pdfCampo(MG+(CW-cwO)/2,y,cwO,chO,slotsProp,function(s){
            var idx=slotsProp.indexOf(s);var pid=alSlots[idx];if(!pid)return[];
            var j=(pp.plantilla||[]).find(function(x){return String(x.id)===String(pid)});
            if(!j){var t=titu.find(function(x){return String(x.id)===String(pid)});if(t)j={number:t.shirt_number,name:t.name}}
            return j?[j]:[];
        },cBlue,'');
        y+=chO+8;
    }
    if(convo.length){
        var noConv=(pp.plantilla||[]).filter(function(p){return !convo.some(function(c){return String(c.id)===String(p.id)})});
        var cols=[{t:'TITULARES ('+titu.length+')',c:cGreen,l:titu},{t:'SUPLENTES ('+supl.length+')',c:cAccent,l:supl},{t:'NO CONVOCADOS ('+noConv.length+')',c:cGray,l:noConv}];
        var gapC=4,cwC=(CW-gapC*2)/3;
        var maxN=Math.max.apply(null,cols.map(function(c){return c.l.length}));
        checkSpace(12+maxN*4.2);
        var y0=y;
        cols.forEach(function(col,i){
            var cx=MG+i*(cwC+gapC);var yy=y0;
            doc.setFillColor(col.c[0],col.c[1],col.c[2]);doc.roundedRect(cx,yy,cwC,6,1.5,1.5,'F');
            doc.setTextColor(255,255,255);doc.setFontSize(7.5);doc.setFont('helvetica','bold');doc.text(col.t,cx+3,yy+4.2);
            yy+=9;
            col.l.forEach(function(p,k){
                var num=p.shirt_number!==undefined?p.shirt_number:p.number;
                doc.setFillColor(k%2===0?241:255,k%2===0?245:255,k%2===0?249:255);doc.rect(cx,yy-3,cwC,4.2,'F');
                doc.setFontSize(7.5);doc.setFont('helvetica','bold');doc.setTextColor(col.c[0],col.c[1],col.c[2]);
                doc.text(num?String(num):'-',cx+2,yy);
                doc.setFont('helvetica','normal');doc.setTextColor(40,40,50);
                doc.text(doc.splitTextToSize(String(p.name||''),cwC-12)[0],cx+9,yy);
                yy+=4.2;
            });
        });
        y=y0+9+maxN*4.2+6;
    }
}

// =============================================
// CONFRONTACION: FASE RIVAL vs PLAN PROPIO
// =============================================
var pdfConfrontDone=false;
(function(){
    var fasesC=ppGetFases();var ourC=ppGetOurPhases();
    var pares=[];var usadasC={};
    fasesC.forEach(function(f){
        var pid=(typeof ppPairDe==='function')?ppPairDe(f):null;
        var sec=pid?ppSeccionPropia(pid):null;
        var od=sec?(ourC[sec.id]||{}):null;
        var tieneR=!!(f.notes||(f.media&&f.media.length));
        var tieneN=!!(od&&(od.notes||(od.media&&od.media.length)));
        if(sec)usadasC[sec.id]=true;
        if(tieneR||tieneN)pares.push({f:f,sec:sec,od:od});
    });
    var sueltasC=PP_OUR_SECTIONS.filter(function(s){return !s.type&&!usadasC[s.id]&&ourC[s.id]&&(ourC[s.id].notes||(ourC[s.id].media&&ourC[s.id].media.length))});
    if(!pares.some(function(p){return p.sec}))return;
    pdfConfrontDone=true;
    pdfConfrontPares=pares;pdfConfrontSueltas=sueltasC;
})();
var pdfConfrontPares,pdfConfrontSueltas;
if(pdfConfrontDone){
    newPage();miniHeader();y=26;
    sectionHeader('CONFRONTACIÓN — ELLOS vs NOSOTROS',cDark);
    var gapK=4,cwK=(CW-gapK)/2,rxK=MG+cwK+gapK;
    doc.setFontSize(8);doc.setFont('helvetica','bold');
    doc.setTextColor(cRed[0],cRed[1],cRed[2]);doc.text('RIVAL: '+String(par.opponent||'').toUpperCase(),MG,y+3);
    doc.setTextColor(cGreen[0],cGreen[1],cGreen[2]);doc.text('NOSOTROS',rxK,y+3);
    y+=7;
    function colTexto(txt,x,w,yy){
        if(!txt)return yy;
        doc.setFontSize(8);doc.setFont('helvetica','normal');doc.setTextColor(50,50,50);
        var lines=doc.splitTextToSize(txt,w-6);
        lines.forEach(function(ln){doc.text(ln,x+3,yy);yy+=3.6});
        return yy+1;
    }
    async function colImagenes(media,x,w,yy){
        var imgs=(media||[]).filter(function(m){return m.type==='image'&&m.url&&m.url.length>50}).slice(0,2);
        for(var ii=0;ii<imgs.length;ii++){
            try{var sz=await ppGetImgSize(imgs[ii].url);var ratio=sz.w/sz.h;var dw=w-6,dh=dw/ratio;if(dh>48){dh=48;dw=dh*ratio}
                doc.addImage(imgs[ii].url,'JPEG',x+3,yy,dw,dh);yy+=dh+2}catch(e){}
        }
        return yy;
    }
    for(var pi=0;pi<pdfConfrontPares.length;pi++){
        var pr=pdfConfrontPares[pi];
        var nR=doc.splitTextToSize(pr.f.notes||'',cwK-6).length,nN=doc.splitTextToSize((pr.od&&pr.od.notes)||'',cwK-6).length;
        var imR=(pr.f.media||[]).filter(function(m){return m.type==='image'}).length?50:0,imN=(pr.od&&pr.od.media||[]).filter(function(m){return m.type==='image'}).length?50:0;
        var need=12+Math.max(nR*3.6+imR,nN*3.6+imN);
        checkSpace(Math.min(need,120));
        var yTop=y;
        doc.setFillColor(cRed[0],cRed[1],cRed[2]);doc.roundedRect(MG,y,cwK,6,1.5,1.5,'F');
        doc.setTextColor(255,255,255);doc.setFontSize(8);doc.setFont('helvetica','bold');doc.text(doc.splitTextToSize(pr.f.title,cwK-6)[0],MG+3,y+4.2);
        doc.setFillColor(pr.sec?cGreen[0]:200,pr.sec?cGreen[1]:200,pr.sec?cGreen[2]:200);doc.roundedRect(rxK,y,cwK,6,1.5,1.5,'F');
        doc.setTextColor(255,255,255);doc.text(pr.sec?doc.splitTextToSize(pr.sec.title,cwK-6)[0]:'(sin respuesta)',rxK+3,y+4.2);
        var yR=y+9,yN=y+9;
        yR=colTexto(pr.f.notes,MG,cwK,yR);yR=await colImagenes(pr.f.media,MG,cwK,yR);
        if(pr.od){yN=colTexto(pr.od.notes,rxK,cwK,yN);yN=await colImagenes(pr.od.media,rxK,cwK,yN)}
        y=Math.max(yR,yN)+3;
        doc.setDrawColor(226,232,240);doc.setLineWidth(0.2);doc.line(MG,y,MG+CW,y);y+=3;
    }
    if(pdfConfrontSueltas.length){
        checkSpace(14);
        subHeader('OTROS APARTADOS PROPIOS',cGreen);
        for(var si2=0;si2<pdfConfrontSueltas.length;si2++){
            var sc=pdfConfrontSueltas[si2];var dd=ourC2(sc.id);
            checkSpace(12);
            doc.setFontSize(9);doc.setFont('helvetica','bold');doc.setTextColor(cGreen[0],cGreen[1],cGreen[2]);doc.text(sc.title+':',MG+6,y+3);y+=6;
            if(dd.notes){textBlock(dd.notes,4)}
            await addMediaImages(dd.media);
        }
    }
}
function ourC2(id){var o=ppGetOurPhases();return o[id]||{}}

// =============================================
// FASES DEL JUEGO RIVAL
// =============================================
var fa=plan.tactical_phases||[];
var fasesConContenido=fa.filter(function(f){return f.notes||(f.media&&f.media.length)});
if(fasesConContenido.length&&!pdfConfrontDone){
    checkSpace(14);
    sectionHeader('FASES DEL JUEGO RIVAL',cDark);

    var faseColors=[[15,110,86],[8,80,65],[153,60,29],[12,68,124],[60,52,137],[113,43,19]];
    for(var fi=0;fi<fa.length;fi++){
        var f=fa[fi];
        if(!f.notes&&(!f.media||!f.media.length))continue;
        checkSpace(16);

        var fc=faseColors[fi%faseColors.length];
        doc.setFillColor(fc[0],fc[1],fc[2]);doc.roundedRect(MG,y,CW,7,1.5,1.5,'F');
        doc.setTextColor(255,255,255);doc.setFontSize(9);doc.setFont('helvetica','bold');
        doc.text(f.title,MG+4,y+5);
        y+=10;

        if(f.notes){textBlock(f.notes)}
        await addMediaImages(f.media);
    }
}

// =============================================
// PLAN TACTICO PROPIO
// =============================================
var ourPhases=ppGetOurPhases();
var hasOur=false;
PP_OUR_SECTIONS.forEach(function(sec){if(sec.id){var d=ourPhases[sec.id];if(d&&(d.notes||(d.media&&d.media.length)))hasOur=true}});

if(hasOur&&!pdfConfrontDone){
    checkSpace(14);
    sectionHeader('PLAN TÁCTICO PROPIO'+(plan.our_formation?' — '+plan.our_formation:''),cDark);

    for(var si=0;si<PP_OUR_SECTIONS.length;si++){
        var sec=PP_OUR_SECTIONS[si];
        if(sec.type==='title'){
            checkSpace(10);
            var tColor=sec.color==='#22c55e'?cGreen:sec.color==='#3b82f6'?cBlue:sec.color==='#f59e0b'?cAccent:cPurple;
            subHeader(sec.label,tColor);
            continue;
        }
        var d=ourPhases[sec.id];
        if(!d||(!d.notes&&(!d.media||!d.media.length)))continue;

        checkSpace(10);
        doc.setFontSize(9);doc.setFont('helvetica','bold');
        var secColor=sec.color==='#22c55e'?cGreen:sec.color==='#3b82f6'?cBlue:sec.color==='#f59e0b'?cAccent:cPurple;
        doc.setTextColor(secColor[0],secColor[1],secColor[2]);
        doc.text(sec.title+':',MG+6,y+3);
        y+=6;

        if(d.notes){textBlock(d.notes,4)}
        await addMediaImages(d.media);
    }
}

// =============================================
// ABPs
// =============================================
var abpCards=ppGetAbpCards();
if(abpCards.length){
    checkSpace(14);
    sectionHeader('ABPs — ACCIONES A BALÓN PARADO ('+abpCards.length+')',cPurple);

    var jugP=pp.plantilla;
    var jugR=(plan.rival_players||[]).map(function(j,i){return{id:'r_'+i,number:j.number,name:j.name}});

    for(var ci=0;ci<abpCards.length;ci++){
        var c=abpCards[ci];
        checkSpace(30);
        var esOf=c.tipo==='ofensiva';
        var abpColor=esOf?cGreen:cBlue;

        doc.setFillColor(abpColor[0],abpColor[1],abpColor[2]);doc.roundedRect(MG,y,CW,8,2,2,'F');
        doc.setTextColor(255,255,255);doc.setFontSize(10);doc.setFont('helvetica','bold');
        doc.text((c.name||'ABP '+(ci+1)),MG+4,y+5.5);
        var tags=[c.tipo.toUpperCase(),c.subtipo,c.espacio,c.perfil,c.distancia].filter(Boolean);
        doc.setFontSize(7);doc.setFont('helvetica','normal');
        doc.text(tags.join(' | '),W-MG-2,y+5.5,{align:'right'});
        y+=12;

        // Imagen ABP respetando proporcion
        if(c.imagen&&c.imagen.length>50){
            try{
                var abpSz=await ppGetImgSize(c.imagen);
                var abpRatio=abpSz.w/abpSz.h;
                var abpMaxW=CW-20,abpMaxH=70;
                var abpW=abpMaxW,abpH=abpW/abpRatio;
                if(abpH>abpMaxH){abpH=abpMaxH;abpW=abpH*abpRatio}
                checkSpace(abpH+6);
                var abpX=MG+(CW-abpW)/2;
                doc.setDrawColor(abpColor[0],abpColor[1],abpColor[2]);doc.setLineWidth(0.8);
                doc.roundedRect(abpX-1,y-1,abpW+2,abpH+2,2,2,'S');
                doc.addImage(c.imagen,'JPEG',abpX,y,abpW,abpH);
                y+=abpH+4;
            }catch(e){}
        }

        if(esOf){
            var hasRoles=false;
            PP_ABP_ROLES_OF.forEach(function(r){if((c['of_'+r]||[]).length)hasRoles=true});
            if(hasRoles){
                checkSpace(8);
                PP_ABP_ROLES_OF.forEach(function(r){
                    var pls=c['of_'+r]||[];
                    if(!pls.length)return;
                    checkSpace(5);
                    doc.setFontSize(8);doc.setFont('helvetica','bold');doc.setTextColor(abpColor[0],abpColor[1],abpColor[2]);
                    doc.text(PP_ABP_ROLES_OF_LABELS[r]+':',MG+4,y+3);
                    doc.setFont('helvetica','normal');doc.setTextColor(50,50,50);
                    doc.text(pls.map(function(pid){return ppAbpPlayerName(pid,jugP)}).join(', '),MG+30,y+3);
                    y+=5;
                });
            }
            if(c.sena){
                checkSpace(5);
                doc.setFontSize(8);doc.setFont('helvetica','bold');doc.setTextColor(cPurple[0],cPurple[1],cPurple[2]);
                doc.text('Sena:',MG+4,y+3);
                doc.setFont('helvetica','normal');doc.setTextColor(50,50,50);
                doc.text(c.sena,MG+20,y+3);
                y+=5;
            }
        }

        if(!esOf){
            var marcas=c.marcas||[];
            var hasMarcas=marcas.some(function(m){return m.rival_idx||m.propio_id});
            if(hasMarcas){
                checkSpace(8);
                doc.setFontSize(8);doc.setFont('helvetica','bold');doc.setTextColor(abpColor[0],abpColor[1],abpColor[2]);
                doc.text('MARCAS:',MG+4,y+3);y+=5;
                marcas.forEach(function(m,mi){
                    if(!m.rival_idx&&!m.propio_id)return;
                    checkSpace(5);
                    doc.setFillColor(mi%2===0?245:250,247,252);doc.roundedRect(MG+4,y-1,CW-8,5,1,1,'F');
                    doc.setFontSize(7.5);doc.setFont('helvetica','normal');doc.setTextColor(50,50,50);
                    doc.text(ppAbpPlayerName(m.rival_idx,jugR),MG+8,y+2.5);
                    doc.setTextColor(cAccent[0],cAccent[1],cAccent[2]);doc.setFont('helvetica','bold');
                    doc.text('vs',105,y+2.5,{align:'center'});
                    doc.setTextColor(50,50,50);doc.setFont('helvetica','normal');
                    doc.text(ppAbpPlayerName(m.propio_id,jugP),112,y+2.5);
                    y+=5.5;
                });
            }
            PP_ABP_ROLES_DF.forEach(function(r){
                var pls=c['df_'+r]||[];
                if(!pls.length)return;
                checkSpace(5);
                doc.setFontSize(8);doc.setFont('helvetica','bold');doc.setTextColor(abpColor[0],abpColor[1],abpColor[2]);
                doc.text(PP_ABP_ROLES_DF_LABELS[r]+':',MG+4,y+3);
                doc.setFont('helvetica','normal');doc.setTextColor(50,50,50);
                doc.text(pls.map(function(pid){return ppAbpPlayerName(pid,jugP)}).join(', '),MG+30,y+3);
                y+=5;
            });
            if(c.df_barrera&&c.df_barrera.length){
                checkSpace(5);
                doc.setFontSize(8);doc.setFont('helvetica','bold');doc.setTextColor(abpColor[0],abpColor[1],abpColor[2]);
                doc.text('Barrera:',MG+4,y+3);
                doc.setFont('helvetica','normal');doc.setTextColor(50,50,50);
                doc.text(c.df_barrera.map(function(pid){return ppAbpPlayerName(pid,jugP)}).join(', '),MG+24,y+3);
                y+=5;
            }
        }

        if(c.explicacion){
            checkSpace(8);
            doc.setFontSize(8);doc.setFont('helvetica','bold');doc.setTextColor(cGray[0],cGray[1],cGray[2]);
            doc.text('Explicación:',MG+4,y+3);y+=4;
            textBlock(c.explicacion,4);
        }

        y+=3;
        doc.setDrawColor(226,232,240);doc.setLineWidth(0.3);
        doc.line(MG,y,W-MG,y);
        y+=5;
    }
}

// =============================================
// PLAN SEMANAL
// =============================================
var ob=plan.weekly_objectives||[];
if(ob.length){
    checkSpace(14);
    sectionHeader('PLAN SEMANAL ('+ob.length+' objetivos)',cAccent);

    ob.forEach(function(o,i){
        checkSpace(16);
        var cont=PP_CONTENIDOS.find(function(c){return c.id===o.contenido});
        var cc=!cont?cGray:cont.color==='#f97316'?[249,115,22]:cont.color==='#eab308'?[234,179,8]:cont.color==='#22c55e'?cGreen:cont.color==='#3b82f6'?cBlue:cGray;

        doc.setFillColor(cc[0],cc[1],cc[2]);doc.circle(MG+4,y+3,3,'F');
        doc.setTextColor(255,255,255);doc.setFontSize(9);doc.setFont('helvetica','bold');
        doc.text(String(i+1),MG+4,y+4.2,{align:'center'});

        doc.setTextColor(cDark[0],cDark[1],cDark[2]);doc.setFontSize(10);
        doc.text(o.text,MG+10,y+4.5);
        y+=7;

        var meta2=[];
        if(cont)meta2.push(cont.label);
        if(o.session_day)meta2.push(o.session_day);
        if(o.ejercicios&&o.ejercicios.length)meta2.push(o.ejercicios.length+' ejercicio'+(o.ejercicios.length>1?'s':''));
        if(meta2.length){
            doc.setFontSize(7);doc.setFont('helvetica','normal');doc.setTextColor(cGray[0],cGray[1],cGray[2]);
            doc.text(meta2.join('  |  '),MG+10,y+2);
            y+=5;
        }

        if(o.notas){
            doc.setFontSize(8);doc.setFont('helvetica','italic');doc.setTextColor(cGray[0],cGray[1],cGray[2]);
            doc.text(o.notas,MG+10,y+2);
            y+=5;
        }

        if(o.ejercicios&&o.ejercicios.length){
            o.ejercicios.forEach(function(ej){
                checkSpace(5);
                doc.setFontSize(7);doc.setFont('helvetica','normal');doc.setTextColor(cPurple[0],cPurple[1],cPurple[2]);
                doc.text('> '+ej.name+(ej.category?' ('+ej.category+')':''),MG+14,y+2);
                y+=4;
            });
        }
        y+=2;
    });
}

// =============================================
// PIE DE PAGINA
// =============================================
var tp=doc.internal.getNumberOfPages();
for(var pg=1;pg<=tp;pg++){
    doc.setPage(pg);
    if(pg===1)continue;
    doc.setFillColor(cDark[0],cDark[1],cDark[2]);doc.rect(0,287,W,10,'F');
    doc.setFillColor(cAccent[0],cAccent[1],cAccent[2]);doc.rect(0,287,W,0.5,'F');
    doc.setFontSize(7);doc.setTextColor(cGray[0],cGray[1],cGray[2]);
    doc.text('TopLiderCoach HUB — '+localName+' vs '+visitName,105,292,{align:'center'});
    doc.text(pg+'/'+tp,W-MG,292,{align:'right'});
    doc.setTextColor(cAccent[0],cAccent[1],cAccent[2]);
    doc.text(fecha,MG,292);
}

doc.save('PlanPartido_'+rivalNom.replace(/\s+/g,'_')+'.pdf');
showToast('PDF generado');
}

function ppPresentacion(){
    if(!pp.planActual||!pp.partidoActual)return;
    var plan=pp.planActual,par=pp.partidoActual,sl=[];
    var rN=par.opponent;
    var pN=(typeof clubData!=='undefined'&&clubData&&clubData.name)?clubData.name:'Nuestro equipo';
    var rLogo=(pp.rivalActual&&pp.rivalActual.logo_url)?pp.rivalActual.logo_url:'';
    var pLogo=(typeof clubData!=='undefined'&&clubData&&clubData.logo_url)?clubData.logo_url:'';
    var eR=rLogo?'<img src="'+rLogo+'" style="width:120px;height:120px;object-fit:contain">':'<div style="width:120px;height:120px;background:#1e293b;border-radius:16px;display:flex;align-items:center;justify-content:center;font-size:60px">\ud83d\udee1\ufe0f</div>';
    var eP=pLogo?'<img src="'+pLogo+'" style="width:120px;height:120px;object-fit:contain">':'';
    function push(html,team,notes){sl.push({html:html,team:team||'',notes:notes||''})}
    function mediaHtml(media){
        var imgs='';
        if(media&&media.length){
            var ii=media.filter(function(m){return (m.type==='image'||m.type==='video'||m.type==='link')&&m.url});
            if(ii.length){
                imgs='<div style="display:flex;flex-wrap:wrap;gap:14px;margin-top:20px;justify-content:center">';
                ii.forEach(function(m){
                    if(m.type==='image'){imgs+='<div style="text-align:center"><img src="'+m.url+'" onclick="ppPresVerImg(this.src)" style="max-width:min(560px,46vw);max-height:44vh;cursor:pointer;border-radius:8px;border:2px solid rgba(255,255,255,0.2)"><div style="font-size:12px;color:#94a3b8;margin-top:6px">'+ppEsc(m.title||'')+'</div></div>'}
                    else{imgs+='<div style="text-align:center"><a href="'+ppEsc(m.url)+'" target="_blank" style="display:inline-flex;align-items:center;gap:8px;padding:10px 20px;background:#1e293b;border:2px solid #f97316;border-radius:10px;color:#f97316;text-decoration:none;font-size:15px;font-weight:600;cursor:pointer">\ud83c\udfac '+ppEsc(m.title||'Ver video')+'</a></div>'}
                });
                imgs+='</div>';
            }
        }
        return imgs;
    }
    var fe=new Date(par.match_date+'T12:00:00').toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long'});
    push('<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;gap:24px">'+eR+'<div style="font-size:48px;font-weight:800;color:#fff;text-transform:uppercase">'+ppEsc(rN)+'</div><div style="font-size:24px;color:#f59e0b">'+(par.competition||'')+'</div><div style="font-size:20px;color:#94a3b8">'+fe+'</div></div>','');
    if(plan.rival_formation){
        var sP=ppParseFormacion(plan.rival_formation);
        if(sP)push('<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:20px"><div style="font-size:28px;color:#fff;font-weight:700;margin-bottom:16px">'+ppEsc(rN)+' \u2014 '+plan.rival_formation+'</div>'+ppRenderCampo(sP,(plan.weekly_map&&plan.weekly_map.rival_lineup)||{},plan.rival_players||[],'big')+'</div>','rival');
    }
    if(plan.rival_strengths||plan.rival_weaknesses){
        push('<div style="padding:34px 44px;overflow-y:auto;height:100%"><h2 style="font-size:36px;color:#fff;margin:0 0 30px;border-bottom:3px solid #f59e0b;padding-bottom:10px">Scouting</h2><div style="display:grid;grid-template-columns:1fr 1fr;gap:30px">'+(plan.rival_strengths?'<div><div style="font-size:20px;color:#22c55e;font-weight:700;margin-bottom:10px">\ud83d\udcaa Fuertes</div><div style="font-size:20px;color:#e2e8f0;line-height:1.7;white-space:pre-wrap">'+ppEsc(plan.rival_strengths)+'</div></div>':'')+(plan.rival_weaknesses?'<div><div style="font-size:20px;color:#ef4444;font-weight:700;margin-bottom:10px">\ud83d\udcc9 Debiles</div><div style="font-size:20px;color:#e2e8f0;line-height:1.7;white-space:pre-wrap">'+ppEsc(plan.rival_weaknesses)+'</div></div>':'')+'</div></div>','rival');
    }
    (plan.tactical_phases||[]).forEach(function(f){
        if(!f.notes&&(!f.media||!f.media.length))return;
        push('<div style="padding:30px 44px;overflow-y:auto;height:100%"><h2 style="font-size:34px;color:#fff;margin:0 0 22px;border-bottom:3px solid #f59e0b;padding-bottom:10px">'+ppEsc(f.title)+'</h2>'+(f.notes?'<div style="font-size:21px;color:#e2e8f0;line-height:1.7;white-space:pre-wrap">'+ppEsc(f.notes)+'</div>':'')+mediaHtml(f.media)+'</div>','rival',f.notes||'');
    });
    var ourPhases2=ppGetOurPhases();var currentTitle='';
    PP_OUR_SECTIONS.forEach(function(sec){
        if(sec.type==='title'){currentTitle=sec.label;return}
        var d=ourPhases2[sec.id];
        if(!d||(!d.notes&&(!d.media||!d.media.length)))return;
        push('<div style="padding:30px 44px;overflow-y:auto;height:100%"><div style="font-size:15px;color:'+sec.color+';text-transform:uppercase;letter-spacing:1px;margin-bottom:8px">'+currentTitle+'</div><h2 style="font-size:34px;color:#fff;margin:0 0 22px;border-bottom:3px solid '+sec.color+';padding-bottom:10px">'+ppEsc(sec.title)+'</h2>'+(d.notes?'<div style="font-size:21px;color:#e2e8f0;line-height:1.7;white-space:pre-wrap">'+ppEsc(d.notes)+'</div>':'')+mediaHtml(d.media)+'</div>','own',d.notes||'');
    });
    var abpCards=ppGetAbpCards();
    if(abpCards.length){
        push('<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%"><h2 style="font-size:42px;color:#a855f7;font-weight:800;margin:0">\ud83c\udfaf ABPs</h2><div style="font-size:20px;color:#94a3b8;margin-top:10px">'+abpCards.length+' acción'+(abpCards.length>1?'es':'')+' a balón parado</div></div>','own');
        abpCards.forEach(function(c){
            var tags=[c.tipo,c.subtipo,c.espacio,c.perfil].filter(Boolean).join(' \u00b7 ');
            var color=c.tipo==='ofensiva'?'#22c55e':'#3b82f6';
            var imgHtml=c.imagen&&c.imagen.length>50?'<div style="margin:16px auto;text-align:center"><img src="'+c.imagen+'" onclick="ppPresVerImg(this.src)" style="max-width:min(760px,62vw);max-height:46vh;border-radius:12px;border:3px solid '+color+';cursor:pointer"></div>':'';
            var rolesHtml='';
            if(c.tipo==='ofensiva'){var rols=[];PP_ABP_ROLES_OF.forEach(function(r){var pls=c['of_'+r]||[];if(pls.length)rols.push('<span style="color:'+color+';font-weight:700">'+PP_ABP_ROLES_OF_LABELS[r]+':</span> '+pls.map(function(pid){return ppAbpPlayerName(pid,pp.plantilla)}).join(', '))});if(c.sena)rols.push('<span style="color:#a855f7;font-weight:700">Se\u00f1a:</span> '+ppEsc(c.sena));if(rols.length)rolesHtml='<div style="font-size:17px;color:#e2e8f0;line-height:2;margin-top:16px">'+rols.join('<br>')+'</div>'}
            if(c.tipo==='defensiva'){var rols=[];(c.marcas||[]).forEach(function(m,i){if(m.rival_idx||m.propio_id){var rn=ppAbpPlayerName(m.rival_idx,(pp.planActual.rival_players||[]).map(function(j,k){return{id:'r_'+k,number:j.number,name:j.name}}));var pn=ppAbpPlayerName(m.propio_id,pp.plantilla);rols.push('<span style="color:#f59e0b">Marca '+(i+1)+':</span> '+rn+' \u2694\ufe0f '+pn)}});PP_ABP_ROLES_DF.forEach(function(r){var pls=c['df_'+r]||[];if(pls.length)rols.push('<span style="color:'+color+';font-weight:700">'+PP_ABP_ROLES_DF_LABELS[r]+':</span> '+pls.map(function(pid){return ppAbpPlayerName(pid,pp.plantilla)}).join(', '))});if(rols.length)rolesHtml='<div style="font-size:16px;color:#e2e8f0;line-height:2;margin-top:16px">'+rols.join('<br>')+'</div>'}
            push('<div style="padding:26px 44px;overflow-y:auto;height:100%"><div style="display:flex;align-items:center;gap:12px;margin-bottom:8px"><div style="font-size:15px;color:'+color+';text-transform:uppercase;letter-spacing:1px;font-weight:700">'+ppEsc(c.tipo)+'</div><div style="font-size:13px;color:#64748b">'+ppEsc(tags)+'</div></div><h2 style="font-size:34px;color:#fff;margin:0 0 12px;border-bottom:3px solid '+color+';padding-bottom:10px">'+ppEsc(c.name||'ABP')+'</h2>'+imgHtml+rolesHtml+(c.explicacion?'<div style="font-size:18px;color:#cbd5e1;margin-top:16px;line-height:1.6;white-space:pre-wrap">'+ppEsc(c.explicacion)+'</div>':'')+'</div>',c.de==='rival'?'rival':'own',c.explicacion||'');
        });
    }
    (plan.linked_exercises||[]).forEach(function(ej){if(ej.thumbnail_svg)push('<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:40px"><div style="font-size:24px;color:#fff;font-weight:700;margin-bottom:16px">'+ppEsc(ej.name)+'</div><div style="width:80%;max-width:900px;aspect-ratio:8/5;border-radius:12px;overflow:hidden;background:#0f4c2a">'+ej.thumbnail_svg+'</div></div>','own')});
    push('<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;gap:20px">'+eP+'<div style="font-size:36px;font-weight:800;color:#f59e0b">VAMOS A POR ELLOS</div></div>','');
    if(!sl.length){showToast('Sin contenido');return}
    window._ppPresSlides=sl;window._ppPresIdx=0;
    function hdr(team){
        if(team==='rival')return '<div style="flex-shrink:0;display:flex;align-items:center;gap:12px;padding:9px 22px;background:rgba(127,29,29,.35);border-bottom:2px solid #ef4444">'+(rLogo?'<img src="'+rLogo+'" style="width:36px;height:36px;object-fit:contain">':'<span style="font-size:22px">\ud83d\udee1\ufe0f</span>')+'<span style="font-size:19px;font-weight:800;color:#fff;text-transform:uppercase;letter-spacing:.5px">'+ppEsc(rN)+'</span><span style="margin-left:auto;font-size:12px;font-weight:800;color:#fca5a5;background:#7f1d1d;border:1px solid #ef4444;padding:4px 12px;border-radius:20px;letter-spacing:1px">AN\u00c1LISIS RIVAL</span></div>';
        if(team==='own')return '<div style="flex-shrink:0;display:flex;align-items:center;gap:12px;padding:9px 22px;background:rgba(6,95,70,.35);border-bottom:2px solid #10b981">'+(pLogo?'<img src="'+pLogo+'" style="width:36px;height:36px;object-fit:contain">':'<span style="font-size:22px">\u26bd</span>')+'<span style="font-size:19px;font-weight:800;color:#fff;text-transform:uppercase;letter-spacing:.5px">'+ppEsc(pN)+'</span><span style="margin-left:auto;font-size:12px;font-weight:800;color:#6ee7b7;background:#065f46;border:1px solid #10b981;padding:4px 12px;border-radius:20px;letter-spacing:1px">NUESTRO PLAN</span></div>';
        return '';
    }
    function render(){
        var s=sl[window._ppPresIdx];
        var c=document.getElementById('pp-pres-content');
        if(c)c.innerHTML=hdr(s.team)+'<div style="flex:1;min-height:0;position:relative">'+s.html+'</div>';
        var ct=document.getElementById('pp-pres-counter');
        if(ct)ct.textContent=(window._ppPresIdx+1)+' / '+sl.length;
    }
    window._ppPresRender=render;
    var ov=document.createElement('div');
    ov.id='pp-presentacion';
    ov.style.cssText='position:fixed;inset:0;z-index:99999;background:#0a0a0a;display:flex;flex-direction:column';
    ov.innerHTML='<div id="pp-pres-content" style="flex:1;min-height:0;display:flex;flex-direction:column"></div><div style="flex-shrink:0;padding:8px 16px;display:flex;align-items:center;justify-content:space-between;background:#111;border-top:1px solid #1e293b"><button onclick="ppPresAnterior()" style="padding:7px 18px;background:#1e293b;border:1px solid #334155;color:#94a3b8;border-radius:6px;cursor:pointer;font-size:14px">\u2190 Anterior</button><span id="pp-pres-counter" style="color:#64748b;font-size:14px"></span><div style="display:flex;gap:8px"><button onclick="ppPresSiguiente()" style="padding:7px 18px;background:#3b82f6;border:none;color:#fff;border-radius:6px;cursor:pointer;font-size:14px">Siguiente \u2192</button><button onclick="ppPresCerrar()" style="padding:7px 14px;background:#7f1d1d;border:1px solid #dc2626;color:#fca5a5;border-radius:6px;cursor:pointer;font-size:14px">\u2715 Salir</button></div></div>';
    document.body.appendChild(ov);
    render();
    try{if(ov.requestFullscreen){var fp=ov.requestFullscreen();if(fp&&fp.catch)fp.catch(function(){})}}catch(e){}
    document.addEventListener('keydown',ppPresKeyHandler);
}
function ppPresVerImg(src){var s=window._ppPresSlides&&window._ppPresSlides[window._ppPresIdx];ppMostrarVisor(src,s?s.notes:'')}
function ppPresAnterior(){if(window._ppPresIdx>0){window._ppPresIdx--;window._ppPresRender()}}
function ppPresSiguiente(){if(window._ppPresIdx<window._ppPresSlides.length-1){window._ppPresIdx++;window._ppPresRender()}}
function ppPresCerrar(){var el=document.getElementById('pp-presentacion');if(el)el.remove();try{if(document.fullscreenElement)document.exitFullscreen()}catch(e){}document.removeEventListener('keydown',ppPresKeyHandler)}
function ppPresKeyHandler(e){var visor=document.getElementById('pp-img-viewer');if(e.key==='Escape'&&visor){visor.remove();return}if(e.key==='ArrowRight'||e.key===' '){e.preventDefault();ppPresSiguiente()}else if(e.key==='ArrowLeft'){e.preventDefault();ppPresAnterior()}else if(e.key==='Escape'){ppPresCerrar()}}
var _ppOrig=ppRenderContenido;ppRenderContenido=function(){_ppOrig();setTimeout(ppAddBotonesSalida,100)};

async function ppSubirFotoJugador(input){var file=input.files[0];if(!file)return;try{var dataUrl=await ppComprimirImagen(file,200);_ppJugadorPhoto=dataUrl;var prev=document.getElementById('ppj-photo-preview');if(prev)prev.innerHTML='<img src="'+dataUrl+'" style="width:100%;height:100%;object-fit:cover">'}catch(e){showToast('Error: '+e.message)}}
function ppQuitarFotoJugador(){_ppJugadorPhoto='';var prev=document.getElementById('ppj-photo-preview');if(prev)prev.innerHTML='<span style="font-size:20px;color:#475569">📷</span>'}
registrarSubTab('matchstats', 'planpartido', initPlanPartido);
// ===== Traer del dossier: copia al plan lo que hay en Análisis de Rivales para este rival =====
// Rellena solo lo que está vacío en el plan; lo ya escrito no se toca.
function ppNormNombre(t){return String(t||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ')}
async function ppTraerDelDossier(){
    if(!pp.planActual){showToast('Carga primero un plan de partido');return}
    var rival=(pp.partidoActual&&pp.partidoActual.opponent?pp.partidoActual.opponent:'').trim();
    if(!rival){showToast('Este partido no tiene rival escrito');return}
    try{
        var cId=window.clubId||clubId;
        var res=await supabaseClient.from('equipos_rivales').select('id, nombre').eq('club_id',cId);
        if(res.error)throw res.error;
        var eq=(res.data||[]).find(function(e){return ppNormNombre(e.nombre)===ppNormNombre(rival)});
        if(!eq){showToast('No hay ningún equipo llamado «'+rival+'» en Rivales. Créalo allí con ese mismo nombre.');return}
        var rd=await supabaseClient.from('analista_dossiers').select('scouting, abps').eq('club_id',cId).eq('equipo_rival_id',eq.id).maybeSingle();
        if(rd.error)throw rd.error;
        var d=rd.data;
        if(!d){showToast('«'+eq.nombre+'» todavía no tiene dossier en Análisis de Rivales.');return}
        var sc=d.scouting||{},pl=pp.planActual,up={},traido=[],yaHabia=[];
        var formaciones=['1-4-3-3','1-4-4-2','1-4-2-3-1','1-4-1-4-1','1-3-5-2','1-3-4-3','1-5-3-2','1-5-4-1','1-4-5-1','1-4-4-1-1'];
        var campo=function(clave,valor,nombre){
            valor=String(valor||'').trim();if(!valor)return;
            if(String(pl[clave]||'').trim()){if(String(pl[clave]).trim()!==valor)yaHabia.push(nombre);return}
            up[clave]=valor;traido.push(nombre);
        };
        if(sc.sistema&&formaciones.indexOf(sc.sistema)>=0)campo('rival_formation',sc.sistema,'formación');
        campo('rival_style',sc.estilo,'estilo');
        campo('rival_strengths',sc.fuertes,'puntos fuertes');
        campo('rival_weaknesses',sc.debiles,'puntos débiles');
        // Balón parado del rival: una tarjeta por acción, sin repetir las ya traídas
        var subtipos={'Corner':'corner','Falta lateral':'falta','Falta frontal':'falta','Saque de banda':'saque_banda','Penalti':'penalti'};
        var cards=ppGetAbpCards().slice(),nuevas=0;
        (d.abps||[]).forEach(function(a,i){
            var nombre=(a.accion||'ABP')+(a.titulo?' · '+a.titulo:'');
            var tipo=a.tipo==='defensiva'?'defensiva':'ofensiva';
            var repetida=cards.some(function(c){return c.de==='rival'&&c.tipo===tipo&&ppNormNombre(c.name)===ppNormNombre(nombre)});
            if(repetida)return;
            var c=ppNewAbpCard();
            c.id='abp_'+Date.now()+'_'+i;c.de='rival';c.tipo=tipo;c.name=nombre;
            c.subtipo=subtipos[a.accion]||'corner';
            c.explicacion=a.descripcion||'';c.video=a.video_url||'';
            cards.push(c);nuevas++;
        });
        if(nuevas){var wm=pl.weekly_map||{};wm.abp_cards=cards;up.weekly_map=wm;traido.push(nuevas+(nuevas===1?' acción':' acciones')+' a balón parado')}
        if(!traido.length){
            showToast(yaHabia.length?'No he traído nada: ya tenías escrito todo lo que hay en el dossier.':'El dossier de «'+eq.nombre+'» está vacío: rellénalo en Análisis de Rivales.');
            return;
        }
        up.updated_at=new Date().toISOString();
        var r=await (await ppPlanReal()).from('match_plans').update(up).eq('id',pl.id);
        if(r.error)throw r.error;
        Object.keys(up).forEach(function(k){pl[k]=up[k]});
        ppMostrarTab('scouting');
        showToast('Traído del dossier: '+traido.join(', ')+'.'+(yaHabia.length?' No he tocado lo que ya tenías ('+yaHabia.join(', ')+').':''),'success');
    }catch(e){showToast('Error al traer del dossier: '+e.message)}
}
// ===== FASE 3: Importar plantilla rival al plan de partido =====
async function ppImportarPlantillaRival(){
    if(!pp.planActual){showToast('Carga primero un plan de partido');return}
    try{
        var cId=window.clubId||clubId;
        var res=await supabaseClient.from('equipos_rivales').select('id, nombre').eq('club_id',cId).order('nombre');
        if(res.error)throw res.error;
        var equipos=res.data||[];
        if(!equipos.length){showToast('No tienes plantillas rivales. Créalas en Gestión de Competición → Rivales.');return}
        var rivalNombre=(pp.partidoActual&&pp.partidoActual.opponent?pp.partidoActual.opponent:'').trim().toLowerCase();
        var preId=equipos[0].id;
        equipos.forEach(function(e){
            var n=(e.nombre||'').trim().toLowerCase();
            if(rivalNombre&&(n===rivalNombre||n.indexOf(rivalNombre)>-1||rivalNombre.indexOf(n)>-1))preId=e.id;
        });
        var prev=document.getElementById('pp-import-ov');if(prev)prev.remove();
        var ov=document.createElement('div');ov.id='pp-import-ov';
        ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px';
        ov.onclick=function(e){if(e.target===ov)ov.remove()};
        var opc='';equipos.forEach(function(e){opc+='<option value="'+e.id+'"'+(e.id===preId?' selected':'')+'>'+ppEsc(e.nombre)+'</option>'});
        var hay=(pp.planActual.rival_players||[]).length;
        ov.innerHTML='<div style="background:#0f172a;border:1px solid #1e3a5f;border-radius:12px;max-width:420px;width:100%;padding:22px">'
            +'<h3 style="margin:0 0 6px;color:#e2e8f0;font-size:16px">📥 Importar de plantilla rival</h3>'
            +'<p style="margin:0 0 14px;font-size:12px;color:#64748b">Copia al plan los jugadores con toda su ficha (foto, pie, stats, análisis del analista). Después puedes retocarlos sin afectar a la plantilla original.</p>'
            +'<label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:4px">Equipo rival</label>'
            +'<select id="pp-import-equipo" style="width:100%;padding:8px 10px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#e2e8f0;font-size:13px;margin-bottom:14px">'+opc+'</select>'
            +(hay?'<label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:6px">Ya hay '+hay+' jugador(es) en el plan</label>'
            +'<div style="display:flex;gap:14px;margin-bottom:16px;font-size:13px;color:#e2e8f0">'
            +'<label style="display:flex;align-items:center;gap:6px;cursor:pointer"><input type="radio" name="pp-import-modo" value="add" checked> Añadir a los actuales</label>'
            +'<label style="display:flex;align-items:center;gap:6px;cursor:pointer"><input type="radio" name="pp-import-modo" value="replace"> Reemplazar lista</label>'
            +'</div>':'')
            +'<div style="display:flex;gap:8px;justify-content:flex-end">'
            +'<button onclick="document.getElementById(\'pp-import-ov\').remove()" style="padding:8px 16px;background:#1e293b;border:1px solid #475569;color:#9ca3af;border-radius:6px;cursor:pointer;font-size:13px">Cancelar</button>'
            +'<button onclick="ppEjecutarImportRival()" style="padding:8px 16px;background:#16a34a;border:none;color:#fff;border-radius:6px;cursor:pointer;font-size:13px;font-weight:600">Importar</button>'
            +'</div></div>';
        document.body.appendChild(ov);
    }catch(e){showToast('Error: '+e.message)}
}
async function ppEjecutarImportRival(){
    var sel=document.getElementById('pp-import-equipo');if(!sel)return;
    var equipoId=sel.value;
    var modoEl=document.querySelector('input[name="pp-import-modo"]:checked');
    var modo=modoEl?modoEl.value:'add';
    try{
        var res=await supabaseClient.from('jugadores_rivales').select('*').eq('equipo_rival_id',equipoId).order('dorsal');
        if(res.error)throw res.error;
        var origen=res.data||[];
        if(!origen.length){showToast('Ese equipo no tiene jugadores en su plantilla');return}
        function tipoDe(url){if(!url)return 'link';if(url.match(/\.(mp4|mov|webm)$/i)||url.indexOf('youtube')>=0||url.indexOf('youtu.be')>=0||url.indexOf('veo.co')>=0)return 'video';if(url.match(/\.(jpg|jpeg|png|gif|webp)$/i))return 'image';return 'link'}
        var nuevos=origen.map(function(j){return{
            name:j.nombre||'',
            number:j.dorsal?(parseInt(j.dorsal,10)||null):null,
            position:j.posicion||'',
            foot:j.pie||'Diestro',
            year:j.anio?(parseInt(j.anio,10)||null):null,
            club_from:j.procede||'',
            games:(j.pj!=null)?j.pj:null,
            minutes:(j.minutos!=null)?j.minutos:null,
            goals:(j.goles!=null)?j.goles:null,
            analysis:j.analisis||'',
            photo:j.foto_url||'',
            media:(j.archivos||[]).map(function(a){return{url:a.url,title:a.titulo||'',type:tipoDe(a.url)}})
        }});
        var jug=(modo==='replace')?[]:(pp.planActual.rival_players||[]).slice();
        var existentes={};jug.forEach(function(j){existentes[(j.name||'').trim().toLowerCase()]=true});
        var anadidos=0,saltados=0;
        nuevos.forEach(function(n){
            var k=(n.name||'').trim().toLowerCase();
            if(existentes[k]){saltados++;return}
            jug.push(n);existentes[k]=true;anadidos++;
        });
        await (await ppPlanReal()).from('match_plans').update({rival_players:jug,updated_at:new Date().toISOString()}).eq('id',pp.planActual.id);
        pp.planActual.rival_players=jug;
        var ov=document.getElementById('pp-import-ov');if(ov)ov.remove();
        showToast('Importados '+anadidos+' jugador(es)'+(saltados?' · '+saltados+' ya estaban en el plan':''));
        ppMostrarTab('jugadores');
    }catch(e){showToast('Error al importar: '+e.message)}
}
// =============================================
// VIGILANCIA: jugadores propios implicados en cada rival + Fichas vestuario (PDF)
// =============================================
var _ppJugadorVig=[];
function ppRenderVigilantesPicker(sel){sel=sel||[];var pl=pp.plantilla||[];var h='<div style="margin-bottom:12px"><label style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px">👁 Vigilancia — jugadores propios implicados</label>';if(!pl.length)return h+'<div style="font-size:11px;color:#475569">Sin plantilla cargada en la temporada</div></div>';h+='<div id="ppj-vig-chips" style="display:flex;flex-wrap:wrap;gap:6px">';pl.forEach(function(p){var on=sel.indexOf(p.id)>=0;h+='<span onclick="ppToggleVigilante(\''+p.id+'\')" style="cursor:pointer;user-select:none;padding:4px 10px;border-radius:14px;font-size:11px;border:1px solid '+(on?'#f59e0b':'#334155')+';background:'+(on?'#78350f':'#1e293b')+';color:'+(on?'#fde68a':'#94a3b8')+'">'+(p.number?p.number+' ':'')+ppEsc(p.name)+'</span>'});return h+'</div></div>'}
function ppToggleVigilante(id){var i=_ppJugadorVig.indexOf(id);if(i>=0)_ppJugadorVig.splice(i,1);else _ppJugadorVig.push(id);var c=document.getElementById('ppj-vig-chips');if(!c)return;var tmp=document.createElement('div');tmp.innerHTML=ppRenderVigilantesPicker(_ppJugadorVig);var nu=tmp.querySelector('#ppj-vig-chips');if(nu)c.outerHTML=nu.outerHTML}
function ppVigilantesInfo(ids){var pl=pp.plantilla||[];var out=[];(ids||[]).forEach(function(id){for(var i=0;i<pl.length;i++){if(pl[i].id===id){out.push(pl[i]);break}}});return out}
function ppRenderVigilantesLinea(ids){var v=ppVigilantesInfo(ids);if(!v.length)return '';return '<div style="font-size:10px;color:#fbbf24;margin-top:4px">👁 Vigilan: '+ppEsc(v.map(function(p){return (p.number?p.number+' ':'')+p.name}).join(' · '))+'</div>'}
async function ppExportarFichasVestuario(){
    if(!pp.planActual||!pp.partidoActual){showToast('Selecciona un partido primero');return}
    var jug=(pp.planActual.rival_players||[]).filter(function(j){return (j.analysis&&j.analysis.trim())||(j.vigilantes&&j.vigilantes.length)});
    if(!jug.length){showToast('Ningún jugador rival tiene análisis o vigilancia asignada');return}
    showToast('Generando fichas...','success');
    var par=pp.partidoActual;
    var rival=par.opponent||'Rival';
    var miEq=(clubData&&clubData.name)||'Mi Equipo';
    var fecha=new Date(par.match_date+'T12:00:00').toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
    var logoRival=null;try{logoRival=await ppLoadImg((pp.rivalActual&&pp.rivalActual.logo_url)||par.opponent_logo)}catch(e){}
    var logoClub=null;try{logoClub=await ppLoadImg(clubData&&clubData.logo_url)}catch(e){}
    // Pre-cargar fotos de mis jugadores implicados (una sola vez)
    var fotosPropias={};
    var idsUsados={};jug.forEach(function(j){(j.vigilantes||[]).forEach(function(id){idsUsados[id]=true})});
    var propios=ppVigilantesInfo(Object.keys(idsUsados));
    for(var k=0;k<propios.length;k++){if(propios[k].photo){try{fotosPropias[propios[k].id]=await ppLoadImg(propios[k].photo)}catch(e){}}}
    var doc=new jspdf.jsPDF('p','mm','a4');
    var W=210,H=297,MG=14,CW=W-MG*2;
    var cDark=[15,23,42],cAccent=[245,158,11],cText=[30,41,59],cGray=[100,116,139];
    // Orden: por lineas (porteros, defensas, medios, delanteros) y luego dorsal
    var ordenPos=[];Object.keys(PP_LINEAS).forEach(function(k){ordenPos=ordenPos.concat(PP_LINEAS[k].posiciones)});
    jug.sort(function(a,b){var pa=ordenPos.indexOf(a.position),pb=ordenPos.indexOf(b.position);if(pa<0)pa=99;if(pb<0)pb=99;if(pa!==pb)return pa-pb;return (a.number||99)-(b.number||99)});
    jug.forEach(function(j,idx){
        if(idx>0)doc.addPage();
        // Cabecera
        doc.setFillColor(cDark[0],cDark[1],cDark[2]);doc.rect(0,0,W,26,'F');
        doc.setFillColor(cAccent[0],cAccent[1],cAccent[2]);doc.rect(0,26,W,1.5,'F');
        if(logoRival){try{doc.addImage(logoRival,'PNG',MG,4,18,18)}catch(e){}}
        doc.setTextColor(255,255,255);doc.setFontSize(16);doc.setFont('helvetica','bold');
        doc.text(('FICHA RIVAL — '+rival).toUpperCase(),logoRival?MG+22:MG,12);
        doc.setFontSize(9);doc.setFont('helvetica','normal');doc.setTextColor(203,213,225);
        doc.text(fecha,logoRival?MG+22:MG,19);
        if(logoClub){try{doc.addImage(logoClub,'PNG',W-MG-18,4,18,18)}catch(e){}}
        // Bloque jugador
        var y=36;
        var fotoW=42;
        doc.setFillColor(241,245,249);doc.roundedRect(MG,y,fotoW,fotoW,4,4,'F');
        if(j.photo){try{doc.addImage(j.photo,'JPEG',MG+1,y+1,fotoW-2,fotoW-2)}catch(e){}}
        else{doc.setTextColor(cAccent[0],cAccent[1],cAccent[2]);doc.setFontSize(30);doc.setFont('helvetica','bold');doc.text(String(j.number||'?'),MG+fotoW/2,y+fotoW/2+10,{align:'center'})}
        var tx=MG+fotoW+8;
        doc.setTextColor(cText[0],cText[1],cText[2]);doc.setFontSize(24);doc.setFont('helvetica','bold');
        doc.text((j.number?j.number+'  ':'')+(j.name||'?'),tx,y+11);
        doc.setFontSize(12);doc.setFont('helvetica','normal');doc.setTextColor(cGray[0],cGray[1],cGray[2]);
        var meta=[];if(j.position)meta.push(j.position);if(j.foot)meta.push(j.foot);if(j.year)meta.push(String(j.year));if(j.club_from)meta.push('Procede: '+j.club_from);
        doc.text(meta.join('  ·  '),tx,y+20);
        var stats=[];if(j.games)stats.push('PJ: '+j.games);if(j.minutes)stats.push('Min: '+j.minutes);if(j.goals)stats.push('Goles: '+j.goals);
        if(stats.length){doc.setFontSize(12);doc.setFont('helvetica','bold');doc.setTextColor(cAccent[0],cAccent[1],cAccent[2]);doc.text(stats.join('   '),tx,y+30)}
        y+=fotoW+12;
        // Analisis
        doc.setFillColor(cDark[0],cDark[1],cDark[2]);doc.rect(MG,y,CW,8,'F');
        doc.setTextColor(255,255,255);doc.setFontSize(11);doc.setFont('helvetica','bold');doc.text('ANÁLISIS',MG+4,y+5.5);
        y+=13;
        doc.setTextColor(cText[0],cText[1],cText[2]);doc.setFontSize(13);doc.setFont('helvetica','normal');
        var lines=doc.splitTextToSize(j.analysis&&j.analysis.trim()?j.analysis.trim():'Sin analisis registrado.',CW-8);
        lines.forEach(function(ln){doc.text(ln,MG+4,y);y+=6.5});
        y+=8;
        // Mis jugadores implicados
        var v=ppVigilantesInfo(j.vigilantes||[]);
        doc.setFillColor(cAccent[0],cAccent[1],cAccent[2]);doc.rect(MG,y,CW,8,'F');
        doc.setTextColor(cDark[0],cDark[1],cDark[2]);doc.setFontSize(11);doc.setFont('helvetica','bold');doc.text('JUGADORES DE '+miEq.toUpperCase()+' IMPLICADOS EN SU VIGILANCIA',MG+4,y+5.5);
        y+=14;
        if(!v.length){doc.setTextColor(cGray[0],cGray[1],cGray[2]);doc.setFontSize(12);doc.setFont('helvetica','italic');doc.text('Sin jugadores asignados.',MG+4,y)}
        else{
            v.forEach(function(p){
                if(y>H-30){doc.addPage();y=20}
                var f=fotosPropias[p.id];
                doc.setFillColor(254,243,199);doc.roundedRect(MG,y-6,CW,16,3,3,'F');
                if(f){try{doc.addImage(f,'PNG',MG+3,y-4.5,13,13)}catch(e){f=null}}
                if(!f){doc.setFillColor(cDark[0],cDark[1],cDark[2]);doc.circle(MG+9.5,y+2,6,'F');doc.setTextColor(cAccent[0],cAccent[1],cAccent[2]);doc.setFontSize(11);doc.setFont('helvetica','bold');doc.text(String(p.number||'?'),MG+9.5,y+3.5,{align:'center'})}
                doc.setTextColor(cText[0],cText[1],cText[2]);doc.setFontSize(14);doc.setFont('helvetica','bold');
                doc.text((p.number?p.number+'  ':'')+p.name,MG+20,y+3.5);
                if(p.position){doc.setFontSize(11);doc.setFont('helvetica','normal');doc.setTextColor(cGray[0],cGray[1],cGray[2]);doc.text(p.position,W-MG-4,y+3.5,{align:'right'})}
                y+=20;
            });
        }
        // Pie
        doc.setDrawColor(226,232,240);doc.setLineWidth(0.3);doc.line(MG,H-14,W-MG,H-14);
        doc.setFontSize(8);doc.setFont('helvetica','normal');doc.setTextColor(cGray[0],cGray[1],cGray[2]);
        doc.text(miEq+' · Plan de partido vs '+rival,MG,H-9);
        doc.text('Ficha '+(idx+1)+' de '+jug.length,W-MG,H-9,{align:'right'});
    });
    doc.save('fichas_vestuario_'+rival.replace(/[^a-z0-9]/gi,'_')+'.pdf');
}
// =============================================
// FASES PERSONALIZABLES (renombrar, añadir, eliminar, guardar por defecto en el club)
// =============================================
async function ppGuardarFasesArray(f){try{await (await ppPlanReal()).from('match_plans').update({tactical_phases:f,updated_at:new Date().toISOString()}).eq('id',pp.planActual.id);pp.planActual.tactical_phases=f;return true}catch(e){showToast('Error: '+e.message);return false}}
async function ppRenombrarFase(i){var f=ppGetFases();var nuevo=prompt('Nuevo nombre de la fase:',f[i].title);if(nuevo===null)return;nuevo=nuevo.trim();if(!nuevo){showToast('El nombre no puede estar vacío');return}f[i].title=nuevo;if(await ppGuardarFasesArray(f))ppMostrarTab('fases')}
async function ppEliminarFase(i){var f=ppGetFases();if(f[i].notes||(f[i].media&&f[i].media.length)){showToast('Esta fase tiene contenido. Borra primero las notas y los archivos','warning');return}if(f.length<=1){showToast('Debe quedar al menos una fase');return}if(!confirm('¿Eliminar la fase "'+f[i].title+'"?'))return;f.splice(i,1);if(await ppGuardarFasesArray(f))ppMostrarTab('fases')}
async function ppAnadirFase(){var f=ppGetFases();var nombre=prompt('Nombre de la nueva fase:','');if(nombre===null)return;nombre=nombre.trim();if(!nombre)return;f.push({id:'custom_'+Date.now(),title:nombre,notes:'',media:[]});if(await ppGuardarFasesArray(f))ppMostrarTab('fases')}
async function ppGuardarFasesDefecto(){if(!clubData||!clubId){showToast('No hay club activo');return}var f=ppGetFases();var titulos=f.map(function(x){return x.title});if(!confirm('¿Usar estas '+titulos.length+' fases como plantilla por defecto para los nuevos planes de partido?\n\n- '+titulos.join('\n- ')))return;try{await supabaseClient.from('clubs').update({pp_fases_default:titulos}).eq('id',clubId);clubData.pp_fases_default=titulos;showToast('Fases por defecto guardadas','success')}catch(e){showToast('Error: '+e.message)}}
async function ppRestaurarFasesDefecto(){if(!clubData||!clubId)return;if(!confirm('¿Volver a la lista de fases estandar de TopLiderCoach para los nuevos planes?'))return;try{await supabaseClient.from('clubs').update({pp_fases_default:null}).eq('id',clubId);clubData.pp_fases_default=null;showToast('Restaurada la lista estandar','success')}catch(e){showToast('Error: '+e.message)}}
// =============================================
// DOSSIER DE PARTIDO (PDF imprimible, fondo blanco)
// =============================================
function ppDossierImg(url){return new Promise(function(resolve){if(!url||url.length<20){resolve(null);return}if(url.indexOf('data:image/jpeg')===0||url.indexOf('data:image/jpg')===0||url.indexOf('data:image/png')===0){resolve(url);return}var img=new Image();if(url.indexOf('data:')!==0)img.crossOrigin='anonymous';img.onload=function(){try{var c=document.createElement('canvas');var w=img.naturalWidth||img.width,h=img.naturalHeight||img.height;var max=900;if(w>max){h=Math.round(h*max/w);w=max}c.width=w;c.height=h;c.getContext('2d').drawImage(img,0,0,w,h);resolve(c.toDataURL('image/jpeg',0.85))}catch(e){resolve(null)}};img.onerror=function(){resolve(null)};img.src=url})}
function ppDossierRound(dataUrl){return new Promise(function(resolve){if(!dataUrl){resolve(null);return}var img=new Image();img.onload=function(){try{var sz=160;var c=document.createElement('canvas');c.width=sz;c.height=sz;var ctx=c.getContext('2d');ctx.beginPath();ctx.arc(sz/2,sz/2,sz/2,0,Math.PI*2);ctx.closePath();ctx.clip();var w=img.naturalWidth||img.width,h=img.naturalHeight||img.height,m=Math.min(w,h);ctx.drawImage(img,(w-m)/2,(h-m)/2,m,m,0,0,sz,sz);resolve(c.toDataURL('image/png'))}catch(e){resolve(null)}};img.onerror=function(){resolve(null)};img.src=dataUrl})}
function ppDossierFmt(d){return d.indexOf('data:image/png')===0?'PNG':'JPEG'}
async function ppGenerarDossierPDF(){
    if(!pp.planActual||!pp.partidoActual){showToast('Selecciona un partido primero');return}
    showToast('Generando dossier...','success');
    var plan=pp.planActual,par=pp.partidoActual;
    var doc=new jspdf.jsPDF('p','mm','a4');
    var W=210,H=297,MG=14,CW=W-MG*2;
    var eL=par.home_away==='home';
    var miEq=(clubData&&clubData.name)||'Mi Equipo';
    var rivalNom=par.opponent||'Rival';
    var fecha=new Date(par.match_date+'T12:00:00').toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
    var hora=par.kick_off_time?par.kick_off_time.slice(0,5)+'h':'';
    var localName=eL?miEq:rivalNom,visitName=eL?rivalNom:miEq;
    var C={ink:[30,41,59],dark:[15,23,42],acc:[245,158,11],gray:[100,116,139],light:[241,245,249],line:[226,232,240],green:[34,197,94],blue:[59,130,246],red:[239,68,68],purple:[168,85,247],pink:[236,72,153],white:[255,255,255]};
    function hex(h){if(!h)return C.gray;var m=/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(h);return m?[parseInt(m[1],16),parseInt(m[2],16),parseInt(m[3],16)]:C.gray}
    function fill(c){doc.setFillColor(c[0],c[1],c[2])}function stroke(c){doc.setDrawColor(c[0],c[1],c[2])}function txt(c){doc.setTextColor(c[0],c[1],c[2])}
    function font(sz,st,c){doc.setFontSize(sz);doc.setFont('helvetica',st||'normal');if(c)txt(c)}
    // --- imagenes ---
    var logoClub=null,logoRival=null;
    try{logoClub=await ppLoadImg(clubData&&clubData.logo_url)}catch(e){}
    try{logoRival=await ppLoadImg((pp.rivalActual&&pp.rivalActual.logo_url)||par.opponent_logo)}catch(e){}
    var localLogo=eL?logoClub:logoRival,visitLogo=eL?logoRival:logoClub;
    var jg=plan.rival_players||[];
    var fotosRival=[];
    for(var fi=0;fi<jg.length;fi++){fotosRival[fi]=null;if(jg[fi].photo){try{fotosRival[fi]=await ppDossierImg(jg[fi].photo)}catch(e){}}}
    var fotosRedondas=[];
    for(var ri=0;ri<jg.length;ri++){fotosRedondas[ri]=null;if(fotosRival[ri]){try{fotosRedondas[ri]=await ppDossierRound(fotosRival[ri])}catch(e){}}}
    var fotosPropias={};
    var plantilla=pp.plantilla||[];
    for(var pi=0;pi<plantilla.length;pi++){if(plantilla[pi].photo){try{fotosPropias[plantilla[pi].id]=await ppDossierImg(plantilla[pi].photo)}catch(e){}}}
    // --- helpers de pagina ---
    var y=0,pageNo=1;
    function header(){
        fill(C.dark);doc.rect(0,0,W,14,'F');fill(C.acc);doc.rect(0,14,W,1,'F');
        if(localLogo){try{doc.addImage(localLogo,'PNG',MG,2,10,10)}catch(e){}}
        font(9,'bold',C.white);doc.text(localName.toUpperCase(),MG+(localLogo?12:0),8.8);
        font(8,'bold',C.acc);doc.text('VS',W/2,8.8,{align:'center'});
        font(9,'bold',C.white);doc.text(visitName.toUpperCase(),W-MG-(visitLogo?12:0),8.8,{align:'right'});
        if(visitLogo){try{doc.addImage(visitLogo,'PNG',W-MG-10,2,10,10)}catch(e){}}
    }
    function newPage(){doc.addPage();pageNo++;header();y=24}
    function checkSpace(need){if(y+need>H-18)newPage()}
    function section(title,color){checkSpace(18);fill(color||C.acc);doc.rect(MG,y,4,11,'F');font(15,'bold',C.dark);doc.text(title.toUpperCase(),MG+8,y+8.2);stroke(C.line);doc.setLineWidth(0.4);doc.line(MG,y+13,W-MG,y+13);y+=19}
    function sub(title,color){checkSpace(10);font(10.5,'bold',color||C.ink);doc.text(title,MG,y+4);y+=8}
    function para(text,opts){if(!text)return;opts=opts||{};var sz=opts.size||9,x=MG+(opts.indent||0),w=CW-(opts.indent||0)-(opts.right||0);font(sz,opts.style||'normal',opts.color||[50,50,60]);var lh=sz*0.42;var lines=doc.splitTextToSize(String(text),w);lines.forEach(function(ln){checkSpace(lh+1);doc.text(ln,x,y+lh*0.8);y+=lh});y+=opts.after!==undefined?opts.after:3}
    function pill(label,x,yy,color){font(6.5,'bold',C.white);var w=doc.getTextWidth(label)+4;fill(color);doc.roundedRect(x,yy,w,4.2,1,1,'F');doc.text(label,x+2,yy+3);return w+2}
    async function thumbsRow(media,perRow,cellH){
        var imgs=(media||[]).filter(function(m){return m.type==='image'&&m.url});
        if(!imgs.length)return;
        perRow=perRow||3;cellH=cellH||36;
        var gap=4,cellW=(CW-gap*(perRow-1))/perRow;
        for(var i=0;i<imgs.length;i+=perRow){
            checkSpace(cellH+8);
            var row=imgs.slice(i,i+perRow);
            for(var k=0;k<row.length;k++){
                var m=row[k],x=MG+k*(cellW+gap);
                fill(C.light);stroke(C.line);doc.setLineWidth(0.3);doc.roundedRect(x,y,cellW,cellH,1.5,1.5,'FD');
                try{var d=await ppDossierImg(m.url);if(d){var sz=await ppGetImgSize(d);var r=sz.w/sz.h;var dw=cellW-2,dh=dw/r;if(dh>cellH-2){dh=cellH-2;dw=dh*r}doc.addImage(d,ppDossierFmt(d),x+(cellW-dw)/2,y+(cellH-dh)/2,dw,dh)}}catch(e){}
                if(m.title){font(6.5,'italic',C.gray);var cap=doc.splitTextToSize(m.title,cellW)[0];doc.text(cap,x+cellW/2,y+cellH+3.5,{align:'center'})}
            }
            y+=cellH+7;
        }
    }
    function nombreCorto(n){return ppNombreCorto(n)}
    function drawPitch(px,py,pw,ph,slots,lineup,fotos){
        fill([22,163,74]);doc.roundedRect(px,py,pw,ph,2,2,'F');
        fill([21,128,61]);for(var b=0;b<6;b+=2){doc.rect(px,py+ph*b/6,pw,ph/6,'F')}
        stroke([255,255,255]);doc.setLineWidth(0.35);
        doc.roundedRect(px,py,pw,ph,2,2,'S');doc.line(px,py+ph/2,px+pw,py+ph/2);doc.circle(px+pw/2,py+ph/2,ph*0.09,'S');
        var aw=pw*0.55,ah=ph*0.16,gw=pw*0.26,gh=ph*0.06;
        doc.rect(px+(pw-aw)/2,py,aw,ah,'S');doc.rect(px+(pw-gw)/2,py,gw,gh,'S');
        doc.rect(px+(pw-aw)/2,py+ph-ah,aw,ah,'S');doc.rect(px+(pw-gw)/2,py+ph-gh,gw,gh,'S');
        var lu=ppMigrarLineup(lineup);var R=pw*0.045;
        slots.forEach(function(s){
            var ids=(lu[s.slotId]||[]).filter(function(i){return jg[i]});
            var cx=px+pw*s.x/100,cy=py+ph*s.y/100;
            if(!ids.length){fill([255,255,255]);doc.setGState&&doc.setGState(new doc.GState({opacity:0.35}));doc.circle(cx,cy,R*0.8,'F');doc.setGState&&doc.setGState(new doc.GState({opacity:1}));return}
            var total=ids.length,span=(total-1)*(R*2.3);
            ids.forEach(function(idx,k){
                var p=jg[idx],x=cx-span/2+k*(R*2.3);
                var bg=s.lineIdx===0?[217,119,6]:[37,99,235];
                fill([255,255,255]);doc.circle(x,cy,R+0.6,'F');fill(bg);doc.circle(x,cy,R,'F');
                var f=fotos[idx];
                if(f){try{doc.addImage(f,'PNG',x-R,cy-R,R*2,R*2);stroke([255,255,255]);doc.setLineWidth(0.5);doc.circle(x,cy,R,'S')}catch(e){f=null}}
                if(!f){font(R*2.2,'bold',C.white);doc.text(String(p.number||'?'),x,cy+R*0.75,{align:'center'})}
                else if(p.number){fill(C.dark);doc.circle(x+R*0.75,cy+R*0.75,R*0.45,'F');font(R*1.1,'bold',C.acc);doc.text(String(p.number),x+R*0.75,cy+R*0.75+R*0.38,{align:'center'})}
                var nm=nombreCorto(p.name);font(6,'bold',C.white);var tw=doc.getTextWidth(nm)+2.4;fill(C.dark);doc.roundedRect(x-tw/2,cy+R+0.8,tw,3.6,0.8,0.8,'F');doc.text(nm,x,cy+R+3.4,{align:'center'});
            });
        });
    }
    function vigTexto(ids){return ppVigilantesInfo(ids||[]).map(function(p){return (p.number?p.number+' ':'')+p.name})}

    // =============================================
    // PORTADA (fondo blanco)
    // =============================================
    fill(C.acc);doc.rect(0,0,W,6,'F');
    font(9,'bold',C.acc);doc.text('TOPLIDERCOACH HUB',MG,22);
    font(9,'normal',C.gray);doc.text('PLAN DE PARTIDO',W-MG,22,{align:'right'});
    font(30,'bold',C.dark);doc.text('DOSSIER DE PARTIDO',W/2,52,{align:'center'});
    if(par.competition){font(11,'normal',C.gray);doc.text(String(par.competition).toUpperCase()+(par.matchday?' · JORNADA '+par.matchday:''),W/2,62,{align:'center'})}
    stroke(C.acc);doc.setLineWidth(0.8);doc.line(W/2-25,70,W/2+25,70);
    var ly=95,ls=44;
    if(localLogo){try{doc.addImage(localLogo,'PNG',52-ls/2,ly,ls,ls)}catch(e){}}else{fill(C.light);doc.circle(52,ly+ls/2,ls/2,'F')}
    if(visitLogo){try{doc.addImage(visitLogo,'PNG',158-ls/2,ly,ls,ls)}catch(e){}}else{fill(C.light);doc.circle(158,ly+ls/2,ls/2,'F')}
    font(26,'bold',C.acc);doc.text('VS',W/2,ly+ls/2+9,{align:'center'});
    font(14,'bold',C.dark);
    doc.splitTextToSize(localName.toUpperCase(),70).slice(0,2).forEach(function(l,i){doc.text(l,52,ly+ls+12+i*6.5,{align:'center'})});
    doc.splitTextToSize(visitName.toUpperCase(),70).slice(0,2).forEach(function(l,i){doc.text(l,158,ly+ls+12+i*6.5,{align:'center'})});
    font(8,'normal',C.gray);doc.text('LOCAL',52,ly+ls+30,{align:'center'});doc.text('VISITANTE',158,ly+ls+30,{align:'center'});
    fill(C.light);doc.roundedRect(MG+20,178,CW-40,26,3,3,'F');
    font(12,'bold',C.dark);doc.text(fecha.charAt(0).toUpperCase()+fecha.slice(1),W/2,188,{align:'center'});
    var info=[];if(hora)info.push(hora);if(par.stadium)info.push(par.stadium);
    font(9.5,'normal',C.gray);doc.text(info.join('   ·   ')||' ',W/2,197,{align:'center'});
    var st={draft:'BORRADOR',ready:'LISTO',presented:'PRESENTADO'}[plan.status]||'BORRADOR';
    // indice
    var idx=[];
    if(plan.rival_formation||plan.rival_style||plan.rival_strengths||plan.rival_weaknesses)idx.push('Scouting del rival');
    if(jg.length)idx.push('Jugadores rival ('+jg.length+')');
    var fasesC=(plan.tactical_phases||[]).filter(function(f){return f.notes||(f.media&&f.media.length)});
    var ourPh=ppGetOurPhases();
    // Nuestro plan (alineacion probable + convocatoria, desde el partido)
    var fPropia=String(par.formacion||'').trim();if(fPropia&&!/^1-/.test(fPropia))fPropia='1-'+fPropia;
    var slotsProp=ppSlotsPropios(par.formacion,fPropia);
    var alSlots=Array.isArray(par.alineacion_slots)?par.alineacion_slots:[];
    var convo=Array.isArray(par.convocados)?par.convocados:[];
    var titu=Array.isArray(par.titulares)?par.titulares:[];
    var supl=Array.isArray(par.suplentes)?par.suplentes:[];
    var tieneAl=!!(slotsProp&&alSlots.some(Boolean));
    if(tieneAl||convo.length)idx.push('Nuestro plan');
    // Estado fisico: sesiones de fisioterapia de lunes al dia del partido (solo si Club Mode tiene el modulo)
    var fisioFilas=[];
    if(typeof cmFisioEvoCalcular==='function'&&typeof cmFisioEvoLunes==='function'&&par.match_date){try{fisioFilas=await cmFisioEvoCalcular(cmFisioEvoLunes(par.match_date),par.match_date)}catch(e){fisioFilas=[]}}
    if(fisioFilas.length)idx.push('Estado físico de la semana');
    // Confrontacion (parejas fase rival <-> apartado propio)
    var dosPares=[],dosUsadas={};
    ppGetFases().forEach(function(f){var pid=(typeof ppPairDe==='function')?ppPairDe(f):null;var sec=pid?ppSeccionPropia(pid):null;var od=sec?(ourPh[sec.id]||{}):null;if(sec)dosUsadas[sec.id]=true;var tR=!!(f.notes||(f.media&&f.media.length)),tN=!!(od&&(od.notes||(od.media&&od.media.length)));if(tR||tN)dosPares.push({f:f,sec:sec,od:od})});
    var dosSueltas=PP_OUR_SECTIONS.filter(function(s){return !s.type&&!dosUsadas[s.id]&&ourPh[s.id]&&(ourPh[s.id].notes||(ourPh[s.id].media&&ourPh[s.id].media.length))});
    var hayConfront=dosPares.some(function(p){return p.sec});
    if(hayConfront){fasesC=[]}
    if(fasesC.length)idx.push('Fases del juego rival');
    var hasOur=!hayConfront&&PP_OUR_SECTIONS.some(function(s){return s.id&&ourPh[s.id]&&(ourPh[s.id].notes||(ourPh[s.id].media&&ourPh[s.id].media.length))});if(hasOur||(!hayConfront&&plan.our_formation))idx.push('Plan táctico propio');
    if(hayConfront)idx.push('Confrontación: ellos vs nosotros');
    var abp=ppGetAbpCards();if(abp.length)idx.push('Acciones a balón parado ('+abp.length+')');
    var wm=plan.weekly_map||{},ob=plan.weekly_objectives||[];var dias=ppCalcularSemana();var hasWeek=false;
    font(8,'bold',C.acc);doc.text('CONTENIDO',MG+20,222);
    font(9,'normal',C.ink);idx.forEach(function(t,i){doc.text((i+1)+'.  '+t,MG+20,230+i*6)});
    fill(C.dark);doc.rect(0,H-22,W,22,'F');fill(C.acc);doc.rect(0,H-22,W,1,'F');
    font(8,'normal',[203,213,225]);doc.text(miEq+'  ·  Cuerpo técnico',MG,H-10);
    font(8,'bold',C.acc);doc.text('ESTADO: '+st,W-MG,H-10,{align:'right'});
    font(6.5,'normal',C.gray);doc.text('Documento interno. Generado el '+new Date().toLocaleDateString('es-ES'),W/2,H-4,{align:'center'});

    // =============================================
    // 1. SCOUTING
    // =============================================
    if(idx.indexOf('Scouting del rival')>=0){
        newPage();section('Scouting del rival',C.acc);
        if(plan.rival_formation||plan.rival_style){
            fill(C.light);doc.roundedRect(MG,y,CW,16,2,2,'F');
            font(7,'bold',C.gray);doc.text('FORMACIÓN',MG+5,y+5);doc.text('ESTILO',MG+48,y+5);
            font(13,'bold',C.dark);doc.text(plan.rival_formation||'—',MG+5,y+12.5);
            font(9,'normal',C.ink);var stl=doc.splitTextToSize(plan.rival_style||'—',CW-56);doc.text(stl[0]||'',MG+48,y+10);if(stl[1])doc.text(stl[1],MG+48,y+14);
            y+=21;
        }
        if(plan.rival_strengths||plan.rival_weaknesses){
            var half=(CW-6)/2;
            var l1=doc.splitTextToSize(plan.rival_strengths||'—',half-8),l2=doc.splitTextToSize(plan.rival_weaknesses||'—',half-8);
            doc.setFontSize(8.5);l1=doc.splitTextToSize(plan.rival_strengths||'—',half-8);l2=doc.splitTextToSize(plan.rival_weaknesses||'—',half-8);
            var bh=Math.max(l1.length,l2.length)*3.7+13;checkSpace(bh+4);
            [[MG,C.green,'PUNTOS FUERTES',l1],[MG+half+6,C.red,'PUNTOS DÉBILES',l2]].forEach(function(b){
                stroke(C.line);doc.setLineWidth(0.3);fill(C.white);doc.roundedRect(b[0],y,half,bh,2,2,'FD');
                fill(b[1]);doc.rect(b[0],y,half,7,'F');font(8,'bold',C.white);doc.text(b[2],b[0]+4,y+5);
                font(8.5,'normal',[50,50,60]);b[3].forEach(function(ln,i){doc.text(ln,b[0]+4,y+12.5+i*3.7)});
            });
            y+=bh+6;
        }
        var slots=ppParseFormacion(plan.rival_formation);
        if(slots){
            var pw=100,ph=pw*105/68;checkSpace(ph+14);
            sub('Alineación rival — '+plan.rival_formation,C.dark);
            drawPitch(MG+(CW-pw)/2,y,pw,ph,slots,(wm.rival_lineup)||{},fotosRedondas);
            y+=ph+8;
        }
        // Ultimos partidos del rival (hasta 3)
        var recD=(wm.rival_recent||[]).filter(function(r){return r.formation&&ppParseFormacion(r.formation)}).slice(0,3);
        if(recD.length){
            var gapR=5,pwR=(CW-gapR*(recD.length-1))/recD.length,phR=pwR*105/68;
            checkSpace(phR+22);
            sub('Últimos partidos del rival',C.dark);
            recD.forEach(function(r,i){
                var rx=MG+i*(pwR+gapR);
                drawPitch(rx,y,pwR,phR,ppParseFormacion(r.formation),r.lineup||{},fotosRedondas);
                font(8,'bold',C.dark);var tit=(r.opponent?'vs '+r.opponent:'Partido '+(i+1))+(r.resultado?'   '+r.resultado:'');
                doc.text(doc.splitTextToSize(tit,pwR)[0],rx+pwR/2,y+phR+4.5,{align:'center'});
                font(7,'normal',C.gray);var subt=[r.formation,r.fecha?r.fecha.split('-').reverse().join('/'):'',r.local==='visitante'?'Visitante':'Local'].filter(Boolean).join(' · ');
                doc.text(subt,rx+pwR/2,y+phR+8.5,{align:'center'});
            });
            y+=phR+13;
        }
    }

    // =============================================
    // 2. JUGADORES RIVAL
    // =============================================
    if(jg.length){
        newPage();section('Jugadores rival',C.blue);
        var colW=(CW-6)/2;
        function altoCard(j){doc.setFontSize(7.5);var an=j.analysis?doc.splitTextToSize(j.analysis,colW-31).slice(0,5):[];var vg=vigTexto(j.vigilantes);var vl=vg.length?doc.splitTextToSize('Vigilan: '+vg.join(' · '),colW-31).slice(0,2):[];return {an:an,vl:vl,h:Math.max(27,13+an.length*3.2+(vl.length?2+vl.length*3.2:0)+4)}}
        function card(j,i,x,yy,color,m){
            stroke(C.line);doc.setLineWidth(0.3);fill(C.white);doc.roundedRect(x,yy,colW,m.h,2,2,'FD');fill(color);doc.rect(x,yy,1.8,m.h,'F');
            var f=fotosRival[i];fill(C.light);doc.roundedRect(x+5,yy+4,20,20,2,2,'F');
            if(f){try{doc.addImage(f,ppDossierFmt(f),x+5,yy+4,20,20)}catch(e){f=null}}
            if(!f){font(14,'bold',C.gray);doc.text(String(j.number||'?'),x+15,yy+17,{align:'center'})}
            font(10,'bold',C.dark);doc.text((j.number?j.number+'  ':'')+(j.name||'?'),x+29,yy+7.5);
            var meta=[];if(j.position)meta.push(j.position);if(j.foot)meta.push(j.foot);if(j.year)meta.push(String(j.year));
            font(7,'normal',C.gray);doc.text(meta.join(' · '),x+29,yy+11.5);
            var stt=[];if(j.games)stt.push('PJ '+j.games);if(j.minutes)stt.push(j.minutes+"'");if(j.goals)stt.push(j.goals+' gol'+(j.goals>1?'es':''));
            if(stt.length){font(7,'bold',C.acc);doc.text(stt.join('  ·  '),x+colW-4,yy+7.5,{align:'right'})}
            var ty=yy+16.5;font(7.5,'normal',[50,50,60]);m.an.forEach(function(ln){doc.text(ln,x+29,ty);ty+=3.2});
            if(m.vl.length){ty+=1.5;font(7.5,'bold',[180,83,9]);m.vl.forEach(function(ln){doc.text(ln,x+29,ty);ty+=3.2})}
        }
        Object.keys(PP_LINEAS).forEach(function(lk){
            var li=PP_LINEAS[lk];var items=[];jg.forEach(function(j,i){if(li.posiciones.indexOf(j.position)>=0)items.push({j:j,i:i})});
            if(!items.length)return;
            checkSpace(38);sub(li.label.toUpperCase()+' ('+items.length+')',hex(li.color));
            for(var k=0;k<items.length;k+=2){
                var a=items[k],b=items[k+1];var ma=altoCard(a.j),mb=b?altoCard(b.j):null;var rh=Math.max(ma.h,mb?mb.h:0);
                checkSpace(rh+4);ma.h=rh;if(mb)mb.h=rh;
                card(a.j,a.i,MG,y,hex(li.color),ma);if(b)card(b.j,b.i,MG+colW+6,y,hex(li.color),mb);
                y+=rh+4;
            }
            y+=3;
        });
        var sinPos=[];jg.forEach(function(j,i){var en=false;Object.keys(PP_LINEAS).forEach(function(k){if(PP_LINEAS[k].posiciones.indexOf(j.position)>=0)en=true});if(!en)sinPos.push({j:j,i:i})});
        if(sinPos.length){checkSpace(38);sub('SIN POSICIÓN ('+sinPos.length+')',C.gray);for(var k2=0;k2<sinPos.length;k2+=2){var a2=sinPos[k2],b2=sinPos[k2+1];var m1=altoCard(a2.j),m2=b2?altoCard(b2.j):null;var rh2=Math.max(m1.h,m2?m2.h:0);checkSpace(rh2+4);m1.h=rh2;if(m2)m2.h=rh2;card(a2.j,a2.i,MG,y,C.gray,m1);if(b2)card(b2.j,b2.i,MG+colW+6,y,C.gray,m2);y+=rh2+4}}
    }

    // =============================================
     // 2b. NUESTRO PLAN (alineacion probable + convocatoria)
    // =============================================
    function drawPitchPropio(px,py,pw,ph,slots,slotIds,fotos){
        fill([22,163,74]);doc.roundedRect(px,py,pw,ph,2,2,'F');
        fill([21,128,61]);for(var b=0;b<6;b+=2){doc.rect(px,py+ph*b/6,pw,ph/6,'F')}
        stroke([255,255,255]);doc.setLineWidth(0.35);
        doc.roundedRect(px,py,pw,ph,2,2,'S');doc.line(px,py+ph/2,px+pw,py+ph/2);doc.circle(px+pw/2,py+ph/2,ph*0.09,'S');
        var aw=pw*0.55,ah=ph*0.16,gw=pw*0.26,gh=ph*0.06;
        doc.rect(px+(pw-aw)/2,py,aw,ah,'S');doc.rect(px+(pw-gw)/2,py,gw,gh,'S');
        doc.rect(px+(pw-aw)/2,py+ph-ah,aw,ah,'S');doc.rect(px+(pw-gw)/2,py+ph-gh,gw,gh,'S');
        var R=pw*0.045;
        slots.forEach(function(s,i){
            var cx=px+pw*s.x/100,cy=py+ph*s.y/100;
            var pid=slotIds[i]?String(slotIds[i]):null;
            var p=pid?plantilla.find(function(x){return String(x.id)===pid}):null;
            if(!p&&pid){var t=titu.find(function(x){return String(x.id)===pid});if(t)p={id:pid,number:t.shirt_number,name:t.name}}
            if(!p){fill([255,255,255]);doc.setGState&&doc.setGState(new doc.GState({opacity:0.35}));doc.circle(cx,cy,R*0.8,'F');doc.setGState&&doc.setGState(new doc.GState({opacity:1}));return}
            var bg=s.lineIdx===0?[217,119,6]:[124,58,237];
            fill([255,255,255]);doc.circle(cx,cy,R+0.6,'F');fill(bg);doc.circle(cx,cy,R,'F');
            var f=fotos[pid];
            if(f){try{doc.addImage(f,'PNG',cx-R,cy-R,R*2,R*2);stroke([255,255,255]);doc.setLineWidth(0.5);doc.circle(cx,cy,R,'S')}catch(e){f=null}}
            if(!f){font(R*2.2,'bold',C.white);doc.text(String(p.number||'?'),cx,cy+R*0.75,{align:'center'})}
            else if(p.number){fill(C.dark);doc.circle(cx+R*0.75,cy+R*0.75,R*0.45,'F');font(R*1.1,'bold',C.acc);doc.text(String(p.number),cx+R*0.75,cy+R*0.75+R*0.38,{align:'center'})}
            var nm=nombreCorto(p.name);font(6,'bold',C.white);var tw=doc.getTextWidth(nm)+2.4;fill(C.dark);doc.roundedRect(cx-tw/2,cy+R+0.8,tw,3.6,0.8,0.8,'F');doc.text(nm,cx,cy+R+3.4,{align:'center'});
        });
    }
    if(idx.indexOf('Nuestro plan')>=0){
        newPage();section('Nuestro plan'+(par.formacion?' — '+par.formacion:''),C.blue);
        if(tieneAl){
            var fotosProp={};
            for(var fp=0;fp<alSlots.length;fp++){var pidF=alSlots[fp]?String(alSlots[fp]):null;if(pidF&&fotosPropias[pidF]){try{fotosProp[pidF]=await ppDossierRound(fotosPropias[pidF])}catch(e){}}}
            var pwO=100,phO=pwO*105/68;checkSpace(phO+14);
            sub('Alineación probable — '+par.formacion,C.dark);
            drawPitchPropio(MG+(CW-pwO)/2,y,pwO,phO,slotsProp,alSlots,fotosProp);
            y+=phO+8;
        }
        if(convo.length){
            var noConv=plantilla.filter(function(p){return !convo.some(function(c){return String(c.id)===String(p.id)})});
            var colsC=[{t:'TITULARES ('+titu.length+')',c:C.green,l:titu},{t:'SUPLENTES ('+supl.length+')',c:C.acc,l:supl},{t:'NO CONVOCADOS ('+noConv.length+')',c:C.gray,l:noConv}];
            var gapC=5,cwC=(CW-gapC*2)/3,maxN=Math.max.apply(null,colsC.map(function(c){return c.l.length}));
            checkSpace(14+maxN*4.6);
            var y0=y;
            colsC.forEach(function(col,i){
                var cx=MG+i*(cwC+gapC),yy=y0;
                fill(col.c);doc.roundedRect(cx,yy,cwC,6.5,1.5,1.5,'F');font(8,'bold',C.white);doc.text(col.t,cx+3,yy+4.5);
                yy+=10;
                col.l.forEach(function(p,k){
                    var num=p.shirt_number!==undefined?p.shirt_number:p.number;
                    if(k%2===0){fill(C.light);doc.rect(cx,yy-3.2,cwC,4.6,'F')}
                    font(8,'bold',col.c);doc.text(num?String(num):'-',cx+2,yy);
                    font(8,'normal',[50,50,60]);doc.text(doc.splitTextToSize(String(p.name||''),cwC-13)[0],cx+10,yy);
                    yy+=4.6;
                });
            });
            y=y0+10+maxN*4.6+6;
        }
    }

    // =============================================
    // 2b-bis. ESTADO FISICO DE LA SEMANA (fisioterapia, lunes -> partido)
    // =============================================
    if(fisioFilas.length){
        newPage();section('Estado físico de la semana',C.red);
        var fLunes=cmFisioEvoLunes(par.match_date);
        font(9,'normal',C.gray);doc.text('Sesiones de fisioterapia del lunes '+fLunes.split('-').reverse().slice(0,2).join('/')+' al '+par.match_date.split('-').reverse().slice(0,2).join('/')+' · dolor primera → última sesión (0–10)',MG,y+3);y+=9;
        var recLabF={apto:'Apto',limitado:'Limitado',no_disponible:'No disponible'},dispLabF={green:'Disponible',amber:'Duda',red:'Baja'},tendLabF={mejora:'Mejora',empeora:'Empeora',estable:'Estable',na:'-'};
        var nDisp=fisioFilas.filter(function(f){return f.rec==='no_disponible'||f.disponibilidad==='red'}).length;
        var statsF=[[String(fisioFilas.length),'Jugadores tratados'],[String(fisioFilas.reduce(function(a,f){return a+f.n},0)),'Sesiones'],[String(fisioFilas.filter(function(f){return f.tendencia==='mejora'}).length),'Mejoran'],[String(nDisp),'No disponibles']];
        var swF=(CW-9)/4;
        statsF.forEach(function(s,i){var x=MG+i*(swF+3);fill(C.light);doc.roundedRect(x,y,swF,15,2,2,'F');font(13,'bold',C.red);doc.text(s[0],x+swF/2,y+7.5,{align:'center'});font(7.5,'normal',C.gray);doc.text(s[1],x+swF/2,y+12.5,{align:'center'})});
        y+=21;
        for(var fi2=0;fi2<fisioFilas.length;fi2++){
            var f=fisioFilas[fi2];
            var notaL=f.nota?doc.splitTextToSize(f.nota,CW-30):[];
            var altoF=17+(f.tecnicas.length?5:0)+(notaL.length?notaL.length*4+5:0);
            checkSpace(altoF+4);
            var cF=f.disponibilidad==='red'?C.red:f.disponibilidad==='amber'?C.acc:C.green;
            fill(C.light);doc.roundedRect(MG,y,CW,altoF,2,2,'F');fill(cF);doc.rect(MG,y,2,altoF,'F');
            var fotoF=null;try{if(f.photo){var dF=await ppDossierImg(f.photo);if(dF)fotoF=await ppDossierRound(dF)}}catch(e){}
            if(fotoF){try{doc.addImage(fotoF,'PNG',MG+5,y+3,11,11)}catch(e){fotoF=null}}
            var xF=MG+(fotoF?19:5);
            font(11,'bold',C.dark);doc.text(f.name+(f.pos?'  ·  '+f.pos:''),xF,y+7);
            font(8,'normal',C.gray);doc.text((f.tratamiento?f.tratamiento.title+'  ·  ':'')+f.n+' ses. ('+f.sesiones.map(function(s){return s.session_date.split('-').reverse().slice(0,2).join('/')}).join(', ')+')',xF,y+12);
            var tcF=f.tendencia==='mejora'?C.green:f.tendencia==='empeora'?C.red:C.acc;
            font(10,'bold',C.ink);doc.text('Dolor '+(f.primero!==null?f.primero:'-')+' → '+(f.ultimo!==null?f.ultimo:'-'),W-MG-4,y+7,{align:'right'});
            font(8,'bold',tcF);doc.text(tendLabF[f.tendencia]+(f.disponibilidad?'  ·  '+dispLabF[f.disponibilidad]:'')+(f.rec?'  ·  Fisio: '+recLabF[f.rec]:''),W-MG-4,y+12,{align:'right'});
            var yyF=y+17;
            if(f.tecnicas.length){font(7.5,'normal',[20,150,136]);doc.text('Técnicas: '+f.tecnicas.join(', '),xF,yyF);yyF+=5}
            if(notaL.length){font(7,'bold',C.gray);doc.text('NOTA DEL FISIO PARA EL ENTRENADOR',xF,yyF);yyF+=4;font(8.5,'normal',C.ink);notaL.forEach(function(l){doc.text(l,xF,yyF);yyF+=4})}
            y+=altoF+4;
        }
    }

    // =============================================
    // 2c. CONFRONTACION: ELLOS vs NOSOTROS
    // =============================================
    if(hayConfront){
        newPage();section('Confrontación: ellos vs nosotros',C.dark);
        var gapK=5,cwK=(CW-gapK)/2,rxK=MG+cwK+gapK;
        font(8,'bold',C.red);doc.text('RIVAL: '+rivalNom.toUpperCase(),MG,y+3);
        font(8,'bold',C.green);doc.text('NOSOTROS: '+miEq.toUpperCase(),rxK,y+3);y+=8;
        function colTxt(t,x,w,yy){if(!t)return yy;font(8.5,'normal',[50,50,60]);var lns=doc.splitTextToSize(t,w-2);lns.forEach(function(ln){doc.text(ln,x+1,yy);yy+=3.8});return yy+1}
        async function colImg(media,x,w,yy){
            var imgs=(media||[]).filter(function(m){return m.type==='image'&&m.url}).slice(0,2);
            for(var ii=0;ii<imgs.length;ii++){
                try{var d=await ppDossierImg(imgs[ii].url);if(!d)continue;var sz=await ppGetImgSize(d);var r=sz.w/sz.h;var dw=w-2,dh=dw/r;if(dh>46){dh=46;dw=dh*r}
                    fill(C.light);stroke(C.line);doc.setLineWidth(0.3);doc.roundedRect(x,yy,w,dh+2,1.5,1.5,'FD');
                    doc.addImage(d,ppDossierFmt(d),x+(w-dw)/2,yy+1,dw,dh);yy+=dh+4}catch(e){}
            }
            return yy;
        }
        for(var pk=0;pk<dosPares.length;pk++){
            var pr=dosPares[pk];
            var nR=doc.splitTextToSize(pr.f.notes||'',cwK-2).length,nN=doc.splitTextToSize((pr.od&&pr.od.notes)||'',cwK-2).length;
            var iR=(pr.f.media||[]).some(function(m){return m.type==='image'})?50:0,iN=(pr.od&&(pr.od.media||[]).some(function(m){return m.type==='image'}))?50:0;
            checkSpace(Math.min(14+Math.max(nR*3.8+iR,nN*3.8+iN),130));
            fill(C.red);doc.roundedRect(MG,y,cwK,6.5,1.5,1.5,'F');font(8,'bold',C.white);doc.text(doc.splitTextToSize(pr.f.title,cwK-4)[0],MG+2,y+4.5);
            fill(pr.sec?C.green:C.gray);doc.roundedRect(rxK,y,cwK,6.5,1.5,1.5,'F');font(8,'bold',C.white);doc.text(pr.sec?doc.splitTextToSize(pr.sec.title,cwK-4)[0]:'(sin respuesta)',rxK+2,y+4.5);
            var yR=y+11,yN=y+11;
            yR=colTxt(pr.f.notes,MG,cwK,yR);yR=await colImg(pr.f.media,MG,cwK,yR);
            if(pr.od){yN=colTxt(pr.od.notes,rxK,cwK,yN);yN=await colImg(pr.od.media,rxK,cwK,yN)}
            y=Math.max(yR,yN)+3;stroke(C.line);doc.setLineWidth(0.3);doc.line(MG,y,W-MG,y);y+=4;
        }
        if(dosSueltas.length){
            checkSpace(16);sub('Otros apartados propios',C.green);
            for(var sk=0;sk<dosSueltas.length;sk++){
                var sc=dosSueltas[sk],dd2=ourPh[sc.id]||{};
                checkSpace(12);font(10,'bold',hex(sc.color));doc.text(sc.title,MG+2,y+4);y+=7;
                para(dd2.notes,{size:9,indent:2,after:3});
                await thumbsRow(dd2.media,3,36);
            }
        }
    }

    // =============================================
    // 3. FASES DEL JUEGO RIVAL
    // =============================================
    if(fasesC.length){
        newPage();section('Fases del juego rival',C.red);
        var cols=[C.green,[8,80,65],[153,60,29],C.blue,[60,52,137],[113,43,19]];
        for(var f2=0;f2<fasesC.length;f2++){
            var f=fasesC[f2];checkSpace(16);
            fill(cols[f2%cols.length]);doc.rect(MG,y,2,7,'F');font(11,'bold',C.dark);doc.text(f.title,MG+5,y+5.2);y+=10;
            para(f.notes,{size:9,indent:5,after:4});
            await thumbsRow(f.media,3,36);
            y+=2;
        }
    }

    // =============================================
    // 4. PLAN TACTICO PROPIO
    // =============================================
    if(idx.indexOf('Plan táctico propio')>=0){
        newPage();section('Plan táctico propio'+(plan.our_formation?' — '+plan.our_formation:''),C.green);
        for(var si=0;si<PP_OUR_SECTIONS.length;si++){
            var sec=PP_OUR_SECTIONS[si];
            if(sec.type==='title'){var any=false;for(var sj=si+1;sj<PP_OUR_SECTIONS.length&&PP_OUR_SECTIONS[sj].type!=='title';sj++){var dd=ourPh[PP_OUR_SECTIONS[sj].id];if(dd&&(dd.notes||(dd.media&&dd.media.length)))any=true}if(!any)continue;checkSpace(14);var tc=hex(sec.color);fill(tc);doc.roundedRect(MG,y,CW,7,1.5,1.5,'F');font(9,'bold',C.white);doc.text(sec.label,MG+4,y+5);y+=11;continue}
            var d=ourPh[sec.id];if(!d||(!d.notes&&(!d.media||!d.media.length)))continue;
            checkSpace(12);font(10,'bold',hex(sec.color));doc.text(sec.title,MG+2,y+4);y+=7;
            para(d.notes,{size:9,indent:2,after:3});
            await thumbsRow(d.media,3,36);
        }
    }

    // =============================================
    // 5. ABPs
    // =============================================
    if(abp.length){
        newPage();section('Acciones a balón parado',C.purple);
        var jugP=plantilla,jugR=jg.map(function(j,i){return{id:'r_'+i,number:j.number,name:j.name}});
        for(var ci=0;ci<abp.length;ci++){
            var c=abp[ci];var esOf=c.tipo==='ofensiva';var col=esOf?C.green:C.blue;
            checkSpace(36);
            fill(col);doc.roundedRect(MG,y,CW,9,2,2,'F');font(10.5,'bold',C.white);doc.text(c.name||('ABP '+(ci+1)),MG+4,y+6.2);
            var tags=[ppAbpGrupo(c).label.toUpperCase(),c.subtipo,c.espacio,c.perfil,c.distancia].filter(Boolean);font(7,'normal',C.white);doc.text(tags.join('  |  '),W-MG-3,y+6.2,{align:'right'});
            y+=13;
            if(c.imagen&&c.imagen.length>50){try{var d1=await ppDossierImg(c.imagen);if(d1){var sz1=await ppGetImgSize(d1);var r1=sz1.w/sz1.h;var iw=CW-30,ih=iw/r1;if(ih>65){ih=65;iw=ih*r1}checkSpace(ih+6);stroke(C.line);doc.setLineWidth(0.4);doc.roundedRect(MG+(CW-iw)/2-1,y-1,iw+2,ih+2,1.5,1.5,'S');doc.addImage(d1,ppDossierFmt(d1),MG+(CW-iw)/2,y,iw,ih);y+=ih+5}}catch(e){}}
            function rol(label,valor){if(!valor)return;checkSpace(5);font(8,'bold',col);doc.text(label,MG+4,y+3);font(8,'normal',[50,50,60]);var lns=doc.splitTextToSize(valor,CW-34);lns.forEach(function(ln,i){if(i)checkSpace(4);doc.text(ln,MG+30,y+3);y+=3.8});y+=0.8}
            if(esOf){PP_ABP_ROLES_OF.forEach(function(r){var pls=c['of_'+r]||[];if(pls.length)rol(PP_ABP_ROLES_OF_LABELS[r]+':',pls.map(function(pid){return ppAbpPlayerName(pid,jugP)}).join(', '))});if(c.sena)rol('Señal:',c.sena)}
            else{var marcas=(c.marcas||[]).filter(function(m){return m.rival_idx||m.propio_id});if(marcas.length)rol('Marcas:',marcas.map(function(m){return (m.rival_idx?ppAbpPlayerName(m.rival_idx,jugR):'?')+' → '+(m.propio_id?ppAbpPlayerName(m.propio_id,jugP):'?')}).join('   |   '));PP_ABP_ROLES_DF.forEach(function(r){var pls=c['df_'+r]||[];if(pls.length)rol(PP_ABP_ROLES_DF_LABELS[r]+':',pls.map(function(pid){return ppAbpPlayerName(pid,jugP)}).join(', '))});if(c.df_barrera&&c.df_barrera.length)rol('Barrera:',c.df_barrera.map(function(pid){return ppAbpPlayerName(pid,jugP)}).join(', '))}
            if(c.explicacion){y+=1;para(c.explicacion,{size:8.5,indent:4,after:2})}
            y+=6;
        }
    }

    // =============================================
    // PIE DE PAGINA
    // =============================================
    var tp=doc.internal.getNumberOfPages();
    for(var pg=2;pg<=tp;pg++){doc.setPage(pg);stroke(C.line);doc.setLineWidth(0.3);doc.line(MG,H-12,W-MG,H-12);font(7,'normal',C.gray);doc.text(miEq+' vs '+rivalNom+'  ·  '+fecha,MG,H-7.5);doc.text('TopLiderCoach HUB',W/2,H-7.5,{align:'center'});doc.text(pg+' / '+tp,W-MG,H-7.5,{align:'right'})}
    doc.save('Dossier_'+rivalNom.replace(/[^a-z0-9]/gi,'_')+'.pdf');
}

// =============================================
// ABPs: ver video/imagen desde la tarjeta + imprimir varias en un solo PDF (v3: propias y del rival, animacion de pizarra)
// =============================================
function ppAbpTieneMedia(c){return !!(c&&((c.imagen&&c.imagen.length>50)||c.video))}
function ppAbpVideoHtml(url){
    if(!url)return '';
    var yt=/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/.exec(url);
    var abrir='<div style="margin-top:8px;text-align:center"><a href="'+ppEsc(url)+'" target="_blank" rel="noopener" style="color:#60a5fa;font-size:12px;text-decoration:none">Abrir el video en otra pestaña</a></div>';
    if(yt)return '<div style="position:relative;width:100%;aspect-ratio:16/9;background:#000;border-radius:10px;overflow:hidden"><iframe src="https://www.youtube.com/embed/'+yt[1]+'" style="position:absolute;inset:0;width:100%;height:100%;border:0" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>'+abrir;
    return '<video src="'+ppEsc(url)+'" controls playsinline preload="metadata" style="width:100%;max-height:62vh;background:#000;border-radius:10px;display:block" onerror="this.outerHTML=\'<div style=&quot;padding:18px;background:#1e293b;border:1px solid #334155;border-radius:10px;color:#94a3b8;font-size:13px;text-align:center&quot;>Este video no se puede reproducir aquí. Usa el enlace de abajo.</div>\'"></video>'+abrir;
}
function ppAbpVer(idx){
    var cards=ppGetAbpCards();var c=cards[idx];if(!c)return;
    var conMedia=[];cards.forEach(function(x,i){if(ppAbpTieneMedia(x))conMedia.push(i)});
    var pos=conMedia.indexOf(idx);
    var ant=pos>0?conMedia[pos-1]:-1,sig=(pos>=0&&pos<conMedia.length-1)?conMedia[pos+1]:-1;
    ppAbpAnimParar();
    var prev=document.getElementById('pp-abp-ver');if(prev)prev.remove();
    var grp=ppAbpGrupo(c);var color=grp.color;
    var tags=[grp.label,c.subtipo,c.espacio,c.perfil,c.distancia].filter(Boolean).join(' · ');
    var hasImg=c.imagen&&c.imagen.length>50;
    var btn='padding:6px 12px;background:#1e293b;border:1px solid #475569;color:#e2e8f0;border-radius:6px;cursor:pointer;font-size:13px;font-weight:600';
    var off=';opacity:.35;cursor:default';
    var h='<div style="background:#0f172a;border:1px solid #1e3a5f;border-radius:14px;max-width:1000px;width:100%;max-height:92vh;display:flex;flex-direction:column">';
    h+='<div style="padding:12px 18px;border-bottom:1px solid #1e3a5f;display:flex;align-items:center;gap:10px;flex-wrap:wrap"><div style="flex:1;min-width:180px"><div style="font-size:16px;font-weight:700;color:#e2e8f0">'+ppEsc(c.name||'ABP')+'</div><div style="font-size:11px;color:'+color+'">'+ppEsc(tags)+'</div></div>';
    if(conMedia.length>1)h+='<button '+(ant>=0?'onclick="ppAbpVer('+ant+')"':'disabled')+' style="'+btn+(ant>=0?'':off)+'" title="ABP anterior">‹ Anterior</button><span style="font-size:12px;color:#94a3b8">'+(pos+1)+' de '+conMedia.length+'</span><button '+(sig>=0?'onclick="ppAbpVer('+sig+')"':'disabled')+' style="'+btn+(sig>=0?'':off)+'" title="ABP siguiente">Siguiente ›</button>';
    h+='<button id="pp-abp-ver-full" onclick="ppAbpVerPantalla()" style="'+btn+'">'+ppAbpVerBotonHtml(window._ppAbpVerFull)+'</button><button onclick="ppAbpVerCerrar()" style="background:none;border:none;color:#9ca3af;font-size:22px;cursor:pointer;padding:0 4px" title="Cerrar">✕</button></div>';
    h+='<div style="padding:16px 18px;overflow-y:auto">';
    if(c.video)h+='<div style="margin-bottom:'+(hasImg?'16':'0')+'px">'+ppAbpVideoHtml(c.video)+'</div>';
    if(hasImg)h+='<div id="pp-abp-anim" data-ficha="'+ppEsc(c.id)+'" style="text-align:center"><div id="pp-abp-zoom-img" title="Rueda del raton o doble clic para ampliar" style="display:inline-block;max-width:100%;line-height:0;border-radius:10px;border:2px solid '+color+';overflow:hidden"><img src="'+c.imagen+'" draggable="false" style="max-width:100%;max-height:'+(c.video?'46':'70')+'vh;display:block;user-select:none"></div></div>';
    if(!c.video&&!hasImg)h+='<div style="padding:24px;text-align:center;color:#94a3b8;font-size:13px">Esta ABP no tiene video ni imagen.</div>';
    if(c.sena)h+='<div style="margin-top:12px;font-size:13px;color:#e2e8f0"><span style="color:#c084fc;font-weight:700">Seña:</span> '+ppEsc(c.sena)+'</div>';
    if(c.explicacion)h+='<div style="margin-top:10px;font-size:13px;color:#cbd5e1;line-height:1.6;white-space:pre-wrap">'+ppEsc(c.explicacion)+'</div>';
    h+='</div></div>';
    var ov=document.createElement('div');ov.id='pp-abp-ver';
    ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.8);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px';
    ov.onclick=function(e){if(e.target===ov)ppAbpVerCerrar()};
    ov.innerHTML=h;document.body.appendChild(ov);
    ppAbpVerAjustar();if(c.pizarra_item_id&&hasImg)ppAbpAnimCargar(c);
    if(!window._ppAbpVerTecla){window._ppAbpVerTecla=function(e){if(!document.getElementById('pp-abp-ver')||document.getElementById('pp-img-viewer'))return;if(e.key==='Escape'){if(window._ppAbpVerFull)ppAbpVerPantalla(false);else ppAbpVerCerrar()}else if((e.key==='f'||e.key==='F')&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!/^(INPUT|TEXTAREA|SELECT)$/.test((e.target&&e.target.tagName)||''))ppAbpVerPantalla()};document.addEventListener('keydown',window._ppAbpVerTecla)}
}
function ppAbpVerCerrar(){ppAbpAnimParar();if(window._ppAbpVerFull)ppAbpVerPantalla(false);var ov=document.getElementById('pp-abp-ver');if(ov)ov.remove()}

// ---- Elegir que ABPs se imprimen ----
function ppAbpImprimirAbrir(){
    var cards=ppGetAbpCards();
    if(!cards.length){showToast('No hay ABPs');return}
    if(!pp.partidoActual)return;
    var prev=document.getElementById('pp-abp-imp');if(prev)prev.remove();
    var btn='padding:5px 10px;background:#1e293b;border:1px solid #475569;color:#e2e8f0;border-radius:6px;cursor:pointer;font-size:12px';
    function grupo(g){
        var tipo=g.k,titulo=g.label,color=g.color;
        var its=[];cards.forEach(function(c,i){if(ppAbpGrupo(c).k===g.k)its.push({c:c,i:i})});
        if(!its.length)return '';
        var g='<div style="margin-bottom:14px"><div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><div style="width:4px;height:16px;background:'+color+';border-radius:2px"></div><span style="font-size:12px;font-weight:700;color:'+color+';text-transform:uppercase">'+titulo+' ('+its.length+')</span></div>';
        its.forEach(function(it){
            var tags=[it.c.subtipo,it.c.espacio,it.c.perfil,it.c.distancia].filter(Boolean).join(' · ');
            g+='<label style="display:flex;align-items:center;gap:10px;padding:8px 10px;background:#1e293b;border:1px solid #334155;border-radius:8px;margin-bottom:4px;cursor:pointer"><input type="checkbox" checked data-idx="'+it.i+'" data-tipo="'+tipo+'" onchange="ppAbpImprimirContar()" style="accent-color:#a855f7;width:17px;height:17px;flex-shrink:0"><div style="min-width:0"><div style="font-size:13px;font-weight:600;color:#e2e8f0">'+ppEsc(it.c.name||'Sin nombre')+'</div>'+(tags?'<div style="font-size:11px;color:#94a3b8">'+ppEsc(tags)+'</div>':'')+'</div></label>';
        });
        return g+'</div>';
    }
    var h='<div style="background:#0f172a;border:1px solid #1e3a5f;border-radius:14px;max-width:520px;width:100%;max-height:88vh;display:flex;flex-direction:column">';
    h+='<div style="padding:14px 18px;border-bottom:1px solid #1e3a5f;display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0;color:#e2e8f0;font-size:16px">Imprimir ABPs</h3><button onclick="document.getElementById(\'pp-abp-imp\').remove()" style="background:none;border:none;color:#9ca3af;font-size:20px;cursor:pointer">✕</button></div>';
    h+='<div style="padding:12px 18px;border-bottom:1px solid #1e3a5f"><div style="font-size:12px;color:#94a3b8;margin-bottom:8px">Marca las que quieres. Salen todas en un solo PDF, una por página.</div><div style="display:flex;gap:6px;flex-wrap:wrap"><button onclick="ppAbpImprimirMarcar(\'todas\')" style="'+btn+'">Todas</button>'+PP_ABP_GRUPOS.map(function(g){return cards.some(function(c){return ppAbpGrupo(c).k===g.k})?'<button onclick="ppAbpImprimirMarcar(\''+g.k+'\')" style="'+btn+'">Solo '+g.label.toLowerCase()+'</button>':''}).join('')+'<button onclick="ppAbpImprimirMarcar(\'ninguna\')" style="'+btn+'">Ninguna</button></div></div>';
    h+='<div style="padding:14px 18px;overflow-y:auto;flex:1">'+PP_ABP_GRUPOS.map(grupo).join('')+'</div>';
    h+='<div style="padding:12px 18px;border-top:1px solid #1e3a5f;display:flex;align-items:center;gap:10px"><span id="pp-abp-imp-n" style="font-size:12px;color:#94a3b8;flex:1"></span><button onclick="document.getElementById(\'pp-abp-imp\').remove()" style="padding:8px 16px;background:#1e293b;border:1px solid #475569;color:#9ca3af;border-radius:6px;cursor:pointer;font-size:13px">Cancelar</button><button id="pp-abp-imp-ok" onclick="ppAbpImprimirGenerar()" style="padding:8px 16px;background:#a855f7;border:none;color:#fff;border-radius:6px;cursor:pointer;font-size:13px;font-weight:600">Generar PDF</button></div></div>';
    var ov=document.createElement('div');ov.id='pp-abp-imp';
    ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px';
    ov.onclick=function(e){if(e.target===ov)ov.remove()};
    ov.innerHTML=h;document.body.appendChild(ov);
    ppAbpImprimirContar();
}
function ppAbpImprimirMarcar(modo){
    document.querySelectorAll('#pp-abp-imp input[type="checkbox"][data-idx]').forEach(function(cb){cb.checked=modo==='todas'?true:(modo==='ninguna'?false:cb.getAttribute('data-tipo')===modo)});
    ppAbpImprimirContar();
}
function ppAbpImprimirContar(){
    var n=document.querySelectorAll('#pp-abp-imp input[type="checkbox"][data-idx]:checked').length;
    var s=document.getElementById('pp-abp-imp-n');if(s)s.textContent=n===0?'Ninguna marcada':(n===1?'1 ABP marcada':n+' ABPs marcadas');
    var b=document.getElementById('pp-abp-imp-ok');if(b){b.disabled=n===0;b.style.opacity=n===0?'.4':'1';b.style.cursor=n===0?'default':'pointer'}
}
async function ppAbpImprimirGenerar(){
    var idxs=[];
    document.querySelectorAll('#pp-abp-imp input[type="checkbox"][data-idx]:checked').forEach(function(cb){idxs.push(parseInt(cb.getAttribute('data-idx'),10))});
    if(!idxs.length){showToast('Marca al menos una ABP');return}
    var cards=ppGetAbpCards();var par=pp.partidoActual;if(!par)return;
    var b=document.getElementById('pp-abp-imp-ok');if(b){b.disabled=true;b.textContent='Generando...'}
    try{
        var doc=new jspdf.jsPDF('p','mm','a4');
        // Mismo orden que en pantalla: ofensiva propia, defensiva propia, ofensiva rival, defensiva rival
        idxs.sort(function(a,b2){var ta=PP_ABP_GRUPOS.indexOf(ppAbpGrupo(cards[a])),tb=PP_ABP_GRUPOS.indexOf(ppAbpGrupo(cards[b2]));return ta-tb||a-b2});
        for(var k=0;k<idxs.length;k++){
            if(k>0)doc.addPage();
            await ppAbpPdfDibujar(doc,cards[idxs[k]],par,(k+1)+' de '+idxs.length);
        }
        doc.save('ABPs_'+String(par.opponent||'partido').replace(/[^a-z0-9]/gi,'_')+'.pdf');
        showToast(idxs.length===1?'PDF generado':'PDF generado con '+idxs.length+' ABPs');
        var ov=document.getElementById('pp-abp-imp');if(ov)ov.remove();
    }catch(e){
        console.error('PDF ABPs:',e);showToast('Error al generar el PDF: '+e.message,'error');
        if(b){b.disabled=false;b.textContent='Generar PDF'}
    }
}
// Dibuja una ABP a partir de la pagina actual del documento (puede ocupar mas de una pagina)
async function ppAbpPdfDibujar(doc,c,par,contador){
    var W=210,MG=12,CW=W-MG*2;
    var pagIni=doc.internal.getNumberOfPages();
    var jugP=pp.plantilla||[];
    var jugR=(pp.planActual.rival_players||[]).map(function(j,i){return{id:'r_'+i,number:j.number,name:j.name}});
    var esOf=c.tipo==='ofensiva';
    var acc=esOf?[34,197,94]:[59,130,246];
    var eL=par.home_away==='home';
    var miEq=(clubData&&clubData.name)||'Mi Equipo';
    var fecha=new Date(par.match_date+'T12:00:00').toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
    // Cabecera
    doc.setFillColor(15,23,42);doc.rect(0,0,W,32,'F');
    doc.setFillColor(acc[0],acc[1],acc[2]);doc.rect(0,32,W,1.5,'F');
    doc.setTextColor(255,255,255);doc.setFontSize(18);doc.setFont('helvetica','bold');
    doc.text(doc.splitTextToSize(c.name||'ABP',CW)[0],W/2,12,{align:'center'});
    doc.setFontSize(10);doc.setFont('helvetica','normal');
    doc.text(eL?miEq+' vs '+par.opponent:par.opponent+' vs '+miEq,W/2,19,{align:'center'});
    doc.setFontSize(8);doc.setTextColor(180,180,200);
    doc.text(fecha+(par.competition?' · '+par.competition:''),W/2,25,{align:'center'});
    var y=40;
    // Etiquetas centradas
    var esRiv=c.de==='rival';var tags=[ppAbpGrupo(c).label.toUpperCase(),c.subtipo,c.espacio,c.perfil,c.distancia].filter(Boolean).map(function(t){return String(t).replace(/_/g,' ')});
    doc.setFontSize(8);doc.setFont('helvetica','bold');
    var anchos=tags.map(function(t){return doc.getTextWidth(t)+8});
    var total=anchos.reduce(function(a,b){return a+b},0)+(tags.length-1)*3;
    var tx=(W-total)/2;
    tags.forEach(function(t,i){doc.setFillColor(acc[0],acc[1],acc[2]);doc.roundedRect(tx,y-4.6,anchos[i],7,2,2,'F');doc.setTextColor(255,255,255);doc.text(t,tx+anchos[i]/2,y,{align:'center'});tx+=anchos[i]+3});
    y+=8;
    function salto(need){if(y+need>283){doc.addPage();y=15}}
    // Imagen, respetando su proporcion
    if(c.imagen&&c.imagen.length>50){
        try{
            var d=await ppDossierImg(c.imagen);
            if(d){
                var sz=await ppGetImgSize(d);var r=sz.w/sz.h;
                var iw=CW-6,ih=iw/r;if(ih>118){ih=118;iw=ih*r}
                var ix=MG+(CW-iw)/2;
                doc.setDrawColor(acc[0],acc[1],acc[2]);doc.setLineWidth(0.8);doc.roundedRect(ix-1,y-1,iw+2,ih+2,2,2,'S');
                doc.addImage(d,ppDossierFmt(d),ix,y,iw,ih);
                y+=ih+7;
            }
        }catch(e){}
    }
    function seccion(titulo,color){salto(18);doc.setFillColor(color[0],color[1],color[2]);doc.roundedRect(MG,y,CW,7,1.5,1.5,'F');doc.setTextColor(255,255,255);doc.setFontSize(9);doc.setFont('helvetica','bold');doc.text(titulo,MG+4,y+5);y+=10}
    function campo(label,valor){
        if(!valor)return;
        doc.setFontSize(9.5);doc.setFont('helvetica','normal');
        var lines=doc.splitTextToSize(String(valor),CW-42);
        salto(lines.length*4.4+3);
        doc.setFillColor(240,245,255);doc.roundedRect(MG,y-1,CW,lines.length*4.4+2.6,1,1,'F');
        doc.setFontSize(8);doc.setFont('helvetica','bold');doc.setTextColor(acc[0],acc[1],acc[2]);doc.text(label,MG+2,y+3.2);
        doc.setFontSize(9.5);doc.setFont('helvetica','normal');doc.setTextColor(30,41,59);
        lines.forEach(function(ln,i){doc.text(ln,MG+38,y+3.2+i*4.4)});
        y+=lines.length*4.4+3.6;
    }
    function texto(valor,enlace){
        if(!valor)return;
        doc.setFontSize(9.5);doc.setFont('helvetica','normal');
        doc.splitTextToSize(String(valor),CW-6).forEach(function(ln){salto(5);if(enlace)doc.setTextColor(37,99,235);else doc.setTextColor(30,41,59);if(enlace&&doc.textWithLink)doc.textWithLink(ln,MG+3,y+3,{url:enlace});else doc.text(ln,MG+3,y+3);y+=4.4});
        y+=3;
    }
    function nombres(ids,lista){return (ids||[]).map(function(pid){return ppAbpPlayerName(pid,lista)}).join(', ')}
    if(esOf){
        if(c.sena){seccion('SEÑA',[168,85,247]);texto(c.sena)}
        if(PP_ABP_ROLES_OF.some(function(r){return (c['of_'+r]||[]).length})){
            seccion('ROLES OFENSIVOS'+(esRiv?' DEL RIVAL':''),acc);
            PP_ABP_ROLES_OF.forEach(function(r){campo(PP_ABP_ROLES_OF_LABELS[r]+':',nombres(c['of_'+r],jugP))});
            y+=2;
        }
    }else{
        var marcas=(c.marcas||[]).filter(function(m){return m.rival_idx||m.propio_id});
        if(marcas.length){
            seccion('MARCAS',acc);
            marcas.forEach(function(m,i){
                salto(7);
                doc.setFillColor(i%2===0?240:248,245,255);doc.roundedRect(MG,y-1,CW,6,1,1,'F');
                doc.setFontSize(8);doc.setFont('helvetica','bold');doc.setTextColor(acc[0],acc[1],acc[2]);doc.text('Marca '+(i+1),MG+2,y+3);
                doc.setFontSize(9.5);doc.setFont('helvetica','normal');doc.setTextColor(30,41,59);
                doc.text(m.rival_idx?ppAbpPlayerName(m.rival_idx,jugR):'—',MG+26,y+3);
                doc.setFont('helvetica','bold');doc.setTextColor(180,83,9);doc.text(esRiv?'marca a':'marcado por',W/2,y+3,{align:'center'});
                doc.setFont('helvetica','normal');doc.setTextColor(30,41,59);
                doc.text(m.propio_id?ppAbpPlayerName(m.propio_id,jugP):'—',W/2+16,y+3);
                y+=7;
            });
            y+=2;
        }
        if(PP_ABP_ROLES_DF.some(function(r){return (c['df_'+r]||[]).length})||(c.df_barrera&&c.df_barrera.length)){
            seccion('ROLES DEFENSIVOS'+(esRiv?' DEL RIVAL':''),acc);
            PP_ABP_ROLES_DF.forEach(function(r){campo(PP_ABP_ROLES_DF_LABELS[r]+':',nombres(c['df_'+r],jugP))});
            campo('Barrera:',nombres(c.df_barrera,jugP));
            y+=2;
        }
    }
    if(c.explicacion){seccion('EXPLICACION',[100,116,139]);texto(c.explicacion)}
    if(c.video&&c.video.indexOf('data:')!==0){seccion('VIDEO',[249,115,22]);texto(c.video,c.video)}
    // Pie en las paginas de esta ABP
    var pagFin=doc.internal.getNumberOfPages();
    for(var p=pagIni;p<=pagFin;p++){
        doc.setPage(p);
        doc.setFillColor(15,23,42);doc.rect(0,287,W,10,'F');
        doc.setFontSize(7);doc.setFont('helvetica','normal');doc.setTextColor(148,163,184);
        doc.text('TopLiderCoach — ABP — '+(c.name||''),W/2,292,{align:'center'});
        if(contador)doc.text(contador,W-MG,292,{align:'right'});
    }
    doc.setPage(pagFin);
}

// =============================================
// ABPs: reproducir la animacion de la pizarra (fase de proyecto vinculada) dentro del visor
// =============================================
var _ppAbpAnim=null;
function ppAbpAnimParar(){if(_ppAbpAnim){if(_ppAbpAnim.raf)cancelAnimationFrame(_ppAbpAnim.raf);_ppAbpAnim=null}}
async function ppAbpAnimCargar(c){
    var caja=document.getElementById('pp-abp-anim');if(!caja||!c||!c.pizarra_item_id)return;
    var ficha=c.id;
    try{
        var r=await supabaseClient.from('pizarra_proyecto_items').select('id, thumbnail_svg, board_data').eq('id',c.pizarra_item_id).single();
        if(r.error||!r.data)return;
        caja=document.getElementById('pp-abp-anim');
        if(!caja||caja.getAttribute('data-ficha')!==String(ficha))return;   // ya se cerro o se paso a otra ABP
        var bd=r.data.board_data||{};var frames=Array.isArray(bd.animFrames)?bd.animFrames:[];
        var svgTxt=String(r.data.thumbnail_svg||'').trim();
        if(frames.length<2||svgTxt.indexOf('<svg')!==0)return;                // sin animacion: se queda la imagen
        svgTxt=svgTxt.replace(/^<svg([^>]*?)\sid="[^"]*"/,'<svg$1').replace('<svg','<svg id="pp-abp-anim-svg"');
        var b='padding:6px 12px;background:#1e293b;border:1px solid #475569;color:#e2e8f0;border-radius:6px;cursor:pointer;font-size:13px;font-weight:600';
        caja.innerHTML='<div style="max-width:min(100%,104vh);margin:0 auto"><div id="pp-abp-anim-lienzo" style="border-radius:10px;overflow:hidden;border:2px solid #7c3aed;background:#0f4c2a">'+svgTxt+'</div>'+
            '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:10px">'+
            '<button onclick="ppAbpAnimIr(0)" style="'+b+'" title="Volver al principio">⏮ Inicio</button>'+
            '<button onclick="ppAbpAnimPaso(-1)" style="'+b+'" title="Paso anterior">‹</button>'+
            '<button id="pp-abp-anim-play" onclick="ppAbpAnimPlay()" style="'+b+';background:#7c3aed;border-color:#7c3aed;min-width:128px">▶ Reproducir</button>'+
            '<button onclick="ppAbpAnimPaso(1)" style="'+b+'" title="Paso siguiente">›</button>'+
            '<span id="pp-abp-anim-n" style="font-size:12px;color:#94a3b8;min-width:86px;text-align:center"></span>'+
            '<select id="pp-abp-anim-vel" onchange="if(_ppAbpAnim)_ppAbpAnim.ms=parseInt(this.value,10)" style="padding:6px 8px;background:#1e293b;border:1px solid #475569;border-radius:6px;color:#e2e8f0;font-size:12px" title="Velocidad"><option value="1800">Lenta</option><option value="1000" selected>Normal</option><option value="550">Rápida</option></select></div></div>';
        var svg=document.getElementById('pp-abp-anim-svg');if(!svg)return;
        svg.style.boxShadow='none';svg.style.cursor='default';svg.style.borderRadius='0';ppAbpVerAjustar();
        // Posicion con la que se dibujo cada pieza y su transformacion original
        var base={};
        (bd.players||[]).concat(bd.equipment||[]).forEach(function(o){base[String(o.id)]={x:parseFloat(o.x)||0,y:parseFloat(o.y)||0}});
        var piezas={};
        svg.querySelectorAll('[data-id]').forEach(function(g){var id=g.getAttribute('data-id');if(base[id]){g.style.cursor='default';piezas[id]={g:g,t0:g.getAttribute('transform')||''}}});
        // Cada fotograma: posicion de cada pieza (si falta en un fotograma, se queda donde estaba)
        var pos=[],ult={};Object.keys(base).forEach(function(id){ult[id]=base[id]});
        frames.forEach(function(f){var p={};Object.keys(ult).forEach(function(id){p[id]=ult[id]});((f&&f.players)||[]).concat((f&&f.equipment)||[]).forEach(function(o){if(base[String(o.id)])p[String(o.id)]={x:parseFloat(o.x)||0,y:parseFloat(o.y)||0}});pos.push(p);ult=p});
        ppAbpAnimParar();
        _ppAbpAnim={base:base,piezas:piezas,pos:pos,tan:ppAbpAnimTangentes(pos),i:0,p:0,ms:1000,play:false,raf:null};
        ppAbpAnimPintar(0,0);
        ppAbpAnimPlay();
    }catch(e){console.warn('Animación ABP:',e)}
}
// Velocidad con la que cada pieza pasa por cada paso: si viene moviendose y sigue moviendose, no frena;
// si arranca desde parada o llega a pararse, acelera o frena suave
function ppAbpAnimTangentes(pos){
    var n=pos.length,tan=[];
    for(var k=0;k<n;k++){
        var m={};
        Object.keys(pos[k]).forEach(function(id){
            var c=pos[k][id],a=k>0?pos[k-1][id]:null,b=k<n-1?pos[k+1][id]:null;
            var tx=0,ty=0;
            if(a&&b){
                var d1=Math.hypot(c.x-a.x,c.y-a.y),d2=Math.hypot(b.x-c.x,b.y-c.y);
                if(d1>0.5&&d2>0.5){
                    tx=(b.x-a.x)/2;ty=(b.y-a.y)/2;
                    var l=Math.hypot(tx,ty),tope=1.5*Math.min(d1,d2);
                    if(l>tope){tx*=tope/l;ty*=tope/l}
                }
            }
            m[id]={x:tx,y:ty};
        });
        tan.push(m);
    }
    return tan;
}
// Dibuja el punto t (0..1) entre el paso i y el siguiente
function ppAbpAnimPintar(i,t){
    var A=_ppAbpAnim;if(!A)return;
    var j=Math.min(i+1,A.pos.length-1);
    var a=A.pos[i],b=A.pos[j],ma=A.tan[i],mb=A.tan[j];
    var t2=t*t,t3=t2*t,h00=2*t3-3*t2+1,h10=t3-2*t2+t,h01=-2*t3+3*t2,h11=t3-t2;
    Object.keys(A.piezas).forEach(function(id){
        var x=h00*a[id].x+h10*ma[id].x+h01*b[id].x+h11*mb[id].x,y=h00*a[id].y+h10*ma[id].y+h01*b[id].y+h11*mb[id].y;
        var tr='translate('+(x-A.base[id].x).toFixed(2)+','+(y-A.base[id].y).toFixed(2)+') '+A.piezas[id].t0;
        if(A.piezas[id].tr!==tr){A.piezas[id].tr=tr;A.piezas[id].g.setAttribute('transform',tr)}
    });
    var txt='Paso '+(Math.min(i+(t>=1?1:0),A.pos.length-1)+1)+' de '+A.pos.length;
    if(A.txt!==txt){A.txt=txt;var n=document.getElementById('pp-abp-anim-n');if(n)n.textContent=txt}
}
function ppAbpAnimBoton(){var b=document.getElementById('pp-abp-anim-play');if(b&&_ppAbpAnim)b.textContent=_ppAbpAnim.play?'⏸ Pausa':'▶ Reproducir'}
function ppAbpAnimPlay(){
    var A=_ppAbpAnim;if(!A)return;
    if(A.play){A.play=false;if(A.raf)cancelAnimationFrame(A.raf);A.raf=null;ppAbpAnimBoton();return}
    var fin=A.pos.length-1;
    if(A.p>=fin)A.p=0;
    A.play=true;ppAbpAnimBoton();
    var antes=null;
    function tick(ts){
        if(_ppAbpAnim!==A||!A.play)return;
        if(!document.getElementById('pp-abp-anim-svg')){ppAbpAnimParar();return}
        // Reloj continuo: avanza segun el tiempo real, sin pararse en cada paso
        if(antes!==null)A.p+=Math.min(ts-antes,100)/A.ms;
        antes=ts;
        if(A.p>=fin){A.p=fin;A.i=fin;A.play=false;A.raf=null;ppAbpAnimPintar(fin,0);ppAbpAnimBoton();return}
        A.i=Math.floor(A.p);
        ppAbpAnimPintar(A.i,A.p-A.i);
        A.raf=requestAnimationFrame(tick);
    }
    A.raf=requestAnimationFrame(tick);
}
function ppAbpAnimIr(i){var A=_ppAbpAnim;if(!A)return;A.play=false;if(A.raf)cancelAnimationFrame(A.raf);A.raf=null;A.i=Math.max(0,Math.min(A.pos.length-1,i));A.p=A.i;ppAbpAnimPintar(A.i,0);ppAbpAnimBoton()}
function ppAbpAnimPaso(d){if(_ppAbpAnim)ppAbpAnimIr(_ppAbpAnim.i+d)}

// =============================================
// ABPs: visor a pantalla completa (boton en la cabecera, tecla F; Esc para salir)
// =============================================
function ppAbpVerBotonHtml(full){
    var d=full?'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5':'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5';
    return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:6px"><path d="'+d+'"/></svg>'+(full?'Salir de pantalla completa':'Pantalla completa');
}
// Cambia un estilo guardando antes el valor original (val=null lo devuelve a como estaba)
function ppAbpVerEstilo(el,prop,val){if(!el)return;var k='pp0'+prop;if(el.dataset[k]===undefined)el.dataset[k]=el.style[prop]||'';el.style[prop]=(val===null)?el.dataset[k]:val}
// Coloca el visor segun este en pantalla completa o en tamaño normal
function ppAbpVerAjustar(){
    var ov=document.getElementById('pp-abp-ver');if(!ov)return;
    var full=!!window._ppAbpVerFull;
    var panel=ov.firstElementChild;if(!panel)return;
    var cab=panel.children[0],cuerpo=panel.children[1];
    ppAbpVerEstilo(ov,'padding',full?'0':null);
    ppAbpVerEstilo(panel,'maxWidth',full?'none':null);
    ppAbpVerEstilo(panel,'maxHeight',full?'none':null);
    ppAbpVerEstilo(panel,'height',full?'100%':null);
    ppAbpVerEstilo(panel,'borderRadius',full?'0':null);
    ppAbpVerEstilo(panel,'borderWidth',full?'0':null);
    ppAbpVerEstilo(cuerpo,'flex',full?'1 1 auto':null);
    var b=document.getElementById('pp-abp-ver-full');
    if(b){b.innerHTML=ppAbpVerBotonHtml(full);b.title=full?'Salir de pantalla completa (Esc)':'Pantalla completa (tecla F)'}
    // Alto que queda libre debajo de la cabecera para el campo, la imagen o el video
    var libre=Math.max(200,window.innerHeight-(cab?cab.offsetHeight:56)-36);
    ppAbpVerEstilo(ov.querySelector('#pp-abp-zoom-img img'),'maxHeight',full?libre+'px':null);
    var lienzo=document.getElementById('pp-abp-anim-lienzo');
    if(lienzo){
        var svg=lienzo.querySelector('svg'),vb=svg&&svg.viewBox&&svg.viewBox.baseVal;
        var prop=(vb&&vb.width>0&&vb.height>0)?vb.width/vb.height:1.6;
        var mandos=lienzo.nextElementSibling;
        var alto=libre-(mandos?mandos.offsetHeight+10:56)-4;
        ppAbpVerEstilo(lienzo.parentElement,'maxWidth',full?Math.max(280,Math.floor(alto*prop))+'px':null);
    }
    ppAbpVerEstilo(ov.querySelector('video'),'maxHeight',full?(libre-30)+'px':null);
    var yt=ov.querySelector('iframe');
    if(yt&&yt.parentElement){ppAbpVerEstilo(yt.parentElement,'maxWidth',full?Math.floor((libre-30)*16/9)+'px':null);ppAbpVerEstilo(yt.parentElement,'margin',full?'0 auto':null)}
    try{ppAbpZoomMontar()}catch(eZ){console.warn('Zoom ABP:',eZ)}
}
// Entra o sale de pantalla completa (sin parametro: cambia de una a otra)
function ppAbpVerPantalla(on){
    var full=(on===undefined)?!window._ppAbpVerFull:!!on;
    window._ppAbpVerFull=full;
    try{
        if(full){
            var el=document.documentElement;
            if(!document.fullscreenElement&&el.requestFullscreen){window._ppAbpVerFS=true;var p=el.requestFullscreen();if(p&&p.catch)p.catch(function(){window._ppAbpVerFS=false})}
        }else if(window._ppAbpVerFS){
            window._ppAbpVerFS=false;
            if(document.fullscreenElement&&document.exitFullscreen){var q=document.exitFullscreen();if(q&&q.catch)q.catch(function(){})}
        }
    }catch(e){}
    ppAbpVerAjustar();
}
if(!window._ppAbpVerFSListo){
    window._ppAbpVerFSListo=true;
    // Si se sale de la pantalla completa del navegador con Esc, el visor vuelve a su tamaño normal
    document.addEventListener('fullscreenchange',function(){if(!document.fullscreenElement&&window._ppAbpVerFS){window._ppAbpVerFS=false;window._ppAbpVerFull=false}ppAbpVerAjustar()});
    window.addEventListener('resize',function(){if(document.getElementById('pp-abp-ver'))ppAbpVerAjustar()});
}

// =============================================
// ABPs: miniatura de la tarjeta cuando no hay imagen (fotograma del video en vez de la diana)
// =============================================
function ppAbpMiniFondo(){
    return '<svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" style="position:absolute;inset:0;width:100%;height:100%"><rect width="160" height="90" fill="#0f172a"/><g fill="none" stroke="#334155" stroke-width="1"><rect x="8" y="-20" width="144" height="100"/><rect x="45" y="-20" width="70" height="52"/><rect x="62" y="-20" width="36" height="24"/><path d="M62 32a18 14 0 0 0 36 0"/><path d="M58 80a22 18 0 0 1 44 0"/></g></svg>';
}
function ppAbpMiniPlay(){
    return '<div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:46px;height:46px;border-radius:50%;background:rgba(15,23,42,.72);border:2px solid rgba(255,255,255,.9);display:flex;align-items:center;justify-content:center;pointer-events:none;box-shadow:0 4px 14px rgba(0,0,0,.45)"><div style="width:0;height:0;border-style:solid;border-width:9px 0 9px 15px;border-color:transparent transparent transparent #fff;margin-left:4px"></div></div>';
}
function ppAbpMiniHtml(c){
    var caja='<div style="position:relative;width:100%;aspect-ratio:16/9;overflow:hidden;background:#0f172a">';
    var v=(c&&c.video)||'';
    if(!v)return caja+ppAbpMiniFondo()+'</div>';
    var yt=/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/.exec(v);
    var medio='';
    if(yt)medio='<img src="https://img.youtube.com/vi/'+yt[1]+'/hqdefault.jpg" loading="lazy" onerror="this.remove()" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">';
    else if(v.indexOf('data:video')===0||/\.(mp4|webm|m4v|mov)(\?|#|$)/i.test(v))medio='<video src="'+ppEsc(v)+(v.indexOf('data:')===0?'':'#t=1')+'" muted playsinline preload="metadata" tabindex="-1" onerror="this.remove()" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none"></video>';
    return caja+ppAbpMiniFondo()+medio+ppAbpMiniPlay()+'</div>';
}

// =============================================
// ABPs: zoom en el visor (rueda del raton, doble clic, botones + / -, pellizco en tactil; arrastrar para moverse)
// =============================================
var _ppAbpZoom = null;
function ppAbpZoomMontar() {
    var lienzo = document.getElementById('pp-abp-anim-lienzo'), caja = lienzo || document.getElementById('pp-abp-zoom-img');
    var obj = caja ? caja.querySelector(lienzo ? 'svg' : 'img') : null;
    if (!caja || !obj) { _ppAbpZoom = null; return; }
    if (_ppAbpZoom && _ppAbpZoom.obj === obj) { ppAbpZoomAplicar(); return; }
    var Z = _ppAbpZoom = { caja: caja, obj: obj, s: 1, x: 0, y: 0, dedos: {}, arrastre: null, pellizco: null };
    caja.style.position = 'relative'; caja.style.overflow = 'hidden'; caja.style.touchAction = 'none';
    obj.style.transformOrigin = '0 0'; obj.style.willChange = 'transform';
    var b = 'width:30px;height:30px;border-radius:7px;border:1px solid rgba(255,255,255,.35);background:rgba(15,23,42,.78);color:#fff;font-size:17px;font-weight:700;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0';
    var m = document.createElement('div');
    m.id = 'pp-abp-zoom-mandos';
    m.style.cssText = 'position:absolute;top:8px;right:8px;display:flex;gap:5px;align-items:center;z-index:2;line-height:1';
    m.innerHTML = '<span id="pp-abp-zoom-pct" style="display:none;font-size:11px;font-weight:700;color:#fff;background:rgba(15,23,42,.78);border-radius:6px;padding:5px 7px"></span>' +
        '<button type="button" title="Alejar (tecla -)" onclick="ppAbpZoomPaso(-1)" style="' + b + '">&minus;</button>' +
        '<button type="button" title="Acercar (tecla +). Tambien con la rueda del raton o doble clic" onclick="ppAbpZoomPaso(1)" style="' + b + '">+</button>' +
        '<button type="button" id="pp-abp-zoom-reset" title="Volver al tamaño normal (tecla 0)" onclick="ppAbpZoomReset()" style="' + b + ';display:none;font-size:14px">&#8634;</button>';
    ['pointerdown', 'dblclick', 'click'].forEach(function (ev) { m.addEventListener(ev, function (e) { e.stopPropagation(); }); });
    caja.appendChild(m);
    caja.addEventListener('wheel', function (e) {
        if (_ppAbpZoom !== Z) return;
        e.preventDefault();
        var r = caja.getBoundingClientRect();
        ppAbpZoomA(Z.s * (e.deltaY < 0 ? 1.2 : 1 / 1.2), e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });
    caja.addEventListener('dblclick', function (e) {
        if (_ppAbpZoom !== Z) return;
        e.preventDefault();
        var r = caja.getBoundingClientRect();
        ppAbpZoomA(Z.s > 1.05 ? 1 : 2.5, e.clientX - r.left, e.clientY - r.top, true);
    });
    caja.addEventListener('pointerdown', function (e) {
        if (_ppAbpZoom !== Z || (e.pointerType === 'mouse' && e.button !== 0)) return;
        Z.dedos[e.pointerId] = { x: e.clientX, y: e.clientY };
        var ids = Object.keys(Z.dedos);
        if (ids.length === 2) {
            var a = Z.dedos[ids[0]], c = Z.dedos[ids[1]];
            Z.pellizco = { d: Math.hypot(a.x - c.x, a.y - c.y) || 1, s: Z.s }; Z.arrastre = null;
        } else if (ids.length === 1 && Z.s > 1) {
            Z.arrastre = { px: e.clientX, py: e.clientY, x: Z.x, y: Z.y };
            try { caja.setPointerCapture(e.pointerId); } catch (er) { }
        }
    });
    caja.addEventListener('pointermove', function (e) {
        if (_ppAbpZoom !== Z || !Z.dedos[e.pointerId]) return;
        Z.dedos[e.pointerId] = { x: e.clientX, y: e.clientY };
        var ids = Object.keys(Z.dedos);
        if (Z.pellizco && ids.length >= 2) {
            var a = Z.dedos[ids[0]], c = Z.dedos[ids[1]], r = caja.getBoundingClientRect();
            ppAbpZoomA(Z.pellizco.s * Math.hypot(a.x - c.x, a.y - c.y) / Z.pellizco.d, (a.x + c.x) / 2 - r.left, (a.y + c.y) / 2 - r.top);
        } else if (Z.arrastre) {
            Z.x = Z.arrastre.x + (e.clientX - Z.arrastre.px); Z.y = Z.arrastre.y + (e.clientY - Z.arrastre.py);
            ppAbpZoomAplicar();
        }
    });
    var soltar = function (e) { delete Z.dedos[e.pointerId]; Z.pellizco = null; Z.arrastre = null; if (_ppAbpZoom === Z) ppAbpZoomAplicar(); };
    caja.addEventListener('pointerup', soltar); caja.addEventListener('pointercancel', soltar);
    if (!window._ppAbpZoomTecla) {
        window._ppAbpZoomTecla = function (e) {
            if (!_ppAbpZoom || !document.getElementById('pp-abp-ver') || document.getElementById('pp-img-viewer')) return;
            if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '') || e.ctrlKey || e.metaKey || e.altKey) return;
            if (e.key === '+' || e.key === '=') { e.preventDefault(); ppAbpZoomPaso(1); }
            else if (e.key === '-') { e.preventDefault(); ppAbpZoomPaso(-1); }
            else if (e.key === '0') { e.preventDefault(); ppAbpZoomReset(); }
        };
        document.addEventListener('keydown', window._ppAbpZoomTecla);
    }
    ppAbpZoomAplicar();
}
// Pone el zoom en s manteniendo quieto el punto (cx, cy) de la caja
function ppAbpZoomA(s, cx, cy, suave) {
    var Z = _ppAbpZoom; if (!Z) return;
    s = Math.max(1, Math.min(6, s));
    var k = s / Z.s;
    Z.x = cx - (cx - Z.x) * k; Z.y = cy - (cy - Z.y) * k; Z.s = s;
    ppAbpZoomAplicar(suave);
}
function ppAbpZoomAplicar(suave) {
    var Z = _ppAbpZoom; if (!Z || !Z.obj.isConnected) return;
    var w = Z.obj.offsetWidth || Z.obj.clientWidth || Z.caja.clientWidth, h = Z.obj.offsetHeight || Z.obj.clientHeight || Z.caja.clientHeight;
    if (Z.s <= 1.001) { Z.s = 1; Z.x = 0; Z.y = 0; }
    Z.x = Math.min(0, Math.max(w * (1 - Z.s), Z.x)); Z.y = Math.min(0, Math.max(h * (1 - Z.s), Z.y));
    Z.obj.style.transition = suave ? 'transform .18s ease-out' : 'none';
    Z.obj.style.transform = Z.s === 1 ? '' : 'translate(' + Z.x.toFixed(1) + 'px,' + Z.y.toFixed(1) + 'px) scale(' + Z.s.toFixed(3) + ')';
    Z.caja.style.cursor = Z.s > 1 ? (Z.arrastre ? 'grabbing' : 'grab') : 'zoom-in';
    Z.obj.style.cursor = 'inherit';
    var p = document.getElementById('pp-abp-zoom-pct'), r = document.getElementById('pp-abp-zoom-reset');
    if (p) { p.style.display = Z.s > 1 ? '' : 'none'; p.textContent = Math.round(Z.s * 100) + '%'; }
    if (r) r.style.display = Z.s > 1 ? 'flex' : 'none';
}
function ppAbpZoomPaso(d) { var Z = _ppAbpZoom; if (!Z) return; ppAbpZoomA(Z.s * (d > 0 ? 1.4 : 1 / 1.4), Z.caja.clientWidth / 2, Z.caja.clientHeight / 2, true); }
function ppAbpZoomReset() { var Z = _ppAbpZoom; if (!Z) return; Z.s = 1; ppAbpZoomAplicar(true); }
