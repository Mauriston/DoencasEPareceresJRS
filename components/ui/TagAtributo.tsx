// Ficheiro: components/ui/TagAtributo.tsx
// Atributo de um registro (especialidade, CID, dispensa, VDF, temporário): chip NEUTRO, retangular, sem ponto
// (auditoria v3.2, CG6). Estado (agendada, ativo, apto…) NÃO vai aqui: é o StatusTag (ponto + texto colorido).
import React from 'react';

interface TagAtributoProps {
  children: React.ReactNode;
  title?: string;
  className?: string;
}

export const TagAtributo: React.FC<TagAtributoProps> = ({ children, title, className = '' }) => (
  <span
    title={title}
    className={`inline-flex items-center max-w-full px-2 py-1 rounded-md border border-line bg-thead text-xs font-semibold leading-none text-ink-3 whitespace-nowrap ${className}`}
  >
    <span className="truncate">{children}</span>
  </span>
);
