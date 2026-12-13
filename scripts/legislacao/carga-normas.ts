// Carga das 8 normas novas da página Legislação (DGPM-308, DGPM-401, Portaria GM-MD 4.569/2026,
// Res. CFM 2.217/2018 e 2.473/2026, MaTDoc, SGM-105 REV 6, RDM).
//
// Uso: npx tsx scripts/legislacao/carga-normas.ts <pasta-dos-pdfs> [--dry-run]
//
// Para cada norma: envia o PDF a `legislacao/<id>.pdf` (Storage, application/pdf) e cria o
// documento `legislacao/<id>` no Firestore (ordem, legislacao, titulo, providencias, imageUrl,
// pdfPath). NUNCA sobrescreve um documento existente (o id já existir = pulado) e não
// regrava um PDF já enviado. Falha, sem gravar nada, se faltar algum PDF na pasta.
// `--dry-run` só lê (Firestore) e lista o que seria feito: não grava no Storage nem no Firestore.
//
// Admin SDK com a service account de GOOGLE_APPLICATION_CREDENTIALS (ignora as regras).
import fs from 'node:fs';
import path from 'node:path';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';

export interface NormaCarga {
  id: string;
  legislacao: string;
  titulo: string;
  providencias: string;
  /** Prefixo do nome do PDF na pasta de origem (sem acento/caixa; casa por `startsWith`). */
  arquivo: string;
  /** Doc existente de onde reaproveitar o imageUrl. */
  imagemDe: string;
}

// Ordem da tabela = ordem de cadastro (ordem final = maior ordem existente + 1, +2…).
export const NORMAS: NormaCarga[] = [
  {
    id: 'dgpm-308-rev4', legislacao: 'DGPM-308 REV 4',
    titulo: 'Normas para Prestação do Serviço Militar pelos Militares da Reserva da Marinha',
    providencias: 'Normas para a prestação do serviço militar pelos militares da Reserva da Marinha (DGPM-308, 4ª Revisão).',
    arquivo: 'DGPM-308-REV4', imagemDe: 'dgpm-310-rev5',
  },
  {
    id: 'dgpm-401-rev4-mod3', legislacao: 'DGPM-401 REV 4 MOD 3',
    titulo: 'Normas para Assistência Médico-Hospitalar',
    providencias: 'Normas para a Assistência Médico-Hospitalar na Marinha (DGPM-401, 4ª Revisão, Modificação 3).',
    arquivo: 'DGPM-401-REV4-MOD3', imagemDe: 'dgpm-310-rev5',
  },
  {
    id: 'portaria-gm-md-4569-2026', legislacao: 'PORTARIA GM-MD nº 4.569/2026',
    titulo: 'Instruções Gerais para a Inspeção de Saúde de Convocados nas Forças Armadas (IGISC)',
    providencias: 'Aprova as Instruções Gerais para a Inspeção de Saúde de Convocados nas Forças Armadas (IGISC).',
    arquivo: 'PORTARIA GM-MD N° 4.569', imagemDe: 'portaria-gm-md-3551-2021',
  },
  {
    id: 'res-cfm-2217-2018', legislacao: 'RESOLUÇÃO CFM nº 2.217/2018',
    titulo: 'Código de Ética Médica',
    providencias: 'Aprova o Código de Ética Médica.',
    arquivo: 'RES_CFM_2217_2018', imagemDe: 'res-cfm-2430-2025',
  },
  {
    id: 'res-cfm-2473-2026', legislacao: 'RESOLUÇÃO CFM nº 2.473/2026',
    titulo: 'Comissões de Ética Médica dos estabelecimentos de saúde',
    providencias: 'Dispõe sobre as Comissões de Ética Médica dos estabelecimentos de saúde.',
    arquivo: 'RES_CFM_2473_2026', imagemDe: 'res-cfm-2430-2025',
  },
  {
    id: 'matdoc', legislacao: 'MaTDoc',
    titulo: 'Manual Técnico de Produção de Documentos da MB',
    providencias: 'Manual Técnico de Produção de Documentos da Marinha do Brasil (MaTDoc).',
    arquivo: 'MaTDoc', imagemDe: 'dgpm-310-rev5',
  },
  {
    id: 'sgm-105-rev6', legislacao: 'SGM-105 REV 6 (NODAM)',
    titulo: 'Normas sobre Documentação Administrativa e Arquivamento na Marinha',
    providencias: 'Normas sobre Documentação Administrativa e Arquivamento na Marinha (SGM-105, 6ª Revisão).',
    arquivo: 'SGM-105-REV5-2021', imagemDe: 'dgpm-310-rev5',
  },
  {
    id: 'nordinavnatal-90-03', legislacao: 'NORDINAVNATAL nº 90-03',
    titulo: 'Controle e acompanhamento de militares do Serviço Militar Temporário agregados ou encostados',
    providencias: 'Procedimentos para o controle e acompanhamento de Militares do Serviço Militar Temporário na condição de agregados ou encostados e dos que completarem sessenta dias de LTSP (Comando do 3º Distrito Naval, 28/09/2026).',
    arquivo: 'NORDINAVNATAL', imagemDe: 'dgpm-310-rev5',
  },
  {
    id: 'rdm', legislacao: 'RDM',
    titulo: 'Regulamento Disciplinar para a Marinha (Decreto nº 88.545/1983)',
    providencias: 'Aprova o Regulamento Disciplinar para a Marinha (Decreto nº 88.545/1983).',
    arquivo: 'RDM_REGULAMENTO-DISCIPLINAR-MB', imagemDe: 'dgpm-310-rev5',
  },
];

const normalizar = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();

/** PDF da norma na pasta: nome começando pelo prefixo (sem acento/caixa) e extensão .pdf. */
export const acharPdf = (pasta: string, arquivo: string): string | null => {
  const alvo = normalizar(arquivo);
  const nome = fs.readdirSync(pasta).find(f => /\.pdf$/i.test(f) && normalizar(f).startsWith(alvo));
  return nome ? path.join(pasta, nome) : null;
};

const main = async () => {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const pasta = args.find(a => !a.startsWith('--'));
  if (!pasta || !fs.existsSync(pasta)) {
    console.error('Uso: npx tsx scripts/legislacao/carga-normas.ts <pasta-dos-pdfs> [--dry-run]');
    process.exit(1);
  }

  const pdfs = new Map<string, string>();
  const faltando: string[] = [];
  for (const n of NORMAS) {
    const p = acharPdf(pasta, n.arquivo);
    if (p) pdfs.set(n.id, p); else faltando.push(`${n.id} (${n.arquivo}*.pdf)`);
  }
  const serviceAccount = JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS!, 'utf8'));
  initializeApp({ credential: cert(serviceAccount), storageBucket: 'jrs-app-web.firebasestorage.app' });
  const db = getFirestore();
  const bucket = getStorage().bucket();

  const existentes = await db.collection('legislacao').get();
  const porId = new Map(existentes.docs.map(d => [d.id, d.data()]));
  let proxima = Math.max(0, ...existentes.docs.map(d => Number(d.data().ordem) || 0)) + 1;

  // PDF ausente na pasta só é aceito para norma já cadastrada (Firestore e Storage): nada é gravado antes desta checagem.
  const pendentes: string[] = [];
  for (const n of NORMAS) {
    if (pdfs.has(n.id)) continue;
    const [noStorage] = await bucket.file(`legislacao/${n.id}.pdf`).exists();
    if (!(porId.has(n.id) && noStorage)) pendentes.push(`${n.id} (${n.arquivo}*.pdf)`);
  }
  if (pendentes.length) {
    console.error(`PDFs ausentes em ${pasta}:\n  - ${pendentes.join('\n  - ')}`);
    process.exit(1);
  }

  console.log(dryRun ? '== DRY-RUN: nada será gravado ==' : '== CARGA ==');
  for (const n of NORMAS) {
    const origem = pdfs.get(n.id);
    if (!origem) { console.log(`- ${n.id} já cadastrada (PDF não informado; pula)`); continue; }
    const destino = `legislacao/${n.id}.pdf`;
    const mb = (fs.statSync(origem).size / 1048576).toFixed(1);
    const [jaNoStorage] = await bucket.file(destino).exists();
    const jaNoFirestore = porId.has(n.id);
    const imageUrl = String(porId.get(n.imagemDe)?.imageUrl ?? '');
    if (!imageUrl) console.warn(`  ! ${n.id}: sem imageUrl em "${n.imagemDe}" (doc inexistente?)`);

    const ordem = jaNoFirestore ? Number(porId.get(n.id)!.ordem) : proxima++;
    console.log(`- ${n.id} [${mb} MB] storage:${jaNoStorage ? 'já existe (pula)' : 'enviar'} firestore:${jaNoFirestore ? 'já existe (pula)' : `criar ordem=${ordem}`}`);
    if (dryRun) continue;
    if (!jaNoFirestore && !imageUrl) throw new Error(`Sem imageUrl para ${n.id}: abortando antes de qualquer envio.`);

    if (!jaNoStorage) {
      await bucket.upload(origem, { destination: destino, metadata: { contentType: 'application/pdf' } });
    }
    if (!jaNoFirestore) {
      if (!imageUrl) throw new Error(`Sem imageUrl para ${n.id}: abortando antes de criar o documento.`);
      await db.collection('legislacao').doc(n.id).create({
        ordem, legislacao: n.legislacao, titulo: n.titulo, providencias: n.providencias, imageUrl, pdfPath: destino,
      });
    }
  }
  console.log('Concluído.');
};

// Só executa quando chamado direto (o teste importa NORMAS sem disparar a carga).
if (process.argv[1] && /carga-normas\.ts$/.test(process.argv[1])) {
  main().catch(e => { console.error(e); process.exit(1); });
}
