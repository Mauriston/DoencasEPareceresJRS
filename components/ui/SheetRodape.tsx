// Ficheiro: components/ui/SheetRodape.tsx
// Rodapé ÚNICO de sheet/diálogo (auditoria v3.2, BT2): `⋮` à esquerda com as ações secundárias (MenuAcoes; o destrutivo
// entra aqui, em vinho, e confirma com ConfirmDialog) e a primária ocupando o resto da largura. Vai no `footer` do
// Drawer/Dialog (que já é fixo embaixo e mantém o corpo rolando ACIMA dele — nenhum campo fica coberto). Substitui o
// flutuante estendido do AcoesRodape dentro de sheets e os botões empilhados em largura total.
// A primária desabilitada mostra o motivo visível ACIMA (`motivo`, ex.: "Adicione 2 imagens") — BT3.
// ≥ md: ⋮ à esquerda e a primária do tamanho do rótulo, à direita (como os rodapés de sempre).
import React from 'react';
import { Button } from './Button';
import { MenuAcoes, type ItemMenu } from './MenuAcoes';

export interface PrimariaRodape {
  rotulo: string;
  onClick?: () => void;
  icone?: string;
  disabled?: boolean;
  loading?: boolean;
  /** 'submit' + `form` salvam um <form> do corpo (pelo id) sem onClick. */
  type?: 'button' | 'submit';
  form?: string;
}

interface SheetRodapeProps {
  /** Sem primária (ex.: só ações de apoio/destrutivas), o rodapé mostra apenas o ⋮. */
  primaria?: PrimariaRodape;
  /** Secundárias e destrutivas (⋮). Vazio/ausente = sem o ⋮. */
  secundarias?: ItemMenu[];
  rotuloMenu?: string;
  /** Por que a primária está desabilitada (mostrado acima dos botões enquanto `primaria.disabled`). */
  motivo?: string;
  className?: string;
}

export const SheetRodape: React.FC<SheetRodapeProps> = ({ primaria, secundarias, rotuloMenu = 'Mais ações', motivo, className = '' }) => {
  const temMenu = !!secundarias && secundarias.length > 0;
  return (
    <div className={`w-full flex flex-col gap-2 ${className}`}>
      {motivo && primaria?.disabled && <p role="status" className="text-xs font-medium text-ink-3">{motivo}</p>}
      <div className="flex items-center gap-2 md:justify-end">
        {temMenu && (
          <div className="md:mr-auto">
            <MenuAcoes rotulo={rotuloMenu} itens={secundarias!} />
          </div>
        )}
        {primaria && <Button
          type={primaria.type ?? 'button'} form={primaria.form} onClick={primaria.onClick}
          icon={primaria.icone} disabled={primaria.disabled} loading={primaria.loading}
          className="flex-1 md:flex-none"
        >
          {primaria.rotulo}
        </Button>}
      </div>
    </div>
  );
};
