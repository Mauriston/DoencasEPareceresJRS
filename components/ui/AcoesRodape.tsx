// Ficheiro: components/ui/AcoesRodape.tsx
// Ações do rodapé de um Drawer/bottom sheet, adaptadas à tela:
//  • desktop (≥ md): os Buttons do DS lado a lado, na ordem dada (como os rodapés de sempre —
//    a principal por último);
//  • mobile (< md): o rodapé ÚNICO do sheet (SheetRodape, auditoria v3.2 BT2): a PRINCIPAL (a última ação primária — a mesma
//    que fica por último no desktop) ocupa a linha, à direita, e as demais vão para o ⋮ à esquerda (a destrutiva, em vinho —
//    quem a monta deve confirmar com ConfirmDialog). Nada flutua sobre o corpo: ele rola até acima do rodapé.
// "Fechar"/"Cancelar" que só fecham o sheet não entram aqui (no mobile o sheet fecha no X ou
// arrastando). `motivo` explica, acima do botão, por que a principal está desabilitada (BT3).
// Para o botão flutuante de uma PÁGINA (ações de criação do perfil), use <FabAcoes> de Fab.tsx.
import React from 'react';
import { useIsDesktop } from '../../hooks/useIsDesktop';
import { Button } from './Button';
import { SheetRodape } from './SheetRodape';
import type { ItemMenu } from './MenuAcoes';

export interface AcaoRodape {
  id: string;
  rotulo: string;
  /** Material Symbol. */
  icone: string;
  onClick: () => void;
  variante?: 'primary' | 'secondary' | 'destructive';
  disabled?: boolean;
  loading?: boolean;
}

interface Props {
  acoes: AcaoRodape[];
  /** Classes extras do contêiner da barra de botões (desktop). */
  className?: string;
  /** Por que a principal está desabilitada (mostrado acima, no celular). */
  motivo?: string;
}

/** Submete um <form> pelo id — para ações de rodapé que salvam um formulário (valida como o submit nativo). */
export const submeterFormulario = (formId: string) => {
  const form = document.getElementById(formId);
  if (form instanceof HTMLFormElement) form.requestSubmit();
};

/** A principal: a última ação primária; sem primária, a última que não é destrutiva; só destrutivas → -1 (só o ⋮). */
export const indicePrincipal = (acoes: AcaoRodape[]): number => {
  for (let i = acoes.length - 1; i >= 0; i--) if ((acoes[i].variante ?? 'primary') === 'primary') return i;
  for (let i = acoes.length - 1; i >= 0; i--) if (acoes[i].variante !== 'destructive') return i;
  return -1;
};

export const AcoesRodape: React.FC<Props> = ({ acoes, className = '', motivo }) => {
  const isDesktop = useIsDesktop();
  if (!acoes.length) return null;

  if (isDesktop) {
    const botoes = acoes.map(a => (
      <Button key={a.id} variant={a.variante ?? 'primary'} icon={a.icone} onClick={a.onClick} disabled={a.disabled} loading={a.loading}>
        {a.rotulo}
      </Button>
    ));
    // Sem className, os botões entram direto no flex do rodapé (alinhados aos vizinhos, ex.: "Cancelar").
    return className ? <div className={`flex flex-row flex-wrap items-center justify-end gap-2 ${className}`}>{botoes}</div> : <>{botoes}</>;
  }

  const iP = indicePrincipal(acoes);
  const p = iP >= 0 ? acoes[iP] : undefined;
  const secundarias: ItemMenu[] = acoes.filter((_, i) => i !== iP).map(a => ({
    rotulo: a.rotulo, icone: a.icone, onClick: a.onClick, perigo: a.variante === 'destructive', desabilitado: a.disabled || a.loading,
  }));
  return (
    <SheetRodape
      primaria={p && { rotulo: p.rotulo, icone: p.icone, onClick: p.onClick, disabled: p.disabled, loading: p.loading }}
      secundarias={secundarias} motivo={motivo}
    />
  );
};
