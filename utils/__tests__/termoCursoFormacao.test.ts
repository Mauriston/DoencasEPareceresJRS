import { describe, it, expect } from 'vitest';
import { htmlTermoCursoFormacaoIS, OBSERVACAO_CURSO_FORMACAO } from '../../servidor/documentos/is/termoCursoFormacao';
import { htmlTermoRecursoIS } from '../../servidor/documentos/is/termoRecurso';
import { AJUSTES_PADRAO_DOCUMENTOS_IS, CAMPOS_AJUSTES_DOCUMENTOS_IS } from '../ajustesDocumentosIS';
import type { ContextoDocumentoIS } from '../../servidor/documentos/is/tipos';

const ctx = (ajustes: Record<string, unknown> = {}): ContextoDocumentoIS => ({
  db: {} as never, uid: 'u', perfil: 'admin', militar: null, agora: new Date('2026-11-30T12:00:00-03:00'), teste: false, ajustes,
  is: {
    id: '1258031', is: 1258031, inspecionado: 'GR 23.2138.25 HUMBERTO ROCHA DO NASCIMENTO CONCEIÇÃO', inspecionadoId: '23213825',
    finalidade: 'IS para conclusão de Curso de Formação', grupoFinalidade: 'Outros', situacao: 'finalizada', status: 'tis_assinado',
    dataEntrevista: '2026-11-24T09:00', dataLaudo: '2026-11-25', laudo: 'Inapto', tis: '026.000.1', peritoUid: '', bruto: {},
  },
  assinante: { uid: 'u', nome: 'Mauriston Renan Martins Silva', postoGraduacao: 'CT (Md)', cargo: 'Presidente', crmPe: '20.674', rqe: '16.460', rubrica: false, origem: 'presidente' },
});

const OBS = 'Conforme o disposto na alínea "b" do item 17.13.3 da DGPM-406 (9ª Revisão), os requerimentos serão dirigidos ao Titular do SDP, via Titular da OM do Aluno e deverão tramitar por Ofício com acesso restrito, acompanhados do resultado do exame de contraprova, sendo deferidos aqueles cujo laudo for negativo, recebendo o pertinente laudo de aptidão.';
const escapado = (t: string) => t.replace(/"/g, '&quot;');

describe('Termo de Cientificação de Recurso — Curso de Formação', () => {
  it('a observação padrão é exatamente o texto pedido', () => {
    expect(OBSERVACAO_CURSO_FORMACAO).toBe(OBS);
    expect(AJUSTES_PADRAO_DOCUMENTOS_IS.termoCursoFormacao.observacao).toBe(OBS);
  });
  it('título, declaração sem JSD, data do laudo, nº da IS e a observação como único aviso', () => {
    const h = htmlTermoCursoFormacaoIS(ctx());
    expect(h).toContain('TERMO DE CIENTIFICAÇÃO DE RECURSO - IS PARA CONCLUSÃO DE CURSO DE FORMAÇÃO');
    expect(h).toContain('HUMBERTO ROCHA DO NASCIMENTO CONCEIÇÃO');
    expect(h).toContain('direito de requerer recurso relativo ao laudo exarado na data de');
    expect(h).toContain('25NOV2026');
    expect(h).toContain('1258031');
    expect(h).not.toContain('JSD/COM3');
    expect(h).toContain(escapado(OBS));
    expect(h).not.toContain('Prazos para recursos');
    expect((h.match(/<li>/g) || []).length).toBe(1);
  });
  it('a observação pode ser ajustada pelo Admin; o Termo de Recurso comum não muda', () => {
    expect(htmlTermoCursoFormacaoIS(ctx({ observacao: 'Observação ajustada.' }))).toContain('Observação ajustada.');
    const comum = htmlTermoRecursoIS({ ...ctx(), is: { ...ctx().is, finalidade: 'Controle Periódico de Saúde', grupoFinalidade: 'Verificações e Términos' } });
    expect(comum).toContain('TERMO DE RECONHECIMENTO DE RECURSO');
    expect(comum).toContain('JSD/COM3');
  });
  it('tela de ajustes lista título e observação', () => {
    expect(CAMPOS_AJUSTES_DOCUMENTOS_IS.termoCursoFormacao.map(c => c.chave)).toEqual(['titulo', 'observacao']);
  });
});

describe('servidor: a IS lida do Firestore leva o Nº do TIS (senão o termo era recusado com "Só com o Nº do TIS")', () => {
  const dbCom = (dados: Record<string, unknown>) => ({
    collection: () => ({ doc: () => ({ get: async () => ({ exists: true, data: () => dados }) }) }),
  }) as never;
  const doc = { is: 1258031, inspecionado: 'GR X', inspecionadoId: '1', finalidade: 'IS para conclusão de Curso de Formação', grupoFinalidade: 'Outros', situacao: 'andamento', status: 'votacao_pendente', laudo: 'Inapto para Conclusão de Curso de Formação', dataLaudo: '2026-11-30', tis: '026.000.60278' };

  it('lerISDocumento devolve tis e o motivo de indisponibilidade fica nulo', async () => {
    const { lerISDocumento } = await import('../../servidor/documentos/is/servico');
    const { motivoDocumentoISIndisponivel } = await import('../documentosIS');
    const is = await lerISDocumento(dbCom(doc), '1258031');
    expect(is.tis).toBe('026.000.60278');
    expect(motivoDocumentoISIndisponivel('termoCursoFormacao', is)).toBeNull();
  });
  it('sem TIS gravado, continua indisponível', async () => {
    const { lerISDocumento } = await import('../../servidor/documentos/is/servico');
    const { motivoDocumentoISIndisponivel } = await import('../documentosIS');
    const is = await lerISDocumento(dbCom({ ...doc, tis: undefined }), '1258031');
    expect(is.tis).toBe('');
    expect(motivoDocumentoISIndisponivel('termoCursoFormacao', is)).toMatch(/TIS/);
  });
});
