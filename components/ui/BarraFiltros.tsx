// Ficheiro: components/ui/BarraFiltros.tsx
// Barra de filtros das listas no celular (auditoria v3.2, CG2): SearchField (44) → UMA linha de chips roláveis
// (pílula 36, sangria -mx-4 px-4, scroll-padding-inline 16, nada cortado: esmaecido nas bordas) → slot do "N itens".
// Nenhum <select> nativo aqui: filtros com opções = FiltroPopover variante="chip"; liga/desliga = FilterChip.
// Os chips entram como `filtros` (FilterChip/FiltroPopover); o contador, em `resumo` (ex.: rotuloItens(n)).
import React, { useEffect, useRef, useState } from 'react';
import { SearchField } from './Field';
import { progressoEsmaecido } from '../../utils/abasUi';

interface BarraFiltrosProps {
  /** Texto da busca; sem `onBusca` a barra não mostra o campo. */
  busca?: string;
  onBusca?: (valor: string) => void;
  /** Rótulo acessível do campo (ex.: "Buscar inspecionado"). */
  rotuloBusca?: string;
  placeholder?: string;
  /** Chips (FilterChip, FiltroPopover variante="chip"). */
  filtros?: React.ReactNode;
  /** Rótulo da linha de chips (leitores de tela). */
  rotuloFiltros?: string;
  /** Slot do "N itens" / resumo, abaixo dos chips. */
  resumo?: React.ReactNode;
  className?: string;
}

export const BarraFiltros: React.FC<BarraFiltrosProps> = ({
  busca = '', onBusca, rotuloBusca = 'Buscar', placeholder, filtros, rotuloFiltros = 'Filtros', resumo, className = '',
}) => {
  const faixa = useRef<HTMLDivElement>(null);
  const [b, setB] = useState({ esquerda: false, direita: false });
  useEffect(() => {
    const el = faixa.current;
    if (!el) return;
    const medir = () => setB(a => {
      const p = progressoEsmaecido(el.scrollLeft, el.clientWidth, el.scrollWidth);
      const n = { esquerda: p.esquerda > 0, direita: p.direita > 0 };
      return a.esquerda === n.esquerda && a.direita === n.direita ? a : n;
    });
    medir();
    el.addEventListener('scroll', medir, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(medir) : null;
    ro?.observe(el);
    if (el.firstElementChild) ro?.observe(el.firstElementChild);
    return () => { el.removeEventListener('scroll', medir); ro?.disconnect(); };
  }, [!!filtros]);

  return (
    <div className={`flex flex-col gap-3 ${className}`}>
      {onBusca && <SearchField value={busca} onChange={onBusca} label={rotuloBusca} placeholder={placeholder} />}
      {filtros && (
        <div className="relative -mx-4 md:mx-0">
          <div
            ref={faixa} role="group" aria-label={rotuloFiltros}
            style={{ scrollPaddingInline: 16 }}
            className="overflow-x-auto px-4 md:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {/* Chips em pílula de 36 px (a regra de toque do app.css sobe para 44 só a área de toque, não o desenho). */}
            <div className="flex items-center gap-2 w-max md:w-auto md:flex-wrap [&>*]:shrink-0 [&_button]:rounded-full [&_button]:min-h-9 [&_button]:h-9">
              {filtros}
            </div>
          </div>
          {b.esquerda && <span aria-hidden="true" className="md:hidden pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-canvas to-transparent" />}
          {b.direita && <span aria-hidden="true" className="md:hidden pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-canvas to-transparent" />}
        </div>
      )}
      {resumo && <div className="text-xs font-medium text-ink-3">{resumo}</div>}
    </div>
  );
};
