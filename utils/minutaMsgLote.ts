// Ficheiro: utils/minutaMsgLote.ts
// "Minutar MSG em Lote" (card Pendências da Início): junta o resultado de várias IS numa só MSG, com o modelo
// "2. Resultado de mais de uma IS" (m02) salvo pelo Admin (utils/catalogoMinutasMSG.ts). Só IS de mesma finalidade e
// mesmos destinatários (PARA/INFO, tabela do Anexo M) entram juntas. A linha "UNO - …" do modelo é o molde do item,
// repetido por IS com UNO, DOIS, TRÊS…; as linhas-exemplo seguintes ("DOIS - …", "TRÊS…") saem.
// Testes: utils/__tests__/minutaMsgLote.test.ts. Design: docs/superpowers/specs/2026-11-30-minuta-msg-lote-design.md.
import { camposMinutaMsgIS, faltaDestinatario, normalizarCampos, type CamposMsgIS } from './mensagensIS';
import type { ISParaMinuta } from './minutasIS';
import {
  dataMensagem, inspecionadoMensagem, juntaMensagem, laudoMensagem, normalizarTexto, omMensagem, PRE, restricoesDaMensagem, usaMinutaIncapacidadeDefinitiva,
} from './minutaMensagemResultado';
import { preencherModelo } from './modelosMinutaMSG';

export interface EntradaLote {
  is: ISParaMinuta & { id: string; inspecionadoId?: string; dataConclusao?: string };
  /** OM, sexo e vínculo do cadastro do inspecionado (como no "Minutar MSG" de uma IS). */
  om?: string;
  feminino?: boolean;
  vinculo?: string;
}

export interface DestinoLote { finalidade: string; para: string; info: string }

/** Finalidade (como na MSG) e destinatários da IS; null quando não dá para agrupar (PARA/INFO a preencher ou minuta própria). */
export const destinoDaIS = (e: EntradaLote): DestinoLote | null => {
  if (usaMinutaIncapacidadeDefinitiva({ finalidade: e.is.finalidade, grupoFinalidade: e.is.grupoFinalidade, laudo: e.is.laudo })) return null;
  const c = camposMinutaMsgIS(e.is, { om: e.om, feminino: e.feminino, vinculo: e.vinculo });
  if (faltaDestinatario(c)) return null;
  return { finalidade: e.is.finalidade.trim().toUpperCase(), para: c.para, info: c.info };
};

const igual = (a: string, b: string) => normalizarTexto(a) === normalizarTexto(b);

/** Mesma finalidade e mesmos PARA/INFO. */
export const compativeis = (a: DestinoLote | null, b: DestinoLote | null): boolean =>
  !!a && !!b && igual(a.finalidade, b.finalidade) && igual(a.para, b.para) && igual(a.info, b.info);

const ORDINAIS = ['UNO', 'DOIS', 'TRÊS', 'QUATRO', 'CINCO', 'SEIS', 'SETE', 'OITO', 'NOVE', 'DEZ', 'ONZE', 'DOZE', 'TREZE', 'QUATORZE', 'QUINZE', 'DEZESSEIS', 'DEZESSETE', 'DEZOITO', 'DEZENOVE', 'VINTE'];
const ordinal = (i: number): string => ORDINAIS[i] ?? String(i + 1);

const RE_LINHA_ORDINAL = new RegExp(`^\\s*(${[...ORDINAIS, 'TRES'].join('|')})\\s*(?:[-–—]|…|\\.\\.\\.)`, 'i');
const RE_RESTRICOES = /\s*\(([^()]*\{\{\s*restricoes\s*\}\}[^()]*)\)/i;

const linhaDoItem = (molde: string, e: EntradaLote, i: number): string => {
  const d = e.is;
  const restricoes = restricoesDaMensagem({ grupoFinalidade: d.grupoFinalidade, restricoes: d.restricoes });
  const v: Record<string, string> = {
    is: String(d.is), finalidade: d.finalidade.trim().toUpperCase(), inspecionado: inspecionadoMensagem(d.inspecionado) || PRE('inspecionado'),
    om: omMensagem(e.om) || PRE('OM'), amp: juntaMensagem(d.amp, d.peritoNome), data_conclusao: dataMensagem(d.dataConclusao || d.dataLaudo) || PRE('data da conclusão'),
    laudo: laudoMensagem(d.laudo) || PRE('laudo'), tis: (d.tis || '').trim() || PRE('nº do TIS'), ds1a: (d.ds1a || '').trim() || PRE('código DS-1A'), restricoes,
  };
  // "(Deverá ser dispensada de …)": só com restrições (sem os parênteses); nas demais IS o trecho sai inteiro.
  const semTrecho = molde.replace(RE_RESTRICOES, restricoes ? ' $1' : '');
  return preencherModelo(semTrecho.replace(/^\s*[^\s-–—…]+/, ordinal(i)), v);
};

/**
 * MSG do lote a partir do modelo m02 (campos de, para, info, assunto, texto). FINALIDADE, PARA e INFO vêm da 1ª IS.
 * Lança Error se o texto do modelo não tiver a linha-molde ("UNO - …").
 */
export const camposMsgLote = (modelo: Record<string, string>, entradas: EntradaLote[]): CamposMsgIS => {
  const linhas = String(modelo.texto || '').replace(/\r\n/g, '\n').split('\n');
  const primeira = linhas.findIndex(l => RE_LINHA_ORDINAL.test(l));
  if (primeira < 0) throw new Error('O modelo "Resultado de mais de uma IS" não tem a linha-molde (UNO - …). Corrija em Administração › Modelos de Minuta MSG.');
  const molde = linhas[primeira];
  const base = entradas[0];
  const cb = camposMinutaMsgIS(base.is, { om: base.om, feminino: base.feminino, vinculo: base.vinculo });
  const topo: Record<string, string> = { finalidade: base.is.finalidade.trim().toUpperCase(), para: cb.para, info: cb.info };

  const saida: string[] = [];
  linhas.forEach((l, idx) => {
    if (idx === primeira) {
      entradas.forEach((e, i) => saida.push(linhaDoItem(molde, e, i)));
      // Do bloco de itens (UNO, DOIS…) de volta ao próximo item de 1º nível (ex.: BRAVO): uma linha em branco,
      // mesmo que o modelo não tenha uma ali — pulando as demais linhas-exemplo (DOIS, TRÊS…), que também somem,
      // para achar a próxima linha que sobrevive; sem duplicar quando o modelo já tem a linha em branco ali.
      let prox = idx + 1;
      while (prox < linhas.length && RE_LINHA_ORDINAL.test(linhas[prox])) prox++;
      if (linhas[prox] !== undefined && linhas[prox].trim() !== '') saida.push('');
    } else if (!RE_LINHA_ORDINAL.test(l)) saida.push(preencherModelo(l, topo));
  });
  return normalizarCampos({
    de: preencherModelo(modelo.de || '', topo), para: preencherModelo(modelo.para || '', topo), info: preencherModelo(modelo.info || '', topo),
    assunto: preencherModelo(modelo.assunto || '', topo), texto: saida.join('\n'),
  });
};
