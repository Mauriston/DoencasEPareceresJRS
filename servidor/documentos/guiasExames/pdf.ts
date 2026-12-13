// Ficheiro: servidor/documentos/guiasExames/pdf.ts
// PDF FINAL das guias de exames da IS (pdf-lib), a partir dos modelos "Saúde Naval" da JRS (modelos.ts):
//  - laboratoriais: "Requisição de Exames Laboratoriais" (A4) — campos preenchidos por coordenadas (o formulário
//    interativo original foi esvaziado: sai texto fixo, sem caixas editáveis), exames em duas colunas com "-";
//  - demais exames (imagem, outros, oftalmologia especial, laudo ginecológico): "Requisição de Exames
//    Complementares" (A4), um exame por guia, mesmos campos;
//  - Audiometria e Exame odontológico: continuam nos modelos em HTML (documento.ts → Chromium), A4.
// Campos: Nome, NIP, Posto/Graduação por extenso (sem quadro), OM, Sexo (X), Data de nasc. (DD/MMM/AAAA), Indicação clínica
// "INSPEÇÃO DE SAÚDE — IS nº", data da emissão (DD/MMM/AAAA) e o bloco do Presidente (nome, posto, CRM-PE/RQE — sem cargo —
// e a rubrica sobre a linha). Folhas: pares de guias em folha dupla (A3 paisagem = 2 × A4); total ímpar → a última, A4.
import { PDFDocument, StandardFonts, rgb, type PDFEmbeddedPage, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib';
import { folhasDasGuias, type PaginaGuia } from '../../../utils/guiasExames';
import { dataEmPartes } from '../../../utils/inspecionadoGuia';
import { dataMilitar } from '../layoutOficial';
import { htmlGuiasExames, type DadosGuiasExames } from './documento';
import { RUBRICA_PNG_BASE64 } from './imagens';
import { REQUISICAO_COMPLEMENTAR_JPG_BASE64, REQUISICAO_LABORATORIAL_PDF_BASE64 } from './modelos';

export const A4_LARGURA = 595.28;
export const A4_ALTURA = 841.89;
/** Folha dupla: A3 paisagem (duas guias A4 lado a lado). */
export const A3_LARGURA = 2 * A4_LARGURA;

const OM_PADRAO_UNIDADE = 'HOSPITAL NAVAL DE RECIFE';
const CLINICA = 'JUNTA REGULAR DE SAÚDE';
const CRM_PRESIDENTE = 'CRM-PE: 20674 | RQE: 16460';
const crmDe = (d: DadosGuiasExames) => (d.crm === undefined ? CRM_PRESIDENTE : d.crm);
/** Posto | CRM-PE | RQE (sem cargo); só o que existir. */
const linhaPosto = (d: DadosGuiasExames) => [d.presidentePosto, crmDe(d)].filter(Boolean).join(' | ');
const MESES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];

/** Tipos de guia que continuam no modelo em HTML (A4). */
const ehLegado = (p: PaginaGuia) => p.tipo === 'audiometria' || p.tipo === 'odontologico';

type Renderizar = (html: string) => Promise<Uint8Array>;

const bytes = (b64: string) => Uint8Array.from(Buffer.from(b64, 'base64'));

interface Fontes { normal: PDFFont; negrito: PDFFont }

/** Texto em (x, baseline y); encolhe até caber em `larguraMax`. `centro`: x é o centro. */
const escrever = (page: PDFPage, f: PDFFont, s: string, o: { x: number; y: number; tam: number; larguraMax?: number; centro?: boolean; min?: number }) => {
  if (!s) return;
  let tam = o.tam;
  if (o.larguraMax) while (tam > (o.min ?? 6) && f.widthOfTextAtSize(s, tam) > o.larguraMax) tam -= 0.25;
  const w = f.widthOfTextAtSize(s, tam);
  page.drawText(s, { x: o.centro ? o.x - w / 2 : o.x, y: o.y, size: tam, font: f, color: rgb(0, 0, 0) });
};

/** Quebra `texto` em linhas de no máximo `larguraMax`. */
export const quebrarLinhas = (f: PDFFont, texto: string, tam: number, larguraMax: number): string[] => {
  const linhas: string[] = [];
  let atual = '';
  for (const palavra of texto.split(/\s+/).filter(Boolean)) {
    const tenta = atual ? `${atual} ${palavra}` : palavra;
    if (atual && f.widthOfTextAtSize(tenta, tam) > larguraMax) { linhas.push(atual); atual = palavra; } else atual = tenta;
  }
  if (atual) linhas.push(atual);
  return linhas;
};

const partesHoje = (d: DadosGuiasExames) => {
  const m = /^(\d{2})(\D{3})(\d{4})$/.exec(d.dataEmissao ?? dataMilitar(d.hoje));
  return m ? { dia: m[1], mes: m[2], ano: m[3] } : { dia: '', mes: '', ano: '' };
};

/** Rubrica do Presidente (PNG 157×270) sobre a linha de assinatura: `centro` x, `linhaY` y da linha (pt, origem embaixo). */
const rubrica = (page: PDFPage, img: PDFImage, centro: number, linhaY: number, altura: number) => {
  const largura = altura * 157 / 270;
  page.drawImage(img, { x: centro - largura / 2, y: linhaY - 0.05 * altura, width: largura, height: altura });
};

/** Texto dos exames da guia: laboratoriais (todos) ou o exame da página, cada um com "- ". */
const itensDaGuia = (p: PaginaGuia): string[] => {
  const nome = (e: string) => (p.tipo === 'oftalmologiaEspecial' ? 'Avaliação oftalmológica especial com tonometria, fundoscopia e biomicroscopia' : e);
  return p.exames.map(e => `- ${nome(e)}`);
};

// ---------------------------------------------------------------- Laboratoriais (modelo em PDF)

/** Retângulos dos campos do modelo (x, y de baixo, largura, altura), medidos no formulário original. */
const LAB = {
  nome: [61, 704, 503, 13], nip: [50, 684, 107, 13], posto: [249, 684, 159, 13], om: [432, 684, 132, 13],
  sexoM: [56, 661, 12, 12], sexoF: [92, 661, 12, 12],
  nascDia: [478, 664, 26, 12], nascMes: [513, 664, 22, 12], nascAno: [542, 664, 24, 12],
  isNumero: [430, 587, 108, 15],
  dataDia: [50, 352, 25, 15], dataMes: [87, 352, 25, 15], dataAno: [123, 352, 32, 15],
} as const;
type Ret = readonly [number, number, number, number];

/** Baseline para centrar verticalmente um texto de `tam` pt no retângulo. */
const base = (r: Ret, tam: number) => r[1] + (r[3] - tam * 0.72) / 2;
const campo = (page: PDFPage, f: PDFFont, s: string, r: Ret, tam: number, centro = false) =>
  escrever(page, f, s, { x: centro ? r[0] + r[2] / 2 : r[0] + 2, y: base(r, tam), tam, larguraMax: r[2] - 3, centro });
const marcarX = (page: PDFPage, f: PDFFont, r: Ret) => escrever(page, f, 'X', { x: r[0] + r[2] / 2, y: r[1] + 2.6, tam: 11, centro: true });

/** Duas colunas de exames: 7 linhas de 22 pt (até 14) ou 11 de 14 pt (até 22) — as duas grades do formulário original. */
/** Quantos exames cabem numa guia laboratorial (grade de 22 linhas). */
export const EXAMES_POR_GUIA_LAB = 22;

const colunasLab = (itens: string[]) => {
  const grande = itens.length <= 14;
  const linhas = grande ? 7 : 11;
  const passo = grande ? 22 : 14;
  return itens.slice(0, linhas * 2).map((t, i) => ({ t, x: i < linhas ? 62 : 322, y: 529 - (i % linhas) * passo, h: grande ? 14 : 14 }));
};

const guiaLaboratorial = async (d: DadosGuiasExames, p: PaginaGuia, rub: Uint8Array): Promise<PDFDocument> => {
  const doc = await PDFDocument.load(bytes(REQUISICAO_LABORATORIAL_PDF_BASE64));
  const f: Fontes = { normal: await doc.embedFont(StandardFonts.Helvetica), negrito: await doc.embedFont(StandardFonts.HelveticaBold) };
  const page = doc.getPage(0);
  const nasc = dataEmPartes(d.dataNascimento ?? '');
  const hoje = partesHoje(d);

  campo(page, f.negrito, (d.nome ?? '').toUpperCase(), LAB.nome, 11);
  campo(page, f.negrito, d.nip ?? '', LAB.nip, 11);
  campo(page, f.negrito, d.posto ?? '', LAB.posto, 11);
  campo(page, f.negrito, d.om ?? '', LAB.om, 11);
  if (d.sexo === 'Masculino') marcarX(page, f.negrito, LAB.sexoM);
  if (d.sexo === 'Feminino') marcarX(page, f.negrito, LAB.sexoF);
  campo(page, f.negrito, nasc.dia, LAB.nascDia, 10, true);
  campo(page, f.negrito, nasc.mes, LAB.nascMes, 9, true);
  campo(page, f.negrito, nasc.ano, LAB.nascAno, 10, true);
  campo(page, f.negrito, String(d.numeroIS), LAB.isNumero, 12);

  const itens = itensDaGuia(p);
  const tam = itens.length <= 14 ? 13 : 11;
  for (const c of colunasLab(itens)) escrever(page, f.negrito, c.t, { x: c.x + 2, y: c.y + 3, tam, larguraMax: 236, min: 8 });

  campo(page, f.negrito, hoje.dia, LAB.dataDia, 11, true);
  campo(page, f.negrito, hoje.mes, LAB.dataMes, 11, true);
  campo(page, f.negrito, hoje.ano, LAB.dataAno, 11, true);

  // Bloco de assinatura (o modelo preparado não traz o nome nem o posto): nome, posto | CRM/RQE e a rubrica sobre a linha.
  const centro = 431;
  const linhaY = A4_ALTURA - 491;
  escrever(page, f.negrito, d.presidenteNome.toUpperCase(), { x: centro, y: linhaY + 20, tam: 10.5, larguraMax: 205, centro: true });
  escrever(page, f.normal, linhaPosto(d), { x: centro, y: linhaY + 8, tam: 8.5, larguraMax: 205, centro: true });
  if (d.rubrica !== false) rubrica(page, await doc.embedPng(rub), centro, linhaY, 60);
  return doc;
};

// ---------------------------------------------------------------- Demais exames (modelo em JPEG)

// O JPEG (558×793 px) cobre a página inteira: pt = px × (595,28/558) em x e × (841,89/793) em y (do topo).
const KX = A4_LARGURA / 558;
const KY = A4_ALTURA / 793;
const px = (x: number) => x * KX;
const py = (y: number) => A4_ALTURA - y * KY;

const guiaComplementar = async (d: DadosGuiasExames, p: PaginaGuia, rub: Uint8Array): Promise<PDFDocument> => {
  const doc = await PDFDocument.create();
  const f: Fontes = { normal: await doc.embedFont(StandardFonts.Helvetica), negrito: await doc.embedFont(StandardFonts.HelveticaBold) };
  const page = doc.addPage([A4_LARGURA, A4_ALTURA]);
  page.drawImage(await doc.embedJpg(bytes(REQUISICAO_COMPLEMENTAR_JPG_BASE64)), { x: 0, y: 0, width: A4_LARGURA, height: A4_ALTURA });
  const nasc = dataEmPartes(d.dataNascimento ?? '');
  const hoje = partesHoje(d);
  const t = (s: string, x: number, yPx: number, tam: number, larguraPx: number, centro = false) =>
    escrever(page, f.negrito, s, { x: px(x), y: py(yPx), tam, larguraMax: larguraPx * KX, centro });

  t(OM_PADRAO_UNIDADE, 86, 118, 11, 190);
  t(CLINICA, 330, 118, 11, 195);
  t((d.nome ?? '').toUpperCase(), 70, 171, 11, 455);
  t(d.nip ?? '', 66, 195, 11, 115);
  t(d.posto ?? '', 287, 195, 11, 76);
  t(d.om ?? '', 404, 195, 11, 122);
  const x = (cx: number, cy: number) => escrever(page, f.negrito, 'X', { x: px(cx), y: py(cy) - 4, tam: 12, centro: true });
  if (d.sexo === 'Masculino') x(75.5, 217);
  if (d.sexo === 'Feminino') x(120.5, 217);
  t(nasc.dia, 429, 219, 10, 30, true);
  t(nasc.mes, 468, 219, 10, 32, true);
  t(nasc.ano, 508, 219, 10, 36, true);
  t(`INSPEÇÃO DE SAÚDE    IS nº ${d.numeroIS}`, 34, 277, 12, 480);

  // Exames solicitados: caixa de x 23–536 e y 315–548 (px do modelo).
  const itens = itensDaGuia(p);
  const tam = 12;
  const linhas = itens.flatMap(i => quebrarLinhas(f.negrito, i, tam, px(480)).map((l, k) => (k ? `  ${l}` : l)));
  linhas.forEach((l, i) => escrever(page, f.negrito, l, { x: px(40), y: py(343) - i * 18, tam }));

  t(hoje.dia, 46, 580, 11, 40, true);
  t(hoje.mes, 93.5, 580, 11, 46, true);
  t(hoje.ano, 139.5, 580, 11, 38, true);

  // Assinatura: linha em y 581 px, x 262–537; nome e posto sobre ela e a rubrica por cima.
  const centro = px(399.5);
  const linhaY = py(581);
  escrever(page, f.negrito, d.presidenteNome.toUpperCase(), { x: centro, y: linhaY + 17, tam: 9.5, larguraMax: px(270), centro: true });
  escrever(page, f.normal, linhaPosto(d), { x: centro, y: linhaY + 6, tam: 8, larguraMax: px(270), centro: true });
  if (d.rubrica !== false) rubrica(page, await doc.embedPng(rub), centro, linhaY, 56);
  return doc;
};

// ---------------------------------------------------------------- Montagem

const renderizarPadrao: Renderizar = async html => (await import('../gerarPdf')).htmlParaPdf(html);

/**
 * PDF único das guias: uma folha dupla (A3 paisagem, 2 guias A4) para cada par de guias; se o total for ímpar, a última
 * guia sai sozinha numa folha A4. A ordem é a de `d.paginas`.
 */
export const pdfGuiasExames = async (d: DadosGuiasExames, renderizar: Renderizar = renderizarPadrao): Promise<Uint8Array> => {
  const rub = bytes(RUBRICA_PNG_BASE64);
  const saida = await PDFDocument.create();

  // Audiometria e odontológico: um único HTML → Chromium; cada página volta como uma página A4 do PDF.
  const legado = d.paginas.filter(ehLegado);
  const pdfLegado = legado.length ? await PDFDocument.load(await renderizar(htmlGuiasExames({ ...d, paginas: legado }))) : null;
  let proximoLegado = 0;

  const guias: PDFEmbeddedPage[] = [];
  for (const p of d.paginas) {
    let origem: PDFDocument;
    let indice = 0;
    if (ehLegado(p)) { origem = pdfLegado!; indice = proximoLegado++; }
    else {
      // Fontes e imagens do pdf-lib só entram no arquivo no save(): salva e recarrega antes de embutir na folha.
      const montada = p.tipo === 'laboratoriais' ? await guiaLaboratorial(d, p, rub) : await guiaComplementar(d, p, rub);
      origem = await PDFDocument.load(await montada.save());
    }
    guias.push((await saida.embedPages(origem.getPages().slice(indice, indice + 1)))[0]);
  }

  for (const folha of folhasDasGuias(guias)) {
    if (folha.length === 2) {
      const page = saida.addPage([A3_LARGURA, A4_ALTURA]);
      page.drawPage(folha[0], { x: 0, y: 0, width: A4_LARGURA, height: A4_ALTURA });
      page.drawPage(folha[1], { x: A4_LARGURA, y: 0, width: A4_LARGURA, height: A4_ALTURA });
    } else {
      saida.addPage([A4_LARGURA, A4_ALTURA]).drawPage(folha[0], { x: 0, y: 0, width: A4_LARGURA, height: A4_ALTURA });
    }
  }
  saida.setTitle(`Guias de exames - IS ${d.numeroIS}`);
  return saida.save();
};

/**
 * Solicitação de Exames da IS (lista livre digitada, Gerar Documento): no modelo laboratorial, A4, exames em duas colunas
 * com "-". Mais de 22 exames continuam em novas páginas A4 (folha única cada; sem pares em folha dupla).
 */
export const pdfSolicitacaoExames = async (d: Omit<DadosGuiasExames, 'paginas'>, exames: string[]): Promise<Uint8Array> => {
  const rub = bytes(RUBRICA_PNG_BASE64);
  const saida = await PDFDocument.create();
  const grupos = Array.from({ length: Math.max(1, Math.ceil(exames.length / EXAMES_POR_GUIA_LAB)) }, (_, i) => exames.slice(i * EXAMES_POR_GUIA_LAB, (i + 1) * EXAMES_POR_GUIA_LAB));
  for (const g of grupos) {
    const p: PaginaGuia = { tipo: 'laboratoriais', exames: g };
    const montada = await guiaLaboratorial({ ...d, paginas: [p] }, p, rub);
    const [pg] = await saida.embedPages((await PDFDocument.load(await montada.save())).getPages());
    saida.addPage([A4_LARGURA, A4_ALTURA]).drawPage(pg, { x: 0, y: 0, width: A4_LARGURA, height: A4_ALTURA });
  }
  saida.setTitle(`Solicitação de exames - IS ${d.numeroIS}`);
  return saida.save();
};
