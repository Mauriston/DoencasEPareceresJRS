// Ficheiro: utils/legislacaoCapas.ts
// Capas (primeira página do PDF, WebP) das normas da página Legislação e da DGPM-406.
// Os arquivos ficam em public/ e o `src` é relativo à base do app (resolvido em
// execução com urlImagem() de utils/protocolosMarkdown.ts). Portarias e normas antigas não têm capa.
// Largura/altura reais dos arquivos: entram no <img> para reservar o espaço (sem salto de layout).

export interface CapaLegislacao {
  /** Caminho relativo à base do app. */
  src: string;
  alt: string;
  largura: number;
  altura: number;
}

/** Id fixo da seção da capa (alvo do item "Capa" no índice). */
export const ID_CAPA_DOCUMENTO = 'capa-documento';

const capa = (id: string, rotulo: string, largura: number, altura: number): CapaLegislacao => ({
  src: `legislacao/capas/${id}.webp`,
  alt: `Capa da ${rotulo}`,
  largura,
  altura,
});

/** Capas por id da norma (id do documento no Firestore = nome do .md). */
export const CAPAS_LEGISLACAO: Record<string, CapaLegislacao> = {
  'dgpm-308-rev4': capa('dgpm-308-rev4', 'DGPM-308 REV 4', 1200, 1698),
  'dgpm-310-rev5': capa('dgpm-310-rev5', 'DGPM-310 REV 5', 1200, 1696),
  'dgpm-401-rev4-mod3': capa('dgpm-401-rev4-mod3', 'DGPM-401 REV 4 MOD 3', 1200, 1696),
  'res-cfm-2217-2018': capa('res-cfm-2217-2018', 'Resolução CFM nº 2.217/2018', 621, 886),
  'res-cfm-2473-2026': capa('res-cfm-2473-2026', 'Resolução CFM nº 2.473/2026', 1200, 1696),
  'matdoc': capa('matdoc', 'MaTDoc', 1200, 1696),
  'sgm-105-rev6': capa('sgm-105-rev6', 'SGM-105 REV 6 (NODAM)', 1200, 1698),
  'nordinavnatal-90-03': capa('nordinavnatal-90-03', 'NORDINAVNATAL nº 90-03', 1200, 1697),
  'rdm': capa('rdm', 'RDM (Regulamento Disciplinar para a Marinha)', 886, 1300),
};

/** Capa da DGPM-406 (página própria, components/DGPM406Guide.tsx). */
export const CAPA_DGPM406: CapaLegislacao = {
  src: 'dgpm406/capa.webp',
  alt: 'Capa da DGPM-406 (9ª Revisão)',
  largura: 1200,
  altura: 1696,
};

export const capaDaLegislacao = (id: string): CapaLegislacao | null => CAPAS_LEGISLACAO[id] ?? null;
