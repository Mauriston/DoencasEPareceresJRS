// Ficheiro: components/ui/Drawer.tsx
// Painel de formulário que se adapta à tela: barra lateral à direita no
// desktop (≥ md) e bottom sheet no mobile. Mesmo contrato do Dialog (título,
// ícone, corpo, rodapé de ações); fecha com Esc e ao tocar fora. Padding 16 no celular, 20 a partir de md; título 18/800
// no celular (20 no desktop). Rodapé: UMA linha (BT2) — <SheetRodape> (⋮ + primária) ou, no máximo, "Cancelar" secundário + primária; o corpo rola acima dele.
import React, { useEffect, useId, useRef } from 'react';
import { useIsDesktop } from '../../hooks/useIsDesktop';
import { useEscapeEmpilhado } from '../../hooks/useEscapeEmpilhado';
import { SheetArrastavel } from './SheetArrastavel';

interface DrawerProps {
  title: string;
  icon?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** Conteúdo extra na barra do topo, logo após o título (ex.: chip de status). */
  tituloExtra?: React.ReactNode;
  /** Ação(ões) discretas no topo, à direita, antes do "Fechar" (ex.: Button ghost sm "Abrir ficha"). */
  acoesTopo?: React.ReactNode;
  /** Impede fechar por Esc/fora/arrasto/botão (ex.: etapa obrigatória). */
  travado?: boolean;
  /** Classe de camada (z-index). Padrão: z-drawer; o Dialog no celular usa z-dialog. */
  camada?: string;
}

export const Drawer: React.FC<DrawerProps> = ({ title, icon, onClose, children, footer, tituloExtra, acoesTopo, travado = false, camada = 'z-drawer' }) => {
  const isDesktop = useIsDesktop();
  const titleId = useId();
  const painel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    painel.current?.focus();
  }, []);
  useEscapeEmpilhado(onClose, !travado);

  return (
    <div className={`fixed inset-0 ${camada}`}>
      <div className="absolute inset-0 bg-black/50 animate-backdrop-in" onMouseDown={() => { if (!travado) onClose(); }} aria-hidden="true" />
      <SheetArrastavel
        ref={painel}
        onClose={onClose}
        ativo={!isDesktop && !travado}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`absolute bg-white flex flex-col overflow-hidden focus:outline-none shadow-2xl ${
          isDesktop
            ? 'right-0 top-0 h-full w-full max-w-[576px] border-l border-line animate-drawer-in'
            : 'left-0 right-0 bottom-0 rounded-t-2xl max-h-[92dvh] animate-sheet-up'
        }`}
      >
        {!isDesktop && <div className="pt-2.5 pb-1 flex justify-center shrink-0 bg-white" aria-hidden="true"><span className="w-10 h-1 rounded-full bg-line" /></div>}
        <div className="px-4 md:px-5 py-3 bg-white border-b border-line flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {icon && <span className="material-symbols-outlined text-[24px] text-navy shrink-0" aria-hidden="true">{icon}</span>}
            <h2 id={titleId} className="font-heading font-extrabold text-[1.125rem] leading-snug md:text-h2 text-navy line-clamp-2 min-w-0">{title}</h2>
            {tituloExtra && <div className="shrink-0 flex items-center">{tituloExtra}</div>}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {acoesTopo}
            {!travado && (
              <button type="button" onClick={onClose} aria-label="Fechar" className="shrink-0 w-10 h-10 -mr-2 flex items-center justify-center rounded-lg text-ink-3 hover:text-navy hover:bg-thead transition-colors">
                <span className="material-symbols-outlined text-[24px]" aria-hidden="true">close</span>
              </button>
            )}
          </div>
        </div>
        <div data-sheet-corpo="" className={`p-4 md:p-5 overflow-y-auto flex-1 text-sm text-ink ${footer ? '' : 'max-md:pb-[max(1.5rem,calc(env(safe-area-inset-bottom)+0.75rem))]'}`}>{children}</div>
        {footer && <div data-sheet-rodape="" className="px-4 md:px-5 py-3 border-t border-line flex flex-row items-center justify-end gap-2 shrink-0 max-md:[&>:last-child]:flex-1 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</div>}
      </SheetArrastavel>
    </div>
  );
};
