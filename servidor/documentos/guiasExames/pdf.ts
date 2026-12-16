// Ficheiro: servidor/documentos/guiasExames/pdf.ts
// PDF FINAL das guias de exames da IS (pdf-lib), a partir dos modelos "Saúde Naval" da JRS (modelos.ts):
//  - laboratoriais: "Requisição de Exames Laboratoriais" (A4) — campos preenchidos por coordenadas (o formulário
//    interativo original foi esvaziado: sai texto fixo, sem caixas editáveis), exames em duas colunas com "-";
//  - demais exames (imagem, outros, oftalmologia especial, laudo ginecológico): "Requisição de Exames
//    Complementares" (A4), um exame por guia (MAIÚSCULAS, negrito, 14 pt, centrado);
//  - Audiometria e Exame odontológico: "Requisição de Audiometria"/"de Exame Odontológico", mesmos campos e bloco.
// Campos: Nome, NIP, Posto/Graduação por extenso (sem quadro), OM, Sexo (X), Data de nasc. (DD/MMM/AAAA), Indicação clínica
// "INSPEÇÃO DE SAÚDE — IS nº", data da emissão (DD/MMM/AAAA) e o bloco do Presidente (nome, posto, CRM-PE/RQE — sem cargo —
// e a rubrica sobre a linha). Folhas: pares de guias em folha dupla (A3 paisagem = 2 × A4); total ímpar → a última, A4.
import { PDFDocument, StandardFonts, rgb, type PDFEmbeddedPage, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib';
import { folhasDasGuias, type PaginaGuia } from '../../../utils/guiasExames';
import { dataEmPartes } from '../../../utils/inspecionadoGuia';
import { dataMilitar } from '../layoutOficial';
import type { DadosGuiasExames } from './documento';
import { RUBRICA_PNG_BASE64 } from './imagens';
import { MODELO_AUDIOMETRIA_PDF_BASE64, MODELO_ODONTOLOGICO_PDF_BASE64, REQUISICAO_COMPLEMENTAR_PDF_BASE64, REQUISICAO_LABORATORIAL_PDF_BASE64 } from './modelos';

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
const marcarX = (page: PDFPage, f: PDFFont, r: Ret) => escrever(page, f, 'X', { x: r[0] + r[2] / 2, y: r[1] + (r[3] > 14 ? (r[3] - 8) / 2 : 2.6), tam: 11, centro: true });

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

// ---------------------------------------------------------------- Demais exames, odontologia e audiometria (modelos em PDF)

/** Retângulos (x, y de baixo, largura, altura) dos campos dos modelos complementares (A4 retrato, 595×842). */
const COMP = {
  nome: [71.8, 655.2, 492.5, 17], nip: [59.1, 631.1, 137.2, 15.6], posto: [306.7, 631.1, 243.4, 15.6], om: [183.6, 605.7, 366.5, 15.5],
  sexoM: [70.4, 601.4, 19.8, 19.8], sexoF: [117.1, 601.4, 21.2, 19.8],
  sinais: [354.8, 542, 90.6, 19.8],
  data: [57.6, 106.1, 83.5, 17],
} as const;
/** Caixa "Exames solicitados": centro horizontal da página e vertical da caixa (x 24,5–571,9; y 184,5–507,5). */
const CENTRO_PAGINA = A4_LARGURA / 2;
const CENTRO_CAIXA_Y = (184.5 + 507.5) / 2;
/** Bloco do Presidente: centro x e linhas (baseline) — nome, posto, cargo, CRM/RQE; fonte 11. */
const ASSINATURA = { centro: 425.5, nome: 143, posto: 132, cargo: 121, crm: 110 } as const;
const CRM_COMPLEMENTAR = 'CRM-PE: 20674 | RQE: 16.460';
/** Rubrica: 81,14 × 140 pt, canto inferior esquerdo (384,93; 130). */
const RUBRICA = { x: 384.93, y: 130, w: 81.14, h: 140 } as const;

/** Redação dos exames nas guias (modelo "Exames solicitados"). */
const REDACAO: Record<string, string> = {
  'Eletrocardiograma com 12 derivações': 'ELETROCARDIOGRAMA DE 12 DERIVAÇÕES',
  'Radiografia de tórax PA e perfil': 'RADIOGRAFIA DE TÓRAX EM PA E PERFIL',
};
const textoExame = (p: PaginaGuia, e: string) =>
  (p.tipo === 'oftalmologiaEspecial' ? 'Avaliação oftalmológica especial com tonometria, fundoscopia e biomicroscopia' : REDACAO[e] ?? e).toUpperCase();

const modeloDaGuia = (p: PaginaGuia) =>
  p.tipo === 'odontologico' ? MODELO_ODONTOLOGICO_PDF_BASE64 : p.tipo === 'audiometria' ? MODELO_AUDIOMETRIA_PDF_BASE64 : REQUISICAO_COMPLEMENTAR_PDF_BASE64;

const guiaComplementar = async (d: DadosGuiasExames, p: PaginaGuia, rub: Uint8Array): Promise<PDFDocument> => {
  const doc = await PDFDocument.load(bytes(modeloDaGuia(p)));
  const f: Fontes = { normal: await doc.embedFont(StandardFonts.Helvetica), negrito: await doc.embedFont(StandardFonts.HelveticaBold) };
  const page = doc.getPage(0);
  const hoje = partesHoje(d);

  campo(page, f.negrito, (d.nome ?? '').toUpperCase(), COMP.nome, 11);
  campo(page, f.negrito, d.nip ?? '', COMP.nip, 11);
  campo(page, f.negrito, d.posto ?? '', COMP.posto, 11);
  campo(page, f.negrito, d.om ?? '', COMP.om, 11);
  if (d.sexo === 'Masculino') marcarX(page, f.negrito, COMP.sexoM);
  if (d.sexo === 'Feminino') marcarX(page, f.negrito, COMP.sexoF);
  campo(page, f.negrito, String(d.numeroIS), COMP.sinais, 11);
  campo(page, f.negrito, `${hoje.dia}/${hoje.mes}/${hoje.ano}`, COMP.data, 11, true);

  // Exames solicitados (só no modelo complementar): MAIÚSCULAS, negrito, 14 pt, centrado na página e no meio da caixa.
  if (p.tipo !== 'odontologico' && p.tipo !== 'audiometria') {
    const tam = 14;
    const passo = 18;
    const linhas = p.exames.flatMap(e => quebrarLinhas(f.negrito, textoExame(p, e), tam, 500));
    const topo = CENTRO_CAIXA_Y + ((linhas.length - 1) * passo) / 2;
    linhas.forEach((l, i) => escrever(page, f.negrito, l, { x: CENTRO_PAGINA, y: topo - i * passo - tam * 0.35, tam, centro: true }));
  }

  // Bloco do Presidente (11 pt, centrado): nome, posto, cargo, CRM-PE | RQE; a rubrica por cima.
  const c = ASSINATURA.centro;
  escrever(page, f.negrito, d.presidenteNome, { x: c, y: ASSINATURA.nome, tam: 11, larguraMax: 215, centro: true });
  escrever(page, f.normal, d.presidentePosto, { x: c, y: ASSINATURA.posto, tam: 11, larguraMax: 215, centro: true });
  escrever(page, f.normal, 'Presidente', { x: c, y: ASSINATURA.cargo, tam: 11, centro: true });
  escrever(page, f.normal, d.crm === undefined ? CRM_COMPLEMENTAR : d.crm, { x: c, y: ASSINATURA.crm, tam: 11, larguraMax: 215, centro: true });
  if (d.rubrica !== false) page.drawImage(await doc.embedPng(rub), { x: RUBRICA.x, y: RUBRICA.y, width: RUBRICA.w, height: RUBRICA.h });
  return doc;
};

// ---------------------------------------------------------------- Montagem

/**
 * PDF único das guias: uma folha dupla (A3 paisagem, 2 guias A4) para cada par de guias; se o total for ímpar, a última
 * guia sai sozinha numa folha A4. A ordem é a de `d.paginas`.
 */
export const pdfGuiasExames = async (d: DadosGuiasExames): Promise<Uint8Array> => {
  const rub = bytes(RUBRICA_PNG_BASE64);
  const saida = await PDFDocument.create();

  const guias: PDFEmbeddedPage[] = [];
  for (const p of d.paginas) {
    // Fontes e imagens do pdf-lib só entram no arquivo no save(): salva e recarrega antes de embutir na folha.
    const montada = p.tipo === 'laboratoriais' ? await guiaLaboratorial(d, p, rub) : await guiaComplementar(d, p, rub);
    const origem = await PDFDocument.load(await montada.save());
    guias.push((await saida.embedPages(origem.getPages().slice(0, 1)))[0]);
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
