import { describe, it, expect } from 'vitest';
import { bloqueiosParaAmp, candidatosAgendaDoAmp, candidatosAgendaNaData, peritoAtendeAmpNaData, perfilAtendeAmp, ehMedicoMpiAdminOnly } from '../agendaJrsMpi';

const P = (uid: string, perfil: string, usuario?: string) => ({ uid, usuario: usuario ?? uid.toUpperCase(), perfil });
const PERITOS = [P('adm', 'admin'), P('jrs', 'user_medicos'), P('mpi1', 'user_medicos_mpi'), P('mpi2', 'user_medicos_mpi'), P('sec', 'user_secretaria')];
const PERITOS_COM_NOMEADOS = [
  P('mauriston', 'admin', 'CT MAURISTON'), P('julio', 'user_medicos', 'CT JÚLIO CÉSAR'), P('monica', 'user_medicos', 'CT MONICA VIRGINIA'),
  P('mpi1', 'user_medicos_mpi'),
];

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
    expect(candidatosAgendaDoAmp(PERITOS, 'MPI', true).map(p => p.uid)).toEqual(['mpi1', 'mpi2', 'adm', 'jrs']);
    expect(candidatosAgendaDoAmp(PERITOS, 'JRS', true).map(p => p.uid)).toEqual(['adm', 'jrs']);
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
    expect(candidatosAgendaNaData(PERITOS, 'MPI', '2026-12-03', true).map(p => p.uid)).toEqual(['mpi1', 'mpi2', 'adm', 'jrs']);
    expect(candidatosAgendaNaData(PERITOS, 'MPI', '2027-03-10', true).map(p => p.uid)).toEqual(['mpi1', 'mpi2', 'adm', 'jrs']);
    expect(candidatosAgendaNaData(PERITOS, 'JRS', '2026-12-03', true).map(p => p.uid)).toEqual(['adm', 'jrs']);
  });
});

describe('restrição MPI admin-only dos 3 médicos nomeados da JRS', () => {
  it('ehMedicoMpiAdminOnly reconhece só Mauriston, Júlio César e Monica Virginia, por acento/caixa', () => {
    expect(ehMedicoMpiAdminOnly('CT MAURISTON')).toBe(true);
    expect(ehMedicoMpiAdminOnly('ct mauriston')).toBe(true);
    expect(ehMedicoMpiAdminOnly('CT JÚLIO CÉSAR')).toBe(true);
    expect(ehMedicoMpiAdminOnly('CT JULIO CESAR')).toBe(true);
    expect(ehMedicoMpiAdminOnly('CT MONICA VIRGINIA')).toBe(true);
    expect(ehMedicoMpiAdminOnly('CT JRS QUALQUER')).toBe(false);
  });
  it('fora do Admin, os 3 nomeados somem do MPI (mas continuam na JRS)', () => {
    expect(candidatosAgendaDoAmp(PERITOS_COM_NOMEADOS, 'MPI', false).map(p => p.uid)).toEqual(['mpi1']);
    expect(candidatosAgendaDoAmp(PERITOS_COM_NOMEADOS, 'JRS', false).map(p => p.uid)).toEqual(['mauriston', 'julio', 'monica']);
  });
  it('Admin vê os 3 nomeados também no MPI, como preferenciais depois do médico do MPI', () => {
    expect(candidatosAgendaDoAmp(PERITOS_COM_NOMEADOS, 'MPI', true).map(p => p.uid)).toEqual(['mpi1', 'mauriston', 'julio', 'monica']);
  });
  it('candidatosAgendaNaData propaga a mesma restrição', () => {
    expect(candidatosAgendaNaData(PERITOS_COM_NOMEADOS, 'MPI', '2026-12-18', false).map(p => p.uid)).toEqual(['mpi1']);
    expect(candidatosAgendaNaData(PERITOS_COM_NOMEADOS, 'MPI', '2026-12-18', true).map(p => p.uid)).toEqual(['mpi1', 'mauriston', 'julio', 'monica']);
  });
});

describe('bloqueiosParaAmp', () => {
  it('não deriva bloqueios: devolve sempre os reais, sem alterar a lista original', () => {
    const real = { id: 'b1', data: '2026-12-03', turno: 'manha' as const, peritoUid: 'jrs', motivo: 'congresso' };
    expect(bloqueiosParaAmp([real], PERITOS, 'JRS')).toEqual([real]);
    expect(bloqueiosParaAmp([real], PERITOS, 'MPI')).toEqual([real]);
  });
});
