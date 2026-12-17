// Ficheiro: utils/importacaoLoteIS.ts
// Importação em lote de IS a partir do CSV exportado do SINAIS (botão exclusivo do Admin em Inspeções).
// Regras puras: leitor do CSV (inclusive a célula multilinha "Inspecionado"), laudo apto padrão, perito
// pelo AMP (com CT (Md) Mauriston como perito padrão do AMP "JRS/HNRE" sem nome) e proposta por linha
// (com horário retroativo no primeiro slot livre do perito, e overbooking quando o dia já está cheio).
// A gravação fica em services/firestoreInspecoes.ts (importarLoteIS) e services/firestoreMilitares.ts
// (criarMilitaresEmLote, para os cadastros parciais). Finalidade sem casamento determinístico é resolvida
// por IA antes de chamar proporLote (services/finalidadeIA.ts), e o resultado entra em `ContextoLote.iaFinalidades`.
// Design: docs/superpowers/specs/2026-12-17-importacao-lote-is-csv-sinais-design.md.
// Testes: utils/__tests__/importacaoLoteIS.test.ts.
import { normalizarNip } from './dados';
import { formatNip } from './format';
import { acharFinalidade, ampDaJunta, dataDoSinais, numeroDaIs } from './importacaoIS';
import { normalizarBusca, montarInspecionado, type GrupoFinalidadeIS } from './corposQuadros';
import { regraDaIS, type FormasConclusao, type TipoServico } from './validacaoLaudo';
import { tipoServicoDoCadastro, vinculoDoCadastro } from './contextoLaudo';
import { chavesOcupadas, duracaoDoGrupo, TURNOS, slotsDoTurno, type BloqueioAgenda, type ConfigAgenda } from './inspecoes';
import { slotsLivresDoDia } from './disponibilidadeAgenda';
import type { MilitarDoc, MilitarRecord } from '../services/firestoreMilitares';
import type { AmpIS, DadosImportacaoIS, InspecaoRecord } from '../services/firestoreInspecoes';
import type { PeritoIS } from '../services/peritosIS';
import { camposMinutaMsgIS, type CamposMsgIS } from './mensagensIS';

/** Placeholders literais do Código DS-1A na minuta (IS finalizada por importação/atualização em lote, sem o código real). */
export const DS1A_PLACEHOLDER_MSG_ENVIADA = '[xxxxx]';
export const DS1A_PLACEHOLDER_MSG_PENDENTE = '[xxxxxx]';
/** Motivo de `pendente_resposta` quando falta a resposta do lote (Sim/Não) "a MSG de resultado já foi enviada?". */
export const MOTIVO_PENDENTE_MSG_LOTE = 'Atualização finaliza a IS sem DS-1A: responda se a MSG de resultado já foi enviada (lote)';

export interface LinhaLoteIS {
  /** Nº da linha no arquivo (cabeçalho = 1). */
  linha: number;
  /** Nome do arquivo de origem (vários CSVs podem ser importados juntos). */
  arquivo: string;
  is: string; finalidade: string; nome: string; nip: string; posto: string; amp: string;
  /** AAAA-MM-DD ou '' se ausente/ilegível. */
  inicio: string; laudo: string; tis: string;
  /** Coluna "Situação" do SINAIS (opcional); usada só para decidir se a linha vira IS "Aberta" sem agendamento. */
  situacao: string;
}

const COLUNAS_OBRIGATORIAS = ['codigo', 'finalidade', 'inspecionado', 'amp', 'inicio', 'laudo', 'tis'] as const;
const ROTULOS: Record<string, string> = {
  codigo: 'Código', finalidade: 'Finalidade', inspecionado: 'Inspecionado', amp: 'AMP', inicio: 'Início', laudo: 'Laudo', tis: 'TIS',
};

const chaveColuna = (t: string): string => normalizarBusca(t).toLowerCase().replace(/[^a-z0-9]/g, '');

/** Divide o texto em linhas de campos, respeitando aspas ("" = aspas literal; quebra de linha dentro de aspas faz parte do campo). */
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

/**
 * Nome, NIP e posto/graduação da célula "Inspecionado" do SINAIS: 1ª linha não vazia = nome; a 1ª linha que
 * começa com "NIP" traz o NIP (só dígitos); a última linha não vazia, entre parênteses, traz o posto/graduação
 * ("(AM)", "(Outros)" = sem posto reconhecido — civil/dependente/pensionista sem NIP, neste export).
 */
export const parseInspecionadoSinais = (celula: string): { nome: string; nip: string; posto: string } => {
  const linhas = String(celula || '')
    .split('\n')
    .map(l => l.replace(/[\u00A0\t]/g, ' ').trim())
    .filter(Boolean);
  const nome = (linhas[0] || '').toUpperCase();
  const linhaNip = linhas.find(l => /^NIP\b/i.test(l));
  const nip = normalizarNip((linhaNip || '').replace(/^NIP\s*/i, ''));
  const ultima = linhas[linhas.length - 1] || '';
  const m = ultima.match(/^\(([^)]*)\)$/);
  const posto = (m ? m[1] : '').trim();
  return { nome, nip, posto };
};

/** Lê o CSV do SINAIS (encoding e separador já tratados por quem chama). `erro` quando falta coluna obrigatória. */
export const lerCsvLoteIS = (texto: string, arquivo = ''): { linhas: LinhaLoteIS[]; erro?: string } => {
  const limpo = texto.replace(/^\uFEFF/, '');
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
    const insp = parseInspecionadoSinais(get(cols, 'inspecionado'));
    linhas.push({
      linha: i + 2, arquivo,
      is: numeroDaIs(get(cols, 'codigo')), finalidade: get(cols, 'finalidade'),
      nome: insp.nome, nip: insp.nip, posto: insp.posto, amp: get(cols, 'amp'),
      inicio: dataDoSinais(get(cols, 'inicio')), laudo: dataDoSinais(get(cols, 'laudo')), tis: get(cols, 'tis'),
      situacao: get(cols, 'situacao'),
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
  const alvo = palavras(String(amp || '').replace(/^\s*(mpi|jrs)\s*\/\s*(hnre\b)?/i, ''));
  if (!alvo.length) return null;
  const casam = peritos.filter(p => {
    const w = palavras(`${p.usuario} ${p.nome}`);
    return alvo.every(a => w.some(x => x.startsWith(a)));
  });
  return casam.length === 1 ? casam[0] : null;
};

/** CT (Md) Mauriston (Presidente da JRS): perito padrão do AMP "JRS/HNRE" quando a coluna não nomeia ninguém. */
export const peritoMauriston = (peritos: PeritoIS[]): PeritoIS | null =>
  peritos.find(p => palavras(`${p.usuario} ${p.nome}`).some(w => w.startsWith('mauriston'))) ?? null;

/**
 * Perito da linha: `AMP` "MPI/HNRE <nome>" casa pelo nome (peritoDoAmp); "JRS/HNRE" (ou com outra junta
 * em seguida, ex. "JRS/HNRE ... JSD/COM3ªDN", ou qualquer AMP sem nome identificável de uma junta JRS)
 * cai no perito padrão (CT (Md) Mauriston).
 */
export const peritoDaLinha = (amp: string, peritos: PeritoIS[]): PeritoIS | null => {
  const nomeado = peritoDoAmp(amp, peritos);
  if (nomeado) return nomeado;
  return ampDaJunta(amp) === 'JRS' ? peritoMauriston(peritos) : null;
};

// ---------------------------------------------------------------------------
// Proposta por linha
// ---------------------------------------------------------------------------

export interface ContextoLote {
  grupos: GrupoFinalidadeIS[];
  formas: FormasConclusao;
  militares: MilitarRecord[];
  peritos: PeritoIS[];
  /** IS já cadastradas (nº → registro atual); a linha vira atualização (merge-patch) em vez de recusada. */
  existentes: Map<string, InspecaoRecord>;
  config: ConfigAgenda;
  bloqueios: BloqueioAgenda[];
  /** Slots já ocupados por outras IS (ocupadosDe). */
  ocupados: Set<string>;
  /** Login do Admin que importa (criadoPor). */
  usuario: string;
  /** Finalidade (texto do CSV) → casamento achado por IA quando `acharFinalidade` não achou nada; `null` = IA também não achou. */
  iaFinalidades?: Map<string, { finalidade: string; grupo: string; amp: string } | null>;
  /** IS abertas de hoje/futuro com AMP "JRS/HNRE" que o Admin já respondeu na prévia (data + perito escolhidos). */
  respostasAbertaJrs?: Map<string, { data: string; peritoUid: string }>;
  /** Hoje (AAAA-MM-DD); usado só para decidir se uma IS aberta "JRS/HNRE" precisa de resposta do Admin. */
  hoje: string;
  /**
   * "As MSGs de resultado dessas IS já foram enviadas (fora do app)?" — uma pergunta por lote, só quando alguma
   * linha atualiza (não cria) uma IS que estava aberta e agora finaliza sem DS-1A. `undefined` = ainda não respondida.
   */
  respostaMsgJaEnviada?: boolean;
}

export type ResultadoLinha =
  | {
      linha: LinhaLoteIS; ok: true; dados: DadosImportacaoIS; avisos: string[]; novoCadastro?: MilitarDoc;
      /** IS já cadastrada que esta linha atualiza (merge-patch); ausente = criação. */
      atual?: InspecaoRecord;
      /** Minuta MSG de resultado pronta para registrar (resposta "MSG já enviada" do lote; ver DS1A_PLACEHOLDER_MSG_ENVIADA). */
      minutaParaRegistrar?: CamposMsgIS;
    }
  | { linha: LinhaLoteIS; ok: false; motivo: string }
  /**
   * Falta resposta do Admin na prévia: IS aberta "JRS/HNRE" de hoje/futura (data+perito), ou lote com atualização
   * que finaliza uma IS sem DS-1A (a MSG já foi enviada?).
   */
  | { linha: LinhaLoteIS; ok: 'pendente_resposta'; motivo: string };

const TURNOS_TODOS_OS_DIAS = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(d => [String(d), { manha: true, tarde: true }]));

/** Chave de `iaFinalidades`/duplicatas: texto da finalidade normalizado (maiúsculas/acentos fora). */
export const chaveFinalidadeTexto = (t: string): string => normalizarBusca(t).toLowerCase().trim();

/** Chave de `respostasAbertaJrs`: arquivo + linha (uma linha pode repetir o nº entre arquivos diferentes). */
export const chaveLinha = (l: Pick<LinhaLoteIS, 'arquivo' | 'linha'>): string => `${l.arquivo}:${l.linha}`;

const chaveStatus = (t: string): string => normalizarBusca(t).toLowerCase().replace(/[^a-z0-9]/g, '');
const STATUS_RECONHECIDOS = new Set(['assinaturaspendentes', 'tisassinado']);

/**
 * Situação do SINAIS fora de "Assinaturas Pendentes"/"TIS Assinado" (ex.: "Em Andamento", "Cancelada"): a IS ainda
 * não está pronta para ser tratada como finalizada ou agendada, então vira "Aberta" sem agendamento (sem data nem
 * médico), independente de haver ou não dado na coluna TIS.
 */
const statusForaDoPadrao = (l: LinhaLoteIS): boolean => !!l.situacao && !STATUS_RECONHECIDOS.has(chaveStatus(l.situacao));

/** Primeiro horário do 1º turno do dia, ignorando turno configurado, bloqueios e horários já ocupados (overbooking: só para IS do passado já finalizadas, onde não há agenda real a proteger). */
const horaDeOverbooking = (): string => {
  for (const t of TURNOS) {
    const slots = slotsDoTurno(t.id);
    if (slots.length) return slots[0];
  }
  return '08:00';
};

/**
 * Propõe a gravação de cada linha, em ordem. A entrevista ocupa o 1º slot livre do perito na Data Laudo (retroativo);
 * sem slot livre (fora do turno dele, dia cheio etc.), usa overbooking (qualquer horário do 1º turno do dia) — são
 * sempre IS do passado (TIS já assinado). Os slots tomados por linhas anteriores do lote contam como ocupados.
 */
export const proporLote = (linhas: LinhaLoteIS[], ctx: ContextoLote): ResultadoLinha[] => {
  const ocupados = new Set(ctx.ocupados);
  const vistos = new Set<string>();
  const militaresPorNip = new Map(ctx.militares.map(m => [m.id, m]));

  return linhas.map((l): ResultadoLinha => {
    const recusa = (motivo: string): ResultadoLinha => ({ linha: l, ok: false, motivo });
    if (!l.is) return recusa('Nº da IS ausente');
    if (vistos.has(l.is)) return recusa('IS repetida no lote');
    const atual = ctx.existentes.get(l.is);

    // IS existente já finalizada: atualização de segurança — não recalcula horário, laudo nem entrevista já
    // gravados (reimportar o mesmo CSV não causa churn de agenda nem apaga o que já foi concluído).
    if (atual && atual.situacao === 'finalizada') {
      vistos.add(l.is);
      return {
        linha: l, ok: true, atual, avisos: ['IS já finalizada: nenhuma alteração aplicada'],
        dados: {
          dataAbertura: atual.dataAbertura, dataEntrevista: atual.dataEntrevista, finalidade: atual.finalidade, grupoFinalidade: atual.grupoFinalidade,
          amp: atual.amp, peritoUid: atual.peritoUid, peritoNome: atual.peritoNome, peritoGmail: atual.peritoGmail,
          inspecionadoId: atual.inspecionadoId, inspecionado: atual.inspecionado, laudo: atual.laudo, dataLaudo: atual.dataLaudo,
          restricoes: atual.restricoes, tis: atual.tis, ds1a: atual.ds1a, status: atual.status, criadoPor: ctx.usuario,
        } as DadosImportacaoIS,
      };
    }

    let militar = militaresPorNip.get(l.nip) ?? null;
    let novoCadastro: MilitarDoc | undefined;
    if (!militar) {
      if (!l.nip || l.nip.length !== 8) return recusa('Inspecionado sem NIP: cadastre manualmente');
      const nipFormatado = formatNip(l.nip);
      novoCadastro = {
        nip: l.nip, nome: l.nome, pgq: l.posto, inspecionado: montarInspecionado(l.posto, nipFormatado, l.nome),
        om: '', temporario: undefined, ativo: true, email: '',
        cadastroPendente: true, camposPendentes: ['om', 'vinculo', 'pgq'],
      };
      militar = { id: l.nip, ...novoCadastro } as MilitarRecord;
    }

    let achada = acharFinalidade(l.finalidade, ctx.grupos);
    let viaIA = false;
    if (!achada && ctx.iaFinalidades) {
      const achadaIA = ctx.iaFinalidades.get(chaveFinalidadeTexto(l.finalidade));
      if (achadaIA) { achada = achadaIA; viaIA = true; }
    }
    if (!achada) return recusa('Finalidade não reconhecida');

    const junta = ampDaJunta(l.amp);
    const avisosFinalidade = viaIA ? ['finalidade via IA: confira'] : [];

    // Situação do SINAIS fora de "Assinaturas Pendentes"/"TIS Assinado": IS Aberta, sem agendamento (sem data nem médico).
    if (statusForaDoPadrao(l)) {
      if (!l.inicio) return recusa('Data de início inválida');
      vistos.add(l.is);
      return {
        linha: l, ok: true, avisos: avisosFinalidade, novoCadastro, atual,
        dados: {
          dataAbertura: l.inicio, dataEntrevista: '', finalidade: achada.finalidade, grupoFinalidade: achada.grupo,
          amp: (junta || achada.amp) as AmpIS,
          peritoUid: '', peritoNome: '', peritoGmail: '',
          inspecionadoId: militar.id, inspecionado: militar.inspecionado,
          laudo: '', dataLaudo: '', restricoes: '', tis: '', ds1a: '', status: 'aberta', criadoPor: ctx.usuario, importadaEmLote: true,
        } as DadosImportacaoIS,
      };
    }

    // TIS vazio: IS Aberta e não agendada (médico já selecionado quando identificável).
    if (!l.tis) {
      if (!l.inicio) return recusa('Data de início inválida');
      const futuraOuHoje = l.inicio >= ctx.hoje;
      if (junta === 'JRS' && futuraOuHoje) {
        const resposta = ctx.respostasAbertaJrs?.get(chaveLinha(l));
        if (!resposta) return { linha: l, ok: 'pendente_resposta', motivo: 'IS aberta de hoje/futura (JRS): escolha data e perito' };
        const perito = ctx.peritos.find(p => p.uid === resposta.peritoUid) ?? null;
        if (!perito) return recusa('Perito escolhido não encontrado');
        const duracao = duracaoDoGrupo(achada.grupo);
        const hora = slotsLivresDoDia(perito.uid, resposta.data, ctx.config, ctx.bloqueios, ocupados, duracao)[0];
        const dataEntrevista = hora ? `${resposta.data}T${hora}` : '';
        if (hora) chavesOcupadas(perito.uid, dataEntrevista, duracao).forEach(k => ocupados.add(k));
        vistos.add(l.is);
        return {
          linha: l, ok: true, avisos: [...avisosFinalidade, ...(hora ? [] : ['sem horário'])], novoCadastro, atual,
          dados: {
            dataAbertura: l.inicio, dataEntrevista, finalidade: achada.finalidade, grupoFinalidade: achada.grupo,
            amp: (junta || achada.amp) as AmpIS,
            peritoUid: perito.uid, peritoNome: perito.usuario, peritoGmail: perito.gmail,
            inspecionadoId: militar.id, inspecionado: militar.inspecionado,
            laudo: '', dataLaudo: '', restricoes: '', tis: '', ds1a: '', status: 'aberta', criadoPor: ctx.usuario, importadaEmLote: true,
          } as DadosImportacaoIS,
        };
      }
      const perito = peritoDaLinha(l.amp, ctx.peritos);
      vistos.add(l.is);
      return {
        linha: l, ok: true, avisos: perito ? avisosFinalidade : [...avisosFinalidade, 'sem médico'], novoCadastro, atual,
        dados: {
          dataAbertura: l.inicio, dataEntrevista: '', finalidade: achada.finalidade, grupoFinalidade: achada.grupo,
          amp: (junta || achada.amp) as AmpIS,
          peritoUid: perito?.uid ?? '', peritoNome: perito?.usuario ?? '', peritoGmail: perito?.gmail ?? '',
          inspecionadoId: militar.id, inspecionado: militar.inspecionado,
          laudo: '', dataLaudo: '', restricoes: '', tis: '', ds1a: '', status: 'aberta', criadoPor: ctx.usuario, importadaEmLote: true,
        } as DadosImportacaoIS,
      };
    }

    // TIS preenchido: IS Finalizada (TIS assinado), mesmo sem DS-1a.
    const perito = peritoDaLinha(l.amp, ctx.peritos);
    if (!perito) return recusa('Perito não identificado');
    const dataLaudo = l.laudo || l.inicio;
    if (!dataLaudo) return recusa('Data do laudo inválida');

    const avisos = [...avisosFinalidade];
    const laudo = laudoAptoPadrao(ctx.formas, achada.finalidade, vinculoDoCadastro(militar), tipoServicoDoCadastro(militar)) ?? '';
    if (!laudo) avisos.push('sem laudo padrão');

    const duracao = duracaoDoGrupo(achada.grupo);
    const livres = (config: ConfigAgenda) => slotsLivresDoDia(perito.uid, dataLaudo, config, ctx.bloqueios, ocupados, duracao);
    const hora = livres(ctx.config)[0] ?? livres({ [perito.uid]: TURNOS_TODOS_OS_DIAS })[0] ?? horaDeOverbooking();
    const dataEntrevista = `${dataLaudo}T${hora}`;

    // Atualização que finaliza a IS agora (não é criação) sem DS-1A: falta saber se a MSG de resultado já foi
    // enviada (fora do app) — uma pergunta só para o lote inteiro, não por linha.
    if (atual && ctx.respostaMsgJaEnviada === undefined) {
      return { linha: l, ok: 'pendente_resposta', motivo: MOTIVO_PENDENTE_MSG_LOTE };
    }

    chavesOcupadas(perito.uid, dataEntrevista, duracao).forEach(k => ocupados.add(k));
    vistos.add(l.is);

    const ds1aPendenteLote = !!atual && ctx.respostaMsgJaEnviada === false;
    const dados = {
      dataAbertura: l.inicio || dataLaudo, dataEntrevista, finalidade: achada.finalidade, grupoFinalidade: achada.grupo,
      amp: (junta || achada.amp) as AmpIS,
      peritoUid: perito.uid, peritoNome: perito.usuario, peritoGmail: perito.gmail,
      inspecionadoId: militar.id, inspecionado: militar.inspecionado,
      laudo, dataLaudo, dataConclusao: dataLaudo, restricoes: '', tis: l.tis, ds1a: '',
      status: 'tis_assinado', criadoPor: ctx.usuario,
      importadaEmLote: true, emailsDispensados: { agendamento: dataEntrevista },
      ...(ds1aPendenteLote ? { ds1aPendenteLote: true } : {}),
    } as DadosImportacaoIS;

    const minutaParaRegistrar = atual && ctx.respostaMsgJaEnviada === true
      ? camposMinutaMsgIS(
          { is: Number(l.is), finalidade: achada.finalidade, grupoFinalidade: achada.grupo, inspecionado: militar.inspecionado,
            dataAbertura: dados.dataAbertura, amp: dados.amp, dataLaudo, laudo, tis: l.tis, ds1a: DS1A_PLACEHOLDER_MSG_ENVIADA,
            peritoNome: perito.usuario, dataEntrevista, restricoes: '' },
          { om: militar.om, feminino: militar.sexo === 'Feminino', vinculo: vinculoDoCadastro(militar) },
        )
      : undefined;

    return { linha: l, ok: true, avisos, novoCadastro, atual, dados, minutaParaRegistrar };
  });
};
