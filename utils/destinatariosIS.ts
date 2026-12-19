// Ficheiro: utils/destinatariosIS.ts
// Roteamento dos destinatários (PARA e INFO) das mensagens de conclusão de IS.
//
// Fonte normativa: DGPM-406 (9ª Rev.), Anexo M, item 2. A tabela vem da planilha única DGPM-406/SINAIS
// (aba AnexoM, exportada como data/anexoM.json — uma linha por finalidade × vínculo × laudo) — FONTE ÚNICA
// usada por:
//   • página Inspeções (minuta de resultado, determinística — este módulo);
//   • página Mensagens (o Gemini/Firebase AI Logic recebe a mesma tabela no prompt, config/promptsIA.ts);
//   • sugestão por IA quando este módulo não decide sozinho (services/destinatariosIA.ts: a IA só escolhe
//     as CHAVES da tabela — finalidade, situação, laudo — e o PARA/INFO sai sempre daqui).
// A nomenclatura da finalidade é única (igual à do cadastro da IS): civil/militar/SMI etc. já são finalidades
// distintas no catálogo (ex.: "VERIFICAÇÃO DE DEFICIÊNCIA FUNCIONAL - MILITAR" vs "- SERVIDOR CIVIL" vs
// "- SMI"), então o casamento finalidade→tabela é só um match exato — sem tradução de nomes.
// Para atualizar: edite a planilha, exporte o JSON (data/anexoM.json) e substitua o arquivo.
//
// Hierarquia: finalidadeIS → vínculo (um ou mais do inspecionado) → laudo ("Any" = qualquer laudo) → { para, info }.
import anexoMData from '../data/anexoM.json';

export interface LaudoDestino { laudo: string; para: string; info: string }
export interface SituacaoDestino { situacaoInspecionado: string; laudos: LaudoDestino[] }
export interface FinalidadeDestino { finalidadeIS: string; situacoes: SituacaoDestino[] }

interface LinhaAnexoM { finalidade: string; vinculo: string[]; laudo: string; destinatarioPara: string; destinatarioInfo: string | null }

/** Situação/vínculo do inspecionado, na grafia exata da planilha AnexoM. */
export type Situacao = 'Carreira' | 'Temporário' | 'Inativo' | 'Pensionista' | 'Dependente' | 'Dependente (ativa)' | 'Dependente (inativo)' | 'Outros';

const situacaoVinculos = new Map<SituacaoDestino, Situacao[]>();
const TABELA_DESTINATARIOS: FinalidadeDestino[] = (() => {
  const porFinalidade = new Map<string, Map<string, SituacaoDestino>>();
  for (const l of anexoMData as LinhaAnexoM[]) {
    let situacoes = porFinalidade.get(l.finalidade);
    if (!situacoes) { situacoes = new Map(); porFinalidade.set(l.finalidade, situacoes); }
    const chaveVinculo = l.vinculo.join(', ');
    let s = situacoes.get(chaveVinculo);
    if (!s) {
      s = { situacaoInspecionado: chaveVinculo, laudos: [] };
      situacoes.set(chaveVinculo, s);
      situacaoVinculos.set(s, l.vinculo as Situacao[]);
    }
    s.laudos.push({ laudo: l.laudo, para: l.destinatarioPara, info: l.destinatarioInfo ?? '' });
  }
  return Array.from(porFinalidade, ([finalidadeIS, situacoes]) => ({ finalidadeIS, situacoes: Array.from(situacoes.values()) }));
})();

/** Minúsculas, sem acentos e com espaços simples — para comparar textos de finalidade/situação/laudo. */
export const normalizarTexto = (s: string): string =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** "Null" ou vazio na tabela → "—" (sem destinatário de informação). */
export const destinoExibido = (v: string | undefined): string => {
  const t = (v || '').trim();
  return !t || /^null$/i.test(t) ? '—' : t;
};

// ---------------------------------------------------------------------------
// Nível 1 — finalidade
// ---------------------------------------------------------------------------

const acharFinalidade = (nome: string): FinalidadeDestino | undefined =>
  TABELA_DESTINATARIOS.find(f => normalizarTexto(f.finalidadeIS) === normalizarTexto(nome));

/**
 * Finalidade cadastrada na IS → `finalidadeIS` da tabela (nomenclatura única: só precisa de nome igual, sem
 * acento/caixa/espaço extra). `grupoFinalidade` não é mais usado (mantido só por compatibilidade de chamada).
 * Devolve null quando a tabela do Anexo M não cobre a finalidade.
 */
export const finalidadeDaTabela = (finalidade: string, _grupoFinalidade?: string): string | null =>
  acharFinalidade(finalidade)?.finalidadeIS ?? null;

// ---------------------------------------------------------------------------
// Nível 2 — situação do inspecionado
// ---------------------------------------------------------------------------

export interface ContextoDestinatarios {
  /** Vínculo do cadastro (Carreira/Temporário/Inativo/Pensionista/Dependente/Outros). */
  vinculo?: string;
  /** Texto do inspecionado ("1T (RM2-Md) …"): RM2 indica temporário. */
  inspecionado?: string;
  /** Situação já conhecida, na grafia da tabela (ex.: escolhida pela IA ou pelo perito). */
  situacao?: string;
  /** Dependente: o titular é inativo (true) ou da ativa (false). */
  titularInativo?: boolean;
  /** Não usado (mantido só por compatibilidade de chamada). */
  grupoFinalidade?: string;
}

/** Serviço citado no resultado (SAM, SMV, SMI, SPG). */
export type ServicoLaudo = 'SAM' | 'SMV' | 'SMI' | 'SPG';
export type TipoLaudo = 'apto' | 'apto_restricoes' | 'incapaz_temporario' | 'incapaz_definitivo' | 'incapaz_especialidade';

/** Início do laudo (1º laudo, se houver vários com " / "), sem período, "em prorrogação" e parênteses. */
const inicioDoLaudo = (laudo: string): string =>
  normalizarTexto(laudo.split(/\s\/\s|\r?\n/)[0] || '')
    .replace(/[()]/g, ' ')
    .replace(/,?\s*(necessitando\b|(por|pelo prazo de|durante)\s+(\d+|um|dois|tres|seis|trinta|sessenta|noventa|cento)\b)[^,;.]*/g, ' ')
    .replace(/,?\s*em prorrogacao\b\.*/g, ' ')
    .replace(/\.{2,}/g, ' ')
    .replace(/\s+/g, ' ').trim();

const emProrrogacao = (laudo: string): boolean => /\bem prorrogacao\b/.test(normalizarTexto(laudo));

/** Tipo de laudo pelo início do texto ("Apto com restrições por 90 dias" → apto_restricoes). */
export const tipoDoLaudo = (laudo: string): TipoLaudo | null => {
  const l = inicioDoLaudo(laudo);
  if (/^(continua )?(incapaz|inapto)\w* definitiv\w* para (o exercicio d)?a especialidade/.test(l)) return 'incapaz_especialidade';
  if (/^(continua )?(incapaz|inapto)\w* (temporari|por tempo determinado)/.test(l)) return 'incapaz_temporario';
  if (/^(continua )?(incapaz|inapto)\w* definitiv/.test(l) || /^incapacidade definitiva/.test(l)) return 'incapaz_definitivo';
  if (/^apto\b/.test(l)) return /\bcom restri/.test(l) ? 'apto_restricoes' : 'apto';
  return null;
};

export const servicoNoLaudo = (laudo: string): ServicoLaudo | null => {
  const m = /\b(sam|smv|smi|spg)\b/.exec(inicioDoLaudo(laudo));
  return m ? (m[1].toUpperCase() as ServicoLaudo) : null;
};

/**
 * Situações candidatas do inspecionado: grupos em ordem de preferência; dentro de um grupo, alternativas que
 * precisam levar ao mesmo destino (ex.: dependente sem saber se o titular é da ativa ou inativo).
 * Temporário também é militar da ativa: se a finalidade só tiver "Militares da ativa", ela vale.
 * Vazio = situação desconhecida.
 */
export const situacoesDoInspecionado = (finalidade: string, laudo: string, ctx: ContextoDestinatarios): Situacao[][] => {
  if (ctx.situacao) return [[ctx.situacao as Situacao]];
  const servico = servicoNoLaudo(laudo);
  if (ctx.vinculo === 'Outros' || servico === 'SPG') return [['Outros']];
  if (ctx.vinculo === 'Pensionista') return [['Pensionista']];
  if (ctx.vinculo === 'Dependente') {
    if (ctx.titularInativo === true) return [['Dependente (inativo)'], ['Dependente']];
    if (ctx.titularInativo === false) return [['Dependente (ativa)'], ['Dependente']];
    return [['Dependente'], ['Dependente (ativa)', 'Dependente (inativo)']];
  }
  if (ctx.vinculo === 'Inativo') return [['Inativo']];
  if (ctx.vinculo === 'Temporário' || /\brm2\b/i.test(ctx.inspecionado || '') || servico === 'SMV' || servico === 'SMI') return [['Temporário'], ['Carreira']];
  if (ctx.vinculo === 'Carreira' || servico === 'SAM') return [['Carreira']];
  return [];
};

/** Serviço implícito na situação (o laudo da IS costuma omitir: "Apto com restrições por 90 dias"). */
const servicoDaSituacao = (s: Situacao | undefined): ServicoLaudo | null =>
  s === 'Carreira' ? 'SAM' : s === 'Temporário' ? 'SMV' : s === 'Outros' ? 'SPG' : null;

/** Resultado na grafia da tabela (ex.: "Apto para o SAM com restrições"). */
export const resultadoDaTabela = (tipo: TipoLaudo, servico: ServicoLaudo | null): string | null => {
  if (tipo === 'incapaz_especialidade') return 'Incapaz definitivamente para a especialidade';
  if (!servico) return null;
  switch (tipo) {
    case 'apto': return `Apto para o ${servico}`;
    case 'apto_restricoes': return `Apto para o ${servico} com restrições`;
    case 'incapaz_temporario': return `Incapaz temporariamente para o ${servico}`;
    case 'incapaz_definitivo': return `Incapaz definitivamente para o ${servico}`;
  }
};

// ---------------------------------------------------------------------------
// Nível 3 — laudo
// ---------------------------------------------------------------------------

export interface Destinatarios {
  para: string;
  info: string;
  /**
   * 'tabela': linha da tabela ("Any" ou laudo correspondente). 'analogia': a tabela não tem o laudo exato, mas
   * "Apto" ⇄ "Apto … com restrições" do mesmo serviço, ou todas as linhas do mesmo serviço, dão o mesmo destino.
   */
  regra: 'tabela' | 'analogia';
  /** Chaves usadas na tabela (rastreabilidade). */
  finalidadeIS: string;
  situacaoInspecionado: string;
  laudo: string;
}

const chaveLaudo = (s: string) => ({ texto: inicioDoLaudo(s), prorrogacao: emProrrogacao(s) });

/** Linha de laudo correspondente dentro de uma situação. */
const laudoNaSituacao = (sit: SituacaoDestino, laudo: string, situacao: Situacao | undefined): { linha: LaudoDestino; regra: Destinatarios['regra'] } | null => {
  const qualquer = sit.laudos.find(l => /^any$/i.test(l.laudo.trim()));
  if (qualquer) return { linha: qualquer, regra: 'tabela' };
  const alvo = chaveLaudo(laudo);
  const achar = (texto: string) => {
    const iguais = sit.laudos.filter(l => chaveLaudo(l.laudo).texto === texto);
    return iguais.find(l => chaveLaudo(l.laudo).prorrogacao === alvo.prorrogacao) ?? iguais.find(l => !chaveLaudo(l.laudo).prorrogacao);
  };
  // 1) Texto do laudo igual ao da tabela (ex.: "Apto A", "Incapaz B1", "Apto com restrições").
  const literal = achar(alvo.texto);
  if (literal) return { linha: literal, regra: 'tabela' };
  // 2) Forma canônica: tipo + serviço (do laudo ou da situação) + "com amparo legal".
  const tipo = tipoDoLaudo(laudo);
  if (!tipo) return null;
  const servico = servicoNoLaudo(laudo) ?? servicoDaSituacao(situacao);
  const base = resultadoDaTabela(tipo, servico);
  if (!base) return null;
  const amparo = /\bcom amparo legal\b/.test(alvo.texto) ? ' com amparo legal' : '';
  const canonica = achar(normalizarTexto(base + amparo));
  if (canonica) return { linha: canonica, regra: 'tabela' };
  // 3) Analogia: "Apto" ⇄ "Apto … com restrições" do mesmo serviço.
  if (servico && (tipo === 'apto' || tipo === 'apto_restricoes')) {
    const par = achar(normalizarTexto(resultadoDaTabela(tipo === 'apto' ? 'apto_restricoes' : 'apto', servico)!));
    if (par) return { linha: par, regra: 'analogia' };
  }
  // 4) Analogia: todas as linhas do mesmo serviço concordam.
  if (servico) {
    // Linhas "com amparo legal"/"em prorrogação" só valem se o laudo também disser isso.
    const doServico = sit.laudos.filter(l => {
      const k = chaveLaudo(l.laudo);
      return new RegExp(`\\b${servico}\\b`).test(l.laudo) && k.prorrogacao === alvo.prorrogacao && (!/\bamparo legal\b/.test(k.texto) || !!amparo);
    });
    const unicos = new Set(doServico.map(l => `${destinoExibido(l.para)}|${destinoExibido(l.info)}`));
    if (doServico.length && unicos.size === 1) return { linha: doServico[0], regra: 'analogia' };
  }
  return null;
};

const montar = (f: FinalidadeDestino, s: SituacaoDestino, r: { linha: LaudoDestino; regra: Destinatarios['regra'] }): Destinatarios => ({
  para: destinoExibido(r.linha.para), info: destinoExibido(r.linha.info), regra: r.regra,
  finalidadeIS: f.finalidadeIS, situacaoInspecionado: s.situacaoInspecionado, laudo: r.linha.laudo,
});

/**
 * PARA e INFO da mensagem de conclusão pela tabela do Anexo M: finalidade → situação do inspecionado → laudo
 * (ignorando o período das restrições). Devolve null quando a tabela não decide sem ambiguidade — a minuta
 * fica com "[preencher]" e a tela oferece a sugestão por IA.
 */
export const destinatariosDaMensagem = (finalidade: string, laudo: string, ctx: ContextoDestinatarios = {}): Destinatarios | null => {
  const chave = finalidadeDaTabela(finalidade, ctx.grupoFinalidade);
  if (!chave) return null;
  const f = acharFinalidade(chave);
  if (!f) return null;
  const grupos = situacoesDoInspecionado(finalidade, laudo, ctx);

  const resolver = (s: SituacaoDestino, sit: Situacao | undefined) => {
    const r = laudoNaSituacao(s, laudo, sit);
    return r ? montar(f, s, r) : null;
  };
  /** Todas as opções precisam existir e concordar no PARA/INFO. */
  const unanime = (ds: (Destinatarios | null)[], regra?: Destinatarios['regra']): Destinatarios | null => {
    if (!ds.length || !ds.every(Boolean) || new Set(ds.map(d => `${d!.para}|${d!.info}`)).size !== 1) return null;
    return ds.length > 1 ? { ...ds[0]!, regra: regra ?? 'analogia' } : ds[0];
  };

  // Situação conhecida: o primeiro grupo de candidatas presente na finalidade.
  for (const grupo of grupos) {
    const presentes = grupo
      .map(c => ({ c, s: f.situacoes.find(x => (situacaoVinculos.get(x) ?? []).includes(c)) }))
      .filter((x): x is { c: Situacao; s: SituacaoDestino } => !!x.s);
    if (!presentes.length) continue;
    if (presentes.length < grupo.length) return null; // alternativa sem linha na tabela: ambíguo
    return unanime(presentes.map(x => resolver(x.s, x.c)));
  }
  // Finalidade com uma só situação: vale para qualquer inspecionado.
  if (f.situacoes.length === 1) {
    const s = f.situacoes[0];
    return resolver(s, grupos[0]?.[0] ?? situacaoVinculos.get(s)?.[0]);
  }
  // Várias situações e inspecionado indefinido: só decide se todas levam ao mesmo destino.
  if (grupos.length) return null;
  return unanime(f.situacoes.map(s => resolver(s, situacaoVinculos.get(s)?.[0])));
};

/**
 * Busca direta pelas três chaves (como a IA as devolve). Situação/laudo aceitam variações de caixa e acento;
 * laudo que não seja um rótulo exato passa pela mesma correspondência do roteador.
 */
export const destinatariosPorChaves = (finalidadeIS: string, situacaoInspecionado: string, laudo: string): Destinatarios | null => {
  const f = acharFinalidade(finalidadeIS);
  if (!f) return null;
  const s = f.situacoes.find(x => normalizarTexto(x.situacaoInspecionado) === normalizarTexto(situacaoInspecionado));
  if (!s) return null;
  const r = laudoNaSituacao(s, laudo, situacaoVinculos.get(s)?.[0]);
  return r ? montar(f, s, r) : null;
};

/** JSON compacto da tabela para o prompt da IA. */
export const tabelaDestinatariosParaPrompt = (): string => JSON.stringify(TABELA_DESTINATARIOS);
