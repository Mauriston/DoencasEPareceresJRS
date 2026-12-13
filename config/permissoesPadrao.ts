// Ficheiro: config/permissoesPadrao.ts
// Padrões da matriz de permissões (páginas e funcionalidades) por perfil, sem
// nenhuma dependência do Firebase: usados pelo app (config/permissions.ts, que
// os reexporta e soma a matriz salva no Firestore) e pelo servidor (server.ts,
// que escolhe os destinatários das notificações conforme o perfil).

export type Role = 'user_medicos' | 'user_secretaria' | 'user_medicos_mpi' | 'user_medicos_geral';

// Perfil novo (user_medicos_mpi) começa espelhando os defaults de
// user_medicos — o Admin ajusta a matriz depois conforme a necessidade.
export const DEFAULT_PAGE_PERMISSIONS: Record<string, Record<Role, boolean>> = {
  guide: { user_medicos: true, user_secretaria: true, user_medicos_mpi: true, user_medicos_geral: false },
  portaria: { user_medicos: true, user_secretaria: true, user_medicos_mpi: true, user_medicos_geral: false },
  concursosJRS: { user_medicos: true, user_secretaria: true, user_medicos_mpi: true, user_medicos_geral: false },
  concursos: { user_medicos: true, user_secretaria: true, user_medicos_mpi: true, user_medicos_geral: false },
  exames: { user_medicos: true, user_secretaria: true, user_medicos_mpi: true, user_medicos_geral: true },
  pareceres: { user_medicos: true, user_secretaria: false, user_medicos_mpi: true, user_medicos_geral: false },
  inspecoes: { user_medicos: true, user_secretaria: true, user_medicos_mpi: true, user_medicos_geral: false },
  // Inspecionados começa restrita ao Admin (como era "Militares"); o Admin libera por perfil.
  militares: { user_medicos: false, user_secretaria: false, user_medicos_mpi: false, user_medicos_geral: false },
  escala: { user_medicos: true, user_secretaria: false, user_medicos_mpi: true, user_medicos_geral: true },
  mensagens: { user_medicos: false, user_secretaria: false, user_medicos_mpi: false, user_medicos_geral: false },
  dgpm406: { user_medicos: true, user_secretaria: true, user_medicos_mpi: true, user_medicos_geral: false },
  // Protocolos Clínicos do HNRe: conteúdo assistencial — liberado também ao Médicos Geral.
  protocolos: { user_medicos: true, user_secretaria: false, user_medicos_mpi: true, user_medicos_geral: true },
  // Bizus Ortop: consulta clínica de Ortopedia — como os Protocolos Clínicos, liberada também ao Médicos Geral.
  bizus: { user_medicos: true, user_secretaria: false, user_medicos_mpi: true, user_medicos_geral: true },
  laws: { user_medicos: true, user_secretaria: true, user_medicos_mpi: true, user_medicos_geral: false },
  'ordem-interna': { user_medicos: true, user_secretaria: true, user_medicos_mpi: true, user_medicos_geral: false },
  videos: { user_medicos: true, user_secretaria: false, user_medicos_mpi: true, user_medicos_geral: false },
  apresentacoes: { user_medicos: true, user_secretaria: false, user_medicos_mpi: true, user_medicos_geral: false },
  // Férias: a equipe da JRS (as regras do Firestore só deixam a equipe ler os afastamentos).
  ferias: { user_medicos: true, user_secretaria: true, user_medicos_mpi: true, user_medicos_geral: false },
  // Sobre o app: começa oculta para todos (o Admin sempre vê); liberar por perfil em Usuários quando for publicada.
  // Sobre o app: liberada a todos os perfis (auditoria v3, SB1).
  sobre: { user_medicos: true, user_secretaria: true, user_medicos_mpi: true, user_medicos_geral: true },
  // Feedback (elogios, sugestões e problemas ao Admin): liberado a todos; o Admin vê a lista recebida.
  feedback: { user_medicos: true, user_secretaria: true, user_medicos_mpi: true, user_medicos_geral: true },
  // "Add à Tela de Início" (Ajuda): só abre o diálogo de instalação — liberado a todos.
  'instalar-app': { user_medicos: true, user_secretaria: true, user_medicos_mpi: true, user_medicos_geral: true },
  // Painel (indicadores do período): todos menos o Médicos Geral.
  painel: { user_medicos: true, user_secretaria: true, user_medicos_mpi: true, user_medicos_geral: false },
};

export type FeatureKey =
  | 'concursosJRS.editarDadosTabela'
  | 'concursosJRS.registrarMensagemPDF'
  | 'concursosJRS.reagendar'
  | 'concursosJRS.gerarMinutaResultados'
  | 'concursosJRS.importarCsv'
  | 'concursosJRS.abrirEncerrarConcurso'
  | 'concursosJRS.registrarMensagemArquivo'
  | 'concursosJRS.listarMensagens'
  | 'concursosJRS.adicionarCandidato'
  | 'concursosJRS.visualizarTabela'
  | 'concursosJRS.gerarTermoRecurso'
  | 'concursosJRS.solicitarParecerExames'
  | 'concursosJRS.enviarExamesCandidato'
  | 'concursosJRS.enviarEmailInaptos'
  | 'inspecoes.cadastrar'
  | 'inspecoes.agendar'
  | 'inspecoes.editar'
  | 'inspecoes.gerarMinuta'
  | 'inspecoes.bloquearAgenda'
  | 'inspecoes.enviarExames'
  | 'inspecoes.enviarEmails'
  | 'inspecoes.cancelar'
  | 'inspecoes.reabrir'
  | 'inspecoes.excluir'
  | 'inspecoes.gravarEntrevista'
  | 'militares.cadastrar'
  | 'pareceres.gerar'
  | 'pareceres.resposta'
  | 'pericia-menor.novo'
  | 'pericia-menor.historico'
  | 'ficha.afastamentos'
  | 'ficha.atestados'
  | 'ficha.pareceres'
  | 'ficha.exames'
  | 'ficha.guias'
  | 'ficha.emails'
  | 'ficha.mensagens'
  | 'ficha.outros'
  | 'ficha.transcricoes'
  | 'ficha.zimbraSecretaria'
  | 'bizus.radiografia'
  | 'bizus.lombalgia'
  | 'bizus.periop';

// Os padrões das funcionalidades "concursosJRS.*" se repetem em firestore.rules (função pode()),
// que aplica a mesma matriz nas gravações: ao mudar um padrão aqui, mude lá também e rode
// scripts/testar-regras-firestore.cjs.
export const DEFAULT_FEATURE_PERMISSIONS: Record<FeatureKey, Record<Role, boolean>> = {
  'concursosJRS.editarDadosTabela': { user_medicos: true, user_secretaria: false, user_medicos_mpi: true, user_medicos_geral: false },
  'concursosJRS.registrarMensagemPDF': { user_medicos: true, user_secretaria: false, user_medicos_mpi: true, user_medicos_geral: false },
  'concursosJRS.reagendar': { user_medicos: false, user_secretaria: true, user_medicos_mpi: false, user_medicos_geral: false },
  'concursosJRS.gerarMinutaResultados': { user_medicos: true, user_secretaria: false, user_medicos_mpi: true, user_medicos_geral: false },
  'concursosJRS.importarCsv': { user_medicos: false, user_secretaria: false, user_medicos_mpi: false, user_medicos_geral: false },
  'concursosJRS.abrirEncerrarConcurso': { user_medicos: false, user_secretaria: false, user_medicos_mpi: false, user_medicos_geral: false },
  'concursosJRS.registrarMensagemArquivo': { user_medicos: true, user_secretaria: false, user_medicos_mpi: true, user_medicos_geral: false },
  'concursosJRS.listarMensagens': { user_medicos: true, user_secretaria: true, user_medicos_mpi: true, user_medicos_geral: false },
  'concursosJRS.adicionarCandidato': { user_medicos: true, user_secretaria: false, user_medicos_mpi: true, user_medicos_geral: false },
  'concursosJRS.visualizarTabela': { user_medicos: true, user_secretaria: true, user_medicos_mpi: true, user_medicos_geral: false },
  'concursosJRS.gerarTermoRecurso': { user_medicos: true, user_secretaria: false, user_medicos_mpi: true, user_medicos_geral: false },
  'concursosJRS.solicitarParecerExames': { user_medicos: true, user_secretaria: false, user_medicos_mpi: true, user_medicos_geral: false },
  // Enviar os exames entregues pelo candidato é trabalho de recepção/secretaria tanto quanto dos médicos.
  'concursosJRS.enviarExamesCandidato': { user_medicos: true, user_secretaria: true, user_medicos_mpi: true, user_medicos_geral: false },
  // E-mails e cancelamento: por padrão Admin e Secretaria (como antes de virarem configuráveis).
  'concursosJRS.enviarEmailInaptos': { user_medicos: false, user_secretaria: true, user_medicos_mpi: false, user_medicos_geral: false },
  'inspecoes.enviarEmails': { user_medicos: false, user_secretaria: true, user_medicos_mpi: false, user_medicos_geral: false },
  'inspecoes.cancelar': { user_medicos: false, user_secretaria: true, user_medicos_mpi: false, user_medicos_geral: false },
  // Reabrir IS concluída (além de quem a concluiu) e excluir IS não finalizada (com tudo o que é dela: rota
  // POST /api/inspecoes/excluir e firestore.rules): por padrão Admin e Secretaria.
  'inspecoes.reabrir': { user_medicos: false, user_secretaria: true, user_medicos_mpi: false, user_medicos_geral: false },
  'inspecoes.excluir': { user_medicos: false, user_secretaria: true, user_medicos_mpi: false, user_medicos_geral: false },
  // Gravar a entrevista da IS (ainda limitada aos perfis da junta — config/entrevistas.ts): por padrão só o Admin.
  'inspecoes.gravarEntrevista': { user_medicos: false, user_secretaria: false, user_medicos_mpi: false, user_medicos_geral: false },
  'inspecoes.cadastrar': { user_medicos: true, user_secretaria: true, user_medicos_mpi: true, user_medicos_geral: false },
  'inspecoes.agendar': { user_medicos: true, user_secretaria: true, user_medicos_mpi: true, user_medicos_geral: false },
  'inspecoes.editar': { user_medicos: true, user_secretaria: true, user_medicos_mpi: true, user_medicos_geral: false },
  'inspecoes.gerarMinuta': { user_medicos: true, user_secretaria: true, user_medicos_mpi: true, user_medicos_geral: false },
  'inspecoes.enviarExames': { user_medicos: true, user_secretaria: true, user_medicos_mpi: true, user_medicos_geral: false },
  // Bloqueios: por padrão só Admin e Secretaria; se o Admin liberar a um perfil médico, ele só bloqueia os próprios turnos.
  'inspecoes.bloquearAgenda': { user_medicos: false, user_secretaria: true, user_medicos_mpi: false, user_medicos_geral: false },
  'militares.cadastrar': { user_medicos: true, user_secretaria: true, user_medicos_mpi: true, user_medicos_geral: false },
  'pareceres.gerar': { user_medicos: true, user_secretaria: false, user_medicos_mpi: true, user_medicos_geral: false },
  // Resposta de Parecer (Ficha › Pareceres): a gravação no pedido segue a regra dos médicos (firestore.rules, pareceres).
  'pareceres.resposta': { user_medicos: true, user_secretaria: false, user_medicos_mpi: true, user_medicos_geral: false },
  'pericia-menor.novo': { user_medicos: true, user_secretaria: false, user_medicos_mpi: true, user_medicos_geral: true },
  'pericia-menor.historico': { user_medicos: true, user_secretaria: false, user_medicos_mpi: true, user_medicos_geral: true },
  // Abas da Ficha do inspecionado (além de "Inspeções de Saúde" e "Perícias Menores", que seguem as permissões
  // das páginas/funções de origem). "Outros" começa desligada para todos (e a aba fica desabilitada até ser
  // implementada); "Transcrições" só para o Admin por enquanto, e ainda limitada aos perfis que gravam entrevista.
  // Afastamentos (só leitura): todos os perfis, inclusive o User Médicos Geral, que vê também os das IS.
  'ficha.afastamentos': { user_medicos: true, user_secretaria: true, user_medicos_mpi: true, user_medicos_geral: true },
  'ficha.atestados': { user_medicos: true, user_secretaria: false, user_medicos_mpi: true, user_medicos_geral: false },
  'ficha.pareceres': { user_medicos: true, user_secretaria: false, user_medicos_mpi: true, user_medicos_geral: false },
  'ficha.exames': { user_medicos: true, user_secretaria: true, user_medicos_mpi: true, user_medicos_geral: false },
  'ficha.guias': { user_medicos: true, user_secretaria: true, user_medicos_mpi: true, user_medicos_geral: false },
  'ficha.emails': { user_medicos: true, user_secretaria: true, user_medicos_mpi: true, user_medicos_geral: false },
  'ficha.mensagens': { user_medicos: true, user_secretaria: true, user_medicos_mpi: true, user_medicos_geral: false },
  'ficha.outros': { user_medicos: false, user_secretaria: false, user_medicos_mpi: false, user_medicos_geral: false },
  'ficha.transcricoes': { user_medicos: false, user_secretaria: false, user_medicos_mpi: false, user_medicos_geral: false },
  // "Zimbra SEC-JRS" nas abas Exames e Atestados e Laudos: o PDF à Secretaria, para impressão (toda a equipe).
  'ficha.zimbraSecretaria': { user_medicos: true, user_secretaria: true, user_medicos_mpi: true, user_medicos_geral: false },
  // Subpáginas do Bizus Ortop: acompanham a página (Admin, Médicos, MPI e Médicos Geral; Secretaria não).
  'bizus.radiografia': { user_medicos: true, user_secretaria: false, user_medicos_mpi: true, user_medicos_geral: true },
  'bizus.lombalgia': { user_medicos: true, user_secretaria: false, user_medicos_mpi: true, user_medicos_geral: true },
  'bizus.periop': { user_medicos: true, user_secretaria: false, user_medicos_mpi: true, user_medicos_geral: true },
};

export interface MatrizPermissoesArmazenada {
  pages?: Record<string, Partial<Record<string, boolean>> | undefined>;
  features?: Record<string, Partial<Record<string, boolean>> | undefined>;
}

const ehRole = (perfil: string | undefined): perfil is Role =>
  perfil === 'user_medicos' || perfil === 'user_secretaria' || perfil === 'user_medicos_mpi' || perfil === 'user_medicos_geral';

/** Funcionalidade liberada para o perfil (matriz salva + padrão). Admin sempre pode. */
export const featurePermitida = (matriz: MatrizPermissoesArmazenada | null | undefined, featureId: FeatureKey, perfil: string | undefined): boolean => {
  if (perfil === 'admin') return true;
  if (!ehRole(perfil)) return false;
  const salvo = matriz?.features?.[featureId]?.[perfil];
  return salvo ?? DEFAULT_FEATURE_PERMISSIONS[featureId]?.[perfil] ?? false;
};

/** Página liberada para o perfil (matriz salva + padrão). Admin sempre pode. */
export const paginaPermitida = (matriz: MatrizPermissoesArmazenada | null | undefined, pageId: string, perfil: string | undefined): boolean => {
  if (perfil === 'admin') return true;
  if (pageId === 'pericia-menor') {
    return featurePermitida(matriz, 'pericia-menor.novo', perfil) || featurePermitida(matriz, 'pericia-menor.historico', perfil);
  }
  if (!ehRole(perfil)) return false;
  const salvo = matriz?.pages?.[pageId]?.[perfil];
  return salvo ?? DEFAULT_PAGE_PERMISSIONS[pageId]?.[perfil] ?? true;
};
