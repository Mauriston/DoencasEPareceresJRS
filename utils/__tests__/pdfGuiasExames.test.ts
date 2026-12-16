// PDF final das guias de exames (servidor/documentos/guiasExames/pdf.ts): folhas duplas A3 / única A4, campos do modelo.
import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { A3_LARGURA, A4_ALTURA, A4_LARGURA, pdfGuiasExames, pdfSolicitacaoExames } from '../../servidor/documentos/guiasExames/pdf';
import type { DadosGuiasExames } from '../../servidor/documentos/guiasExames/documento';
import type { PaginaGuia } from '../guiasExames';

const lab: PaginaGuia = { tipo: 'laboratoriais', exames: ['Anti-HIV', 'Creatinina', 'TIG', 'VDRL'] };
const exame = (nome: string): PaginaGuia => ({ tipo: 'exame', exames: [nome] });
const audio: PaginaGuia = { tipo: 'audiometria', exames: ['Audiometria'] };

const base = (paginas: PaginaGuia[]): DadosGuiasExames => ({
  numeroIS: 260123, inspecionado: 'CT (Md) 12.3456.78 FULANO DE TAL', finalidade: 'Controle trienal', paginas,
  presidenteNome: 'Mauriston Renan Martins Silva', presidentePosto: 'Capitão-Tenente (Md)',
  nome: 'FULANO DE TAL', nip: '12.3456.78', posto: 'Capitão-Tenente', om: 'HNRe', sexo: 'Masculino', dataNascimento: '1988-02-05',
  dataEmissao: '13DEZ2026',
});

const tamanhos = async (pdf: Uint8Array) => (await PDFDocument.load(pdf)).getPages().map(p => [Math.round(p.getWidth()), Math.round(p.getHeight())]);
const textos = async (pdf: Uint8Array): Promise<string[]> => {
  const doc = await getDocument({ data: new Uint8Array(pdf), useSystemFonts: true }).promise;
  const out: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) out.push(((await (await doc.getPage(i)).getTextContent()).items as { str: string }[]).map(t => t.str).join(' '));
  return out;
};

const A3 = [Math.round(A3_LARGURA), Math.round(A4_ALTURA)];
const A4 = [Math.round(A4_LARGURA), Math.round(A4_ALTURA)];

describe('pdfGuiasExames', () => {
  it('total par: todas as folhas duplas (A3), um exame por metade', async () => {
    const pdf = await pdfGuiasExames(base([lab, exame('Mamografia'), exame('Eletrocardiograma'), audio]));
    expect(await tamanhos(pdf)).toEqual([A3, A3]);
  });

  it('total ímpar: pares em folha dupla e a última guia em folha única A4', async () => {
    const pdf = await pdfGuiasExames(base([lab, exame('Mamografia'), exame('Eletrocardiograma')]));
    expect(await tamanhos(pdf)).toEqual([A3, A4]);
  });

  it('uma guia só: folha única A4', async () => {
    expect(await tamanhos(await pdfGuiasExames(base([lab])))).toEqual([A4]);
  });

  it('laboratorial: campos do inspecionado, datas com mês em 3 letras, exames com "-" e assinatura sem cargo', async () => {
    const [t] = await textos(await pdfGuiasExames(base([lab])));
    for (const esperado of ['FULANO DE TAL', '12.3456.78', 'Capitão-Tenente', 'HNRe', '05', 'FEV', '1988', '260123', '13', 'DEZ', '2026',
      '- Anti-HIV', '- Creatinina', '- TIG', '- VDRL', 'MAURISTON RENAN MARTINS SILVA', 'CRM-PE: 20674']) expect(t, esperado).toContain(esperado);
    expect(t).not.toContain('Presidente');
    // Posto do inspecionado sem quadro; o assinante do modelo original não fica duplicado.
    expect(t).toMatch(/12\.3456\.78\s+Capitão-Tenente\s+HNRe/);
    expect(t.match(/MAURISTON/g)).toHaveLength(1);
    expect(t.match(/CRM-PE/g)).toHaveLength(1);
  });

  it('demais exames: modelo complementar com os mesmos campos, exame em MAIÚSCULAS e bloco com cargo', async () => {
    const [t] = await textos(await pdfGuiasExames({ ...base([exame('Mamografia')]), sexo: 'Feminino' }));
    for (const esperado of ['HOSPITAL NAVAL DE RECIFE', 'JUNTA REGULAR DE SAÚDE', 'FULANO DE TAL', '12.3456.78',
      'Capitão-Tenente', 'HNRe', 'INSPEÇÃO DE SAÚDE - SINAIS:', '260123', '13/DEZ/2026', 'MAMOGRAFIA', 'Mauriston Renan Martins Silva',
      'Capitão-Tenente (Md)', 'Presidente', 'CRM-PE: 20674 | RQE: 16.460']) expect(t, esperado).toContain(esperado);
    expect(t).not.toContain('- Mamografia');
    expect(t.match(/Mauriston/g)).toHaveLength(1);
  });

  it('exames de imagem usam a redação padronizada', async () => {
    const [t] = await textos(await pdfGuiasExames(base([exame('Eletrocardiograma com 12 derivações')])));
    expect(t).toContain('ELETROCARDIOGRAMA DE 12 DERIVAÇÕES');
    const [r] = await textos(await pdfGuiasExames(base([exame('Radiografia de tórax PA e perfil')])));
    expect(r).toContain('RADIOGRAFIA DE TÓRAX EM PA E PERFIL');
  });

  it('audiometria e odontologia seguem o padrão dos complementares (modelo próprio, mesmos campos e bloco)', async () => {
    const [t] = await textos(await pdfGuiasExames(base([audio, { tipo: 'odontologico', exames: ['Exame odontológico'] }])));
    expect(t.match(/Presidente/g)).toHaveLength(2);
    for (const esperado of ['FULANO DE TAL', '260123', '13/DEZ/2026', 'Presidente', 'CRM-PE: 20674 | RQE: 16.460']) expect(t, esperado).toContain(esperado);
  });

  it('exame de nome longo quebra em linhas dentro da caixa', async () => {
    const longo = 'Laudo detalhado do exame físico ginecológico e de mamas emitido por especialista';
    const [t] = await textos(await pdfGuiasExames({ ...base([{ tipo: 'ginecologico', exames: [longo] }]), sexo: 'Feminino' }));
    expect(t.replace(/\s+/g, ' ')).toContain('LAUDO DETALHADO DO EXAME FÍSICO GINECOLÓGICO');
    expect(t).toContain('ESPECIALISTA');
  });

  it('mais de 14 laboratoriais usam a grade de 22 linhas', async () => {
    const muitos = Array.from({ length: 15 }, (_, i) => `Exame ${String(i + 1).padStart(2, '0')}`);
    const [t] = await textos(await pdfGuiasExames(base([{ tipo: 'laboratoriais', exames: muitos }])));
    for (const e of muitos) expect(t).toContain(`- ${e}`);
  });
});

describe('Solicitação de Exames da IS (lista livre) no modelo laboratorial', () => {
  const { paginas: _, ...dados } = base([]);
  it('uma página A4 com os exames em "-" e a assinatura do gerador (sem rubrica, sem cargo)', async () => {
    const pdf = await pdfSolicitacaoExames({ ...dados, presidenteNome: 'Beltrano de Souza', presidentePosto: '1º Tenente (Md)', crm: 'CRM-PE: 111', rubrica: false },
      ['Hemograma completo', 'Glicemia de jejum', 'Eletrocardiograma']);
    expect(await tamanhos(pdf)).toEqual([A4]);
    const [t] = await textos(pdf);
    for (const e of ['- Hemograma completo', '- Glicemia de jejum', '- Eletrocardiograma', 'BELTRANO DE SOUZA', '1º Tenente (Md) | CRM-PE: 111', 'FULANO DE TAL', 'FEV']) expect(t, e).toContain(e);
    expect(t).not.toContain('RQE');
    expect(t).not.toContain('MAURISTON');
    const comRubrica = await pdfSolicitacaoExames({ ...dados, rubrica: true }, ['Hemograma completo']);
    expect(comRubrica.length).toBeGreaterThan((await pdfSolicitacaoExames({ ...dados, rubrica: false }, ['Hemograma completo'])).length);
  });
  it('mais de 22 exames continuam em novas páginas A4', async () => {
    const exames = Array.from({ length: 30 }, (_, i) => `Exame ${String(i + 1).padStart(2, '0')}`);
    const pdf = await pdfSolicitacaoExames(dados, exames);
    expect(await tamanhos(pdf)).toEqual([A4, A4]);
    const t = (await textos(pdf)).join(' ');
    for (const e of exames) expect(t).toContain(`- ${e}`);
  });
});
