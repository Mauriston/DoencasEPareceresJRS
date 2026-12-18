// Ficheiro: utils/disponibilidadeAgenda.ts
// Regras puras da disponibilidade da agenda das IS, usadas no campo "Data Entrevista" (cadastro e
// agendamento): estado de cada slot de 20 min de um perito (turno configurado pelo Admin, bloqueios e
// slots já ocupados por outras IS), os horários livres do dia, os peritos do AMP com horário livre num
// dia, os dias do mês que podem ser escolhidos e a contagem de IS já agendadas por dia.
import {
  TURNOS, slotsDoTurno, ehDiaUtil, peritoAtendeNoTurno, bloqueioAtinge, chaveSlot, slotsCobertos, cabeNoTurno,
  DURACAO_SLOT_MIN, somarDias, inicioDaSemana, inicioDoMes, dataDeEntrevista, diaDaSemana,
  type BloqueioAgenda, type ConfigAgenda, type EstadoSlot, type Turno,
} from './inspecoes';
import { ehMonicaVirginia } from './agendaJrsMpi';

/** Estado de um horário (hh:mm) de início de entrevista para o perito no dia. */
export const estadoDoSlot = (
  peritoUid: string, data: string, hhmm: string, turnoAtende: boolean,
  bloqueios: BloqueioAgenda[], ocupados: Set<string>, duracao: number = DURACAO_SLOT_MIN,
): EstadoSlot => {
  if (!turnoAtende) return 'fora';
  // A entrevista (20, 30 ou 60 min) ocupa os slots que toca; todos precisam estar livres e dentro do turno.
  if (!cabeNoTurno(hhmm, duracao)) return 'nao_cabe';
  const cobertos = slotsCobertos(hhmm, duracao);
  if (cobertos.some(h => bloqueios.some(b => bloqueioAtinge(b, peritoUid, data, h)))) return 'bloqueado';
  if (cobertos.some(h => ocupados.has(chaveSlot(peritoUid, `${data}T${h}`)))) return 'ocupado';
  return 'livre';
};

/** Horários (hh:mm) livres de um perito num dia: turno configurado, sem bloqueio e sem outra IS. */
export const slotsLivresDoDia = (peritoUid: string, data: string, config: ConfigAgenda, bloqueios: BloqueioAgenda[], ocupados: Set<string>, duracao: number = DURACAO_SLOT_MIN): string[] => {
  if (!ehDiaUtil(data)) return [];
  return TURNOS.flatMap(t => {
    const atende = peritoAtendeNoTurno(config, peritoUid, data, t.id);
    return slotsDoTurno(t.id).filter(h => estadoDoSlot(peritoUid, data, h, atende, bloqueios, ocupados, duracao) === 'livre');
  });
};

/** Ordem de "quão ruim" é um estado, para resumir o de uma junta (o pior entre os peritos ganha). */
const PRIORIDADE_ESTADO: EstadoSlot[] = ['nao_cabe', 'bloqueado', 'ocupado', 'fora', 'livre'];

/**
 * Estado de um horário para TODOS os peritos de uma junta (IS agendada para mais de um médico ao mesmo
 * tempo, só Admin): livre só quando livre para cada um deles; senão o pior estado entre eles.
 */
export const estadoDoSlotJunta = (
  peritoUids: string[], data: string, hhmm: string, turnoAtende: (peritoUid: string) => boolean,
  bloqueios: BloqueioAgenda[], ocupados: Set<string>, duracao: number = DURACAO_SLOT_MIN,
): EstadoSlot => {
  const estados = peritoUids.map(uid => estadoDoSlot(uid, data, hhmm, turnoAtende(uid), bloqueios, ocupados, duracao));
  return PRIORIDADE_ESTADO.find(e => estados.includes(e))!;
};

/** Horários (hh:mm) livres de uma junta num dia: só os em que todos os peritos estão livres. */
export const slotsLivresDoDiaJunta = (
  peritoUids: string[], data: string, config: ConfigAgenda, bloqueios: BloqueioAgenda[], ocupados: Set<string>, duracao: number = DURACAO_SLOT_MIN,
): string[] => {
  if (!ehDiaUtil(data)) return [];
  return TURNOS.flatMap(t => slotsDoTurno(t.id).filter(h =>
    estadoDoSlotJunta(peritoUids, data, h, uid => peritoAtendeNoTurno(config, uid, data, t.id), bloqueios, ocupados, duracao) === 'livre'));
};

// ---------------------------------------------------------------------------
// Exceção pontual: Monica Virginia, quartas de manhã (só Admin, só acompanhada)
// ---------------------------------------------------------------------------

/** Horários (hh:mm) extras de Monica Virginia nas quartas de manhã: 11:10 e 11:30 sempre; 11:50 e 12:10 só
 * quando ela é escolhida junto de 1+ outro perito nesse mesmo horário (nunca sozinha). O atendimento dela aí vai
 * até 12:30 (12:10 + 20 min), sem mudar o turno da manhã (07:30–12:00) de ninguém mais. */
export const SLOTS_EXTRA_MONICA_QUARTA = ['11:10', '11:30', '11:50', '12:10'] as const;
const SLOTS_EXTRA_MONICA_SO_ACOMPANHADA = new Set<string>(['11:50', '12:10']);

/** Quarta-feira (dia 3), turno da manhã: janela em que vale a exceção de Monica Virginia. */
export const ehQuartaDeManha = (data: string, turno: Turno): boolean => turno === 'manha' && diaDaSemana(data) === 3;

/**
 * Horários extras de Monica Virginia disponíveis numa quarta de manhã (`souAdmin`: a exceção só existe no
 * caminho do Admin — para os demais perfis ela continua sem atender esse turno). `acompanhada`: 1+ outro perito
 * já escolhido nesse mesmo horário (junta) — sem isso, só 11:10 e 11:30 aparecem.
 */
export const slotsExtraMonicaQuartaManha = (souAdmin: boolean, acompanhada: boolean): string[] =>
  souAdmin ? SLOTS_EXTRA_MONICA_QUARTA.filter(h => acompanhada || !SLOTS_EXTRA_MONICA_SO_ACOMPANHADA.has(h)) : [];

/**
 * Estado de um perito num horário extra de Monica Virginia numa quarta de manhã (ver `slotsExtraMonicaQuartaManha`):
 * a entrevista conjunta vai até 12:30 ali, então o fim do turno geral (12:00) não vale nesse horário para ninguém
 * da junta — `cabeNoTurno` é sempre bypassado. `turnoAtende` só é exigido de quem não é ela (ela não atende esse
 * turno, mas quem a acompanha precisa atender normalmente). Bloqueio e ocupação continuam valendo para todos.
 */
export const estadoSlotExtraMonica = (
  peritoUid: string, data: string, hhmm: string, ehMonica: boolean, turnoAtende: boolean,
  bloqueios: BloqueioAgenda[], ocupados: Set<string>, duracao: number = DURACAO_SLOT_MIN,
): EstadoSlot => {
  if (!ehMonica && !turnoAtende) return 'fora';
  const cobertos = slotsCobertos(hhmm, duracao);
  if (cobertos.some(h => bloqueios.some(b => bloqueioAtinge(b, peritoUid, data, h)))) return 'bloqueado';
  if (cobertos.some(h => ocupados.has(chaveSlot(peritoUid, `${data}T${h}`)))) return 'ocupado';
  return 'livre';
};

/**
 * Como `estadoDoSlotJunta`, mas com a exceção de Monica Virginia nas quartas de manhã plugada: quando o horário é
 * um dos extras dela nesse dia (acompanhada pelos demais peritos da junta), usa `estadoSlotExtraMonica` para
 * **todos** os peritos da junta (o fim do turno geral não vale ali, só para esse horário); fora desses horários
 * continua pela regra geral (`estadoDoSlot`).
 */
export const estadoDoSlotJuntaComMonica = (
  peritoUids: string[], data: string, hhmm: string, turnoAtende: (peritoUid: string) => boolean,
  usuarioDoUid: (peritoUid: string) => string, bloqueios: BloqueioAgenda[], ocupados: Set<string>, souAdmin: boolean, duracao: number = DURACAO_SLOT_MIN,
): EstadoSlot => {
  const acompanhada = peritoUids.length > 1;
  const extrasMonica = ehQuartaDeManha(data, 'manha') ? slotsExtraMonicaQuartaManha(souAdmin, acompanhada) : [];
  const estados = peritoUids.map(uid => (extrasMonica.includes(hhmm)
    ? estadoSlotExtraMonica(uid, data, hhmm, ehMonicaVirginia(usuarioDoUid(uid)), turnoAtende(uid), bloqueios, ocupados, duracao)
    : estadoDoSlot(uid, data, hhmm, turnoAtende(uid), bloqueios, ocupados, duracao)));
  return PRIORIDADE_ESTADO.find(e => estados.includes(e))!;
};

/**
 * Como `slotsLivresDoDiaJunta`, com os horários extras de Monica Virginia numa quarta de manhã quando ela está
 * na junta (`usuarioDoUid`: login de cada uid, para identificá-la — ver `ehMonicaVirginia`). `souAdmin`/junta
 * acompanhada controlam quais horários extras entram (ver `slotsExtraMonicaQuartaManha`).
 */
export const slotsLivresDoDiaJuntaComMonica = (
  peritoUids: string[], data: string, config: ConfigAgenda, usuarioDoUid: (peritoUid: string) => string,
  bloqueios: BloqueioAgenda[], ocupados: Set<string>, souAdmin: boolean, duracao: number = DURACAO_SLOT_MIN,
): string[] => {
  if (!ehDiaUtil(data)) return [];
  const turnoAtende = (turno: Turno) => (uid: string) => peritoAtendeNoTurno(config, uid, data, turno);
  const normais = TURNOS.flatMap(t => slotsDoTurno(t.id).filter(h =>
    estadoDoSlotJuntaComMonica(peritoUids, data, h, turnoAtende(t.id), usuarioDoUid, bloqueios, ocupados, souAdmin, duracao) === 'livre'));
  const temMonica = peritoUids.some(uid => ehMonicaVirginia(usuarioDoUid(uid)));
  if (!temMonica || !ehQuartaDeManha(data, 'manha')) return normais;
  const acompanhada = peritoUids.length > 1;
  const extras = slotsExtraMonicaQuartaManha(souAdmin, acompanhada)
    .filter(h => !slotsDoTurno('manha').includes(h))
    .filter(h => estadoDoSlotJuntaComMonica(peritoUids, data, h, turnoAtende('manha'), usuarioDoUid, bloqueios, ocupados, souAdmin, duracao) === 'livre');
  return [...normais, ...extras];
};

/** Dados da agenda usados no cálculo de disponibilidade. */
export interface AgendaDisponibilidade {
  config: ConfigAgenda;
  bloqueios: BloqueioAgenda[];
  /** Chaves de slot ocupadas por outras IS (ver ocupadosDe). */
  ocupados: Set<string>;
  /** Duração da entrevista em minutos (20, 30 ou 60). */
  duracao?: number;
}

/** Peritos (dentre os candidatos, já filtrados pelo AMP) com algum horário livre no dia. */
export const peritosLivresNoDia = <P extends { uid: string }>(candidatos: P[], data: string, agenda: AgendaDisponibilidade): P[] =>
  candidatos.filter(p => slotsLivresDoDia(p.uid, data, agenda.config, agenda.bloqueios, agenda.ocupados, agenda.duracao).length > 0);

/** Dias (AAAA-MM-DD) da grade do mês: semanas de segunda a domingo; 5 ou 6 semanas conforme o mês. */
export const gradeDoMes = (mes: string): string[] => {
  const m = inicioDoMes(mes);
  const inicio = inicioDaSemana(m);
  return Array.from({ length: 6 }, (_, w) => Array.from({ length: 7 }, (_, d) => somarDias(inicio, w * 7 + d)))
    .filter((s, i) => i < 5 || s.some(d => d.slice(0, 7) === m.slice(0, 7)))
    .flat();
};

/** Dias do mês (só os do próprio mês, a partir de `minimo` se informado) em que algum candidato tem horário livre. */
export const diasDisponiveisDoMes = (
  mes: string, candidatos: { uid: string }[], agenda: AgendaDisponibilidade, minimo?: string,
): Set<string> => {
  const prefixo = mes.slice(0, 7);
  const dias = new Set<string>();
  for (let d = inicioDoMes(mes); d.slice(0, 7) === prefixo; d = somarDias(d, 1)) {
    if (minimo && d < minimo) continue;
    if (peritosLivresNoDia(candidatos, d, agenda).length > 0) dias.add(d);
  }
  return dias;
};

/** Primeira data (a partir de `inicio`, até `limiteDias` dias) com horário livre para algum candidato; '' se nenhuma. */
export const proximaDataLivre = (inicio: string, candidatos: { uid: string }[], agenda: AgendaDisponibilidade, limiteDias = 180): string => {
  if (candidatos.length === 0) return '';
  for (let i = 0; i < limiteDias; i++) {
    const d = somarDias(inicio, i);
    if (peritosLivresNoDia(candidatos, d, agenda).length > 0) return d;
  }
  return '';
};

interface IsAgendada { id: string; amp: string; dataEntrevista: string; status: string }

/** Quantas IS (não canceladas) já estão agendadas em cada dia; só as do AMP informado e sem a IS `ignorarId`. */
export const contarISPorDia = (inspecoes: IsAgendada[], opcoes: { amp?: string; ignorarId?: string } = {}): Map<string, number> => {
  const m = new Map<string, number>();
  inspecoes.forEach(i => {
    if (!i.dataEntrevista || i.status === 'cancelada' || i.id === opcoes.ignorarId) return;
    if (opcoes.amp && i.amp !== opcoes.amp) return;
    const d = dataDeEntrevista(i.dataEntrevista);
    m.set(d, (m.get(d) ?? 0) + 1);
  });
  return m;
};
