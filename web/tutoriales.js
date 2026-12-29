/* Página de tutoriales. El vídeo de YouTube no se carga hasta que se pulsa, y va por youtube-nocookie */
(function () {
const { t, archivo } = window.web;
// Grupo, nombre corto, título, duración, frase, portada y código de YouTube
const T = [
  ["Empieza aquí", "Primeros pasos", "Primeros pasos: configura tu equipo en 6 pasos", "2:01", "Tu primer día en el planificador: equipo, jugadores, primera sesión, PDF, partido y asistencia.", "media/tutorial-01.jpg", "SQiXP1VyFzY"],
  ["Empieza aquí", "Mi club", "Mi Club: tu plantilla, tus temporadas y tu equipación", "1:07", "El escudo, las temporadas, la plantilla y la equipación con la que tus jugadores salen en la pizarra.", "media/tutorial-02.jpg", "GoJ6cIZCsZE"],
  ["Planificador", "Crear una sesión", "Cómo crear una sesión de entrenamiento en 5 pasos", "1:03", "Los datos, las tareas, los tiempos, el orden y los equipos, y guardar.", "media/tutorial-03.jpg", "zlaAWD_2AQQ"],
  ["Planificador", "Mis sesiones", "Mis Sesiones: encuentra, imprime y comparte tus entrenamientos", "1:16", "Todos tus entrenamientos en un solo sitio: los buscas por fecha, los cambias, los imprimes o los mandas por WhatsApp.", "media/tutorial-04.jpg", "pqVylu7_xxg"],
  ["Planificador", "Calendario", "Calendario: toda tu temporada de un vistazo", "1:01", "Entrenamientos, partidos y resultados en un mes, y la semana lista para mandar a tus jugadores.", "media/tutorial-05.jpg", "wuxzHJHRNA0"],
  ["Planificador", "Wellness y RPE", "Wellness y RPE: que tus jugadores lo manden desde el móvil", "1:04", "Mandas dos enlaces una vez y los datos llegan solos, antes y después de entrenar.", "media/tutorial-06.jpg", "K22ngfQGJbY"],
  ["Planificador", "Pasar lista", "Cómo pasar lista en un momento", "1:00", "Quién ha venido, los minutos reales y el motivo de cada ausencia.", "media/tutorial-07.jpg", "tS1kmm9vA3c"],
  ["Planificador", "Control de cargas", "Control de cargas: quién va pasado y quién va corto", "1:06", "El semáforo de cada jugador, calculado solo a partir del esfuerzo y los minutos.", "media/tutorial-08.jpg", "ooYLNopdudM"],
  ["Planificador", "Comparador", "Comparador: ¿habéis corrido más o menos que la semana pasada?", "1:08", "Una semana frente a otra, para ver si subes o bajas la carga.", "media/tutorial-09.jpg", "dort2XFxQtY"],
  ["Planificador", "Periodización", "Cómo periodizar la temporada en 7 pasos", "1:49", "De la temporada completa a la semana, paso a paso.", "media/tutorial-10.jpg", "sSy-5VuSy5s"],
  ["Planificador", "Modelo de juego", "Tu modelo de juego, del papel al campo", "1:10", "Tus principios ordenados por momentos del juego y unidos a tus ejercicios.", "media/tutorial-11.jpg", "wkY3OY_yTA8"],
  ["Pizarra", "Pizarra 1: los jugadores", "Pizarra 1: coloca a tus jugadores", "1:09", "Formación, tu plantilla, cómo se ven las fichas y el equipo rival.", "media/tutorial-12.jpg", "dJn9FTHyv2s"],
  ["Pizarra", "Pizarra 2: el ejercicio", "Pizarra 2: dibuja un ejercicio completo", "1:05", "Un ejercicio dibujado de principio a fin, con los metros cuadrados por jugador.", "https://i.ytimg.com/vi/lJT0J3rY0FQ/hqdefault.jpg", "lJT0J3rY0FQ"],
  ["Pizarra", "Pizarra 3: animación y vídeo", "Pizarra 3: anima la jugada y sácala en vídeo", "1:01", "Un fotograma por cada momento de la jugada, y el vídeo listo para la charla, WhatsApp o redes.", "media/tutorial-14.jpg", "3Agr0lwYbik"],
  ["Pizarra", "Pizarra 4: la ficha", "Pizarra 4: la ficha del ejercicio", "1:10", "Convierte el dibujo en un ejercicio con su ficha, listo para guardar, buscar e imprimir.", "media/tutorial-15.jpg", "jb_57SQ1xeI"],
  ["Pizarra", "Pizarra 5: Banco y Comunidad", "Pizarra 5: tu banco de ejercicios y la Comunidad", "1:07", "Dónde viven tus ejercicios, cómo encontrarlos y cómo compartirlos con otros entrenadores.", "media/tutorial-16.jpg", "Qi1EmTXUMC4"],
  ["Pizarra", "Pizarra 6: proyectos", "Pizarra 6: proyectos, charla y montaje de campo", "1:13", "Varias pizarras encadenadas, la charla a pantalla completa y el montaje de campo de la sesión.", "media/tutorial-17.jpg", "6Pd_-zi0E1s"],
  ["Pizarra", "Pizarra de vestuario", "Pizarra de vestuario: explica tu charla con el dedo", "1:08", "La pizarra blanca de siempre: fichas que mueves con el dedo, rotuladores y la jugada que se mueve sola.", "media/tutorial-18.jpg", "ZZyABGPCjfE"],
  ["Gestión de Competición", "Partidos", "Partidos: de la convocatoria al resultado", "1:12", "Crear el partido, convocar, alinear y apuntar el resultado.", "media/tutorial-19.jpg", "-EJm-jJuPGo"],
  ["Gestión de Competición", "Rivales", "Rivales: guarda la plantilla de cada equipo", "0:56", "La plantilla de cada rival, creada una vez y lista para importar en tu plan de partido.", "media/tutorial-20.jpg", "QvrVWNDZ05A"],
  ["Gestión de Competición", "Análisis de Rivales", "Análisis de rivales: el dossier de cada equipo", "1:08", "Scouting, alineación, partidos observados, fases del juego y balón parado, en un PDF.", "media/tutorial-21.jpg", "q5UPuBJFMAk"],
  ["Gestión de Competición", "Plan de Partido 1", "Plan de partido 1: conoce al rival", "1:09", "Cómo estudiar al rival: scouting, alineación prevista, jugadores y fases del juego.", "media/tutorial-22.jpg", "0_n3n7Z_MhU"],
  ["Gestión de Competición", "Plan de Partido 2", "Plan de partido 2: tu plan frente al rival", "1:02", "Tu sistema, tu ataque y tu defensa, cara a cara con lo que hace el rival.", "media/tutorial-23.jpg", "crtN_olc-xg"],
  ["Gestión de Competición", "Plan de Partido 3", "Plan de partido 3: el balón parado", "1:08", "Tus jugadas de estrategia: papeles, marcas, resumen por jugador y PDF.", "media/tutorial-24.jpg", "QtBMVfY-Q_0"],
  ["Gestión de Competición", "Plan de Partido 4", "Plan de partido 4: la semana, la charla y el dossier", "1:07", "La semana del partido, la charla a pantalla completa y el dossier en PDF.", "media/tutorial-25.jpg", "UBWwhaA1aPs"],
  ["Gestión de Competición", "Estadísticas", "Estadísticas: cómo va tu equipo y cada jugador", "1:06", "Minutos, goles, tarjetas y resultados, del equipo y de cada jugador.", "media/tutorial-26.jpg", "av9ewD5Qniw"],
  ["Gestión de Competición", "Análisis postpartido", "Análisis postpartido: lo que viste, por escrito", "0:55", "Sistemas, cambios, puntos fuertes y lo que hay que mejorar, guardado con cada partido.", "media/tutorial-27.jpg", "FE-jXWcZkQA"],
  ["GPS y preparación física", "GPS 1: importar una sesión", "GPS 1: importa una sesión", "1:18", "Subes el archivo de tu dispositivo y tienes los datos de todos tus jugadores en un momento.", "media/tutorial-28.jpg", "Qa29kPxhPkA"],
  ["GPS y preparación física", "GPS 2: leer la sesión", "GPS 2: aprende a leer la sesión", "1:14", "Qué te dicen la tabla, los avisos, las gráficas y los informes de cada entrenamiento.", "media/tutorial-29.jpg", "2COqaMzRs4A"],
  ["GPS y preparación física", "GPS 3: las tareas", "GPS 3: cuánta carga da cada tarea", "1:19", "Cada ejercicio medido por separado, para saber qué carga da cada tarea y no solo la sesión entera.", "media/tutorial-30.jpg", "lCpkgB5v7bQ"],
  ["GPS y preparación física", "GPS 4: planificar con datos", "GPS 4: planifica tu sesión con datos", "1:21", "Montas la sesión sabiendo qué carga va a dar antes de pisar el campo.", "media/tutorial-31.jpg", "XhfM3K5nGxY"],
  ["GPS y preparación física", "GPS 5: pendientes y perfil", "GPS 5: pendientes y perfil de partido", "1:25", "Qué datos te faltan por subir y qué le exige la competición a cada jugador.", "media/tutorial-32.jpg", "3ZsXWIoQEKY"],
  ["GPS y preparación física", "GPS 6: la ficha del jugador", "GPS 6: la ficha física del jugador", "1:15", "Las pruebas físicas, el GPS y el informe individual de cada jugador, juntos en su ficha.", "media/tutorial-33.jpg", "_ksYPoXDxUc"],
  ["GPS y preparación física", "GPS 7: la antropometría", "GPS 7: la antropometría de tu equipo", "1:10", "Las medidas de todo el equipo, su evolución durante la temporada y los informes en PDF.", "media/tutorial-34.jpg", "49aLuTWDjRE"],
  ["GPS y preparación física", "Informes GPS 1: el diario", "Informes GPS 1: el informe diario", "1:29", "Si hoy se ha hecho lo que tocaba: el equipo y cada jugador, tarea a tarea.", "media/tutorial-35.jpg", "OkDcYezbolU"],
  ["GPS y preparación física", "Informes GPS 2: el microciclo", "Informes GPS 2: el informe de microciclo", "1:28", "Cuánto habéis cargado esta semana, y a quién, desde un partido hasta la víspera del siguiente.", "media/tutorial-36.jpg", "gkbKAfQNd9E"],
  ["GPS y preparación física", "Informes GPS 3: los objetivos", "Informes GPS 3: los objetivos de la semana", "1:30", "La carga de cada día, fijada como un porcentaje de vuestro partido.", "media/tutorial-37.jpg", "jlT7Ae28rLo"],
  ["GPS y preparación física", "Informes GPS 4: el balance", "Informes GPS 4: el balance por jugador", "1:21", "Quién ha hecho lo que tocaba, quién se queda corto y quién se pasa.", "media/tutorial-38.jpg", "6mpCzTyyXwA"],
  ["Cuerpo técnico y documentos", "Johan, Valeri y Arrigo", "Tu Cuerpo Técnico: tres ayudantes con IA para entrenadores", "1:08", "Qué puedes preguntar a cada uno: Johan prepara sesiones, Valeri analiza los números y Arrigo habla de táctica.", "media/tutorial-39.jpg", "RrDfZGBBwsM"],
  ["Cuerpo técnico y documentos", "Documentos", "Documentos: la carpeta de tu club, ordenada y con permisos", "1:08", "Subir documentos, decidir quién los ve y mantener la carpeta del club en orden.", "media/tutorial-40.jpg", "6xnmfA5z6uo"],
  ["Asistente IA", "Créditos", "Los créditos, explicados en un minuto", "1:07", "Dónde ver tu saldo, cuánto cuesta cada cosa y cómo revisar en qué los has usado.", "media/tutorial-45.jpg", "jYl18c7ZuAI"],
  ["Asistente IA", "Diseñar tarea", "Diseñar tarea: crea tus ejercicios de fútbol con IA", "1:16", "Escribes qué quieres entrenar, eliges una de tres propuestas dibujadas y la llevas a tu sesión.", "media/tutorial-41.jpg", "g4MdT_toBx4"],
  ["Asistente IA", "Preparar sesión completa", "Prepara una sesión de fútbol completa con IA y revísala tú", "1:17", "Dices qué quieres trabajar y quién entrena, y tienes la sesión entera para revisarla y cambiarla.", "media/tutorial-42.jpg", "AVI741SI4rc"],
  ["Asistente IA", "Informe del rival", "Informe del rival a partir de sus actas, con IA", "1:18", "Metes sus actas y ves en qué minutos marca y encaja, los cambios que repite y las claves para prepararlo.", "media/tutorial-43.jpg", "6hGMeuA-yic"],
  ["Asistente IA", "Informe de tu partido", "El informe de tu partido con GPS, acta y estadísticas", "1:20", "Resumen, once y cambios, datos de cada jugador, fases del partido y propuesta para la semana.", "media/tutorial-44.jpg", "SQMEl4Ztlg0"],
  ["Asistente IA", "Informe de tu jugador", "El informe GPS de tu jugador, en cinco pasos", "1:16", "Sus datos, su puesto en el equipo, cómo fue su partido y qué trabajar esta semana.", "media/tutorial-46.jpg", "SuJRjCVuI8c"]
];
const $ = s => document.querySelector('[data-visor] ' + s), filas = [...document.querySelectorAll('[data-tut]')];
const visor = document.querySelector('[data-visor]'), portada = $('.pantalla'), foto = $('img');
let S = 0, marco = null;
function pinta() {
  const x = T[S], sig = (S + 1) % T.length;
  filas.forEach((b, i) => { b.classList.toggle('on', i === S); b.setAttribute('aria-pressed', String(i === S)); });
  if (!marco && foto.getAttribute('src') !== archivo(x[5])) foto.src = archivo(x[5]);
  portada.setAttribute('aria-label', t('Ver el vídeo:') + ' ' + t(x[2]));
  $('h2').textContent = t(x[2]); $('[data-dur]').textContent = x[3]; $('[data-frase]').textContent = t(x[4]);
  $('[data-yt]').textContent = t('Ver en YouTube'); $('[data-yt]').href = 'https://youtu.be/' + x[6];
  $('[data-sig]').textContent = t('Siguiente:') + ' ' + t(T[sig][1]);
}
function elige(i, subir) {
  S = i;
  if (marco) { marco.replaceWith(portada); marco = null; }
  pinta();
  if (subir && matchMedia('(max-width: 900px)').matches) visor.scrollIntoView({ block: 'start', behavior: web.quieto.matches ? 'auto' : 'smooth' });
}
portada.addEventListener('click', () => {
  const f = document.createElement('iframe');
  f.src = `https://www.youtube-nocookie.com/embed/${T[S][6]}?autoplay=1&rel=0`; f.title = t(T[S][2]);
  f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin';
  marco = document.createElement('div'); marco.className = 'pantalla'; marco.append(f); portada.replaceWith(marco); f.focus();
});
filas.forEach((b, i) => b.addEventListener('click', () => elige(i, true)));
$('[data-sig]').addEventListener('click', () => elige((S + 1) % T.length));
web.repintar.push(pinta);
web.datos = { T };
window.web.empieza();
})();
