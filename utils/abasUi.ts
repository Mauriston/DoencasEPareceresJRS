// Regras puras dos componentes de abas e listas do DS (components/ui/AbasSublinhadas.tsx, Lista.tsx).

/** Até este número de abas elas dividem a largura; a partir do próximo a faixa rola de lado (auditoria v3.2, 1.5). */
export const MAX_ABAS_DIVIDEM = 3;

export type DistribuirAbas = 'celular' | 'sempre' | 'nunca';

/** Classe de flex de cada aba: divide a largura (≤ 3 abas, conforme `distribuir`) ou fica do tamanho do rótulo (4+ rolam). */
export const classeOcupaAba = (quantidade: number, distribuir: DistribuirAbas): string => {
  if (distribuir === 'nunca' || quantidade > MAX_ABAS_DIVIDEM) return 'flex-none';
  return distribuir === 'sempre' ? 'flex-1' : 'flex-1 md:flex-none';
};

/** Força do esmaecido/botão de cada lado da faixa rolável de abas (AbasSublinhadas): 0 (nada escondido do
 * lado) a 1 (>= `limiarPx` escondidos). Cresce aos poucos nos primeiros `limiarPx` de rolagem — em vez de
 * aparecer de repente no primeiro pixel — para então ficar do tamanho cheio. Tolerância de 1 px (subpixel). */
export const progressoEsmaecido = (scrollLeft: number, clientWidth: number, scrollWidth: number, limiarPx = 40): { esquerda: number; direita: number } => {
  const progresso = (falta: number) => (falta <= 1 ? 0 : Math.min(falta / limiarPx, 1));
  return { esquerda: progresso(scrollLeft), direita: progresso(scrollWidth - clientWidth - scrollLeft) };
};

/** Rodapé de lista: "1 item" · "N itens" (número com separador de milhar pt-BR). */
export const rotuloItens = (n: number, singular = 'item', plural = 'itens'): string =>
  `${n.toLocaleString('pt-BR')} ${n === 1 ? singular : plural}`;

/** Dia do mês (1–31) de uma data AAAA-MM-DD, para o círculo do cabeçalho de AgendaDia. Inválida = ''. */
export const diaDoMes = (data: string): string => {
  const m = /^\d{4}-\d{2}-(\d{2})/.exec(data);
  return m ? String(Number(m[1])) : '';
};

/** Resumo do dia da agenda: "3 inspeções" · "1 inspeção" · "" (vazio). */
export const resumoQuantidade = (n: number, singular: string, plural: string): string => (n > 0 ? rotuloItens(n, singular, plural) : '');
