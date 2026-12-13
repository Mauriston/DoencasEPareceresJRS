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
