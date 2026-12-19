// Ficheiro: utils/importacaoIS.ts
// "IS por foto": regras puras que convertem o que a IA leu nos prints do SINAIS (services/sinaisIA.ts)
// numa IS a criar ou atualizar — várias fotos, de uma ou mais IS, em qualquer ordem (agrupadas pelo nº).
//  - Tela da IS ("Dados da Inspeção" + "Dados do Inspecionado"): Nº da IS, Junta (JRS/HNRE → JRS;
//    MPI/… → MPI), Data de Criação (abertura) e Data de Agendamento (entrevista). Só com ela a IS
//    fica Aberta ou Agendada.
//  - Conclusão (laudos e restrições associadas): com ela valem também o Código DS-1A, a Data do Laudo e
//    o Num. TIS da tela da IS, e o status sai do Laudo, do Nº do TIS e do DS-1A (Votação pendente,
//    Assinaturas pendentes ou TIS assinado). Só a conclusão: atualiza a IS já cadastrada com aquele nº.
//  - Data da Conclusão: campo "Data da Conclusão" de "Dados da Inspeção" (tela da IS). Suposição: no SINAIS é a
//    data em que a junta concluiu a IS (conclusão/assinatura do TIS), que nunca antecede a "Data do Laudo" — se
//    vier anterior, é leitura errada (ou outra data) e é descartada. O rodapé da tela da conclusão também pode
//    trazê-la ("Conclusão"/"Data da Conclusão"); vale a da tela da IS quando houver as duas.
//  - CID: a seção "CID Associados" da conclusão; vale o principal (o 1º da lista — a IA põe primeiro o marcado
//    como principal), com ou sem ponto ("M54.5" ou "M545").
// Testadas em utils/__tests__/importacaoIS.test.ts.
import { normalizarBusca, type GrupoFinalidadeIS } from './corposQuadros';
import { dataCivilISO, normalizarNip } from './dados';
import { GRUPO_VERIFICACOES, statusAoAgendar, type StatusIS } from './inspecoes';
import { grupoComRestricoes, juntarRestricoes, laudoMencionaRestricoes, STATUS_ENCAMINHAMENTO } from './conclusaoIS';
import type { DadosSinais } from './inspecionadoSinais';

export type AmpImportacao = 'JRS' | 'MPI';

/** Foto 1: "Dados da Inspeção" (texto como aparece) + "Dados do Inspecionado". */
export interface DadosISSinais extends DadosSinais {
  numInspecao?: string;
  junta?: string;
  finalidadeTis?: string;
  dataCriacao?: string;
  dataAgendamento?: string;
  ds1a?: string;
  dataLaudo?: string;
  /** "Data da Conclusão" (ver o cabeçalho do ficheiro). */
  dataConclusao?: string;
  numTis?: string;
}

/** Foto 2: cabeçalho, laudos e restrições associadas. */
export interface ConclusaoSinais {
  numInspecao?: string;
  nip?: string;
  finalidade?: string;
  laudos?: { resultado?: string; finalidade?: string; laudo?: string }[];
  restricoes?: string[];
  /** Data do campo "Laudo" no rodapé da tela da conclusão. */
  dataLaudo?: string;
  /** Data "Conclusão" do rodapé, quando houver (a da tela da IS tem prioridade). */
  dataConclusao?: string;
  /** Códigos da seção "CID Associados" (ex.: "M54.5"), o principal primeiro. */
  cids?: string[];
}

const chave = (t: string | undefined): string => normalizarBusca(String(t || '')).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** "JRS/HNRE" → JRS; "MPI/CASSUNDÉ" → MPI; outro texto → ''. */
export const ampDaJunta = (junta: string | undefined): AmpImportacao | '' => {
  const j = chave(junta);
  if (/\bmpi\b/.test(j)) return 'MPI';
  if (/\bjrs\b/.test(j)) return 'JRS';
  return '';
};

/** Data do SINAIS (AAAA-MM-DD ou DD/MM/AAAA) → AAAA-MM-DD; '-' ou ilegível → ''. */
export const dataDoSinais = (texto: string | undefined): string => {
  const achada = String(texto || '').match(/\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4}/);
  return achada ? dataCivilISO(achada[0]) || '' : '';
};

/** Nº da IS: só dígitos, sem zeros à esquerda. */
export const numeroDaIs = (texto: string | undefined): string => String(texto || '').replace(/\D/g, '').replace(/^0+(?=\d)/, '');

/** O texto do SINAIS começa com "BENEFÍCIO:"/"BENEFÍCIO -" (o nome oficial da finalidade já traz esse prefixo). */
const PREFIXO_BENEFICIO = /^\s*benef[ií]cios?\s*[:\-–]\s*/i;

/**
 * Finalidade do app (data/finalidades.json) que corresponde ao texto do SINAIS: igual, ou a mais longa
 * cujo nome inicia o texto ("VERIFICAÇÃO DE DEFICIÊNCIA FUNCIONAL - MILITAR" → "Verificação de Deficiência
 * Funcional"). Null se nenhuma servir.
 */
export const acharFinalidade = (texto: string | undefined, grupos: GrupoFinalidadeIS[]): { finalidade: string; grupo: string; amp: string } | null => {
  // O nome oficial já começa com "BENEFÍCIO - …"; chave() ignora a pontuação do separador, então não há o
  // que remover aqui — só precisa normalizar para comparar com o catálogo.
  const alvo = chave(String(texto || ''));
  if (!alvo) return null;
  let melhor: { finalidade: string; grupo: string; amp: string; tam: number } | null = null;
  for (const g of grupos) {
    for (const f of g.finalidades) {
      const k = chave(f.nome);
      if (!k) continue;
      const grupo = f.grupoRegras ?? g.grupo;
      if (k === alvo) return { finalidade: f.nome, grupo, amp: f.amp };
      if ((alvo.startsWith(`${k} `)) && (!melhor || k.length > melhor.tam)) melhor = { finalidade: f.nome, grupo, amp: f.amp, tam: k.length };
    }
  }
  return melhor ? { finalidade: melhor.finalidade, grupo: melhor.grupo, amp: melhor.amp } : null;
};

/**
 * Todas as finalidades do texto do SINAIS: o texto inteiro (ex.: a composta "DEIXAR O SAM / VDF OU TR OU TI")
 * ou, sem correspondência, cada parte separada por vírgula ("BENEFÍCIO: PREEXISTÊNCIA DE DOENÇA ESPECIFICADA EM
 * LEI , ISENÇÃO DE PAGAMENTO DE IMPOSTO DE RENDA" → 2 finalidades). Sem repetição; vazio se nenhuma servir.
 */
export const acharFinalidades = (texto: string | undefined, grupos: GrupoFinalidadeIS[]): { finalidade: string; grupo: string; amp: string }[] => {
  const inteira = acharFinalidade(texto, grupos);
  const bruto = String(texto || '');
  const temPrefixoBeneficio = PREFIXO_BENEFICIO.test(bruto);
  const partes = bruto.replace(PREFIXO_BENEFICIO, '').split(',').map(s => s.trim()).filter(Boolean);
  if (partes.length < 2) return inteira ? [inteira] : [];
  // O prefixo "BENEFÍCIO" só aparece uma vez no texto do SINAIS, antes da 1ª finalidade; as demais partes
  // precisam dele de volta para casar com o nome oficial (que sempre começa com "BENEFÍCIO - …").
  const comPrefixo = (p: string) => (temPrefixoBeneficio && !PREFIXO_BENEFICIO.test(p) ? `BENEFÍCIO ${p}` : p);
  const achadas = partes.map(p => acharFinalidade(comPrefixo(p), grupos)).filter((x): x is NonNullable<typeof x> => !!x);
  const unicas = achadas.filter((a, i) => achadas.findIndex(b => b.finalidade === a.finalidade) === i);
  return unicas.length ? unicas : inteira ? [inteira] : [];
};

/** Laudo(s) da foto 2 num só texto (vários laudos separados por " / "). */
export const laudoDaConclusao = (c: ConclusaoSinais | undefined): string =>
  Array.from(new Set((c?.laudos ?? []).map(l => String(l.laudo || '').replace(/\s+/g, ' ').trim()).filter(Boolean))).join(' / ');

/** Restrições da foto 2 (linhas vazias saem), com a grafia da lista do app quando houver a mesma restrição. */
export const restricoesDaConclusao = (c: ConclusaoSinais | undefined, opcoes: string[] = []): string => {
  const porChave = new Map(opcoes.map(o => [chave(o), o]));
  return juntarRestricoes((c?.restricoes ?? []).map(r => String(r || '').replace(/\s+/g, ' ').trim()).filter(Boolean).map(r => porChave.get(chave(r)) ?? r));
};

/** Status pela conclusão (foto 2): Laudo → Votação pendente; + Nº do TIS → Assinaturas pendentes; + DS-1A → TIS assinado. */
// A IS só é FINALIZADA pela conclusão explícita (botão "Concluir IS" ou, na importação, a Data da Conclusão lida
// nos prints — a IS já concluída no SINAIS). Laudo + TIS + DS-1a sem Data da Conclusão ficam em Assinaturas pendentes.
export const statusDaConclusao = (c: { laudo: string; tis: string; ds1a: string; dataConclusao?: string }, statusAtual?: StatusIS): StatusIS => {
  if (c.laudo && c.tis && c.ds1a && c.dataConclusao) return 'tis_assinado';
  if (c.laudo && c.tis) return 'assinaturas_pendentes';
  // Encaminhada à Auditoria/JSD (ou restituída) antes do TIS: o status do encaminhamento continua valendo.
  if (statusAtual && STATUS_ENCAMINHAMENTO.includes(statusAtual)) return statusAtual;
  return 'votacao_pendente';
};

/** Status só com a foto 1: Aberta ou Agendada — ou, numa IS já cadastrada, o que `statusAoAgendar` mandar. */
export const statusDosDados = (dataEntrevista: string, atual?: { status: StatusIS; dataEntrevista?: string }): StatusIS => {
  if (!atual) return dataEntrevista ? 'agendada' : 'aberta';
  if (!dataEntrevista) return atual.status;
  // Mesma data já gravada (com outra hora): não é reagendamento.
  if (atual.dataEntrevista && atual.dataEntrevista.slice(0, 10) === dataEntrevista.slice(0, 10)) return atual.status;
  return statusAoAgendar(atual, dataEntrevista);
};

/** O que as fotos dizem da IS (antes de o usuário conferir). */
export interface PropostaImportacao {
  numero: string;
  nip: string;
  amp: AmpImportacao | '';
  finalidade: string;
  /** Todas as finalidades lidas (IS com mais de uma: Benefícios); a 1ª é `finalidade`. */
  finalidades: string[];
  /** Laudo de cada finalidade (tabela "Laudos" da conclusão), quando há mais de uma. */
  laudosFinalidades: { finalidade: string; laudo: string }[];
  grupoFinalidade: string;
  /** Texto da finalidade lido (quando não corresponde a nenhuma finalidade do app). */
  finalidadeLida: string;
  dataAbertura: string;
  /** AAAA-MM-DD (o SINAIS não mostra a hora). */
  dataAgendamento: string;
  temDados: boolean;
  temConclusao: boolean;
  laudo: string;
  dataLaudo: string;
  /** AAAA-MM-DD; '' quando não lida ou anterior à Data do Laudo (descartada). */
  dataConclusao: string;
  /** SUBCAT do CID principal ("M545"); '' sem CID associado legível. */
  cidCodigo: string;
  restricoes: string;
  tis: string;
  ds1a: string;
  avisos: string[];
}

/** O que já está gravado da IS (atualização). */
export interface ISCadastrada { inspecionadoId: string; finalidade: string; dataAbertura: string; dataLaudo?: string }

/** A Data da Conclusão (AAAA-MM-DD) vale se não for anterior à Data do Laudo (sem uma das duas, vale). */
export const conclusaoValida = (dataConclusao: string | undefined, dataLaudo: string | undefined): boolean =>
  !dataConclusao || !dataLaudo || dataConclusao >= String(dataLaudo).slice(0, 10);

/**
 * Junta as leituras de uma IS numa proposta; `erro` quando não há como seguir (sem nº, fotos de IS
 * diferentes…). Só a foto da conclusão: a IS precisa já estar cadastrada (é atualizada com o laudo).
 */
export const proporImportacao = (
  d: DadosISSinais | undefined, c: ConclusaoSinais | undefined, grupos: GrupoFinalidadeIS[], opcoesRestricoes: string[] = [],
  atual?: ISCadastrada | null,
): { proposta: PropostaImportacao | null; erro: string } => {
  const numero = numeroDaIs(d?.numInspecao) || numeroDaIs(c?.numInspecao);
  if (!numero) return { proposta: null, erro: 'Não foi possível ler o nº da IS.' };
  if (!d && !c) return { proposta: null, erro: `IS ${numero}: nenhuma foto lida.` };
  if (!d && !atual) return { proposta: null, erro: `IS ${numero} não cadastrada: envie também a foto da tela da IS.` };
  const nip = normalizarNip(d?.nip || '') || normalizarNip(c?.nip || '');
  if (d && c) {
    const num2 = numeroDaIs(c.numInspecao);
    if (num2 && num2 !== numero) return { proposta: null, erro: `As fotos são de IS diferentes (${numero} e ${num2}).` };
    const nip1 = normalizarNip(d.nip || '');
    const nip2 = normalizarNip(c.nip || '');
    if (nip1 && nip2 && nip2 !== nip1) return { proposta: null, erro: `IS ${numero}: as fotos são de inspecionados diferentes (NIP não confere).` };
  }
  if (atual && nip && atual.inspecionadoId && atual.inspecionadoId !== nip) return { proposta: null, erro: `IS ${numero}: o NIP da foto não confere com o da IS cadastrada.` };
  const avisos: string[] = [];

  const listaLida = [d?.finalidadeTis, c?.finalidade].map(t => acharFinalidades(t, grupos)).find(l => l.length) ?? [];
  const doLaudo = (c?.laudos ?? []).map(l => acharFinalidade(l.finalidade, grupos)).filter((x): x is NonNullable<typeof x> => !!x);
  const listaFinalidades = listaLida.length ? listaLida : doLaudo.filter((a, i) => doLaudo.findIndex(b => b.finalidade === a.finalidade) === i);
  const achada = listaFinalidades[0] ?? (atual ? acharFinalidade(atual.finalidade, grupos) : null);
  const finalidades = listaFinalidades.length ? listaFinalidades.map(f => f.finalidade) : achada ? [achada.finalidade] : [];
  // Um laudo por finalidade: cada linha da tabela "Laudos" casada com a sua finalidade.
  const laudosFinalidades = finalidades.length > 1 ? finalidades.map(f => ({
    finalidade: f,
    laudo: String((c?.laudos ?? []).find(l => acharFinalidade(l.finalidade, grupos)?.finalidade === f)?.laudo || '').replace(/\s+/g, ' ').trim(),
  })) : [];
  const finalidadeLida = (d?.finalidadeTis || c?.finalidade || '').trim();
  if (!achada) avisos.push(finalidadeLida ? `Finalidade "${finalidadeLida}" não identificada: escolha na lista.` : 'Finalidade não lida: escolha na lista.');
  const ampJunta = ampDaJunta(d?.junta);
  const amp: AmpImportacao | '' = ampJunta || (achada ? (/mpi/i.test(achada.amp) ? 'MPI' : 'JRS') : '');

  const dataAbertura = dataDoSinais(d?.dataCriacao) || atual?.dataAbertura || '';
  if (!dataAbertura) avisos.push('Data de Criação não lida: informe a data de abertura.');
  const dataAgendamento = dataDoSinais(d?.dataAgendamento);

  // DS-1A, Data do Laudo e Num. TIS (da tela da IS) só valem com a foto da conclusão.
  let laudo = '', dataLaudo = '', restricoes = '', tis = '', ds1a = '';
  if (c) {
    laudo = laudoDaConclusao(c);
    if (!laudo) avisos.push('Laudo não lido na foto da conclusão.');
    else dataLaudo = dataDoSinais(d?.dataLaudo) || dataDoSinais(c.dataLaudo);
    if (laudo && d) {
      tis = String(d.numTis || '').replace(/\s+/g, '').replace(/^-$/, '');
      ds1a = String(d.ds1a || '').replace(/\s+/g, '').replace(/^-$/, '').toUpperCase();
      if (ds1a && !tis) { avisos.push('Código DS-1A sem Num. TIS: o DS-1A foi ignorado.'); ds1a = ''; }
    }
    if (achada?.grupo === GRUPO_VERIFICACOES) restricoes = restricoesDaConclusao(c, opcoesRestricoes);
  }
  const cidCodigo = cidPrincipalDoSinais(c?.cids);
  // Data da Conclusão: nunca anterior à Data do Laudo (lida agora ou, sem ela, a já gravada).
  let dataConclusao = dataDoSinais(d?.dataConclusao) || dataDoSinais(c?.dataConclusao);
  if (!conclusaoValida(dataConclusao, dataLaudo || atual?.dataLaudo)) {
    avisos.push('Data da Conclusão anterior à Data do Laudo: ignorada.');
    dataConclusao = '';
  }

  return {
    proposta: {
      numero, nip, amp, finalidade: achada?.finalidade ?? '', finalidades, laudosFinalidades, grupoFinalidade: achada?.grupo ?? '', finalidadeLida,
      dataAbertura, dataAgendamento, temDados: !!d, temConclusao: !!c, laudo, dataLaudo, dataConclusao, cidCodigo, restricoes, tis, ds1a, avisos,
    },
    erro: '',
  };
};

// ---------------------------------------------------------------- Várias fotos, várias IS

/** Leitura de um print qualquer do SINAIS: a IA diz de que tela é e devolve os campos daquela tela. */
export interface LeituraPrint extends DadosISSinais {
  /** "is" (tela da IS), "conclusao" (laudos/restrições) ou outra coisa. */
  tipo?: string;
  /** "Tipo" do inspecionado na tela da IS (Titular, Dependente…) — vira `tipo` em `dadosDaLeitura`. */
  tipoInspecionado?: string;
  finalidade?: string;
  laudos?: ConclusaoSinais['laudos'];
  restricoes?: string[];
  cids?: string[];
}

export type TipoPrint = 'is' | 'conclusao' | '';

export const tipoDoPrint = (l: LeituraPrint): TipoPrint => {
  const t = chave(l.tipo);
  if (/conclus|laudo|resultado/.test(t)) return 'conclusao';
  if (/\bis\b|inspec|dados/.test(t)) return 'is';
  if ((l.laudos?.length ?? 0) > 0) return 'conclusao';
  if (l.junta || l.dataCriacao || l.finalidadeTis) return 'is';
  return '';
};

export const conclusaoDaLeitura = (l: LeituraPrint): ConclusaoSinais => ({
  numInspecao: l.numInspecao, nip: l.nip, finalidade: l.finalidade, laudos: l.laudos ?? [], restricoes: l.restricoes ?? [], dataLaudo: l.dataLaudo,
  ...(l.dataConclusao ? { dataConclusao: l.dataConclusao } : {}),
  ...(l.cids?.length ? { cids: l.cids } : {}),
});

/** Campos da tela da IS (com o `tipo` do inspecionado, como o cadastro espera). */
export const dadosDaLeitura = (l: LeituraPrint): DadosISSinais => {
  const { tipo: _tela, tipoInspecionado, finalidade: _f, laudos: _l, restricoes: _r, cids: _c, ...resto } = l;
  return { ...resto, ...(tipoInspecionado ? { tipo: tipoInspecionado } : {}) };
};

export interface GrupoPrints<T> {
  numero: string;
  dados?: { leitura: DadosISSinais; origem: T };
  conclusao?: { leitura: ConclusaoSinais; origem: T };
  /** Fotos repetidas da mesma tela (só a primeira vale). */
  repetidas: T[];
}

/** Agrupa as leituras pelo nº da IS, na ordem em que aparecem; sem nº ou sem tela reconhecida, à parte. */
export const agruparPrints = <T>(lidos: { leitura: LeituraPrint; origem: T }[]): { grupos: GrupoPrints<T>[]; naoReconhecidas: T[] } => {
  const grupos = new Map<string, GrupoPrints<T>>();
  const naoReconhecidas: T[] = [];
  for (const { leitura, origem } of lidos) {
    const tipo = tipoDoPrint(leitura);
    const numero = numeroDaIs(leitura.numInspecao);
    if (!tipo || !numero) { naoReconhecidas.push(origem); continue; }
    const g = grupos.get(numero) ?? { numero, repetidas: [] };
    if (tipo === 'is') { if (g.dados) g.repetidas.push(origem); else g.dados = { leitura: dadosDaLeitura(leitura), origem }; }
    else if (g.conclusao) g.repetidas.push(origem);
    else g.conclusao = { leitura: conclusaoDaLeitura(leitura), origem };
    grupos.set(numero, g);
  }
  return { grupos: [...grupos.values()], naoReconhecidas };
};

// ---------------------------------------------------------------- Prints no detalhe da IS (só completa o que falta)

/** O que o detalhe da IS já tem gravado (campos da Conclusão). */
export interface ConclusaoAtualIS {
  grupoFinalidade: string;
  laudo: string;
  dataLaudo: string;
  restricoes: string;
  tis: string;
  ds1a: string;
  cid?: string;
  /** Data da Conclusão gravada (AAAA-MM-DD; '' enquanto a IS não foi concluída). */
  dataConclusao?: string;
}

/** Campos a completar, na ordem de gravação (Laudo → Data do laudo → CID → Restrições → Nº do TIS → DS-1a → Data da Conclusão). */
export interface PreenchimentoPrints {
  laudo?: string;
  dataLaudo?: string;
  /** Código do CID principal (ex.: "M545"); o detalhe procura o DESCRABREV no public/cid.json (acharCidDoSinais). */
  cidCodigo?: string;
  restricoes?: string;
  tis?: string;
  ds1a?: string;
  /** "Data da Conclusão" da IS (AAAA-MM-DD) lida nos prints, nunca anterior à Data do laudo: o detalhe preenche o campo. */
  dataConclusao?: string;
}

/**
 * "M54.5" → "M545" (SUBCAT do public/cid.json). Aceita com ou sem ponto (ou vírgula), minúsculas, prefixo
 * "CID"/"CID-10" e descrição depois do código; não confunde o "D10" de "CID10" com um código. Ilegível → ''.
 */
export const codigoCidDoSinais = (texto: string | undefined): string => {
  const t = String(texto || '').toUpperCase().replace(/\bCID\s*-?\s*10\b/g, ' ');
  const m = t.match(/(?:^|[^A-Z0-9])([A-Z])(\d{2})(?:\s?[.,]\s?(\d)|(\d))?(?![0-9])/);
  return m ? `${m[1]}${m[2]}${m[3] ?? m[4] ?? ''}` : '';
};

/** CID principal dos "CID Associados": o 1º código legível (a IA põe o principal primeiro). */
export const cidPrincipalDoSinais = (cids: (string | undefined)[] | undefined): string =>
  (cids ?? []).map(codigoCidDoSinais).find(Boolean) ?? '';

/**
 * Item do public/cid.json para o código lido: o SUBCAT exato ou, sem ele, a categoria de 3 caracteres
 * ("I10.0" lido, só "I10" na lista). Null se nenhum servir.
 */
export const acharCidDoSinais = <T extends { SUBCAT: string }>(codigo: string | undefined, lista: T[]): T | null => {
  const c = codigoCidDoSinais(codigo);
  if (!c) return null;
  const porSubcat = (k: string) => lista.find(x => x.SUBCAT.toUpperCase() === k) ?? null;
  return porSubcat(c) ?? (c.length === 4 ? porSubcat(c.slice(0, 3)) : null);
};

/**
 * Prints do SINAIS no detalhe da IS: só os campos VAZIOS da IS são completados com o que a proposta
 * (proporImportacao) e os CID associados trazem — nada que já esteja preenchido é sobrescrito. O Nº do TIS
 * só com Laudo, o DS-1a só com Nº do TIS; Restrições e CID só em Verificações e Términos (Restrições só
 * com o Laudo mencionando "restrições"); a Data do laudo só quando o Laudo também vem dos prints. O CID é o
 * principal dos CID associados (`cids`; sem eles, o da proposta). A Data da Conclusão só com Laudo e nunca
 * anterior à Data do laudo (a que fica gravada) — anterior, é descartada.
 */
export const preenchimentoDosPrints = (atual: ConclusaoAtualIS, p: PropostaImportacao, cids: string[] = []): PreenchimentoPrints => {
  const vazio = (v: string | undefined) => !String(v || '').trim();
  const r: PreenchimentoPrints = {};
  if (vazio(atual.laudo) && p.laudo.trim()) {
    r.laudo = p.laudo.trim();
    // Laudo novo: a Data do laudo (que a gravação do Laudo põe como hoje) passa a ser a do SINAIS.
    if (p.dataLaudo) r.dataLaudo = p.dataLaudo;
  }
  const laudo = r.laudo ?? atual.laudo;
  const vt = grupoComRestricoes(atual.grupoFinalidade);
  if (vt && vazio(atual.cid)) { const c = cidPrincipalDoSinais(cids) || p.cidCodigo; if (c) r.cidCodigo = c; }
  if (vt && vazio(atual.restricoes) && p.restricoes.trim() && laudoMencionaRestricoes(laudo)) r.restricoes = p.restricoes.trim();
  if (vazio(atual.tis) && p.tis.trim() && !vazio(laudo)) r.tis = p.tis.trim();
  const tis = r.tis ?? atual.tis;
  if (vazio(atual.ds1a) && p.ds1a.trim() && !vazio(tis)) r.ds1a = p.ds1a.trim().toUpperCase();
  const dataLaudo = r.dataLaudo ?? atual.dataLaudo;
  if (vazio(atual.dataConclusao) && p.dataConclusao && !vazio(laudo) && conclusaoValida(p.dataConclusao, dataLaudo)) r.dataConclusao = p.dataConclusao;
  return r;
};
