import { describe, expect, it } from 'vitest';
import {
  bloqueioNoDia, cabeNoTurno, chaveSlot, chavesOcupadas, diasEntre, duracaoDoGrupo, slotsCobertos, slotsDoTurno,
  statusEfetivoIS, tisValido, turnoDoSlot, aguardaAgendamento, podeCancelarIS, statusAoAgendar, statusComGuiasExames,
  peritosDaIS, ehPresidenteJRS, principalDaJunta, ocupadosDe, alternarPeritoNaJunta, montarJuntaDaSelecao,
} from '../inspecoes';
import { cpfValido, extrairNomeInspecionado, formatCelular, formatNip } from '../format';

describe('prazos das IS', () => {
  it('conta dias corridos', () => {
    expect(diasEntre('2026-10-01', '2026-10-31')).toBe(30);
    expect(diasEntre('', '2026-10-31')).toBe(0);
  });
  it('aberta sem entrevista vira "atrasada" após 7 dias (60 em Benefícios)', () => {
    const base = { status: 'aberta' as const, dataAbertura: '2026-10-20' };
    expect(statusEfetivoIS(base, '2026-10-27')).toBe('aberta');
    expect(statusEfetivoIS(base, '2026-10-28')).toBe('atrasada');
    expect(statusEfetivoIS({ ...base, grupoFinalidade: 'Benefícios' }, '2026-10-28')).toBe('aberta');
    expect(statusEfetivoIS({ ...base, dataEntrevista: '2026-11-01T08:00' }, '2026-12-01')).toBe('aberta');
  });
  it('Realizando Exames: aguarda agendamento, não fica atrasada nem é cancelada pelo prazo', () => {
    const is = { status: 'realizando_exames' as const, dataAbertura: '2026-10-01' };
    expect(aguardaAgendamento('realizando_exames')).toBe(true);
    expect(aguardaAgendamento('aberta')).toBe(true);
    expect(aguardaAgendamento('agendada')).toBe(false);
    expect(statusComGuiasExames('aberta')).toBe(true);
    expect(statusComGuiasExames('realizando_exames')).toBe(true);
    expect(statusComGuiasExames('agendada')).toBe(true);
    expect(statusComGuiasExames('reagendada')).toBe(true);
    expect(statusComGuiasExames('faltou')).toBe(false);
    expect(statusComGuiasExames('conclusao_pendente')).toBe(false);
    expect(statusComGuiasExames('tis_assinado')).toBe(false);
    expect(statusEfetivoIS(is, '2026-11-15')).toBe('realizando_exames');
    expect(podeCancelarIS(is, '2026-11-15')).toBe(false);
    expect(podeCancelarIS({ ...is, status: 'aberta' }, '2026-11-15')).toBe(true);
    expect(statusAoAgendar(is, '2026-11-20T08:00')).toBe('agendada');
  });
});

describe('agenda', () => {
  it('slots de 20 min por turno', () => {
    expect(slotsDoTurno('manha')[0]).toBe('07:30');
    expect(turnoDoSlot('13:20')).toBe('tarde');
    expect(turnoDoSlot('12:30')).toBeNull();
  });
  it('a duração depende do grupo da finalidade', () => {
    expect(duracaoDoGrupo('Benefícios')).toBe(60);
    expect(duracaoDoGrupo('Verificações e Términos')).toBe(30);
    expect(duracaoDoGrupo('Outra')).toBe(20);
  });
  it('a IS ocupa todos os slots que toca e precisa caber no turno', () => {
    expect(slotsCobertos('08:00', 60)).toEqual(['08:00', '08:20', '08:40']);
    expect(cabeNoTurno('11:20', 60)).toBe(false);
    expect(cabeNoTurno('11:00', 60)).toBe(true);
    expect(chaveSlot('p1', '2026-11-03T08:00')).toBe('p1__2026-11-03T08-00');
    expect(chavesOcupadas('p1', '2026-11-03T08:00', 30)).toEqual(['p1__2026-11-03T08-00', 'p1__2026-11-03T08-20']);
  });
  it('bloqueio de período vale do início ao fim', () => {
    const b = { data: '2026-11-03', dataFim: '2026-11-05' };
    expect(bloqueioNoDia(b, '2026-11-04')).toBe(true);
    expect(bloqueioNoDia(b, '2026-11-06')).toBe(false);
  });
  it('valida o Nº do TIS', () => {
    expect(tisValido('026.000.123')).toBe(true);
    expect(tisValido('026.001.123')).toBe(false);
  });
});

describe('IS em junta (agendamento para mais de um médico)', () => {
  const julio = { uid: 'julio', nome: 'CT JÚLIO CÉSAR', gmail: 'julio@x.com' };
  const mauriston = { uid: 'mauriston', nome: 'CT MAURISTON', gmail: 'mauriston@x.com' };
  const monica = { uid: 'monica', nome: 'CT MONICA VIRGINIA', gmail: 'monica@x.com' };

  it('ehPresidenteJRS reconhece só o Mauriston, por acento/caixa', () => {
    expect(ehPresidenteJRS('CT MAURISTON')).toBe(true);
    expect(ehPresidenteJRS('ct mauriston')).toBe(true);
    expect(ehPresidenteJRS('CT JÚLIO CÉSAR')).toBe(false);
  });

  it('principalDaJunta: o Presidente se estiver na junta, senão o 1º escolhido', () => {
    expect(principalDaJunta([julio, mauriston, monica]).uid).toBe('mauriston');
    expect(principalDaJunta([julio, monica]).uid).toBe('julio');
  });

  it('peritosDaIS: a junta quando houver, senão só o principal', () => {
    expect(peritosDaIS({ peritoUid: 'julio', peritosJunta: [julio, mauriston] })).toEqual(['julio', 'mauriston']);
    expect(peritosDaIS({ peritoUid: 'julio' })).toEqual(['julio']);
    expect(peritosDaIS({ peritoUid: '' })).toEqual([]);
  });

  it('ocupadosDe considera o slot de todos os peritos da junta', () => {
    const is = { id: '1', peritoUid: 'julio', peritosJunta: [julio, mauriston], dataEntrevista: '2026-12-03T08:00', status: 'agendada', grupoFinalidade: '' };
    const ocupados = ocupadosDe([is]);
    expect(ocupados.has(chaveSlot('julio', '2026-12-03T08:00'))).toBe(true);
    expect(ocupados.has(chaveSlot('mauriston', '2026-12-03T08:00'))).toBe(true);
  });

  it('alternarPeritoNaJunta: acrescenta se ausente, remove se já escolhido, preserva a ordem', () => {
    expect(alternarPeritoNaJunta([], 'julio')).toEqual(['julio']);
    expect(alternarPeritoNaJunta(['julio'], 'mauriston')).toEqual(['julio', 'mauriston']);
    expect(alternarPeritoNaJunta(['julio', 'mauriston'], 'julio')).toEqual(['mauriston']);
  });

  // montarJuntaDaSelecao recebe candidatos como PeritoIS (uid/usuario/gmail); o "nome" da junta vem do login (usuario).
  const candJulio = { uid: 'julio', usuario: 'CT JÚLIO CÉSAR', gmail: 'julio@x.com' };
  const candMauriston = { uid: 'mauriston', usuario: 'CT MAURISTON', gmail: 'mauriston@x.com' };

  it('montarJuntaDaSelecao: sem ninguém, principal nulo', () => {
    expect(montarJuntaDaSelecao([], [candJulio, candMauriston])).toEqual({ principal: null });
  });

  it('montarJuntaDaSelecao: um só perito, sem peritosJunta (não é uma junta)', () => {
    const r = montarJuntaDaSelecao(['julio'], [candJulio, candMauriston]);
    expect(r.principal).toEqual({ uid: 'julio', nome: 'CT JÚLIO CÉSAR', gmail: 'julio@x.com' });
    expect(r.peritosJunta).toBeUndefined();
  });

  it('montarJuntaDaSelecao: 2+ peritos — principal é o Presidente (Mauriston), mesmo escolhido depois', () => {
    const r = montarJuntaDaSelecao(['julio', 'mauriston'], [candJulio, candMauriston]);
    expect(r.principal?.uid).toBe('mauriston');
    expect(r.peritosJunta).toEqual([
      { uid: 'julio', nome: 'CT JÚLIO CÉSAR', gmail: 'julio@x.com' },
      { uid: 'mauriston', nome: 'CT MAURISTON', gmail: 'mauriston@x.com' },
    ]);
  });

  it('montarJuntaDaSelecao: ignora uid que não está entre os candidatos', () => {
    const r = montarJuntaDaSelecao(['julio', 'inexistente'], [candJulio, candMauriston]);
    expect(r.principal?.uid).toBe('julio');
    expect(r.peritosJunta).toBeUndefined();
  });
});

describe('formatação', () => {
  it('NIP, celular e nome do inspecionado', () => {
    expect(formatNip('12345678')).toBe('12.3456.78');
    expect(formatCelular('81987654321')).toBe('(81) 98765-4321');
    expect(extrairNomeInspecionado('CT (Md) 12.3456.78 FULANO DE TAL')).toBe('FULANO DE TAL');
  });
  it('dígitos verificadores do CPF', () => {
    expect(cpfValido('529.982.247-25')).toBe(true);
    expect(cpfValido('529.982.247-24')).toBe(false);
    expect(cpfValido('111.111.111-11')).toBe(false);
  });
});

describe('dia de concurso', () => {
  it('ocupa a manhã até 10:50; os 3 últimos slots ficam livres', async () => {
    const { bloqueioAtinge, fimDoDiaDeConcurso } = await import('../inspecoes');
    const { bloqueiosDeConcursos } = await import('../../services/agendaConcursos');
    expect(fimDoDiaDeConcurso()).toBe('10:50');
    const [b] = bloqueiosDeConcursos([{ chave: 'c|2026-11-20', concursoId: 'c', nome: 'CPAEAM', data: '2026-11-20', total: 10, candidatos: [], encerrado: false }]);
    expect(bloqueioAtinge(b, 'p1', '2026-11-20', '07:30')).toBe(true);
    expect(bloqueioAtinge(b, 'p1', '2026-11-20', '10:30')).toBe(true);
    expect(['10:50', '11:10', '11:30'].map(h => bloqueioAtinge(b, 'p1', '2026-11-20', h))).toEqual([false, false, false]);
    expect(bloqueioAtinge(b, 'p1', '2026-11-20', '13:00')).toBe(false);
  });
});
