// Ficheiro: components/ui/AvatarCheckboxGroup.tsx
// "Avatar based card checkbox group": seleção múltipla entre pessoas (ex.: peritos de uma junta — só Admin), nos
// mesmos cards do AvatarRadioGroup (avatar + nome + linha secundária), com a caixa de seleção à direita em vez do
// radio. Vários cards podem ficar marcados ao mesmo tempo. Acessível: role="group" com cards role="checkbox"
// (aria-checked), foco itinerante (o primeiro marcado — ou o 1º card — entra no Tab) e setas ←/→/↑/↓, Home/End
// movem o foco; Espaço/Enter marcam/desmarcam o card focado.
import React, { useId, useRef } from 'react';
import { useUrlArquivo } from '../../services/arquivosStorage';
import { iniciaisDe } from './AvatarRadioGroup';

export interface AvatarCheckboxOption<T extends string> {
  value: T;
  /** Nome em destaque no card. */
  label: string;
  /** Linha secundária (posto, nome completo, função…). */
  secundaria?: string;
  /** Foto de perfil (URL ou caminho do Storage). */
  imageProfile?: string;
  /** Nome de onde saem as iniciais quando não há foto (padrão: o label). */
  nomeAvatar?: string;
  /** Card desabilitado (ex.: sem horário livre para esse perito, numa junta já escolhida). */
  disabled?: boolean;
  /** Motivo do desabilitado, no título do card. */
  dica?: string;
}

interface AvatarCheckboxGroupProps<T extends string> {
  label: string;
  options: AvatarCheckboxOption<T>[];
  value: T[];
  onChange: (value: T[]) => void;
  required?: boolean;
  error?: string;
  className?: string;
}

const AvatarCard: React.FC<{ nome: string; imageProfile?: string }> = ({ nome, imageProfile }) => {
  const { src } = useUrlArquivo(imageProfile);
  if (src) return <img src={src} alt="" className="w-10 h-10 rounded-full object-cover border border-line shrink-0" />;
  const iniciais = iniciaisDe(nome);
  return (
    <span aria-hidden="true" className="w-10 h-10 rounded-full bg-navy text-white text-sm font-bold flex items-center justify-center shrink-0">
      {iniciais || <span className="material-symbols-outlined text-[20px]">person</span>}
    </span>
  );
};

export function AvatarCheckboxGroup<T extends string>({ label, options, value, onChange, required, error, className = '' }: AvatarCheckboxGroupProps<T>) {
  const id = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const indiceMarcado = options.findIndex(o => value.includes(o.value));
  const focavel = indiceMarcado >= 0 ? indiceMarcado : 0;

  const alternar = (i: number) => {
    const o = options[i];
    if (!o || o.disabled) return;
    onChange(value.includes(o.value) ? value.filter(v => v !== o.value) : [...value, o.value]);
    refs.current[i]?.focus();
  };

  const moverFoco = (i: number) => refs.current[i]?.focus();

  const aoTecla = (e: React.KeyboardEvent, i: number) => {
    const n = options.length;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); alternar(i); return; }
    let alvo = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') alvo = (i + 1) % n;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') alvo = (i - 1 + n) % n;
    else if (e.key === 'Home') alvo = 0;
    else if (e.key === 'End') alvo = n - 1;
    if (alvo >= 0) { e.preventDefault(); moverFoco(alvo); }
  };

  return (
    <div className={className}>
      <span id={`${id}-label`} className="block text-xs font-semibold text-ink-3 mb-1">
        {label}
        {required && <span className="text-wine ml-0.5" aria-hidden="true">*</span>}
      </span>
      <div
        role="group"
        aria-labelledby={`${id}-label`}
        aria-describedby={error ? `${id}-erro` : undefined}
        aria-invalid={error ? true : undefined}
        aria-required={required || undefined}
        className="flex flex-wrap gap-2"
      >
        {options.map((o, i) => {
          const ativo = value.includes(o.value);
          return (
            <button
              key={o.value}
              ref={el => { refs.current[i] = el; }}
              type="button"
              role="checkbox"
              aria-checked={ativo}
              disabled={o.disabled}
              title={o.disabled ? o.dica : undefined}
              tabIndex={i === focavel ? 0 : -1}
              onClick={() => alternar(i)}
              onKeyDown={e => aoTecla(e, i)}
              className={`flex-1 basis-[200px] min-w-0 max-w-full flex items-center gap-3 min-h-[56px] px-3 py-2 rounded-lg border text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
                o.disabled ? 'opacity-50 cursor-not-allowed bg-thead border-line'
                  : ativo ? 'border-navy ring-1 ring-navy bg-navy/5' : `bg-white hover:bg-thead ${error ? 'border-wine' : 'border-line'}`
              }`}
            >
              <AvatarCard nome={o.nomeAvatar || o.label} imageProfile={o.imageProfile} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-navy break-words">{o.label}</span>
                {o.secundaria && <span className="block text-xs text-ink-3 break-words">{o.secundaria}</span>}
              </span>
              <span
                aria-hidden="true"
                className={`w-5 h-5 rounded shrink-0 border-2 flex items-center justify-center ${ativo ? 'border-navy bg-navy' : 'border-ink-4'}`}
              >
                {ativo && <span className="material-symbols-outlined text-[14px] text-white leading-none">check</span>}
              </span>
            </button>
          );
        })}
      </div>
      {error && (
        <p id={`${id}-erro`} role="alert" className="mt-1 text-xs font-semibold text-wine flex items-start gap-1">
          <span className="material-symbols-outlined text-[16px] leading-none mt-px" aria-hidden="true">error</span>
          {error}
        </p>
      )}
    </div>
  );
}
