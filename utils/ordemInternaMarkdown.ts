// Ficheiro: utils/ordemInternaMarkdown.ts
// Renderizador do Markdown da Ordem Interna da JRS/HNRe e dos POP JRS/HNRe
// (content/ordem-interna/*.md, transcritos dos PDF assinados).
// É o mesmo tratamento dos Protocolos Clínicos (utils/protocolosMarkdown.ts) —
// tabela com rolagem lateral e <figure>/<figcaption>, com as imagens resolvidas a
// partir da base do app (os caminhos no .md são relativos: "ordem-interna/<arquivo>")
// — com uma diferença: os títulos de nível 2 recebem `id`, porque o índice lateral
// da página navega pelas seções do documento aberto (## 1. PROPÓSITO, ## ANEXO A — …).
import { Marked, type Token, type Tokens } from 'marked';
import { urlImagem } from './protocolosMarkdown';

const escapar = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** "## 5. ATRIBUIÇÕES" → "sec-5-atribuicoes" (sem acentos, estável, serve de âncora). */
export const idSecao = (titulo: string): string =>
  `sec-${titulo
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)}`;

export interface SecaoDocumento {
  /** Id da âncora no HTML renderizado (igual ao `id` do <h2>). */
  id: string;
  /** Texto do título, como está no documento. */
  titulo: string;
  /** Rótulo curto para o índice: sem a numeração e em caixa de frase. */
  rotulo: string;
}

// Palavras funcionais: sempre em minúsculas no rótulo do índice.
const ATONAS = new Set([
  'DE', 'DA', 'DO', 'DAS', 'DOS', 'E', 'EM', 'NO', 'NA', 'NOS', 'NAS', 'A', 'O', 'AS', 'OS',
  'AO', 'AOS', 'PARA', 'POR', 'COM', 'SEM', 'SOB', 'PELA', 'PELO', 'PELAS', 'PELOS',
  'NÃO', 'QUE', 'OU', 'UM', 'UMA',
]);

/**
 * Título do documento (tudo em maiúsculas) → caixa de frase, preservando as siglas
 * (JRS, MPI, MPIQ, IS, AO, MSG) e a letra do anexo:
 * "ANEXO A — FLUXOGRAMA DE INSPEÇÕES DE SAÚDE DA JRS" → "Anexo A — fluxograma de inspeções de saúde da JRS".
 * Um título que já venha em caixa mista fica como está.
 */
const caixaDeFrase = (s: string): string => {
  if (s.length < 2 || s !== s.toUpperCase()) return s;
  const palavras = s.split(' ');
  const frase = palavras
    .map((p, i) => {
      const nu = p.replace(/[^A-ZÀ-Ý]/g, '');
      // A letra do anexo ("ANEXO A", "ANEXO E") não é artigo nem conjunção.
      if (i === 1 && palavras[0] === 'ANEXO') return p;
      if (ATONAS.has(nu)) return p.toLowerCase();
      // Sigla curta (JRS, IS, AO, MSG, POP, CPMM): mantém as maiúsculas.
      return nu.length <= 4 && nu.length > 0 ? p : p.toLowerCase();
    })
    .join(' ');
  return frase.charAt(0).toUpperCase() + frase.slice(1);
};

/** Seções (títulos de nível 2) de um documento, na ordem — alimenta o índice lateral. */
export const secoesDoMarkdown = (markdown: string): SecaoDocumento[] =>
  [...markdown.matchAll(/^##\s+(.+)$/gm)].map(([, bruto]) => {
    const titulo = bruto.trim();
    const semNumero = titulo.replace(/^\d+(?:\.\d+)*\.?\s+/, '');
    return { id: idSecao(titulo), titulo, rotulo: caixaDeFrase(semNumero) };
  });

const marked = new Marked({ gfm: true, breaks: false });

marked.use({
  renderer: {
    heading(this: { parser: { parseInline: (t: Token[]) => string } }, token: Tokens.Heading) {
      const html = this.parser.parseInline(token.tokens);
      const id = token.depth === 2 ? ` id="${escapar(idSecao(token.text.trim()))}"` : '';
      return `<h${token.depth}${id}>${html}</h${token.depth}>\n`;
    },
    image(token: Tokens.Image) {
      const alt = token.text?.trim() ?? '';
      const img = `<img src="${escapar(urlImagem(token.href))}" alt="${escapar(alt)}" loading="lazy" decoding="async" class="md-figura-img">`;
      if (!alt) return `<p class="md-figura">${img}</p>\n`;
      return `<figure class="md-figura">${img}<figcaption>${escapar(alt)}</figcaption></figure>\n`;
    },
    table(this: { parser: { parseInline: (t: Token[]) => string } }, token: Tokens.Table) {
      const alinhar = (a: Tokens.TableCell['align']) => (a ? ` style="text-align:${a}"` : '');
      const cab = token.header
        .map(c => `<th scope="col"${alinhar(c.align)}>${this.parser.parseInline(c.tokens)}</th>`)
        .join('');
      const linhas = token.rows
        .map(linha => `<tr>${linha.map(c => `<td${alinhar(c.align)}>${this.parser.parseInline(c.tokens)}</td>`).join('')}</tr>`)
        .join('\n');
      return `<div class="md-tabela" role="region" tabindex="0" aria-label="Tabela (role para os lados)"><table>\n<thead><tr>${cab}</tr></thead>\n<tbody>\n${linhas}\n</tbody></table></div>\n`;
    },
  },
});

/** Markdown da Ordem Interna ou de um POP → HTML. */
export const renderizarOrdemInterna = (markdown: string): string => marked.parse(markdown) as string;
