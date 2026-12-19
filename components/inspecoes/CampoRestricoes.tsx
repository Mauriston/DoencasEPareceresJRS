// Ficheiro: components/inspecoes/CampoRestricoes.tsx
// Campo "Restrições" da Conclusão da IS: mesmo padrão do campo "Dispensas" da Perícia Menor — o clique
// abre o RestricoesModal (no celular, bottom sheet) com as opções em caixas de seleção e rolagem; o campo
// só mostra o resumo do que está marcado.
import React, { useEffect, useState } from 'react';
import { Field } from '../ui/Field';
import { carregarGruposRestricoesIS, type GrupoRestricoesIS } from '../../utils/corposQuadros';
import { RestricoesModal } from './RestricoesModal';

interface Props {
  selecionadas: string[];
  onChange: (restricoes: string[]) => void;
  error?: string;
}

export const CampoRestricoes: React.FC<Props> = ({ selecionadas, onChange, error }) => {
  const [grupos, setGrupos] = useState<GrupoRestricoesIS[]>([]);
  useEffect(() => { carregarGruposRestricoesIS().then(setGrupos).catch(() => setGrupos([])); }, []);
  const [aberto, setAberto] = useState(false);
  const resumo = selecionadas.length === 0 ? 'Selecione as restrições…' : selecionadas.join(', ');

  return (
    <>
      <Field label="Restrições" error={error}>
        {a => (
          <button
            id={a.id} type="button" onClick={() => setAberto(true)} aria-haspopup="dialog"
            aria-invalid={a['aria-invalid']} aria-describedby={a['aria-describedby']}
            className={`${a.className} flex items-center justify-between gap-2 text-left`}
          >
            <span className={`truncate ${selecionadas.length > 0 ? 'text-navy font-semibold' : 'text-ink-4'}`}>{resumo}</span>
            <span className="material-symbols-outlined text-[20px] text-ink-3 shrink-0" aria-hidden="true">checklist</span>
          </button>
        )}
      </Field>
      {aberto && (
        <RestricoesModal
          grupos={grupos}
          inicial={selecionadas}
          onCancelar={() => setAberto(false)}
          onConfirmar={lista => { onChange(lista); setAberto(false); }}
        />
      )}
    </>
  );
};
