import { describe, it, expect } from 'vitest';
import { bloqueiosParaAmp, candidatosAgendaDoAmp, candidatosAgendaNaData, peritoAtendeAmpNaData, perfilAtendeAmp } from '../agendaJrsMpi';

const P = (uid: string, perfil: string) => ({ uid, usuario: uid.toUpperCase(), perfil });
const PERITOS = [P('adm', 'admin'), P('jrs', 'user_medicos'), P('mpi1', 'user_medicos_mpi'), P('mpi2', 'user_medicos_mpi'), P('sec', 'user_secretaria')];

describe('candidatos de cada AMP', () => {
  it('JRS = admin e user_medicos; MPI = user_medicos_mpi e, permanentemente, também admin e user_medicos', () => {
    expect(perfilAtendeAmp('admin', 'JRS')).toBe(true);
    expect(perfilAtendeAmp('user_medicos', 'JRS')).toBe(true);
    expect(perfilAtendeAmp('user_medicos_mpi', 'JRS')).toBe(false);
    expect(perfilAtendeAmp('user_medicos_mpi', 'MPI')).toBe(true);
    expect(perfilAtendeAmp('admin', 'MPI')).toBe(true);
    expect(perfilAtendeAmp('user_medicos', 'MPI')).toBe(true);
  });
  it('MPI: médicos do MPI primeiro, depois os da JRS (Admin e user_medicos); JRS: só os da JRS', () => {
    expect(candidatosAgendaDoAmp(PERITOS, 'MPI').map(p => p.uid)).toEqual(['mpi1', 'mpi2', 'adm', 'jrs']);
    expect(candidatosAgendaDoAmp(PERITOS, 'JRS').map(p => p.uid)).toEqual(['adm', 'jrs']);
  });
  it('vale em qualquer data (extensão permanente): peritoAtendeAmpNaData', () => {
    expect(peritoAtendeAmpNaData('user_medicos', 'MPI', '2026-12-02')).toBe(true);
    expect(peritoAtendeAmpNaData('admin', 'MPI', '2027-03-10')).toBe(true);
    expect(peritoAtendeAmpNaData('user_medicos', 'MPI', '2020-01-01')).toBe(true);
    expect(peritoAtendeAmpNaData('user_medicos', 'MPI', '')).toBe(true);
    expect(peritoAtendeAmpNaData('user_medicos_mpi', 'MPI', '2026-12-07')).toBe(true);
    expect(peritoAtendeAmpNaData('user_medicos_mpi', 'JRS', '2026-12-02')).toBe(false);
  });
});

describe('candidatos numa data qualquer', () => {
  it('MPI: sempre MPI primeiro e JRS depois; IS da JRS: só a JRS', () => {
    expect(candidatosAgendaNaData(PERITOS, 'MPI', '2026-12-03').map(p => p.uid)).toEqual(['mpi1', 'mpi2', 'adm', 'jrs']);
    expect(candidatosAgendaNaData(PERITOS, 'MPI', '2027-03-10').map(p => p.uid)).toEqual(['mpi1', 'mpi2', 'adm', 'jrs']);
    expect(candidatosAgendaNaData(PERITOS, 'JRS', '2026-12-03').map(p => p.uid)).toEqual(['adm', 'jrs']);
  });
});

describe('bloqueiosParaAmp', () => {
  it('não deriva bloqueios: devolve sempre os reais, sem alterar a lista original', () => {
    const real = { id: 'b1', data: '2026-12-03', turno: 'manha' as const, peritoUid: 'jrs', motivo: 'congresso' };
    expect(bloqueiosParaAmp([real], PERITOS, 'JRS')).toEqual([real]);
    expect(bloqueiosParaAmp([real], PERITOS, 'MPI')).toEqual([real]);
  });
});
