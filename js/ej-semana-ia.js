// ========== EJ-SEMANA-IA.JS — «Preparar la semana» en el planificador ==========
// 1) El plan: qué días se entrena, qué se trabaja cada día según los días al partido anterior y al siguiente,
//    jugadores, espacio, minutos y esfuerzo. Lo calcula este archivo con reglas fijas: no gasta créditos.
// 2) Las sesiones: una petición «sesion» por día, con el plan de ese día. Se revisan y se guardan todas juntas.
// Se carga después de ej-sesion-ia.js. En prueba: solo se ve con ?semana=1 (se quita con ?semana=0).
(function () {
'use strict';
const A = window.ejAnimarIA, K = window.ejCrearIA, E = window.ejSesionIA, Q = window.ejEquiposIA; if (!A || !K || !E || !Q) return;
// Para abrirlo a todos: const VISIBLE = true
const VISIBLE = (() => { try { const x = new URLSearchParams(location.search).get('semana'); if (x === '1') localStorage.setItem('ej_semana', '1'); if (x === '0') localStorage.removeItem('ej_semana'); return localStorage.getItem('ej_semana') === '1'; } catch (e) { return false; } })();
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const D = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, dia = f => new Date(f + 'T12:00:00'), mas = (f, n) => { const d = dia(f); d.setDate(d.getDate() + n); return iso(d); };
const dif = (a, b) => Math.round((dia(b) - dia(a)) / 864e5), lunes = f => mas(f, -((dia(f).getDay() + 6) % 7)), corta = f => `${dia(f).getDate()}/${dia(f).getMonth() + 1}`;

/* ---------- Las reglas ---------- */
// rpe y min son punto de partida y se cambian. pide: lo que se manda para preparar la sesión. porque: lo que lee el entrenador
const FOCOS = {
  recupera: { n: 'Recuperar y compensar', c: '#0891b2', rpe: 3, min: 60, partes: [1, 1, 1], porque: 'Es el día después del partido: quien jugó descarga y quien jugó poco hace lo que le faltó.', trabaja: 'Recuperación, movilidad y compensación', o: 'Quien jugó, balón suave; quien jugó poco, juegos con intensidad',
    pide: 'día después del partido. Quien jugó recupera: balón suave, sin choques, sprints ni frenadas. A la vez, quien jugó poco compensa con juegos reducidos y carreras. Explica en las reglas qué hace cada grupo',
    tipos: { cal: ['movilidad y pases suaves en grupos', 'rondo sin entradas'], pri: ['dos grupos a la vez: rueda de pases suave y juego reducido intenso', 'dos grupos a la vez: fútbol-tenis y posesión con porterías'], jue: ['juego de precisión para unos y duelos para otros'], fin: ['juego de precisión y vuelta a la calma', 'fútbol-tenis'] } },
  vuelta: { n: 'Volver a la carga', c: '#0d9488', rpe: 5, min: 80, partes: [1, 2, 1], porque: 'Van dos días desde el partido. Se vuelve a apretar, pero sin sprints al máximo: la velocidad puede tardar hasta tres días en volver.', trabaja: 'Técnica, ideas básicas y carga media', o: 'ideas básicas en grupos pequeños',
    pide: 'carga media a dos días del último partido. Grupos pequeños y espacios de 60 a 120 m2 por jugador, series cortas y descanso amplio. Sin sprints máximos ni carreras largas',
    tipos: { cal: ['técnica por parejas o tríos', 'rondo', 'juego con las manos que termina con el pie'], pri: ['juego de posición por zonas', 'juego de tres equipos', 'posesión con dirección hacia dos fondos'], jue: ['torneo de campos pequeños', 'partido con cuatro porterías'], fin: ['retos por equipos con puntos', 'centros y remate sin carrera larga'] } },
  fuerza: { n: 'Fuerza con balón', c: '#d97706', rpe: 6, min: 85, partes: [1, 2, 1], porque: 'Quedan días para recuperarse. Los espacios pequeños multiplican arrancadas, frenadas y duelos.', trabaja: 'Arrancar, frenar, girar y duelos', o: 'duelos y situaciones reducidas',
    pide: 'fuerza con balón. Espacios pequeños de 50 a 100 m2 por jugador, de 3 contra 3 a 6 contra 6, series de 2 a 4 minutos muy intensas con descanso amplio. Muchas arrancadas, frenadas, giros y duelos',
    tipos: { cal: ['circuito de estaciones con balón y coordinación', 'duelos suaves de uno contra uno', 'juego lúdico de persecución con balón'], pri: ['superioridades que crecen: 2 contra 1, 3 contra 2, 4 contra 3', 'estaciones a la vez con rotación', 'oleadas cortas de ataque y defensa', 'defensa en inferioridad con repliegue corto'], jue: ['torneo de campos pequeños', 'partido de tres equipos con relevo', 'partido con cuatro porterías'], fin: ['duelos con portería', 'concurso de finalización'] } },
  grandes: { n: 'Espacios grandes', c: '#dc2626', rpe: 7, min: 85, partes: [1, 2, 1], porque: 'Es el día fuerte. Está lejos de los dos partidos y permite trabajar con distancias parecidas a las del partido.', trabaja: 'Resistencia, carreras largas y juego colectivo', o: 'con el equipo junto y distancias de partido',
    pide: 'día más exigente. Espacios grandes de 180 a 300 m2 por jugador en la parte principal, muchos jugadores, con porteros y porterías grandes, series de 6 a 12 minutos. Carreras largas, ataques a la espalda y repliegues completos',
    tipos: { cal: ['secuencia de pases por puestos', 'posesión con cambio de zona', 'rueda de pases con movimiento'], pri: ['ataque contra defensa en su zona real del campo', 'juego de cambio de campo al robar', 'secuencias que empiezan desde un saque o un envío del entrenador'], jue: ['partido por zonas o carriles', 'partido en campo muy largo', 'partido con una regla distinta en cada serie', 'ataque contra defensa por líneas completas'], fin: ['balón parado', 'contraataques cronometrados'] } },
  velocidad: { n: 'Velocidad y plan de partido', c: '#7c3aed', rpe: 5, min: 75, partes: [1, 2, 1], porque: 'A dos días del partido: pocas acciones, muy rápidas y con mucho descanso. El volumen baja para llegar fresco.', trabaja: 'Correr al máximo, finalizar y preparar el partido', o: 'a máxima velocidad y con finalización',
    pide: 'velocidad con poco volumen. Después de calentar, de 4 a 6 carreras de 20 a 40 metros al máximo con balón o remate y descanso completo de más de un minuto. Luego, táctica del partido con pausas. Nada que deje fatiga',
    tipos: { cal: ['reacción y salidas cortas con balón', 'conducciones con señales del entrenador', 'fútbol-tenis'], pri: ['carreras al máximo que terminan en remate, con descanso completo', 'contraataques largos por oleadas con descanso completo'], jue: ['automatismos por puestos con poca oposición', 'ataque contra defensa por líneas completas a ritmo controlado'], fin: ['balón parado', 'centros y remate'] } },
  activa: { n: 'Activación', c: '#2563eb', rpe: 3, min: 55, partes: [1, 1, 1], porque: 'Víspera del partido: sesión corta, rápida y alegre. No se gana forma, se llega fresco.', trabaja: 'Reacción, balón parado y repaso', o: 'repaso del plan de partido y balón parado',
    pide: 'víspera de partido. Corta, rápida y sin fatiga: reacciones de pocos metros, balón parado ofensivo y defensivo y repaso del plan con mucha pausa',
    tipos: { cal: ['rondo', 'reacción y salidas cortas con balón', 'juego con las manos que termina con el pie'], pri: ['balón parado a favor y en contra', 'repaso del plan por puestos sin oposición fuerte'], jue: ['balón parado a favor y en contra', 'partido muy corto en espacio reducido'], fin: ['concurso de finalización', 'juego de precisión y vuelta a la calma'] } },
  completa: { n: 'Sesión completa', c: '#be185d', rpe: 7, min: 90, partes: [1, 2, 1], porque: 'Es la única sesión fuerte de la semana, así que junta lo que no cabe en otro día: primero espacio pequeño y después grande.', trabaja: 'Fuerza con balón primero y carreras largas después', o: 'primero en grupos y después con el equipo junto',
    pide: 'única sesión fuerte de la semana. Primera tarea principal en espacio pequeño de 50 a 100 m2 por jugador con duelos; segunda en espacio grande de 180 a 300 m2 por jugador con porteros y series largas',
    tipos: { cal: ['posesión con cambio de zona', 'rueda de pases con movimiento', 'juego lúdico de persecución con balón'], pri: ['superioridades que crecen: 2 contra 1, 3 contra 2, 4 contra 3', 'juego de tres equipos', 'oleadas seguidas de ataque y defensa'], jue: ['partido por zonas o carriles', 'partido con marcador y minuto simulados'], fin: ['balón parado', 'contraataques cronometrados'] } },
};
const NIVELES = { base: 'Fútbol base, hasta 13 años', joven: 'De 14 a 18 años', adulto: 'Adultos aficionados', pro: 'Semiprofesional o profesional' };
const ESPACIOS = { todo: ['Campo entero', 'campo entero de fútbol 11, 100 x 64 m', 6400], medio: ['Medio campo', 'medio campo de fútbol 11, 50 x 64 m', 3200], f7: ['Campo de fútbol 7', 'campo de fútbol 7, 60 x 40 m', 2400], cuarto: ['Un cuarto de campo', 'un cuarto de campo de fútbol 11, 50 x 32 m', 1600], pista: ['Pista o sala', 'pista de 40 x 20 m', 800] };
// Temas que se ofrecen: [lo que se lee en el botón, lo que se escribe en el objetivo]
const TEMAS = {
  'Ofensivos': [['Salida de balón', 'Salir jugando desde atrás'], ['Juego interior', 'Progresar por dentro entre líneas'], ['Ataque por bandas', 'Atacar por bandas y centrar'], ['Contra bloque bajo', 'Atacar a un rival encerrado'], ['Ataque a la espalda', 'Atacar la espalda de la defensa'], ['Conservación', 'Conservar el balón con apoyos cercanos'], ['Finalización', 'Llegar al área y finalizar']],
  'Defensivos': [['Presión alta', 'Presionar arriba la salida del rival'], ['Bloque medio', 'Defender juntos en bloque medio'], ['Bloque bajo', 'Defender en bloque bajo'], ['Defensa del área', 'Defender centros y el área'], ['Duelos y ayudas', 'Ganar duelos y dar ayudas'], ['Defender la espalda', 'Defender los balones a la espalda'], ['Basculación', 'Bascular juntos hacia el balón']],
  'Transiciones y balón parado': [['Presión tras pérdida', 'Presionar tras pérdida'], ['Contraataque', 'Contraatacar rápido al robar'], ['Repliegue', 'Replegar rápido tras la pérdida'], ['Balón parado a favor', 'Atacar el balón parado'], ['Balón parado en contra', 'Defender el balón parado']],
};
const trozos = t => String(t || '').split(/\s*;\s*/).map(x => x.trim()).filter(Boolean), tiene = (t, x) => trozos(t).some(y => y.toLowerCase() === x.toLowerCase());
const alternar = (t, x) => (tiene(t, x) ? trozos(t).filter(y => y.toLowerCase() !== x.toLowerCase()) : trozos(t).concat(x)).join('; ');
// Días al partido anterior y al siguiente, y la etiqueta MD con la misma regla que usa la ficha
function distancias(f, partidos) {
  let a = null, s = null; for (const p of partidos) { const n = dif(p, f); if (n >= 0 && (a === null || n < a)) a = n; if (n <= 0 && (s === null || -n < s)) s = -n; }
  return { a, s, md: a === 0 ? 'MD' : a === 1 || a === 2 ? 'MD+' + a : s !== null && s <= 6 ? 'MD-' + s : a !== null && a <= 3 ? 'MD+' + a : '' };
}
// Qué toca cada día. entrenos: fechas; partidos: fechas. Devuelve { fecha: { foco, sprint } }
function repartir(entrenos, partidos) {
  const l = entrenos.slice().sort().map(f => ({ f, ...distancias(f, partidos) })), r = {};
  const base = x => x.s === 1 ? 'activa' : x.a === 1 ? 'recupera' : x.s === 2 ? (x.a === 2 ? 'activa' : 'velocidad') : x.a === 2 ? 'vuelta' : x.s === 3 ? 'grandes' : x.s !== null ? 'fuerza' : null;
  const tramos = []; for (const x of l) { const t = tramos[tramos.length - 1], k = partidos.filter(p => p <= x.f).length; x.k = k; if (t && t[0].k === k) t.push(x); else tramos.push([x]); }
  for (const t of tramos) {
    const libres = t.filter(x => (x.foco = base(x)) === null); // sin partido a la vista: se alterna pequeño, grande y rápido
    const ciclo = libres.length === 1 ? ['completa'] : libres.length === 2 ? ['fuerza', 'grandes'] : ['fuerza', 'grandes', 'velocidad', 'vuelta']; libres.forEach((x, i) => x.foco = ciclo[i % ciclo.length]);
    const puede = x => x.a !== 1 && x.a !== 2 && (x.s === null || x.s >= 3), fuertes = t.filter(x => x.foco === 'fuerza');
    if (!t.some(x => x.foco === 'grandes') && fuertes.length) fuertes[fuertes.length - 1].foco = fuertes.length === 1 ? 'completa' : 'grandes';
    if (t.length === 1 && t[0].foco === 'grandes' && puede(t[0])) t[0].foco = 'completa';
    t.filter(x => x.foco === 'fuerza').slice(0, -2).forEach(x => x.foco = 'vuelta'); // como mucho dos de fuerza
    if (!t.some(x => x.foco === 'velocidad')) { const u = t.filter(puede).pop(); if (u) u.sprint = true; } // que alguna sesión tenga carreras al máximo
    if (t.length > 1 && !t.some(x => ['fuerza', 'grandes', 'completa'].includes(x.foco)) ) { const u = t.find(x => x.foco === 'vuelta' && x.s !== null && x.s >= 4); if (u) u.unica = true; }
  }
  for (const x of l) r[x.f] = { foco: x.foco, sprint: !!x.sprint, unica: !!x.unica, a: x.a, s: x.s, md: x.md };
  return r;
}
// Días que se proponen al elegir cuántas sesiones. Se buscan los más útiles respecto al partido
function proponer(n, inicio, partidos) {
  const todos = Array.from({ length: 7 }, (_, i) => mas(inicio, i)).filter(f => !partidos.includes(f)).map(f => ({ f, ...distancias(f, partidos) })), orden = { 1: [3, 4, 5, 2], 2: [5, 3, 4, 2], 3: [5, 3, 2, 4], 4: [5, 4, 3, 2], 5: [5, 4, 3, 2, 1], 6: [5, 4, 3, 2, 1, 6] }[n];
  if (todos.every(x => x.s === null)) return [[1], [1, 3], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5]][n - 1].map(i => mas(inicio, i)).filter(f => !partidos.includes(f));
  const nota = x => { const i = orden.indexOf(x.s); return (i < 0 ? 20 + (x.s === null ? 5 : x.s) : i) + (x.a === 1 ? 15 : 0); };
  return todos.sort((x, y) => nota(x) - nota(y)).slice(0, n).map(x => x.f).sort();
}
// Lo que conviene mirar de un día. Avisa, nunca impide
function avisos(d, todos) {
  const f = FOCOS[d.foco], l = [], m2 = ESPACIOS[d.espacio] ? ESPACIOS[d.espacio][2] / Math.max(1, d.jugadores) : Infinity;
  if ((d.foco === 'grandes' || d.foco === 'completa') && m2 < 180) l.push(`Con ${d.jugadores} jugadores tocan a ${Math.round(m2)} m² cada uno y hacen falta unos 180 para correr como en un partido. Se preparará por turnos; si puedes, pide más campo ese día.`);
  if (d.s !== null && d.s >= 1 && d.s <= 2 && d.rpe >= 6.5) l.push(`Es mucho esfuerzo para estar a ${d.s === 1 ? 'un día' : 'dos días'} del partido.`);
  if (d.a !== null && d.a >= 1 && d.a <= 2 && d.rpe >= 6.5) l.push('Es mucho esfuerzo tan cerca del partido anterior.');
  if (d.a !== null && (d.a === 1 || d.a === 2) && d.foco === 'velocidad') l.push('Correr al máximo tan pronto tras un partido no es buena idea para quien jugó.');
  const ayer = todos.find(x => dif(x.fecha, d.fecha) === 1); if (ayer && ayer.rpe >= 7 && d.rpe >= 7) l.push('Son dos días muy fuertes seguidos.');
  if (f === FOCOS.recupera && d.min > 75) l.push('Para recuperar suele bastar con una hora o menos.');
  return l;
}
const uno = (l, ya) => { const q = l.filter(x => !ya.includes(x)), v = q.length ? q : l, x = v[Math.floor(Math.random() * v.length)]; ya.push(x); return x; };
const entre = d => d.foco === 'activa' && d.s !== 1; // sesión suave entre dos partidos muy juntos, no la víspera
const porque = d => entre(d) ? 'Hay poco tiempo entre partidos: se mantiene el toque y se deja descansar.' : d.foco === 'vuelta' && d.a !== 2 ? 'Carga media: se vuelve a apretar, pero sin sprints al máximo.' : d.foco === 'velocidad' && d.s !== 2 ? 'Pocas acciones, muy rápidas y con mucho descanso.' : FOCOS[d.foco].porque, pide = d => entre(d) ? FOCOS.activa.pide.replace('víspera de partido', 'día suave entre dos partidos muy juntos') : FOCOS[d.foco].pide;
const partesDe = d => { const [c, p, f] = FOCOS[d.foco].partes; return { calentamiento: c, principal: d.min < 65 ? Math.min(p, 1) : d.min >= 105 ? 3 : p, final: d.min < 45 ? 0 : f }; };
// Cómo se organiza cada tarea según los entrenadores que hay. org: { calentamiento, principal1, principal2, principal3, final } con '' (decide el planificador), 1, 2 o 3 grupos
const huecosDe = d => { const p = partesDe(d); return [['calentamiento', 'Calentamiento'], ...Array.from({ length: p.principal }, (_, i) => ['principal' + (i + 1), p.principal > 1 ? 'Principal ' + (i + 1) : 'Parte principal']), ...(p.final ? [['final', 'Final']] : [])]; };
const EQUIPOS = { puestos: 'Por puestos', azar: 'Al azar', no: 'Sin equipos' };
// Lo que hay que elegir en cada sesión antes de prepararla: sin esto los dibujos salen mal y se gastan créditos para nada
const faltaDe = (d, S, hayPlantilla) => [ESPACIOS[d.espacio] ? '' : 'espacio', d.tec || S.tecnicos ? '' : 'tec', !hayPlantilla || EQUIPOS[d.eqs] ? '' : 'eqs'].filter(Boolean), CAMPO = { espacio: 'espacio', tec: 'entrenadores', eqs: 'equipos' };
const tecnicos = (d, S) => +(d.tec || S.tecnicos) || 1;
function organiza(d, S) {
  const n = tecnicos(d, S); if (n === 1) return ' /// ORGANIZACIÓN, obligatoria: hay un solo entrenador y el grupo no se parte. En cada tarea, "grupos" 1 y un solo juego con todos dentro: nada de varios rondos, campos o estaciones a la vez. Si son muchos, usa tres equipos, zonas, apoyos o relevos; esperan 4 como mucho.';
  const o = d.org || {}, l = huecosDe(d), dicho = l.filter(([k]) => o[k]).map(([k, t]) => `${t}: ${+o[k] === 1 ? 'todos juntos, "grupos" 1' : `${o[k]} grupos iguales a la vez, "grupos" ${o[k]}`}`), libres = l.filter(([k]) => !o[k]).length;
  return ` /// ORGANIZACIÓN, obligatoria: ${n === 2 ? '2' : '3 o más'} entrenadores.${dicho.length ? ' ' + dicho.join('. ') + '.' : ''}${libres ? ` ${dicho.length ? 'En las demás, ' : ''}"grupos" ${n} como máximo${l.some(([k]) => /^pri/.test(k) && +o[k] === 1) ? '' : ' y al menos una principal con todos juntos'}.` : ''}`;
}
const PARTE = /estaciones|torneo de campos|grupos a la vez|^rondo/; // tipos que piden partir el grupo
// Lo que se manda para un día, sin pasar de lo que admite el servidor. Nunca lleva nombres de jugadores
function objetivoDe(d, S, i, n, hechas, ya) {
  const f = FOCOS[d.foco], solo = tecnicos(d, S) === 1, T = Object.fromEntries(Object.entries(f.tipos).map(([k, l]) => { const q = l.filter(x => !PARTE.test(x)); return [k, solo && q.length ? q : l]; })), p = partesDe(d), m2 = ESPACIOS[d.espacio][2] / Math.max(1, d.jugadores), t = [`Calentamiento: ${uno(T.cal, ya)}`];
  for (let k = 1; k <= p.principal; k++) t.push(`Principal ${k}: ${uno(k === p.principal && p.principal > 1 ? T.jue : T.pri, ya)}`); if (p.final) t.push(`Final: ${uno(T.fin, ya)}`);
  const corto = (x, m) => String(x).replace(/\s+/g, ' ').trim().slice(0, m).replace(/[.\s]+$/, '');
  let x = `${corto(d.que, 240)}. /// SEMANA: sesión ${i} de ${n}.${d.que.startsWith(corto(S.objetivo, 60)) ? '' : ` Objetivo de la semana: ${corto(S.objetivo, 200)}.`}${S.rival && (d.foco === 'velocidad' || d.foco === 'activa' || d.foco === 'grandes') ? ` Rival: ${corto(S.rival, 110)}.` : ''} /// FOCO DEL DÍA, obligatorio: ${pide(d)}.`;
  x += organiza(d, S); if (S.sistema && x.length < 1080) x += ` Mi equipo juega 1-${S.sistema.replace(/^1-/, '')}${/^(1-)?[35]-/.test(S.sistema.replace(/^1-/, '')) ? ', con carrileros' : ''}: respeta esos puestos en las tareas tácticas.`;
  if (d.sprint) x += ' Añade al terminar el calentamiento 4 carreras de 25 a 35 m al máximo con descanso completo.';
  if ((d.foco === 'grandes' || d.foco === 'completa') && m2 < 180) x += ' No caben todos a la vez en grande: hazlo por turnos u oleadas largas.';
  if (S.nivel === 'base') x += ' Son niños: que jueguen y toquen mucho balón, sin trabajo físico aparte.';
  const y = ` /// TIPOS, si encajan: ${t.join('. ')}.`; if (x.length + y.length <= 1200) x += y;
  const cab = ' /// NO REPITAS estas tareas ni su mecánica: '; let h = ''; if (x.length < 1130) for (const q of hechas) { if (x.length + cab.length + h.length + q.length + 3 > 1200) break; h += (h ? '; ' : '') + q; }
  return (h ? x + cab + h + '.' : x).slice(0, 1200);
}

/* ---------- Estudios en los que se apoya ---------- */
const FUENTES = [
  ['El día fuerte, a mitad de semana', 'Al reunir 16 estudios, la sesión de tres días antes del partido fue la más exigente en casi todo y la de la víspera, la más suave en casi todo. Lo medido fue lo que hacen los equipos, no lo que gana más partidos.', 'Silva y otros, 2023 (resumen)', '10.1519/ssc.0000000000000765'],
  ['Con tres sesiones por semana', 'Un equipo aficionado portugués entrenaba a 5, 3 y 2 días del partido: espacios pequeños, espacios grandes y, por último, velocidad y balón parado. En toda la semana corría a máxima velocidad menos de la mitad que en un partido, y por eso el plan busca siempre un rato de carreras al máximo.', 'Miguel y otros, 2022', '10.3389/fspor.2022.943367'],
  ['Cuántos metros por jugador', 'En élite, para correr como en el partido hicieron falta unos 187 m² por jugador con porteros, y más de 300 para los sprints. En juveniles de élite, unos 158 y 212.', 'Riboli y otros, 2020', '10.1371/journal.pone.0229194', 'Riboli y otros, 2022', '10.5114/biolsport.2022.106388'],
  ['Cuándo correr al máximo', 'En 36 temporadas de equipos de élite no hubo lesiones de isquios en el partido cuando se corrió por encima del 95 % dos días antes. Son pocos casos y no demuestra que sea la causa.', 'Buchheit y otros, 2023', '10.5114/biolsport.2023.125595'],
  ['Cuánto se tarda en recuperar', 'En jugadoras, el sprint seguía peor a las 48 horas y ya estaba igual a las 72. En profesionales, el salto y la fuerza de los isquios aún no estaban del todo a las 72.', 'Goulart y otros, 2022', '10.1186/s40798-022-00466-3', 'Drayton y otros, 2025 (resumen)', '10.1519/jsc.0000000000005252'],
  ['Quien juega poco', 'Las sesiones extra del día siguiente ayudan a acercar la carga, pero se quedan cortas en velocidad máxima. No está probado que eviten lesiones.', 'Clemente y otros, 2024', '10.5114/biolsport.2024.139071'],
];

const SISTEMAS = ['1-4-3-3', '1-4-2-3-1', '1-4-4-2', '1-4-4-1-1', '1-4-1-4-1', '1-4-5-1', '1-4-3-1-2', '1-4-2-2-2', '1-4-3-2-1', '1-4-2-4', '1-3-5-2', '1-3-4-3', '1-3-4-2-1', '1-3-4-1-2', '1-3-2-4-1', '1-3-1-4-2', '1-5-3-2', '1-5-4-1'];
let puestos = {}; // { sistema: [[player_id…] por puesto] }, el primero es el titular
let temaG = 0; // grupo de temas abierto
let misSistemas = [], detalle = {}; // sistemas marcados en Modelo de juego; puesto exacto y secundario de cada jugador

/* ---------- Estado, guardado en este navegador ---------- */
const LS = () => 'ej_semana_ia_' + K.quien();
let S = null;
const guarda = () => { try { localStorage.setItem(LS(), JSON.stringify(S)); } catch (e) { /* sin almacenamiento */ } };
const leer = () => { try { const x = JSON.parse(localStorage.getItem(LS()) || 'null'); return x && x.v === 1 ? x : null; } catch (e) { return null; } };
const equipo = () => { const e = document.getElementById('sesion-equipo'); return e && e.value ? e.value : typeof cmState !== 'undefined' && cmState.activo && cmState.equipoSeleccionado ? cmState.equipoSeleccionado.id : null; };
async function partidosHub(inicio) {
  if (typeof supabaseClient === 'undefined' || typeof clubId === 'undefined' || !clubId) return [];
  try { let q = supabaseClient.from('matches').select('match_date, opponent, team_id').eq('club_id', clubId).gte('match_date', mas(inicio, -10)).lte('match_date', mas(inicio, 14)); if (typeof seasonId !== 'undefined' && seasonId) q = q.eq('season_id', seasonId); const { data, error } = await q.order('match_date'); if (error) return []; const t = equipo(); return (data || []).filter(p => !t || !p.team_id || p.team_id === t); } catch (e) { return []; }
}
async function microHub(inicio) { try { const { data } = await supabaseClient.from('training_periods').select('name').eq('club_id', clubId).eq('season_id', seasonId).eq('type', 'micro').lte('date_start', mas(inicio, 3)).gte('date_end', mas(inicio, 3)).limit(1); return data && data[0] ? data[0].name : ''; } catch (e) { return ''; } }
// La plantilla colocada en cada sistema se guarda en la configuración del club, aparte por equipo, sin tocar lo demás que hay ahí
const LP = () => 'ej_puestos_' + K.quien() + '_' + (equipo() || 'club');
let puestosDe = null;
async function leerPuestos() {
  const k = LP(); if (puestosDe === k) return; let x = null; try { x = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { /* sin almacenamiento */ }
  try { const { data, error } = await supabaseClient.from('clubs').select('pizarra_config').eq('id', clubId).maybeSingle(); if (!error && data) { const c = ((data.pizarra_config || {}).puestos || {})[equipo() || 'club']; if (c) x = c; } } catch (e) { /* vale lo de este navegador */ }
  puestos = x && typeof x === 'object' ? x : {}; puestosDe = k;
}
async function guardarPuestos(sis, l) {
  const t = equipo() || 'club'; puestos = { ...puestos }; if (l) puestos[sis] = l; else delete puestos[sis]; try { localStorage.setItem(LP(), JSON.stringify(puestos)); } catch (e) { /* sin almacenamiento */ }
  try { // si no se puede leer lo que hay, no se escribe: así nunca se pisa la configuración del club
    const a = await supabaseClient.from('clubs').select('pizarra_config').eq('id', clubId).maybeSingle(); if (a.error || !a.data) return false; const c = a.data.pizarra_config || {}, n = { ...c, puestos: { ...(c.puestos || {}), [t]: puestos } };
    const b = await supabaseClient.from('clubs').update({ pizarra_config: n }).eq('id', clubId).select('id'); if (b.error || !b.data || !b.data.length) return false; if (typeof clubData !== 'undefined' && clubData && clubData.id === clubId) clubData.pizarra_config = n; return true;
  } catch (e) { return false; }
}
const fichaDe = s => { const p = detalle[s.player_id] || {}, cod = x => (x ? String(x).trim().toUpperCase() : ''); return { id: s.id, nombre: s.players && s.players.name || 'Jugador', cod: s._posCode === 'POR' ? 'POR' : cod(p.position_detail) || s._posCode, sec: cod(p.position_secondary) }; };
const pid = s => String(s.player_id || s.id);
// Puesto de cada jugador en el sistema de la semana, si el entrenador lo ha colocado
function colocados(sis) { const l = puestos[sis], H = l && Q.sistema(sis), r = new Map(); if (H) l.forEach((x, i) => H[i] && x.forEach(id => r.set(String(id), H[i]))); return r; }
async function clubHub() {
  try { const { data } = await supabaseClient.from('clubs').select('sistemas_juego').eq('id', clubId).maybeSingle(); misSistemas = data && Array.isArray(data.sistemas_juego) ? data.sistemas_juego : []; } catch (e) { /* se elige a mano */ }
  try { const ids = E.plantilla().flatMap(g => g.jugadores).map(s => s.player_id).filter(Boolean); if (ids.length) { const { data } = await supabaseClient.from('players').select('id, position_detail, position_secondary').in('id', ids); (data || []).forEach(p => detalle[p.id] = p); } } catch (e) { /* vale el puesto principal */ }
}
// Equipos de una tarea con los jugadores de ese día. Se rehacen si cambian la tarea o los jugadores
function equiposDe(d, q, otra) {
  const w = new Set((d.van || E.plantilla().flatMap(g => g.jugadores).filter(s => !E.lesionado(s)).map(s => s.id)).map(String)), l = d.eqs === 'no' ? [] : E.plantilla().flatMap(g => g.jugadores).filter(s => w.has(String(s.id))); if (!l.length) { delete q.eq; delete q.equipos; return null; }
  const pu = colocados(S.sistema), de = [q.tarea.titulo, q.grupos, q.tarea.jugadores.length, ...l.map(s => s.id).sort(), ...(pu.size ? [S.sistema, ...l.map(s => (pu.get(pid(s)) || {}).cod || '')] : []), ...(d.eqs === 'azar' ? ['azar'] : [])].join('|');
  if (otra || !q.eq || q.eq.de !== de) { const r = Q.repartir(q.tarea, q.grupos, l.map(s => { const h = pu.get(pid(s)), f = fichaDe(s); return h && (h.cod === 'POR') === (f.cod === 'POR') ? { ...f, pos: [h.alto, h.lado] } : f; }), d.eqs === 'azar'); q.eq = { de, raros: r.raros, tactica: r.tactica }; q.equipos = r.equipos; guarda(); }
  return q.equipos;
}
const todos = () => E.plantilla().flatMap(g => g.jugadores);
const modo = q => (q.grupos > 1 ? `${q.grupos} grupos de ${q.tarea.jugadores.length} a la vez` : 'Todos juntos');
// Panel de equipos dentro de la tarea: tocar dos jugadores los cambia de sitio
function panelEquipos(d, q, caja) {
  let mano = null; const pinta = () => {
    const e = equiposDe(d, q), pu = colocados(S.sistema); if (!todos().length) { caja.innerHTML = ''; return; }
    const elige = `<h3 style="margin-top:20px">Equipos</h3><label class="ese-re">Reparto en toda la sesión <select data-eqs>${Object.entries(EQUIPOS).map(([k, t]) => `<option value="${k}"${k === (d.eqs || 'puestos') ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`, liga = () => caja.querySelector('[data-eqs]').onchange = x => { d.eqs = x.target.value; d.ses.tareas.forEach(y => equiposDe(d, y)); guarda(); mano = null; pinta(); caja.querySelector('[data-eqs]').focus({ preventScroll: true }); };
    if (!e) { caja.innerHTML = elige; liga(); return; } const s = e.series[0], filas = s.equipos.concat(s.comodines.length ? { nombre: 'Comodines', jugadores: s.comodines } : []), J = new Map(E.plantilla().flatMap(g => g.jugadores).map(x => [String(x.id), x]));
    caja.innerHTML = `${elige}<p class="t">${d.eqs === 'azar' ? 'Repartidos al azar, sin mirar los puestos. Los porteros van a las porterías.' : q.eq.tactica ? `Cada jugador va al puesto del dibujo que más se parece al suyo${pu.size ? ' en vuestro ' + esc(S.sistema) : ''}.` : 'Equipos equilibrados: defensas, medios y atacantes repartidos.'} Toca dos jugadores para cambiarlos.</p>${q.eq.raros.length ? `<div class="av">Fuera de su puesto: ${esc(q.eq.raros.join('; '))}.</div>` : ''}<div class="ese-eq">${filas.map(f => `<div><b>${esc(f.nombre)} (${f.jugadores.length})</b>${f.jugadores.map(id => { const x = J.get(String(id)) || {}, p = detalle[x.player_id] || {}; return `<button type="button" data-id="${esc(id)}" aria-pressed="${mano === String(id)}">${esc(x.players && x.players.name || 'Jugador')}<small>${esc((pu.get(pid(x)) || {}).cod || p.position_detail || x._posCode || '')}</small></button>`; }).join('')}</div>`).join('')}</div><button type="button" data-otra>Hacer otro reparto</button>`;
    liga(); caja.querySelector('[data-otra]').onclick = () => { mano = null; equiposDe(d, q, true); pinta(); };
    caja.querySelectorAll('[data-id]').forEach(b => b.onclick = () => { const id = b.dataset.id; if (!mano) { mano = id; b.setAttribute('aria-pressed', 'true'); return; } if (mano !== id) { const T = s.equipos.map(x => x.jugadores).concat([s.comodines]), don = x => { for (const l of T) { const i = l.findIndex(y => String(y) === x); if (i >= 0) return [l, i]; } }, [l1, i1] = don(mano), [l2, i2] = don(id); [l1[i1], l2[i2]] = [l2[i2], l1[i1]]; q.eq.raros = []; guarda(); } mano = null; pinta(); });
  }; pinta();
}
const partidos = () => S.partidos.slice(), fechasP = () => partidos().sort();
const entrena = () => S.dias.filter(d => d.tipo === 'e').sort((x, y) => x.fecha < y.fecha ? -1 : 1);

function nuevoDia(f) {
  const h = S.costumbre[(dia(f).getDay() + 6) % 7] || S.costumbre.x || {}, por = E.plantilla().flatMap(g => g.jugadores).filter(s => !E.lesionado(s)), gk = por.filter(s => s._posCode === 'POR').length;
  return { fecha: f, tipo: 'l', van: null, tec: '', org: {}, jugadores: h.jugadores && !por.length ? h.jugadores : Math.max(1, por.length - gk) === 1 && !por.length ? 18 : por.length - gk, porteros: por.length ? gk : h.porteros == null ? 2 : h.porteros, espacio: '', eqs: '', hora: h.hora || '', min: 0, rpe: 0, foco: '', que: '', mio: {} };
}
// Recalcula lo que toca cada día y respeta lo que el entrenador haya cambiado a mano
function calcular() {
  const l = entrena(), r = repartir(l.map(d => d.fecha), fechasP());
  for (const d of l) { const x = r[d.fecha]; Object.assign(d, { a: x.a, s: x.s, md: x.md }); if (!d.mio.foco) { d.foco = x.foco; d.sprint = x.sprint; d.unica = x.unica; } else { d.sprint = false; d.unica = false; }
    const f = FOCOS[d.foco], h = S.costumbre[(dia(d.fecha).getDay() + 6) % 7] || {}; if (!d.mio.min) d.min = h.min || f.min; if (!d.mio.rpe) d.rpe = S.nivel === 'base' ? Math.min(6, f.rpe) : f.rpe + (d.unica ? 1 : 0);
    if (!d.mio.que) { const o = S.objetivo.trim().replace(/[.\s]+$/, ''); d.que = d.foco === 'recupera' ? f.o : o ? o + ': ' + f.o : ''; } }
}
async function semana(inicio, conservar) {
  const viejo = S, ps = await partidosHub(inicio);
  S = { v: 1, ob: 1, inicio, objetivo: conservar && viejo ? viejo.objetivo : '', rival: '', material: viejo ? viejo.material : '', nivel: viejo ? viejo.nivel : 'adulto', tecnicos: viejo ? viejo.tecnicos : '', sistema: viejo ? viejo.sistema : '', micro: await microHub(inicio), costumbre: viejo ? viejo.costumbre : {}, partidos: ps.map(p => p.match_date), rivales: Object.fromEntries(ps.map(p => [p.match_date, p.opponent || ''])), dias: [], n: viejo ? viejo.n : 3 };
  S.partidos = [...new Set(S.partidos)]; S.dias = Array.from({ length: 7 }, (_, i) => nuevoDia(mas(inicio, i))); elegirDias(S.n);
}
function elegirDias(n) { S.n = n; const p = fechasP(), l = proponer(n, S.inicio, p); S.dias.forEach(d => { d.tipo = p.includes(d.fecha) ? 'p' : l.includes(d.fecha) ? 'e' : 'l'; }); calcular(); guarda(); }

/* ---------- Pantallas ---------- */
const CSS = `#eia .ese-n{display:flex;flex-wrap:wrap;gap:6px}#eia .ese-n button{min-width:44px}#eia .ese-n button[aria-pressed=true]{background:#5b21b6;border-color:#a78bfa;color:#fff}
#eia .ese-2{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:18px}#eia .ese-2 h3{margin:0 0 8px}#eia .ese-2 .t{margin:6px 0 0}#eia .ese-2 select{width:100%;color-scheme:dark}#eia .ese-n button[data-te]{padding:0 16px}#eia .ese-eq{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:10px;margin:0 0 12px}#eia .ese-eq>div{background:#0f172a;border:1px solid #334155;border-radius:10px;padding:10px;display:grid;gap:6px;align-content:start}#eia .ese-eq b{color:#fff;font-size:14px}#eia .ese-eq button{min-height:36px;padding:4px 10px;font-size:14px;text-align:left;display:flex;justify-content:space-between;gap:8px;align-items:center}#eia .ese-eq button[aria-pressed=true]{background:#5b21b6;border-color:#a78bfa;color:#fff}#eia .ese-eq small{color:#a9b6c9;font-size:12px;margin:0;display:inline}#eia .ese-t i{display:inline-block;font-style:normal;font-size:12px;font-weight:700;border-radius:6px;padding:2px 7px;margin-top:4px;background:#334155;color:#e2e8f0}#eia .ese-t i.v{background:#5b21b6;color:#fff}
#eia .ese-cam{background:repeating-linear-gradient(0deg,#14532d 0 70px,#166534 70px 140px);border:2px solid #4d7c5f;border-radius:12px;padding:14px;margin-top:14px;display:grid;gap:14px}#eia .ese-cam>div{display:flex;justify-content:center;gap:10px}#eia .ese-cam section{flex:0 1 210px;min-width:0;background:#0f172a;border:1px solid #334155;border-radius:10px;padding:8px;display:grid;gap:6px;align-content:start}#eia .ese-cam button{min-height:40px;padding:4px 10px;font-size:14px;text-align:left;overflow-wrap:anywhere}#eia .ese-cam small{display:block;margin:0;color:#a9b6c9;font-size:12px}#eia .ese-cam .ti{border-color:#22c55e}#eia .ese-cam [aria-pressed=true]{background:#5b21b6;border-color:#a78bfa;color:#fff}#eia .ese-cam .pu{background:none;border:1px dashed #a78bfa;color:#fff;font-weight:700;text-align:center;opacity:1}#eia .ese-cam .pu:disabled{border-color:transparent;cursor:default}#eia .ese-cam p{margin:0;text-align:center}#eia #ese-cs{color-scheme:dark;display:block;margin-top:6px;max-width:260px}
#eia .ese-dia .q{grid-template-columns:repeat(auto-fill,minmax(185px,1fr))}@media (max-width:700px){#eia .ese-dia .q{grid-template-columns:1fr 1fr}}#eia .fal{color:#fcd34d}#eia .ese-dia .q .fal select{border-color:#f59e0b;background:#2b2110}#eia .ese-ig{font-size:13px;min-height:32px;padding:4px 10px;margin:0 0 10px}#eia .ese-dia textarea{field-sizing:content;min-height:56px;max-height:180px}#eia .ese-re{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 8px}#eia .ese-re select{color-scheme:dark;width:auto}#eia .ese-pre{color:#86efac;font-weight:600;margin:4px 0 8px}#eia .ese-tm{margin-top:2px}#eia .ese-tm p{margin:0;font-size:13px;color:#a9b6c9;display:flex;flex-wrap:wrap;gap:0 14px;align-items:center}#eia .ese-tm button{font-size:13px;min-height:28px;font-weight:500}#eia .ese-tm p button{background:none;border:0;border-bottom:2px solid transparent;border-radius:0;padding:2px 0;color:#cbd5e1}#eia .ese-tm p button[aria-expanded=true]{border-color:#a78bfa;color:#fff}#eia .ese-tm i{font-style:normal;color:#c4b5fd;font-weight:700}#eia .ese-tm span{display:flex;flex-wrap:wrap;gap:4px;margin-top:7px}#eia .ese-tm span[hidden]{display:none}#eia .ese-tm span button{padding:2px 7px;border-radius:14px}#eia .ese-tm span button[aria-pressed=true]{background:#5b21b6;border-color:#a78bfa;color:#fff}
#eia .ese-tira{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px;margin:10px 0 4px}#eia .ese-tira>div{background:#0f172a;border:1px solid #334155;border-radius:10px;padding:10px 8px;display:grid;gap:7px;align-content:start;text-align:center;min-width:0}#eia .ese-tira b{color:#fff;font-size:14px;display:block}#eia .ese-tira small{color:#a9b6c9;font-size:13px}#eia .ese-tira select{padding:6px 4px;font-size:13px;color-scheme:dark}#eia .ese-tira .p{border-color:#eab308}#eia .ese-tira .e{border-color:#7c5cd6}
#eia .ese-bar{height:64px;display:flex;align-items:flex-end;justify-content:center}#eia .ese-bar i{display:block;width:70%;border-radius:5px 5px 0 0;min-height:3px}#eia .ese-dia{border-left:5px solid;border-radius:10px;background:#1b2639;padding:14px 16px;margin:0 0 12px}#eia .ese-dia header{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;margin:0 0 8px;padding:0;position:static;background:none;border:0}#eia .ese-dia h3{margin:0;flex:1 1 auto}
#eia .ese-dia p{margin:0 0 10px}#eia .ese-dia textarea,#eia .c textarea{color-scheme:dark}#eia .ese-dia .q{margin:0 0 10px}#eia .ese-dia .q input,#eia .ese-dia .q select{color-scheme:dark;min-width:0}#eia .ese-dia details{margin-top:8px}#eia summary{cursor:pointer;color:#c4b5fd;font-weight:600;min-height:32px;padding:4px 0}#eia .ese-md{font-weight:700;color:#cbd5e1;font-size:14px}#eia .ese-ch{color:#fff;font-weight:700;font-size:13px;border-radius:6px;padding:4px 10px}
#eia .ese-t{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:0 0 10px}#eia .ese-t div{min-width:0}#eia .ese-t svg{display:block;width:100%;height:auto;aspect-ratio:8/5;border-radius:6px}#eia .ese-t small{display:block;font-size:13px;color:#cbd5e1;margin-top:4px}#eia .ese-ac{display:flex;flex-wrap:wrap;gap:10px;align-items:center}#eia .ese-ac label{display:flex;gap:8px;align-items:center;cursor:pointer}#eia .ese-ac input{width:20px;height:20px;min-height:20px}
#eia .ese-f a{color:#c4b5fd}#eia .ese-f p{margin:0 0 4px}#eia .ese-f li{margin-bottom:12px}#eia .ese-tot{font-size:22px;font-weight:700;color:#fff;margin:0}
#eis-entrada .ese-b{background:#fff;color:#6d28d9;border:2px solid #7c3aed}#eis-entrada .ese-b:hover{background:#ede9fe}
@media (max-width:900px){#eia .ese-t{grid-template-columns:1fr 1fr}}@media (max-width:700px){#eia .ese-cam>div{flex-wrap:wrap}#eia .ese-cam section{flex:1 1 140px}#eia .ese-tm button{min-height:36px}#eia .ese-2{grid-template-columns:1fr}#eia .ese-tira{grid-template-columns:1fr}#eia .ese-tira>div{grid-template-columns:86px 1fr 74px;align-items:center;text-align:left}#eia .ese-bar{height:auto;display:block}#eia .ese-bar i{height:10px!important;border-radius:5px;width:var(--w)}}`;
function estilos() { E.estilos(); if (document.getElementById('ese-css')) return; const s = document.createElement('style'); s.id = 'ese-css'; s.textContent = CSS; document.head.appendChild(s); }
const cargaDe = d => d.rpe * d.min, quien = d => d.jugadores + (d.porteros ? ` + ${K.cuantos(d.porteros, 'portero', 'porteros')}` : '');
const chapa = d => `<span class="ese-ch" style="background:${FOCOS[d.foco].c}">${FOCOS[d.foco].n}</span>`, titulo = d => `${D[(dia(d.fecha).getDay() + 6) % 7]} ${corta(d.fecha)}`;
const lejos = d => [d.a !== null && d.a > 0 && d.a <= 7 ? `${d.a === 1 ? '1 día' : d.a + ' días'} después del partido` : '', d.s !== null && d.s > 0 && d.s <= 8 ? `${d.s === 1 ? '1 día' : d.s + ' días'} antes del siguiente` : ''].filter(Boolean).join(' · ') || 'Sin partido cerca';

async function abrir(ver) {
  estilos(); const v = K.ventana('Preparar la semana'); if (!v) return; if (!(await K.arrancar(v))) return;
  const C = v.cuerpo, $ = v.$, av = e => (e ? `<div class="av" role="alert">${e}</div>` : '');
  if (!misSistemas.length) await clubHub(); await leerPuestos(); if (!v.vivo) return; if (!S) S = leer(); if (S) { S.tecnicos = S.tecnicos || ''; if (S.sistema == null) S.sistema = misSistemas[0] || ''; if (!S.ob) { S.ob = 1; S.dias.forEach(d => { if (d.ses) d.eqs = 'puestos'; else if (!d.pet) d.espacio = ''; }); } } if (!S) { const h = iso(new Date()), f = (document.getElementById('sesion-fecha') || {}).value; await semana(lunes(f || (new Date().getDay() % 6 ? h : mas(h, 2)))); if (!v.vivo) return; }
  const suelta = () => K.saldo().costes.sesion, coste = () => (entrena().length > 1 && K.saldo().costes.semana) || suelta(), // desde 2 sesiones, cada una sale más barata que suelta
     hechas = () => entrena().filter(d => d.ses), faltan = () => entrena().filter(d => !d.ses);

  const pend = () => faltan().map(d => [d, faltaDe(d, S, todosJ().length)]).filter(x => x[1].length);
  function plan(error) {
    v.alVolver = () => plan(); calcular(); const l = entrena(), max = Math.max(1, ...l.map(cargaDe)), falta = faltan(), c = coste() * falta.length, p = fechasP(), ant = p.filter(x => x < S.inicio).pop() || '', sig = p.find(x => x > mas(S.inicio, 6)) || '';
    C.innerHTML = `<div class="g"><div><div class="c"><label for="ese-o">¿Qué quieres trabajar esta semana?</label><textarea id="ese-o" rows="2" maxlength="200" placeholder="Escríbelo con tus palabras o pulsa los temas de abajo">${esc(S.objetivo)}</textarea><div class="ese-tm"><p>Temas:${Object.keys(TEMAS).map((g, i) => `<button type="button" data-tg="${i}" aria-expanded="${i === temaG}">${g}<i></i></button>`).join('')}</p>${Object.values(TEMAS).map((l, i) => `<span data-tl="${i}"${i === temaG ? '' : ' hidden'}>${l.map(([n, x]) => `<button type="button" data-tm="${esc(x)}" aria-pressed="${tiene(S.objetivo, x)}">${n}</button>`).join('')}</span>`).join('')}</div>
      <div class="q" style="margin-top:12px"><label>Semana del lunes<input type="date" data-s="inicio" value="${S.inicio}"></label><label>Edad o nivel<select data-s="nivel">${Object.entries(NIVELES).map(([k, t]) => `<option value="${k}"${k === S.nivel ? ' selected' : ''}>${t}</option>`).join('')}</select></label><label>Partido anterior<input type="date" data-p="ant" max="${mas(S.inicio, -1)}" value="${ant}"></label><label>Partido de después<input type="date" data-p="sig" min="${mas(S.inicio, 7)}" value="${sig}"></label></div>
      <div class="ese-2"><div><h3 id="ese-te">¿Cuántos entrenadores estáis?</h3><div class="ese-n" role="group" aria-labelledby="ese-te">${[['1', '1'], ['2', '2'], ['3', '3 o más']].map(([k, t]) => `<button type="button" data-te="${k}" aria-pressed="${S.tecnicos === k}">${t}</button>`).join('')}</div><p class="t">${S.tecnicos === '1' ? 'El grupo no se parte en ninguna tarea.' : S.tecnicos ? 'Abajo eliges qué tareas van juntas y cuáles se parten.' : 'Con uno solo, el grupo no se parte.'}</p></div>
      <div><h3><label for="ese-si">Vuestro sistema</label></h3><select id="ese-si" data-s="sistema"><option value="">Sin indicar</option>${[...new Set(misSistemas.concat(SISTEMAS))].map(x => `<option${x === S.sistema ? ' selected' : ''}>${x}</option>`).join('')}</select><p class="t">${!S.sistema ? 'Elígelo y podrás colocar a tus jugadores en él.' : puestos[S.sistema] ? 'Plantilla colocada. Los equipos salen con estos puestos.' : 'Di quién juega en cada puesto y los equipos saldrán así.'}</p>${S.sistema && todosJ().length ? `<button type="button" data-x="col" style="margin-top:8px">${puestos[S.sistema] ? 'Ver o cambiar los puestos' : 'Colocar la plantilla'}</button>` : ''}</div></div>
      <h3 style="margin-top:18px">¿Cuántas sesiones?</h3><div class="ese-n">${[1, 2, 3, 4, 5, 6].map(n => `<button type="button" data-n="${n}" aria-pressed="${n === l.length}">${n}</button>`).join('')}</div>
      <div class="ese-tira">${S.dias.map((d, i) => `<div class="${d.tipo}"><span><b>${D[i]}</b><small>${corta(d.fecha)}${d.tipo === 'e' && d.md ? ' · ' + d.md : ''}</small></span><select data-t="${i}" aria-label="${D[i]}">${[['l', 'Libre'], ['e', 'Entreno'], ['p', 'Partido']].map(([k, t]) => `<option value="${k}"${k === d.tipo ? ' selected' : ''}>${t}</option>`).join('')}</select><span class="ese-bar">${d.tipo === 'l' ? '' : `<i style="height:${d.tipo === 'p' ? 100 : Math.round(cargaDe(d) / max * 84)}%;--w:${d.tipo === 'p' ? 100 : Math.round(cargaDe(d) / max * 84)}%;background:${d.tipo === 'p' ? '#eab308' : FOCOS[d.foco].c}"></i>`}</span></div>`).join('')}</div><p class="t">Las barras comparan el esfuerzo previsto de cada día: minutos por esfuerzo (RPE).</p>
      <div class="q" style="margin-top:12px"><label style="grid-column:1/-1">¿Cómo juega el rival? (si quieres)<input data-s="rival" maxlength="110" value="${esc(S.rival)}" placeholder="Por ejemplo: bloque bajo y contraataque por la derecha"></label><label style="grid-column:1/-1">Material que tienes (si quieres)<input data-s="material" maxlength="180" value="${esc(S.material)}" placeholder="Por ejemplo: 2 porterías grandes, 4 pequeñas, conos y petos de 3 colores"></label></div></div>
      <h3 style="margin:20px 0 10px">Qué toca cada día</h3>${l.map(tarjeta).join('') || '<div class="c"><p>Elige al menos un día de entreno.</p></div>'}</div>
      <div><div class="c">${av(error)}<h3>${hechas().length ? `Faltan ${K.cuantos(falta.length, 'sesión', 'sesiones')}` : 'Las sesiones de la semana'}</h3><p>El planificador prepara cada sesión con sus tareas dibujadas, siguiendo este plan. Tú las revisas, cambias lo que quieras y las guardas.</p>${!falta.length && l.length ? '' : `${pend().length ? `<div class="av"><b>Falta elegir:</b>${pend().map(([d, k]) => `<br>${titulo(d)}: ${k.map(x => CAMPO[x]).join(', ')}`).join('')}</div>` : ''}<p class="ese-tot">${K.cuantos(falta.length, 'sesión', 'sesiones')} · ${K.cred(c)}</p>${coste() < suelta() ? `<p class="ese-pre">${coste()} por sesión en vez de ${suelta()}. Sesión a sesión serían ${suelta() * falta.length}: te ahorras ${(suelta() - coste()) * falta.length}.</p>` : `<p class="t">${K.saldo().costes.semana < suelta() ? `Con 2 sesiones o más, cada una cuesta ${K.saldo().costes.semana}.` : ''}</p>`}<p class="t">El plan no gasta. Las tareas se quedan en Mis ejercicios y volver a usarlas no cuesta nada.</p>${!falta.length ? '' : K.falta(c) ? `<p>Tienes ${K.cred(K.saldo().saldo)}.</p>${A.htmlComprar(K.saldo())}${K.falta(coste()) ? '' : `<button type="button" class="dos" data-x="ir">Preparar las que alcancen (${Math.floor(K.saldo().saldo / coste())})</button>`}` : `<button type="button" class="pri" data-x="ir">Preparar ${falta.length === 1 ? 'la sesión' : `las ${falta.length} sesiones`}</button>`}<p class="t" style="margin-top:10px">Tarda cerca de minuto y medio por sesión. Si alguna no sale, sus créditos se devuelven.</p>`}${hechas().length ? `<button type="button" class="${falta.length ? 'dos' : 'pri'}" data-x="ver">Ver las sesiones preparadas</button>` : ''}</div>
      <details class="c ese-f" style="margin-top:14px"><summary>En qué se basa el reparto</summary><p>En estudios con equipos de fútbol. Son una guía: tú conoces a tus jugadores y puedes cambiarlo todo.</p><ul>${FUENTES.map(([t, x, ...f]) => `<li><p><b>${t}.</b> ${x}</p>${f.map((y, i) => i % 2 ? '' : `<a href="https://doi.org/${f[i + 1]}" target="_blank" rel="noopener">${y}</a>`).filter(Boolean).join(' · ')}</li>`).join('')}</ul></details></div></div>`;
    const o = $('#ese-o'), temas = C.querySelectorAll('[data-tm]'), grs = C.querySelectorAll('[data-tg]'), cuenta = () => grs.forEach((g, i) => { const n = C.querySelectorAll(`[data-tl="${i}"] [aria-pressed=true]`).length; g.querySelector('i').textContent = n ? ` ${n}` : ''; }); cuenta(); grs.forEach((g, i) => g.onclick = () => { temaG = i; grs.forEach((x, k) => { x.setAttribute('aria-expanded', k === i); $(`[data-tl="${k}"]`).hidden = k !== i; }); }); temas.forEach(b => b.onclick = () => { const t = alternar(o.value, b.dataset.tm); if (t.length > 200) return A.avisa('Ya son muchos temas para una semana. Quita alguno.', 'warning'); o.value = t; o.oninput(); });
    o.oninput = () => { S.objetivo = o.value; temas.forEach(b => b.setAttribute('aria-pressed', tiene(o.value, b.dataset.tm))); cuenta(); calcular(); entrena().forEach(d => { const e = $(`[data-q="${d.fecha}"]`); if (e && !d.mio.que) e.value = d.que; }); guarda(); };
    C.querySelectorAll('[data-s]').forEach(e => { if (e.dataset.s === 'inicio') e.onchange = async () => { if (!e.value) return; await semana(lunes(e.value), true); if (v.vivo) plan(); }; else e.oninput = () => { S[e.dataset.s] = e.value; guarda(); if (e.dataset.s === 'nivel') plan(); if (e.dataset.s === 'sistema') { const y = v.el.scrollTop; plan(); v.el.scrollTop = y; $('#ese-si').focus({ preventScroll: true }); } }; });
    const co = $('[data-x=col]'); if (co) co.onclick = () => colocar(S.sistema);
    C.querySelectorAll('[data-te]').forEach(b => b.onclick = () => { S.tecnicos = b.dataset.te; S.dias.forEach(d => { d.tec = ''; d.org = {}; }); guarda(); const y = v.el.scrollTop; plan(); v.el.scrollTop = y; $(`[data-te="${S.tecnicos}"]`).focus({ preventScroll: true }); });
    C.querySelectorAll('[data-p]').forEach(e => e.onchange = () => { const antes = e.dataset.p === 'ant', x = e.value; S.partidos = S.partidos.filter(f => antes ? f >= S.inicio : f <= mas(S.inicio, 6)); if (x && (antes ? x < S.inicio : x > mas(S.inicio, 6))) S.partidos.push(x); guarda(); plan(); });
    C.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { elegirDias(+b.dataset.n); plan(); });
    C.querySelectorAll('[data-t]').forEach(e => e.onchange = () => { const d = S.dias[+e.dataset.t]; d.tipo = e.value; S.partidos = S.partidos.filter(f => f !== d.fecha); if (d.tipo === 'p') S.partidos.push(d.fecha); guarda(); plan(); });
    l.forEach(d => ligar(d)); const ir = $('[data-x=ir]'); if (ir) ir.onclick = () => { if (S.objetivo.trim().length < 8) { o.focus(); return A.avisa('Escribe qué quieres trabajar esta semana.', 'warning'); } const m = falta.find(d => faltaDe(d, S, todosJ().length).length); if (m) { const k = faltaDe(m, S, todosJ().length), z = $(`[data-dia="${m.fecha}"] [data-d="${k[0]}"]`); z.scrollIntoView({ block: 'center' }); z.focus({ preventScroll: true }); return A.avisa(`${titulo(m)}: elige ${k.map(x => CAMPO[x]).join(', ').replace(/, ([^,]*)$/, ' y $1')}. No se ha gastado nada.`, 'warning'); } const x = falta.find(d => !(d.jugadores >= 1 && d.min >= 20 && d.min <= 180)); if (x) return A.avisa(`Revisa los jugadores y los minutos del ${titulo(x).toLowerCase()}.`, 'warning'); preparar(); };
    const ve = $('[data-x=ver]'); if (ve) ve.onclick = () => lista();
  }
  // La plantilla en el campo, en los puestos de un sistema. Tocar un jugador y luego otro los cambia; tocar un puesto lo lleva allí
  function colocar(sis, cambios) {
    v.alVolver = null; const T = todosJ(), J = new Map(T.map(s => [pid(s), s])), H = Q.sistema(sis), F = T.map(s => ({ ...fichaDe(s), id: pid(s) })), L = Q.colocar(sis, F, cambios || puestos[sis]); let mano = null, tocado = !!cambios || !puestos[sis], fuera = () => tocado && puestos[sis];
    const boton = (id, k) => { const s = J.get(id), f = F.find(x => x.id === id); return `<button type="button" data-id="${esc(id)}" aria-pressed="${mano === id}"${k ? '' : ' class="ti"'}>${esc(f.nombre)}<small>${esc([f.cod, f.sec].filter(Boolean).join(' · '))}${E.lesionado(s) ? ' · lesión' : ''}</small></button>`; };
    const pinta = foco => {
      const lin = [...new Set(H.map(h => h.linea))].sort((a, b) => b - a);
      C.innerHTML = `<div class="c"><h3>Quién juega en cada puesto</h3><p>Está rellenado con el puesto de la ficha de cada jugador. Cambia lo que quieras: toca un jugador y después otro para cambiarlos, o el puesto al que lo quieres llevar. El primero de cada puesto es el titular.</p>
        <label for="ese-cs">Sistema</label><select id="ese-cs">${[...new Set([sis, ...misSistemas, ...SISTEMAS])].filter(x => Q.sistema(x)).map(x => `<option value="${esc(x)}"${x === sis ? ' selected' : ''}>${esc(x)}${puestos[x] ? ' (colocado)' : ''}</option>`).join('')}</select><p class="t" style="margin:6px 0 0">Cada sistema guarda sus propios puestos.</p></div>
        <div class="ese-cam">${lin.map(n => `<div>${H.map((h, i) => h.linea !== n ? '' : `<section><button type="button" class="pu" data-pu="${i}"${mano ? '' : ' disabled'}>${h.nombre}</button>${L[i].map((id, k) => boton(id, k)).join('') || '<p class="t">Sin jugador</p>'}</section>`).join('')}</div>`).join('')}</div>
        <div class="ese-ac" style="margin-top:14px"><button type="button" class="pri" data-x="gu">Guardar los puestos</button><button type="button" data-x="au">Volver a rellenar con las fichas</button><button type="button" data-x="vo">Volver al plan</button></div>`;
      $('#ese-cs').onchange = e => { const x = e.target.value; if (fuera() && !confirm('Hay cambios sin guardar en ' + sis + '. ¿Cambiar de sistema?')) { e.target.value = sis; return; } colocar(x); };
      C.querySelectorAll('[data-id]').forEach(b => b.onclick = () => { const id = b.dataset.id, en = x => { const i = L.findIndex(l => l.includes(x)); return [i, L[i].indexOf(x)]; }; if (mano && mano !== id) { const [a, b2] = en(mano), [c, d] = en(id); [L[a][b2], L[c][d]] = [L[c][d], L[a][b2]]; mano = null; tocado = true; } else mano = mano ? null : id; pinta(id); });
      C.querySelectorAll('[data-pu]').forEach(b => b.onclick = () => { const i = +b.dataset.pu, id = mano, o = L.find(l => l.includes(id)); if (o !== L[i]) { o.splice(o.indexOf(id), 1); L[i].push(id); tocado = true; } mano = null; pinta(id); });
      $('[data-x=au]').onclick = () => { const n = Q.colocar(sis, F); L.splice(0, L.length, ...n); mano = null; tocado = true; pinta(); };
      $('[data-x=vo]').onclick = () => { if (fuera() && !confirm('Hay cambios sin guardar. ¿Volver al plan?')) return; plan(); v.el.scrollTop = 0; };
      $('[data-x=gu]').onclick = async e => { e.target.disabled = true; const bien = await guardarPuestos(sis, L.map(l => l.slice())); if (!v.vivo) return; S.sistema = sis; guarda(); A.avisa(bien ? `Puestos guardados en ${sis}` : 'Guardado solo en este navegador: tu cuenta no puede cambiar los datos del club.', bien ? 'success' : 'warning'); plan(); v.el.scrollTop = 0; };
      if (foco) { const z = $(`[data-id="${CSS_(foco)}"]`); if (z) z.focus({ preventScroll: true }); }
    }; const y = v.el.scrollTop; pinta(); v.el.scrollTop = cambios ? y : 0;
  }
  function tarjeta(d) {
    const f = FOCOS[d.foco], g = E.plantilla(), m2 = ESPACIOS[d.espacio] ? Math.round(ESPACIOS[d.espacio][2] / Math.max(1, d.jugadores)) : 0, fa = d.ses ? [] : faltaDe(d, S, g.length), ob = k => (fa.includes(k) ? ' class="fal"' : ''), va = k => (fa.includes(k) ? '<option value="" selected>Elige…</option>' : ''), otros = !d.ses && !fa.length && entrena().some(x => !x.ses && faltaDe(x, S, g.length).length), te = d.tec || S.tecnicos, nu = (k, t, a, b, s) => `<label>${t}<input type="number" min="${a}" max="${b}" step="${s || 1}" data-d="${k}" value="${d[k]}"></label>`;
    return `<section class="ese-dia" data-dia="${d.fecha}" style="border-color:${f.c}"><header><h3>${titulo(d)}</h3><span class="ese-md">${d.md || ''}</span>${chapa(d)}</header><p class="t">${lejos(d)}. ${porque(d)}${d.sprint ? ' Se añaden unas carreras al máximo, porque esta semana no hay otro día para ellas.' : ''}</p>${d.ses ? `<div class="av" style="background:#14321f;color:#bbf7d0">Sesión preparada: «${esc(d.ses.nombre)}». Si cambias algo aquí, las tareas no se modifican solas; los equipos sí.</div>` : ''}
      <div class="q"><label>Qué se trabaja<select data-d="foco">${Object.entries(FOCOS).map(([k, x]) => `<option value="${k}"${k === d.foco ? ' selected' : ''}>${x.n}</option>`).join('')}</select></label><label${ob('espacio')}>Espacio<select data-d="espacio">${va('espacio')}${Object.entries(ESPACIOS).map(([k, x]) => `<option value="${k}"${k === d.espacio ? ' selected' : ''}>${x[0]}</option>`).join('')}</select></label><label${ob('tec')}>Entrenadores<select data-d="tec">${va('tec')}${[1, 2, 3].map(n => `<option value="${n}"${n === +te ? ' selected' : ''}>${n === 3 ? '3 o más' : n}</option>`).join('')}</select></label>${g.length ? `<label${ob('eqs')}>Equipos<select data-d="eqs">${va('eqs')}${Object.entries(EQUIPOS).map(([k, t]) => `<option value="${k}"${k === d.eqs ? ' selected' : ''}>${t}</option>`).join('')}</select></label>` : ''}${nu('min', 'Minutos', 20, 180)}${nu('rpe', 'Esfuerzo (RPE)', 1, 10, .5)}${g.length ? '' : nu('jugadores', 'Jugadores', 1, 40) + nu('porteros', 'Porteros', 0, 6)}<label>Hora<input type="time" data-d="hora" value="${esc(d.hora)}"></label></div>
      ${otros ? `<button type="button" class="ese-ig" data-ig="${d.fecha}">Poner este espacio, entrenadores y equipos en los días que faltan</button>` : ''}${tecnicos(d, S) > 1 ? `<p class="ese-md" style="margin:0 0 6px">¿Todos juntos o en grupos?</p><div class="q">${huecosDe(d).map(([k, t]) => `<label>${t}<select data-o="${k}">${[['', 'Según la tarea'], ['1', 'Todos juntos'], ['2', 'En 2 grupos'], ...(tecnicos(d, S) > 2 ? [['3', 'En 3 grupos']] : [])].map(([x, y]) => `<option value="${x}"${x === String((d.org || {})[k] || '') ? ' selected' : ''}>${y}</option>`).join('')}</select></label>`).join('')}</div>` : ''}
      <label>Contenido del día<textarea rows="2" maxlength="240" data-q="${d.fecha}">${esc(d.que)}</textarea></label><p class="t" style="margin-top:8px"><b style="color:#fff">${quien(d)}</b> · ${m2 ? `${m2} m² por jugador si usas todo el espacio` : 'Elige el espacio'} · Parámetros: ${f.trabaja.toLowerCase()}</p>${avisos(d, entrena()).map(x => `<div class="av">${x}</div>`).join('')}
      ${g.length ? `<details${d.abre ? ' open' : ''}><summary>Elegir jugadores</summary>${g.map((x, i) => `<p class="eis-g">${esc(x.nombre)}</p><div class="eis-j">${x.jugadores.map(s => `<button type="button" data-j="${esc(s.id)}" aria-pressed="${vanDe(d).has(String(s.id))}">${esc(s.players && s.players.name || 'Sin nombre')}${E.lesionado(s) ? '<small>lesión</small>' : ''}</button>`).join('')}</div>`).join('')}</details>` : ''}</section>`;
  }
  const todosJ = () => E.plantilla().flatMap(g => g.jugadores), vanDe = d => new Set(d.van || todosJ().filter(s => !E.lesionado(s)).map(s => String(s.id)));
  function ligar(d) {
    const s = $(`[data-dia="${d.fecha}"]`), k = (dia(d.fecha).getDay() + 6) % 7, hab = (n, x) => { S.costumbre[k] = { ...(S.costumbre[k] || {}), [n]: x }; S.costumbre.x = { ...(S.costumbre.x || {}), [n]: x }; delete S.costumbre.x.min; };
    s.querySelectorAll('[data-d]').forEach(e => e.onchange = () => { const n = e.dataset.d, x = e.type === 'number' ? Math.min(+e.max, Math.max(+e.min, +e.value || 0)) : e.value; d[n] = x; if (['foco', 'min', 'rpe'].includes(n)) d.mio[n] = true; if (n === 'tec') d.org = {}; if (n === 'eqs' && d.ses) d.ses.tareas.forEach(q => equiposDe(d, q)); if (n === 'foco') { delete d.mio.rpe; delete d.mio.que; } if (['min', 'hora', 'jugadores', 'porteros'].includes(n)) hab(n, x); guarda(); const y = v.el.scrollTop; plan(); v.el.scrollTop = y; const z = $(`[data-dia="${d.fecha}"] [data-d="${n}"]`); if (z) z.focus({ preventScroll: true }); });
    const ig = s.querySelector('[data-ig]'); if (ig) ig.onclick = () => { entrena().forEach(x => { if (x.ses) return; const m = faltaDe(x, S, todosJ().length); if (m.includes('espacio')) x.espacio = d.espacio; if (m.includes('tec')) x.tec = d.tec || S.tecnicos; if (m.includes('eqs')) x.eqs = d.eqs; }); guarda(); const y = v.el.scrollTop; plan(); v.el.scrollTop = y; };
    s.querySelectorAll('[data-o]').forEach(e => e.onchange = () => { d.org = { ...d.org, [e.dataset.o]: e.value }; guarda(); });
    const q = s.querySelector('[data-q]'); q.oninput = () => { d.que = q.value; d.mio.que = !!q.value.trim(); guarda(); };
    const de = s.querySelector('details'); if (de) de.ontoggle = () => d.abre = de.open;
    s.querySelectorAll('[data-j]').forEach(b => b.onclick = () => { const w = vanDe(d), id = b.dataset.j; if (!w.delete(id)) w.add(id); d.van = [...w]; const e = todosJ().filter(x => w.has(String(x.id))); d.porteros = e.filter(x => x._posCode === 'POR').length; d.jugadores = e.length - d.porteros; guarda(); const y = v.el.scrollTop; plan(); v.el.scrollTop = y; const z = $(`[data-dia="${d.fecha}"] [data-j="${CSS_(id)}"]`); if (z) z.focus({ preventScroll: true }); });
  }
  const CSS_ = x => (window.CSS && window.CSS.escape ? window.CSS.escape(x) : x);

  // Una petición por día. Cada una se cobra sola y, si se corta, se recoge después sin volver a pagarla
  async function preparar() {
    const l = entrena(), previas = (await E.hechasAntes(S.inicio)).tareas; if (!v.vivo) return; const ya = [];
    const sigue = () => {
      const d = l.find(x => !x.ses); if (!d) return lista(); if (!d.pet && K.falta(coste())) return hechas().length ? lista() : plan(); const i = l.indexOf(d) + 1;
      const x = { jugadores: d.jugadores, porteros: d.porteros, puestos: porPuestos(d), minutos: d.min, dia: d.md, edad: NIVELES[S.nivel], rpe: d.rpe, medios: `${ESPACIOS[d.espacio][1]}${S.material ? '. ' + S.material : ''}`.slice(0, 300).replace(/[.\s]+$/, ''), partes: partesDe(d) };
      if (!d.pet) { d.pet = { peticion: crypto.randomUUID(), objetivo: objetivoDe(d, S, i, l.length, hechas().flatMap(q => q.ses.tareas.map(t => t.tarea.titulo)).concat(previas), ya), datos: x }; guarda(); }
      const cuerpo = { accion: 'sesion', semana: l.length, ...d.pet };
      K.trabajar(v, cuerpo, `Preparando el ${titulo(d).toLowerCase()} (${i} de ${l.length})`, r => { d.ses = r.sesion; d.datos = d.pet.datos; d.guardar = true; d.solo = tecnicos(d, S) === 1; d.ses.tareas.forEach(q => equiposDe(d, q)); delete d.pet; guarda(); sigue(); }, e => { if (!['corte', 'en_curso'].includes(cuerpo.fallo)) delete d.pet; guarda(); hechas().length ? lista(e) : plan(e); }, `${FOCOS[d.foco].n}. Tarda cerca de minuto y medio por sesión; las que ya están hechas se quedan guardadas.`);
    }; sigue();
  }
  const porPuestos = d => { const w = vanDe(d); return E.plantilla().map(g => { const n = g.jugadores.filter(s => w.has(String(s.id))).length; return n && g.nombre.toLowerCase() + ' ' + n; }).filter(Boolean).join(', '); };
  const dura = s => s.tareas.reduce((a, q) => a + K.total(q.tarea), 0) + E.PAUSA * (s.tareas.length - 1);

  async function lista(error) {
    v.alVolver = () => lista(); const l = entrena(), h = hechas(); let existe = {};
    const pinta = () => {
      C.innerHTML = `<div class="g"><div>${l.map(d => d.ses ? `<section class="ese-dia" data-dia="${d.fecha}" style="border-color:${FOCOS[d.foco].c}"><header><h3>${titulo(d)} · ${esc(d.ses.nombre)}</h3><span class="ese-md">${d.md || ''}</span>${chapa(d)}</header><p>${esc(d.ses.objetivo)}</p><p class="t">${dura(d.ses)} min · ${quien(d)} · RPE ${String(d.rpe).replace('.', ',')} · ${ESPACIOS[d.espacio][0]}</p><div class="ese-t">${d.ses.tareas.map(q => `<div>${K.svg(q.tarea)}<small>${esc(q.tarea.titulo)}</small><i class="${q.grupos > 1 ? 'v' : ''}">${modo(q)}</i></div>`).join('')}</div>${d.solo && d.ses.tareas.some(q => q.grupos > 1) ? '<div class="av">Dijiste que estás solo y alguna tarea ha salido partida en grupos. Entra en ella y pide «con todo el grupo junto».</div>' : ''}${existe[d.fecha] && !d.guardada ? `<div class="av">Ese día ya tienes guardada «${esc(existe[d.fecha])}». Si marcas esta, tendrás las dos.</div>` : ''}<div class="ese-ac"><button type="button" data-v="${d.fecha}">Ver las tareas y los equipos</button>${d.guardada ? '<b style="color:#86efac">Guardada en tu planificador</b>' : `<label><input type="checkbox" data-g="${d.fecha}"${d.guardar ? ' checked' : ''}> Guardar esta sesión</label>`}</div></section>` : `<section class="ese-dia" style="border-color:#475569"><header><h3>${titulo(d)}</h3>${chapa(d)}</header><p class="t" style="margin:0">Todavía sin preparar.</p></section>`).join('')}</div>
        <div class="c">${av(error)}${faltan().length ? `<button type="button" class="pri" data-x="sigue">Seguir con ${faltan().length === 1 ? 'la que falta' : `las ${faltan().length} que faltan`} (${K.cred(coste() * faltan().length)})</button><p class="t" style="margin:8px 0 14px">Solo se cobra lo que se prepare.</p>` : ''}${h.some(d => !d.guardada) ? '<button type="button" class="ok" data-x="guardar">Guardar la semana</button><p class="t" style="margin:8px 0 0">No gasta créditos. Cada sesión se guarda en su día, con sus jugadores, y las tareas quedan en Mis ejercicios.</p>' : '<h3>Semana guardada</h3><p>La tienes en «Mis Sesiones» y en el calendario.</p>'}<hr><button type="button" class="dos" data-x="plan">Volver al plan</button><button type="button" class="dos" data-x="nueva">Preparar otra semana</button></div></div>`;
      C.querySelectorAll('[data-g]').forEach(e => e.onchange = () => { l.find(d => d.fecha === e.dataset.g).guardar = e.checked; guarda(); });
      C.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { const d = l.find(x => x.fecha === b.dataset.v); v.cerrar(); E.abrir({ titulo: titulo(d), ses: d.ses, datos: d.datos, F: { rpe: d.rpe, md: d.md, fecha: d.fecha }, guarda: guarda, equipos: (q, caja) => panelEquipos(d, q, caja), volver: () => abrir('lista'), ctx: `Tarea de una sesión con este objetivo: ${d.que}. Foco del día: ${pide(d)}. Jugadores de campo: ${d.datos.jugadores}. Porteros: ${d.datos.porteros}.${d.md ? ` Día: ${d.md}.` : ''} Espacio: ${d.datos.medios}` }); });
      const s = $('[data-x=sigue]'); if (s) s.onclick = () => K.falta(coste()) && !faltan().some(d => d.pet) ? plan() : preparar(); const g = $('[data-x=guardar]'); if (g) g.onclick = () => guardarTodo(g); $('[data-x=plan]').onclick = () => plan();
      $('[data-x=nueva]').onclick = async e => { if (h.some(d => !d.guardada) && !e.currentTarget.dataset.si) { e.currentTarget.dataset.si = 1; e.currentTarget.textContent = 'Se perderán las que no has guardado. Pulsa otra vez'; return; } await semana(mas(S.inicio, 7)); if (v.vivo) plan(); };
    }; pinta(); v.el.scrollTop = 0;
    try { const { data } = await supabaseClient.from('training_sessions').select('session_date, name, team_id').eq('club_id', clubId).in('session_date', h.map(d => d.fecha)); const t = equipo(); (data || []).filter(x => !t || !x.team_id || x.team_id === t).forEach(x => existe[x.session_date] = x.name); if (v.vivo && Object.keys(existe).length && C.querySelector('[data-v]')) { h.forEach(d => { if (existe[d.fecha] && !d.guardada && !d.mirado) { d.guardar = false; d.mirado = true; } }); pinta(); } } catch (e) { /* sin conexión: se guarda igual */ }
  }

  async function guardarTodo(b) {
    const l = hechas().filter(d => d.guardar && !d.guardada); if (!l.length) return A.avisa('Marca al menos una sesión.', 'warning');
    b.disabled = true; let n = 0;
    try {
      for (const d of l) {
        b.textContent = `Guardando ${++n} de ${l.length}…`; const s = d.ses, w = vanDe(d), js = todosJ().filter(x => w.has(String(x.id))), bl = { calentamiento: [], principal: [], enfriamiento: [] }; s.tareas.forEach(q => equiposDe(d, q)); (await E.aBloques(s, guarda)).forEach(([k, e]) => bl[k].push(e));
        const fila = { club_id: clubId, season_id: seasonId, team_id: equipo(), name: s.nombre.trim() || FOCOS[d.foco].n, session_date: d.fecha, session_time: d.hora || null, microciclo: S.micro || null, match_day: d.md || null, num_players: js.length || d.jugadores + d.porteros, team_category: null, objective: s.objetivo || null, materials: s.material.join(', ') || null, notes: [`Foco del día: ${FOCOS[d.foco].n}. ${FOCOS[d.foco].trabaja}.`].concat(s.notas, s.si_faltan ? 'Si faltan jugadores: ' + s.si_faltan : []).join('\n'), rpe: d.rpe, warm_up: bl.calentamiento, main_part: bl.principal, cool_down: bl.enfriamiento, pre_field_work: [], post_field_work: [], gk_work: [], players: js.map(x => ({ id: x.id, player_id: x.player_id, name: x.players && x.players.name || '', shirt_number: x.shirt_number, position: x.players && x.players.position || null, gps: null })), fase: null };
        const { data, error } = await supabaseClient.from('training_sessions').insert(fila).select('id').single(); if (error) throw error; d.guardada = data.id; guarda();
        if (js.length) { const a = await supabaseClient.from('asistencia_sesiones').insert(js.map(x => ({ sesion_id: data.id, jugador_id: x.player_id, asistio: true, motivo_ausencia: null, peso: null, wellness: null, estado_muscular: null, notas: null }))); if (a.error) console.warn('[semana] asistencia', a.error.message); }
      }
      A.avisa(l.length === 1 ? 'Sesión guardada.' : `${l.length} sesiones guardadas.`, 'success'); if (v.vivo) lista();
    } catch (e) { if (v.vivo) lista('No se ha podido guardar todo: ' + esc(e && e.message || e) + '. Lo que falta sigue aquí.'); }
  }
  ver === 'lista' && hechas().length || !ver && hechas().some(d => !d.guardada) ? lista() : plan();
}

function poner() {
  const c = document.getElementById('eis-entrada'); if (!c || c.querySelector('.ese-b')) return; estilos();
  const b = document.createElement('button'); b.type = 'button'; b.className = 'ese-b'; b.textContent = 'Preparar la semana'; b.onclick = () => abrir(); c.appendChild(b);
}
window.ejSemanaIA = { visible: VISIBLE, abrir, distancias, repartir, proponer, objetivoDe, partesDe, organiza, avisos, FOCOS, ESPACIOS, NIVELES };
const init = () => { if (VISIBLE && A.activo()) poner(); };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
