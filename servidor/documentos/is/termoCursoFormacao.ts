// Ficheiro: servidor/documentos/is/termoCursoFormacao.ts
// Termo de Cientificação de Recurso da IS para conclusão de Curso de Formação (Ficha › Gerar Documento): mesmo layout
// do Termo de Recurso (servidor/documentos/is/termoRecurso.ts), com a declaração sem "pela JSD/COM3ºDN" (o requerimento
// vai ao Titular do SDP, DGPM-406 item 17.13.3 "b") e, como única observação, o texto da norma. Ajustes
// (config/documentosIS.termoCursoFormacao): titulo ("{{Finalidade}}") e observacao.
import { PERFIS_DOCUMENTO_IS, ROTULO_DOCUMENTO_IS } from '../../../utils/documentosIS';
import { AJUSTES_PADRAO_DOCUMENTOS_IS, ajustesDocumentoIS } from '../../../utils/ajustesDocumentosIS';
import { dataLaudoMilitar, htmlTermoRecurso, lista } from './termoRecurso';
import type { ContextoDocumentoIS, GeradorDocumentoIS } from './tipos';

type Dados = Record<string, never>;

export const OBSERVACAO_CURSO_FORMACAO = AJUSTES_PADRAO_DOCUMENTOS_IS.termoCursoFormacao.observacao;

export const htmlTermoCursoFormacaoIS = (ctx: ContextoDocumentoIS): string => {
  const aj = ajustesDocumentoIS('termoCursoFormacao', ctx.ajustes);
  return htmlTermoRecurso(ctx, {
    titulo: aj.titulo.replace(/\{\{\s*finalidade\s*\}\}/gi, ctx.is.finalidade).toUpperCase(),
    declaracao: ({ nome, dataLaudo, numero }) => `Eu, <b>${nome}</b>, <b>DECLARO</b> que fui cientificado sobre meu direito de requerer recurso relativo ao laudo exarado na data de <b>${dataLaudo}</b> pela JRS/HNRe na IS nº <b>${numero}</b>, sendo-me entregue uma via deste termo.`,
    avisos: lista(aj.observacao, [OBSERVACAO_CURSO_FORMACAO]),
    nomeDocumento: `Termo de Cientificação de Recurso - IS ${ctx.is.is}`,
  });
};

export const gerador: GeradorDocumentoIS<Dados> = {
  tipo: 'termoCursoFormacao',
  titulo: ROTULO_DOCUMENTO_IS.termoCursoFormacao,
  perfis: PERFIS_DOCUMENTO_IS.termoCursoFormacao,
  assinante: 'presidente',
  validar: () => ({}),
  dadosTeste: () => ({}),
  gerarHtml: (_d, ctx) => htmlTermoCursoFormacaoIS(ctx),
  email: (_d, ctx) => ({
    paragrafos: [
      `Segue em anexo o Termo de Cientificação de Recurso referente ao laudo da IS nº ${ctx.is.is} fim ${ctx.is.finalidade}${dataLaudoMilitar(ctx.is.dataLaudo) ? `, exarado em ${dataLaudoMilitar(ctx.is.dataLaudo)}` : ''}.`,
      'Os procedimentos para requerer o recurso constam no próprio termo.',
    ],
  }),
};
