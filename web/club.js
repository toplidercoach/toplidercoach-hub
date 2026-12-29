/* Modo Club: qué ve cada despacho cuando pasa algo en el club */
(function () {
const { t } = window.web, botones = [...document.querySelectorAll('[data-flujo]')], casas = [...document.querySelectorAll('[data-despacho]')];
// o: quien lo hace · r: quien lo recibe · n: quien no lo ve
const GUION = {
  lesion: { 'Médico': ['o', 'Registra la lesión'], 'Entrenador': ['r', 'Cambia su semáforo: sabe quién está disponible, no por qué'], 'Fisioterapeuta': ['r', 'Recibe el aviso'], 'Cuotas y Económico': ['n', 'No ve las lesiones'] },
  cuota: { 'Cuotas y Económico': ['o', 'Cobra la cuota y entra en la contabilidad'], 'Control RFEF': ['r', 'Queda registrada'], 'Fisioterapeuta': ['n', 'No ve las cuotas'] }
};
const COLOR = { o: ['#F4E84A', '#12301B'], r: ['#FFFFFF', '#12301B'], n: ['transparent', '#FFFFFF'] };
let F = 'lesion';
function pinta() {
  botones.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.flujo === F)));
  casas.forEach(c => { const g = GUION[F][c.dataset.despacho] || ['n', ''], [fondo, tinta] = COLOR[g[0]]; c.style.background = fondo; c.style.color = tinta; c.lastElementChild.textContent = t(g[1]); });
}
botones.forEach(b => b.addEventListener('click', () => { F = b.dataset.flujo; pinta(); }));
window.web.repintar.push(pinta);
window.web.empieza();
})();
