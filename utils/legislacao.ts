// Ficheiro: utils/legislacao.ts
// Página Legislação: grupos das abas e texto em Markdown de cada norma.
// O texto vem de content/legislacao/<id>.md (id = slug do documento no Firestore,
// convertido do PDF do Storage legislacao/<id>.pdf). A Portaria GM-MD nº 3.551/2021
// reaproveita o texto revisado de content/portaria-3551-2021.
import { Marked, marked, type Tokens } from 'marked';
import { paraCaixaDeFrase } from './normaMarkdown';
import { imagemAmpliavel } from './ordemInternaMarkdown';

export type GrupoLegislacao = 'leis' | 'portarias' | 'dgpm' | 'cfm' | 'outras';

export const GRUPOS_LEGISLACAO: { value: GrupoLegislacao; label: string }[] = [
  { value: 'dgpm', label: 'DGPM' },
  { value: 'portarias', label: 'Portarias' },
  { value: 'outras', label: 'Outras MB' },
  { value: 'leis', label: 'Leis e Decretos' },
  { value: 'cfm', label: 'Res CFM' },
];

/** Aba aberta quando a URL não traz ?grupo=. */
export const GRUPO_PADRAO_LEGISLACAO: GrupoLegislacao = 'dgpm';

/** Grupo da norma pelo id (slug) ou, na falta, pela identificação ("LEI nº…", "RESOLUÇÃO CFM…"). */
export const grupoDaLegislacao = (id: string, identificacao = ''): GrupoLegislacao => {
  const t = `${id} ${identificacao}`.toLowerCase();
  if (/(^|\W)(res(olu[cç][aã]o)?[-\s]+cfm|cfm)/.test(t)) return 'cfm';
  if (/dgpm/.test(t)) return 'dgpm';
  if (/portaria/.test(t)) return 'portarias';
  if (/\b(matdoc|sgm|nodam|rdm|nordinav\w*)\b|regulamento disciplinar/.test(t)) return 'outras';
  return 'leis';
};

// Os .md são carregados sob demanda (um chunk por norma): juntos passam de 2 MB e não
// devem entrar no bundle da página.
const legislacaoModules = import.meta.glob('../content/legislacao/*.md', { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>;
const portariaModules = import.meta.glob('../content/portaria-3551-2021/*.md', { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>;

const CARREGADORES: Record<string, () => Promise<string>> = Object.fromEntries(
  Object.entries(legislacaoModules).map(([caminho, carregar]) => [caminho.split('/').pop()!.replace(/\.md$/, ''), carregar]),
);
CARREGADORES['portaria-gm-md-3551-2021'] = async () => {
  const partes = await Promise.all(Object.keys(portariaModules).sort().map(c => portariaModules[c]()));
  return partes.join('\n\n');
};

/** Há texto convertido (content/legislacao/<id>.md) para a norma? Síncrono: não carrega o arquivo. */
export const temTextoDaLegislacao = (id: string): boolean => id in CARREGADORES;

/** Ids das normas com texto convertido. */
export const idsComTextoDaLegislacao = (): string[] => Object.keys(CARREGADORES);

/** Remove o título "# …" inicial (o título vai no cabeçalho da página). */
export const semTituloInicial = (md: string): string => md.replace(/^\s*#\s[^\n]*\n/, '');

/** Markdown da norma, sem o título "# …" inicial; null quando não há texto convertido. */
export const carregarTextoDaLegislacao = async (id: string): Promise<string | null> => {
  const carregar = CARREGADORES[id];
  return carregar ? semTituloInicial(await carregar()) : null;
};

const markedFiguras = new Marked({ gfm: true, breaks: false });
markedFiguras.use({ renderer: { image: imagemAmpliavel } });

/** Como o marked padrão, mas com as imagens ampliáveis (botão data-ampliar + figcaption). Opt-in da Legislação. */
export const renderizarLegislacaoComFiguras = (markdown: string): string => markedFiguras.parse(markdown) as string;

export interface TituloIndice {
  id: string;
  texto: string;
  nivel: number;
}

const slug = (texto: string) =>
  texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'secao';

/** Ids únicos para os títulos (h2–h6), na ordem do documento. Os mesmos ids são aplicados no DOM. */
export const titulosDoMarkdown = (markdown: string): TituloIndice[] => {
  const usados = new Map<string, number>();
  return marked.lexer(markdown)
    .filter((t): t is Tokens.Heading => t.type === 'heading' && t.depth >= 2)
    .map(t => {
      const base = slug(t.text);
      const n = (usados.get(base) ?? 0) + 1;
      usados.set(base, n);
      const texto = t.text.replace(/\*\*|__|\*/g, '');
      return { id: n > 1 ? `${base}-${n}` : base, texto: paraCaixaDeFrase(texto), nivel: t.depth };
    });
};

/** Itens do índice: a estrutura (Títulos, Capítulos, Seções, Anexos); só os artigos quando não há estrutura. */
export const itensDoIndice = (titulos: TituloIndice[]): TituloIndice[] => {
  const ehArtigo = (t: TituloIndice) => /^art\.?\s/i.test(t.texto);
  const estrutura = titulos.filter(t => !ehArtigo(t) && t.nivel <= 3);
  return estrutura.length >= 2 ? estrutura : titulos.filter(t => t.nivel <= 3);
};

// ─── Normas em capítulos ─────────────────────────────────────────────────────

/** Um capítulo (do `##` ao próximo `##`) de uma norma exibida um por vez. */
export interface CapituloNorma {
  /** Id do `##`: o MESMO que titulosDoMarkdown gera para esse título (busca global ?t=, ?c=). */
  id: string;
  titulo: string;
  /** Markdown do capítulo, do `##` até o próximo `##` (exclusive). */
  markdown: string;
  /** Títulos h3–h6 do capítulo, com os ids globais. */
  itens: TituloIndice[];
  /** Quantos títulos h2–h6 vêm antes do capítulo no documento: os ids por posição começam daqui. */
  offsetTitulos: number;
}

export interface NormaEmCapitulos {
  /** Texto antes do 1º `##` (null quando não há texto). Seus ids por posição começam em 0. */
  introducao: { markdown: string; itens: TituloIndice[] } | null;
  capitulos: CapituloNorma[];
}

/**
 * Critério de "norma em capítulos": pelo menos 3 títulos `##` que NÃO sejam artigos ("Art. 1º").
 * Leis/decretos/resoluções curtas cujos `##` são só artigos (Decreto 7.003, Lei 13.954, Res CFM
 * 1.658/2.381, Lei 6.782), a Portaria GM-MD 4.569 (1 `##`) e a Res CFM 2.473 (2) ficam na rolagem
 * única; DGPM-308/310/401, MaTDoc, SGM-105, RDM, NORDINAVNATAL, CEM e as leis com TÍTULO/CAPÍTULO/
 * ANEXO viram um capítulo por vez.
 */
export const MIN_CAPITULOS = 3;
const ehTituloDeArtigo = (texto: string) => /^art\.?\s*\d/i.test(texto.trim());

/** Divide o texto da norma (já sem o `# ` inicial) em capítulos; null se ela não é "em capítulos". */
export const dividirEmCapitulos = (markdown: string): NormaEmCapitulos | null => {
  const tokens = marked.lexer(markdown);
  const titulos = titulosDoMarkdown(markdown); // um por heading de depth >= 2, na ordem dos tokens
  // Posição (em tokens) de cada heading depth>=2 e seu índice em `titulos`.
  const cabecas: { token: number; depth: number; idx: number }[] = [];
  tokens.forEach((t, i) => { if (t.type === 'heading' && (t as Tokens.Heading).depth >= 2) cabecas.push({ token: i, depth: (t as Tokens.Heading).depth, idx: cabecas.length }); });
  const inicios = cabecas.filter(c => c.depth === 2);
  if (inicios.filter(c => !ehTituloDeArtigo((tokens[c.token] as Tokens.Heading).text)).length < MIN_CAPITULOS) return null;

  const raw = (de: number, ate: number) => tokens.slice(de, ate).map(t => t.raw).join('');
  const itensEntre = (idxDe: number, idxAte: number) => titulos.slice(idxDe, idxAte).filter(t => t.nivel >= 3);

  const primeiro = inicios[0];
  const textoIntro = raw(0, primeiro.token);
  const introducao = textoIntro.replace(/\s+/g, '').length
    ? { markdown: textoIntro, itens: itensEntre(0, primeiro.idx) }
    : null;
  const capitulos: CapituloNorma[] = inicios.map((c, n) => {
    const prox = inicios[n + 1];
    return {
      id: titulos[c.idx].id,
      titulo: titulos[c.idx].texto,
      markdown: raw(c.token, prox ? prox.token : tokens.length),
      itens: itensEntre(c.idx + 1, prox ? prox.idx : titulos.length),
      offsetTitulos: c.idx,
    };
  });
  return { introducao, capitulos };
};

/** Id de página (?c=) do texto que antecede o 1º capítulo. */
export const ID_INTRODUCAO = 'texto-inicial';

/** Página (capa, introdução ou capítulo) que contém o título de id `tituloId` (?t=); null se não existir. */
export const paginaDoTitulo = (norma: NormaEmCapitulos, tituloId: string): string | null => {
  if (norma.introducao?.itens.some(t => t.id === tituloId)) return ID_INTRODUCAO;
  return norma.capitulos.find(c => c.id === tituloId || c.itens.some(t => t.id === tituloId))?.id ?? null;
};
