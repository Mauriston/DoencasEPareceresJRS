// Ficheiro: services/finalidadeIA.ts
// Casamento por IA da Finalidade do CSV do SINAIS com a lista de finalidades do app (public/finalidadesIS.json),
// usado na importação em lote de IS (utils/importacaoLoteIS.ts) só quando o casamento determinístico
// (utils/importacaoIS.ts, acharFinalidade) falha — texto com grafia diferente da do app. Gemini via Firebase
// AI Logic (services/geminiAI.ts), no mesmo padrão de services/sinaisIA.ts.
import { gerarComGemini, lerJsonIA } from './geminiAI';
import { chaveFinalidadeTexto } from '../utils/importacaoLoteIS';
import type { GrupoFinalidadeIS } from '../utils/corposQuadros';

export interface FinalidadeAchada { finalidade: string; grupo: string; amp: string }

const INSTRUCOES = [
  'Você recebe uma lista de "finalidades" válidas de Inspeção de Saúde da Marinha do Brasil (cada uma com nome',
  'exato e grupo) e uma lista de textos de finalidade extraídos de um CSV do SINAIS, que não casaram',
  'automaticamente com nenhum nome da lista (grafia diferente, abreviação, texto cortado etc.).',
  'Para cada texto do CSV, devolva o nome EXATO (cópia literal) de uma finalidade da lista que corresponda ao',
  'mesmo sentido, ou null se nenhuma finalidade da lista corresponder com segurança. Não invente nomes fora da lista.',
].join('\n');

/**
 * Resolve, numa só chamada, as finalidades do CSV sem casamento determinístico. Devolve um Map texto normalizado
 * (chaveFinalidadeTexto) → finalidade achada (ou null). Lança erro se a IA falhar; quem chama decide se ignora.
 */
export const resolverFinalidadesIA = async (textosSemCasamento: string[], grupos: GrupoFinalidadeIS[]): Promise<Map<string, FinalidadeAchada | null>> => {
  const unicos = [...new Set(textosSemCasamento.map(t => t.trim()).filter(Boolean))];
  const resultado = new Map<string, FinalidadeAchada | null>();
  if (!unicos.length) return resultado;

  const lista = grupos.flatMap(g => g.finalidades.map(f => ({ nome: f.nome, grupo: f.grupoRegras ?? g.grupo, amp: f.amp })));
  const r = await gerarComGemini({
    contexto: 'importação em lote de IS (casamento de finalidade)',
    arquivos: [],
    temperature: 0,
    instrucoes: [
      INSTRUCOES,
      '',
      'Lista de finalidades válidas (JSON):',
      JSON.stringify(lista),
      '',
      'Textos do CSV a resolver (JSON):',
      JSON.stringify(unicos),
      '',
      'Devolva um array, na mesma ordem dos textos, cada item { texto, finalidadeAchada } (finalidadeAchada é o nome',
      'exato da lista, ou null).',
    ].join('\n'),
    esquema: Schema => Schema.object({
      properties: {
        itens: Schema.array({
          items: Schema.object({
            properties: { texto: Schema.string(), finalidadeAchada: Schema.string() },
            optionalProperties: ['finalidadeAchada'],
          }),
        }),
      },
    }),
  });
  const lido = lerJsonIA<{ itens: { texto: string; finalidadeAchada?: string }[] }>(r, 'Não foi possível casar as finalidades pela IA.');
  const porNome = new Map(lista.map(f => [f.nome, f]));
  (lido.itens || []).forEach(item => {
    const achada = item.finalidadeAchada ? porNome.get(item.finalidadeAchada) : undefined;
    resultado.set(chaveFinalidadeTexto(item.texto), achada ? { finalidade: achada.nome, grupo: achada.grupo, amp: achada.amp } : null);
  });
  return resultado;
};
