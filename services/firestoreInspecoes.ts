// Ficheiro: services/firestoreInspecoes.ts
// Inspeções de Saúde (IS) no Firestore:
//  - "inspecoes": um documento por IS; id = número da IS (só dígitos), o que garante número único.
//    Liga ao inspecionado por "inspecionadoId" (= NIP só dígitos, id em "militares"); o texto
//    INSPECIONADO é copiado para a IS (documento histórico).
//  - "agendaSlots": um documento por horário ocupado ({perito}__{AAAA-MM-DD}T{hh-mm}); a gravação
//    do agendamento é uma transação que reserva o slot e libera o anterior, então dois usuários
//    nunca ocupam o mesmo horário do mesmo perito.
//  - "bloqueiosAgenda": bloqueios de horário/turno (de todos os peritos ou de um perito).
//  - config/agendaIS: turnos em que cada perito atende, por dia da semana (só o Admin grava).
import {
  getFirestore, collection, doc, query, where, getDoc, setDoc, updateDoc, deleteDoc, deleteField, arrayUnion, onSnapshot, runTransaction, serverTimestamp, Timestamp, writeBatch,
} from 'firebase/firestore';
import { novoId } from '../utils/dados';
import { app } from './firebaseAuth';
import { registrarAcaoSensivel } from './auditoriaAcoes';
import { registrarUsoAcao } from './usoDiario';
import { registrarEventoInspecionado } from './eventosInspecionado';
import { notificarAcao } from './notificacoesPush';
import { apagarGuiasExames } from './guiasExames';
import { ApiError, chamarServidor } from './apiClient';
import { patchEntregaGuias, type EstadoEntregaGuias } from '../utils/guiasExamesIS';
import type { AfastamentoIS, ProcessamentoAfastamentosIS } from '../utils/afastamentosIS';
import { logErroSeguro } from '../utils/logSeguro';
import { chaveDispensa, type EmailsDispensados, type TipoEmailPendente } from '../utils/emailsDispensados';
import {
  chaveSlot, chavesOcupadas, duracaoDoGrupo, situacaoDoStatus, statusAoAgendar, TODOS_PERITOS, peritosDaIS, principalDaJunta,
  type BloqueioAgenda, type ConfigAgenda, type SituacaoIS, type StatusIS, type Turno, type PeritoJunta,
} from '../utils/inspecoes';

const db = getFirestore(app);
const COL = 'inspecoes';
const COL_SLOTS = 'agendaSlots';
const COL_BLOQUEIOS = 'bloqueiosAgenda';
const CONFIG_REF = doc(db, 'config', 'agendaIS');

export type AmpIS = 'JRS' | 'MPI';

export interface InspecaoDoc {
  /** Número da IS (o mesmo do id do documento). */
  is: number;
  /** AAAA-MM-DD */
  dataAbertura: string;
  /** AAAA-MM-DDThh:mm ou '' quando ainda não agendada. */
  dataEntrevista: string;
  /** Finalidade(s) em texto: com mais de uma, a junção com " / " (utils/finalidadesMultiplas.ts). */
  finalidade: string;
  /** Lista das finalidades quando a IS tem mais de uma (Benefícios, compostas como "Engajamento / Deixar o SMI"). */
  finalidades?: string[];
  /** Um laudo por finalidade (IS com mais de uma); o `laudo` é a junção, só quando todas têm laudo. */
  laudosFinalidades?: { finalidade: string; laudo: string }[];
  /** Grupo da finalidade (ex.: "Benefícios") — define o prazo de atraso (60 dias) e a competência. */
  grupoFinalidade: string;
  amp: AmpIS;
  /** Perito "principal": o Presidente (Mauriston), se estiver na junta; senão o 1º escolhido. É o único perito
   * que o laudo, os e-mails (exceto o de agendamento), o painel, as pendências e a exclusão de perícia enxergam. */
  peritoUid: string;
  /** Marcadores da IS (ex.: "LAUDO PERICIAL PENDENTE" — utils/documentosIS.ts). */
  tags?: string[];
  /** Login do perito principal (o que as telas mostram). */
  peritoNome: string;
  /** Gmail do perito principal: convidado do evento no Google Agenda. */
  peritoGmail: string;
  /** IS agendada para mais de um médico ao mesmo tempo (junta, só Admin): todos os peritos, incluindo o principal.
   * Ausente ou com 1 item = IS de um perito só (o comportamento de sempre). */
  peritosJunta?: PeritoJunta[];
  inspecionadoId: string;
  /** "POSTO (QUADRO) NIP NOME" */
  inspecionado: string;
  situacao: SituacaoIS;
  status: StatusIS;
  dataLaudo: string;
  laudo: string;
  observacoes: string;
  restricoes: string;
  /** Nº do TIS: AAA.000.N… (AAA = 3 últimos dígitos do ano; depois do 2º ponto, 1 ou mais dígitos) */
  tis: string;
  ds1a: string;
  /** Texto da minuta de cancelamento (IS atrasada cancelada ou cancelada por falta). */
  minutaCancelamento?: string;
  /** Motivo do cancelamento: 'falta' quando a IS agendada foi cancelada por falta (utils/faltaIS.ts). */
  motivoCancelamento?: 'falta';
  /** Id do evento no Google Agenda "JRS/HNRe" (quando sincronizado). */
  eventoAgendaId?: string;
  /** Falso quando a última sincronização com o Google Agenda falhou. */
  agendaSincronizada?: boolean;
  /** E-mail do resultado ao inspecionado (gravado pelo servidor — servidor/email/resultadoIS.ts). */
  emailResultadoPara?: string;
  emailResultadoEnviadoEm?: Timestamp | null;
  emailResultadoEnviadoPor?: string;
  /** E-mail de agendamento ao inspecionado (servidor/email/agendamentoIS.ts): a data/hora a que se refere o envio. */
  emailAgendamentoPara?: string;
  emailAgendamentoDataEntrevista?: string;
  emailAgendamentoEnviadoEm?: Timestamp | null;
  /** Comunicação de falta (HNRe; servidor/email/faltasHNRe.ts): a data da entrevista a que se refere o envio. */
  emailFaltaDataEntrevista?: string;
  emailFaltaEnviadoEm?: Timestamp | null;
  /** E-mail ao NAC (IS finalizada de Verificações e Términos; servidor/email/nac.ts). */
  emailNacEnviadoEm?: Timestamp | null;
  emailNacEnviadoPor?: string;
  /** E-mails tirados da lista de pendências sem envio ("Limpar", só Admin — utils/emailsDispensados.ts). */
  emailsDispensados?: EmailsDispensados | null;
  /** IS finalizada importada em lote por CSV (Admin; utils/importacaoLoteIS.ts). */
  importadaEmLote?: boolean;
  /**
   * IS finalizada por ATUALIZAÇÃO em lote (CSV), sem Código DS-1A, cuja MSG de resultado ainda não foi enviada
   * (resposta "Não" à pergunta do lote): entra na pendência "Minuta MSG" mesmo sem DS-1A, e a minuta gerada depois
   * (Minutar MSG) usa "[xxxxxx]" no lugar do código, com aviso na tela.
   */
  ds1aPendenteLote?: boolean;
  // ----- Guias de exames (só finalidades com exames mínimos no Anexo O; utils/guiasExames.ts) -----
  /** Guias em PDF geradas no servidor (servidor/documentos/guiasExames/; Storage inspecoes/{id}/guias/guias-exames.pdf). */
  guiasExames?: GuiasExamesIS | null;
  /** Guias entregues ao inspecionado (caixa "Guias entregues ao inspecionado?" ou envio por e-mail). */
  guiasEntregues?: boolean;
  /** AAAA-MM-DD da entrega (data de hoje ao marcar; data do envio quando por e-mail). */
  guiasEntreguesEm?: string;
  guiasEntreguesVia?: 'presencial' | 'email';
  guiasEntreguesPor?: string;
  /** Último envio das guias por e-mail (inspecionado e/ou SEC-JRS): define "Enviar" × "Reenviar por e-mail". */
  emailGuiasEnviadoEm?: Timestamp | null;
  /** Último envio das guias por e-mail AO INSPECIONADO (servidor/email/guiasIS.ts). */
  emailGuiasInspecionadoEm?: Timestamp | null;
  /** E-mail de abertura ao inspecionado (servidor/email/aberturaIS.ts). */
  emailAberturaPara?: string;
  emailAberturaEnviadoEm?: Timestamp | null;
  /** E-mail de resultado de Benefícios (servidor/email/resultadoBeneficios.ts). */
  emailResultadoBeneficiosEnviadoEm?: Timestamp | null;
  emailResultadoBeneficiosModelo?: 'nao_enquadramento' | 'enquadramento_militar' | 'enquadramento_nao_militar';
  criadoPor: string;
  criadoEm: Timestamp | null;
  atualizadoEm?: Timestamp | null;
  // ----- Conclusão explícita ("Concluir IS"; utils/conclusaoIS.ts → patchConcluirIS/patchReabrirIS) -----
  /** AAAA-MM-DD da conclusão (nunca anterior à Data do laudo); '' depois de "Reabrir IS". */
  dataConclusao?: string;
  /** Quem concluiu a IS (pode reabri-la mesmo sem a função inspecoes.reabrir); null depois de reabrir. */
  concluidaPor?: { uid: string; usuario: string } | null;
  /** Quando a situação passou a "finalizada" (TIS assinado ou cancelada): conta os 15 dias para apagar as guias. */
  finalizadaEm?: Timestamp | null;
  // ----- Verificações e Términos: CID e afastamentos (utils/conclusaoIS.ts, utils/afastamentosIS.ts) -----
  /** CID da IS no formato DESCRABREV do public/cid.json (ex.: "M54.5 Dor lombar baixa"); obrigatório para finalizar. */
  cid?: string;
  /** Código SUBCAT do CID, sem ponto (ex.: "M545"). */
  cidCodigo?: string;
  // ----- Redação da IS pelo Assessor IA (utils/assessorIA.ts; opcionais) -----
  /** Entrevista, Exame Clínico e Conclusão inseridos a partir do Assessor IA (editáveis depois). Ausentes até a
   *  primeira inserção — o detalhe só mostra o campo quando a chave existe. */
  redacaoEntrevista?: string;
  redacaoExameClinico?: string;
  redacaoConclusao?: string;
  /** Períodos de LTS/Restrições calculados pela IA depois da finalização (services/afastamentosIS.ts). */
  afastamentos?: AfastamentoIS[];
  /** Marcador do processamento em segundo plano (hash da entrada, situação, tentativas). */
  afastamentosProcessamento?: ProcessamentoAfastamentosIS | null;
  /** Quando os afastamentos foram gravados (serverTimestamp). */
  afastamentosProcessadosEm?: Timestamp | null;
}
export type InspecaoRecord = InspecaoDoc & { id: string };

/** Guias de exames geradas (gravado pelo servidor; Admin SDK). */
export interface GuiasExamesIS {
  /** Caminho no Storage: inspecoes/{isId}/guias/guias-exames.pdf */
  caminho: string;
  /** Exames solicitados por grupo, na ordem das páginas (ver utils/guiasExames.ts). */
  grupos: { grupo: string; exames: string[] }[];
  paginas: number;
  geradoEm: Timestamp | null;
  geradoPor: string;
  /** Exame toxicológico obrigatório (não por amostragem): guia e TCLE em PDFs à parte, no Storage. */
  toxicologico?: { guia: string; tcle: string } | null;
}

export const observarInspecoes = (onData: (lista: InspecaoRecord[]) => void, onError?: (e: Error) => void) =>
  onSnapshot(
    collection(db, COL),
    snap => onData(snap.docs.map(d => ({ id: d.id, ...(d.data() as InspecaoDoc) })).sort((a, b) => b.is - a.is)),
    err => onError?.(err),
  );

/** IS de um inspecionado (id = NIP só dígitos), da mais recente para a mais antiga — histórico da ficha em Inspecionados. */
export const observarInspecoesDoInspecionado = (inspecionadoId: string, onData: (lista: InspecaoRecord[]) => void, onError?: (e: Error) => void) =>
  onSnapshot(
    query(collection(db, COL), where('inspecionadoId', '==', inspecionadoId)),
    snap => onData(snap.docs.map(d => ({ id: d.id, ...(d.data() as InspecaoDoc) })).sort((a, b) => b.is - a.is)),
    err => onError?.(err),
  );

export const idDaIs = (numero: string | number): string => String(numero).replace(/\D/g, '').replace(/^0+(?=\d)/, '');

type SlotReserva = { peritoUids: string[]; dataEntrevista: string; grupoFinalidade: string };
/** SlotReserva a partir de uma IS (junta ou perito único) — o que reservarComSlot precisa para reservar/liberar. */
const slotReservaDe = (is: { peritoUid: string; peritosJunta?: PeritoJunta[]; dataEntrevista: string; grupoFinalidade: string }): SlotReserva =>
  ({ peritoUids: peritosDaIS(is), dataEntrevista: is.dataEntrevista, grupoFinalidade: is.grupoFinalidade });
/** Documentos de slot tocados por uma entrevista (30 min = 2 slots; 60 min = 3), um por perito da junta. */
const refsSlots = (r: SlotReserva) =>
  r.peritoUids.flatMap(peritoUid => chavesOcupadas(peritoUid, r.dataEntrevista, duracaoDoGrupo(r.grupoFinalidade)).map(k => ({ ref: doc(db, COL_SLOTS, k), peritoUid })));

/**
 * Grava a IS (criação ou alteração) reservando o slot novo e liberando o antigo, tudo numa transação.
 * `criar` recusa número de IS já existente.
 */
const gravarComSlot = async (
  id: string,
  dados: Record<string, unknown>,
  slotNovo: SlotReserva | null,
  slotAntigo: SlotReserva | null,
  criar: boolean,
) => {
  const refIs = doc(db, COL, id);
  await runTransaction(db, async tx => {
    const existente = await tx.get(refIs);
    if (criar && existente.exists()) throw new Error(`Já existe a IS nº ${id}.`);
    if (!criar && !existente.exists()) throw new Error('IS não encontrada.');
    // Todas as leituras antes das gravações: nenhum slot novo pode estar com outra IS.
    const refsNovos = slotNovo ? refsSlots(slotNovo) : [];
    const docsNovos = await Promise.all(refsNovos.map(r => tx.get(r.ref)));
    if (docsNovos.some(d => d.exists() && d.data().inspecaoId !== id)) throw new Error('Esse horário acabou de ser ocupado por outra IS. Escolha outro horário.');

    const idsNovos = new Set(refsNovos.map(r => r.ref.id));
    refsNovos.forEach(r => tx.set(r.ref, { inspecaoId: id, peritoUid: r.peritoUid, dataEntrevista: slotNovo!.dataEntrevista, atualizadoEm: serverTimestamp() }));
    // Libera os slots da reserva anterior que a nova não usa mais.
    if (slotAntigo) refsSlots(slotAntigo).filter(r => !idsNovos.has(r.ref.id)).forEach(r => tx.delete(r.ref));
    if (criar) tx.set(refIs, { ...dados, criadoEm: serverTimestamp(), atualizadoEm: serverTimestamp() });
    else tx.update(refIs, { ...dados, atualizadoEm: serverTimestamp() });
  });
};

export type NovaInspecao = Omit<InspecaoDoc, 'situacao' | 'status' | 'criadoEm' | 'atualizadoEm' | 'is'> & { is: number };

/** Cria a IS: "Aberta", ou "Agendada" quando já nasce com a data da entrevista. */
export const criarInspecao = async (dados: NovaInspecao): Promise<string> => {
  const id = idDaIs(dados.is);
  if (!id) throw new Error('Informe o número da IS.');
  const status: StatusIS = dados.dataEntrevista ? 'agendada' : 'aberta';
  const principal = dados.peritosJunta?.length ? principalDaJunta(dados.peritosJunta) : null;
  const completo = {
    ...dados, is: Number(id), status, situacao: situacaoDoStatus(status),
    ...(principal ? { peritoUid: principal.uid, peritoNome: principal.nome, peritoGmail: principal.gmail } : {}),
  };
  await gravarComSlot(id, completo, dados.dataEntrevista ? slotReservaDe(completo) : null, null, true);
  registrarUsoAcao('is_cadastrar');
  if (dados.dataEntrevista) registrarUsoAcao('is_agendar');
  registrarEventoInspecionado(dados.inspecionadoId, 'is.cadastrar', `IS ${id}`);
  notificarAcao('is.cadastrada', id);
  return id;
};

/**
 * IS finalizada com TIS assinado: em segundo plano (sem bloquear a gravação), a IA calcula os afastamentos
 * (LTS/Restrições) das IS de Verificações e Términos — services/afastamentosIS.ts decide se precisa (idempotente).
 */
const aposFinalizar = (id: string, status: StatusIS | undefined): void => {
  if (status !== 'tis_assinado') return;
  import('./afastamentosIS')
    .then(m => m.processarAfastamentosEmSegundoPlano(id))
    .catch(e => logErroSeguro('Afastamentos da IS: módulo não carregado', e));
  void marcarLaudoPericialPendente(id).catch(e => logErroSeguro('Tag Laudo Pericial pendente', e));
};

/**
 * IS de Isenção de IR finalizada com laudo de enquadramento: tag "LAUDO PERICIAL PENDENTE" (pendência da Secretaria),
 * exceto militar INATIVO (responsabilidade da JSD). Sai ao gerar o Laudo Pericial (servidor/documentos/is/laudoPericial.ts).
 */
export const marcarLaudoPericialPendente = async (id: string): Promise<boolean> => {
  const { deveMarcarLaudoPericialPendente, ehMilitarInativo, TAG_LAUDO_PERICIAL_PENDENTE } = await import('../utils/documentosIS');
  const snap = await getDoc(doc(db, COL, id));
  const is = snap.data() as Partial<InspecaoDoc> | undefined;
  if (!is || is.status !== 'tis_assinado') return false;
  if ((is.tags || []).includes(TAG_LAUDO_PERICIAL_PENDENTE) || (is as Record<string, unknown>).laudoPericialGeradoEm) return false;
  const mil = is.inspecionadoId ? (await getDoc(doc(db, 'militares', is.inspecionadoId))).data() : undefined;
  if (!deveMarcarLaudoPericialPendente(is, ehMilitarInativo(mil), !!String((mil as { cpf?: string } | undefined)?.cpf || '').trim())) return false;
  await updateDoc(doc(db, COL, id), { tags: arrayUnion(TAG_LAUDO_PERICIAL_PENDENTE) });
  return true;
};

/** `finalizadaEm` quando o status leva a IS à situação "finalizada" (limpeza das guias 15 dias depois, no servidor). */
const marcaFinalizacao = (status: StatusIS | undefined): { finalizadaEm?: ReturnType<typeof serverTimestamp> } =>
  status && situacaoDoStatus(status) === 'finalizada' ? { finalizadaEm: serverTimestamp() } : {};

/** Atualiza campos que não mexem na agenda (laudo, restrições, TIS, DS-1a, observações, status…). */
export const atualizarInspecao = async (id: string, patch: Partial<InspecaoDoc>): Promise<void> => {
  await updateDoc(doc(db, COL, id), { ...patch, ...(patch.status ? { situacao: situacaoDoStatus(patch.status), ...marcaFinalizacao(patch.status) } : {}), atualizadoEm: serverTimestamp() } as Record<string, unknown>);
  aposFinalizar(id, patch.status);
  notificarAcao('is.editada', id);
};

/**
 * Avanço automático para "Conclusão pendente" (utils/conclusaoIS.ts): PDF enviado/solicitação de exames por médico
 * numa IS Agendada, ou resposta ao último pedido de parecer em aberto. Best effort: nunca lança.
 */
export const avancarParaConclusaoPendente = async (
  isId: string, regra: (status: StatusIS) => StatusIS | null,
): Promise<boolean> => {
  try {
    const snap = await getDoc(doc(db, COL, isId));
    if (!snap.exists()) return false;
    const novo = regra(snap.data().status as StatusIS);
    if (!novo) return false;
    await atualizarInspecao(isId, { status: novo });
    return true;
  } catch { return false; }
};

/** Perfil do usuário (usuarios/{uid}.perfil); '' se não der para ler. */
export const perfilDoUsuario = async (uid: string): Promise<string> => {
  try { return String((await getDoc(doc(db, 'usuarios', uid))).data()?.perfil || ''); } catch { return ''; }
};

/**
 * "Limpar" dos modais de e-mails pendentes (só Admin): tira as IS da lista de pendências do e-mail `tipo` sem enviá-lo
 * (emailsDispensados.{tipo}; utils/emailsDispensados.ts). Não mexe em atualizadoEm nem notifica "IS atualizada".
 */
export const dispensarEmailsPendentes = async (tipo: TipoEmailPendente, lista: { id: string; dataEntrevista?: string }[]): Promise<void> => {
  const batch = writeBatch(db);
  lista.forEach(is => batch.update(doc(db, COL, is.id), { [`emailsDispensados.${tipo}`]: chaveDispensa(tipo, is) }));
  await batch.commit();
};

/** Marca o resultado da sincronização com o Google Agenda. */
export const registrarSincronizacaoAgenda = (id: string, patch: { eventoAgendaId?: string; agendaSincronizada: boolean }) =>
  updateDoc(doc(db, COL, id), patch as Record<string, unknown>);

export interface Agendamento {
  peritoUid: string;
  peritoNome: string;
  peritoGmail: string;
  amp: AmpIS;
  dataEntrevista: string;
  /** IS agendada para mais de um médico (junta, só Admin): a lista completa, principal incluído. `null` apaga
   *  uma junta anterior (ex.: Trocar perito volta a só um médico); `undefined` deixa como está. */
  peritosJunta?: PeritoJunta[] | null;
}

/**
 * Agenda, reagenda ou troca o perito: grava perito(s) + data/hora, reserva o(s) slot(s) novo(s), libera
 * o(s) antigo(s) e ajusta o status (ver statusAoAgendar: Agendada na primeira vez; Reagendada se já havia
 * data ou se faltou; as etapas depois da entrevista mantêm o status). Numa junta, o perito principal
 * gravado é sempre o Presidente, se estiver nela, senão o 1º escolhido (utils/inspecoes.ts).
 */
export const agendarInspecao = async (atual: InspecaoRecord, novo: Agendamento): Promise<StatusIS> => {
  const status: StatusIS = statusAoAgendar(atual, novo.dataEntrevista);
  // undefined (não informado): não mexe no campo. null ou lista com 1 (ou nenhum) perito: não é mais junta —
  // apaga um `peritosJunta` anterior (ex.: Trocar perito volta a só um médico).
  const pj = novo.peritosJunta;
  const peritosJuntaGravar = pj === undefined ? undefined : pj && pj.length > 1 ? pj : null;
  const principal = peritosJuntaGravar ? principalDaJunta(peritosJuntaGravar) : null;
  const corrigido = principal ? { ...novo, peritoUid: principal.uid, peritoNome: principal.nome, peritoGmail: principal.gmail } : novo;
  const slotAntigo = atual.dataEntrevista ? slotReservaDe(atual) : null;
  const dados: Record<string, unknown> = { ...corrigido, status, situacao: situacaoDoStatus(status) };
  if (peritosJuntaGravar === undefined) delete dados.peritosJunta;
  else dados.peritosJunta = peritosJuntaGravar === null ? deleteField() : peritosJuntaGravar;
  await gravarComSlot(atual.id, dados, slotReservaDe({ ...corrigido, grupoFinalidade: atual.grupoFinalidade }), slotAntigo, false);
  registrarUsoAcao('is_agendar');
  registrarEventoInspecionado(atual.inspecionadoId, 'is.agendar', `IS ${atual.id}`);
  notificarAcao('is.agendada', atual.id);
  return status;
};

/** IS por foto (prints do SINAIS): os campos conferidos pelo usuário e o status calculado (utils/importacaoIS.ts). */
export type DadosImportacaoIS = Pick<InspecaoDoc,
  'dataAbertura' | 'dataEntrevista' | 'finalidade' | 'grupoFinalidade' | 'amp' | 'peritoUid' | 'peritoNome' | 'peritoGmail'
  | 'inspecionadoId' | 'inspecionado' | 'laudo' | 'dataLaudo' | 'restricoes' | 'tis' | 'ds1a' | 'status' | 'criadoPor'
  | 'cid' | 'cidCodigo' | 'dataConclusao' | 'finalidades' | 'laudosFinalidades'> & Partial<Pick<InspecaoDoc, 'importadaEmLote' | 'emailsDispensados' | 'ds1aPendenteLote'>>;

/**
 * Cria a IS (`atual` nulo) ou atualiza a já cadastrada com o que veio das fotos. Na atualização, campo
 * vazio não apaga o que já estava gravado (as fotos só acrescentam). O horário só é reservado quando
 * `reservarSlot` (entrevista de hoje em diante); mudando a data, o horário antigo é liberado.
 */
export const importarInspecao = async (id: string, dados: DadosImportacaoIS, atual: InspecaoRecord | null, reservarSlot: boolean, opcoes: { semNotificacao?: boolean } = {}): Promise<InspecaoRecord> => {
  const slotNovo = reservarSlot && dados.dataEntrevista && dados.peritoUid
    ? slotReservaDe({ peritoUid: dados.peritoUid, dataEntrevista: dados.dataEntrevista, grupoFinalidade: dados.grupoFinalidade }) : null;
  if (!atual) {
    const completo = { ...dados, is: Number(id), observacoes: '', situacao: situacaoDoStatus(dados.status) };
    await gravarComSlot(id, { ...completo, ...marcaFinalizacao(dados.status) }, slotNovo, null, true);
    aposFinalizar(id, dados.status);
    registrarEventoInspecionado(dados.inspecionadoId, 'is.cadastrar', `IS ${id}`);
    if (!opcoes.semNotificacao) notificarAcao('is.importada', id);
    return { ...completo, id, criadoEm: null };
  }
  const { criadoPor: _c, ...resto } = dados;
  const patch: Record<string, unknown> = Object.fromEntries(Object.entries(resto).filter(([k, v]) => k === 'status' || String(v ?? '').trim() !== ''));
  patch.situacao = situacaoDoStatus(dados.status);
  if (atual.situacao !== 'finalizada') Object.assign(patch, marcaFinalizacao(dados.status));
  const mudouData = !!dados.dataEntrevista && dados.dataEntrevista !== atual.dataEntrevista;
  const slotAntigo = mudouData && atual.dataEntrevista ? slotReservaDe(atual) : null;
  await gravarComSlot(id, patch, mudouData ? slotNovo : null, slotAntigo, false);
  aposFinalizar(id, dados.status);
  notificarAcao('is.editada', id);
  return { ...atual, ...(patch as Partial<InspecaoDoc>) };
};

/**
 * Importação em lote (CSV, Admin): grava cada proposta de utils/importacaoLoteIS.ts em sequência, sem push por IS.
 * O horário (dataEntrevista com hora) é reservado; se outra IS o tomou no meio-tempo, regrava só com a data
 * (relatado em `semHorario`). Erro numa IS não interrompe o lote. `novosCadastros` (inspecionados sem cadastro,
 * criados automaticamente como pendência do Admin) são gravados antes das IS, numa só vez.
 */
export const importarLoteIS = async (
  propostas: { is: string; dados: DadosImportacaoIS; atual?: InspecaoRecord | null; minutaParaRegistrar?: import('../utils/mensagensIS').CamposMsgIS }[],
  onProgresso?: (feitas: number, total: number) => void,
  novosCadastros: import('./firestoreMilitares').MilitarDoc[] = [],
  quem?: { uid: string; usuario: string },
): Promise<{ gravadas: string[]; semHorario: string[]; falhas: { is: string; erro: string }[]; cadastrosCriados: number; semMinuta: string[] }> => {
  let cadastrosCriados = 0;
  if (novosCadastros.length) {
    const { criarMilitaresEmLote } = await import('./firestoreMilitares');
    cadastrosCriados = await criarMilitaresEmLote(novosCadastros);
  }
  const gravadas: string[] = []; const semHorario: string[] = []; const falhas: { is: string; erro: string }[] = []; const semMinuta: string[] = [];
  for (const [i, p] of propostas.entries()) {
    try {
      const atual = p.atual ?? null;
      const comHora = p.dados.dataEntrevista.includes('T');
      try {
        await importarInspecao(p.is, p.dados, atual, comHora, { semNotificacao: true });
      } catch (e: any) {
        if (!comHora || !/hor[aá]rio acabou de ser ocupado/i.test(String(e?.message))) throw e;
        const data = p.dados.dataEntrevista.slice(0, 10);
        await importarInspecao(p.is, { ...p.dados, dataEntrevista: data, emailsDispensados: { agendamento: data } }, atual, false, { semNotificacao: true });
        semHorario.push(p.is);
      }
      gravadas.push(p.is);
      if (p.minutaParaRegistrar && quem) {
        try {
          const { registrarMensagemIS } = await import('./mensagensIS');
          await registrarMensagemIS({ id: p.is, is: Number(p.is), inspecionadoId: p.dados.inspecionadoId, finalidade: p.dados.finalidade }, p.minutaParaRegistrar, quem);
        } catch { semMinuta.push(p.is); }
      }
    } catch (e: any) {
      falhas.push({ is: p.is, erro: e?.message || 'Não foi possível gravar.' });
    }
    onProgresso?.(i + 1, propostas.length);
  }
  return { gravadas, semHorario, falhas, cadastrosCriados, semMinuta };
};

/** Cancela a IS (situação Finalizada) e libera o horário reservado. */
export const cancelarInspecao = async (atual: InspecaoRecord): Promise<void> => {
  const slotAntigo = atual.dataEntrevista ? slotReservaDe(atual) : null;
  await gravarComSlot(atual.id, {
    status: 'cancelada', situacao: situacaoDoStatus('cancelada'), ...marcaFinalizacao('cancelada'),
  }, null, slotAntigo, false);
  notificarAcao('is.cancelada', atual.id);
};

/**
 * Falta registrada numa IS agendada: cancela POR FALTA numa gravação só — "IS CANCELADA POR FALTA" nas observações,
 * status Cancelada (situação Finalizada), motivo 'falta' e a tag da pendência da Minuta MSG (utils/faltaIS.ts).
 * Libera o horário, como o cancelamento.
 */
export const cancelarPorFalta = async (atual: InspecaoRecord): Promise<void> => {
  const { camposCancelamentoPorFalta } = await import('../utils/faltaIS');
  const slotAntigo = atual.dataEntrevista ? slotReservaDe(atual) : null;
  await gravarComSlot(atual.id, {
    ...camposCancelamentoPorFalta(atual),
    status: 'cancelada', situacao: situacaoDoStatus('cancelada'), ...marcaFinalizacao('cancelada'),
  }, null, slotAntigo, false);
  notificarAcao('is.cancelada', atual.id);
};

/** Minuta MSG de cancelamento por falta enviada: guarda o texto e tira a pendência (Secretaria/Admin). */
export const marcarMinutaFaltaEnviada = async (atual: InspecaoRecord, texto: string): Promise<void> => {
  const { tagsSemMinutaFalta } = await import('../utils/faltaIS');
  await atualizarInspecao(atual.id, { minutaCancelamento: texto, tags: tagsSemMinutaFalta(atual.tags) });
};

/** Apaga a IS (só Admin) e libera o horário. Antes, apaga as guias de exames no servidor (PDF; best effort). */
export const apagarInspecao = async (atual: InspecaoRecord): Promise<void> => {
  await apagarGuiasExames(atual.id);
  if (atual.dataEntrevista) await Promise.all(refsSlots(slotReservaDe(atual)).map(r => deleteDoc(r.ref).catch(() => { /* slot já liberado */ })));
  await deleteDoc(doc(db, COL, atual.id));
  void registrarAcaoSensivel('inspecao.excluir', 'inspecoes');
  notificarAcao('is.apagada', atual.id);
};

/** Resumo da exclusão completa feita pelo servidor (POST /api/inspecoes/excluir). */
export interface ResultadoExclusaoIS {
  documentos: number;
  arquivos: number;
  pareceres: number;
  agendaRemovida: boolean;
}

/**
 * Exclui a IS com TUDO o que é dela, no servidor (Admin SDK — servidor/inspecoes/excluir.ts): subcoleções
 * (exames, entrevistas, e-mails), mensagens registradas, horários da agenda, PDFs no Storage, pedidos de
 * parecer vinculados (e os PDFs) e o evento do Google Agenda. Função inspecoes.excluir (IS não finalizada;
 * o Admin também apaga finalizada). Servidor ainda sem a rota (404): cai em apagarInspecao (reserva: só a IS,
 * as guias e os horários).
 */
export const excluirInspecaoCompleta = async (atual: InspecaoRecord): Promise<ResultadoExclusaoIS | null> => {
  try {
    const r = await chamarServidor<ResultadoExclusaoIS & { success: true }>('/api/inspecoes/excluir', { isId: atual.id }, { timeoutMs: 60_000 });
    registrarEventoInspecionado(atual.inspecionadoId, 'is.excluir', `IS ${atual.id}`);
    void registrarAcaoSensivel('inspecao.excluir', 'inspecoes');
    notificarAcao('is.apagada', atual.id);
    return { documentos: r.documentos ?? 0, arquivos: r.arquivos ?? 0, pareceres: r.pareceres ?? 0, agendaRemovida: !!r.agendaRemovida };
  } catch (e) {
    if (e instanceof ApiError && e.status === 404 && /Servidor respondeu 404|Cannot POST/i.test(e.message)) {
      await apagarInspecao(atual);
      return null;
    }
    throw e;
  }
};

/**
 * Caixa "Guias entregues ao inspecionado?" (detalhe da IS): marcar grava a entrega presencial de hoje (em segundo
 * plano) e Aberta → Realizando Exames; desmarcar desfaz (Realizando Exames → Aberta). Regras: utils/guiasExamesIS.ts.
 */
export const registrarEntregaGuias = async (atual: InspecaoRecord & EstadoEntregaGuias, marcar: boolean, quem: string, hoje: string): Promise<void> => {
  const patch = patchEntregaGuias(atual, marcar, quem, hoje);
  const dados: Record<string, unknown> = Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, v === null ? deleteField() : v]));
  if (typeof patch.status === 'string') dados.situacao = situacaoDoStatus(patch.status as StatusIS);
  await updateDoc(doc(db, COL, atual.id), { ...dados, atualizadoEm: serverTimestamp() });
  notificarAcao('is.editada', atual.id);
};

export const inspecaoExiste = async (id: string): Promise<boolean> => (await getDoc(doc(db, COL, id))).exists();

// ---------------------------------------------------------------------------
// Bloqueios da agenda
// ---------------------------------------------------------------------------

export const observarBloqueios = (onData: (lista: BloqueioAgenda[]) => void, onError?: (e: Error) => void) =>
  onSnapshot(
    collection(db, COL_BLOQUEIOS),
    snap => onData(snap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<BloqueioAgenda, 'id'>) })).sort((a, b) => a.data.localeCompare(b.data) || (a.hora ?? '').localeCompare(b.hora ?? ''))),
    err => onError?.(err),
  );

export interface NovoBloqueio {
  data: string;
  /** Bloqueio de período: último dia. */
  dataFim?: string;
  /** Evento de dia inteiro já criado no Google Agenda (só período). */
  eventoAgendaId?: string;
  turno: Turno | 'dia';
  hora?: string;
  peritoUid: string;
  peritoNome?: string;
  motivo: string;
  criadoPor: string;
}

/** Cria o bloqueio e devolve o id (o afastamento da página Férias guarda o id para apagar o bloqueio depois). */
export const criarBloqueio = async (b: NovoBloqueio & { afastamentoId?: string }): Promise<string> => {
  const dados: Record<string, unknown> = { ...b, criadoEm: serverTimestamp() };
  Object.keys(dados).forEach(k => { if (dados[k] === undefined) delete dados[k]; });
  const id = novoId();
  await setDoc(doc(db, COL_BLOQUEIOS, id), dados);
  return id;
};

export const apagarBloqueio = (id: string) => deleteDoc(doc(db, COL_BLOQUEIOS, id));

export { TODOS_PERITOS };

// ---------------------------------------------------------------------------
// Turnos de atendimento dos peritos (Admin)
// ---------------------------------------------------------------------------

export const observarConfigAgenda = (onData: (config: ConfigAgenda) => void, onError?: (e: Error) => void) =>
  onSnapshot(
    CONFIG_REF,
    snap => onData(snap.exists() ? ((snap.data().peritos ?? {}) as ConfigAgenda) : {}),
    err => onError?.(err),
  );

export const salvarConfigAgenda = async (peritos: ConfigAgenda): Promise<void> => {
  await setDoc(CONFIG_REF, { peritos, atualizadoEm: serverTimestamp() });
  notificarAcao('is.configAgenda');
};
