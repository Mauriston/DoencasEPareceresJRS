// Exame toxicológico obrigatório (não por amostragem): regra, guia e TCLE em PDFs à parte, e o e-mail das guias.
import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { exigeToxicologico, examesDasGuias } from '../guiasExames';
import { pdfGuiaToxicologico, pdfTcleToxicologico, preencherLacunas } from '../../servidor/documentos/guiasExames/toxicologico';
import { AVISO_TCLE, DADOS_FICTICIOS_GUIAS, FORMAS_DEVOLUCAO_TCLE, montarEmailGuiasInspecionado, nomesAnexosToxicologico } from '../../servidor/email/guiasIS';
import { montarMime } from '../../servidor/google/impressao';

describe('exigeToxicologico', () => {
  it('ingresso e engajamento no SMV exigem o toxicológico de todos', () => {
    expect(exigeToxicologico('Ingresso SAM / SMV (oriundos do meio civil)')).toBe(true);
    expect(exigeToxicologico('Engajamento e Ingresso no SMV (oriundos do SMI)')).toBe(true);
  });
  it('por amostragem ou sem toxicológico: não', () => {
    expect(exigeToxicologico('Controle trienal')).toBe(false);
    expect(exigeToxicologico('Controle anual de praça de máquinas')).toBe(false);
    expect(exigeToxicologico('Finalidade inexistente')).toBe(false);
  });
  it('o toxicológico continua fora das guias comuns', () => {
    const exames = examesDasGuias('Ingresso SAM / SMV (oriundos do meio civil)', 'Masculino', 20).flatMap(g => g.exames);
    expect(exames.some(e => /toxicol/i.test(e))).toBe(false);
  });
});

describe('PDFs do toxicológico', () => {
  const dados = {
    numeroIS: 1234567, inspecionado: '2T (RM2-Md) 26.0237.25 FULANO DE TAL', finalidade: 'Ingresso SAM / SMV (oriundos do meio civil)',
    nome: 'Fulano de Tal', nip: '26.0237.25', posto: 'Segundo-Tenente', om: 'HNRe', sexo: 'Masculino' as const,
  };
  it('guia: uma página, sem campos editáveis', async () => {
    const pdf = await PDFDocument.load(await pdfGuiaToxicologico(dados));
    expect(pdf.getPageCount()).toBe(1);
    expect(pdf.getForm().getFields()).toHaveLength(0);
  });
  it('TCLE: duas páginas, sem campos editáveis', async () => {
    const pdf = await PDFDocument.load(await pdfTcleToxicologico(dados));
    expect(pdf.getPageCount()).toBe(2);
    expect(pdf.getForm().getFields()).toHaveLength(0);
  });
  it('preencherLacunas troca as lacunas na ordem', () => {
    expect(preencherLacunas('Eu, ________, ________, servindo', ['A', 'B'])).toBe('Eu, A, B, servindo');
    expect(preencherLacunas('Em ________,', [''])).toBe('Em ________,');
  });
});

describe('e-mail das guias com toxicológico', () => {
  it('ao inspecionado: aviso do TCLE com as 2 formas de devolução', () => {
    const r = montarEmailGuiasInspecionado({ ...DADOS_FICTICIOS_GUIAS, toxicologico: true });
    for (const t of [AVISO_TCLE, ...FORMAS_DEVOLUCAO_TCLE]) expect(r.texto).toContain(t);
    expect(r.html).toContain('hnre.jrs@marinha.mil.br');
    expect(r.html).toContain('Imprimir, assinar e entregar fisicamente na JRS/HNRe');
    expect(r.html).toContain('Exame toxicológico');
  });
  it('sem toxicológico: sem o aviso', () => {
    const r = montarEmailGuiasInspecionado(DADOS_FICTICIOS_GUIAS);
    expect(r.texto).not.toContain(AVISO_TCLE);
    expect(r.html).not.toContain('TCLE');
  });
  it('nomes dos anexos e MIME com os três PDFs', () => {
    const [guia, tcle] = nomesAnexosToxicologico(DADOS_FICTICIOS_GUIAS);
    expect(guia).toMatch(/^GUIA_DE_EXAME_TOXICOLOGICO_.*\.pdf$/);
    expect(tcle).toMatch(/^TCLE_EXAME_TOXICOLOGICO_.*\.pdf$/);
    const mime = montarMime({
      para: 'a@b.com', assunto: 'x', texto: 't', html: '<p>h</p>', nomeRemetente: 'JRS',
      anexo: { nome: 'GUIAS.pdf', bytes: Buffer.from('1') },
      anexos: [{ nome: guia, bytes: Buffer.from('2') }, { nome: tcle, bytes: Buffer.from('3') }],
    }, 'conta@x.com');
    expect(mime.match(/Content-Disposition: attachment/g)).toHaveLength(3);
  });
});
