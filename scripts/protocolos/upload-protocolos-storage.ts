// Script de carga ÚNICA, reutilizável: envia ao Firebase Storage (projeto jrs-app-web) o PDF
// integral dos Protocolos Clínico-Assistenciais do HNRe, salvando-o em
//   protocolos-hnre/protocolos-clinicos-hnre-2025.pdf
// caminho lido pelo app em services/firebaseStorageNormas.ts (PROTOCOLOS_HNRE_PDF_PATH) e
// usado pelo botão "Download" da página Protocolos Clínicos.
//
// Uso: npx tsx scripts/protocolos/upload-protocolos-storage.ts <caminho-do-pdf>
//
// Usa o Admin SDK com a service account já disponível na sessão
// (GOOGLE_APPLICATION_CREDENTIALS), então ignora storage.rules.
import fs from 'fs';
import { initializeApp, cert } from 'firebase-admin/app';
import { getStorage } from 'firebase-admin/storage';

const DESTINO = 'protocolos-hnre/protocolos-clinicos-hnre-2025.pdf';

const origem = process.argv[2];
if (!origem || !fs.existsSync(origem)) {
  console.error('Informe o caminho do PDF dos Protocolos Clínicos.');
  process.exit(1);
}

const serviceAccount = JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS!, 'utf8'));
initializeApp({ credential: cert(serviceAccount), storageBucket: 'jrs-app-web.firebasestorage.app' });

(async () => {
  await getStorage().bucket().upload(origem, {
    destination: DESTINO,
    metadata: { contentType: 'application/pdf' },
  });
  console.log(`OK ${origem} -> ${DESTINO}`);
})().catch(e => { console.error(e); process.exit(1); });
