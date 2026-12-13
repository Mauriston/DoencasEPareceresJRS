// Ficheiro: scripts/legislacao/gerar-indice.ts
// Gera utils/legislacaoIndice.generated.ts: índice LEVE (só estrutura: títulos, capítulos, seções,
// anexos) das normas de content/legislacao/*.md, para a busca global não importar os .md.
// Uso: npx vite-node scripts/legislacao/gerar-indice.ts   (usa o mesmo código do app: utils/legislacao.ts)
// Não grava em Firebase. Depois de editar um .md, rode de novo — o teste utils/__tests__/buscaLegislacao.test.ts
// falha se o arquivo gerado estiver desatualizado.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gerarIndiceLegislacao, serializarIndice } from '../../utils/legislacaoIndiceGerador';

const raiz = resolve(__dirname, '..', '..');
const pasta = resolve(raiz, 'content/legislacao');
const arquivos = Object.fromEntries(
  readdirSync(pasta).filter(f => f.endsWith('.md')).map(f => [f.replace(/\.md$/, ''), readFileSync(resolve(pasta, f), 'utf8')]),
);
const saida = resolve(raiz, 'utils/legislacaoIndice.generated.ts');
writeFileSync(saida, serializarIndice(gerarIndiceLegislacao(arquivos)));
console.log(`Índice da Legislação gravado em ${saida}`);
