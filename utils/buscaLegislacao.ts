// Ficheiro: utils/buscaLegislacao.ts
// Entradas da Legislação na busca global (components/shell/GlobalSearch.tsx), montadas a partir do
// índice leve gerado (utils/legislacaoIndice.generated.ts — sem importar os .md): um item por norma
// e um item por capítulo/título/anexo. Funções puras, para teste. Só entram para quem passa em
// canAccessPage('laws', perfil) — a mesma matriz do menu.
import { canAccessPage } from '../config/permissions';
import { DGPM_406_LEGISLACAO, PORTARIA_3551_LEGISLACAO } from '../config/routes';
import { ANEXOS, CHAPTERS, toSentenceCase } from '../components/dgpm406/indice';
import { DGPM_406_LEGISLACAO_ROTULO, DGPM_406_LEGISLACAO_TITULO } from './legislacaoVirtual';
import { GRUPOS_LEGISLACAO, type GrupoLegislacao } from './legislacao';
import { INDICE_LEGISLACAO } from './legislacaoIndice.generated';
import type { NormaIndice } from './legislacaoIndiceGerador';

export interface ResultadoBusca {
  id: string;
  rotulo: string;
  contexto: string;
  icone: string;
  to: string;
}

export const ICONE_NORMA: Record<GrupoLegislacao, string> = {
  leis: 'gavel',
  portarias: 'article',
  dgpm: 'anchor',
  cfm: 'medical_services',
  outras: 'menu_book',
};
const ICONE_CAPITULO = 'bookmark';

const rotuloDoGrupo = (g: GrupoLegislacao) => GRUPOS_LEGISLACAO.find(x => x.value === g)?.label ?? g;

const BASE_LEGISLACAO = '/normas/legislacao';

/** URL de uma norma na Legislação; `titulo` (id do título gerado por titulosDoMarkdown) rola ao capítulo (?t=). */
export const legislacaoPath = (grupo: GrupoLegislacao, docId: string, titulo?: string): string => {
  const q = new URLSearchParams({ grupo, doc: docId });
  if (titulo) q.set('t', titulo);
  return `${BASE_LEGISLACAO}?${q.toString()}`;
};

/** Itens (norma + capítulos) do índice dado; sem checar permissão. */
export const entradasDoIndice = (indice: NormaIndice[]): ResultadoBusca[] =>
  indice.flatMap(n => {
    const aba = rotuloDoGrupo(n.grupo);
    const ehPortaria3551 = n.id === 'portaria-gm-md-3551-2021';
    return [
      {
        id: `lg-${n.id}`, rotulo: n.legislacao, contexto: `${n.titulo} · ${aba}`, icone: ICONE_NORMA[n.grupo],
        // A 3.551 abre o leitor próprio (as seções por doença têm entradas à parte, no GlobalSearch).
        to: ehPortaria3551 ? PORTARIA_3551_LEGISLACAO : legislacaoPath(n.grupo, n.id),
      },
      ...n.capitulos.map(c => ({
        id: `lg-${n.id}-${c.id}`, rotulo: c.texto, contexto: `${n.legislacao} · ${aba}`, icone: ICONE_CAPITULO,
        to: legislacaoPath(n.grupo, n.id, c.id),
      })),
    ];
  });

/**
 * DGPM-406 (9ª Rev): a norma e cada capítulo/anexo. O texto não está em content/legislacao (o leitor tem os .md próprios),
 * então a estrutura vem do índice leve components/dgpm406/indice.ts. ?cap=N abre o capítulo N; ?cap=a<n> abre o anexo de id a<n>.
 */
export const entradasDgpm406 = (): ResultadoBusca[] => {
  const aba = rotuloDoGrupo('dgpm');
  const contexto = `${DGPM_406_LEGISLACAO_ROTULO} · ${aba}`;
  return [
    { id: 'lg-dgpm-406', rotulo: DGPM_406_LEGISLACAO_ROTULO, contexto: `${DGPM_406_LEGISLACAO_TITULO} · ${aba}`, icone: ICONE_NORMA.dgpm, to: DGPM_406_LEGISLACAO },
    ...CHAPTERS.map(c => ({
      id: `lg-dgpm-406-${c.id}`, rotulo: `${c.chapter} — ${toSentenceCase(c.title)}`, contexto, icone: ICONE_CAPITULO,
      to: `${DGPM_406_LEGISLACAO}&cap=${c.chapter.replace(/\D+/g, '')}`,
    })),
    ...ANEXOS.map(a => ({
      id: `lg-dgpm-406-${a.id}`, rotulo: `${a.anexo.replace(/^ANEXO\b/, 'Anexo')} — ${a.title.charAt(0).toUpperCase()}${a.title.slice(1)}`, contexto, icone: ICONE_CAPITULO,
      to: `${DGPM_406_LEGISLACAO}&cap=${a.id}`,
    })),
  ];
};

/** Entradas da Legislação para o perfil: vazio sem acesso à página 'laws'. */
export const entradasLegislacao = (perfil: string | undefined, indice: NormaIndice[] = INDICE_LEGISLACAO): ResultadoBusca[] =>
  canAccessPage('laws', perfil) ? [...entradasDoIndice(indice), ...entradasDgpm406()] : [];

export const normalizar = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Máximo de resultados exibidos na busca global. */
export const LIMITE_RESULTADOS = 12;

/**
 * Filtra por todos os termos (rótulo + contexto) e ordena por relevância: primeiro o que casa pelo
 * rótulo, depois pelo contexto; dentro de cada faixa, a ordem do índice (páginas, doenças, … — e, na
 * Legislação, a norma antes dos seus capítulos).
 */
export const buscar = (indice: ResultadoBusca[], consulta: string, limite = LIMITE_RESULTADOS): ResultadoBusca[] => {
  const termos = normalizar(consulta).split(/\s+/).filter(Boolean);
  if (termos.length === 0) return [];
  const casados = indice.flatMap((r, ordem) => {
    if (!termos.every(t => normalizar(`${r.rotulo} ${r.contexto}`).includes(t))) return [];
    const rotulo = normalizar(r.rotulo);
    const faixa = termos.every(t => rotulo.includes(t)) ? 0 : 1;
    return [{ r, faixa, ordem }];
  });
  return casados.sort((a, b) => a.faixa - b.faixa || a.ordem - b.ordem).slice(0, limite).map(x => x.r);
};
