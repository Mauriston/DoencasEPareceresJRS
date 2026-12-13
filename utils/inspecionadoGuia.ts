// Ficheiro: utils/inspecionadoGuia.ts
// Partes do inspecionado para os modelos "Saúde Naval" das guias de exames (servidor/documentos/guiasExames/pdf.ts):
// Nome, NIP e Posto/Graduação POR EXTENSO (sem quadro nem especialidade: "Capitão-Tenente", "Suboficial"), a partir do
// texto "POSTO (QUADRO) NIP NOME" da IS (utils/corposQuadros.ts → montarInspecionado). Regras puras, sem Firebase.
import { separarPosto, type CorposQuadros } from './corposQuadros';
import cq from '../public/corposQuadrosMB.json';

export interface PartesInspecionado { nome: string; nip: string; posto: string }

const POSTOS = (cq as unknown as CorposQuadros).postos;
const NIP = /\b\d{2}\.\d{4}\.\d{2}\b/;

/**
 * "CT (Md) 12.3456.78 FULANO DE TAL" → { posto: "Capitão-Tenente", nip: "12.3456.78", nome: "FULANO DE TAL" }.
 * Posto não reconhecido (dependente, pensionista, texto livre) → posto ''. Sem NIP no texto: `nip` ''.
 * `cadastro` (militares/{id}) tem preferência quando traz o dado.
 */
export const partesDoInspecionado = (inspecionado: string, cadastro: { pgq?: string; nip?: string; nome?: string } = {}): PartesInspecionado => {
  const texto = String(inspecionado ?? '').replace(/\s+/g, ' ').trim();
  const m = NIP.exec(texto);
  const antes = (m ? texto.slice(0, m.index) : '').trim();
  const nome = String(cadastro.nome || '').trim() || (m ? texto.slice(m.index + m[0].length) : texto).trim();
  const nip = String(cadastro.nip || '').trim() || (m ? m[0] : '');
  const pgq = String(cadastro.pgq || '').trim() || antes;
  const sep = pgq ? separarPosto(pgq, POSTOS) : null;
  return { nome, nip: /^\d{8}$/.test(nip) ? `${nip.slice(0, 2)}.${nip.slice(2, 6)}.${nip.slice(6)}` : nip, posto: sep ? POSTOS[sep.posto].nome : '' };
};

/** "AAAA-MM-DD" → { dia: "05", mes: "FEV", ano: "1988" } (mês com 3 letras maiúsculas, padrão militar). Inválida → tudo ''. */
export const dataEmPartes = (iso: string): { dia: string; mes: string; ano: string } => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? '').trim());
  const mes = m ? Number(m[2]) : 0;
  if (!m || mes < 1 || mes > 12) return { dia: '', mes: '', ano: '' };
  return { dia: m[3], mes: ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'][mes - 1], ano: m[1] };
};
