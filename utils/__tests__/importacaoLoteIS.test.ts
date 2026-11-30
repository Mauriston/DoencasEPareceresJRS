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
