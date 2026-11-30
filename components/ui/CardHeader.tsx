// Ficheiro: components/ui/CardHeader.tsx
// Cabeçalho de card avulso (auditoria v3.2, CG5): título 16/700 + `acao` = terciário "Rótulo ›" à direita
// (Button ghost sm, navy 14/700, alvo 44 no toque, SEM sublinhado). Para cards com `title`, o próprio <Card> já
// desenha o cabeçalho; use este quando o card tem layout próprio (KPIs, gráfico, lista de borda a borda).
import React from 'react';
import { Button, ButtonLink } from './Button';

export interface AcaoCabecalho {
  rotulo: string;
  onClick?: () => void;
  /** Rota interna: renderiza um link (ButtonLink) em vez de botão. */
  to?: string;
  /** rótulo acessível mais longo, se precisar (ex.: "Ver todas as pendências"). */
  ariaLabel?: string;
}

interface CardHeaderProps {
  title: React.ReactNode;
  /** Nível do título (padrão h3; h2 quando o card é uma seção da página). */
  as?: 'h2' | 'h3';
  /** Terciário à direita do título. */
  acao?: AcaoCabecalho;
  /** Linha de apoio abaixo do título (12/500 ink-3). */
  descricao?: React.ReactNode;
  /** Padding horizontal/superior próprio (card com padding="none"). */
  className?: string;
  id?: string;
}

export const CardHeader: React.FC<CardHeaderProps> = ({ title, as: Titulo = 'h3', acao, descricao, className = '', id }) => (
  <div className={`flex items-start justify-between gap-3 ${className}`}>
    <div className="min-w-0 py-1">
      <Titulo id={id} className="text-h3 font-bold text-navy">{title}</Titulo>
      {descricao && <p className="text-xs font-medium text-ink-3 mt-0.5">{descricao}</p>}
    </div>
    {acao && (() => {
      const conteudo = (
        <>
          {acao.rotulo}
          <span className="material-symbols-outlined text-[18px] -mr-1" aria-hidden="true">chevron_right</span>
        </>
      );
      const classe = 'shrink-0 -mr-3';
      return acao.to
        ? <ButtonLink to={acao.to} variant="ghost" size="sm" aria-label={acao.ariaLabel} className={classe}>{conteudo}</ButtonLink>
        : <Button variant="ghost" size="sm" onClick={acao.onClick} aria-label={acao.ariaLabel} className={classe}>{conteudo}</Button>;
    })()}
  </div>
);
