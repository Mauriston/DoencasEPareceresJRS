// Ficheiro: components/ui/KpiMini.tsx
// KPI do DS (auditoria v3.2, 1.3/CG4): cartão com hairline e gradiente branco→ouro (5%); RÓTULO 12/600 EM CIMA, até 2
// linhas, sem reticências (quebra, nunca corta); NÚMERO 24/800 navy embaixo (a cor semântica, quando existe, vai só no
// número). Sem trilho colorido (exclusivo do IndCard do deck). Use dentro de <KpiGrade> (2 colunas no celular).
import React from 'react';
import { Link } from 'react-router-dom';

interface KpiMiniProps {
  label: string;
  /** Texto/número ou nó (ex.: número + variação do Painel). */
  value: React.ReactNode;
  /** Cor do número (classe de texto); padrão navy. */
  valueClass?: string;
  onClick?: () => void;
  hint?: string;
  /** Rota interna: o cartão vira link. */
  to?: string;
  ariaLabel?: string;
  /** Sem borda e gradiente: fundo thead, para KPI dentro de um card (nunca card dentro de card). */
  plano?: boolean;
  className?: string;
}

export const KpiMini: React.FC<KpiMiniProps> = ({ label, value, valueClass = 'text-navy', onClick, hint, to, ariaLabel, plano = false, className = '' }) => {
  const corpo = (
    <>
      <p className="text-xs font-semibold text-ink-3 leading-snug min-h-9 break-words">{label}</p>
      <p className={`text-kpi tabular-nums font-extrabold font-heading mt-1 leading-none ${valueClass}`}>{value}</p>
      {hint && <p className="text-xs font-medium text-ink-3 mt-1">{hint}</p>}
    </>
  );
  const base = `block w-full min-w-0 text-left rounded-xl p-4 ${plano ? 'bg-thead' : 'border border-line bg-gradient-to-b from-white to-gold/5'} ${className}`;
  if (to) return <Link to={to} aria-label={ariaLabel} className={`${base} hover:ring-1 hover:ring-navy transition-shadow focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold`}>{corpo}</Link>;
  return onClick ? (
    <button type="button" onClick={onClick} className={`${base} hover:border-navy transition-colors cursor-pointer`}>{corpo}</button>
  ) : (
    <div className={base}>{corpo}</div>
  );
};

/** Grade dos KPIs: 2 colunas no celular (calha 12), 4 a partir de md (`colunas` = 3 para três KPIs). Nunca faixa lateral. */
export const KpiGrade: React.FC<{ children: React.ReactNode; colunas?: 3 | 4; className?: string }> = ({ children, colunas = 4, className = '' }) => (
  <div className={`grid grid-cols-2 gap-3 ${colunas === 3 ? 'md:grid-cols-3' : 'md:grid-cols-4'} ${className}`}>{children}</div>
);
