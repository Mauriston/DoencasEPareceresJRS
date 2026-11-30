// Ficheiro: utils/importacaoLoteIS.ts
// Importação em lote de IS já finalizadas a partir de CSV (botão exclusivo do Admin em Inspeções).
// Regras puras: leitor do CSV, laudo apto padrão, perito pelo AMP e proposta por linha (com horário retroativo
// no primeiro slot livre do perito). A gravação fica em services/firestoreInspecoes.ts (importarLoteIS).
// Design: docs/superpowers/specs/2026-11-30-importacao-lote-is-csv-design.md. Testes: utils/__tests__/importacaoLoteIS.test.ts.
import { normalizarNip } from './dados';
import { dataDoSinais, numeroDaIs } from './importacaoIS';
import { normalizarBusca } from './corposQuadros';
import { regraDaIS, type FormasConclusao, type TipoServico } from './validacaoLaudo';
import type { PeritoIS } from '../services/peritosIS';

export interface LinhaLoteIS {
  /** Nº da linha no arquivo (cabeçalho = 1). */
  linha: number;
  is: string; finalidade: string; nome: string; nip: string; amp: string; situacao: string;
  /** AAAA-MM-DD ou '' se ausente/ilegível. */
  inicio: string; laudo: string; tis: string;
}

const COLUNAS_OBRIGATORIAS = ['is', 'finalidade', 'nip', 'amp', 'inicio', 'laudo'] as const;
const ROTULOS: Record<string, string> = { is: 'IS', finalidade: 'Finalidade', nip: 'NIP', amp: 'AMP', inicio: 'Início', laudo: 'Laudo' };

const chaveColuna = (t: string): string => normalizarBusca(t).toLowerCase().replace(/[^a-z0-9]/g, '');

/** Divide o texto em linhas de campos, respeitando aspas ("" = aspas literal). */
const dividirCsv = (texto: string, sep: string): string[][] => {
  const linhas: string[][] = [];
  let campo = ''; let linha: string[] = []; let aspas = false;
  const fecharLinha = () => { linha.push(campo); campo = ''; linhas.push(linha); linha = []; };
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c === '"') { if (texto[i + 1] === '"') { campo += '"'; i++; } else aspas = false; } else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === sep) { linha.push(campo); campo = ''; }
    else if (c === '\n') fecharLinha();
    else if (c !== '\r') campo += c;
  }
  if (campo !== '' || linha.length) fecharLinha();
  return linhas;
};

/** Lê o CSV do lote. `erro` quando falta coluna obrigatória. Linhas totalmente em branco são descartadas. */
export const lerCsvLoteIS = (texto: string): { linhas: LinhaLoteIS[]; erro?: string } => {
  const limpo = texto.replace(/^﻿/, '');
  const primeira = limpo.split('\n', 1)[0] || '';
  const sep = (primeira.match(/;/g) || []).length >= (primeira.match(/,/g) || []).length ? ';' : ',';
  const todas = dividirCsv(limpo, sep);
  if (!todas.length) return { linhas: [], erro: 'Arquivo vazio.' };
  const idx: Record<string, number> = {};
  todas[0].forEach((c, i) => { const k = chaveColuna(c); if (k && !(k in idx)) idx[k] = i; });
  const faltam = COLUNAS_OBRIGATORIAS.filter(k => !(k in idx));
  if (faltam.length) return { linhas: [], erro: `Faltam colunas: ${faltam.map(k => ROTULOS[k]).join(', ')}.` };
  const get = (cols: string[], k: string) => (k in idx ? String(cols[idx[k]] ?? '').trim() : '');
  const linhas: LinhaLoteIS[] = [];
  todas.slice(1).forEach((cols, i) => {
    if (cols.every(c => !c.trim())) return;
    linhas.push({
      linha: i + 2,
      is: numeroDaIs(get(cols, 'is')), finalidade: get(cols, 'finalidade'), nome: get(cols, 'nome'),
      nip: normalizarNip(get(cols, 'nip')), amp: get(cols, 'amp'), situacao: get(cols, 'situacao'),
      inicio: dataDoSinais(get(cols, 'inicio')), laudo: dataDoSinais(get(cols, 'laudo')), tis: get(cols, 'tis'),
    });
  });
  return { linhas };
};

/**
 * Laudo apto padrão da finalidade: o 1º modelo de categoria "apto" dos `laudosPermitidos` da regra (finalidade + vínculo)
 * cujo único campo, se houver, é {{finalidade}} (preenchido com o nome da finalidade do app). Null se não houver.
 */
export const laudoAptoPadrao = (f: FormasConclusao, finalidade: string, vinculo: string, tipoServico?: TipoServico): string | null => {
  const chave = regraDaIS(f, finalidade, vinculo, tipoServico);
  const regra = chave ? f.regras[chave] : null;
  if (!regra) return null;
  for (const id of regra.laudosPermitidos) {
    const m = f.laudos[id];
    if (!m || m.categoria !== 'apto' || /\[|\{\{\(/.test(m.modelo)) continue;
    const campos = [...m.modelo.matchAll(/\{\{(\w+)\}\}/g)].map(x => x[1]);
    if (campos.some(c => c !== 'finalidade')) continue;
    return m.modelo.replace(/\{\{finalidade\}\}/g, finalidade.trim());
  }
  return null;
};

const palavras = (t: string): string[] => normalizarBusca(t).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

/**
 * Perito do app a partir da coluna AMP ("MPI/HNRE CASSUNDE"): o texto depois da junta, em palavras, cada uma prefixo de
 * alguma palavra de `usuario`+`nome` do perito (cobre nome truncado, como "JULIO CESA"). Null se casar 0 ou mais de 1.
 */
export const peritoDoAmp = (amp: string, peritos: PeritoIS[]): PeritoIS | null => {
  const alvo = palavras(String(amp || '').replace(/^\s*[A-Za-z]+\s*\/\s*[A-Za-z]+/, ''));
  if (!alvo.length) return null;
  const casam = peritos.filter(p => {
    const w = palavras(`${p.usuario} ${p.nome}`);
    return alvo.every(a => w.some(x => x.startsWith(a)));
  });
  return casam.length === 1 ? casam[0] : null;
};
