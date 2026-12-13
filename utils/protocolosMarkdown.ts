// Ficheiro: utils/protocolosMarkdown.ts
// Renderizador do Markdown dos Protocolos Clínicos do HNRe (content/protocolos-hnre/*.md).
// É o marked padrão (GFM) com duas diferenças, por causa do que veio do PDF:
// - TABELA dentro de um contêiner com rolagem lateral (.md-tabela, como nas normas): as
//   tabelas do documento têm até 6 colunas e não cabem na largura do celular;
// - IMAGEM (fluxogramas, quadros e radiografias extraídos do PDF para public/protocolos/)
//   com a URL resolvida a partir da base do app, carregamento preguiçoso e legenda
//   (<figure>/<figcaption>) quando o texto alternativo não é genérico.
// O caminho escrito no .md é sempre relativo — "protocolos/<arquivo>.webp".
import { Marked, type Token, type Tokens } from 'marked';

/** Prefixo das imagens dos protocolos servidas de public/protocolos/. */
export const baseImagens = (): string => (import.meta.env?.BASE_URL ?? '/');

const escapar = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** "protocolos/x.webp" → "<base>protocolos/x.webp"; URLs absolutas ficam como estão. */
export const urlImagem = (href: string): string =>
  /^(https?:)?\/\//.test(href) || href.startsWith('data:') ? href : `${baseImagens()}${href.replace(/^\/+/, '')}`;

const marked = new Marked({ gfm: true, breaks: false });

marked.use({
  renderer: {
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

/** Markdown de um protocolo → HTML. */
export const renderizarProtocolo = (markdown: string): string => marked.parse(markdown) as string;
