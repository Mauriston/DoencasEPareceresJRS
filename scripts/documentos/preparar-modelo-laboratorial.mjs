// Ficheiro: scripts/documentos/preparar-modelo-laboratorial.mjs
// Prepara servidor/documentos/guiasExames/modelos/requisicao-laboratorial.pdf a partir do formulário original
// "Solicitacao_Exames_IS_HNRe_formulario.pdf" (Requisição de Exames Laboratoriais, AcroForm): tira os campos
// interativos (o pdf.ts escreve por coordenadas) e o nome/posto do assinante, que o modelo traz fixos (o pdf.ts
// escreve os da configuração). Depois rode: node scripts/documentos/gerar-imagens-guias.mjs
// Uso: node scripts/documentos/preparar-modelo-laboratorial.mjs <formulario-original.pdf>
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { PDFDocument, PDFName, decodePDFRawStream } from 'pdf-lib';

const origem = process.argv[2];
if (!origem) { console.error('Informe o PDF original do formulário.'); process.exit(1); }
const saida = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'servidor', 'documentos', 'guiasExames', 'modelos', 'requisicao-laboratorial.pdf');

const src = await PDFDocument.load(readFileSync(origem));
const page = src.getPage(0);
page.node.delete(PDFName.of('Annots'));
const raw = Buffer.from(decodePDFRawStream(page.node.Contents()).decode()).toString('latin1');
// MCID 23 = "Capitão-Tenente (Md) | CRM-PE: 20674"; MCID 24 = nome do Presidente (texto vetorial com glifos codificados).
const sem = raw
  .replace(/(\/P<<\/MCID 23>>BDC )[\s\S]*?( Q q \.75 0 0 -\.75 85\.03937 365\.64405)/, '$1$2')
  .replace(/(\/P<<\/MCID 24>>BDC )[\s\S]*?( Q q 1 0 0 -1 0 842 cm 0 -1 319\.03938 844 re W\* n q \.75 0 0 \.75 85\.03937 488\.563)/, '$1$2');
if (sem.length >= raw.length) { console.error('Trechos do assinante não encontrados: o modelo mudou?'); process.exit(1); }

const out = await PDFDocument.create();
const [p] = await out.copyPages(src, [0]);
p.node.set(PDFName.of('Contents'), out.context.register(out.context.flateStream(Buffer.from(sem, 'latin1'))));
out.addPage(p);
writeFileSync(saida, await out.save());
console.log(`${saida} gerado (${raw.length - sem.length} bytes de texto do assinante removidos).`);
