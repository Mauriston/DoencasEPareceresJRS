// Ficheiro: servidor/documentos/guiasExames/toxicologico.ts
// EXAME TOXICOLÓGICO obrigatório (não por amostragem — utils/guiasExames.ts → exigeToxicologico): dois PDFs À PARTE
// das demais guias, a partir do modelo do Presidente (modelos/exame-toxicologico.pdf, formulário com campos):
//  - guia "Requisição de Exames Complementares" (pág. 1): Nome, NIP, Posto/Graduação, OM, Sexo, "IS - {finalidade} -
//    SINAIS: {nº}" e a data; o exame (fâneros, 90 dias, substâncias) e o bloco assinado do Presidente já vêm no modelo;
//  - TCLE do Anexo J da DGPM-406 (págs. 2 e 3): nome, posto, NIP, OM, finalidade e data nos parágrafos; o inspecionado
//    sob a linha de assinatura; as testemunhas já vêm assinadas no modelo.
// Os campos são preenchidos e o formulário é achatado (sai texto fixo, sem caixas editáveis nem botões).
import { PDFDict, PDFDocument, PDFName, StandardFonts, type PDFFont, type PDFForm } from 'pdf-lib';
import { dataMilitar } from '../layoutOficial';
import { MODELO_TOXICOLOGICO_PDF_BASE64 } from './modelos';

export interface DadosToxicologico {
  numeroIS: string | number;
  /** "POSTO (QUADRO) NIP NOME" (texto da IS). */
  inspecionado: string;
  finalidade: string;
  nome: string;
  nip: string;
  /** Por extenso, sem quadro ("Capitão-Tenente"). */
  posto: string;
  om: string;
  sexo?: 'Masculino' | 'Feminino';
  hoje?: Date;
}

const LACUNA = /_{4,}/;

/** Troca as lacunas "____" do texto do campo, na ordem, pelos valores (lacuna sem valor continua em branco). */
export const preencherLacunas = (texto: string, valores: string[]): string =>
  valores.reduce((t, v) => (v ? t.replace(LACUNA, v) : t), texto);

/** Campos auxiliares do formulário (listas de posto/OM, botões): saem do PDF final. */
const AUXILIAR = /^(op_|ab_|limpar$)/;

const carregar = async (paginas: number[], fonte: StandardFonts.Helvetica | StandardFonts.HelveticaBold) => {
  const modelo = await PDFDocument.load(Uint8Array.from(Buffer.from(MODELO_TOXICOLOGICO_PDF_BASE64, 'base64')));
  const form = modelo.getForm();
  for (const f of form.getFields()) if (AUXILIAR.test(f.getName())) form.removeField(f);
  // Fundos azuis dos campos e a dica amarela "Insira a finalidade…" são anotações quadradas: não vão para o impresso.
  for (const page of modelo.getPages()) {
    const annots = page.node.Annots();
    if (!annots) continue;
    for (let i = annots.size() - 1; i >= 0; i--) {
      const a = annots.lookup(i);
      if (a instanceof PDFDict && a.get(PDFName.of('Subtype'))?.toString() === '/Square') annots.remove(i);
    }
  }
  return { modelo, form, paginas, fonte: await modelo.embedFont(fonte) };
};

/** Achata o formulário e deixa só as páginas pedidas. */
const finalizar = async ({ modelo, form, paginas, fonte }: { modelo: PDFDocument; form: PDFForm; paginas: number[]; fonte: PDFFont }, titulo: string) => {
  form.updateFieldAppearances(fonte);
  form.flatten();
  // Só as páginas pedidas (do fim para o começo, para não deslocar os índices).
  for (let i = modelo.getPageCount() - 1; i >= 0; i--) if (!paginas.includes(i)) modelo.removePage(i);
  modelo.setTitle(titulo);
  // Anotações que apontam para objetos apagados (widgets dos campos removidos/achatados) saem da página.
  for (const page of modelo.getPages()) {
    const annots = page.node.Annots();
    if (!annots) continue;
    for (let i = annots.size() - 1; i >= 0; i--) if (!annots.lookup(i)) annots.remove(i);
  }
  return modelo.save();
};

/**
 * Escreve no campo (sem o limite de caracteres do formulário, que é para quem digita). Campo de uma linha: a fonte
 * (até 11 pt) encolhe até o texto caber na largura.
 */
const texto = (c: { form: PDFForm; fonte: PDFFont }, nome: string, valor: string) => {
  const f = c.form.getTextField(nome);
  f.setMaxLength(undefined);
  f.setText(valor);
  if (f.isMultiline()) return;
  const largura = f.acroField.getWidgets()[0].getRectangle().width - 6;
  let tam = 11;
  while (tam > 6 && c.fonte.widthOfTextAtSize(valor, tam) > largura) tam -= 0.25;
  // O tamanho fica no DA de cada widget (o modelo o define lá, e ele vale sobre o do campo).
  for (const w of f.acroField.getWidgets()) w.setDefaultAppearance(`/F0 ${tam} Tf 0 g`);
};

/** Guia do exame toxicológico (A4, uma página). */
export const pdfGuiaToxicologico = async (d: DadosToxicologico): Promise<Uint8Array> => {
  const c = await carregar([0], StandardFonts.HelveticaBold);
  texto(c, 'nome', d.nome.toUpperCase());
  texto(c, 'nip', d.nip);
  texto(c, 'posto', d.posto);
  texto(c, 'om', d.om);
  if (d.sexo === 'Masculino') c.form.getCheckBox('sexo_m').check();
  if (d.sexo === 'Feminino') c.form.getCheckBox('sexo_f').check();
  texto(c, 'finalidade', d.finalidade);
  texto(c, 'sinais', String(d.numeroIS));
  texto(c, 'data', dataMilitar(d.hoje));
  return finalizar(c, `Guia do exame toxicológico - IS ${d.numeroIS}`);
};

/** TCLE para exame toxicológico (Anexo J da DGPM-406; A4, duas páginas). */
export const pdfTcleToxicologico = async (d: DadosToxicologico): Promise<Uint8Array> => {
  const c = await carregar([1, 2], StandardFonts.Helvetica);
  const campo = (nome: string, valores: string[]) => {
    texto(c, nome, preencherLacunas(c.form.getTextField(nome).getText() ?? '', valores));
  };
  campo('p2_a', [d.nome.toUpperCase(), d.posto, d.nip, d.om]);
  campo('p2_b', [d.finalidade]);
  campo('p2_c', [d.finalidade]);
  campo('p2_d', [dataMilitar(d.hoje)]);
  texto(c, 'p2_e', d.inspecionado);
  return finalizar(c, `TCLE do exame toxicológico - IS ${d.numeroIS}`);
};

