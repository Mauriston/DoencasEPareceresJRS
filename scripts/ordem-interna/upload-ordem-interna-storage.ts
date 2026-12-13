// Script de carga ÚNICA, reutilizável: envia ao Firebase Storage (projeto jrs-app-web) os PDFs
// assinados da Ordem Interna da JRS, dos três POP JRS/HNRe e do Regimento Interno do HNRe,
// salvando-os em
//   ordem-interna/ordem-interna-hnre-02-05d.pdf
//   ordem-interna/pop-jrs-hnre-01-2026.pdf
//   ordem-interna/pop-jrs-hnre-02-2026.pdf
//   ordem-interna/pop-jrs-hnre-03-2026.pdf
//   ordem-interna/regimento-interno-hnre-107-2025.pdf  (referência A da Ordem Interna)
// caminhos lidos pelo app em services/firebaseStorageNormas.ts (ORDEM_INTERNA_PDF_PATH,
// popJrsPdfPath e REGIMENTO_INTERNO_PDF_PATH) e usados pelo botão "Download" de cada
// subpágina e pelo link da referência A.
//
// Uso: npx tsx scripts/ordem-interna/upload-ordem-interna-storage.ts <pasta-com-os-pdfs>
// A pasta deve conter os 5 arquivos com os nomes de DESTINO abaixo (sem o prefixo).
//
// Usa o Admin SDK com a service account já disponível na sessão
// (GOOGLE_APPLICATION_CREDENTIALS), então ignora storage.rules.
import fs from 'fs';
import path from 'path';
import { initializeApp, cert } from 'firebase-admin/app';
import { getStorage } from 'firebase-admin/storage';

const ARQUIVOS = [
  'ordem-interna-hnre-02-05d.pdf',
  'pop-jrs-hnre-01-2026.pdf',
  'pop-jrs-hnre-02-2026.pdf',
  'pop-jrs-hnre-03-2026.pdf',
  'regimento-interno-hnre-107-2025.pdf',
];

const pasta = process.argv[2];
if (!pasta || !fs.existsSync(pasta)) {
  console.error('Informe a pasta com os PDFs da Ordem Interna e dos POP.');
  process.exit(1);
}

const serviceAccount = JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS!, 'utf8'));
initializeApp({ credential: cert(serviceAccount), storageBucket: 'jrs-app-web.firebasestorage.app' });

(async () => {
  for (const nome of ARQUIVOS) {
    const origem = path.join(pasta, nome);
    if (!fs.existsSync(origem)) {
      console.error(`FALTA ${origem}`);
      process.exit(1);
    }
    const destino = `ordem-interna/${nome}`;
    await getStorage().bucket().upload(origem, {
      destination: destino,
      metadata: { contentType: 'application/pdf' },
    });
    console.log(`OK ${origem} -> ${destino}`);
  }
})().catch(e => { console.error(e); process.exit(1); });
