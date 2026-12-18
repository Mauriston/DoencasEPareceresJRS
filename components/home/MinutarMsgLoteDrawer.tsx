// Ficheiro: components/home/MinutarMsgLoteDrawer.tsx
// "Minutar MSG em Lote" (card Pendências da Início): drawer lateral (bottom sheet no celular) com a lista
// completa das IS com Minuta MSG pendente, caixas de seleção e "Marcar todas / Desmarcar todas". Só entram
// na seleção (ou ficam desabilitadas, com o motivo) as IS compatíveis entre si (mesma finalidade, mesmos
// PARA/INFO) com a já marcada. "Minutar MSG" (2 ou mais escolhidas) entrega as EntradaLote ao chamador, que
// abre o MinutarMsgLoteDialog com a prévia e o "Registrar".
import { ScrollFade } from '@animate-ui/react/primitives/effects/scroll-fade';
import React, { useMemo, useState } from 'react';
import { Drawer } from '../ui/Drawer';
import { Button } from '../ui/Button';
import { TextLink } from '../ui/TextLink';
import { compativeis, destinoDaIS, type EntradaLote } from '../../utils/minutaMsgLote';
import type { Pendencia } from './Pendencias';

interface Props {
  /** Pendências do card (só as com `.lote` entram na lista). */
  itens: Pendencia[];
  onClose: () => void;
  /** 2 ou mais IS escolhidas, compatíveis entre si. */
  onGerar: (selecionadas: EntradaLote[]) => void;
}

export const MinutarMsgLoteDrawer: React.FC<Props> = ({ itens, onClose, onGerar }) => {
  const doLote = useMemo(() => itens.filter(p => p.lote), [itens]);
  const destinos = useMemo(() => new Map(doLote.map(p => [p.id, destinoDaIS(p.lote!)])), [doLote]);
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const base = marcadas.length ? destinos.get(marcadas[0]) ?? null : null;
  const todasElegiveis = doLote.filter(p => !!destinos.get(p.id)).map(p => p.id);

  const alternar = (id: string) => setMarcadas(m => (m.includes(id) ? m.filter(x => x !== id) : [...m, id]));
  const alternarTodas = () => setMarcadas(m => (m.length === todasElegiveis.length ? [] : todasElegiveis));

  const gerar = () => {
    const sel = doLote.filter(p => marcadas.includes(p.id)).map(p => p.lote!);
    if (sel.length >= 2) onGerar(sel);
  };

  return (
    <Drawer
      title="Minutar MSG em lote" icon="forward_to_inbox" onClose={onClose}
      footer={(
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button icon="mail" disabled={marcadas.length < 2} onClick={gerar}>Minutar MSG ({marcadas.length})</Button>
        </>
      )}
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-ink-3">Escolha 2 ou mais IS da mesma MSG (mesma finalidade, mesmos destinatários).</p>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-ink-3" aria-live="polite">
            {marcadas.length} de {doLote.length} marcada{doLote.length !== 1 ? 's' : ''}
          </span>
          {todasElegiveis.length > 0 && <TextLink onClick={alternarTodas}>{marcadas.length === todasElegiveis.length ? 'Desmarcar todas' : 'Marcar todas'}</TextLink>}
        </div>
        <ScrollFade asChild shrink={0} blur={0}><ul className="rounded-xl border border-line divide-y divide-line">
          {doLote.map(p => {
            const destino = destinos.get(p.id) ?? null;
            const marcada = marcadas.includes(p.id);
            const semDestino = !destino;
            const incompativel = !marcada && marcadas.length > 0 && !compativeis(base, destino);
            const desabilitada = semDestino || incompativel;
            const motivo = semDestino ? 'Destinatário (PARA/INFO) a definir: minute esta IS individualmente' : incompativel ? 'Outra finalidade ou outros destinatários (PARA/INFO)' : undefined;
            return (
              <li key={p.id}>
                <label title={motivo} className={`flex items-start gap-3 px-3 py-2.5 min-h-[44px] ${desabilitada ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:bg-thead'}`}>
                  <input type="checkbox" className="w-5 h-5 mt-0.5 shrink-0 accent-navy" checked={marcada} disabled={desabilitada} onChange={() => alternar(p.id)} aria-label={`Selecionar ${p.titulo}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-navy break-words">{p.titulo}</span>
                    <span className="block text-xs text-ink-3 break-words">{p.detalhe}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul></ScrollFade>
      </div>
    </Drawer>
  );
};
