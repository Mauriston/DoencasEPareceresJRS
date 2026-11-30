// Ficheiro: components/ui/AcaoTerciaria.tsx
// Botão terciário do DS (auditoria v3.2, 1.2 / BT4): "Rótulo ›" — Button/ButtonLink ghost sm, navy 14/700, alvo 44 no toque,
// SEM sublinhado. É o único jeito de navegar a partir de um card ("Ver todos ›", "Abrir planilha ›"); link só em frase (TextLink).
// `to` = rota interna (ButtonLink); `onClick` = botão. Use o `className` para o recuo (-mr-3 no canto direito do card).
import React from 'react';
import { Button, ButtonLink } from './Button';

interface Props {
  children: React.ReactNode;
  to?: string;
  onClick?: () => void;
  ariaLabel?: string;
  className?: string;
  /** Quando o terciário abre/fecha algo na própria página (ex.: "Ver tudo (N)"). */
  ariaExpanded?: boolean;
  ariaControls?: string;
}

export const AcaoTerciaria: React.FC<Props> = ({ children, to, onClick, ariaLabel, className = '-mr-3', ariaExpanded, ariaControls }) => {
  const conteudo = (
    <>
      {children}
      <span className="material-symbols-outlined text-[18px] -mr-1" aria-hidden="true">chevron_right</span>
    </>
  );
  const classe = `shrink-0 ${className}`;
  return to
    ? <ButtonLink to={to} variant="ghost" size="sm" aria-label={ariaLabel} className={classe}>{conteudo}</ButtonLink>
    : <Button variant="ghost" size="sm" onClick={onClick} aria-label={ariaLabel} aria-expanded={ariaExpanded} aria-controls={ariaControls} className={classe}>{conteudo}</Button>;
};
