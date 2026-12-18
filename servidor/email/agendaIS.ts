// Ficheiro: servidor/email/agendaIS.ts
// E-mail "IS AGENDADAS EM dd/mm/aaaa" com as Inspeções de Saúde do dia seguinte e o anexo em PDF (A4 paisagem),
// pela Gmail API da conta Google da JRS (servidor/google/impressao.ts → enviarEmail).
//  - Automático: Cloud Scheduler às 18h (Recife) de domingo a quinta chama /api/agendador/agenda-is; não sai em
//    véspera de feriado; sai mesmo sem IS agendadas (aviso no corpo, sem tabela; sem anexo se também não há concursos); uma vez por data (o reenvio é só manual).
//  - Manual: o Admin escolhe o dia na página Inspeções de Saúde (/api/email/agenda-is).
// O PDF fica no Firebase Storage, um arquivo por data (caminhoPdfAgendaIS): reenviar substitui o anterior,
// sem duplicar. O envio fica registrado em emailsAgendaIS/{AAAA-MM-DD} e no histórico de cada IS da agenda
// (registrarEmailIS, com o conteúdo — aba Emails da Ficha).
import type { Firestore } from 'firebase-admin/firestore';
import { FieldValue } from 'firebase-admin/firestore';
import { ErroContaGoogle } from '../google/contaGoogle';
import { enviarEmail } from '../google/impressao';
import { htmlParaPdf } from '../documentos/gerarPdf';
import { SCRIPT_PAGINACAO_ANEXO_AGENDA_IS } from './paginacaoAnexoAgendaIS';
import { renderizarTemplate, type DadosTemplate } from './template';
import { TEMPLATE_AGENDA_IS } from './templateAgendaIS';
import { TEMPLATE_ANEXO_AGENDA_IS } from './templateAnexoAgendaIS';
import { FONTE_MONTSERRAT_DATA_URI, LOGO_MARINHA_DATA_URI } from './recursosAnexo';
import { CONFIG_EMAIL_RESULTADO } from './resultadoIS';
import { registrarEmailIS, registrarUsoServidor } from './registroEmailsIS';
import { assinaturaSupervisor, assinaturaTexto, destinatariosFixos, juntarEmails, type DadosAssinatura } from './comum';
import {
  assuntoAgendaIS, caminhoPdfAgendaIS, dataBrDeIso, dataIsoValida, dataTituloDeIso, decidirEnvioAutomatico, destinatariosAgendaIS,
  hojeEmRecife, horaDe, nomesMedicosDaAgenda, type UsuarioParaEmail,
} from '../../utils/emailAgendaIS';

const APP_URL = (process.env.APP_URL || 'https://mauriston.github.io/DoencasEPareceresJRS/').replace(/\/?$/, '/');

export const CONFIG_EMAIL_AGENDA = {
  nomeRemetente: 'JRS/HNRe',
  vocativo: 'Prezados Militares da JRS,',
  fecho: 'ATT/RPT,',
  appImagemUrl: process.env.EMAIL_APP_IMAGEM_URL || `${APP_URL}email/brasao-hnre-app.png`,
};

const COL_REGISTRO = 'emailsAgendaIS';

/** Mínimo do bucket do Storage (firebase-admin) usado aqui. */
export interface BucketPdf { file(caminho: string): { save(dados: Buffer, opcoes: Record<string, unknown>): Promise<unknown> } }

/** `nome`: "POSTO NIP NOME" (anexo em PDF); `nome_completo`: só o nome (corpo do e-mail). */
export interface ItemAgenda { hora: string; nome: string; nome_completo: string; om: string; numero_is: string; finalidade: string; medico: string }

/** "2SG-HN 09.0169.88 EVERTON DA COSTA BRAGA" → "EVERTON DA COSTA BRAGA" (sem posto/quadro e NIP). */
export const nomeSemPostoNip = (inspecionado: string): string => {
  const t = String(inspecionado || '').trim();
  return t.replace(/^.*?\d{2}\.\d{4}\.\d{2}\s*/, '') || t;
};
export interface ItemConcurso { concurso: string; matricula: string; candidato: string }
export interface AgendaDoDia {
  data: string; agendamentos: ItemAgenda[]; concursos: ItemConcurso[];
  /** Ids das IS da agenda (histórico de e-mails de cada IS e aba Emails da Ficha). */
  isIds?: string[];
}

const maiusculas = (t: unknown) => String(t ?? '').trim().toLocaleUpperCase('pt-BR');

// ---------------------------------------------------------------- Dados

/** IS com entrevista na data (menos as canceladas), por hora, e candidatos de concurso (Em andamento / Em breve) agendados nela. */
export const coletarAgenda = async (db: Firestore, data: string): Promise<AgendaDoDia> => {
  const snap = await db.collection('inspecoes').where('dataEntrevista', '>=', `${data}T00:00`).where('dataEntrevista', '<=', `${data}T23:59`).get();
  const lista = snap.docs.map(d => ({ ...d.data(), _id: d.id }) as Record<string, any>).filter(i => i.status !== 'cancelada')
    .sort((a, b) => String(a.dataEntrevista).localeCompare(String(b.dataEntrevista)) || Number(a.is) - Number(b.is));

  const ids = [...new Set(lista.map(i => String(i.inspecionadoId || '')).filter(Boolean))];
  const oms = new Map<string, string>();
  const nomes = new Map<string, string>();
  if (ids.length) {
    const docs = await db.getAll(...ids.map(id => db.collection('militares').doc(id)));
    docs.forEach(d => { if (d.exists) { oms.set(d.id, String(d.data()?.om || '')); nomes.set(d.id, String(d.data()?.nome || '')); } });
  }
  const agendamentos: ItemAgenda[] = lista.map(i => ({
    hora: horaDe(i.dataEntrevista),
    nome: maiusculas(i.inspecionado),
    nome_completo: maiusculas(nomes.get(String(i.inspecionadoId || '')) || nomeSemPostoNip(i.inspecionado)),
    om: oms.get(String(i.inspecionadoId || '')) || '—',
    numero_is: String(i.is ?? ''),
    finalidade: String(i.finalidade || ''),
    medico: maiusculas(nomesMedicosDaAgenda(i)) || '—',
  }));

  const concursosSnap = await db.collection('concursos').get();
  const ativos = concursosSnap.docs.filter(d => ['em_andamento', 'em_breve'].includes(String(d.data().status || 'em_breve')));
  const concursos: ItemConcurso[] = [];
  for (const c of ativos) {
    const cand = await c.ref.collection('candidatos').where('dataAgendamento', '==', data).get();
    cand.docs.forEach(d => concursos.push({ concurso: String(c.data().nome || ''), matricula: d.id, candidato: maiusculas(d.data().nome) }));
  }
  concursos.sort((a, b) => a.concurso.localeCompare(b.concurso, 'pt-BR') || a.candidato.localeCompare(b.candidato, 'pt-BR'));
  return { data, agendamentos, concursos, isIds: lista.map(i => String(i._id)) };
};

// ---------------------------------------------------------------- Montagem

const dadosComuns = (a: AgendaDoDia): DadosTemplate => ({
  data_extenso: dataBrDeIso(a.data),
  data_titulo: dataTituloDeIso(a.data),
  tem_is: a.agendamentos.length > 0,
  agendamentos: a.agendamentos as unknown as Record<string, unknown>[],
  tem_concursos: a.concursos.length > 0,
  concursos: a.concursos as unknown as Record<string, unknown>[],
});

/** Assunto, HTML (sem JavaScript), texto simples e HTML do anexo. Exportada para os testes. */
export const montarEmailAgenda = (a: AgendaDoDia, assinatura: DadosAssinatura = assinaturaSupervisor()) => {
  const c = CONFIG_EMAIL_RESULTADO;
  const html = renderizarTemplate(TEMPLATE_AGENDA_IS, {
    ...dadosComuns(a),
    vocativo: CONFIG_EMAIL_AGENDA.vocativo,
    fecho: CONFIG_EMAIL_AGENDA.fecho,
    ...assinatura,
    banner_url: c.bannerUrl, logo_rodape_url: c.logoRodapeUrl, app_imagem_url: CONFIG_EMAIL_AGENDA.appImagemUrl,
  });
  const htmlAnexo = renderizarTemplate(TEMPLATE_ANEXO_AGENDA_IS, { ...dadosComuns(a), fonte_montserrat: FONTE_MONTSERRAT_DATA_URI, logo_rodape: LOGO_MARINHA_DATA_URI });
  const texto = [
    CONFIG_EMAIL_AGENDA.vocativo, '',
    ...(a.agendamentos.length
      ? [`INF as Inspeções de Saúde agendadas para ${dataBrDeIso(a.data)}, conforme relação abaixo:`, '',
        `INSPEÇÕES DE SAÚDE · ${dataTituloDeIso(a.data)}`,
        ...a.agendamentos.map(i => `${i.hora} · ${i.nome_completo} (${i.om} · ${i.numero_is}) · ${i.finalidade} · ${i.medico}`)]
      : [`INF que não há Inspeções de Saúde agendadas para ${dataBrDeIso(a.data)}.${a.concursos.length ? ' Seguem abaixo as Inspeções de Saúde de concursos agendadas para a data:' : ''}`]),
    ...(a.concursos.length ? ['', 'INSPEÇÕES DE SAÚDE DE CONCURSOS', ...a.concursos.map(k => `${k.concurso} · ${k.matricula} · ${k.candidato}`)] : []),
    '', `App JRS/HNRe: ${APP_URL}`, '',
    assinaturaTexto(assinatura, CONFIG_EMAIL_AGENDA.fecho), '',
    'Hospital Naval de Recife - Junta Regular de Saúde',
    `(81) 3036-9073 / ${c.emailJrs}`,
    'Avenida Cruz Cabugá 1200, Santo Amaro, Recife/PE',
  ].join('\n');
  return { assunto: assuntoAgendaIS(a.data), html, texto, htmlAnexo };
};

// ---------------------------------------------------------------- Envio

export interface ResultadoEnvioAgenda { data: string; para: string[]; cc: string[]; totalIS: number; totalConcursos: number; pdfCaminho: string; reenvio: boolean }

/** Monta, gera o PDF (Storage, sem duplicar), envia e registra o e-mail da agenda de `data`. */
export const enviarAgendaIS = async (db: Firestore, bucket: BucketPdf, data: string, quem: { uid: string; automatico: boolean }): Promise<ResultadoEnvioAgenda> => {
  if (!dataIsoValida(data)) throw new ErroContaGoogle('falha', 'Data inválida (use AAAA-MM-DD).');
  const agenda = await coletarAgenda(db, data);
  const usuarios = (await db.collection('usuarios').get()).docs.map(d => d.data() as UsuarioParaEmail);
  // Fixos (config/emails, editáveis em Configurações) + dinâmicos (médicos e Gmail da equipe).
  const fixos = await destinatariosFixos(db, 'agendaIS');
  const dinamicos = destinatariosAgendaIS(usuarios, '');
  const para = juntarEmails([fixos.para, dinamicos.para]);
  const cc = juntarEmails([fixos.cc, dinamicos.cc], para);
  const cco = juntarEmails([fixos.cco], [...para, ...cc]);
  // E-mail interno da junta: assinaturas fixas do Supervisor e do Presidente (config/emails), manual ou automático.
  const { assunto, html, texto, htmlAnexo } = montarEmailAgenda(agenda, assinaturaSupervisor(fixos.config));

  // Sem IS nem candidatos de concurso, o e-mail sai só com o aviso no corpo, sem anexo (o PDF ficaria vazio).
  const temAnexo = agenda.agendamentos.length > 0 || agenda.concursos.length > 0;
  const pdf = temAnexo ? await htmlParaPdf(htmlAnexo, { script: SCRIPT_PAGINACAO_ANEXO_AGENDA_IS }) : null;
  const pdfCaminho = temAnexo ? caminhoPdfAgendaIS(data) : '';
  // Mesmo caminho a cada envio da data: o reenvio substitui o PDF, não cria outro.
  if (pdf) await bucket.file(pdfCaminho).save(pdf, { contentType: 'application/pdf', resumable: false, metadata: { cacheControl: 'private, no-store' } });

  await enviarEmail(db, {
    para: para.join(', '), cc: cc.length ? cc.join(', ') : undefined, cco: cco.length ? cco.join(', ') : undefined, responderPara: fixos.responderPara,
    assunto, html, texto, nomeRemetente: CONFIG_EMAIL_AGENDA.nomeRemetente,
    anexo: pdf ? { nome: `IS_AGENDADAS_${dataBrDeIso(data).replace(/\//g, '-')}.pdf`, bytes: pdf } : undefined,
  });

  const ref = db.collection(COL_REGISTRO).doc(data);
  const reenvio = (await ref.get()).exists;
  await ref.set({
    data, pdfCaminho, para, cc, totalIS: agenda.agendamentos.length, totalConcursos: agenda.concursos.length,
    ultimoEnvioEm: FieldValue.serverTimestamp(), ultimoEnvioPor: quem.uid, envios: FieldValue.increment(1),
    ...(quem.automatico ? { envioAutomaticoEm: FieldValue.serverTimestamp() } : {}),
  }, { merge: true });
  // Contagem no uso do app: uma por envio (não por IS).
  await registrarUsoServidor(db, quem.automatico ? 'agendador' : quem.uid, { email: 'agendaIS' });
  // Histórico de cada IS da agenda (e aba Emails da Ficha), com o conteúdo gravado uma vez; sem nova contagem.
  if (agenda.isIds?.length) {
    await registrarEmailIS(db, agenda.isIds, quem.automatico ? 'agendador' : quem.uid, {
      tipo: 'agendaIS', assunto, para, cc, html, texto, ...(pdf ? { anexo: `IS_AGENDADAS_${dataBrDeIso(data).replace(/\//g, '-')}.pdf` } : {}),
    }, { contarUso: false });
  }
  return { data, para, cc, totalIS: agenda.agendamentos.length, totalConcursos: agenda.concursos.length, pdfCaminho, reenvio };
};

/**
 * Envio automático (Cloud Scheduler, 18h em Recife): agenda de amanhã, de domingo a quinta, fora da véspera de
 * feriado e uma vez por data (uma nova tentativa do agendador não repete o e-mail).
 */
export const envioAutomaticoAgendaIS = async (db: Firestore, bucket: BucketPdf, agora: Date = new Date()) => {
  const decisao = decidirEnvioAutomatico(hojeEmRecife(agora));
  if (decisao.enviar === false) return { enviado: false, data: decisao.data, motivo: decisao.motivo };
  const registro = await db.collection(COL_REGISTRO).doc(decisao.data).get();
  if (registro.exists && registro.data()?.envioAutomaticoEm) return { enviado: false, data: decisao.data, motivo: 'O e-mail automático desta data já foi enviado.' };
  const r = await enviarAgendaIS(db, bucket, decisao.data, { uid: 'agendador', automatico: true });
  return { enviado: true, ...r };
};
