// Ficheiro: utils/legislacaoIndiceGerador.ts
// Lógica (pura) que monta o índice leve da Legislação a partir dos textos .md; usada pelo script
// scripts/legislacao/gerar-indice.ts e pelo teste de sincronia. Não entra no bundle do app.
import { grupoDaLegislacao, itensDoIndice, semTituloInicial, titulosDoMarkdown, type GrupoLegislacao } from './legislacao';
import { METADADOS_NORMAS } from './legislacaoIndice';

export interface CapituloIndice { id: string; texto: string }
export interface NormaIndice {
  id: string;
  legislacao: string;
  titulo: string;
  grupo: GrupoLegislacao;
  capitulos: CapituloIndice[];
}

/** Máximo de capítulos por norma no índice (a busca é por estrutura; o texto integral não entra). */
export const LIMITE_CAPITULOS = 400;

/** Normas sem entradas de capítulo: a 3.551/2021 já tem uma entrada por doença na busca. */
const SEM_CAPITULOS = new Set(['portaria-gm-md-3551-2021']);

/** `arquivos`: id → markdown de content/legislacao (o texto da 3.551 não é lido). */
export const gerarIndiceLegislacao = (arquivos: Record<string, string>): NormaIndice[] => {
  const ids = [...new Set([...Object.keys(METADADOS_NORMAS), ...Object.keys(arquivos)])].sort();
  return ids.map(id => {
    const meta = METADADOS_NORMAS[id];
    if (!meta) throw new Error(`Sem metadados em utils/legislacaoIndice.ts para a norma "${id}"`);
    const md = arquivos[id];
    if (md === undefined && !SEM_CAPITULOS.has(id)) throw new Error(`Sem content/legislacao/${id}.md para a norma "${id}"`);
    const capitulos = md === undefined || SEM_CAPITULOS.has(id)
      ? []
      : itensDoIndice(titulosDoMarkdown(semTituloInicial(md))).slice(0, LIMITE_CAPITULOS).map(t => ({ id: t.id, texto: t.texto }));
    return { id, legislacao: meta.legislacao, titulo: meta.titulo, grupo: grupoDaLegislacao(id, meta.legislacao), capitulos };
  });
};

export const serializarIndice = (indice: NormaIndice[]): string =>
  `// Ficheiro: utils/legislacaoIndice.generated.ts
// GERADO por scripts/legislacao/gerar-indice.ts a partir de content/legislacao/*.md — não edite à mão.
// Rode: npx vite-node scripts/legislacao/gerar-indice.ts
import type { NormaIndice } from './legislacaoIndiceGerador';

export const INDICE_LEGISLACAO: NormaIndice[] = ${JSON.stringify(indice, null, 2)};
`;
