// Ficheiro: utils/ordemInternaMarkdown.ts
// Renderizador do Markdown da Ordem Interna da JRS/HNRe e dos POP JRS/HNRe
// (content/ordem-interna/*.md, transcritos dos PDF assinados).
// Parte do mesmo tratamento dos Protocolos Clínicos (utils/protocolosMarkdown.ts) —
// tabela com rolagem lateral e <figure>/<figcaption>, com as imagens resolvidas a
// partir da base do app (os caminhos no .md são relativos: "ordem-interna/<arquivo>")
// — com quatro diferenças:
// 1. os títulos de nível 2 recebem `id`, porque o índice lateral da página navega
//    pelas seções do documento aberto (## 1. PROPÓSITO, ## ANEXO A — …);
// 2. uma lista cujos itens começam por "A)", "B)", … vira <ol class="md-alineas">
//    com o marcador numa coluna própria (Referências e Anexos da Ordem Interna);
// 3. um link interno ("#anexo-a") vira um <button data-secao="…"> que a página
//    intercepta para rolar até a seção, e um link para outra página do app
//    ("app:laws?grupo=dgpm&doc=dgpm-406") vira um <button data-rota="…"> que a página navega com o
//    router — <a href="…"> quebraria o HashRouter nos dois casos;
// 4. um link "storage:<caminho>" vira um <button data-storage="…"> que a página
//    resolve no Firebase Storage e abre numa aba nova (referência A: o Regimento
//    Interno do HNRe);
// 5. a imagem fica dentro de um <button data-ampliar="…">, que a página abre no
//    modal de imagem ampliada (components/ordemInterna/Lightbox.tsx).
import { Marked, type Token, type Tokens } from 'marked';
import { urlImagem } from './protocolosMarkdown';
import { pathForView } from '../config/routes';
import type { NavItem } from '../types';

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

/**
 * Link interno do documento → id da seção de destino, ou null quando não resolve.
 * O .md escreve a chave curta ("#anexo-a") e aqui ela casa com o id completo do
 * título ("sec-anexo-a-fluxograma-de-inspecoes-de-saude-da-jrs"), que depende do
 * texto do título e é truncado em 60 caracteres — escrever o id inteiro no .md
 * seria frágil. Só resolve quando uma única seção casa.
 */
export const resolverAncora = (href: string, secoes: SecaoDocumento[]): string | null => {
  if (!href.startsWith('#')) return null;
  const chave = idSecao(href.slice(1));
  const exata = secoes.find(s => s.id === chave);
  if (exata) return exata.id;
  const candidatas = secoes.filter(s => s.id.startsWith(`${chave}-`));
  return candidatas.length === 1 ? candidatas[0].id : null;
};

/**
 * Link para outra página do app → caminho da rota, ou null quando não é um.
 * No .md escreve-se "app:<página>[?query]" — o id da página é o `NavItem` das
 * permissões, então o conteúdo não guarda URL nenhuma:
 *   "app:laws?grupo=dgpm&doc=dgpm-406"              → /normas/legislacao?grupo=dgpm&doc=dgpm-406
 *   "app:laws?doc=res-cfm-2430-2025&grupo=cfm"      → /normas/legislacao?doc=…&grupo=cfm
 * Quem não tem acesso à página de destino cai no AccessDenied do App, como em
 * qualquer outra navegação.
 */
export const resolverRota = (href: string): string | null => {
  if (!href.startsWith('app:')) return null;
  const [pagina, query] = href.slice(4).split('?');
  const base = pathForView(pagina as NavItem);
  if (!pagina || base === '/') return null; // página desconhecida: pathForView cai em '/'
  return query ? `${base}?${query}` : base;
};

/**
 * Link para um PDF no Firebase Storage → caminho do arquivo, ou null quando não é um.
 * No .md escreve-se "storage:<caminho>", p. ex. "storage:ordem-interna/regimento-interno-hnre-107-2025.pdf".
 * A URL assinada só existe em tempo de execução (exige login), então quem abre é a página.
 */
export const resolverStorage = (href: string): string | null => {
  if (!href.startsWith('storage:')) return null;
  const caminho = href.slice(8).trim();
  // Pasta/arquivo, sem ".." nem espaços: o caminho vai direto ao getStoragePdfUrl.
  const segmentos = caminho.split('/');
  const valido = segmentos.length >= 2
    && segmentos.every(seg => /^[\w.-]+$/.test(seg) && seg !== '.' && seg !== '..');
  return valido ? caminho : null;
};

/** Marcadores de uma lista em alíneas por letra ("A)", "b)"), ou null quando não é uma. */
const marcadoresDeAlineas = (token: Tokens.List): string[] | null => {
  if (token.ordered || token.items.length < 2) return null;
  const letras = token.items.map(item => /^([A-Za-z])\)\s/.exec(item.text ?? '')?.[1]);
  return letras.every((l): l is string => !!l) ? letras : null;
};

/** Imagem do .md → <figure> com a figura dentro de um botão que o modal de imagem ampliada intercepta. */
export const imagemAmpliavel = (token: Tokens.Image): string => {
  const alt = token.text?.trim() ?? '';
  const src = escapar(urlImagem(token.href));
  const img = `<img src="${src}" alt="${escapar(alt)}" loading="lazy" decoding="async" class="md-figura-img">`;
  const rotulo = alt ? `Ampliar a imagem: ${alt}` : 'Ampliar a imagem';
  const botao =
    `<button type="button" class="md-figura-zoom" data-ampliar="${src}" data-legenda="${escapar(alt)}" aria-label="${escapar(rotulo)}">` +
    `${img}<span class="md-figura-lupa material-symbols-outlined" aria-hidden="true">zoom_in</span></button>`;
  if (!alt) return `<p class="md-figura">${botao}</p>\n`;
  return `<figure class="md-figura">${botao}<figcaption>${escapar(alt)}</figcaption></figure>\n`;
};

const criarMarked = (secoes: SecaoDocumento[]) => {
  const marked = new Marked({ gfm: true, breaks: false });
  marked.use({
    renderer: {
      heading(this: { parser: { parseInline: (t: Token[]) => string } }, token: Tokens.Heading) {
        const html = this.parser.parseInline(token.tokens);
        const id = token.depth === 2 ? ` id="${escapar(idSecao(token.text.trim()))}"` : '';
        return `<h${token.depth}${id}>${html}</h${token.depth}>\n`;
      },

      link(this: { parser: { parseInline: (t: Token[]) => string } }, token: Tokens.Link) {
        const texto = this.parser.parseInline(token.tokens);
        const rota = resolverRota(token.href);
        if (rota) return `<button type="button" class="md-ancora md-rota" data-rota="${escapar(rota)}">${texto}</button>`;
        const arquivo = resolverStorage(token.href);
        if (arquivo) return `<button type="button" class="md-ancora md-arquivo" data-storage="${escapar(arquivo)}">${texto}</button>`;
        const alvo = resolverAncora(token.href, secoes);
        if (alvo) return `<button type="button" class="md-ancora" data-secao="${escapar(alvo)}">${texto}</button>`;
        return false; // link comum (http…): o marked cuida
      },

      list(this: { parser: { parse: (t: Token[]) => string } }, token: Tokens.List) {
        const marcadores = marcadoresDeAlineas(token);
        if (!marcadores) return false; // lista comum: o marked cuida
        const itens = token.items
          .map((item, i) => {
            // O "A) " já vira marcador na coluna da esquerda, então sai do corpo.
            const corpo = this.parser.parse(item.tokens).replace(/^(\s*<p>)?\s*[A-Za-z]\)\s*/, '$1');
            return `<li><span class="md-alinea-marcador">${escapar(marcadores[i])})</span><div class="md-alinea-corpo">${corpo}</div></li>`;
          })
          .join('\n');
        return `<ol class="md-alineas" type="A">\n${itens}\n</ol>\n`;
      },

      image: imagemAmpliavel,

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
  return marked;
};

/** Markdown da Ordem Interna ou de um POP → HTML. */
export const renderizarOrdemInterna = (markdown: string): string =>
  criarMarked(secoesDoMarkdown(markdown)).parse(markdown) as string;
