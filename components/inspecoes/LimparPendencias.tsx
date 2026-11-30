// Ficheiro: components/inspecoes/LimparPendencias.tsx
// "Limpar pendências" dos modais de e-mails pendentes (só Admin): tira as IS marcadas da lista de pendências sem enviar o
// e-mail (services/firestoreInspecoes.ts → dispensarEmailsPendentes). Destrutivo → vai no ⋮ do rodapé (item vinho, BT1) e
// confirma com ConfirmDialog (vinho cheio à direita, Cancelar secundário).
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ConfirmDialog } from '../ui/Dialog';
import { MenuAcoes } from '../ui/MenuAcoes';

interface Props {
  /** Quantas IS estão marcadas. */
  quantidade: number;
  /** Grava a dispensa; o modal some com as IS na próxima leitura da lista. */
  onLimpar: () => Promise<void>;
  /** Bloqueia enquanto o modal envia. */
  disabled?: boolean;
  onErro: (msg: string) => void;
}

export const LimparPendencias: React.FC<Props> = ({ quantidade, onLimpar, disabled, onErro }) => {
  const [confirmando, setConfirmando] = useState(false);
  const [limpando, setLimpando] = useState(false);
  useEffect(() => { if (!quantidade) setConfirmando(false); }, [quantidade]);
  const limpar = async () => {
    setLimpando(true);
    try { await onLimpar(); } catch (e: any) { onErro(e?.message || 'Não foi possível limpar as pendências.'); } finally { setLimpando(false); setConfirmando(false); }
  };
  return (
    <div className="md:mr-auto">
      <MenuAcoes rotulo="Mais ações" itens={[{
        rotulo: quantidade ? `Limpar pendências (${quantidade})` : 'Limpar pendências', icone: 'playlist_remove', perigo: true,
        desabilitado: disabled || !quantidade || limpando, dica: quantidade ? undefined : 'Marque ao menos uma IS.', onClick: () => setConfirmando(true),
      }]} />
      {confirmando && createPortal(
        <ConfirmDialog
          title={`Limpar ${quantidade === 1 ? '1 pendência' : `${quantidade} pendências`}?`} destructive confirmLabel="Limpar"
          message="As IS marcadas saem da lista de pendências sem que o e-mail seja enviado."
          onConfirm={() => { void limpar(); }} onCancel={() => { if (!limpando) setConfirmando(false); }}
        />,
        document.body,
      )}
    </div>
  );
};
