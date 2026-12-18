// Ficheiro: components/home/EmailsAberturaDialog.tsx
// E-mails de abertura pendentes (item "E-mails de abertura" do card Pendências da Início): lista de seleção múltipla,
// todas marcadas de início, com "Marcar todas / Desmarcar todas". Envia um a um (services/emailAberturaIS.ts não tem
// endpoint em lote); IS sem e-mail cadastrado ficam desmarcadas e desabilitadas (envio individual, de dentro da IS).
// Admin: "Limpar" tira as IS marcadas da lista de pendências, sem enviar o e-mail (LimparPendencias).
import { ScrollFade } from '@animate-ui/react/primitives/effects/scroll-fade';
import React, { useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { TextLink } from '../ui/TextLink';
import { LimparPendencias } from '../inspecoes/LimparPendencias';
import { dispensarEmailsPendentes, type InspecaoRecord } from '../../services/firestoreInspecoes';
import { enviarAberturaISPorEmail } from '../../services/emailAberturaIS';
import { dataBr } from '../../utils/inspecoes';

interface Props {
  /** IS pendentes (utils/pendenciasHomeIS.ts: aberturaPendente). */
  pendentes: InspecaoRecord[];
  /** E-mail cadastrado do inspecionado de cada IS ('' = sem e-mail: fora da seleção em lote). */
  emailDe: (is: InspecaoRecord) => string;
  onClose: () => void;
  onAviso: (msg: string, tom?: 'success' | 'error') => void;
  /** Só Admin. */
  podeLimpar: boolean;
}

export const EmailsAberturaDialog: React.FC<Props> = ({ pendentes, emailDe, onClose, onAviso, podeLimpar }) => {
  const comEmail = pendentes.filter(i => !!emailDe(i));
  const semEmail = pendentes.filter(i => !emailDe(i));
  const [marcadas, setMarcadas] = useState<Set<string>>(() => new Set(comEmail.map(i => i.id)));
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const todas = comEmail.length > 0 && comEmail.every(i => marcadas.has(i.id));
  const escolhidas = comEmail.filter(i => marcadas.has(i.id));

  const alternar = (id: string) => setMarcadas(m => { const n = new Set(m); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const alternarTodas = () => setMarcadas(todas ? new Set() : new Set(comEmail.map(i => i.id)));

  const enviar = async () => {
    if (!escolhidas.length) { setErro('Marque ao menos uma IS.'); return; }
    setEnviando(true); setErro('');
    try {
      let falhas = 0;
      for (const i of escolhidas) {
        try { await enviarAberturaISPorEmail(i.id); } catch { falhas++; }
      }
      const ok = escolhidas.length - falhas;
      if (falhas) {
        setErro(`${ok} e-mail${ok !== 1 ? 's' : ''} enviado${ok !== 1 ? 's' : ''}; ${falhas} não puderam ser enviados.`);
        setEnviando(false);
      } else {
        onAviso(`E-mail de abertura enviado para ${ok} IS.`);
      }
    } catch (e: any) {
      setErro(e?.message || 'Não foi possível enviar os e-mails.');
      setEnviando(false);
    }
  };

  const limpar = async (lista: InspecaoRecord[]) => {
    if (!lista.length) return;
    await dispensarEmailsPendentes('abertura', lista);
    onAviso(`${lista.length} pendência${lista.length !== 1 ? 's' : ''} removida${lista.length !== 1 ? 's' : ''} da lista.`);
  };

  return (
    <Dialog
      title="E-mails de abertura pendentes"
      icon="forward_to_inbox"
      size="md"
      onClose={() => { if (!enviando) onClose(); }}
      footer={(
        <>
          {podeLimpar && pendentes.length > 0 && (
            <LimparPendencias quantidade={escolhidas.length} disabled={enviando} onErro={setErro} onLimpar={() => { setErro(''); return limpar(escolhidas); }} />
          )}
          <Button variant="secondary" onClick={onClose} disabled={enviando}>Cancelar</Button>
          <Button icon="send" loading={enviando} disabled={!escolhidas.length} onClick={enviar}>
            {escolhidas.length ? `Enviar (${escolhidas.length})` : 'Enviar'}
          </Button>
        </>
      )}
    >
      <div className="space-y-4">
        <p className="text-sm text-ink-3">Avisa o inspecionado da abertura da IS e do prazo (item 2.1.2, DGPM-406). Envio individual, um e-mail por vez.</p>

        {pendentes.length === 0 ? (
          <p className="text-sm text-ink-3">Nenhum e-mail de abertura pendente.</p>
        ) : (
          <div>
            {comEmail.length > 0 && (
              <div className="flex items-center justify-between gap-2 mb-1">
                <p className="text-xs font-semibold text-ink-3">{escolhidas.length} de {comEmail.length} marcada{comEmail.length !== 1 ? 's' : ''}</p>
                <TextLink onClick={alternarTodas}>{todas ? 'Desmarcar todas' : 'Marcar todas'}</TextLink>
              </div>
            )}
            <ScrollFade asChild shrink={0} blur={0}><ul className="max-h-72 overflow-y-auto rounded-xl border border-line divide-y divide-line">
              {comEmail.map(i => (
                <li key={i.id}>
                  <label className="flex items-start gap-3 px-3 py-2 min-h-[44px] cursor-pointer hover:bg-thead">
                    <input type="checkbox" className="w-5 h-5 mt-0.5 shrink-0 accent-navy" checked={marcadas.has(i.id)} onChange={() => alternar(i.id)} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-ink break-words">{i.inspecionado}</span>
                      <span className="block text-xs text-ink-3">IS {i.is} · aberta {dataBr(i.dataAbertura) || '—'} · {i.finalidade}</span>
                    </span>
                  </label>
                </li>
              ))}
              {semEmail.map(i => (
                <li key={i.id}>
                  <span className="flex items-start gap-3 px-3 py-2 min-h-[44px] opacity-60" title="Sem e-mail cadastrado: envie de dentro da IS, informando o e-mail.">
                    <input type="checkbox" className="w-5 h-5 mt-0.5 shrink-0" checked={false} disabled />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-ink break-words">{i.inspecionado}</span>
                      <span className="block text-xs text-ink-3">IS {i.is} · aberta {dataBr(i.dataAbertura) || '—'} · {i.finalidade}</span>
                      <span className="block text-xs text-wine">Sem e-mail cadastrado — envie de dentro da IS.</span>
                    </span>
                  </span>
                </li>
              ))}
            </ul></ScrollFade>
          </div>
        )}

        {erro && <p role="alert" className="text-sm font-semibold text-wine">{erro}</p>}
      </div>
    </Dialog>
  );
};
