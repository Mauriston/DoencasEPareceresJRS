// Ficheiro: components/inspecoes/RestricoesModal.tsx
// Lista de Restrições da IS (Verificações e Términos), em dois grupos — "Restrições operacionais" e
// "Restrições não operativas" (public/restricoesIS.json) — com caixas de seleção (uma ou mais).
// Duas restrições têm um complemento obrigatório digitado pelo médico, gravado no próprio texto:
//   "Movimentos repetitivos com sobrecarga do joelho esquerdo"
//   "Permanecer em pé ou sentado por período acima de 30 min."
// "Outras" abre um campo livre; grava-se só o texto digitado.
// Mesmo padrão do DispensasModal (Perícia Menor): no celular vira bottom sheet (Dialog → Drawer).
import React, { useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { controlClass } from '../ui/Field';
import type { GrupoRestricoesIS } from '../../utils/corposQuadros';

/** Restrições com complemento: rótulo na lista, prefixo/sufixo do texto gravado e o tipo do campo. */
interface RestricaoComplemento { chave: string; prefixo: string; sufixo: string; numerico: boolean; placeholder: string; erro: string }
const SOBRECARGA: RestricaoComplemento = {
  chave: 'Movimentos repetitivos com sobrecarga do', prefixo: 'Movimentos repetitivos com sobrecarga do ', sufixo: '',
  numerico: false, placeholder: 'joelho esquerdo, ombro direito…', erro: 'Informe onde é a sobrecarga.',
};
const EM_PE: RestricaoComplemento = {
  chave: 'Permanecer em pé ou sentado por período acima de', prefixo: 'Permanecer em pé ou sentado por período acima de ', sufixo: ' min.',
  numerico: true, placeholder: 'min', erro: 'Informe os minutos (1 a 3 dígitos).',
};
const OUTRAS: RestricaoComplemento = {
  chave: 'Outras', prefixo: '', sufixo: '', numerico: false, placeholder: 'Descreva a restrição', erro: 'Descreva a restrição.',
};
const COMPLEMENTOS = [SOBRECARGA, EM_PE, OUTRAS];
const complementoDe = (chave: string) => COMPLEMENTOS.find(c => c.chave === chave);

/** Separa a lista gravada em chaves marcadas + complementos digitados; o que não bate com nada vira "Outras". */
const lerInicial = (inicial: string[], todas: string[]) => {
  const marcadas: string[] = [];
  const textos: Record<string, string> = {};
  inicial.forEach(d => {
    const c = COMPLEMENTOS.find(x => x !== OUTRAS && d.startsWith(x.prefixo.trim()));
    if (!c && !todas.includes(d)) {
      if (!marcadas.includes(OUTRAS.chave)) marcadas.push(OUTRAS.chave);
      textos[OUTRAS.chave] = [textos[OUTRAS.chave], d].filter(Boolean).join(', ');
    } else if (c) {
      marcadas.push(c.chave);
      textos[c.chave] = d.slice(c.prefixo.length, c.sufixo ? d.length - c.sufixo.length : undefined).trim();
    } else marcadas.push(d);
  });
  return { marcadas, textos };
};

interface Props {
  grupos: GrupoRestricoesIS[];
  inicial: string[];
  onConfirmar: (restricoes: string[]) => void;
  onCancelar: () => void;
}

export const RestricoesModal: React.FC<Props> = ({ grupos, inicial, onConfirmar, onCancelar }) => {
  const todas = grupos.flatMap(g => g.restricoes);
  const [estado] = useState(() => lerInicial(inicial, todas));
  const [marcadas, setMarcadas] = useState<string[]>(estado.marcadas);
  const [textos, setTextos] = useState<Record<string, string>>(estado.textos);
  const [tentou, setTentou] = useState(false);

  const alternar = (d: string) => setMarcadas(atual => (atual.includes(d) ? atual.filter(x => x !== d) : [...atual, d]));

  const valido = (c: RestricaoComplemento) => {
    const v = (textos[c.chave] || '').trim();
    return c.numerico ? /^\d{1,3}$/.test(v) && Number(v) > 0 : v.length > 0;
  };
  const pendentes = COMPLEMENTOS.filter(c => marcadas.includes(c.chave) && !valido(c));

  const confirmar = () => {
    setTentou(true);
    if (pendentes.length > 0) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-complemento][aria-invalid="true"]')?.focus());
      return;
    }
    onConfirmar(todas.filter(d => marcadas.includes(d)).map(d => {
      const c = complementoDe(d);
      return c ? `${c.prefixo}${(textos[d] || '').trim()}${c.sufixo}` : d;
    }));
  };

  const linha = (d: string) => {
    const selecionada = marcadas.includes(d);
    const c = complementoDe(d);
    const invalido = !!c && selecionada && tentou && !valido(c);
    return (
      <div
        key={d}
        className={`rounded-lg border text-sm ${selecionada ? 'border-navy bg-thead font-semibold text-navy' : 'border-line text-ink'}`}
      >
        <label className="flex items-center gap-3 px-3 min-h-[44px] cursor-pointer hover:bg-thead rounded-lg">
          <input type="checkbox" className="w-5 h-5 shrink-0 accent-navy" checked={selecionada} onChange={() => alternar(d)} />
          <span className="break-words min-w-0">{c ? (c === OUTRAS ? d : `${d} ___`) : d}</span>
        </label>
        {c && selecionada && (
          <div className="px-3 pb-3 -mt-1">
            <div className="flex items-center gap-2 font-normal text-ink pl-8">
              <input
                data-complemento
                autoFocus={c === OUTRAS && !textos[d]}
                type="text"
                inputMode={c.numerico ? 'numeric' : 'text'}
                maxLength={c.numerico ? 3 : 120}
                aria-label={`Complemento: ${d}`}
                aria-invalid={invalido || undefined}
                value={textos[d] || ''}
                placeholder={c.placeholder}
                onChange={e => setTextos(t => ({ ...t, [d]: c.numerico ? e.target.value.replace(/\D/g, '').slice(0, 3) : e.target.value }))}
                className={`${controlClass} !min-h-[40px] ${c.numerico ? '!w-16 text-center' : 'flex-1 min-w-0'} ${invalido ? '!border-wine' : ''}`}
              />
              {c.sufixo && <span className="text-xs text-ink-3 shrink-0">{c.sufixo.trim()}</span>}
            </div>
            {invalido && <p role="alert" className="mt-1 text-xs font-semibold text-wine">{c.erro}</p>}
          </div>
        )}
      </div>
    );
  };

  return (
    <Dialog
      title="Restrições"
      icon="checklist"
      size="md"
      onClose={onCancelar}
      footer={(
        <>
          <Button variant="secondary" onClick={onCancelar}>Cancelar</Button>
          <Button icon="check" onClick={confirmar}>Confirmar{marcadas.length > 0 ? ` (${marcadas.length})` : ''}</Button>
        </>
      )}
    >
      <div className="space-y-4">
        {grupos.map(g => (
          <div key={g.grupo} role="group" aria-label={g.grupo}>
            <h3 className="mb-2 text-xs font-bold text-ink-3 uppercase tracking-label">{g.grupo}</h3>
            <div className="grid grid-cols-1 gap-2">{g.restricoes.map(linha)}</div>
          </div>
        ))}
      </div>
    </Dialog>
  );
};
