// Ficheiro: components/ui/Accordion.tsx
// Seção retrátil simples (um painel só, não um grupo): cabeçalho com título (+ ícone opcional) e seta que gira;
// clique ou Espaço/Enter no cabeçalho abre/fecha. Usado para agrupar uma parte do formulário que não precisa ficar
// visível o tempo todo (ex.: "AGENDAMENTO" do cadastro de IS), contraído por padrão.
import React, { useId, useState } from 'react';

interface AccordionProps {
  title: string;
  icon?: string;
  /** Aberto por padrão (padrão: contraído). */
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
}

export const Accordion: React.FC<AccordionProps> = ({ title, icon, defaultOpen = false, children, className = '' }) => {
  const [aberto, setAberto] = useState(defaultOpen);
  const id = useId();

  return (
    <div className={`border border-line rounded-xl overflow-hidden ${className}`}>
      <button
        type="button"
        onClick={() => setAberto(a => !a)}
        aria-expanded={aberto}
        aria-controls={`${id}-painel`}
        className="w-full flex items-center gap-2 px-3 py-2.5 text-left hover:bg-thead focus:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-inset"
      >
        {icon && <span className="material-symbols-outlined text-[18px] text-ink-3" aria-hidden="true">{icon}</span>}
        <span className="flex-1 text-xs font-bold text-ink-3 tracking-wide">{title}</span>
        <span className={`material-symbols-outlined text-[20px] text-ink-3 transition-transform ${aberto ? 'rotate-180' : ''}`} aria-hidden="true">expand_more</span>
      </button>
      {aberto && (
        <div id={`${id}-painel`} className="px-3 pb-3 pt-1 space-y-3 border-t border-line">
          {children}
        </div>
      )}
    </div>
  );
};
