import { describe, expect, it } from 'vitest';
import {
  contarISPorDia, diasDisponiveisDoMes, estadoDoSlot, estadoDoSlotJunta, estadoDoSlotJuntaComMonica, estadoSlotExtraMonica, ehQuartaDeManha,
  gradeDoMes, peritosLivresNoDia, proximaDataLivre, slotsExtraMonicaQuartaManha, slotsLivresDoDia, slotsLivresDoDiaJunta, slotsLivresDoDiaJuntaComMonica,
} from '../disponibilidadeAgenda';
import { chavesOcupadas, slotsDoTurno, type BloqueioAgenda, type ConfigAgenda } from '../inspecoes';

// 2026-11-16 é segunda-feira; 2026-11-17 terça; 2026-11-21/22 fim de semana.
const config: ConfigAgenda = {
  ana: { '1': { manha: true }, '3': { tarde: true } },
  bia: { '2': { manha: true, tarde: true } },
};
const vazio = { config, bloqueios: [] as BloqueioAgenda[], ocupados: new Set<string>() };
const ana = { uid: 'ana' };
const bia = { uid: 'bia' };

describe('slots livres do perito', () => {
  it('só os turnos configurados no dia da semana', () => {
    expect(slotsLivresDoDia('ana', '2026-11-16', config, [], new Set())).toEqual(slotsDoTurno('manha'));
    expect(slotsLivresDoDia('ana', '2026-11-17', config, [], new Set())).toEqual([]);
    expect(slotsLivresDoDia('bia', '2026-11-21', config, [], new Set())).toEqual([]);
  });
  it('bloqueio de turno e slot ocupado tiram horários', () => {
    const bloqueio: BloqueioAgenda = { id: 'b', data: '2026-11-16', turno: 'manha', peritoUid: 'ana', motivo: 'Férias' };
    expect(slotsLivresDoDia('ana', '2026-11-16', config, [bloqueio], new Set())).toEqual([]);
    const primeiro = slotsDoTurno('manha')[0];
    const ocupados = new Set(chavesOcupadas('ana', `2026-11-16T${primeiro}`, 20));
    expect(estadoDoSlot('ana', '2026-11-16', primeiro, true, [], ocupados)).toBe('ocupado');
    expect(slotsLivresDoDia('ana', '2026-11-16', config, [], ocupados)).not.toContain(primeiro);
  });
  it('bloqueio de todos os peritos ("*") atinge qualquer um', () => {
    const b: BloqueioAgenda = { id: 'x', data: '2026-11-17', turno: 'dia', peritoUid: '*', motivo: 'Feriado' };
    expect(peritosLivresNoDia([ana, bia], '2026-11-17', { ...vazio, bloqueios: [b] })).toEqual([]);
  });
});

describe('peritos e dias disponíveis do AMP', () => {
  it('peritos com horário livre no dia', () => {
    expect(peritosLivresNoDia([ana, bia], '2026-11-16', vazio)).toEqual([ana]);
    expect(peritosLivresNoDia([ana, bia], '2026-11-17', vazio)).toEqual([bia]);
    expect(peritosLivresNoDia([ana, bia], '2026-11-20', vazio)).toEqual([]);
  });
  it('dias do mês habilitados (seg, ter e qua), a partir do mínimo', () => {
    const dias = diasDisponiveisDoMes('2026-11-15', [ana, bia], vazio, '2026-11-15');
    expect([...dias].slice(0, 3)).toEqual(['2026-11-16', '2026-11-17', '2026-11-18']);
    expect(dias.has('2026-11-10')).toBe(false);
    expect(dias.has('2026-11-19')).toBe(false);
    expect([...dias].every(d => d.startsWith('2026-11'))).toBe(true);
    expect(diasDisponiveisDoMes('2026-11-01', [], vazio).size).toBe(0);
  });
  it('próxima data livre', () => {
    expect(proximaDataLivre('2026-11-19', [ana, bia], vazio)).toBe('2026-11-23');
    expect(proximaDataLivre('2026-11-19', [bia], vazio)).toBe('2026-11-24');
    expect(proximaDataLivre('2026-11-19', [], vazio)).toBe('');
    expect(proximaDataLivre('2026-11-19', [{ uid: 'sem-turno' }], vazio, 30)).toBe('');
  });
});

describe('grade do mês', () => {
  it('começa na segunda e cobre o mês inteiro em semanas completas', () => {
    const g = gradeDoMes('2026-11-15');
    expect(g[0]).toBe('2026-10-26');
    expect(g.length % 7).toBe(0);
    expect(g).toContain('2026-11-30');
    expect(g.filter(d => d.startsWith('2026-11'))).toHaveLength(30);
  });
  it('fevereiro de 2027 cabe em 4 linhas, mas a grade tem no mínimo 5', () => {
    expect(gradeDoMes('2027-02-01')).toHaveLength(35);
  });
});

describe('contagem de IS agendadas por dia', () => {
  const lista = [
    { id: '1', amp: 'JRS', dataEntrevista: '2026-11-16T08:00', status: 'agendada' },
    { id: '2', amp: 'JRS', dataEntrevista: '2026-11-16T09:00', status: 'reagendada' },
    { id: '3', amp: 'MPI', dataEntrevista: '2026-11-16T08:00', status: 'agendada' },
    { id: '4', amp: 'JRS', dataEntrevista: '2026-11-17T08:00', status: 'cancelada' },
    { id: '5', amp: 'JRS', dataEntrevista: '', status: 'aberta' },
  ];
  it('conta por dia, ignorando canceladas e sem entrevista', () => {
    const m = contarISPorDia(lista);
    expect(m.get('2026-11-16')).toBe(3);
    expect(m.has('2026-11-17')).toBe(false);
  });
  it('filtra pelo AMP e ignora a IS reagendada', () => {
    expect(contarISPorDia(lista, { amp: 'JRS' }).get('2026-11-16')).toBe(2);
    expect(contarISPorDia(lista, { amp: 'JRS', ignorarId: '1' }).get('2026-11-16')).toBe(1);
    expect(contarISPorDia(lista, { amp: 'MPI' }).get('2026-11-16')).toBe(1);
  });
});

describe('disponibilidade de uma junta (IS para mais de um médico, só Admin)', () => {
  // 2026-11-16 é segunda: só ana atende (manhã); bia não atende nesse dia (config acima).
  it('estadoDoSlotJunta: o pior estado entre os peritos — "fora" quando um deles não atende no dia', () => {
    const primeiro = slotsDoTurno('manha')[0];
    const atende = (uid: string) => uid === 'ana';
    expect(estadoDoSlotJunta(['ana'], '2026-11-16', primeiro, atende, [], new Set())).toBe('livre');
    expect(estadoDoSlotJunta(['ana', 'bia'], '2026-11-16', primeiro, atende, [], new Set())).toBe('fora');
  });
  it('estadoDoSlotJunta: ocupado para qualquer um dos peritos vale para a junta toda', () => {
    const primeiro = slotsDoTurno('manha')[0];
    const ocupados = new Set(chavesOcupadas('ana', `2026-11-16T${primeiro}`, 20));
    expect(estadoDoSlotJunta(['ana', 'bia'], '2026-11-16', primeiro, () => true, [], ocupados)).toBe('ocupado');
  });
  it('slotsLivresDoDiaJunta: só os horários livres para todos os peritos da junta', () => {
    const configJunta: ConfigAgenda = { ana: { '1': { manha: true } }, bia: { '1': { manha: true } } };
    expect(slotsLivresDoDiaJunta(['ana', 'bia'], '2026-11-16', configJunta, [], new Set())).toEqual(slotsDoTurno('manha'));
    expect(slotsLivresDoDiaJunta(['ana', 'bia'], '2026-11-16', config, [], new Set())).toEqual([]);
  });
});

describe('exceção pontual: Monica Virginia, quartas de manhã (só Admin, só acompanhada)', () => {
  // 2026-11-18 é quarta-feira; monica não atende esse turno (config vazio para ela).
  const QUARTA = '2026-11-18';
  const configSemMonica: ConfigAgenda = { ana: { '3': { manha: true } } };
  const usuarioDoUid = (uid: string) => (uid === 'monica' ? 'CT MONICA VIRGINIA' : uid);

  it('ehQuartaDeManha: só quarta e só o turno da manhã', () => {
    expect(ehQuartaDeManha(QUARTA, 'manha')).toBe(true);
    expect(ehQuartaDeManha(QUARTA, 'tarde')).toBe(false);
    expect(ehQuartaDeManha('2026-11-16', 'manha')).toBe(false);
  });

  it('slotsExtraMonicaQuartaManha: sem Admin, nenhum; sem acompanhante, só 11:10 e 11:30', () => {
    expect(slotsExtraMonicaQuartaManha(false, false)).toEqual([]);
    expect(slotsExtraMonicaQuartaManha(false, true)).toEqual([]);
    expect(slotsExtraMonicaQuartaManha(true, false)).toEqual(['11:10', '11:30']);
    expect(slotsExtraMonicaQuartaManha(true, true)).toEqual(['11:10', '11:30', '11:50', '12:10']);
  });

  it('estadoSlotExtraMonica: para ela, bypassa turnoAtende e cabeNoTurno, mas respeita bloqueio e ocupação', () => {
    expect(estadoSlotExtraMonica('monica', QUARTA, '12:10', true, false, [], new Set())).toBe('livre');
    const bloqueio: BloqueioAgenda = { id: 'b', data: QUARTA, turno: 'manha', peritoUid: 'monica', motivo: 'Férias' };
    expect(estadoSlotExtraMonica('monica', QUARTA, '11:10', true, false, [bloqueio], new Set())).toBe('bloqueado');
    const ocupados = new Set(chavesOcupadas('monica', `${QUARTA}T11:50`, 20));
    expect(estadoSlotExtraMonica('monica', QUARTA, '11:50', true, false, [], ocupados)).toBe('ocupado');
  });

  it('estadoSlotExtraMonica: para quem a acompanha, bypassa só cabeNoTurno — ainda exige turnoAtende', () => {
    expect(estadoSlotExtraMonica('ana', QUARTA, '12:10', false, true, [], new Set())).toBe('livre');
    expect(estadoSlotExtraMonica('ana', QUARTA, '12:10', false, false, [], new Set())).toBe('fora');
  });

  it('estadoDoSlotJuntaComMonica: sozinha não aparece como livre fora de 11:10/11:30, mesmo sendo Admin', () => {
    const atende = () => false;
    expect(estadoDoSlotJuntaComMonica(['monica'], QUARTA, '11:10', atende, usuarioDoUid, [], new Set(), true)).toBe('livre');
    expect(estadoDoSlotJuntaComMonica(['monica'], QUARTA, '11:50', atende, usuarioDoUid, [], new Set(), true)).toBe('fora');
  });

  it('estadoDoSlotJuntaComMonica: acompanhada por 1+ perito, 11:50 e 12:10 também ficam livres', () => {
    const atende = (uid: string) => uid === 'ana';
    expect(estadoDoSlotJuntaComMonica(['monica', 'ana'], QUARTA, '11:50', atende, usuarioDoUid, [], new Set(), true)).toBe('livre');
    expect(estadoDoSlotJuntaComMonica(['monica', 'ana'], QUARTA, '12:10', atende, usuarioDoUid, [], new Set(), true)).toBe('livre');
  });

  it('estadoDoSlotJuntaComMonica: sem ser Admin, a exceção não vale (continua "fora")', () => {
    const atende = (uid: string) => uid === 'ana';
    expect(estadoDoSlotJuntaComMonica(['monica', 'ana'], QUARTA, '11:10', atende, usuarioDoUid, [], new Set(), false)).toBe('fora');
  });

  it('slotsLivresDoDiaJuntaComMonica: sem outro perito, só 11:10 e 11:30 entram na lista', () => {
    const horarios = slotsLivresDoDiaJuntaComMonica(['monica'], QUARTA, configSemMonica, usuarioDoUid, [], new Set(), true);
    expect(horarios).toEqual(['11:10', '11:30']);
  });

  it('slotsLivresDoDiaJuntaComMonica: junta acompanhada (ana atende quarta de manhã) só tem os 4 extras livres — fora deles, Monica continua "fora"', () => {
    const horarios = slotsLivresDoDiaJuntaComMonica(['monica', 'ana'], QUARTA, configSemMonica, usuarioDoUid, [], new Set(), true);
    expect(horarios).toEqual(['11:10', '11:30', '11:50', '12:10']);
  });

  it('slotsLivresDoDiaJuntaComMonica: junta sem Monica funciona como slotsLivresDoDiaJunta normal', () => {
    const horarios = slotsLivresDoDiaJuntaComMonica(['ana'], QUARTA, configSemMonica, usuarioDoUid, [], new Set(), true);
    expect(horarios).toEqual(slotsDoTurno('manha'));
  });
});
