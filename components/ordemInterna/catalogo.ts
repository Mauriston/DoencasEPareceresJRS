// Ficheiro: components/ordemInterna/catalogo.ts
// Catálogo dos documentos da página Ordem Interna e POP: os metadados de indice.ts
// somados ao texto de content/ordem-interna/*.md (transcrição dos PDF assinados —
// ver scripts/ordem-interna/README.md) e às seções de cada documento.
// A busca global NÃO importa este módulo (importa indice.ts), para o markdown não
// entrar no bundle principal.
import { DOCUMENTOS_OI, type DocumentoOrdemInterna } from './indice';
import { secoesDoMarkdown, type SecaoDocumento } from '../../utils/ordemInternaMarkdown';

const textos = import.meta.glob('../../content/ordem-interna/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const texto = (arquivo: string): string => {
  const chave = Object.keys(textos).find(k => k.endsWith(`/${arquivo}`));
  return chave ? textos[chave] : '';
};

export interface DocumentoComTexto extends DocumentoOrdemInterna {
  markdown: string;
  /** Títulos de nível 2 do documento, para o índice lateral. */
  secoes: SecaoDocumento[];
}

export const DOCUMENTOS: DocumentoComTexto[] = DOCUMENTOS_OI.map(d => {
  const markdown = texto(d.arquivo);
  return { ...d, markdown, secoes: secoesDoMarkdown(markdown) };
});

/** Documento de um id da URL (?doc=); undefined quando não há id ou ele não existe (abre o índice). */
export const documentoPorId = (id: string | null | undefined): DocumentoComTexto | undefined =>
  id ? DOCUMENTOS.find(d => d.id === id) : undefined;
