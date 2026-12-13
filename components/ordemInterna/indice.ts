// Ficheiro: components/ordemInterna/indice.ts
// Índice LEVE dos documentos da página Ordem Interna e POP: só os metadados
// (id, título, subtítulo, data, caminho do PDF no Storage e nome do .md).
// Está separado de catalogo.ts de propósito: a busca global
// (components/shell/GlobalSearch.tsx) importa só este módulo, para o markdown dos
// documentos (import.meta.glob eager em catalogo.ts) não entrar no bundle principal.
export interface DocumentoOrdemInterna {
  /** Id estável, usado na URL (?doc=) e nas contagens da busca. */
  id: string;
  /** Título do documento, como no PDF assinado. */
  titulo: string;
  /** Assunto do documento — subtítulo dos cards e do cabeçalho. */
  subtitulo: string;
  /** Rótulo curto para o índice lateral. */
  rotulo: string;
  /** Material Symbol do card. */
  icone: string;
  /** Data do documento, como está nele (ex.: "31JUL2026"). */
  data: string;
  /** Nome do arquivo em content/ordem-interna/. */
  arquivo: string;
  /** Caminho do PDF assinado no Firebase Storage. */
  pdf: string;
}

export const DOCUMENTOS_OI: DocumentoOrdemInterna[] = [
  {
    id: 'ordem-interna',
    titulo: 'Ordem Interna JRS/HNRe',
    subtitulo: 'Normas para o funcionamento da Junta Regular de Saúde',
    rotulo: 'Ordem Interna nº 02-05D',
    icone: 'rule',
    data: '31JUL2026',
    arquivo: 'ordem-interna-02-05d.md',
    pdf: 'ordem-interna/ordem-interna-hnre-02-05d.pdf',
  },
  {
    id: 'pop-1-2026',
    titulo: 'POP JRS/HNRe 1/2026',
    subtitulo: 'Confecção de MSG de Concursos',
    rotulo: 'POP 1/2026',
    icone: 'mail',
    data: '05MAR2026',
    arquivo: 'pop-01-2026-msg-concursos.md',
    pdf: 'ordem-interna/pop-jrs-hnre-01-2026.pdf',
  },
  {
    id: 'pop-2-2026',
    titulo: 'POP JRS/HNRe 2/2026',
    subtitulo: 'Tramitação de AO',
    rotulo: 'POP 2/2026',
    icone: 'move_down',
    data: '18MAI2026',
    arquivo: 'pop-02-2026-tramitacao-ao.md',
    pdf: 'ordem-interna/pop-jrs-hnre-02-2026.pdf',
  },
  {
    id: 'pop-3-2026',
    titulo: 'POP JRS/HNRe 3/2026',
    subtitulo: 'Atestados de Militares de Bordo',
    rotulo: 'POP 3/2026',
    icone: 'sailing',
    data: '30JUN2026',
    arquivo: 'pop-03-2026-atestados-bordo.md',
    pdf: 'ordem-interna/pop-jrs-hnre-03-2026.pdf',
  },
];

/** Caminho da página já no documento (deep link compartilhável). */
export const docPath = (base: string, id: string): string => `${base}?doc=${encodeURIComponent(id)}`;
