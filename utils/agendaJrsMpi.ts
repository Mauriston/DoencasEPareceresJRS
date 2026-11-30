// Ficheiro: utils/agendaJrsMpi.ts
// Médicos da JRS atendem IS de competência do MPI em janelas específicas (hoje: 1ª semana de dezembro de 2026, de
// terça 01/12 a sexta 04/12). Fora da janela só os médicos do MPI atendem o MPI. Na janela os da JRS (Admin e
// user_medicos) entram como candidatos DEPOIS dos do MPI (preferenciais), com os próprios turnos e bloqueios.
// Os horários das telas saem das funções de disponibilidade (config + bloqueios): em vez de mexer em cada uma,
// `bloqueiosParaAmp` devolve os bloqueios reais mais bloqueios sintéticos (só em memória) que tiram os médicos da JRS
// fora da janela. Para encerrar o esquema, esvazie JANELAS_JRS_ATENDE_MPI. Testes: utils/__tests__/agendaJrsMpi.test.ts.
import type { BloqueioAgenda } from './inspecoes';

export type AmpAgenda = 'JRS' | 'MPI';

/** Períodos (AAAA-MM-DD, inclusive) em que os médicos da JRS atendem IS do MPI. */
export const JANELAS_JRS_ATENDE_MPI: { inicio: string; fim: string }[] = [{ inicio: '2026-12-01', fim: '2026-12-04' }];

export const dataNaJanelaJrsMpi = (data: string): boolean =>
  !!data && JANELAS_JRS_ATENDE_MPI.some(j => data.slice(0, 10) >= j.inicio && data.slice(0, 10) <= j.fim);

/** Perfil que atende o AMP por competência (sem a janela). */
export const perfilAtendeAmp = (perfil: string, amp: AmpAgenda): boolean =>
  amp === 'JRS' ? perfil === 'admin' || perfil === 'user_medicos' : perfil === 'user_medicos_mpi';

/** Candidatos à agenda do AMP: o MPI, os médicos do MPI primeiro e depois os da JRS (válidos só na janela). */
export const candidatosAgendaDoAmp = <P extends { perfil: string }>(peritos: P[], amp: AmpAgenda): P[] => {
  const doAmp = peritos.filter(p => perfilAtendeAmp(p.perfil, amp));
  if (amp === 'JRS' || !JANELAS_JRS_ATENDE_MPI.length) return doAmp;
  return [...doAmp, ...peritos.filter(p => perfilAtendeAmp(p.perfil, 'JRS') && !doAmp.includes(p))];
};

/** Candidatos do AMP numa data já conhecida (dentro da janela, MPI e depois JRS; fora dela, só os do AMP). */
export const candidatosAgendaNaData = <P extends { perfil: string }>(peritos: P[], amp: AmpAgenda, data: string): P[] =>
  candidatosAgendaDoAmp(peritos, amp).filter(p => peritoAtendeAmpNaData(p.perfil, amp, data));

/** O perfil pode atender IS do AMP nesta data (competência, ou médico da JRS na janela do MPI). */
export const peritoAtendeAmpNaData = (perfil: string, amp: AmpAgenda, data: string): boolean =>
  perfilAtendeAmp(perfil, amp) || (amp === 'MPI' && perfilAtendeAmp(perfil, 'JRS') && dataNaJanelaJrsMpi(data));

const DIA_MIN = '0001-01-01';
const DIA_MAX = '9999-12-31';
const diaAntes = (d: string) => new Date(Date.parse(`${d}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
const diaDepois = (d: string) => new Date(Date.parse(`${d}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/**
 * Bloqueios a usar na disponibilidade de uma IS do AMP. IS da JRS (ou sem janela): os reais. IS do MPI: os reais mais,
 * para cada médico da JRS, bloqueio de dia inteiro em tudo o que fica fora das janelas (nunca gravados).
 */
export const bloqueiosParaAmp = <P extends { uid: string; perfil: string }>(bloqueios: BloqueioAgenda[], peritos: P[], amp: AmpAgenda): BloqueioAgenda[] => {
  if (amp !== 'MPI' || !JANELAS_JRS_ATENDE_MPI.length) return bloqueios;
  const janelas = [...JANELAS_JRS_ATENDE_MPI].sort((a, b) => a.inicio.localeCompare(b.inicio));
  const foras: { data: string; dataFim: string }[] = [];
  let cursor = DIA_MIN;
  for (const j of janelas) {
    if (j.inicio > cursor) foras.push({ data: cursor, dataFim: diaAntes(j.inicio) });
    cursor = diaDepois(j.fim);
  }
  foras.push({ data: cursor, dataFim: DIA_MAX });
  const derivados = peritos.filter(p => perfilAtendeAmp(p.perfil, 'JRS') && !perfilAtendeAmp(p.perfil, 'MPI')).flatMap(p =>
    foras.map((f, i): BloqueioAgenda => ({
      id: `janela-jrs-mpi:${p.uid}:${i}`, data: f.data, dataFim: f.dataFim, turno: 'dia', peritoUid: p.uid, motivo: 'Atende o MPI só na janela de dezembro',
    })));
  return [...bloqueios, ...derivados];
};
