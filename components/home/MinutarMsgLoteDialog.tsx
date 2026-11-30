// Ficheiro: components/home/MinutarMsgLoteDialog.tsx
// "Minutar MSG em Lote" (card Pendências da Início): mostra a MSG do lote (modelo m02 do Admin) só para leitura e,
// em "Registrar", grava uma cópia em cada IS (aba Mensagens da ficha de cada inspecionado; tira a IS da pendência).
import React, { useMemo, useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { useNav } from '../../context/NavContext';
import { modeloLoteAtivo } from '../../services/modelosMinutaMSG';
import { registrarMensagemLote } from '../../services/mensagensIS';
import { camposMsgLote, type EntradaLote } from '../../utils/minutaMsgLote';
import { linhasMinuta } from '../../utils/mensagensIS';

interface Props {
  entradas: EntradaLote[];
  onClose: () => void;
  /** Registro concluído (≥ 1 IS): a Início avisa e sai do modo de seleção. */
  onRegistrada: (qtd: number, falhas: number) => void;
  onAviso: (msg: string, tom?: 'success' | 'error') => void;
}

export const MinutarMsgLoteDialog: React.FC<Props> = ({ entradas, onClose, onRegistrada, onAviso }) => {
  const nav = useNav();
  const [registrando, setRegistrando] = useState(false);
  const montado = useMemo(() => {
    try { return { campos: camposMsgLote(modeloLoteAtivo(), entradas), erro: '' }; }
    catch (e: any) { return { campos: null, erro: e?.message || 'Não foi possível montar a minuta.' }; }
  }, [entradas]);

  const registrar = async () => {
    const quem = nav?.authUser;
    if (!montado.campos || !quem) return;
    setRegistrando(true);
    const r = await registrarMensagemLote(
      entradas.map(e => ({ id: e.is.id, is: Number(e.is.is), inspecionadoId: e.is.inspecionadoId || '', finalidade: e.is.finalidade })),
      montado.campos, { uid: quem.uid, usuario: quem.usuario || quem.nome || '' },
    );
    if (r.falhas.length) onAviso(`Registrada em ${r.registradas.length} IS; sem registro: ${r.falhas.map(f => f.is).join(', ')}.`, 'error');
    else onAviso(`Mensagem em lote registrada em ${r.registradas.length} IS.`);
    if (r.registradas.length) onRegistrada(r.registradas.length, r.falhas.length);
    else setRegistrando(false);
  };

  return (
    <Dialog
      title={`Minuta MSG em lote — ${entradas.length} IS`} icon="mail" size="lg" onClose={onClose} travado={registrando}
      footer={montado.campos ? (
        <>
          <Button variant="secondary" onClick={onClose} disabled={registrando}>Cancelar</Button>
          <Button icon="send" onClick={() => { void registrar(); }} loading={registrando}>Registrar</Button>
        </>
      ) : <Button onClick={onClose}>OK</Button>}
    >
      {montado.erro && <p role="alert" className="text-sm font-semibold text-wine">{montado.erro}</p>}
      {montado.campos && (
        <div className="space-y-3 select-none" onCopy={e => e.preventDefault()}>
          {linhasMinuta(montado.campos).map(l => (
            <p key={l.rotulo} className="text-sm text-ink whitespace-pre-line break-words">
              <strong className="text-navy">{l.rotulo}:</strong>{l.rotulo === 'TEXTO' ? '\n' : ' '}{l.valor}
            </p>
          ))}
        </div>
      )}
    </Dialog>
  );
};
