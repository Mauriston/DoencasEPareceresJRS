// Ficheiro: config/emails.ts
// Contrato compartilhado (app e servidor) dos e-mails automáticos da JRS: tipos, destinatários FIXOS padrão
// (PARA / CC / CCO), assinaturas do Presidente e do Supervisor e a saudação do e-mail de faltas. O Admin edita tudo isso em Configurações (documento
// config/emails no Firestore; só o Admin grava). O servidor lê o documento e cai nestes padrões quando um
// campo não existe (servidor/email/comum.ts).
//
// Os destinatários DINÂMICOS não são configuráveis aqui — o servidor sempre os acrescenta:
//   - resultadoIS:     PARA = e-mail do inspecionado. CC += cópia pela OM do inspecionado (copiasPorOMResultado:
//                      HNRe → Divisão de Pessoal; EAMPE; CPPE).
//   - agendaIS:        PARA += institucionais dos user_medicos/user_medicos_mpi; CC += Gmail de Admin, médicos, MPI e Secretaria.
//   - faltasHNRe:      CC += e-mails dos inspecionados (quando cadastrados).
//   - inaptosConcurso: nenhum.
//   - nac:             CC += institucionais dos user_medicos_geral com cargo "SMI".
//   - agendamentoIS / agendamentoGeral / aberturaIS: PARA = e-mail do inspecionado; CC += institucionais dos
//                      user_secretaria + cópias pela OM do inspecionado (copiasPorOM: HNRe → Divisão de Pessoal; EAMPE).
//   - agendamentoBeneficios / resultadoBeneficios: PARA = e-mail do inspecionado; CC += institucionais dos user_secretaria.
//   - guiasInspecionado: PARA = e-mail do inspecionado; CC += institucional de quem disparou.
//   - guiasSecretaria:   PARA = institucionais dos user_secretaria escolhidos; Reply-To = institucional de quem disparou.
//   - documentoSecretaria: idem (Ficha › Exames / Atestados e Laudos, "Zimbra SEC-JRS": o PDF para impressão).
// "Responder para" (Reply-To) é a caixa da JRS (`responderPara`), exceto em guiasSecretaria e documentoSecretaria.

export type TipoEmail =
  | 'resultadoIS' | 'agendaIS' | 'agendamentoIS' | 'faltasHNRe' | 'inaptosConcurso' | 'nac'
  // Novos (guias de exames, abertura, agendamento geral/benefícios e resultado de benefícios):
  | 'guiasInspecionado' | 'guiasSecretaria' | 'aberturaIS' | 'agendamentoGeral' | 'agendamentoBeneficios' | 'resultadoBeneficios'
  // Exame ou atestado/laudo da IS à SEC-JRS, para impressão (Ficha do inspecionado):
  | 'documentoSecretaria'
  // Documento gerado na IS (Gerar Documento ▾ da Ficha) ao inspecionado, com o PDF (servidor/documentos/is/email.ts):
  | 'documentoIS'
  // Feedback do app (Ajuda › Feedback): agradecimento ao enviar e aviso de problema solucionado:
  | 'feedbackRecebido' | 'feedbackSolucionado';

/** Divisão de Pessoal do HNRe: cópia dos e-mails de abertura e de agendamento quando a OM do inspecionado é o HNRe. */
export const EMAILS_DIVISAO_PESSOAL_HNRE = [
  'luciana.madruga@marinha.mil.br', 'romero.andion@marinha.mil.br', 'daniel.barros2@marinha.mil.br', 'amanda.ribeiro@marinha.mil.br',
];
/** Cópia dos e-mails de abertura e de agendamento quando a OM do inspecionado é a EAMPE. */
export const EMAILS_EAMPE = ['saskia.pordeus@marinha.mil.br'];
/** Cópia do e-mail de resultado da IS quando a OM do inspecionado é a CPPE. */
export const EMAILS_CPPE = ['lucio.borges@marinha.mil.br'];

const omNormalizada = (om: string): string => String(om || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Cópias dinâmicas pela OM do inspecionado (abertura e agendamentos, exceto Benefícios): HNRe → Divisão de Pessoal; EAMPE → saskia.pordeus. */
export const copiasPorOM = (om: string | undefined | null): string[] => {
  const o = omNormalizada(String(om || ''));
  if (o === 'HNRE' || o === 'HOSPITALNAVALDERECIFE') return [...EMAILS_DIVISAO_PESSOAL_HNRE];
  if (o === 'EAMPE' || o.startsWith('EAMPE') || o === 'ESCOLADEAPRENDIZESMARINHEIROSDEPERNAMBUCO') return [...EMAILS_EAMPE];
  return [];
};

/** Cópias do e-mail de RESULTADO da IS pela OM do inspecionado: iguais a copiasPorOM, e também CPPE → lucio.borges. */
export const copiasPorOMResultado = (om: string | undefined | null): string[] => {
  const o = omNormalizada(String(om || ''));
  if (o === 'CPPE' || o === 'CAPITANIADOSPORTOSDEPERNAMBUCO') return [...EMAILS_CPPE];
  return copiasPorOM(om);
};

export interface DestinatariosEmail { para: string[]; cc: string[]; cco: string[] }

export interface AssinaturaPresidente {
  presidenteNome: string; presidentePosto: string;
  /** Supervisor: assinatura fixa ("Por ordem de:") do e-mail interno das IS agendadas (agendaIS). */
  supervisorNome: string; supervisorPosto: string; supervisorCargo: string;
}

/** Documento config/emails. */
export interface ConfigEmails {
  /** Caixa da JRS: Reply-To de todos os e-mails. */
  responderPara: string;
  assinatura: AssinaturaPresidente;
  /** Saudação do e-mail de faltas do HNRe (encarregada da Divisão de Pessoal). */
  saudacaoFaltasHNRe: string;
  /** Saudação do e-mail ao NAC (Núcleo de Avaliação e Controle). */
  saudacaoNac: string;
  /** Destinatários dos e-mails de TESTE (Configurações → Testes); sem CCO. */
  testes: { para: string[]; cc: string[] };
  destinatarios: Record<TipoEmail, DestinatariosEmail>;
}

export const CAIXA_JRS = 'hnre.jrs@marinha.mil.br';

export const CONFIG_EMAILS_PADRAO: ConfigEmails = {
  responderPara: CAIXA_JRS,
  assinatura: {
    presidenteNome: 'Mauriston Renan Martins Silva', presidentePosto: 'Capitão-Tenente (Md)',
    supervisorNome: 'Alessandro Giorginis Fidelis de Souza', supervisorPosto: 'Suboficial-RM1-EF', supervisorCargo: 'Supervisor',
  },
  saudacaoFaltasHNRe: 'Prezada CT (S) Luciana Madruga e demais Militares da Divisão de Pessoal,',
  saudacaoNac: 'Prezada CT (S) Luciana Madruga e demais Militares do NAC,',
  testes: { para: ['mauriston.martins@marinha.mil.br'], cc: ['mauriston@oncoortopedia.com'] },
  destinatarios: {
    resultadoIS: { para: [], cc: [], cco: [CAIXA_JRS] },
    agendaIS: { para: [CAIXA_JRS], cc: [], cco: [] },
    // Cópias da Secretaria e pela OM são dinâmicas (copiasPorOM); nenhum fixo por padrão.
    agendamentoIS: { para: [], cc: [], cco: [] },
    faltasHNRe: {
      para: ['luciana.madruga@marinha.mil.br', 'romero.andion@marinha.mil.br', 'daniel.barros2@marinha.mil.br', 'amanda.ribeiro@marinha.mil.br'],
      cc: ['fernanda.rocha@marinha.mil.br', CAIXA_JRS],
      cco: [],
    },
    inaptosConcurso: { para: ['eampe.concursos@marinha.mil.br'], cc: [CAIXA_JRS], cco: [] },
    nac: { para: ['luciana.madruga@marinha.mil.br'], cc: [CAIXA_JRS], cco: [] },
    guiasInspecionado: { para: [], cc: [], cco: [] },
    guiasSecretaria: { para: [], cc: [], cco: [] },
    documentoSecretaria: { para: [], cc: [], cco: [] },
    documentoIS: { para: [], cc: [], cco: [] },
    aberturaIS: { para: [], cc: [], cco: [] },
    agendamentoGeral: { para: [], cc: [], cco: [] },
    agendamentoBeneficios: { para: [], cc: [], cco: [] },
    resultadoBeneficios: { para: [], cc: [], cco: [] },
    feedbackRecebido: { para: [], cc: [], cco: [] },
    feedbackSolucionado: { para: [], cc: [], cco: [] },
  },
};

/** Rótulos e o que o servidor acrescenta sozinho (mostrados na página Configurações). */
export const TIPOS_EMAIL: { tipo: TipoEmail; rotulo: string; assunto: string; dinamicos: string }[] = [
  { tipo: 'resultadoIS', rotulo: 'Resultado da IS ao inspecionado', assunto: 'RESULTADO DE INSPEÇÃO DE SAÚDE', dinamicos: 'PARA: e-mail do inspecionado. CC: cópias pela OM do inspecionado (Divisão de Pessoal do HNRe, EAMPE ou CPPE).' },
  { tipo: 'agendaIS', rotulo: 'IS agendadas do dia seguinte (18h)', assunto: 'IS AGENDADAS EM dd/mm/aaaa', dinamicos: 'PARA: e-mails institucionais dos médicos e do MPI. CC: Gmail do Admin, médicos, MPI e Secretaria. Assinaturas fixas: Supervisor e Presidente.' },
  { tipo: 'agendamentoIS', rotulo: 'Agendamento de IS (Verificações e Términos)', assunto: 'AGENDAMENTO DE IS FIM {finalidade} - {inspecionado}', dinamicos: 'PARA: e-mail do inspecionado. CC: e-mails institucionais da Secretaria; Divisão de Pessoal do HNRe (OM HNRe) ou EAMPE (OM EAMPE). Reagendamento: mesmo modelo, com o aviso de reagendamento.' },
  { tipo: 'aberturaIS', rotulo: 'Abertura de IS ao inspecionado', assunto: 'ABERTURA DE IS FIM {finalidade} - {inspecionado}', dinamicos: 'PARA: e-mail do inspecionado. CC: e-mails institucionais da Secretaria; Divisão de Pessoal do HNRe (OM HNRe) ou EAMPE (OM EAMPE).' },
  { tipo: 'guiasInspecionado', rotulo: 'Guias dos exames ao inspecionado', assunto: 'GUIA DOS EXAMES PARA INSPEÇÃO DE SAÚDE', dinamicos: 'PARA: e-mail do inspecionado. CC: e-mail institucional de quem enviou. Anexo: guias em PDF.' },
  { tipo: 'guiasSecretaria', rotulo: 'Guias dos exames à SEC-JRS', assunto: 'EXAMES DE {inspecionado}', dinamicos: 'PARA: e-mails institucionais dos membros da Secretaria escolhidos. Remetente e Responder para: quem enviou. Anexo: guias em PDF.' },
  { tipo: 'documentoSecretaria', rotulo: 'Exame ou atestado à SEC-JRS (impressão)', assunto: 'EXAME DE {inspecionado} - IMPRESSÃO', dinamicos: 'PARA: e-mails institucionais dos membros da Secretaria escolhidos. Remetente e Responder para: quem enviou. Anexo: o PDF do exame ou do atestado/laudo (Ficha do inspecionado).' },
  { tipo: 'documentoIS', rotulo: 'Documento da IS ao inspecionado', assunto: '{DOCUMENTO} - IS {n} - {inspecionado}', dinamicos: 'PARA: e-mail do inspecionado. CC: conforme o documento (ex.: Papeleta de Dispensa → Divisão de Pessoal/EAMPE e caixa da JRS). Anexo: o PDF do documento (Ficha › Gerar Documento).' },
  { tipo: 'agendamentoGeral', rotulo: 'Agendamento de IS (demais finalidades)', assunto: 'AGENDAMENTO DE IS FIM {finalidade} - {inspecionado}', dinamicos: 'PARA: e-mail do inspecionado. CC: e-mails institucionais da Secretaria; Divisão de Pessoal do HNRe (OM HNRe) ou EAMPE (OM EAMPE). Reagendamento: mesmo modelo, com o aviso de reagendamento.' },
  { tipo: 'agendamentoBeneficios', rotulo: 'Agendamento de IS (Benefícios)', assunto: 'AGENDAMENTO DE IS FIM {finalidade} - {inspecionado}', dinamicos: 'PARA: e-mail do inspecionado. CC: e-mails institucionais da Secretaria. Reagendamento: mesmo modelo, com o aviso de reagendamento.' },
  { tipo: 'resultadoBeneficios', rotulo: 'Resultado de IS (Benefícios)', assunto: 'RESULTADO DE IS FIM {finalidade} - {inspecionado}', dinamicos: 'PARA: e-mail do inspecionado. CC: e-mails institucionais da Secretaria. Três modelos: não enquadramento, enquadramento de militar inativo e enquadramento de não militar.' },
  { tipo: 'faltasHNRe', rotulo: 'Faltas às IS (inspecionados do HNRe)', assunto: 'COMUNICAÇÃO DE FALTAS A INSPEÇÕES DE SAÚDE', dinamicos: 'CC: e-mails dos inspecionados, quando cadastrados.' },
  { tipo: 'nac', rotulo: 'NAC — IS de Verificações e Términos finalizadas', assunto: 'INSPEÇÕES DE SAÚDE VDF E TÉRMINOS', dinamicos: 'CC: e-mails institucionais dos user_medicos_geral com cargo "SMI".' },
  { tipo: 'inaptosConcurso', rotulo: 'Candidatos inaptos de concurso (EAMPE)', assunto: '{concurso} - Candidatos Inaptos', dinamicos: 'Nenhum.' },
  { tipo: 'feedbackRecebido', rotulo: 'Feedback recebido (agradecimento ao usuário)', assunto: 'FEEDBACK DO APP JRS/HNRe — {tipo} RECEBIDO', dinamicos: 'PARA: e-mail do usuário que enviou o feedback (Ajuda › Feedback). Assinatura: só o Presidente.' },
  { tipo: 'feedbackSolucionado', rotulo: 'Feedback — problema solucionado', assunto: 'FEEDBACK DO APP JRS/HNRe — PROBLEMA SOLUCIONADO', dinamicos: 'PARA: e-mail do usuário que relatou o problema, ao marcar "Solucionado". Leva a página, o relato e a data/hora do registro. Assinatura: só o Presidente.' },
];

const EMAIL_OK = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/;
export const emailValidoCfg = (e: string): boolean => EMAIL_OK.test(String(e || '').trim());

/** Normaliza uma lista (minúsculas, sem vazios nem repetidos, só endereços válidos). */
export const normalizarLista = (l: unknown): string[] =>
  Array.from(new Set((Array.isArray(l) ? l : []).map(e => String(e || '').trim().toLowerCase()).filter(emailValidoCfg)));

/** Junta o documento salvo com os padrões (campo ausente = padrão). */
export const mesclarConfigEmails = (salvo: unknown): ConfigEmails => {
  const s = (salvo && typeof salvo === 'object' ? salvo : {}) as Partial<ConfigEmails> & Record<string, any>;
  const p = CONFIG_EMAILS_PADRAO;
  const destinatarios = {} as Record<TipoEmail, DestinatariosEmail>;
  (Object.keys(p.destinatarios) as TipoEmail[]).forEach(t => {
    const d = s.destinatarios?.[t] as Partial<DestinatariosEmail> | undefined;
    destinatarios[t] = {
      para: d?.para !== undefined ? normalizarLista(d.para) : p.destinatarios[t].para,
      cc: d?.cc !== undefined ? normalizarLista(d.cc) : p.destinatarios[t].cc,
      cco: d?.cco !== undefined ? normalizarLista(d.cco) : p.destinatarios[t].cco,
    };
  });
  return {
    responderPara: emailValidoCfg(s.responderPara ?? '') ? String(s.responderPara).trim().toLowerCase() : p.responderPara,
    assinatura: {
      presidenteNome: String(s.assinatura?.presidenteNome || '').trim() || p.assinatura.presidenteNome,
      presidentePosto: String(s.assinatura?.presidentePosto || '').trim() || p.assinatura.presidentePosto,
      supervisorNome: String(s.assinatura?.supervisorNome || '').trim() || p.assinatura.supervisorNome,
      supervisorPosto: String(s.assinatura?.supervisorPosto || '').trim() || p.assinatura.supervisorPosto,
      supervisorCargo: String(s.assinatura?.supervisorCargo || '').trim() || p.assinatura.supervisorCargo,
    },
    saudacaoFaltasHNRe: String(s.saudacaoFaltasHNRe || '').trim() || p.saudacaoFaltasHNRe,
    saudacaoNac: String(s.saudacaoNac || '').trim() || p.saudacaoNac,
    testes: {
      para: s.testes?.para !== undefined && normalizarLista(s.testes.para).length ? normalizarLista(s.testes.para) : p.testes.para,
      cc: s.testes?.cc !== undefined ? normalizarLista(s.testes.cc) : p.testes.cc,
    },
    destinatarios,
  };
};

/** Cargo na assinatura, sem "JRS/HNRe" (ex.: "Secretário da JRS/HNRe" → "Secretário"). */
export const cargoSemJrs = (cargo: string): string =>
  String(cargo || '').replace(/\s*(?:[-–—,]\s*)?(?:d[aoe]s?\s+)?JRS\s*\/\s*HNRe\b/gi, '').replace(/\s{2,}/g, ' ').trim();
