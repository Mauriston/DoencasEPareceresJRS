// Ficheiro: components/protocolos/catalogo.ts
// Protocolos Clínico-Assistenciais do HNRe (2025) COM o texto: é o índice de ./indice.ts
// (capa, 18 seções e 35 protocolos) acrescido do Markdown de content/protocolos-hnre/*.md.
// Só a página (components/ProtocolosGuide.tsx, carregada sob demanda) importa este arquivo —
// quem precisa apenas dos rótulos, como a busca global, importa ./indice.ts.
import { PROTOCOLOS_INDICE, SECOES_INDICE, type ProtocoloIndice, type SecaoIndice } from './indice';

export { CAPA } from './indice';
export type { ProtocoloIndice, SecaoIndice };

const textos = import.meta.glob('../../content/protocolos-hnre/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const texto = (arquivo: string): string => {
  const chave = Object.keys(textos).find(k => k.endsWith(`/${arquivo}`));
  return chave ? textos[chave] : '';
};

export interface Protocolo extends ProtocoloIndice {
  markdown: string;
}

export interface SecaoProtocolos extends SecaoIndice {
  protocolos: Protocolo[];
}

// Um único objeto por protocolo, compartilhado por SECOES e PROTOCOLOS: a página compara por
// identidade (PROTOCOLOS.indexOf(item)) para saber o anterior e o próximo.
export const SECOES: SecaoProtocolos[] = SECOES_INDICE.map(secao => ({
  ...secao,
  protocolos: secao.protocolos.map(p => ({ ...p, markdown: texto(p.arquivo) })),
}));

/** Todos os protocolos, na ordem do documento. */
export const PROTOCOLOS: Protocolo[] = SECOES.flatMap(s => s.protocolos);

export const protocoloPorId = (id: string | null | undefined): Protocolo =>
  PROTOCOLOS.find(p => p.id === id) ?? PROTOCOLOS[0];

/** Índice do protocolo no documento, ou -1 quando o id não é de um protocolo (ex.: a capa). */
export const posicaoDoProtocolo = (id: string | null | undefined): number =>
  PROTOCOLOS.findIndex(p => p.id === id);

export { PROTOCOLOS_INDICE, SECOES_INDICE };
