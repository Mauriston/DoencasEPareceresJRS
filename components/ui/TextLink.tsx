// Ficheiro: components/ui/TextLink.tsx
// Link de texto do DS (auditoria v3.2, 1.2): SÓ para referência dentro de frase — `text-blue underline underline-offset-2`.
// Navegação a partir de um card é o terciário (CardHeader `acao`), não um link. `to` = rota interna (react-router);
// `href` = externo (https abre em nova aba com rel seguro; tel:/mailto: abrem no app); `onClick` sem destino = <button> com a mesma aparência.
import React from 'react';
import { Link } from 'react-router-dom';

const CLASSE = 'inline text-blue underline underline-offset-2 hover:text-navy rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold';

type Comum = { children: React.ReactNode; className?: string };
type PropsTo = Comum & { to: string; href?: never; onClick?: never } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'children' | 'className'>;
type PropsHref = Comum & { href: string; to?: never; onClick?: never } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'children' | 'className'>;
type PropsBotao = Comum & { onClick: () => void; to?: never; href?: never } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'children' | 'className'>;
export type TextLinkProps = PropsTo | PropsHref | PropsBotao;

export const TextLink: React.FC<TextLinkProps> = (props) => {
  const { children, className = '', ...resto } = props;
  const classe = `${CLASSE} ${className}`;
  if ('to' in resto && resto.to !== undefined) {
    const { to, ...r } = resto as Omit<PropsTo, 'children' | 'className'>;
    return <Link to={to} className={classe} {...r}>{children}</Link>;
  }
  if ('href' in resto && resto.href !== undefined) {
    const r = resto as Omit<PropsHref, 'children' | 'className'>;
    const externo = /^https?:/i.test(r.href);
    return <a {...(externo ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className={classe} {...r}>{children}</a>;
  }
  const r = resto as Omit<PropsBotao, 'children' | 'className'>;
  return <button type="button" className={`${classe} align-baseline touch-exempt`} {...r}>{children}</button>;
};
