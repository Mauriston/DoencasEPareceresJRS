// Ficheiro: components/ui/StatusTag.tsx
// Tag de estado do DS (auditoria v3.2, CG6): ponto colorido + texto colorido, sem caixa, sem contorno — o
// estado é SEMPRE escrito por extenso (nunca uma sigla de uma letra) e a cor vem de uma paleta fixa: verde =
// favorável/concluído, vinho = desfavorável/vigente, ouro-ink = atenção, neutro = sem resultado. O ponto reforça
// a cor para quem não a distingue. Atributo (especialidade, CID, dispensa, VDF) NÃO é estado: use TagAtributo.
import React from 'react';

export type StatusTone = 'success' | 'danger' | 'attention' | 'neutral' | 'navy' | 'navyOutline' | 'muted';

const TONES: Record<StatusTone, { texto: string; dot: string }> = {
  success: { texto: 'text-green-700', dot: 'bg-green' },
  danger: { texto: 'text-wine', dot: 'bg-wine' },
  attention: { texto: 'text-gold-ink', dot: 'bg-gold' },
  neutral: { texto: 'text-ink-3', dot: 'bg-ink-4' },
  navy: { texto: 'text-navy', dot: 'bg-navy' },
  // Ponto vazado (anel), não uma tag contornada.
  navyOutline: { texto: 'text-navy', dot: 'border-2 border-navy' },
  muted: { texto: 'text-ink-3', dot: 'bg-ink-5' },
};

interface StatusTagProps {
  tone: StatusTone;
  children: React.ReactNode;
  /** Mostra o ponto colorido antes do texto (padrão). */
  dot?: boolean;
  title?: string;
  className?: string;
}

export const StatusTag: React.FC<StatusTagProps> = ({ tone, children, dot = true, title, className = '' }) => {
  const t = TONES[tone];
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1.5 text-xs font-bold leading-tight whitespace-nowrap ${t.texto} ${className}`}
    >
      {dot && <span aria-hidden="true" className={`w-2 h-2 rounded-full shrink-0 box-border ${t.dot}`} />}
      {children}
    </span>
  );
};
