// Ficheiro: utils/minutaMensagemResultado.ts
// Minuta de mensagem de conclusão (resultado) de IS no MESMO padrão da página Mensagens.
// A página Mensagens manda o Gemini extrair os dados do TIS (par de imagens) e preencher o modelo descrito em
// PROMPT_MINUTA_MENSAGEM (config/promptsIA.ts): PARA/INFO pela tabela de destinatários do Anexo M da DGPM-406
// (data/destinatariosInspecoes.json — a mesma que utils/destinatariosIS.ts usa aqui), ASSUNTO, ALFA e BRAVO.
// Aqui o mesmo modelo é preenchido de forma determinística com os dados da própria IS finalizada. O que a IS
// não tem fica com o marcador "[preencher: …]" para o perito completar no texto editável.
// Os testes (utils/__tests__/minutasIS.test.ts) conferem o modelo contra o texto do prompt.

import { destinatariosDaMensagem, normalizarTexto } from './destinatariosIS';
import { GRUPO_BENEFICIOS, GRUPO_VERIFICACOES } from './inspecoes';
import { modeloMSG, preencherModelo } from './modelosMinutaMSG';

export const PRE = (campo: string) => `[preencher: ${campo}]`;

// PARA/INFO: roteamento pela tabela do Anexo M da DGPM-406 (data/destinatariosInspecoes.json), em utils/destinatariosIS.ts.
export {
  destinatariosDaMensagem, finalidadeDaTabela, normalizarTexto, resultadoDaTabela, tipoDoLaudo,
  type ContextoDestinatarios, type Destinatarios, type ServicoLaudo, type TipoLaudo,
} from './destinatariosIS';

/** Sugestão para o "[preencher]" quando a tabela não decide sozinha. */
const ehDependente = (finalidade: string, vinculo?: string) =>
  /^dependencia de familiar/.test(normalizarTexto(finalidade)) || normalizarTexto(vinculo || '') === 'dependente';
const dicaPara = (finalidade: string, vinculo?: string): string | null =>
  ehDependente(finalidade, vinculo) ? 'PARA: OM do militar (titular da ativa) ou CPesFN/SVPM/OMAC (titular inativo)' : null;
const dicaInfo = (finalidade: string, vinculo?: string): string | null =>
  ehDependente(finalidade, vinculo) ? '—' : null;

const MESES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
/** AAAA-MM-DD → DDMMMAAAA (ex.: 2026-06-18 → 18JUN2026). Vazio/ inválido → ''. */
export const dataMensagem = (iso: string | undefined): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
  if (!m || Number(m[2]) < 1 || Number(m[2]) > 12) return '';
  return `${m[3]}${MESES[Number(m[2]) - 1]}${m[1]}`;
};

/** OM com a grafia da mensagem: "HNRE" (qualquer caixa) → "HNRe". */
export const omMensagem = (om: string | undefined): string => {
  const t = (om || '').trim();
  return /^hnre$/i.test(t) ? 'HNRe' : t;
};

/** INSPECIONADO: o texto da IS já vem como "POSTO (QUADRO) NIP NOME" / "POSTO-ESP NIP NOME"; só mascara NIP solto (00.0000.00). */
export const inspecionadoMensagem = (inspecionado: string): string =>
  inspecionado.replace(/\s+/g, ' ').trim().replace(/(^|\s)(\d{2})(\d{4})(\d{2})(?=\s|$)/, '$1$2.$3.$4');

/**
 * Junta que exarou o laudo, na grafia da mensagem: JRS → "JRS/HNRe"; MPI → "MPI/HNRe <NOME DO PERITO>"
 * (ex.: "MPI/HNRe MAURISTON" — o nome de guerra, sem o posto).
 */
export const juntaMensagem = (amp: string | undefined, peritoNome?: string): string => {
  if (amp === 'JRS') return 'JRS/HNRe';
  if (amp === 'MPI') {
    const nome = (peritoNome || '').trim().replace(/^(CMG|CF|CC|CT|1T|2T)\s+/i, '').toUpperCase();
    return `MPI/HNRe ${nome || PRE('nome do perito')}`;
  }
  return PRE('Junta (JRS/HNRe ou MPI/HNRe …)');
};

/** Prefixos de laudo (Benefícios/Isenção de IR) que podem vir seguidos de diagnóstico e CID antes de citar a Lei 7.713. */
const PREFIXOS_LAUDO_COM_DIAGNOSTICO = [/^\s*tem\s+hist[oó]rico\s+m[eé]dico\s+de\s+/i, /^\s*[eé]\s+portador(a)?\s+de\s+/i];

/**
 * Laudo sem diagnóstico nem CID: por sigilo médico, a minuta de mensagem nunca leva o diagnóstico ou o código CID
 * (só o Laudo Pericial/TIS, documento sigiloso, os tem). Quando o laudo começa por um dos prefixos de diagnóstico
 * seguido de "doença especificada" (ex.: "Tem histórico médico de Neoplasia Maligna (C50.9), doença especificada
 * na Lei nº 7.713/1988…"), remove o trecho entre o prefixo e "doença especificada". Demais laudos saem inalterados.
 */
export const laudoSemDiagnostico = (laudo: string): string => {
  for (const re of PREFIXOS_LAUDO_COM_DIAGNOSTICO) {
    const m = re.exec(laudo);
    if (!m) continue;
    const resto = laudo.slice(m[0].length);
    const idx = resto.search(/doen[cç]a\s+especificada\b/i);
    return idx > 0 ? m[0] + resto.slice(idx) : laudo;
  }
  return laudo;
};

/** Laudo preservado, numa linha só (quebras de linha viram " / ", como no agrupamento de laudos do modelo), sem diagnóstico nem CID. */
export const laudoMensagem = (laudo: string | undefined): string =>
  (laudo || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean).map(laudoSemDiagnostico).join(' / ');

export interface DadosMensagemResultado {
  finalidade: string;
  inspecionado: string;
  /** OM do inspecionado (cadastro), quando conhecida. */
  om?: string;
  /** 'JRS' | 'MPI' */
  amp?: string;
  peritoNome?: string;
  /** AAAA-MM-DD */
  dataLaudo?: string;
  laudo?: string;
  tis?: string;
  ds1a?: string;
  /** Inspecionada do sexo feminino: aplica a concordância do modelo ("atinente à"). */
  feminino?: boolean;
  /** Vínculo do inspecionado (define a situação do inspecionado na tabela de destinatários). */
  vinculo?: string;
  /** Grupo da finalidade (finalidadesIS.json): "Benefícios", "Justiça e Disciplina"… */
  grupoFinalidade?: string;
  /** Nº da IS (usado na minuta de incapacidade definitiva para o SAM). */
  is?: number | string;
  /** Restrições da IS ("A; B"), citadas na minuta das Verificações e Términos ("Deverá ser dispensado de …"). */
  restricoes?: string;
}

/** Minuta em campos, como são colados no sistema de mensagens. `de` só existe na minuta de cancelamento. */
export interface MinutaCampos { de?: string; para: string; info?: string; assunto: string; texto: string }

/** Remetente da minuta de incapacidade definitiva para o SAM. */
export const REMETENTE_INCAPACIDADE_DEFINITIVA = 'HOSCRF';
export const ASSUNTO_INCAPACIDADE_DEFINITIVA = 'INCAPACIDADE DEFINITIVA PARA O SAM';

/** Finalidades da minuta de incapacidade definitiva: VDF (todas as variantes) e Término de Incapacidade. */
export const ehVerificacaoOuTermino = (finalidade: string, _grupoFinalidade?: string): boolean =>
  /^(verificacao de deficiencia funcional|termino de incapacidade)\b/.test(normalizarTexto(finalidade));

/** Laudo com "Incapaz definitivamente para o SAM…". */
export const laudoIncapazDefinitivoSAM = (laudo: string | undefined): boolean =>
  /\bincapaz definitivamente para o sam\b/.test(normalizarTexto(laudo || ''));

/** VDF ou Término de Incapacidade com laudo de incapacidade definitiva para o SAM: usa a minuta própria (HOSNAT/TERDIS). */
export const usaMinutaIncapacidadeDefinitiva = (d: { finalidade: string; grupoFinalidade?: string; laudo?: string }): boolean =>
  ehVerificacaoOuTermino(d.finalidade, d.grupoFinalidade) && laudoIncapazDefinitivoSAM(d.laudo);

/**
 * Minuta de incapacidade definitiva para o SAM (Verificações e Términos): DE HOSCRF; PARA HOSNAT e a OM do
 * inspecionado em ordem alfabética; INFO TERDIS; ALFA (laudo + TIS), BRAVO (HOSNAT: revisão ex officio pela JSD/COM3ºDN,
 * alínea "n" do item 6.1.3 da DGPM-406) e CHARLIE (OM: alínea "p"). Não usa o código DS-1A.
 */
export const camposIncapacidadeDefinitiva = (d: DadosMensagemResultado): MinutaCampos => {
  const omIns = omMensagem(d.om);
  const para = omIns
    ? [...new Set(['HOSNAT', omIns])].sort((a, b) => a.localeCompare(b, 'pt-BR')).join(', ')
    : `HOSNAT, ${PRE('OM do inspecionado')}`;
  const om = omIns || PRE('OM');
  const finalidade = d.finalidade.trim().toUpperCase() || PRE('finalidade');
  const inspecionado = inspecionadoMensagem(d.inspecionado) || PRE('inspecionado');
  const atinente = d.feminino ? 'atinente à' : 'atinente ao';
  const data = dataMensagem(d.dataLaudo) || PRE('data do laudo');
  const laudo = laudoMensagem(d.laudo) || PRE('laudo');
  const tis = (d.tis || '').trim() || PRE('nº do TIS');
  const m = modeloMSG('incapacidade');
  const v = { is: String(d.is ?? PRE('nº da IS')), finalidade, atinente, inspecionado, om, data_laudo: data, laudo, tis };
  return {
    de: preencherModelo(m.de, v),
    para,
    info: preencherModelo(m.info, v),
    assunto: preencherModelo(m.assunto, v),
    texto: preencherModelo(m.texto, v),
  };
};

/** Rótulo de restrição legível: guardado todo em maiúsculas → minúsculas; senão, como está. */
const rotuloRestricao = (r: string): string => (r === r.toUpperCase() && r !== r.toLowerCase() ? r.toLowerCase() : r);

/** Restrições da IS em lista ("A, B"), só nas Verificações e Términos; '' nos demais casos. */
export const restricoesDaMensagem = (d: Pick<DadosMensagemResultado, 'grupoFinalidade' | 'restricoes'>): string => {
  if (d.grupoFinalidade !== GRUPO_VERIFICACOES) return '';
  return Array.from(new Set(String(d.restricoes || '').split(';').map(s => s.trim()).filter(Boolean))).map(rotuloRestricao).join(', ');
};

/** Verificações e Términos com restrições: "Deverá ser dispensado(a) de A, B." (vazio nos demais casos). */
export const fraseDispensa = (d: Pick<DadosMensagemResultado, 'grupoFinalidade' | 'restricoes' | 'feminino'>): string => {
  const lista = restricoesDaMensagem(d);
  return lista ? `Deverá ser ${d.feminino ? 'dispensada' : 'dispensado'} de ${lista}.` : '';
};

/**
 * Minuta de resultado no modelo "TEMPLATE — IS ÚNICA" do PROMPT_MINUTA_MENSAGEM, em campos:
 *   para / info / assunto ("INSPEÇÃO DE SAÚDE FIM [FINALIDADE] - [INSPECIONADO] ([OM])") /
 *   texto (ALFA + linha em branco + BRAVO).
 */
export const camposMensagemResultado = (d: DadosMensagemResultado): MinutaCampos => {
  if (usaMinutaIncapacidadeDefinitiva(d)) return camposIncapacidadeDefinitiva(d);
  const laudo = laudoMensagem(d.laudo);
  const dest = destinatariosDaMensagem(d.finalidade, laudo, { vinculo: d.vinculo, inspecionado: d.inspecionado, grupoFinalidade: d.grupoFinalidade });
  const para = dest?.para || PRE(dicaPara(d.finalidade, d.vinculo) || 'PARA');
  const info = dest?.info || dicaInfo(d.finalidade, d.vinculo) || PRE('INFO');
  const finalidade = d.finalidade.trim().toUpperCase() || PRE('finalidade');
  const inspecionado = inspecionadoMensagem(d.inspecionado) || PRE('inspecionado');
  const om = omMensagem(d.om) || PRE('OM');
  // Benefícios (ex.: Isenção de IR de pensionista): a minuta não cita a OM do inspecionado.
  const omParte = d.grupoFinalidade === GRUPO_BENEFICIOS ? '' : ` (${om})`;
  const junta = juntaMensagem(d.amp, d.peritoNome);
  const data = dataMensagem(d.dataLaudo) || PRE('data do laudo');
  const tis = (d.tis || '').trim() || PRE('nº do TIS');
  const ds1a = (d.ds1a || '').trim() || PRE('código DS-1A');
  const atinente = d.feminino ? 'atinente à' : 'atinente ao';
  const dispensa = fraseDispensa(d);
  // Se o laudo já terminar em pontuação (ex.: "…a partir de 17/05/2018."), não soma outro ponto após as aspas.
  const ponto = /[.!?]$/.test(laudo) ? '' : '.';
  const m = modeloMSG('resultado');
  const v = {
    is: String(d.is ?? PRE('nº da IS')), finalidade, inspecionado, om, om_parte: omParte, junta, data_laudo: data,
    laudo: laudo || PRE('laudo'), atinente, ponto, dispensa: dispensa ? ` ${dispensa}` : '', tis, ds1a,
  };
  return { para, info, assunto: preencherModelo(m.assunto, v), texto: preencherModelo(m.texto, v) };
};

/**
 * Texto completo da minuta. Resultado (com INFO): cabeçalhos separados por linha em branco, como o template.
 * Cancelamento (com DE): cabeçalho compacto DE/PARA/ASSUNTO e uma linha em branco antes do texto.
 */
export const juntarMinuta = (c: MinutaCampos): string => {
  if (c.de === REMETENTE_INCAPACIDADE_DEFINITIVA) {
    return [`DE: ${c.de}`, '', `PARA: ${c.para}`, '', ...(c.info ? [`INFO: ${c.info}`, ''] : []), `ASSUNTO: ${c.assunto}`, '', 'TEXTO:', '', c.texto].join('\n');
  }
  if (c.de !== undefined) {
    return [`DE: ${c.de}`, `PARA: ${c.para}`, ...(c.info !== undefined ? [`INFO: ${c.info}`] : []), `ASSUNTO: ${c.assunto}`, '', c.texto].join('\n');
  }
  return [`PARA: ${c.para}`, '', ...(c.info !== undefined ? [`INFO: ${c.info}`, ''] : []), `ASSUNTO: ${c.assunto}`, '', c.texto].join('\n');
};

/**
 * Separa um texto de minuta (ex.: minuta de cancelamento gravada na IS) nos campos: cabeçalhos "DE:", "PARA:",
 * "INFO:" e "ASSUNTO:" no início (linhas em branco entre eles são ignoradas); o resto é o texto.
 */
export const separarMinuta = (texto: string): MinutaCampos => {
  const linhas = texto.replace(/\r\n/g, '\n').split('\n');
  const c: Partial<MinutaCampos> = {};
  let i = 0;
  for (; i < linhas.length; i++) {
    const l = linhas[i];
    if (!l.trim()) continue;
    if (/^TEXTO:\s*$/.test(l)) { i++; break; }
    const m = /^(DE|PARA|INFO|ASSUNTO):\s?(.*)$/.exec(l);
    if (!m) break;
    const k = ({ DE: 'de', PARA: 'para', INFO: 'info', ASSUNTO: 'assunto' } as const)[m[1] as 'DE' | 'PARA' | 'INFO' | 'ASSUNTO'];
    if (c[k] !== undefined) break;
    c[k] = m[2].trim();
  }
  return { ...c, para: c.para ?? '', assunto: c.assunto ?? '', texto: linhas.slice(i).join('\n').trim() };
};

/** Minuta de resultado como texto único (compatibilidade). */
export const minutaMensagemResultado = (d: DadosMensagemResultado): string => juntarMinuta(camposMensagemResultado(d));

/** Quantos marcadores "[preencher: …]" restam no texto. */
export const contarPreencher = (texto: string): number => (texto.match(/\[preencher\b/g) || []).length;
