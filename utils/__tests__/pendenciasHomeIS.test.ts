import { describe, it, expect } from 'vitest';
import { aberturaPendente, conclusaoPendenteAntiga, faltaNaoCancelada, detalheMinutaMsg, finalizadaPelaJSD, guiasEnvioPendenteLote, guiasPendenteLote, nacAtrasado, semAgendamentoNoPrazo, semMinutaMsg } from '../pendenciasHomeIS';

const HOJE = '2026-11-23'; // segunda
const FINALIDADE_COM_EXAMES = 'Deixar o SAM';
describe('pendências da Início (IS)', () => {
  it('e-mail de abertura: IS aberta sem e-mail enviado (inclusive importada em lote)', () => {
    expect(aberturaPendente({ situacao: 'aberta' })).toBe(true);
    expect(aberturaPendente({ situacao: 'aberta', emailAberturaPara: 'a@b.c' })).toBe(false);
    expect(aberturaPendente({ situacao: 'andamento' })).toBe(false);
    expect(aberturaPendente({ situacao: 'aberta', importadaEmLote: true })).toBe(true);
  });
  it('guias de exames pendentes de gerar: só IS importada em lote, ainda aberta, com exames mínimos', () => {
    const is = { situacao: 'aberta', finalidade: FINALIDADE_COM_EXAMES, importadaEmLote: true };
    expect(guiasPendenteLote(is)).toBe(true);
    expect(guiasPendenteLote({ ...is, importadaEmLote: false })).toBe(false);
    expect(guiasPendenteLote({ ...is, situacao: 'finalizada' })).toBe(false);
    expect(guiasPendenteLote({ ...is, guiasExames: { caminho: 'x' } })).toBe(false);
    expect(guiasPendenteLote({ ...is, finalidade: 'Verificação qualquer' })).toBe(false);
  });
  it('envio de guias pendente: só IS importada em lote, "Aberta" (sem agendamento), com guias geradas e não enviadas', () => {
    const is = { situacao: 'aberta', importadaEmLote: true, guiasExames: { caminho: 'x' } };
    expect(guiasEnvioPendenteLote(is)).toBe(true);
    expect(guiasEnvioPendenteLote({ ...is, importadaEmLote: false })).toBe(false);
    expect(guiasEnvioPendenteLote({ ...is, guiasExames: undefined })).toBe(false);
    expect(guiasEnvioPendenteLote({ ...is, emailGuiasInspecionadoEm: '2026-12-10' })).toBe(false);
    expect(guiasEnvioPendenteLote({ ...is, guiasEntregues: true, guiasEntreguesVia: 'email' })).toBe(false);
    // Agendada (já tem data de entrevista) ou finalizada: as guias pedem os exames para o dia da entrevista, então
    // não fazem mais sentido depois do agendamento.
    expect(guiasEnvioPendenteLote({ ...is, situacao: 'andamento' })).toBe(false);
    expect(guiasEnvioPendenteLote({ ...is, situacao: 'finalizada' })).toBe(false);
  });
  it('sem agendamento: >7 dias úteis, sem guias; Benefícios 60 dias', () => {
    const is = { situacao: 'aberta', dataAbertura: '2026-11-03', grupoFinalidade: 'VERIFICAÇÕES & TÉRMINOS' };
    expect(semAgendamentoNoPrazo(is, HOJE)).toBe(true);
    expect(semAgendamentoNoPrazo({ ...is, dataAbertura: '2026-11-18' }, HOJE)).toBe(false);
    expect(semAgendamentoNoPrazo({ ...is, guiasEntregues: true }, HOJE)).toBe(false);
    expect(semAgendamentoNoPrazo({ ...is, dataEntrevista: '2026-11-30' }, HOJE)).toBe(false);
    expect(semAgendamentoNoPrazo({ ...is, grupoFinalidade: 'BENEFÍCIOS' }, HOJE)).toBe(false);
    expect(semAgendamentoNoPrazo({ ...is, grupoFinalidade: 'BENEFÍCIOS', dataAbertura: '2026-08-01' }, HOJE)).toBe(true);
  });
  it('conclusão pendente: entrevista há mais de 20 dias e sem laudo', () => {
    const is = { status: 'conclusao_pendente', dataEntrevista: '2026-10-30T09:00', laudo: '' };
    expect(conclusaoPendenteAntiga(is, HOJE)).toBe(true);
    expect(conclusaoPendenteAntiga({ ...is, dataEntrevista: '2026-11-10T09:00' }, HOJE)).toBe(false);
    expect(conclusaoPendenteAntiga({ ...is, laudo: 'Apto' }, HOJE)).toBe(false);
  });
  it('sem minuta MSG: exclui finalizada pela JSD, cancelada e as que já têm mensagem', () => {
    const vdf = { situacao: 'finalizada', status: 'tis_assinado', finalidade: 'Controle Periódico de Saúde', grupoFinalidade: 'VERIFICAÇÕES & TÉRMINOS', laudo: 'Apto', ds1a: '2026Z12DAEA' };
    expect(semMinutaMsg(vdf, false)).toBe(true);
    expect(semMinutaMsg(vdf, true)).toBe(false);
    expect(semMinutaMsg({ ...vdf, status: 'cancelada' }, false)).toBe(false);
    const ben = { situacao: 'finalizada', status: 'tis_assinado', finalidade: 'Isenção de Imposto de Renda', grupoFinalidade: 'BENEFÍCIOS', ds1a: '2026Z12DAEA', laudo: 'Tem histórico médico de Neoplasia Maligna, doença especificada na Lei 7.713/1988.' };
    expect(finalizadaPelaJSD(ben, { rm1: true })).toBe(true);
    expect(semMinutaMsg(ben, false, { rm1: true })).toBe(false);
    expect(semMinutaMsg(ben, false, { tipo: 'pensionista' })).toBe(true);
    const inc = { ...vdf, finalidade: 'Verificação de Deficiência Funcional', laudo: 'Incapaz definitivamente para o SAM', tis: '026.001.1' };
    expect(semMinutaMsg(inc, false)).toBe(false);
  });
  it('sem minuta MSG: IS sem Código DS-1A (ex.: importada por CSV só com o Nº do TIS) não gera pendência', () => {
    const csv = { situacao: 'finalizada', status: 'tis_assinado', finalidade: 'Controle trienal', grupoFinalidade: 'Controle Periódico', laudo: 'Apto para Controle trienal', tis: '026.000.56199', ds1a: '' };
    expect(semMinutaMsg(csv, false)).toBe(false);
    expect(semMinutaMsg({ ...csv, ds1a: '   ' }, false)).toBe(false);
    expect(semMinutaMsg({ ...csv, ds1a: '2026Z12DAEA' }, false)).toBe(true);
  });
  it('sem minuta MSG: exceção à exceção — ds1aPendenteLote entra na pendência mesmo sem DS-1A', () => {
    const csv = { situacao: 'finalizada', status: 'tis_assinado', finalidade: 'Controle trienal', grupoFinalidade: 'Controle Periódico', laudo: 'Apto para Controle trienal', tis: '026.000.56199', ds1a: '' };
    expect(semMinutaMsg({ ...csv, ds1aPendenteLote: true }, false)).toBe(true);
    expect(semMinutaMsg({ ...csv, ds1aPendenteLote: true }, true)).toBe(false);
    expect(semMinutaMsg({ ...csv, ds1aPendenteLote: true, status: 'cancelada' }, false)).toBe(false);
  });
  it('linha da pendência de Minuta MSG: nº da IS e a finalidade', () => {
    expect(detalheMinutaMsg({ is: 1224732, finalidade: 'Controle trienal' })).toBe('IS 1224732 · Controle trienal');
    expect(detalheMinutaMsg({ is: 1224732, finalidade: '' })).toBe('IS 1224732');
  });
  it('falta registrada ainda não cancelada', () => {
    expect(faltaNaoCancelada({ status: 'faltou' })).toBe(true);
    expect(faltaNaoCancelada({ status: 'cancelada' })).toBe(false);
  });
  it('NAC: só quando a IS mais antiga da lista passou de 7 dias', () => {
    const base = { situacao: 'finalizada', status: 'tis_assinado', grupoFinalidade: 'VERIFICAÇÕES & TÉRMINOS' };
    expect(nacAtrasado([{ ...base, dataLaudo: '2026-11-10' }, { ...base, dataLaudo: '2026-11-20' }], HOJE)).toBe(true);
    expect(nacAtrasado([{ ...base, dataLaudo: '2026-11-20' }], HOJE)).toBe(false);
    expect(nacAtrasado([], HOJE)).toBe(false);
  });
});
