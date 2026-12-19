// Ficheiro: utils/finalidadesCompostas.ts
// Finalidades compostas do SINAIS (uma só finalidade no SINAIS, várias partes, um laudo por parte):
// "DEIXAR O SAM / VDF OU TR OU TI", "ENGAJAMENTO / DEIXAR O SMI / VDF OU TR"… Vêm de data/finalidades.json
// (tipo === "Finalidade Composta", planilha "Finalidades" do DGPM-406/SINAIS) — cada composta já aparece no
// grupo (grupo_finalidade) a que pertence, junto com as demais finalidades do grupo. As regras da IS (CID,
// restrições, duração da entrevista) são sempre as do grupo VERIFICAÇÕES & TÉRMINOS (VDF/TR/TI), qualquer
// que seja o grupo de menu da composta.
import finalidadesData from '../data/finalidades.json';

export const GRUPO_REGRAS_COMPOSTAS = 'VERIFICAÇÕES & TÉRMINOS';

interface FinalidadeRow { grupoFinalidade: string; tipo: string; finalidade: string; amp: string[]; vinculo: string[] }

const NOMES_COMPOSTAS = new Set(
  (finalidadesData as FinalidadeRow[]).filter(r => r.tipo === 'Finalidade Composta').map(r => r.finalidade),
);

export const ehFinalidadeComposta = (nome: string): boolean => NOMES_COMPOSTAS.has(nome);

/** Partes da finalidade (cada uma com o seu laudo): a composta dividida em " / "; a simples, ela mesma. */
export const partesDaFinalidade = (nome: string): string[] =>
  ehFinalidadeComposta(nome) ? nome.split(' / ').map(s => s.trim()).filter(Boolean) : [nome];
