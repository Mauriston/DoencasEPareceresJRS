import { describe, it, expect } from 'vitest';
import {
  JANELAS_JRS_ATENDE_MPI, bloqueiosParaAmp, candidatosAgendaDoAmp, dataNaJanelaJrsMpi, peritoAtendeAmpNaData, perfilAtendeAmp,
} from '../agendaJrsMpi';
import { bloqueioAtinge, type BloqueioAgenda } from '../inspecoes';

const P = (uid: string, perfil: string) => ({ uid, usuario: uid.toUpperCase(), perfil });
const PERITOS = [P('adm', 'admin'), P('jrs', 'user_medicos'), P('mpi1', 'user_medicos_mpi'), P('mpi2', 'user_medicos_mpi'), P('sec', 'user_secretaria')];

describe('janela em que a JRS atende IS do MPI', () => {
  it('é a 1ª semana de dezembro de 2026 (terça 01/12 a sexta 04/12)', () => {
    expect(JANELAS_JRS_ATENDE_MPI).toEqual([{ inicio: '2026-12-01', fim: '2026-12-04' }]);
    for (const d of ['2026-12-01', '2026-12-02', '2026-12-04']) expect(dataNaJanelaJrsMpi(d), d).toBe(true);
    for (const d of ['2026-11-30', '2026-12-07', '2026-12-08', '2027-12-01', '']) expect(dataNaJanelaJrsMpi(d), d).toBe(false);
  });
});

describe('candidatos de cada AMP', () => {
  it('perfis: JRS = admin e user_medicos; MPI = user_medicos_mpi', () => {
    expect(perfilAtendeAmp('admin', 'JRS')).toBe(true);
    expect(perfilAtendeAmp('user_medicos', 'JRS')).toBe(true);
    expect(perfilAtendeAmp('user_medicos_mpi', 'JRS')).toBe(false);
    expect(perfilAtendeAmp('user_medicos_mpi', 'MPI')).toBe(true);
    expect(perfilAtendeAmp('user_medicos', 'MPI')).toBe(false);
  });
  it('MPI: médicos do MPI primeiro, depois os da JRS (Admin e user_medicos); JRS: só os da JRS', () => {
    expect(candidatosAgendaDoAmp(PERITOS, 'MPI').map(p => p.uid)).toEqual(['mpi1', 'mpi2', 'adm', 'jrs']);
    expect(candidatosAgendaDoAmp(PERITOS, 'JRS').map(p => p.uid)).toEqual(['adm', 'jrs']);
  });
  it('só vale na janela: peritoAtendeAmpNaData', () => {
    expect(peritoAtendeAmpNaData('user_medicos', 'MPI', '2026-12-02')).toBe(true);
    expect(peritoAtendeAmpNaData('admin', 'MPI', '2026-12-04')).toBe(true);
    expect(peritoAtendeAmpNaData('user_medicos', 'MPI', '2026-12-07')).toBe(false);
    expect(peritoAtendeAmpNaData('user_medicos', 'MPI', '')).toBe(false);
    expect(peritoAtendeAmpNaData('user_medicos_mpi', 'MPI', '2026-12-07')).toBe(true);
    expect(peritoAtendeAmpNaData('user_medicos_mpi', 'JRS', '2026-12-02')).toBe(false);
  });
});

describe('bloqueiosParaAmp (derivados, só em memória)', () => {
  const real: BloqueioAgenda = { id: 'b1', data: '2026-12-03', turno: 'manha', peritoUid: 'jrs', motivo: 'congresso' };
  const bloqueado = (bl: BloqueioAgenda[], uid: string, data: string, hhmm = '09:00') => bl.some(b => bloqueioAtinge(b, uid, data, hhmm));

  it('IS da JRS: nada muda', () => {
    expect(bloqueiosParaAmp([real], PERITOS, 'JRS')).toEqual([real]);
  });
  it('IS do MPI: médicos da JRS ficam bloqueados fora da janela e livres dentro; os do MPI nunca', () => {
    const bl = bloqueiosParaAmp([real], PERITOS, 'MPI');
    expect(bl).toContainEqual(real);
    for (const uid of ['jrs', 'adm']) {
      for (const d of ['2026-11-30', '2026-12-07', '2027-03-10', '2020-01-01']) expect(bloqueado(bl, uid, d), `${uid} ${d}`).toBe(true);
      expect(bloqueado(bl, uid, '2026-12-02'), `${uid} 02/12`).toBe(false);
      expect(bloqueado(bl, uid, '2026-12-02', '15:00'), `${uid} 02/12 tarde`).toBe(false);
    }
    for (const d of ['2026-11-30', '2026-12-07', '2026-12-02']) expect(bloqueado(bl, 'mpi1', d), `mpi1 ${d}`).toBe(false);
    // o bloqueio real do médico da JRS (03/12 manhã) continua valendo dentro da janela
    expect(bloqueado(bl, 'jrs', '2026-12-03', '09:00')).toBe(true);
    expect(bloqueado(bl, 'jrs', '2026-12-03', '15:00')).toBe(false);
  });
  it('não altera a lista original', () => {
    const original = [real];
    bloqueiosParaAmp(original, PERITOS, 'MPI');
    expect(original).toEqual([real]);
  });
});
