// Ficheiro: services/firebaseStorageNormas.ts
// URL de download dos PDFs das normas salvos no Firebase Storage, enviados
// pelos scripts scripts/upload-dgpm406-*.ts:
//   dgpm406/capitulos/capitulo-NN.pdf
//   dgpm406/anexos/anexo-<letra>.pdf
//   dgpm406/portaria-gm-md-3551-2021.pdf
//   dgpm406/dgpm-406-9rev.pdf (norma na íntegra)
//   protocolos-hnre/protocolos-clinicos-hnre-2025.pdf (scripts/protocolos/upload-protocolos-storage.ts)
//   ordem-interna/ordem-interna-hnre-02-05d.pdf, ordem-interna/pop-jrs-hnre-0N-2026.pdf e
//   ordem-interna/regimento-interno-hnre-107-2025.pdf
//     (scripts/ordem-interna/upload-ordem-interna-storage.ts)
// Retorna null quando o arquivo ainda não está no Storage.
import { getStorage, ref, getDownloadURL } from 'firebase/storage';
import { app } from './firebaseAuth';

const cache = new Map<string, string | null>();

export const getStoragePdfUrl = async (caminho: string): Promise<string | null> => {
  if (cache.has(caminho)) return cache.get(caminho)!;
  try {
    const url = await getDownloadURL(ref(getStorage(app), caminho));
    cache.set(caminho, url);
    return url;
  } catch (e: any) {
    if (e?.code === 'storage/object-not-found') {
      cache.set(caminho, null);
      return null;
    }
    throw e;
  }
};

export const capituloPdfPath = (numero: number) => `dgpm406/capitulos/capitulo-${String(numero).padStart(2, '0')}.pdf`;
export const anexoPdfPath = (codigo: string) => `dgpm406/anexos/anexo-${codigo.toLowerCase()}.pdf`;
export const PORTARIA_PDF_PATH = 'dgpm406/portaria-gm-md-3551-2021.pdf';
export const NORMA_COMPLETA_PDF_PATH = 'dgpm406/dgpm-406-9rev.pdf';
/** Protocolos Clínico-Assistenciais do HNRe (2025), na íntegra — página Protocolos Clínicos. */
export const PROTOCOLOS_HNRE_PDF_PATH = 'protocolos-hnre/protocolos-clinicos-hnre-2025.pdf';
/** Ordem Interna nº 02-05D (JRS/HNRe), assinada — página Ordem Interna e POP. */
export const ORDEM_INTERNA_PDF_PATH = 'ordem-interna/ordem-interna-hnre-02-05d.pdf';
/** POP JRS/HNRe assinado (1/2026, 2/2026, 3/2026) — carga por scripts/ordem-interna/upload-ordem-interna-storage.ts. */
export const popJrsPdfPath = (numero: 1 | 2 | 3) => `ordem-interna/pop-jrs-hnre-0${numero}-2026.pdf`;
/** Regimento Interno do HNRe (Portaria nº 107/HNRe, de 23OUT2025) — referência A da Ordem Interna. */
export const REGIMENTO_INTERNO_PDF_PATH = 'ordem-interna/regimento-interno-hnre-107-2025.pdf';
