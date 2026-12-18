// Ficheiro: utils/agendaJrsMpi.ts
// Médicos da JRS (perfis Admin e user_medicos) atendem IS de competência do MPI permanentemente, como
// candidatos depois dos médicos do MPI (que continuam preferenciais), com os próprios turnos e bloqueios.
// IS de competência da JRS continuam só para a JRS. Testes: utils/__tests__/agendaJrsMpi.test.ts.
import type { BloqueioAgenda } from './inspecoes';

export type AmpAgenda = 'JRS' | 'MPI';

/** Perfil que atende o AMP: JRS = Admin e user_medicos; MPI = user_medicos_mpi e, permanentemente, também Admin e user_medicos. */
export const perfilAtendeAmp = (perfil: string, amp: AmpAgenda): boolean =>
  amp === 'JRS' ? perfil === 'admin' || perfil === 'user_medicos' : perfil === 'user_medicos_mpi' || perfil === 'admin' || perfil === 'user_medicos';

export const normalizarLogin = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();

/** Mauriston, Júlio César e Monica Virginia: médicos da JRS que também atuam como MPI (perfilAtendeAmp), mas cujo
 * agendamento de IS do MPI só pode ser feito pelo Admin — os demais perfis não os veem como candidatos do MPI. */
const LOGINS_MPI_ADMIN_ONLY = new Set(['CT MAURISTON', 'CT JÚLIO CÉSAR', 'CT MONICA VIRGINIA'].map(normalizarLogin));
export const ehMedicoMpiAdminOnly = (usuario: string): boolean => LOGINS_MPI_ADMIN_ONLY.has(normalizarLogin(usuario));

/** Monica Virginia (utils/disponibilidadeAgenda.ts: exceção de disponibilidade nas quartas de manhã, só Admin). */
export const LOGIN_MONICA_VIRGINIA = 'CT MONICA VIRGINIA';
export const ehMonicaVirginia = (usuario: string): boolean => normalizarLogin(usuario) === normalizarLogin(LOGIN_MONICA_VIRGINIA);

/**
 * Candidatos à agenda do AMP: no MPI, os médicos do MPI primeiro (preferenciais) e depois os da JRS; na JRS, só os
 * da JRS. `souAdmin` tira do MPI os 3 médicos da JRS que só o Admin pode agendar para o MPI (ehMedicoMpiAdminOnly).
 */
export const candidatosAgendaDoAmp = <P extends { perfil: string; usuario: string }>(peritos: P[], amp: AmpAgenda, souAdmin: boolean): P[] => {
  const doAmp = peritos.filter(p => perfilAtendeAmp(p.perfil, amp) && (souAdmin || amp !== 'MPI' || !ehMedicoMpiAdminOnly(p.usuario)));
  if (amp === 'JRS') return doAmp;
  return [...doAmp.filter(p => p.perfil === 'user_medicos_mpi'), ...doAmp.filter(p => p.perfil !== 'user_medicos_mpi')];
};

/** Candidatos do AMP: a extensão da JRS ao MPI é permanente, não depende da data da entrevista. */
export const candidatosAgendaNaData = <P extends { perfil: string; usuario: string }>(peritos: P[], amp: AmpAgenda, _data: string, souAdmin: boolean): P[] =>
  candidatosAgendaDoAmp(peritos, amp, souAdmin);

/** O perfil pode atender IS do AMP (competência, permanente — sem depender de data). */
export const peritoAtendeAmpNaData = (perfil: string, amp: AmpAgenda, _data: string): boolean => perfilAtendeAmp(perfil, amp);

/** Bloqueios a usar na disponibilidade de uma IS do AMP: sempre os reais (extensão permanente, sem bloqueios derivados). */
export const bloqueiosParaAmp = <P extends { uid: string; perfil: string }>(bloqueios: BloqueioAgenda[], _peritos: P[], _amp: AmpAgenda): BloqueioAgenda[] => bloqueios;
