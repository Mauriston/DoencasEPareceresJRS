import { describe, it, expect } from 'vitest';
import { lerCsvLoteIS } from '../importacaoLoteIS';

const CAB = 'IS;Finalidade;Nome;NIP;AMP;Situação;Início;Laudo;TIS';

describe('lerCsvLoteIS', () => {
  it('lê CSV com ; e BOM, normalizando IS, NIP e datas', () => {
    const r = lerCsvLoteIS(`﻿${CAB}\n1248200;Controle semestral Raios-X;ESTHER FARIAS;26211521;MPI/HNRE CASSUNDE;TIS Assinado;19/10/2026;27/10/2026;026.000.56199\n`);
    expect(r.erro).toBeUndefined();
    expect(r.linhas).toHaveLength(1);
    expect(r.linhas[0]).toMatchObject({ linha: 2, is: '1248200', nip: '26211521', inicio: '2026-10-19', laudo: '2026-10-27', tis: '026.000.56199', amp: 'MPI/HNRE CASSUNDE' });
  });
  it('aceita vírgula e campo entre aspas com vírgula', () => {
    const r = lerCsvLoteIS('IS,Finalidade,Nome,NIP,AMP,Situação,Início,Laudo,TIS\n0123,Controle trienal,"SILVA, JOSE",05034507,MPI/HNRE X,TIS Assinado,28/08/2026,16/10/2026,\n');
    expect(r.linhas[0]).toMatchObject({ is: '123', nome: 'SILVA, JOSE', nip: '05034507', tis: '' });
  });
  it('ignora linhas em branco no fim', () => {
    const r = lerCsvLoteIS(`${CAB}\n1;a;b;1;c;d;01/01/2026;02/01/2026;e\n\n;;;;;;;;\n`);
    expect(r.linhas).toHaveLength(1);
  });
  it('avisa quando falta coluna obrigatória', () => {
    const r = lerCsvLoteIS('IS;Finalidade;Nome;AMP;Início;Laudo\n1;a;b;c;01/01/2026;02/01/2026');
    expect(r.erro).toMatch(/NIP/);
  });
  it('data inexistente vira vazio', () => {
    const r = lerCsvLoteIS(`${CAB}\n1;a;b;1;c;d;01/01/2026;31/02/2026;e`);
    expect(r.linhas[0].laudo).toBe('');
  });
});

import formas from '../../data/formasConclusaoIS.json';
import { laudoAptoPadrao, peritoDoAmp } from '../importacaoLoteIS';
import { regraDaIS, identificarLaudo, validarLaudo, type FormasConclusao } from '../validacaoLaudo';
import type { ContextoLaudo } from '../contextoLaudo';
import type { PeritoIS } from '../../services/peritosIS';

const F = formas as unknown as FormasConclusao;
const ctx: ContextoLaudo = {
  vinculo: 'Carreira', tipoServico: 'carreira', historicoDisponivel: true, ltsAnterior: false, ltsAnteriorTermino: null,
  apresentadoNoPrazo: null, ltsIninterruptaDias: 0, agregado: false, tempoAgregacaoDias: 0, restricoesAcumuladasMeses: 0, ao: 'sem_registro',
};

describe('laudoAptoPadrao', () => {
  it('Controle trienal: devolve um laudo apto aceito pela validação (sem erro)', () => {
    const laudo = laudoAptoPadrao(F, 'Controle trienal', 'Carreira');
    expect(laudo).toMatch(/^Apto/);
    const regra = F.regras[regraDaIS(F, 'Controle trienal', 'Carreira')!];
    const id = identificarLaudo(F, laudo!, regra.laudosPermitidos);
    expect(id?.permitido).toBe(true);
    expect(F.laudos[id!.id].categoria).toBe('apto');
    const r = validarLaudo(F, { finalidade: 'Controle trienal', laudo: laudo!, contexto: ctx });
    expect(r.achados.filter(a => a.severidade === 'erro')).toEqual([]);
  });
  it('Deixar o SAM: "Apto para deixar o SAM"', () => {
    expect(laudoAptoPadrao(F, 'Deixar o SAM', 'Carreira')).toBe('Apto para deixar o SAM');
  });
  it('finalidade desconhecida → null', () => {
    expect(laudoAptoPadrao(F, 'Finalidade que não existe', 'Carreira')).toBeNull();
  });
});

const perito = (uid: string, usuario: string, nome = usuario): PeritoIS => ({ uid, usuario, nome, postoGraduacao: '', gmail: '', perfil: 'user_medicos_mpi', imageProfile: '' });
const PERITOS = [perito('a', '2T CASSUNDÉ'), perito('b', 'CT MAURISTON'), perito('c', 'CF JULIO CESAR'), perito('d', '1T OLIVEIRA'), perito('e', 'CT MONICA VIRGINIA')];

describe('peritoDoAmp', () => {
  it('acha pelo nome após a junta', () => {
    expect(peritoDoAmp('MPI/HNRE CASSUNDE', PERITOS)?.uid).toBe('a');
    expect(peritoDoAmp('MPI/HNRE MAURISTON', PERITOS)?.uid).toBe('b');
    expect(peritoDoAmp('MPI/HNRE OLIVEIRA', PERITOS)?.uid).toBe('d');
  });
  it('nome truncado do SINAIS ("JULIO CESA") casa por prefixo', () => {
    expect(peritoDoAmp('MPI/HNRE JULIO CESA', PERITOS)?.uid).toBe('c');
  });
  it('ausente ou ambíguo → null', () => {
    expect(peritoDoAmp('MPI/HNRE FULANO', PERITOS)).toBeNull();
    expect(peritoDoAmp('MPI/HNRE', PERITOS)).toBeNull();
    expect(peritoDoAmp('MPI/HNRE CT', PERITOS)).toBeNull();
  });
});
