// Ficheiro: components/ui/Lista.tsx
// Lista do celular (auditoria v3.2, CG3 — arquétipo "Lista"): UM card com `padding="none"` e linhas separadas por filete.
// Linha 12 × 16, alvo ≥ 44; título 14/700 (até 2 linhas — line-clamp-2, NUNCA truncate em nome de pessoa), meta 12/500
// ink-3, `tag` (StatusTag/TagAtributo) no alto à direita; `›` quando a linha abre o detalhe (`onAbrir`); `⋮` só quando
// há `acoes` e a linha NÃO abre nada; rodapé "N itens" (`total`). Caixa alta só em nome de pessoa (`nomePessoa`).
//   <Lista total={itens.length}>
//     <LinhaLista titulo={nome} nomePessoa meta="Cabo · HNRe" tag={<StatusTag tone="success">Ativo</StatusTag>} onAbrir={() => ...} />
//   </Lista>
import React from 'react';
import { Card } from './Card';
import { MenuAcoes, type ItemMenu } from './MenuAcoes';
import { rotuloItens } from '../../utils/abasUi';

interface ListaProps {
  children: React.ReactNode;
  /** Total para o rodapé "N itens"; ausente = sem rodapé. */
  total?: number;
  /** Palavras do rodapé (padrão item/itens). */
  singular?: string;
  plural?: string;
  /** Rótulo acessível da lista. */
  rotulo?: string;
  /** Conteúdo extra no rodapé, à direita do contador (ex.: "Mostrar mais"). */
  rodape?: React.ReactNode;
  className?: string;
}

export const Lista: React.FC<ListaProps> = ({ children, total, singular, plural, rotulo, rodape, className = '' }) => (
  <Card padding="none" className={className}>
    <ul aria-label={rotulo} className="divide-y divide-line">{children}</ul>
    {(total !== undefined || rodape) && (
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-line bg-thead/60 text-xs font-medium text-ink-3">
        <span className="tabular-nums">{total !== undefined ? rotuloItens(total, singular, plural) : ''}</span>
        {rodape}
      </div>
    )}
  </Card>
);

interface LinhaListaProps {
  titulo: React.ReactNode;
  /** Nome de pessoa: caixa alta (única exceção do DS). */
  nomePessoa?: boolean;
  /** Linha de apoio 12/500 ink-3 (pode ser ReactNode com várias partes). */
  meta?: React.ReactNode;
  /** Estado/atributo no alto à direita (StatusTag, TagAtributo). */
  tag?: React.ReactNode;
  /** Abre o detalhe: a linha inteira vira botão e mostra `›`. */
  onAbrir?: () => void;
  /** Ações da linha (⋮). Só aparece quando a linha não abre nada (`onAbrir` ausente). */
  acoes?: ItemMenu[];
  rotuloAcoes?: string;
  /** Ação de ícone ao lado da linha que abre o detalhe (ex.: imprimir) — fica fora do botão da linha. */
  acaoExtra?: React.ReactNode;
  /** Rótulo acessível do botão da linha (padrão: o texto do título quando for string). */
  ariaLabel?: string;
  className?: string;
}

export const LinhaLista: React.FC<LinhaListaProps> = ({ titulo, nomePessoa = false, meta, tag, onAbrir, acoes, rotuloAcoes, acaoExtra, ariaLabel, className = '' }) => {
  const corpo = (
    <>
      <span className="min-w-0 flex-1">
        <span className={`block text-sm font-bold text-navy leading-snug line-clamp-2 break-words ${nomePessoa ? 'uppercase' : ''}`}>{titulo}</span>
        {meta && <span className="block mt-0.5 text-xs font-medium text-ink-3 leading-snug break-words">{meta}</span>}
      </span>
      {tag && <span className="shrink-0 max-w-[45%] self-start pt-0.5 text-right">{tag}</span>}
    </>
  );
  const rotulo = ariaLabel ?? (typeof titulo === 'string' ? titulo : undefined);
  if (onAbrir) {
    return (
      <li className={`${acaoExtra ? 'flex items-center pr-2' : ''} ${className}`}>
        <button
          type="button" onClick={onAbrir} aria-label={rotulo}
          className="w-full min-w-0 min-h-11 flex items-center gap-3 px-4 py-3 text-left hover:bg-thead focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold"
        >
          {corpo}
          <span className="material-symbols-outlined text-[20px] text-ink-4 shrink-0 -mr-1" aria-hidden="true">chevron_right</span>
        </button>
        {acaoExtra && <div className="shrink-0">{acaoExtra}</div>}
      </li>
    );
  }
  const temAcoes = !!acoes && acoes.length > 0;
  return (
    <li className={`flex items-center min-h-11 ${className}`}>
      <div className="flex-1 min-w-0 flex items-center gap-3 pl-4 pr-4 py-3">{corpo}</div>
      {temAcoes && <div className="shrink-0 pr-2"><MenuAcoes rotulo={rotuloAcoes ?? `Ações${rotulo ? `: ${rotulo}` : ''}`} itens={acoes!} /></div>}
    </li>
  );
};
