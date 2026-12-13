// Ficheiro: scripts/verificacao-visual/dados.mjs
// Dados fictícios para a verificação visual do app nos emuladores do Firebase (NUNCA na produção).
// Genérico e reutilizável: cobre usuários de todos os perfis, a base de inspecionados, peritos,
// configuração da agenda e bloqueios, além de registros nas demais páginas (Inspeções de Saúde,
// Concursos, Pareceres, Perícia Menor, Escala do SPA e Férias), com variações pensadas para dar
// conteúdo real a qualquer tela — não só à página que motivou a 1ª versão deste script (Inspeções
// de Saúde, auditoria v3.3 · colunas Finalidade/Perito).
//
// Usado por scripts/verificacao-visual/orquestrar.mjs (dentro de `firebase emulators:exec`, nos
// mesmos moldes do `test:e2e`): os dados somem quando os emuladores desligam, nunca tocam a
// produção. Pode ser chamado isoladamente (`node scripts/verificacao-visual/dados.mjs`) com os
// emuladores já rodando (ver README.md da pasta).
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

export const PROJETO = 'demo-jrs';
export const SENHA = 'senha-dev-123';

// --- Usuários (um por perfil existente no app; ver config/permissions.ts ROLES + "admin") ---------------------
// Os perfis "admin", "user_medicos" e "user_medicos_mpi" também contam como PERITOS das IS
// (services/peritosIS.ts): um com foto (imageProfile) e outro sem, por AMP, para conferir o avatar
// (iniciais × foto) e a animação de hover/foco na coluna Perito.
const FOTO_1 =
  'data:image/svg+xml;base64,' +
  Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><rect width="128" height="128" fill="#050F41"/>' +
    '<circle cx="64" cy="50" r="28" fill="#FAB932"/><rect x="24" y="86" width="80" height="42" rx="20" fill="#FAB932"/></svg>',
  ).toString('base64');
const FOTO_2 =
  'data:image/svg+xml;base64,' +
  Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><rect width="128" height="128" fill="#079551"/>' +
    '<circle cx="64" cy="50" r="28" fill="#fff"/><rect x="24" y="86" width="80" height="42" rx="20" fill="#fff"/></svg>',
  ).toString('base64');

export const ADMIN = { uid: 'dev-admin', usuario: 'CT ADMIN DEV', nome: 'ADMIN DESENVOLVIMENTO', nip: '00000000', perfil: 'admin', imageProfile: FOTO_1 };
export const MEDICO_JRS_1 = { uid: 'dev-med-jrs-1', usuario: 'CT SILVA JRS', nome: 'SILVA JRS', nip: '10111111', perfil: 'user_medicos', imageProfile: FOTO_2 };
export const MEDICO_JRS_2 = { uid: 'dev-med-jrs-2', usuario: 'CC OLIVEIRA JRS', nome: 'OLIVEIRA JRS', nip: '10222222', perfil: 'user_medicos', imageProfile: '' };
export const MEDICO_MPI = { uid: 'dev-med-mpi', usuario: 'CT COSTA MPI', nome: 'COSTA MPI', nip: '10333333', perfil: 'user_medicos_mpi', imageProfile: '' };
export const SECRETARIA = { uid: 'dev-secretaria', usuario: '1SG SOUZA SEC', nome: 'SOUZA SECRETARIA', nip: '20444444', perfil: 'user_secretaria', imageProfile: '' };
export const MEDICO_GERAL = { uid: 'dev-med-geral', usuario: 'CT PEREIRA GERAL', nome: 'PEREIRA GERAL', nip: '20555555', perfil: 'user_medicos_geral', imageProfile: '' };
export const USUARIOS = [ADMIN, MEDICO_JRS_1, MEDICO_JRS_2, MEDICO_MPI, SECRETARIA, MEDICO_GERAL];

// --- Inspecionados (coleção "militares"): variam OM (todas preenchidas, para o "Nome (OM)" da
// coluna Inspecionado), posto/graduação e tipo. ---------------------------------------------------
const nipFmt = (n) => `${n.slice(0, 2)}.${n.slice(2, 6)}.${n.slice(6, 8)}`;
const inspecionadoTexto = (pgq, nip, nome) => `${pgq} ${nipFmt(nip)} ${nome}`;
const militar = (nip, pgq, nome, om) => ({
  id: nip, nip, pgq, nome, om, temporario: false, ativo: true, email: '',
  inspecionado: inspecionadoTexto(pgq, nip, nome),
});
export const INSPECIONADOS = [
  militar('40000001', 'CB-MN', 'ALVES PEREIRA DA SILVA', 'HNRe'),
  militar('40000002', '1T (IM)', 'BRUNO SANTOS CALOIA', 'EAMPE'),
  militar('40000003', 'SO-EP', 'CARLA MENEZES GONCALVES', 'CPPB'),
  militar('40000004', 'CB-MN', 'DANIEL COSTA BRAGA', 'CPPE'),
  militar('40000005', '2SG-EF', 'ELIANE LIRA NASCIMENTO', 'OCM'),
  militar('40000006', 'CT (Md)', 'FABIO ALBUQUERQUE RODRIGUES', 'CPPE'),
  militar('40000007', '3SG-EF', 'GABRIEL SOUZA LEAO', 'HNRe'),
  militar('40000008', 'SO-CL', 'HELENA RIBEIRO SANTOS', 'EAMPE'),
];
const insp = (nip) => INSPECIONADOS.find((m) => m.nip === nip);

// --- Datas auxiliares ------------------------------------------------------------------------------
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const HOJE = iso(new Date());
const dias = (n) => iso(new Date(Date.now() + n * 86_400_000));
export const AMANHA = dias(1);

// Finalidade bem longa (fictícia), só para checar a quebra de linha da coluna Finalidade.
export const FINALIDADE_LONGA =
  'Verificação de Deficiência Funcional Incapacitante Decorrente de Acidente em Serviço, com Nexo de ' +
  'Causalidade Reconhecido e Agravamento por Doença Pré-existente Comprovado em Perícia Médica Complementar';

// --- Inspeções de Saúde: Ativas e Finalizadas, com e sem entrevista, finalidades repetidas entre
// elas (para o filtro de Finalidade por aba) e peritos variados (com/sem foto, JRS/MPI). ----------
const base = (numero, campos) => ({
  is: numero, dataAbertura: HOJE, dataEntrevista: '', finalidade: '', grupoFinalidade: 'Verificações e Términos', amp: 'JRS',
  peritoUid: '', peritoNome: '', peritoGmail: '', inspecionadoId: '', inspecionado: '',
  situacao: 'aberta', status: 'aberta', dataLaudo: '', laudo: '', observacoes: '', restricoes: '', tis: '', ds1a: '',
  criadoPor: ADMIN.usuario, ...campos,
});
const deInsp = (nip) => ({ inspecionadoId: nip, inspecionado: insp(nip).inspecionado });
const dePerito = (p) => ({ peritoUid: p.uid, peritoNome: p.usuario, peritoGmail: '' });

export const INSPECOES = [
  // Ativas · abertas sem agendamento (uma delas com a finalidade bem longa).
  base(50001, { finalidade: 'Verificação de Deficiência Funcional', ...deInsp('40000001') }),
  base(50004, { finalidade: FINALIDADE_LONGA, ...deInsp('40000004') }),
  base(50008, { finalidade: 'Término de Restrições', ...deInsp('40000003') }),
  // Ativas · agendadas (hoje), com perito com foto e sem foto.
  base(50002, {
    finalidade: 'Término de Restrições', dataEntrevista: `${HOJE}T09:00`, situacao: 'andamento', status: 'agendada',
    ...deInsp('40000002'), ...dePerito(MEDICO_JRS_1),
  }),
  base(50003, {
    finalidade: 'Verificação de Deficiência Funcional', dataEntrevista: `${HOJE}T10:00`, situacao: 'andamento', status: 'agendada',
    ...deInsp('40000003'), ...dePerito(MEDICO_JRS_2),
  }),
  base(50007, {
    finalidade: 'Controle Trienal', grupoFinalidade: 'Controle Periódico', amp: 'MPI', dataEntrevista: `${AMANHA}T08:00`,
    situacao: 'andamento', status: 'agendada', ...deInsp('40000007'), ...dePerito(MEDICO_MPI),
  }),
  // Ativas · entrevistadas, aguardando conclusão (etapas do fluxo).
  base(50005, {
    finalidade: 'Término de Incapacidade', dataEntrevista: `${dias(-5)}T09:00`, situacao: 'andamento', status: 'conclusao_pendente',
    ...deInsp('40000005'), ...dePerito(MEDICO_JRS_1), laudo: 'Apto para o SAM.',
  }),
  base(50006, {
    finalidade: 'Verificação de Deficiência Funcional - Fato novo', dataEntrevista: `${dias(-7)}T10:00`, situacao: 'andamento', status: 'votacao_pendente',
    ...deInsp('40000006'), ...dePerito(MEDICO_JRS_2), laudo: 'Apto com restrições.',
  }),
  // Finalizadas (situacao: 'finalizada'): TIS assinado e uma cancelada, com finalidades repetidas das Ativas
  // e também a finalidade longa (para checar a quebra de linha nas duas abas).
  base(50101, {
    finalidade: 'Verificação de Deficiência Funcional', dataEntrevista: `${dias(-30)}T09:00`, situacao: 'finalizada', status: 'tis_assinado',
    ...deInsp('40000008'), ...dePerito(MEDICO_JRS_1), dataLaudo: dias(-25), laudo: 'Apto.', tis: '026.000.101',
  }),
  base(50102, {
    finalidade: 'Término de Incapacidade', dataEntrevista: `${dias(-40)}T10:00`, situacao: 'finalizada', status: 'tis_assinado',
    ...deInsp('40000001'), ...dePerito(MEDICO_JRS_2), dataLaudo: dias(-35), laudo: 'Apto.', tis: '026.000.102',
  }),
  base(50104, {
    finalidade: FINALIDADE_LONGA, dataEntrevista: `${dias(-20)}T11:00`, situacao: 'finalizada', status: 'tis_assinado',
    ...deInsp('40000004'), ...dePerito(MEDICO_JRS_1), dataLaudo: dias(-15), laudo: 'Apto com restrições.', tis: '026.000.104',
  }),
  base(50103, {
    finalidade: 'Controle Trienal', grupoFinalidade: 'Controle Periódico', amp: 'MPI', dataEntrevista: `${dias(-10)}T08:00`,
    situacao: 'finalizada', status: 'cancelada', ...deInsp('40000007'), ...dePerito(MEDICO_MPI),
    observacoes: 'Cancelada por falta (dados fictícios).', motivoCancelamento: 'falta',
  }),
];

// --- Configuração da agenda das IS (config/agendaIS): os 3 peritos atendem manhã e tarde, dias úteis. ---------
const turnosDiaInteiro = { manha: true, tarde: true };
const semanaInteira = { 1: turnosDiaInteiro, 2: turnosDiaInteiro, 3: turnosDiaInteiro, 4: turnosDiaInteiro, 5: turnosDiaInteiro };
export const CONFIG_AGENDA = {
  [ADMIN.uid]: semanaInteira, [MEDICO_JRS_1.uid]: semanaInteira, [MEDICO_JRS_2.uid]: semanaInteira, [MEDICO_MPI.uid]: semanaInteira,
};

// --- Bloqueios da agenda: um turno bloqueado (um perito) e um período de férias (todos os peritos). -----------
export const BLOQUEIOS = [
  { id: 'dev-bloqueio-turno', data: AMANHA, turno: 'tarde', peritoUid: MEDICO_JRS_2.uid, peritoNome: MEDICO_JRS_2.usuario, motivo: 'Curso (dados fictícios)' },
  { id: 'dev-bloqueio-periodo', data: dias(15), dataFim: dias(19), turno: 'dia', peritoUid: '*', motivo: 'Recesso da JRS (dados fictícios)' },
];

// --- Concurso (página Concursos): um candidato de hoje e um atrasado, como no e2e. -----------------------------
export const CONCURSO = { id: 'DEV-2026', nome: 'DEV/2026' };
const candidato = (nome, dataAgendamento) => ({
  nome, dataAgendamento, status: '', observacoes: '', finalizado: false, recurso: false, dataLaudo: '', laudo: '', numTIS: '',
  termoRecursoUrl: '', termoCientificacaoUrl: '', solicitacoesParecer: [], solicitacoesExames: [],
  examesQtd: 0, examesPdfUrls: [], examesEnviadoEm: '',
});
export const CANDIDATOS_CONCURSO = [
  { id: '1001', doc: candidato('CANDIDATO DE HOJE (DEV)', HOJE) },
  { id: '1002', doc: candidato('CANDIDATO ATRASADO (DEV)', dias(-3)) },
];

// --- Pareceres: um solicitado (no prazo), um atrasado e um concluído. ------------------------------------------
export const PARECERES = [
  {
    id: 'dev-parecer-1', militarId: '40000001', especialidade: 'Ortopedia', finalidade: 'Verificação de Deficiência Funcional',
    historico: 'Histórico fictício (verificação visual).', quesitos: ['Há incapacidade definitiva para o serviço militar?'],
    status: 'solicitado', criadoEmDias: -2,
  },
  {
    id: 'dev-parecer-2', militarId: '40000005', especialidade: 'Psiquiatria', finalidade: 'Término de Incapacidade',
    historico: 'Histórico fictício (verificação visual).', quesitos: ['Há remissão do quadro psiquiátrico?'],
    status: 'solicitado', criadoEmDias: -25,
  },
  {
    id: 'dev-parecer-3', militarId: '40000002', especialidade: 'Cardiologia', finalidade: 'Término de Restrições',
    historico: 'Histórico fictício (verificação visual).', quesitos: ['As restrições cardiológicas persistem?'],
    status: 'concluido', criadoEmDias: -40, pdfUrl: '',
  },
];

// --- Perícias menores: uma recente e uma mais antiga. ----------------------------------------------------------
export const PERICIAS_MENORES = [
  {
    id: 'dev-pericia-1', militarId: '40000003', cid: 'M54.5 - Dor lombar baixa', dispensas: ['Marchas', 'Embarque'],
    dataAtestadoDias: -1, tempoAtestado: 3, tempoHomologado: 3, dataTerminoDias: 2, vdf: false,
  },
  {
    id: 'dev-pericia-2', militarId: '40000006', cid: 'S93.4 - Entorse de tornozelo', dispensas: ['TODAS AS ATIVIDADES'],
    dataAtestadoDias: -10, tempoAtestado: 7, tempoHomologado: 7, dataTerminoDias: -3, vdf: false,
  },
];

// --- Escala de serviço do SPA: a semana corrente (um documento por dia). ---------------------------------------
export const ESCALA_DIAS = Array.from({ length: 7 }, (_, i) => ({
  data: dias(i - 2),
  supervisor: i % 2 === 0 ? MEDICO_JRS_1.usuario : MEDICO_JRS_2.usuario,
  retemSupervisao: ADMIN.usuario,
  dia: [MEDICO_JRS_1.usuario, MEDICO_JRS_2.usuario],
  retemDia: MEDICO_GERAL.usuario,
  noite: [MEDICO_MPI.usuario, MEDICO_GERAL.usuario],
  retemNoite: ADMIN.usuario,
}));

// --- Férias/afastamentos: um programado (Admin, médico JRS). ---------------------------------------------------
export const AFASTAMENTOS = [
  {
    id: 'dev-afastamento-1', usuarioUid: MEDICO_JRS_2.uid, usuario: MEDICO_JRS_2.usuario, perfil: MEDICO_JRS_2.perfil,
    tipo: 'ferias', dataInicio: dias(30), duracaoDias: 15, dataFim: dias(44), status: 'programada', referencia: String(new Date().getFullYear()),
    observacoes: 'Férias fictícias (verificação visual).', arquivos: [],
  },
];

// Mesmo e-mail sintético de services/firebaseAuth.ts (usuarioToEmail).
const email = (usuario) =>
  `${usuario.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/(^-|-$)/g, '').toLowerCase()}@jrs-hnre.internal`;

/** Grava tudo nos emuladores (idempotente: pode rodar várias vezes). Nunca aponta para produção. */
export const semear = async () => {
  const app = initializeApp({ projectId: PROJETO });
  const auth = getAuth(app);
  const db = getFirestore(app);
  const agora = new Date();

  for (const u of USUARIOS) {
    await auth.createUser({ uid: u.uid, email: email(u.usuario), password: SENHA }).catch((e) => {
      if (e.code !== 'auth/uid-already-exists') throw e;
    });
    await db.doc(`usuarios/${u.uid}`).set({
      usuario: u.usuario, nome: u.nome, nip: u.nip, perfil: u.perfil, ativo: true, postoGraduacao: '', cargo: '',
      crmPe: '', rqe: '', email: '', gmail: '', celular: '', imageProfile: u.imageProfile || '', senhaTemporaria: false,
      pwaTutorialConcluido: true,
    });
    await db.doc(`usuarios_publicos/${u.uid}`).set({ usuario: u.usuario, ativo: true });
  }

  for (const m of INSPECIONADOS) {
    const { id, ...dadosDoc } = m;
    await db.doc(`militares/${id}`).set(dadosDoc);
  }

  await db.doc('config/agendaIS').set({ peritos: CONFIG_AGENDA, atualizadoEm: agora });

  for (const b of BLOQUEIOS) {
    const { id, ...dadosDoc } = b;
    await db.doc(`bloqueiosAgenda/${id}`).set(dadosDoc);
  }

  for (const is of INSPECOES) {
    await db.doc(`inspecoes/${is.is}`).set({ ...is, criadoEm: agora });
  }

  await db.doc(`concursos/${CONCURSO.id}`).set({
    nome: CONCURSO.nome, status: 'em_andamento', dataHoraMensagemInicial: '', assuntoMensagemInicial: '',
    periodoInicioISO: '', periodoFimISO: '', totalCandidatos: CANDIDATOS_CONCURSO.length, criadoEm: agora.toISOString(),
  });
  for (const c of CANDIDATOS_CONCURSO) await db.doc(`concursos/${CONCURSO.id}/candidatos/${c.id}`).set(c.doc);

  for (const p of PARECERES) {
    const m = insp(p.militarId);
    await db.doc(`pareceres/${p.id}`).set({
      militarId: p.militarId, inspecionado: m.inspecionado, especialidade: p.especialidade, finalidade: p.finalidade,
      historico: p.historico, quesitos: p.quesitos, pdfUrl: p.pdfUrl || '', status: p.status,
      solicitanteUid: ADMIN.uid, solicitanteNome: ADMIN.nome, solicitanteUsuario: ADMIN.usuario, solicitantePosto: 'CT',
      criadoEm: new Date(Date.now() + p.criadoEmDias * 86_400_000),
    });
  }

  for (const pm of PERICIAS_MENORES) {
    const m = insp(pm.militarId);
    await db.doc(`periciasMenores/${pm.id}`).set({
      militarId: pm.militarId, inspecionado: m.inspecionado, om: m.om, cid: pm.cid, dispensas: pm.dispensas,
      dataAtestado: dias(pm.dataAtestadoDias), tempoAtestado: pm.tempoAtestado, tempoHomologado: pm.tempoHomologado,
      dataTermino: dias(pm.dataTerminoDias), vdf: pm.vdf, peritoUsuario: MEDICO_JRS_1.usuario, peritoNome: MEDICO_JRS_1.nome,
      peritoUid: MEDICO_JRS_1.uid, pdfUrl: '', criadoEm: new Date(Date.now() + pm.dataAtestadoDias * 86_400_000),
    });
  }

  for (const d of ESCALA_DIAS) await db.doc(`escalaSpa/${d.data}`).set({ ...d, atualizadoEm: agora });

  for (const a of AFASTAMENTOS) {
    const { id, ...dadosDoc } = a;
    await db.doc(`afastamentos/${id}`).set({ ...dadosDoc, criadoEm: agora });
  }
};

// Permite rodar isoladamente: `node scripts/verificacao-visual/dados.mjs`, com os emuladores já de pé
// (ex.: `firebase emulators:start --only auth,firestore --project demo-jrs` noutro terminal).
if (import.meta.url === `file://${process.argv[1]}`) {
  process.env.FIRESTORE_EMULATOR_HOST ||= 'localhost:8080';
  process.env.FIREBASE_AUTH_EMULATOR_HOST ||= 'localhost:9099';
  await semear();
  console.log('Dados fictícios gravados nos emuladores (projeto demo-jrs).');
}
