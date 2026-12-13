// Ficheiro: services/escalaPdf.ts
// PDFs mensais da escala do SPA (supervisão e escala geral dos médicos):
//  - leitura: primeiro determinística (texto posicionado do pdf.js → utils/escalaPdf.ts); se o PDF não tiver
//    texto (escaneado) ou vier incompleto (menos dias que o mês), a IA (Gemini, services/geminiAI.ts) lê o PDF;
//  - arquivamento: o PDF original vai para o Storage (escalas/AAAA-MM/{supervisao|spa}.pdf) e a referência é
//    mesclada em escalaSpaMeses/AAAA-MM (pdfs.{tipo}), para o botão "Baixar escala (PDF)";
//  - download: junta os PDFs do mês (supervisão primeiro, depois a escala geral) com o pdf-lib.
// Regras: storage.rules (escalas/) e firestore.rules (escalaSpaMeses); só o Admin grava, todos os usuários leem.
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { getFirestore, doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { app } from './firebaseAuth';
import { urlExibivel } from './arquivosStorage';
import { gerarComGemini, lerJsonIA, arquivoParaBase64IA } from './geminiAI';
import type { EscalaDia } from './firestoreEscala';
import {
  lerItensEscala, formatarNomeEscala, validarEscalaPdf, diasNoMes,
  type ItemTextoPdf, type ResultadoPdfEscala, type TipoEscalaPdf,
} from '../utils/escalaPdf';

const db = getFirestore(app);
const COL_MESES = 'escalaSpaMeses';
const NOME_ARQUIVO: Record<TipoEscalaPdf, string> = { supervisao: 'supervisao.pdf', spa: 'spa.pdf' };
/** Maior PDF aceito (storage.rules limita escalas/ a 10 MB). */
export const MAX_PDF_ESCALA = 10 * 1024 * 1024;

export interface PdfEscalaMes { caminho: string; nome: string; enviadoEm?: unknown }
export type PdfsEscalaMes = Partial<Record<TipoEscalaPdf, PdfEscalaMes>>;

// ---------------------------------------------------------------- leitura do PDF

type PdfjsDoc = { numPages: number; getPage: (n: number) => Promise<{ getTextContent: () => Promise<{ items: { str?: string; width?: number; transform?: number[] }[] }> }>; destroy: () => Promise<void> };
type Pdfjs = { getDocument: (o: { data: Uint8Array }) => { promise: Promise<PdfjsDoc> } };
let pdfjsPromise: Promise<Pdfjs> | null = null;
const carregarPdfjs = () => {
  if (!pdfjsPromise) {
    // build "legacy" + worker por URL, como em components/ficha/guias/PaginasPdf.tsx
    pdfjsPromise = Promise.all([
      import('pdfjs-dist/legacy/build/pdf.mjs'),
      import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
    ]).then(([pdfjs, worker]) => {
      pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
      return pdfjs as unknown as Pdfjs;
    }).catch(e => { pdfjsPromise = null; throw e; });
  }
  return pdfjsPromise;
};

/** Itens de texto posicionados da 1ª página do PDF (as escalas têm uma página); [] se o PDF não tiver texto. */
export const extrairTextoPdf = async (file: Blob): Promise<ItemTextoPdf[]> => {
  const pdfjs = await carregarPdfjs();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  try {
    const pagina = await doc.getPage(1);
    const tc = await pagina.getTextContent();
    return tc.items.filter(i => typeof i.str === 'string' && i.transform)
      .map(i => ({ str: i.str as string, x: Math.round(i.transform![4] * 10) / 10, y: Math.round(i.transform![5] * 10) / 10, w: i.width }));
  } finally { void doc.destroy(); }
};

const promptIA = (mes: string | null, tipo: TipoEscalaPdf | null) => `Você lê a escala mensal de médicos do SPA do Hospital Naval de Recife em PDF${tipo === 'supervisao' ? ' (supervisão médica: calendário com "SVÇ:" e "Retém" em cada dia)' : tipo === 'spa' ? ' (escala geral: uma linha por dia, com SPA DIA x2, SPA NOITE x2, RETÉM DIA e RETÉM NOITE)' : ''}.
Responda SOMENTE com JSON, sem texto extra, no formato:
{"mes":"AAAA-MM","tipo":"supervisao"|"spa","dias":[{"data":"AAAA-MM-DD","supervisor":"","retemSupervisao":"","dia":["",""],"noite":["",""],"retemDia":"","retemNoite":""}]}
Regras:
- Use "tipo":"supervisao" para a escala de supervisão (preencha só supervisor e retemSupervisao) e "spa" para a escala geral (preencha só dia, noite, retemDia e retemNoite). Omita os campos vazios.
- Copie os nomes EXATAMENTE como impressos (posto, parênteses, acentos), sem corrigir nem completar.
- Ignore as células de outros meses (a grade do calendário completa as semanas com datas do mês anterior e do seguinte) e o bloco de assinaturas.
- Nunca invente nomes nem datas: célula ilegível ou em branco fica de fora.${mes ? `\n- O mês da escala é ${mes}.` : ''}`;

interface RespostaJsonIA { mes?: string; tipo?: string; dias?: Partial<EscalaDia>[] }

const lerComIA = async (file: Blob, mesDica: string | null, tipoDica: TipoEscalaPdf | null): Promise<ResultadoPdfEscala> => {
  const r = await gerarComGemini({
    instrucoes: promptIA(mesDica, tipoDica),
    arquivos: [{ base64: await arquivoParaBase64IA(file), mimeType: 'application/pdf' }],
    json: true, temperature: 0, maxOutputTokens: 8192, contexto: 'escala do SPA (PDF)',
  });
  const j = lerJsonIA<RespostaJsonIA>(r, 'A IA não conseguiu ler a escala do PDF.');
  const tipo: TipoEscalaPdf | null = tipoDica ?? (j.tipo === 'supervisao' || j.tipo === 'spa' ? j.tipo : null);
  const mes = /^\d{4}-\d{2}$/.test(j.mes ?? '') ? j.mes! : mesDica;
  if (!tipo || !mes) throw new Error('A IA não identificou o tipo ou o mês da escala.');
  const f = (v: unknown) => (typeof v === 'string' ? formatarNomeEscala(v) : '');
  const lista = (v: unknown) => (Array.isArray(v) ? v.map(f).filter(Boolean) : []);
  const dias: EscalaDia[] = (j.dias ?? []).filter(d => typeof d.data === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.data) && d.data.startsWith(`${mes}-`)).map(d => {
    const base: EscalaDia = { data: d.data! };
    if (tipo === 'supervisao') {
      if (f(d.supervisor)) base.supervisor = f(d.supervisor);
      if (f(d.retemSupervisao)) base.retemSupervisao = f(d.retemSupervisao);
    } else {
      if (lista(d.dia).length) base.dia = lista(d.dia);
      if (lista(d.noite).length) base.noite = lista(d.noite);
      if (f(d.retemDia)) base.retemDia = f(d.retemDia);
      if (f(d.retemNoite)) base.retemNoite = f(d.retemNoite);
    }
    return base;
  }).filter(d => Object.keys(d).length > 1).sort((a, b) => a.data.localeCompare(b.data));
  return { tipo, mes, dias, avisos: validarEscalaPdf({ mes, dias }), origem: 'ia' };
};

/**
 * Lê o PDF da escala: determinístico primeiro; a IA entra quando não há texto ou há menos dias que o mês.
 * Se a IA também falhar, mantém o resultado determinístico (com avisos); sem nenhum, lança erro.
 */
export const lerEscalaPdf = async (file: File): Promise<ResultadoPdfEscala> => {
  let itens: ItemTextoPdf[] = [];
  try { itens = await extrairTextoPdf(file); } catch { /* PDF ilegível pelo pdf.js: tenta a IA */ }
  const det = itens.length ? lerItensEscala(itens) : null;
  if (det && det.dias.length >= diasNoMes(det.mes)) return det;
  try {
    const ia = await lerComIA(file, det?.mes ?? null, det?.tipo ?? null);
    // Une com o que o texto leu (a IA completa o que faltou); o determinístico prevalece nos dias que leu.
    if (det && det.dias.length) {
      const porData = new Map(ia.dias.map(d => [d.data, d]));
      det.dias.forEach(d => porData.set(d.data, d));
      const dias = [...porData.values()].sort((a, b) => a.data.localeCompare(b.data));
      return { ...ia, dias, avisos: validarEscalaPdf({ mes: ia.mes, dias }) };
    }
    return ia;
  } catch (e) {
    if (det) return { ...det, avisos: [...det.avisos, 'A IA não pôde completar a leitura.'] };
    throw new Error((e as Error)?.message || (itens.length ? 'Não reconheci a escala neste PDF.' : 'Não foi possível ler o PDF.'));
  }
};

// ---------------------------------------------------------------- Storage + Firestore

/** Envia o PDF ao Storage (escalas/AAAA-MM/{tipo}.pdf) e registra em escalaSpaMeses/AAAA-MM (só Admin). */
export const enviarPdfEscala = async (mes: string, tipo: TipoEscalaPdf, file: File): Promise<void> => {
  if (file.size > MAX_PDF_ESCALA) throw new Error('O PDF passa de 10 MB.');
  const caminho = `escalas/${mes}/${NOME_ARQUIVO[tipo]}`;
  await uploadBytes(ref(getStorage(app), caminho), file, { contentType: 'application/pdf' });
  await setDoc(doc(db, COL_MESES, mes), { pdfs: { [tipo]: { caminho, nome: file.name, enviadoEm: serverTimestamp() } } }, { merge: true });
};

/** PDFs arquivados do mês (AAAA-MM); {} se não houver. */
export const urlsPdfsEscala = async (mes: string): Promise<PdfsEscalaMes> => {
  const s = await getDoc(doc(db, COL_MESES, mes));
  return (s.exists() ? (s.data().pdfs as PdfsEscalaMes) : null) ?? {};
};

const baixarBytes = async (caminho: string): Promise<ArrayBuffer> => {
  const url = await getDownloadURL(ref(getStorage(app), caminho));
  // pelo servidor do app (blob:), pois o Storage direto pode ser bloqueado por rede/CORS; sem repasse, tenta direto
  const r = await fetch(await urlExibivel(url));
  if (!r.ok) throw new Error('Não foi possível baixar o PDF da escala.');
  return r.arrayBuffer();
};

/** Junta os PDFs do mês (supervisão e depois escala geral) e baixa ESCALA_AAAA-MM.pdf. */
export const baixarEscalaMesclada = async (mes: string): Promise<void> => {
  const pdfs = await urlsPdfsEscala(mes);
  const tipos = (['supervisao', 'spa'] as TipoEscalaPdf[]).filter(t => pdfs[t]?.caminho);
  if (!tipos.length) throw new Error('Esta escala não tem PDF arquivado.');
  const { PDFDocument } = await import('pdf-lib');
  const saida = await PDFDocument.create();
  for (const t of tipos) {
    const origem = await PDFDocument.load(await baixarBytes(pdfs[t]!.caminho));
    (await saida.copyPages(origem, origem.getPageIndices())).forEach(p => saida.addPage(p));
  }
  const bytes = await saida.save();
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
  const a = document.createElement('a');
  a.href = url; a.download = `ESCALA_${mes}.pdf`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
};
