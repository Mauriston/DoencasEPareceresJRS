// Ficheiro: utils/legislacaoVirtual.ts
// Itens ESTÁTICOS da página Legislação que não dependem de documento no Firestore: a DGPM-406
// (9ª Rev) tem leitor próprio (components/DGPM406Guide.tsx) e aparece na aba DGPM mesmo sem
// documento. Se a coleção já trouxer um documento com o mesmo id, ele vale (o virtual não é injetado).
// Ordem: o item virtual entra IMEDIATAMENTE ANTES do primeiro item da sua aba (na aba DGPM, é o
// primeiro); sem item na aba, vai ao fim da lista. A inserção é estável: não reordena os demais.
import { ID_DGPM_406 } from '../config/routes';
import { grupoDaLegislacao } from './legislacao';
import type { LegislacaoDoc } from '../services/firestoreLegislacao';

export const DGPM_406_LEGISLACAO_ROTULO = 'DGPM-406 REV 9';
export const DGPM_406_LEGISLACAO_TITULO = 'Normas Reguladoras para Inspeções de Saúde na Marinha';

/** PDF integral da DGPM-406 no Storage (= NORMA_COMPLETA_PDF_PATH de services/firebaseStorageNormas.ts; repetido aqui para não puxar o Firebase). */
export const DGPM_406_PDF_PATH = 'dgpm406/dgpm-406-9rev.pdf';

/** Item virtual da DGPM-406; `imageUrl` = a da DGPM-310 quando ela existe na lista, senão a imagem padrão. */
export const itemVirtualDgpm406 = (imageUrl: string): LegislacaoDoc => ({
  id: ID_DGPM_406,
  ordem: 0,
  legislacao: DGPM_406_LEGISLACAO_ROTULO,
  titulo: DGPM_406_LEGISLACAO_TITULO,
  providencias: 'Normas Reguladoras para Inspeções de Saúde na Marinha (DGPM-406, 9ª Revisão): estrutura do subsistema médico-pericial, processos e procedimentos das inspeções de saúde, benefícios, recursos e anexos.',
  imageUrl,
  pdfPath: DGPM_406_PDF_PATH,
});

/** A lista do Firestore acrescida dos itens virtuais ausentes (sem alterar o array recebido). */
export const comItensVirtuais = (itens: LegislacaoDoc[], imagemPadrao: string): LegislacaoDoc[] => {
  if (itens.some(i => i.id === ID_DGPM_406)) return itens;
  const imagem = itens.find(i => i.id === 'dgpm-310-rev5')?.imageUrl;
  const virtual = itemVirtualDgpm406(imagem || imagemPadrao);
  const grupo = grupoDaLegislacao(virtual.id, virtual.legislacao);
  const pos = itens.findIndex(i => grupoDaLegislacao(i.id, i.legislacao) === grupo);
  return pos < 0 ? [...itens, virtual] : [...itens.slice(0, pos), virtual, ...itens.slice(pos)];
};
