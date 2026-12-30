// Recibe los avisos de guia-iphone.js y hace cada foto de la pantalla del simulador. Uso: node fotos-iphone.mjs <simulador|prueba> <carpeta>
import http from 'node:http'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const [, , SIM, DIR] = process.argv; fs.mkdirSync(DIR, { recursive: true });
const nota = t => { console.log(t); fs.appendFileSync(DIR + '/notas.txt', t + '\n'); };
const hacer = n => SIM === 'prueba' ? nota('(foto ' + n + ')') : execFileSync('xcrun', ['simctl', 'io', SIM, 'screenshot', '--type=png', `${DIR}/${n}.png`], { stdio: 'ignore', timeout: 60000 });
const tope = setTimeout(() => { nota('Se acabó el tiempo'); try { hacer('99-final'); } catch (e) { nota(e.message); } process.exit(0); }, 6 * 60000);
http.createServer((q, s) => {
  let c = ''; q.on('data', d => c += d); q.on('end', () => {
    const [, que, n] = q.url.split('/');
    try { if (que === 'foto') hacer(n.replace(/[^\w-]/g, '')); else if (que === 'nota') nota(c.slice(0, 600)); } catch (e) { nota('Sin foto ' + n + ': ' + e.message); }
    s.writeHead(200, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' }); s.end('ok');
    if (que === 'fin') { nota('Recorrido completo'); clearTimeout(tope); setTimeout(() => process.exit(0), 500); }
  });
}).listen(8123, '127.0.0.1');
if (SIM !== 'prueba') setTimeout(() => { try { hacer('00-arranque'); } catch (e) { nota(e.message); } }, 1500);
