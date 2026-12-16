// Ficheiro: scripts/documentos/preparar-modelos-complementares.mjs
// Prepara os três modelos "Requisição ..." (A4 retrato, Saúde Naval) de servidor/documentos/guiasExames/modelos/ a partir
// dos dois PDFs de referência da JRS (cada um com duas vias lado a lado, em A4 paisagem, já com cabeçalho, caixa e rodapé
// ajustados): examesEcgRx.pdf → requisicao-complementar.pdf (via da esquerda); examesOdontoAudio.pdf →
// requisicao-odontologica.pdf (esquerda) e requisicao-audiometria.pdf (direita). Tira só o que o pdf.ts escreve por
// código: o exame (ECG/RX), o bloco de assinatura (nome, posto, cargo, CRM/RQE) e a rubrica. Cada via está nas
// coordenadas da página A4 (595 × 842 pt); depois rode: node scripts/documentos/gerar-imagens-guias.mjs
// Uso: node scripts/documentos/preparar-modelos-complementares.mjs <examesEcgRx.pdf> <examesOdontoAudio.pdf>
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { PDFDocument, PDFName, PDFArray, PDFDict, decodePDFRawStream } from 'pdf-lib';

const [ecgRx, odontoAudio] = process.argv.slice(2);
if (!ecgRx || !odontoAudio) { console.error('Uso: preparar-modelos-complementares.mjs <examesEcgRx.pdf> <examesOdontoAudio.pdf>'); process.exit(1); }
const pasta = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'servidor', 'documentos', 'guiasExames', 'modelos');

const texto = (doc, stream) => Buffer.from(decodePDFRawStream(doc.context.lookup(stream)).decode()).toString('latin1');
const conteudoDaPagina = (doc, pagina) => {
  const c = pagina.node.Contents();
  return (c instanceof PDFArray ? c.asArray() : [c]).map(r => texto(doc, r)).join('\n');
};

/** Remove os blocos planos "q … Q" (uma linha 'q', outra 'Q') que satisfazem `ehRemovivel`. */
const tirarBlocos = (ops, ehRemovivel) => {
  const linhas = ops.split('\n');
  const saida = [];
  let removidos = 0;
  for (let i = 0; i < linhas.length; i++) {
    if (linhas[i] === 'q') {
      const fim = linhas.indexOf('Q', i);
      const bloco = linhas.slice(i, fim + 1);
      if (fim > i && !bloco.slice(1, -1).includes('q') && ehRemovivel(bloco.join('\n'))) { removidos++; i = fim; continue; }
    }
    saida.push(linhas[i]);
  }
  return { ops: saida.join('\n'), removidos };
};

/** O que é do assinante/exame: texto em /hebo 11, /helv 11 (assinatura), /hebo 18 (exame) e a imagem da rubrica. */
const doAssinanteOuExame = rubrica => b => /\/(hebo|helv) 11 Tf/.test(b) || /\/hebo 18 Tf/.test(b) || b.includes(`${rubrica} Do`);

const via = async (arquivo, esquerda, rubrica, saida) => {
  const src = await PDFDocument.load(readFileSync(arquivo));
  const pg = src.getPage(0);
  pg.node.delete(PDFName.of('Annots'));
  let ops;
  let recursos = pg.node.Resources();
  if (esquerda) {
    // Via esquerda: ops no fluxo da página, sob "q 0.706651 0 0 0.706651 0.27 0 cm … Q" e a via direita em "/fzFrm2 Do".
    const linhas = conteudoDaPagina(src, pg).split('\n');
    let prof = 0;
    let fim = -1;
    for (let i = 0; i < linhas.length && fim < 0; i++) {
      const l = linhas[i].trim();
      if (/^q( |$)/.test(l) && !/Q$/.test(l)) prof++;
      else if (l === 'Q' && --prof === 0) fim = i;
    }
    ops = linhas.slice(1, fim).join('\n');
  } else {
    // Via direita: ops no formulário "fullpage" de /fzFrm2 (coordenadas A4, escalado 0.70665 e deslocado).
    const frm = src.context.lookup(recursos.get(PDFName.of('XObject')).get(PDFName.of('fzFrm2')));
    const full = src.context.lookup(frm.dict.get(PDFName.of('Resources')).get(PDFName.of('XObject')).get(PDFName.of('fullpage')));
    ops = texto(src, full);
    recursos = full.dict.get(PDFName.of('Resources'));
    recursos = recursos instanceof PDFDict ? recursos : src.context.lookup(recursos);
  }
  ops = ops.split('\n').filter(l => !/^\s*q \/fzFrm2 Do Q\s*$/.test(l)).join('\n');
  const { ops: limpo, removidos } = tirarBlocos(ops, doAssinanteOuExame(rubrica));
  // Monta a página limpa no próprio documento de origem (conteúdo e só os recursos usados) e copia: o copyPages leva só o que ela alcança.
  const usados = new Set([...limpo.matchAll(/\/(\w+)(?: [\d.]+ Tf| Do)/g)].map(m => m[1]));
  const r = recursos instanceof PDFDict ? recursos : src.context.lookup(recursos);
  const novos = src.context.obj({});
  for (const grupo of ['XObject', 'Font']) {
    const d = r.get(PDFName.of(grupo));
    const dict = d instanceof PDFDict ? d : d && src.context.lookup(d);
    if (!dict) continue;
    const filtrado = src.context.obj({});
    for (const k of dict.keys()) if (usados.has(k.decodeText().replace(/^\//, ''))) filtrado.set(k, dict.get(k));
    novos.set(PDFName.of(grupo), filtrado);
  }
  pg.node.set(PDFName.of('Resources'), novos);
  pg.node.set(PDFName.of('Contents'), src.context.register(src.context.flateStream(Buffer.from(limpo, 'latin1'))));
  pg.setMediaBox(0, 0, 595, 842);
  pg.setCropBox(0, 0, 595, 842);
  const out = await PDFDocument.create();
  const [p] = await out.copyPages(src, [0]);
  out.addPage(p);
  writeFileSync(join(pasta, saida), await out.save());
  console.log(`${saida}: ${removidos} blocos de exame/assinatura removidos.`);
};

await via(ecgRx, true, '/fzImg0', 'requisicao-complementar.pdf');
await via(odontoAudio, true, '/fzImg1', 'requisicao-odontologica.pdf');
await via(odontoAudio, false, '/fzImg0', 'requisicao-audiometria.pdf');
