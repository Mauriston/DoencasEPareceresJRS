// Ficheiro: scripts/verificacao-visual/orquestrar.mjs
// Roda dentro de `firebase emulators:exec` (ver "dev:seeded" no package.json, nos mesmos moldes do
// "test:e2e"): semeia os emuladores com dados fictícios (dados.mjs), sobe o app (server.ts) apontando
// para eles, tira as capturas de tela (capturas.mjs) e derruba tudo no fim — os dados somem junto com
// os emuladores, a produção nunca é tocada.
//
// Uso:  npm run dev:seeded [-- <filtro>]
//   <filtro> (opcional): só roda as capturas cujo id contém esse texto (ex.: "inspecoes").
//
// Ver README.md desta pasta para a lista de capturas e como adicionar uma nova página.
import { spawn } from 'node:child_process';
import { semear } from './dados.mjs';
import { capturar } from './capturas.mjs';

const PORTA = 3200; // porta própria (diferente da 3100 do test:e2e), para poder rodar os dois ao mesmo tempo.
const ambiente = {
  ...process.env,
  PORT: String(PORTA),
  NODE_ENV: 'development',
  FIREBASE_PROJECT_ID: 'demo-jrs',
  GCLOUD_PROJECT: 'demo-jrs',
  VITE_FIREBASE_EMULATORS: '1',
  ALLOWED_ORIGIN: `http://127.0.0.1:${PORTA}`,
};
Object.assign(process.env, { GCLOUD_PROJECT: 'demo-jrs' });

const filtro = process.argv[2] || '';

console.log('→ Semeando os emuladores com dados fictícios…');
await semear();

// Grupo de processos próprio (detached): no fim, derruba o npx e o tsx que ele abriu.
console.log('→ Subindo o app (server.ts) apontando para os emuladores…');
const servidor = spawn('npx', ['tsx', 'server.ts'], { env: ambiente, stdio: ['ignore', 'inherit', 'inherit'], detached: true });
const derrubarServidor = () => { try { process.kill(-servidor.pid, 'SIGTERM'); } catch { /* já saiu */ } };
const url = `http://127.0.0.1:${PORTA}/DoencasEPareceresJRS/`;
for (let i = 0; ; i++) {
  try { if ((await fetch(url)).ok) break; } catch { /* ainda subindo */ }
  if (i > 120) { derrubarServidor(); throw new Error('O servidor do app não subiu em 60 s.'); }
  await new Promise((r) => setTimeout(r, 500));
}

let codigo = 0;
try {
  console.log('→ Tirando as capturas de tela…');
  await capturar(url, filtro);
} catch (e) {
  console.error('Falha ao capturar as telas:', e);
  codigo = 1;
} finally {
  derrubarServidor();
}
process.exit(codigo);
