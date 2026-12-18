// Ficheiro: utils/pendenciasHomeIS.ts
// Regras puras das pendências de IS do card "Pendências" da Início (components/Home.tsx), além das de e-mail
// (utils/pendenciasEmailIS.ts). Perfis: todos que veem IS, exceto user_medicos_mpi — que só vê as duas pendências
// de prazo (sem agendamento / conclusão pendente) e apenas das IS de MPI. Testes: utils/__tests__/pendenciasHomeIS.test.ts.
import { diasEntre, diasUteisEntre, GRUPO_BENEFICIOS, PRAZO_ATRASO_DIAS_BENEFICIOS, PRAZO_ATRASO_DIAS } from './inspecoes';
import { ehGrupoBeneficios, ehVdfOuTermino, laudoEnquadramento, ehMilitarInativo } from './documentosIS';
import { laudoIncapazDefinitivoSAM } from './minutaMensagemResultado';
import { podeMinutarMsg } from './mensagensIS';
import { pendentesNac, type ISParaNac } from './emailNac';
import { casarFinalidadeAnexoO, guiasEnviadasAoInspecionado, situacaoGuias } from './guiasExamesIS';
import { finalidadeTemExamesMinimos } from './guiasExames';
import { emailDispensado, type EmailsDispensados } from './emailsDispensados';

export const PERFIL_MPI = 'user_medicos_mpi';
export const DIAS_NAC_PENDENTE = 7;
export const DIAS_CONCLUSAO_PENDENTE = 20;

export interface ISPendenciaHome {
  status?: string;
  situacao?: string;
  amp?: string;
  dataAbertura?: string;
  dataEntrevista?: string;
  grupoFinalidade?: string;
  finalidade?: string;
  laudo?: string;
  tis?: string;
  ds1a?: string;
  guiasEntregues?: boolean;
  emailAberturaPara?: string;
  emailAberturaEnviadoEm?: unknown;
  inspecionadoId?: string;
  /** IS importada em lote por CSV (Admin). */
  importadaEmLote?: boolean;
  /** Finalizada por ATUALIZAÇÃO em lote sem DS-1A, com a MSG ainda não enviada: entra na pendência "Minuta MSG" mesmo sem DS-1A. */
  ds1aPendenteLote?: boolean;
  guiasExames?: unknown;
  emailGuiasInspecionadoEm?: unknown;
  emailGuiasEnviadoEm?: unknown;
  guiasEntreguesVia?: string;
  emailsDispensados?: EmailsDispensados | null;
}

const dia = (s?: string) => String(s || '').slice(0, 10);

/** E-mail de abertura ainda não enviado (IS aberta, antes do agendamento), e não tirado da lista ("Limpar", Admin). */
export const aberturaPendente = (is: ISPendenciaHome): boolean =>
  is.situacao === 'aberta' && !is.emailAberturaEnviadoEm && !is.emailAberturaPara && !emailDispensado('abertura', is);

/**
 * Guias de exames ainda não geradas (IS importada em lote, ainda aberta, finalidade com exames mínimos): a
 * importação em lote (CSV) não passa pelo assistente de pós-criação (PosCriacaoIS) que gera as guias logo após
 * abrir a IS manualmente, então essas IS ficam sem o lembrete — a geração manual já existe no detalhe da IS
 * (GuiasExamesCard · "Gerar guias"), só falta o lembrete na Início.
 */
export const guiasPendenteLote = (is: ISPendenciaHome): boolean => {
  if (!is.importadaEmLote || is.situacao !== 'aberta') return false;
  const f = casarFinalidadeAnexoO(is.finalidade || '');
  const temExames = !!f && finalidadeTemExamesMinimos(f);
  return situacaoGuias(is, temExames) === 'sem_guias';
};

/**
 * Guias já geradas mas ainda não enviadas por e-mail (IS importada em lote, ainda "Aberta" — sem agendamento):
 * as guias pedem os exames mínimos para o dia da entrevista, então não fazem sentido depois que a IS é agendada
 * (a entrevista já tem data marcada) nem, com mais razão, depois de finalizada.
 */
export const guiasEnvioPendenteLote = (is: ISPendenciaHome): boolean =>
  !!is.importadaEmLote && is.situacao === 'aberta' && !!is.guiasExames && !guiasEnviadasAoInspecionado(is);

/** IS aberta há mais de 7 dias úteis (60 dias corridos em Benefícios), sem agendamento e sem guias entregues. */
export const semAgendamentoNoPrazo = (is: ISPendenciaHome, hoje: string): boolean => {
  if (is.situacao !== 'aberta' || is.dataEntrevista || is.guiasEntregues || !is.dataAbertura) return false;
  return is.grupoFinalidade === GRUPO_BENEFICIOS
    ? diasEntre(dia(is.dataAbertura), hoje) > PRAZO_ATRASO_DIAS_BENEFICIOS
    : diasUteisEntre(dia(is.dataAbertura), hoje) > PRAZO_ATRASO_DIAS;
};

/** Entrevista há mais de 20 dias e IS ainda em "Conclusão pendente", sem laudo. */
export const conclusaoPendenteAntiga = (is: ISPendenciaHome, hoje: string): boolean =>
  is.status === 'conclusao_pendente' && !!is.dataEntrevista && diasEntre(dia(is.dataEntrevista), hoje) > DIAS_CONCLUSAO_PENDENTE && !(is.laudo || '').trim();

/** Finalizada pela JSD (não é com a JRS): Benefícios de militar inativo com enquadramento; VDF/Término com incapacidade definitiva para o SAM. */
export const finalizadaPelaJSD = (is: ISPendenciaHome, militar: { tipo?: unknown; rm1?: unknown; refo?: unknown } | null | undefined): boolean =>
  (ehGrupoBeneficios(is) && laudoEnquadramento(is.laudo) && ehMilitarInativo(militar))
  || (ehVdfOuTermino(is) && laudoIncapazDefinitivoSAM(is.laudo));

/**
 * IS finalizada (não cancelada) sem minuta MSG de resultado registrada; exceto as finalizadas pela JSD e as sem Código
 * DS-1A (ex.: importadas por CSV só com o Nº do TIS) — o BRAVO da minuta depende do código de validação. Exceção à
 * exceção: `ds1aPendenteLote` (atualização em lote que finalizou a IS sem DS-1A e a MSG ainda não foi enviada) entra
 * na pendência mesmo sem DS-1A — a minuta usa "[xxxxxx]" no lugar do código quando for gerada.
 */
export const semMinutaMsg = (is: ISPendenciaHome, temMensagem: boolean, militar?: { tipo?: unknown; rm1?: unknown; refo?: unknown } | null): boolean =>
  is.situacao === 'finalizada' && is.status !== 'cancelada' && !temMensagem
  && (!!(is.ds1a || '').trim() || !!is.ds1aPendenteLote) && podeMinutarMsg(is) && !finalizadaPelaJSD(is, militar);

/** Segunda linha da pendência "Minuta MSG" no card Pendências: "IS 123 · <finalidade>". */
export const detalheMinutaMsg = (is: { is: number | string; finalidade?: string }): string =>
  [`IS ${is.is}`, (is.finalidade || '').trim()].filter(Boolean).join(' · ');

/** Falta registrada (status "Faltou") que ainda não virou "Cancelada" pela minuta de cancelamento / e-mail de falta do HNRe. */
export const faltaNaoCancelada = (is: ISPendenciaHome): boolean => is.status === 'faltou';

/** NAC: a lista encerrada tem IS cuja data de laudo mais antiga passou de 7 dias (a pendência é a lista inteira). */
export const nacAtrasado = (lista: ISParaNac[], hoje: string): boolean => {
  const mais = pendentesNac(lista)[0];
  return !!mais && !!dia(mais.dataLaudo) && diasEntre(dia(mais.dataLaudo), hoje) > DIAS_NAC_PENDENTE;
};
