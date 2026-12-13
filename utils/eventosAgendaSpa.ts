// Ficheiro: utils/eventosAgendaSpa.ts
// Regras puras do espelho da escala SVÇ do SPA no Google Agenda "SPA HNRe" (testadas em
// utils/__tests__/eventosAgendaSpa.test.ts; o servidor, em servidor/google/agendaSpa.ts, só chama a API):
//  - até três eventos de dia inteiro por data (Supervisão, DIA e NOITE), com o padrão já usado na agenda;
//  - cor do dia (corDoDia): vermelha → "4", branca → "8", roxa → "3";
//  - convidados: só os escalados (nunca o retém), pelo e-mail pessoal (gmail, senão email) do usuário;
//  - localização do evento já existente no dia (para atualizar em vez de duplicar).
import { chaveNome, corDoDia, nomeExibicao, type CorDia } from './escalaSpa';
import type { EscalaDia } from '../services/firestoreEscala';

export type TipoEventoSpa = 'supervisao' | 'dia' | 'noite';
export const TIPOS_EVENTO_SPA: TipoEventoSpa[] = ['supervisao', 'dia', 'noite'];

/** Cor do Google Agenda para cada cor do dia. */
export const COR_AGENDA_SPA: Record<CorDia, string> = { vermelha: '4', branca: '8', roxa: '3' };

export interface EventoSpa {
  tipo: TipoEventoSpa;
  data: string;
  summary: string;
  description: string;
  colorId: string;
  start: { date: string };
  end: { date: string };
  /** Nomes (como na escala) dos escalados; só eles são convidados. */
  escalados: string[];
}

const ROTULO: Record<TipoEventoSpa, string> = { supervisao: 'Supervisão', dia: 'DIA', noite: 'NOITE' };
const ROTULO_DESCRICAO: Record<TipoEventoSpa, string> = { supervisao: 'SPA Supervisão', dia: 'SPA DIA', noite: 'SPA NOITE' };

/** "1T (RM2-Md) Valéria" → "1T VALÉRIA" (sem o "(RM2-Md)", maiúsculas, acentos preservados). */
export const nomeNaAgenda = (nome: string | undefined): string => nomeExibicao(nome).toLocaleUpperCase('pt-BR');

export const diaSeguinte = (data: string): string => {
  const d = new Date(`${data}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};

const limparLista = (lista: (string | undefined)[] | undefined): string[] =>
  (lista ?? []).map(n => (n ?? '').trim()).filter(Boolean);

/** Eventos de um dia da escala. Tipo sem médico escalado não gera evento. */
export const montarEventosDia = (dia: EscalaDia): EventoSpa[] => {
  const colorId = COR_AGENDA_SPA[corDoDia(dia.data)];
  const grupos: { tipo: TipoEventoSpa; escalados: string[]; retem?: string }[] = [
    { tipo: 'supervisao', escalados: limparLista([dia.supervisor]), retem: dia.retemSupervisao },
    { tipo: 'dia', escalados: limparLista(dia.dia), retem: dia.retemDia },
    { tipo: 'noite', escalados: limparLista(dia.noite), retem: dia.retemNoite },
  ];
  return grupos.filter(g => g.escalados.length > 0).map(g => {
    const nomes = g.escalados.map(nomeNaAgenda).join(', ');
    const retem = nomeNaAgenda(g.retem);
    return {
      tipo: g.tipo, data: dia.data, colorId, escalados: g.escalados,
      summary: `📅  ${ROTULO[g.tipo]}: ${nomes}`,
      description: [`📅 ${ROTULO_DESCRICAO[g.tipo]}`, ` • SVÇ: ${nomes}`, ...(retem ? [` • RETÉM: ${retem}`] : [])].join('\n'),
      start: { date: dia.data }, end: { date: diaSeguinte(dia.data) },
    };
  });
};

// ---------------------------------------------------------------- convidados

export interface UsuarioAgenda { usuario?: string; gmail?: string; email?: string }

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** E-mails dos escalados (gmail, senão email) e os nomes sem usuário/e-mail correspondente. */
export const resolverConvidados = (escalados: string[], usuarios: UsuarioAgenda[]): { emails: string[]; naoEncontrados: string[] } => {
  const porNome = new Map<string, string>();
  usuarios.forEach(u => {
    const chave = chaveNome(u.usuario);
    const email = [u.gmail, u.email].map(e => String(e || '').trim().toLowerCase()).find(e => EMAIL.test(e));
    if (chave && email && !porNome.has(chave)) porNome.set(chave, email);
  });
  const emails: string[] = [];
  const naoEncontrados: string[] = [];
  escalados.forEach(n => {
    const email = porNome.get(chaveNome(n));
    if (!email) { if (!naoEncontrados.includes(nomeNaAgenda(n))) naoEncontrados.push(nomeNaAgenda(n)); return; }
    if (!emails.includes(email)) emails.push(email);
  });
  return { emails, naoEncontrados };
};

// ---------------------------------------------------------------- evento já existente

const emoji = /[\p{Extended_Pictographic}‍️]/gu;
/** Título sem emoji, acento e excesso de espaço, em minúsculas ("📅  Supervisão: X" → "supervisao: x"). */
const normalizarTitulo = (s: unknown): string => String(s ?? '').replace(emoji, ' ')
  .normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

export interface EventoAgendaMin { id?: string; status?: string; summary?: string; start?: { date?: string; dateTime?: string } }

/** Evento do mesmo dia (start.date) e tipo (prefixo "Supervisão:", "DIA:" ou "NOITE:", tolerante a espaços e caixa). */
export const acharEventoExistente = (eventos: EventoAgendaMin[], data: string, tipo: TipoEventoSpa): EventoAgendaMin | undefined => {
  const prefixo = `${normalizarTitulo(ROTULO[tipo])}:`;
  return eventos.find(e => e.status !== 'cancelled' && e.start?.date === data && normalizarTitulo(e.summary).startsWith(prefixo));
};
