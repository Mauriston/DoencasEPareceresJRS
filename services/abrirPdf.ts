// Ficheiro: services/abrirPdf.ts
// Ponto ÚNICO para "abrir PDF": todo PDF do app (Storage, Drive, gerados) abre em NOVA ABA do navegador,
// no visualizador nativo (no celular, o do aparelho) — nunca num modal/iframe do app.
// - A aba é aberta já no clique (window.open síncrono) para não cair no bloqueador de pop-ups; quando a URL
//   resolve, a aba navega para ela. Sem aba (bloqueada), cai para um <a target=_blank> clicado.
// - iOS (WebKit; Safari e os demais navegadores lá são WebKit por baixo): blob: às vezes não abre em nova
//   aba, então usa a URL https real do Storage (com token).
// - Demais plataformas: SEMPRE pelo servidor do app (urlExibivel → blob:), mesmo quando a URL já tem
//   token. Em algumas redes (ex.: Firefox nos PCs da Marinha) firebasestorage.googleapis.com é bloqueado
//   ou interceptado mesmo com token válido — só o servidor do app (Cloud Run) é acessível. Esse bloqueio
//   já tinha sido resolvido para fotos/avatares (arquivosStorage.ts); aqui ficava sem efeito porque uma
//   URL com token (ex.: `pdfUrl` já resolvido e salvo no Firestore) pulava direto para o host bloqueado.
import { getDownloadURL, getStorage, ref } from 'firebase/storage';
import { app } from './firebaseAuth';
import { caminhoDoStorage, urlExibivel } from './arquivosStorage';
import { isIOS } from '../utils/pwa';

const idDrive = (url: string): string | null =>
  url.match(/^https:\/\/drive\.google\.com\/(?:uc\?(?:[^#]*&)?id=|file\/d\/|open\?(?:[^#]*&)?id=)([\w-]+)/)?.[1] ?? null;

/** URL que o visualizador nativo abre: Drive → /view; Storage → ver comentário do ficheiro; demais, a própria. */
export const urlParaNovaAba = async (url: string): Promise<string> => {
  const id = idDrive(url);
  if (id) return `https://drive.google.com/file/d/${id}/view`;
  const caminho = caminhoDoStorage(url);
  if (!caminho) return url;
  if (isIOS()) {
    if (/[?&]token=/.test(url)) return url;
    try { return await getDownloadURL(ref(getStorage(app), caminho)); }
    catch { return urlExibivel(url); } // sem permissão de leitura direta: blob via servidor
  }
  return urlExibivel(url);
};

const abrirPorLink = (url: string) => {
  const a = document.createElement('a');
  a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
  document.body.appendChild(a); a.click(); a.remove();
};

/**
 * Abre um PDF em nova aba. `fonte` pode ser a URL ou uma função/promessa que a resolve (chame no clique).
 * Rejeita (e fecha a aba vazia) se a URL não resolver.
 */
export const abrirPdf = async (fonte: string | Promise<string> | (() => Promise<string>)): Promise<void> => {
  const aba = typeof window !== 'undefined' ? window.open('', '_blank') : null;
  try {
    const bruta = typeof fonte === 'function' ? await fonte() : await fonte;
    if (!bruta) throw new Error('PDF indisponível.');
    const url = await urlParaNovaAba(bruta);
    if (aba && !aba.closed) { try { aba.opener = null; } catch { /* ignora */ } aba.location.href = url; }
    else abrirPorLink(url);
  } catch (e) {
    aba?.close();
    throw e;
  }
};
