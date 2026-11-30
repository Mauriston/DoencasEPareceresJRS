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
  it('AMP sem a OM ("MPI/MAURISTON") também acha o perito', () => {
    expect(peritoDoAmp('MPI/MAURISTON', PERITOS)?.uid).toBe('b');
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

import fs from 'node:fs';
import path from 'node:path';
import { proporLote, type ContextoLote, type LinhaLoteIS } from '../importacaoLoteIS';
import { agendamentoPendente } from '../emailAgendamentoIS';
import { aberturaPendente } from '../pendenciasHomeIS';
import type { GrupoFinalidadeIS } from '../corposQuadros';
import type { ConfigAgenda } from '../inspecoes';
import type { MilitarRecord } from '../../services/firestoreMilitares';

const grupos = (JSON.parse(fs.readFileSync(path.join(__dirname, '../../public/finalidadesIS.json'), 'utf8')) as { grupos: GrupoFinalidadeIS[] }).grupos;
const TODOS_OS_DIAS = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(d => [String(d), { manha: true, tarde: true }]));
const militar = (nip: string, extra: object = {}) => ({ id: nip, nip, nome: 'FULANO', pgq: 'CT (Md)', om: 'HNRe', temporario: false, inspecionado: `CT (Md) ${nip} FULANO`, ...extra }) as unknown as MilitarRecord;
const ctxLote = (p: Partial<ContextoLote> = {}): ContextoLote => ({
  grupos, formas: F, militares: [militar('26211521'), militar('05034507')], peritos: PERITOS,
  existentes: new Set<string>(), config: { a: TODOS_OS_DIAS, b: TODOS_OS_DIAS } as ConfigAgenda, bloqueios: [], ocupados: new Set<string>(), usuario: 'ADMIN', ...p,
});
const linha = (p: Partial<LinhaLoteIS> = {}): LinhaLoteIS => ({
  linha: 2, is: '1248200', finalidade: 'Controle trienal', nome: 'FULANO', nip: '26211521', amp: 'MPI/HNRE CASSUNDE', situacao: 'TIS Assinado',
  inicio: '2026-10-19', laudo: '2026-10-27', tis: '026.000.56199', ...p,
});

describe('proporLote', () => {
  it('linha válida: finalizada, laudo apto, datas replicadas e 1º slot livre', () => {
    const [r] = proporLote([linha()], ctxLote());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.dados).toMatchObject({
      status: 'tis_assinado', tis: '026.000.56199', ds1a: '', amp: 'MPI', peritoUid: 'a', inspecionadoId: '26211521',
      dataAbertura: '2026-10-19', dataLaudo: '2026-10-27', dataConclusao: '2026-10-27', dataEntrevista: '2026-10-27T07:30',
      finalidade: 'Controle trienal', importadaEmLote: true, criadoPor: 'ADMIN',
    });
    expect(r.dados.laudo).toMatch(/^Apto/);
    expect(r.dados.emailsDispensados).toEqual({ agendamento: '2026-10-27T07:30' });
  });
  it('não gera pendência de abertura nem de agendamento', () => {
    const [r] = proporLote([linha()], ctxLote());
    if (!r.ok) throw new Error('esperava ok');
    const doc = { ...r.dados, situacao: 'finalizada' };
    expect(agendamentoPendente(doc, '2026-10-01')).toBe(false);
    expect(aberturaPendente(doc)).toBe(false);
  });
  it('duas IS do mesmo perito e dia não dividem o slot', () => {
    const rs = proporLote([linha(), linha({ is: '1248201', nip: '05034507' })], ctxLote());
    const horas = rs.map(r => (r.ok ? r.dados.dataEntrevista : ''));
    expect(horas[0]).toBe('2026-10-27T07:30');
    expect(horas[1]).toBe('2026-10-27T07:50');
  });
  it('perito sem turno configurado no dia ainda recebe slot livre (data não precisa ser dia de atendimento)', () => {
    const [r] = proporLote([linha()], ctxLote({ config: {} }));
    expect(r.ok && r.dados.dataEntrevista).toBe('2026-10-27T07:30');
  });
  it('fim de semana: importa sem horário, com aviso', () => {
    const [r] = proporLote([linha({ laudo: '2026-10-25' })], ctxLote());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.dados.dataEntrevista).toBe('2026-10-25');
    expect(r.avisos).toContain('sem horário');
  });
  it('motivos de linha ignorada', () => {
    const rs = proporLote([
      linha({ is: '9' }),
      linha({ is: '10', nip: '99999999' }),
      linha({ is: '11', finalidade: 'Finalidade que não existe' }),
      linha({ is: '12', amp: 'MPI/HNRE FULANO' }),
      linha({ is: '13', laudo: '' }),
      linha({ is: '14', inicio: '' }),
    ], ctxLote({ existentes: new Set(['9']) }));
    expect(rs.map(r => (r.ok === true ? 'ok' : (r as { motivo: string }).motivo))).toEqual([
      'IS já cadastrada', 'Inspecionado (NIP) não cadastrado', 'Finalidade não reconhecida', 'Perito não identificado', 'Data do laudo inválida', 'Data de início inválida',
    ]);
  });
  it('repetir o mesmo número no lote: só a primeira entra', () => {
    const rs = proporLote([linha(), linha({ linha: 3 })], ctxLote());
    expect(rs[0].ok).toBe(true);
    expect(rs[1].ok === true ? '' : (rs[1] as { motivo: string }).motivo).toBe('IS já cadastrada');
  });
  it('finalidade sem laudo apto simples: importa sem laudo e avisa', () => {
    const [r] = proporLote([linha({ finalidade: 'Finalidade que não existe' })], ctxLote());
    expect(r.ok).toBe(false);
    const [s] = proporLote([linha({ finalidade: 'Controle trienal' })], ctxLote({ formas: { ...F, regras: {} } as FormasConclusao }));
    expect(s.ok && s.dados.laudo).toBe('');
    expect(s.ok && s.avisos).toContain('sem laudo padrão');
  });
});

describe('proporLote — IS "Aberta" (sem laudo e sem TIS)', () => {
  const aberta = (p: Partial<LinhaLoteIS> = {}) => linha({
    is: '1257534', finalidade: 'IS para conclusão de Curso de Formação', amp: '1T OLIVEIRA', situacao: 'Aberta', inicio: '2026-11-23', laudo: '', tis: '', ...p,
  });
  it('vira IS Aberta, não agendada, com o médico já selecionado e sem horário', () => {
    const [r] = proporLote([aberta()], ctxLote());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.dados).toMatchObject({
      status: 'aberta', dataAbertura: '2026-11-23', dataEntrevista: '', peritoUid: 'd', peritoNome: '1T OLIVEIRA', amp: 'MPI',
      laudo: '', dataLaudo: '', tis: '', ds1a: '', finalidade: 'IS para conclusão de Curso de Formação', importadaEmLote: true,
    });
    expect(r.dados.dataConclusao).toBeUndefined();
    expect(r.dados.emailsDispensados).toBeUndefined();
    expect(r.avisos).toEqual([]);
  });
  it('médico não identificado: importa mesmo assim, sem médico, e avisa', () => {
    const [r] = proporLote([aberta({ amp: 'MPI/HNRE FULANO' })], ctxLote());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.dados.peritoUid).toBe('');
    expect(r.avisos).toContain('sem médico');
  });
  it('não reserva horário nem ocupa o slot do médico', () => {
    const rs = proporLote([aberta(), linha({ is: '1248201', nip: '05034507', amp: '1T OLIVEIRA', finalidade: 'Controle trienal' })], ctxLote());
    expect(rs[1].ok && rs[1].dados.dataEntrevista).toBe('2026-10-27T07:30');
  });
  it('não gera pendência de e-mail de abertura (importada em lote)', () => {
    const [r] = proporLote([aberta()], ctxLote());
    if (!r.ok) throw new Error('esperava ok');
    expect(aberturaPendente({ ...r.dados, situacao: 'aberta' })).toBe(false);
    expect(aberturaPendente({ situacao: 'aberta' })).toBe(true);
  });
  it('início inválido e IS repetida continuam ignoradas', () => {
    const rs = proporLote([aberta({ inicio: '' }), aberta({ is: '9' })], ctxLote({ existentes: new Set(['9']) }));
    expect(rs.map(r => (r.ok === true ? 'ok' : (r as { motivo: string }).motivo))).toEqual(['Data de início inválida', 'IS já cadastrada']);
  });
  it('"Aberta" mas com laudo preenchido segue o caminho das finalizadas', () => {
    const [r] = proporLote([aberta({ laudo: '2026-11-24', tis: '026.000.1', finalidade: 'Controle trienal' })], ctxLote());
    expect(r.ok && r.dados.status).toBe('tis_assinado');
  });
});
