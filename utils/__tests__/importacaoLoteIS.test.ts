import { describe, it, expect } from 'vitest';
import { lerCsvLoteIS, parseInspecionadoSinais } from '../importacaoLoteIS';

const CAB = 'Código;Finalidade;Inspecionado;AMP;Situação;Início;Laudo;TIS';

/** Célula "Inspecionado" como o SINAIS exporta: nome, linhas em branco/tabs, "NIP ..." e "(P/G)" no fim. */
const celula = (nome: string, nip: string, posto: string) =>
  `${nome}\n\t\t\t\t\t\t\t\t\t\n\t\t\t\t\t\t\t\t \n\t\t\t\t\t\t\t\nNIP ${nip}\u00A0\n(${posto})`;

describe('parseInspecionadoSinais', () => {
  it('extrai nome, NIP e posto da célula multilinha', () => {
    expect(parseInspecionadoSinais(celula('ESTHER FARIAS', '26211521', 'AM'))).toEqual({ nome: 'ESTHER FARIAS', nip: '26211521', posto: 'AM' });
  });
  it('"(Outros)" sem NIP: posto "Outros", NIP vazio', () => {
    expect(parseInspecionadoSinais(celula('MARIA DO SOCORRO', '', 'Outros'))).toEqual({ nome: 'MARIA DO SOCORRO', nip: '', posto: 'Outros' });
  });
  it('célula vazia: tudo vazio, sem lançar erro', () => {
    expect(parseInspecionadoSinais('')).toEqual({ nome: '', nip: '', posto: '' });
  });
});

describe('lerCsvLoteIS', () => {
  it('lê CSV com ; e BOM, normalizando Código, NIP/posto (da célula Inspecionado) e datas', () => {
    const r = lerCsvLoteIS(`\uFEFF${CAB}\n1248200;Controle semestral Raios-X;"${celula('ESTHER FARIAS', '26211521', 'AM')}";MPI/HNRE CASSUNDE;TIS Assinado;19/10/2026;27/10/2026;026.000.56199\n`, 'a.csv');
    expect(r.erro).toBeUndefined();
    expect(r.linhas).toHaveLength(1);
    expect(r.linhas[0]).toMatchObject({
      linha: 2, arquivo: 'a.csv', is: '1248200', nome: 'ESTHER FARIAS', nip: '26211521', posto: 'AM',
      inicio: '2026-10-19', laudo: '2026-10-27', tis: '026.000.56199', amp: 'MPI/HNRE CASSUNDE', situacao: 'TIS Assinado',
    });
  });
  it('TIS vazio', () => {
    const r = lerCsvLoteIS(`${CAB}\n1;a;"${celula('FULANO', '05034507', 'CB')}";c;d;01/01/2026;02/01/2026;\n`);
    expect(r.linhas[0].tis).toBe('');
  });
  it('ignora linhas em branco no fim', () => {
    const r = lerCsvLoteIS(`${CAB}\n1;a;"${celula('FULANO', '1', 'CB')}";c;d;01/01/2026;02/01/2026;e\n\n;;;;;;;;\n`);
    expect(r.linhas).toHaveLength(1);
  });
  it('avisa quando falta coluna obrigatória', () => {
    const r = lerCsvLoteIS('Código;Finalidade;Inspecionado;AMP;Início;Laudo\n1;a;b;c;01/01/2026;02/01/2026');
    expect(r.erro).toMatch(/TIS/);
  });
  it('data inexistente vira vazio', () => {
    const r = lerCsvLoteIS(`${CAB}\n1;a;"${celula('FULANO', '1', 'CB')}";c;d;01/01/2026;31/02/2026;e`);
    expect(r.linhas[0].laudo).toBe('');
  });
});

import formas from '../../data/formasConclusaoIS.json';
import { laudoAptoPadrao, peritoDoAmp, peritoMauriston, peritoDaLinha } from '../importacaoLoteIS';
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
const PERITOS = [
  perito('a', '2T CASSUNDÉ'), perito('b', 'CT MAURISTON'), perito('c', 'CF JULIO CESAR'), perito('d', '1T OLIVEIRA'), perito('e', 'CT MONICA VIRGINIA'),
];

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
  it('AMP "JRS/HNRE" (sem nome) → null (quem decide o padrão é peritoDaLinha)', () => {
    expect(peritoDoAmp('JRS/HNRE', PERITOS)).toBeNull();
  });
});

describe('peritoMauriston / peritoDaLinha', () => {
  it('peritoMauriston acha o perito "MAURISTON" entre os peritos', () => {
    expect(peritoMauriston(PERITOS)?.uid).toBe('b');
  });
  it('AMP "MPI/HNRE <nome>" casa pelo nome (não cai no padrão)', () => {
    expect(peritoDaLinha('MPI/HNRE CASSUNDE', PERITOS)?.uid).toBe('a');
  });
  it('AMP "JRS/HNRE" cai no padrão (Mauriston)', () => {
    expect(peritoDaLinha('JRS/HNRE', PERITOS)?.uid).toBe('b');
  });
  it('AMP "JRS/HNRE ... JSD/COM3ªDN" (junta dupla) também cai no padrão', () => {
    expect(peritoDaLinha('JRS/HNRE ... JSD/COM3ªDN', PERITOS)?.uid).toBe('b');
  });
  it('AMP "MPI/HNRE FULANO" (não identificado) fica null — não é JRS, não cai no padrão', () => {
    expect(peritoDaLinha('MPI/HNRE FULANO', PERITOS)).toBeNull();
  });
});

import fs from 'node:fs';
import path from 'node:path';
import { proporLote, chaveLinha, DS1A_PLACEHOLDER_MSG_ENVIADA, MOTIVO_PENDENTE_MSG_LOTE, type ContextoLote, type LinhaLoteIS } from '../importacaoLoteIS';
import { agendamentoPendente } from '../emailAgendamentoIS';
import { aberturaPendente } from '../pendenciasHomeIS';
import type { GrupoFinalidadeIS } from '../corposQuadros';
import type { ConfigAgenda } from '../inspecoes';
import type { MilitarRecord } from '../../services/firestoreMilitares';
import type { InspecaoRecord } from '../../services/firestoreInspecoes';

const grupos = (JSON.parse(fs.readFileSync(path.join(__dirname, '../../public/finalidadesIS.json'), 'utf8')) as { grupos: GrupoFinalidadeIS[] }).grupos;
const TODOS_OS_DIAS = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(d => [String(d), { manha: true, tarde: true }]));
const militar = (nip: string, extra: object = {}) => ({ id: nip, nip, nome: 'FULANO', pgq: 'CT (Md)', om: 'HNRe', temporario: false, inspecionado: `CT (Md) ${nip} FULANO`, ...extra }) as unknown as MilitarRecord;
/** IS já cadastrada (registro atual), para os testes de atualização. */
const isAtual = (is: string, extra: object = {}): InspecaoRecord => ({
  id: is, is: Number(is), situacao: 'aberta', status: 'aberta', dataAbertura: '2026-09-01', dataEntrevista: '',
  finalidade: 'Controle trienal', grupoFinalidade: 'Controle Periódico', amp: 'MPI', peritoUid: 'a', peritoNome: '2T CASSUNDÉ', peritoGmail: '',
  inspecionadoId: '26211521', inspecionado: 'CT (Md) 26211521 FULANO', laudo: '', dataLaudo: '', observacoes: '', restricoes: '', tis: '', ds1a: '',
  criadoPor: 'ADMIN', criadoEm: null, ...extra,
} as unknown as InspecaoRecord);
const ctxLote = (p: Partial<ContextoLote> = {}): ContextoLote => ({
  grupos, formas: F, militares: [militar('26211521'), militar('05034507')], peritos: PERITOS,
  existentes: new Map<string, InspecaoRecord>(), config: { a: TODOS_OS_DIAS, b: TODOS_OS_DIAS } as ConfigAgenda, bloqueios: [], ocupados: new Set<string>(),
  usuario: 'ADMIN', hoje: '2026-11-01', ...p,
});
const linha = (p: Partial<LinhaLoteIS> = {}): LinhaLoteIS => ({
  linha: 2, arquivo: 't.csv', is: '1248200', finalidade: 'Controle trienal', nome: 'FULANO', nip: '26211521', posto: 'CT (Md)', amp: 'MPI/HNRE CASSUNDE',
  inicio: '2026-10-19', laudo: '2026-10-27', tis: '026.000.56199', situacao: 'TIS Assinado', ...p,
});

describe('proporLote — finalizada (TIS preenchido)', () => {
  it('linha válida: finalizada, laudo apto, datas replicadas e 1º slot livre', () => {
    const [r] = proporLote([linha()], ctxLote());
    expect(r.ok).toBe(true);
    if (r.ok !== true) return;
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
    if (r.ok !== true) throw new Error('esperava ok');
    const doc = { ...r.dados, situacao: 'finalizada' };
    expect(agendamentoPendente(doc, '2026-10-01')).toBe(false);
    expect(aberturaPendente(doc)).toBe(false);
  });
  it('duas IS do mesmo perito e dia não dividem o slot', () => {
    const rs = proporLote([linha(), linha({ is: '1248201', nip: '05034507' })], ctxLote());
    const horas = rs.map(r => (r.ok === true ? r.dados.dataEntrevista : ''));
    expect(horas[0]).toBe('2026-10-27T07:30');
    expect(horas[1]).toBe('2026-10-27T07:50');
  });
  it('perito sem turno configurado no dia ainda recebe slot livre (data não precisa ser dia de atendimento)', () => {
    const [r] = proporLote([linha()], ctxLote({ config: {} }));
    expect(r.ok === true && r.dados.dataEntrevista).toBe('2026-10-27T07:30');
  });
  it('fim de semana ou dia cheio: overbooking (nunca fica "sem horário" — são sempre IS do passado)', () => {
    const [r] = proporLote([linha({ laudo: '2026-10-25' })], ctxLote());
    expect(r.ok).toBe(true);
    if (r.ok !== true) return;
    expect(r.dados.dataEntrevista).toBe('2026-10-25T07:30');
    expect(r.avisos).not.toContain('sem horário');
  });
  it('Laudo vazio: usa Início como data do laudo/entrevista', () => {
    const [r] = proporLote([linha({ laudo: '' })], ctxLote());
    expect(r.ok === true && r.dados.dataLaudo).toBe('2026-10-19');
  });
  it('AMP "JRS/HNRE" (sem nome): perito padrão CT (Md) Mauriston, sem perguntar nada', () => {
    const [r] = proporLote([linha({ amp: 'JRS/HNRE' })], ctxLote());
    expect(r.ok === true && r.dados.peritoUid).toBe('b');
    expect(r.ok === true && r.dados.amp).toBe('JRS');
  });
  it('motivos de linha ignorada', () => {
    const rs = proporLote([
      linha({ is: '10', nip: '' }),
      linha({ is: '11', finalidade: 'Finalidade que não existe' }),
      linha({ is: '12', amp: 'MPI/HNRE FULANO' }),
      linha({ is: '13', laudo: '', inicio: '' }),
    ], ctxLote());
    expect(rs.map(r => (r.ok === true ? 'ok' : (r as { motivo: string }).motivo))).toEqual([
      'Inspecionado sem NIP: cadastre manualmente', 'Finalidade não reconhecida', 'Perito não identificado', 'Data do laudo inválida',
    ]);
  });
  it('repetir o mesmo número no lote: só a primeira entra', () => {
    const rs = proporLote([linha(), linha({ linha: 3 })], ctxLote());
    expect(rs[0].ok).toBe(true);
    expect(rs[1].ok === true ? '' : (rs[1] as { motivo: string }).motivo).toBe('IS repetida no lote');
  });
  it('finalidade sem laudo apto simples: importa sem laudo e avisa', () => {
    const [r] = proporLote([linha({ finalidade: 'Finalidade que não existe' })], ctxLote());
    expect(r.ok).toBe(false);
    const [s] = proporLote([linha({ finalidade: 'Controle trienal' })], ctxLote({ formas: { ...F, regras: {} } as FormasConclusao }));
    expect(s.ok === true && s.dados.laudo).toBe('');
    expect(s.ok === true && s.avisos).toContain('sem laudo padrão');
  });
  it('finalidade sem casamento determinístico, mas resolvida por IA: entra com aviso', () => {
    const iaFinalidades = new Map([['finalidade escrita diferente', { finalidade: 'Controle trienal', grupo: 'Controle Periódico', amp: 'MPI' }]]);
    const [r] = proporLote([linha({ finalidade: 'Finalidade escrita diferente' })], ctxLote({ iaFinalidades }));
    expect(r.ok).toBe(true);
    expect(r.ok === true && r.avisos).toContain('finalidade via IA: confira');
  });
  it('NIP vazio: ignorada (não há como gerar o id do cadastro)', () => {
    const [r] = proporLote([linha({ nip: '', nome: 'NOVATO', posto: 'AM' })], ctxLote());
    expect(r.ok).toBe(false);
    expect(r.ok === false && r.motivo).toMatch(/sem NIP/);
  });
  it('NIP presente mas não cadastrado: cria cadastro pendente e usa esse id na IS', () => {
    const [r] = proporLote([linha({ nip: '99999999', nome: 'NOVATO', posto: 'AM' })], ctxLote({ militares: [] }));
    expect(r.ok).toBe(true);
    if (r.ok !== true) return;
    expect(r.novoCadastro).toMatchObject({ nip: '99999999', nome: 'NOVATO', pgq: 'AM', cadastroPendente: true, camposPendentes: ['om', 'vinculo', 'pgq'] });
    expect(r.dados.inspecionadoId).toBe('99999999');
  });
});

describe('proporLote — IS "Aberta" (TIS vazio)', () => {
  const aberta = (p: Partial<LinhaLoteIS> = {}) => linha({
    is: '1257534', finalidade: 'IS para conclusão de Curso de Formação', amp: '1T OLIVEIRA', inicio: '2026-09-23', laudo: '', tis: '',
    situacao: 'Assinaturas Pendentes', ...p,
  });
  it('vira IS Aberta, não agendada, com o médico já selecionado e sem horário', () => {
    const [r] = proporLote([aberta()], ctxLote());
    expect(r.ok).toBe(true);
    if (r.ok !== true) return;
    expect(r.dados).toMatchObject({
      status: 'aberta', dataAbertura: '2026-09-23', dataEntrevista: '', peritoUid: 'd', peritoNome: '1T OLIVEIRA', amp: 'MPI',
      laudo: '', dataLaudo: '', tis: '', ds1a: '', finalidade: 'IS para conclusão de Curso de Formação', importadaEmLote: true,
    });
    expect(r.dados.dataConclusao).toBeUndefined();
    expect(r.dados.emailsDispensados).toBeUndefined();
    expect(r.avisos).toEqual([]);
  });
  it('médico não identificado: importa mesmo assim, sem médico, e avisa', () => {
    const [r] = proporLote([aberta({ amp: 'MPI/HNRE FULANO' })], ctxLote());
    expect(r.ok).toBe(true);
    if (r.ok !== true) return;
    expect(r.dados.peritoUid).toBe('');
    expect(r.avisos).toContain('sem médico');
  });
  it('não gera pendência de e-mail de abertura (importada em lote)', () => {
    const [r] = proporLote([aberta()], ctxLote());
    if (r.ok !== true) throw new Error('esperava ok');
    expect(aberturaPendente({ ...r.dados, situacao: 'aberta' })).toBe(false);
    expect(aberturaPendente({ situacao: 'aberta' })).toBe(true);
  });
  it('início inválido e IS repetida (dentro do lote) continuam ignoradas', () => {
    const rs = proporLote([aberta({ inicio: '' }), aberta({ is: '9' }), aberta({ is: '9' })], ctxLote());
    expect(rs.map(r => (r.ok === true ? 'ok' : (r as { motivo: string }).motivo))).toEqual(['Data de início inválida', 'ok', 'IS repetida no lote']);
  });
  it('"Aberta" mas com TIS preenchido segue o caminho das finalizadas', () => {
    const [r] = proporLote([aberta({ laudo: '2026-09-24', tis: '026.000.1', finalidade: 'Controle trienal' })], ctxLote());
    expect(r.ok === true && r.dados.status).toBe('tis_assinado');
  });
  it('AMP "JRS/HNRE" e data passada: perito padrão Mauriston, sem perguntar (é histórico)', () => {
    const [r] = proporLote([aberta({ amp: 'JRS/HNRE' })], ctxLote());
    expect(r.ok === true && r.dados.peritoUid).toBe('b');
  });
  it('AMP "JRS/HNRE" e data de hoje/futura: pendente de resposta (data + perito)', () => {
    const [r] = proporLote([aberta({ amp: 'JRS/HNRE', inicio: '2026-12-01' })], ctxLote({ hoje: '2026-11-01' }));
    expect(r.ok).toBe('pendente_resposta');
  });
  it('respondida (data + perito escolhidos): entra agendada de verdade (respeita horário ocupado)', () => {
    const l = aberta({ amp: 'JRS/HNRE', inicio: '2026-12-01' });
    const respostasAbertaJrs = new Map([[chaveLinha(l), { data: '2026-12-01', peritoUid: 'b' }]]);
    const [r] = proporLote([l], ctxLote({ hoje: '2026-11-01', respostasAbertaJrs }));
    expect(r.ok).toBe(true);
    expect(r.ok === true && r.dados.dataEntrevista.startsWith('2026-12-01T')).toBe(true);
    expect(r.ok === true && r.dados.peritoUid).toBe('b');
  });
});

describe('proporLote — Situação fora de "Assinaturas Pendentes"/"TIS Assinado"', () => {
  it('TIS vazio e situação "Em Andamento": Aberta, sem data nem médico', () => {
    const [r] = proporLote([linha({ tis: '', situacao: 'Em Andamento' })], ctxLote());
    expect(r.ok).toBe(true);
    if (r.ok !== true) return;
    expect(r.dados).toMatchObject({
      status: 'aberta', dataAbertura: '2026-10-19', dataEntrevista: '', peritoUid: '', peritoNome: '', peritoGmail: '',
      laudo: '', dataLaudo: '', tis: '', ds1a: '',
    });
    expect(r.dados.dataConclusao).toBeUndefined();
    expect(r.avisos).toEqual([]);
  });
  it('TIS preenchido mas situação "Cancelada": ainda assim Aberta, sem agendamento (ignora o TIS)', () => {
    const [r] = proporLote([linha({ situacao: 'Cancelada' })], ctxLote());
    expect(r.ok).toBe(true);
    if (r.ok !== true) return;
    expect(r.dados.status).toBe('aberta');
    expect(r.dados.dataEntrevista).toBe('');
    expect(r.dados.peritoUid).toBe('');
  });
  it('situação ausente: segue a regra normal (pelo TIS)', () => {
    const [r] = proporLote([linha({ situacao: '' })], ctxLote());
    expect(r.ok === true && r.dados.status).toBe('tis_assinado');
  });
  it('situação reconhecida mas sem acento/maiúsculas ("tis assinado"): segue a regra normal', () => {
    const [r] = proporLote([linha({ situacao: 'tis assinado' })], ctxLote());
    expect(r.ok === true && r.dados.status).toBe('tis_assinado');
  });
  it('sem Início: ignorada mesmo com situação fora do padrão', () => {
    const [r] = proporLote([linha({ situacao: 'Em Andamento', inicio: '' })], ctxLote());
    expect(r.ok).toBe(false);
    expect(r.ok === false && r.motivo).toBe('Data de início inválida');
  });
});

describe('proporLote — atualização de IS já cadastrada', () => {
  it('IS já finalizada: atualização de segurança, sem mexer em horário/laudo/entrevista já gravados', () => {
    const atual = isAtual('1248200', {
      situacao: 'finalizada', status: 'tis_assinado', laudo: 'Apto para X', dataLaudo: '2026-09-10',
      dataEntrevista: '2026-09-10T09:00', tis: '026.000.1', ds1a: '12345',
    });
    const existentes = new Map([['1248200', atual]]);
    const [r] = proporLote([linha()], ctxLote({ existentes }));
    expect(r.ok).toBe(true);
    if (r.ok !== true) return;
    expect(r.atual).toBe(atual);
    expect(r.avisos).toContain('IS já finalizada: nenhuma alteração aplicada');
    expect(r.dados).toMatchObject({
      dataEntrevista: '2026-09-10T09:00', laudo: 'Apto para X', dataLaudo: '2026-09-10', tis: '026.000.1', ds1a: '12345', status: 'tis_assinado',
    });
    expect(r.minutaParaRegistrar).toBeUndefined();
  });
  it('IS existente ainda não finalizada + TIS preenchido: pendente de resposta (MSG já enviada?) até o Admin responder', () => {
    const existentes = new Map([['1248200', isAtual('1248200')]]);
    const [r] = proporLote([linha()], ctxLote({ existentes }));
    expect(r.ok).toBe('pendente_resposta');
    expect(r.ok === 'pendente_resposta' && r.motivo).toBe(MOTIVO_PENDENTE_MSG_LOTE);
  });
  it('linhas de criação (sem IS existente) no mesmo lote não dependem da resposta da atualização', () => {
    const existentes = new Map([['1248200', isAtual('1248200')]]);
    const rs = proporLote([linha(), linha({ is: '1248201', nip: '05034507' })], ctxLote({ existentes }));
    expect(rs[0].ok).toBe('pendente_resposta');
    expect(rs[1].ok).toBe(true);
  });
  it('resposta "Sim" (MSG já enviada): finaliza, sem flag de pendência, com minuta pronta (DS-1A "[xxxxx]")', () => {
    const existentes = new Map([['1248200', isAtual('1248200')]]);
    const [r] = proporLote([linha()], ctxLote({ existentes, respostaMsgJaEnviada: true }));
    expect(r.ok).toBe(true);
    if (r.ok !== true) return;
    expect(r.atual).toBeDefined();
    expect(r.dados.status).toBe('tis_assinado');
    expect(r.dados.ds1aPendenteLote).toBeUndefined();
    expect(r.minutaParaRegistrar).toBeDefined();
    expect(r.minutaParaRegistrar!.texto).toContain(DS1A_PLACEHOLDER_MSG_ENVIADA);
  });
  it('resposta "Não" (MSG ainda não enviada): finaliza com ds1aPendenteLote, sem minuta automática', () => {
    const existentes = new Map([['1248200', isAtual('1248200')]]);
    const [r] = proporLote([linha()], ctxLote({ existentes, respostaMsgJaEnviada: false }));
    expect(r.ok).toBe(true);
    if (r.ok !== true) return;
    expect(r.dados.status).toBe('tis_assinado');
    expect(r.dados.ds1aPendenteLote).toBe(true);
    expect(r.minutaParaRegistrar).toBeUndefined();
  });
  it('criação (sem IS existente) finalizando sem DS-1A: nunca pergunta nem marca ds1aPendenteLote', () => {
    const [r] = proporLote([linha()], ctxLote());
    expect(r.ok).toBe(true);
    if (r.ok !== true) return;
    expect(r.dados.ds1aPendenteLote).toBeUndefined();
    expect(r.minutaParaRegistrar).toBeUndefined();
  });
});
