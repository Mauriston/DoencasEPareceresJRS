// Ficheiro: utils/escalaPdf.ts
// Leitura (pura, testada em utils/__tests__/escalaPdf.test.ts) dos PDFs mensais da escala do SPA:
//  - "ESCALA SUPERVISÃO MÉDICA DO SPA": grade de calendário (domingo a sábado); cada dia traz "SVÇ: nome" e
//    "Retém nome". As células são ligadas à data pela coluna (posição x) do cabeçalho "DD/mmm.";
//  - "ESCALA GERAL DOS MÉDICOS": uma linha por dia (DIA DO MÊS, DIA DA SEMANA, SPA DIA x2, SPA NOITE x2,
//    RETÉM DIA, RETÉM NOITE), cada nome na sua coluna.
// Os nomes são gravados no formato curto do app (formatarNomeEscala): posto em maiúsculas + nome em Title Case,
// sem "(RM2-Md)": "2T (RM2-Md) MIKHAEL" vira "2T Mikhael" (acentos como impressos).
// A entrada dos parsers são itens de texto posicionados ({ str, x, y }, como o pdf.js entrega), pois a grade
// só se resolve com a posição. O pdf.js em si fica em services/escalaPdf.ts.
import { normalizarTexto } from './dados';
import type { EscalaDia } from '../services/firestoreEscala';

export type TipoEscalaPdf = 'supervisao' | 'spa';

export interface ResultadoPdfEscala {
  tipo: TipoEscalaPdf;
  /** AAAA-MM. */
  mes: string;
  dias: EscalaDia[];
  avisos: string[];
  origem?: 'texto' | 'ia';
}

/** Item de texto do PDF; `x`/`y` em pontos (y cresce para cima, como no pdf.js) e `w` a largura. */
export interface ItemTextoPdf { str: string; x: number; y: number; w?: number }

const MESES_ABREV = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MESES_NOME = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const pad = (n: number) => String(n).padStart(2, '0');
const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const TOL_Y = 3;

/** Dias do mês AAAA-MM. */
export const diasNoMes = (mes: string): number => { const [a, m] = mes.split('-').map(Number); return new Date(a, m, 0).getDate(); };

/** Tipo da escala pelo título do PDF; null se não reconhecer. */
export const detectarTipoEscala = (texto: string): TipoEscalaPdf | null => {
  const t = semAcento(texto).toUpperCase().replace(/\s+/g, ' ');
  if (/SUPERVISAO MEDICA/.test(t)) return 'supervisao';
  if (/ESCALA GERAL DOS MEDICOS/.test(t)) return 'spa';
  return null;
};

/** Mês da escala ("Novembro 2026", "NOV2026", "nov/2026") → "2026-11"; null se não achar. */
export const lerMesEscala = (texto: string): string | null => {
  const t = semAcento(texto).toLowerCase();
  const nomes = [...MESES_NOME, ...MESES_ABREV].join('|');
  const m = new RegExp(`\\b(${nomes})\\.?\\s*[/-]?\\s*(20\\d{2})\\b`).exec(t);
  if (!m) return null;
  const i = MESES_NOME.indexOf(m[1]) >= 0 ? MESES_NOME.indexOf(m[1]) : MESES_ABREV.indexOf(m[1]);
  return `${m[2]}-${pad(i + 1)}`;
};

/** Itens → texto corrido, linha a linha (de cima para baixo, da esquerda para a direita). */
export const itensParaTexto = (itens: ItemTextoPdf[]): string => {
  const linhas: { y: number; itens: ItemTextoPdf[] }[] = [];
  [...itens].sort((a, b) => b.y - a.y).forEach(it => {
    const l = linhas.find(x => Math.abs(x.y - it.y) <= TOL_Y);
    if (l) l.itens.push(it); else linhas.push({ y: it.y, itens: [it] });
  });
  return linhas.map(l => normalizarTexto(l.itens.sort((a, b) => a.x - b.x).map(i => i.str).join(' '))).filter(Boolean).join('\n');
};

const RE_POSTO_INICIAL = /^(?:[1-3]T|CT|CC|CF|CMG|CA|VA|AE|SO|[1-3]S[GT]|CB|MN|SD)$/i;
const CONECTORES = new Set(['de', 'da', 'do', 'dos', 'das', 'e']);

/** Nome como impresso → formato curto do app: "2T (RM2-Md) MIKHAEL" → "2T Mikhael"; "CT NÉLIA NOGUEIRA" → "CT Nélia Nogueira". */
export const formatarNomeEscala = (bruto: string): string => {
  const palavras = normalizarTexto(String(bruto ?? '').replace(/\([^)]*\)/g, ' ')).split(' ').filter(Boolean);
  const cap = (w: string) => w.toLocaleLowerCase('pt-BR').replace(/(^|-)(\p{L})/gu, (_, a, b) => a + b.toLocaleUpperCase('pt-BR'));
  return palavras.map((w, i) => {
    if (i === 0 && RE_POSTO_INICIAL.test(w)) return w.toUpperCase();
    if (i > 0 && CONECTORES.has(w.toLocaleLowerCase('pt-BR'))) return w.toLocaleLowerCase('pt-BR');
    return cap(w);
  }).join(' ');
};

const naMesmaLinha = (a: ItemTextoPdf, b: ItemTextoPdf) => Math.abs(a.y - b.y) <= TOL_Y;
const naoVazio = (i: ItemTextoPdf) => normalizarTexto(i.str) !== '';

// ---------------------------------------------------------------- supervisão

const RE_DATA = /^(\d{1,2})\/(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\.?$/i;
const RE_SVC = /^SV[ÇC]:?$/i;
const RE_RETEM = /^RET[ÉE]M:?$/i;
/** Distância média do início da célula ("SVÇ:") ao centro do cabeçalho "DD/mmm." da mesma coluna. */
const DESLOC_COLUNA = 40;

/**
 * Grade da supervisão: liga "SVÇ:" e "Retém" ao cabeçalho "DD/mmm." pela coluna (x). Datas de outro mês
 * (a grade completa as semanas) e células vazias são descartadas; o bloco de assinaturas é ignorado.
 */
export const parseSupervisao = (itens: ItemTextoPdf[], mes: string): EscalaDia[] => {
  const mesNum = Number(mes.split('-')[1]);
  const cab = itens.map(i => ({ i, m: RE_DATA.exec(normalizarTexto(i.str)) })).filter(c => c.m)
    .map(c => ({ dia: Number(c.m![1]), mes: MESES_ABREV.indexOf(c.m![2].toLowerCase()) + 1, x: c.i.x, y: c.i.y }));
  // faixas: uma por linha de cabeçalhos (a semana), de cima para baixo
  const faixas: { y: number; cab: typeof cab }[] = [];
  [...cab].sort((a, b) => b.y - a.y).forEach(c => {
    const f = faixas.find(x => Math.abs(x.y - c.y) <= TOL_Y);
    if (f) f.cab.push(c); else faixas.push({ y: c.y, cab: [c] });
  });
  const rotulos = itens.filter(i => RE_SVC.test(normalizarTexto(i.str)) || RE_RETEM.test(normalizarTexto(i.str)));
  const porData = new Map<string, EscalaDia>();

  faixas.forEach((f, k) => {
    const limiteInf = k + 1 < faixas.length ? faixas[k + 1].y : -Infinity;
    rotulos.filter(r => r.y < f.y && r.y > limiteInf).forEach(r => {
      const col = f.cab.reduce((m, c) => Math.abs(c.x - DESLOC_COLUNA - r.x) < Math.abs(m.x - DESLOC_COLUNA - r.x) ? c : m);
      if (col.mes !== mesNum) return;
      const proximo = rotulos.filter(o => o !== r && naMesmaLinha(o, r) && o.x > r.x).reduce((m, o) => Math.min(m, o.x), Infinity);
      const nome = formatarNomeEscala(itens.filter(i => naoVazio(i) && naMesmaLinha(i, r) && i.x > r.x + 1 && i.x < proximo && !rotulos.includes(i))
        .sort((a, b) => a.x - b.x).map(i => i.str).join(' '));
      if (!nome) return;
      const data = `${mes}-${pad(col.dia)}`;
      const d = porData.get(data) ?? { data };
      const campo = RE_SVC.test(normalizarTexto(r.str)) ? 'supervisor' : 'retemSupervisao';
      if (!d[campo]) d[campo] = nome;
      porData.set(data, d);
    });
  });
  return [...porData.values()].sort((a, b) => a.data.localeCompare(b.data));
};

// ---------------------------------------------------------------- escala geral (SPA)

const RE_SEMANA = /^(DOMINGO|SEGUNDA|TER[ÇC]A|QUARTA|QUINTA|SEXTA|S[ÁA]BADO)/i;
const RE_COLUNA = /^(SPA DIA|SPA NOITE|RET[ÉE]M DIA|RET[ÉE]M NOITE)$/i;
/** Início de um nome: posto (1T, 2T, CT, CC, CF, CMG...). */
const RE_POSTO = /^(?:[1-3]T|CT|CC|CF|CMG|CA|VA|AE|SO|[1-3]S[GT]|CB|MN|SD)\b/i;
const RE_INICIO_NOME = /(?=(?:^|\s)(?:[1-3]T|CT|CC|CF|CMG|CA|VA|AE|SO|[1-3]S[GT]|CB|MN|SD)\s)/i;

/**
 * Escala geral: uma linha por dia (primeira coluna 1–31). Cada nome vai para a coluna do cabeçalho mais
 * próxima (dia[2], noite[2], retemDia, retemNoite); sem cabeçalhos legíveis, separa pelo posto, na ordem das colunas.
 */
export const parseSpa = (itens: ItemTextoPdf[], mes: string): EscalaDia[] => {
  const total = diasNoMes(mes);
  const centro = (i: ItemTextoPdf) => i.x + (i.w ?? 0) / 2;
  const colunas = itens.filter(i => RE_COLUNA.test(normalizarTexto(i.str))).map(centro).sort((a, b) => a - b);
  const temColunas = colunas.length === 6;
  const xDia = temColunas ? colunas[0] - 50 : 150;
  const diasLinha = itens.filter(i => /^\d{1,2}$/.test(normalizarTexto(i.str)) && i.x < xDia && Number(i.str) >= 1 && Number(i.str) <= 31);
  const porData = new Map<string, EscalaDia>();

  diasLinha.forEach(di => {
    const n = Number(normalizarTexto(di.str));
    if (n > total) return;
    const linha = itens.filter(i => i !== di && naoVazio(i) && naMesmaLinha(i, di) && i.x > di.x && !RE_SEMANA.test(normalizarTexto(i.str)))
      .sort((a, b) => a.x - b.x);
    const cel: string[] = ['', '', '', '', '', ''];
    if (temColunas) {
      linha.forEach(i => {
        const k = colunas.reduce((m, c, idx) => Math.abs(c - centro(i)) < Math.abs(colunas[m] - centro(i)) ? idx : m, 0);
        cel[k] = `${cel[k]} ${i.str}`.trim();
      });
    } else {
      normalizarTexto(linha.map(i => i.str).join(' ')).split(RE_INICIO_NOME).map(normalizarTexto).filter(Boolean).slice(0, 6).forEach((nome, k) => { cel[k] = nome; });
    }
    for (let k = 0; k < 6; k++) cel[k] = formatarNomeEscala(cel[k]);
    if (!cel.some(Boolean)) return;
    const data = `${mes}-${pad(n)}`;
    if (porData.has(data)) return;
    const dia = [cel[0], cel[1]].filter(Boolean), noite = [cel[2], cel[3]].filter(Boolean);
    porData.set(data, {
      data,
      ...(dia.length ? { dia } : {}),
      ...(noite.length ? { noite } : {}),
      ...(cel[4] ? { retemDia: cel[4] } : {}),
      ...(cel[5] ? { retemNoite: cel[5] } : {}),
    });
  });
  return [...porData.values()].sort((a, b) => a.data.localeCompare(b.data));
};

// ---------------------------------------------------------------- validação e mescla

const nomesDoDia = (d: EscalaDia): string[] => [d.supervisor, d.retemSupervisao, ...(d.dia ?? []), d.retemDia, ...(d.noite ?? []), d.retemNoite].filter((n): n is string => !!n);

/** Avisos (não bloqueiam): datas fora do mês, repetidas, contagem de dias, nome sem posto, plantão com mais de 2 médicos. */
export const validarEscalaPdf = (r: Pick<ResultadoPdfEscala, 'mes' | 'dias'>): string[] => {
  const av: string[] = [];
  const vistas = new Set<string>();
  const rotulo = (data: string) => data.split('-').reverse().join('/');
  r.dias.forEach(d => {
    if (!d.data.startsWith(`${r.mes}-`)) av.push(`Data ${rotulo(d.data)} fora do mês ${r.mes.split('-').reverse().join('/')}.`);
    if (vistas.has(d.data)) av.push(`Data ${rotulo(d.data)} repetida.`);
    vistas.add(d.data);
    if ((d.dia?.length ?? 0) > 2 || (d.noite?.length ?? 0) > 2) av.push(`${rotulo(d.data)}: mais de 2 médicos no plantão.`);
    nomesDoDia(d).filter(n => !RE_POSTO.test(n)).forEach(n => av.push(`${rotulo(d.data)}: "${n}" não começa com o posto.`));
  });
  const esperado = diasNoMes(r.mes);
  const dentro = new Set(r.dias.map(d => d.data).filter(x => x.startsWith(`${r.mes}-`))).size;
  if (dentro !== esperado) av.push(`${dentro} dia(s) lido(s); o mês tem ${esperado}. Confira a prévia.`);
  return av;
};

/** Junta duas listas de dias por data; o que vier em `b` (não vazio) prevalece sobre `a`. Em ordem de data. */
export const mesclarDias = (a: EscalaDia[], b: EscalaDia[]): EscalaDia[] => {
  const m = new Map<string, EscalaDia>();
  [...a, ...b].forEach(d => {
    const base: EscalaDia = m.get(d.data) ?? { data: d.data };
    (Object.keys(d) as (keyof EscalaDia)[]).forEach(k => {
      const v = d[k];
      if (v === undefined || v === '' || (Array.isArray(v) && v.length === 0)) return;
      (base as unknown as Record<string, unknown>)[k] = v;
    });
    m.set(d.data, base);
  });
  return [...m.values()].sort((x, y) => x.data.localeCompare(y.data));
};

/** Lê os itens de um PDF de escala: tipo, mês, dias e avisos; null se o título/mês não forem reconhecidos. */
export const lerItensEscala = (itens: ItemTextoPdf[], mesPadrao?: string): ResultadoPdfEscala | null => {
  const texto = itensParaTexto(itens);
  const tipo = detectarTipoEscala(texto);
  const mes = lerMesEscala(texto) ?? mesPadrao ?? null;
  if (!tipo || !mes) return null;
  const dias = tipo === 'supervisao' ? parseSupervisao(itens, mes) : parseSpa(itens, mes);
  return { tipo, mes, dias, avisos: validarEscalaPdf({ mes, dias }), origem: 'texto' };
};
