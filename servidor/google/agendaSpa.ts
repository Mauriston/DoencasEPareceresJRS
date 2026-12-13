// Ficheiro: servidor/google/agendaSpa.ts
// Espelha a escala SVÇ do SPA (coleção "escalaSpa") na agenda "SPA HNRe" do Google Agenda, pela conta Google da
// JRS (servidor/google/contaGoogle.ts), no lugar do Apps Script. Um evento de dia inteiro por data e tipo
// (Supervisão, DIA, NOITE); as regras do evento estão em utils/eventosAgendaSpa.ts.
//  - não duplica: usa o id gravado em escalaSpa/{dia}.agendaIds; sem ele (ou se o evento sumiu), procura no mês
//    pelo dia e pelo prefixo do título; só então cria;
//  - tipo sem médico no dia com evento existente: o evento é mantido (nada é apagado);
//  - convite: criação envia ("all", como os eventos de IS); atualização não reenvia ("none").
import type { Firestore } from 'firebase-admin/firestore';
import { googleFetch, ErroContaGoogle } from './contaGoogle';
import { convidadosDoEvento } from './agenda';
import { TIPOS_EVENTO_SPA, acharEventoExistente, diaSeguinte, montarEventosDia, resolverConvidados, type EventoAgendaMin, type TipoEventoSpa, type UsuarioAgenda } from '../../utils/eventosAgendaSpa';
import type { EscalaDia } from '../../services/firestoreEscala';

export const ID_AGENDA_SPA = process.env.ID_AGENDA_SPA_HNRE || 'c_651f9d9a850c44fa06ca050501111695c831dcccd3ea3f32ecae7e43d25133bf@group.calendar.google.com';
const base = () => `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(ID_AGENDA_SPA)}/events`;
const COL = 'escalaSpa';
const JSON_HDR = { 'Content-Type': 'application/json' };

export interface ResultadoAgendaSpa { criados: number; atualizados: number; naoEncontrados: string[]; falhas: string[] }

// Uma sincronização por vez nesta instância (evita eventos duplicados por chamadas simultâneas). A vez de cada
// chamada tem prazo: uma execução travada não segura as seguintes para sempre (antes, o "Tentar de novo" ficava
// atrás dela até o Cloud Run cortar a requisição em 300 s com uma página de texto — "formato inesperado").
let fila: Promise<unknown> = Promise.resolve();
const PRAZO_EXECUCAO_MS = 150_000;
/** Cada chamada à Calendar API tem prazo (um fetch sem resposta não pode prender a sincronização). */
const PRAZO_GOOGLE_MS = 20_000;
const comPrazo = (init: RequestInit = {}): RequestInit => ({ ...init, signal: AbortSignal.timeout(PRAZO_GOOGLE_MS) });

/** Sincroniza os dias de `b.mes` (AAAA-MM) ou de `b.datas` (lista de AAAA-MM-DD) com a agenda SPA HNRe. */
export const sincronizarAgendaSpa = (db: Firestore, b: any): Promise<ResultadoAgendaSpa> => {
  const tarefa = fila.then(() => executar(db, b));
  const prazo = new Promise<void>(res => setTimeout(res, PRAZO_EXECUCAO_MS).unref?.());
  fila = Promise.race([tarefa.catch(() => undefined), prazo]);
  return tarefa;
};

const lerDias = async (db: Firestore, b: any): Promise<EscalaDia[]> => {
  if (Array.isArray(b?.datas) && b.datas.length) {
    const datas = [...new Set(b.datas.map(String))] as string[];
    if (datas.some(d => !/^\d{4}-\d{2}-\d{2}$/.test(d)) || datas.length > 400) throw new ErroContaGoogle('falha', '"datas" inválidas.');
    const docs = await Promise.all(datas.map(d => db.collection(COL).doc(d).get()));
    return docs.filter(d => d.exists).map(d => d.data() as EscalaDia);
  }
  const mes = String(b?.mes || '');
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) throw new ErroContaGoogle('falha', '"mes" deve ser AAAA-MM.');
  const snap = await db.collection(COL).where('data', '>=', `${mes}-01`).where('data', '<=', `${mes}-31`).orderBy('data').get();
  return snap.docs.map(d => d.data() as EscalaDia);
};

/** Eventos de dia inteiro da janela [de, ate] (inclusive), todas as páginas. */
const listarEventos = async (db: Firestore, de: string, ate: string): Promise<EventoAgendaMin[]> => {
  const out: EventoAgendaMin[] = [];
  let pagina = '';
  do {
    const q = new URLSearchParams({
      timeMin: `${de}T00:00:00-03:00`, timeMax: `${diaSeguinte(ate)}T23:59:59-03:00`, singleEvents: 'true', maxResults: '2500',
      ...(pagina ? { pageToken: pagina } : {}),
    });
    const j: any = await (await googleFetch(db, `${base()}?${q}`, comPrazo())).json();
    out.push(...(j.items || []));
    pagina = j.nextPageToken || '';
  } while (pagina);
  return out;
};

const obter = async (db: Firestore, id: string): Promise<any | null> => {
  if (!id) return null;
  const r = await googleFetch(db, `${base()}/${encodeURIComponent(id)}`, comPrazo());
  if (!r.ok) return null;
  const ev: any = await r.json();
  return ev.status === 'cancelled' ? null : ev;
};

const executar = async (db: Firestore, b: any): Promise<ResultadoAgendaSpa> => {
  const dias = (await lerDias(db, b)).filter(d => d?.data);
  const r: ResultadoAgendaSpa = { criados: 0, atualizados: 0, naoEncontrados: [], falhas: [] };
  if (!dias.length) return r;

  const usuarios: UsuarioAgenda[] = (await db.collection('usuarios').get()).docs
    .map(d => d.data()).filter(u => u.ativo !== false).map(u => ({ usuario: u.usuario, gmail: u.gmail, email: u.email }));
  const datas = dias.map(d => d.data).sort();
  const doMes = await listarEventos(db, datas[0], datas[datas.length - 1]);
  const idsUsados = new Set<string>();

  for (const dia of dias) {
    const gravados = ((dia as any).agendaIds || {}) as Partial<Record<TipoEventoSpa, string>>;
    const novosIds: Partial<Record<TipoEventoSpa, string>> = { ...gravados };
    for (const ev of montarEventosDia(dia)) {
      try {
        const { emails, naoEncontrados } = resolverConvidados(ev.escalados, usuarios);
        naoEncontrados.forEach(n => { if (!r.naoEncontrados.includes(n)) r.naoEncontrados.push(n); });
        let atual = gravados[ev.tipo] && !idsUsados.has(gravados[ev.tipo]!) ? await obter(db, gravados[ev.tipo]!) : null;
        if (atual && atual.start?.date !== ev.data) atual = null; // id gravado aponta para outro dia: ignora
        if (!atual) {
          const achado = acharEventoExistente(doMes.filter(e => !e.id || !idsUsados.has(e.id)), ev.data, ev.tipo);
          atual = achado ? await obter(db, achado.id || '') : null;
        }
        const corpo: Record<string, unknown> = { summary: ev.summary, description: ev.description, start: ev.start, end: ev.end, colorId: ev.colorId };
        if (emails.length) corpo.attendees = convidadosDoEvento(emails, atual?.attendees);
        let id: string;
        if (atual) {
          await googleFetch(db, `${base()}/${encodeURIComponent(atual.id)}?sendUpdates=none`, comPrazo({ method: 'PATCH', headers: JSON_HDR, body: JSON.stringify(corpo) }));
          id = atual.id; r.atualizados++;
        } else {
          const criado: any = await (await googleFetch(db, `${base()}?sendUpdates=${emails.length ? 'all' : 'none'}`, comPrazo({ method: 'POST', headers: JSON_HDR, body: JSON.stringify(corpo) }))).json();
          id = criado.id; r.criados++;
          doMes.push({ id, summary: ev.summary, start: ev.start });
        }
        idsUsados.add(id);
        novosIds[ev.tipo] = id;
      } catch (e: any) {
        r.falhas.push(`${ev.data.split('-').reverse().join('/')} ${ev.tipo}: ${e?.message || 'falha'}`);
      }
    }
    if (TIPOS_EVENTO_SPA.some(t => novosIds[t] !== gravados[t])) {
      await db.collection(COL).doc(dia.data).set({ agendaIds: novosIds }, { merge: true });
    }
  }
  return r;
};
