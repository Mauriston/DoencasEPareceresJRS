// Ficheiro: scripts/documentos/gerar-imagens-guias.mjs
// Gera servidor/documentos/guiasExames/imagens.ts (rubrica do Presidente e odontograma, de imagens/*.png) e
// servidor/documentos/guiasExames/modelos.ts (os modelos de requisição em PDF, de modelos/*), tudo em base64. O servidor é empacotado pelo esbuild
// (dist/server.cjs) e a imagem do Cloud Run só leva o dist/: as imagens precisam ir dentro do código,
// como o brasão (servidor/documentos/brasao.ts). Rode de novo sempre que trocar um dos PNG:
//   node scripts/documentos/gerar-imagens-guias.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const pasta = join(raiz, 'servidor', 'documentos', 'guiasExames');
const b64 = nome => readFileSync(join(pasta, 'imagens', nome)).toString('base64');

writeFileSync(join(pasta, 'imagens.ts'), `// Ficheiro: servidor/documentos/guiasExames/imagens.ts
// GERADO por scripts/documentos/gerar-imagens-guias.mjs a partir de imagens/*.png — não edite à mão.
// PNG em base64 para o HTML das guias não depender de arquivo no Cloud Run (só o dist/ vai na imagem).

/** Rubrica do Presidente (157×270 px, fundo transparente). */
export const RUBRICA_PNG_BASE64 =
  '${b64('rubrica.png')}';

/** Odontograma da guia do Exame odontológico geral (956×562 px). */
export const ODONTOGRAMA_PNG_BASE64 =
  '${b64('odontograma.png')}';
`);
console.log('servidor/documentos/guiasExames/imagens.ts gerado.');

const modelo = nome => readFileSync(join(pasta, 'modelos', nome)).toString('base64');
writeFileSync(join(pasta, 'modelos.ts'), `// Ficheiro: servidor/documentos/guiasExames/modelos.ts
// GERADO por scripts/documentos/gerar-imagens-guias.mjs a partir de modelos/* — não edite à mão.
// Modelos "Saúde Naval" das guias (pdf.ts), em base64 pelo mesmo motivo de imagens.ts.

/** Requisição de Exames Laboratoriais (A4; o formulário interativo original sem os campos: pdf.ts preenche por coordenadas). */
export const REQUISICAO_LABORATORIAL_PDF_BASE64 =
  '${modelo('requisicao-laboratorial.pdf')}';

/** Requisição de Exames Complementares (A4; o exame é escrito por pdf.ts). Gerado por preparar-modelos-complementares.mjs. */
export const REQUISICAO_COMPLEMENTAR_PDF_BASE64 =
  '${modelo('requisicao-complementar.pdf')}';

/** Requisição de Exame Odontológico (A4). */
export const MODELO_ODONTOLOGICO_PDF_BASE64 =
  '${modelo('requisicao-odontologica.pdf')}';

/** Requisição de Audiometria (A4). */
export const MODELO_AUDIOMETRIA_PDF_BASE64 =
  '${modelo('requisicao-audiometria.pdf')}';

/** Guia do Exame toxicológico (pág. 1) e TCLE do Anexo J da DGPM-406 (págs. 2 e 3), formulário com campos (toxicologico.ts). */
export const MODELO_TOXICOLOGICO_PDF_BASE64 =
  '${modelo('exame-toxicologico.pdf')}';
`);
console.log('servidor/documentos/guiasExames/modelos.ts gerado.');
