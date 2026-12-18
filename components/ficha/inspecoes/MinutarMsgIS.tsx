// Ficheiro: components/ficha/inspecoes/MinutarMsgIS.tsx
// "Minutar MSG" (cabeçalho da Ficha do inspecionado): gera e registra a mensagem tramitada (mensagensIS)
// direto — sem passo intermediário de "ver antes de registrar" — e devolve os ids para a página abrir a aba
// Mensagens já com a mais recente selecionada. Com mais de uma IS elegível (sem mensagem ainda), primeiro
// pergunta quais, com caixas de seleção (uma ou mais).
import React, { useEffect, useState } from 'react';
import { Dialog } from '../../ui/Dialog';
import { Button } from '../../ui/Button';
import { useNav } from '../../../context/NavContext';
import { faltaDestinatario } from '../../../utils/mensagensIS';
import { prepararCamposMinutaMsgIS, registrarMensagemIS } from '../../../services/mensagensIS';
import type { InspecaoRecord } from '../../../services/firestoreInspecoes';

interface Props {
  /** IS elegíveis (podeMinutarMsg) e ainda sem mensagem registrada; pelo menos uma. */
  candidatos: InspecaoRecord[];
  /** OM e vínculo do inspecionado (cadastro), para PARA/INFO e o assunto. */
  om?: string;
  vinculo?: string;
  /** Inspecionada do sexo feminino (cadastro): concordância da minuta. */
  feminino?: boolean;
  onClose: () => void;
  /** Ids das mensagens registradas, na ordem em que foram geradas (a última é a mais recente). */
  onRegistradas: (ids: string[]) => void;
  onAviso: (msg: string, tom?: 'success' | 'error') => void;
}

export const MinutarMsgIS: React.FC<Props> = ({ candidatos, om, vinculo, feminino, onClose, onRegistradas, onAviso }) => {
  const nav = useNav();
  const [selecionadas, setSelecionadas] = useState<Set<string>>(new Set());
  const [gerando, setGerando] = useState(candidatos.length === 1);

  const gerar = async (lista: InspecaoRecord[]) => {
    const quem = nav?.authUser;
    if (!quem || lista.length === 0) return;
    setGerando(true);
    const ids: string[] = [];
    const ressalvas: string[] = [];
    for (const is of lista) {
      try {
        const campos = await prepararCamposMinutaMsgIS(is, { om, vinculo, feminino });
        ids.push(await registrarMensagemIS(is, campos, { uid: quem.uid, usuario: quem.usuario || quem.nome || '' }));
        const semDs1aLote = !!is.ds1aPendenteLote && !(is.ds1a || '').trim();
        if (faltaDestinatario(campos)) ressalvas.push(`IS ${is.is}: PARA/INFO não decidido automaticamente`);
        if (semDs1aLote) ressalvas.push(`IS ${is.is}: sem Código DS-1A ("[xxxxxx]" no lugar)`);
      } catch (e: any) {
        onAviso(e?.message || `Não foi possível registrar a mensagem da IS ${is.is}.`, 'error');
      }
    }
    if (ids.length === 0) { onClose(); return; }
    const base = ids.length === 1 ? `Mensagem da IS ${lista[0].is} registrada.` : `${ids.length} mensagens registradas.`;
    onAviso(ressalvas.length ? `${base} Confira: ${ressalvas.join('; ')}.` : base);
    onRegistradas(ids);
  };

  useEffect(() => {
    if (candidatos.length === 1) void gerar([candidatos[0]]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (candidatos.length === 1 || gerando) {
    return (
      <Dialog title="Minutar MSG" icon="mail" onClose={onClose} travado>
        <p className="flex items-center gap-2 text-sm text-ink-3">
          <span className="material-symbols-outlined animate-spin" aria-hidden="true">progress_activity</span>
          Gerando e registrando a minuta…
        </p>
      </Dialog>
    );
  }

  const alternar = (id: string) => setSelecionadas(s => {
    const n = new Set(s);
    if (n.has(id)) n.delete(id); else n.add(id);
    return n;
  });

  return (
    <Dialog
      title="Minutar MSG" icon="mail" onClose={onClose}
      footer={(
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => { void gerar(candidatos.filter(c => selecionadas.has(c.id))); }} disabled={selecionadas.size === 0}>
            Gerar minuta{selecionadas.size > 1 ? 's' : ''}
          </Button>
        </>
      )}
    >
      <fieldset className="space-y-2">
        <legend className="text-sm text-ink-3 mb-2">Mais de uma IS pode minutar MSG agora — escolha uma ou mais.</legend>
        {candidatos.map(is => (
          <label key={is.id} className="flex items-center gap-3 min-h-[44px] rounded-lg border border-line px-3 cursor-pointer has-[:checked]:border-navy has-[:checked]:bg-thead">
            <input type="checkbox" checked={selecionadas.has(is.id)} onChange={() => alternar(is.id)} className="accent-navy w-4 h-4" />
            <span className="text-sm text-ink">IS {is.is} — {is.finalidade}</span>
          </label>
        ))}
      </fieldset>
    </Dialog>
  );
};
