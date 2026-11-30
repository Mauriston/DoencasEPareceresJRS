// Ficheiro: components/ui/EmptyState.tsx
// Estado vazio do DS (auditoria v3.2, CG7): ícone + título + dica + ação opcional. A `description` descreve o VERBO
// ("Registre o primeiro afastamento para ele aparecer aqui"), NUNCA o nome de um botão — no celular o "+" é flutuante e
// não tem rótulo. Quando a ação cabe, passe `action` (botão secundário) ou `acao` ({ rotulo, onClick }).
import React from 'react';
import { Button } from './Button';

interface EmptyStateProps {
  icon?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
  /** Atalho: botão SECUNDÁRIO com o verbo da ação (ignorado se `action` vier). */
  acao?: { rotulo: string; onClick: () => void; icone?: string };
}

export const EmptyState: React.FC<EmptyStateProps> = ({ icon = 'inbox', title, description, action, acao }) => (
  <div className="px-4 py-10 md:p-10 text-center flex flex-col items-center gap-2">
    <span className="material-symbols-outlined text-[40px] text-ink-4" aria-hidden="true">{icon}</span>
    <p className="text-sm font-bold text-navy">{title}</p>
    {description && <p className="text-xs font-medium text-ink-3 max-w-sm">{description}</p>}
    {(action || acao) && <div className="mt-2">{action ?? <Button variant="secondary" icon={acao!.icone} onClick={acao!.onClick}>{acao!.rotulo}</Button>}</div>}
  </div>
);
