// Ficheiro: components/ui/AbasSublinhadas.tsx
// Abas sublinhadas do app (auditoria v3, G2; v3.2, CG1) — o único desenho de abas. Antes em periciaMenor/partes.tsx.
// Item de 48 px (ou 44 no sheet), 14/700, ouro de 3 px sob a ativa; contagem em pílula (navy cheia na ativa, cinza nas demais).
// Até 3 abas dividem a largura (no celular; `distribuir` = 'sempre' faz o mesmo em todas as larguras — sheet e painel lateral);
// com 4+ abas (ou `distribuir` = 'nunca') cada aba fica do tamanho do rótulo e a faixa rola de lado, com esmaecido nas bordas
// que escondem conteúdo, e a aba ativa é sempre trazida para a vista (scrollIntoView). O rótulo nunca é cortado.
// Setas ← → trocam a aba; `idBase` liga cada aba ao painel `${idBase}-painel`. `linha={false}` tira o filete inferior quando quem
// envolve as abas já desenha a linha. `fundo` = cor do esmaecido (a mesma do fundo atrás das abas).
// O filete ouro desliza entre as abas (Highlight do Animate UI, spring; sem animação com prefers-reduced-motion).
import React, { useEffect, useRef, useState } from 'react';
import { Highlight, HighlightItem } from '@animate-ui/react/primitives/effects/highlight';
import { bordasEsmaecidas, classeOcupaAba, type DistribuirAbas } from '../../utils/abasUi';

export interface AbaSublinhada<T extends string> {
  id: T; rotulo: string; contagem?: number;
  /** Aba visível mas desabilitada (cinza, sem clique; as setas a pulam). `dica` vira o title. */
  desabilitada?: boolean; dica?: string;
  /** Contagem que exige atenção (ex.: "Atrasados"): pílula vinho quando > 0 e a aba não está ativa. */
  alerta?: boolean;
}

export function AbasSublinhadas<T extends string>({ abas, ativa, onChange, rotulo, idBase, className = '', altura = 'md', distribuir = 'celular', linha = true, fundo = 'white' }: {
  abas: AbaSublinhada<T>[]; ativa: T; onChange: (id: T) => void; rotulo: string; idBase: string; className?: string;
  altura?: 'md' | 'sm'; distribuir?: DistribuirAbas; linha?: boolean;
  /** Cor do esmaecido das bordas (a do fundo atrás das abas). */
  fundo?: 'white' | 'thead';
}) {
  const faixa = useRef<HTMLDivElement>(null);
  const [bordas, setBordas] = useState({ esquerda: false, direita: false });

  const aoTecla = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const passo = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!passo) return;
    e.preventDefault();
    const ativas = abas.filter(a => !a.desabilitada);
    if (!ativas.length) return;
    const i = ativas.findIndex(a => a.id === ativa);
    const prox = ativas[(i + passo + ativas.length) % ativas.length];
    onChange(prox.id);
    requestAnimationFrame(() => document.getElementById(`${idBase}-aba-${prox.id}`)?.focus());
  };

  // Esmaecido: mede a faixa ao montar, ao rolar e quando a largura ou as abas mudam.
  useEffect(() => {
    const el = faixa.current;
    if (!el) return;
    const medir = () => setBordas(antes => {
      const novo = bordasEsmaecidas(el.scrollLeft, el.clientWidth, el.scrollWidth);
      return antes.esquerda === novo.esquerda && antes.direita === novo.direita ? antes : novo;
    });
    medir();
    el.addEventListener('scroll', medir, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(medir) : null;
    ro?.observe(el);
    return () => { el.removeEventListener('scroll', medir); ro?.disconnect(); };
  }, [abas.length]);

  // Aba ativa sempre visível (sem rolar a página: block 'nearest').
  const primeira = useRef(true);
  useEffect(() => {
    const el = document.getElementById(`${idBase}-aba-${ativa}`);
    if (!el || !faixa.current || faixa.current.scrollWidth <= faixa.current.clientWidth) { primeira.current = false; return; }
    const reduz = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ block: 'nearest', inline: 'center', behavior: primeira.current || reduz ? 'auto' : 'smooth' });
    primeira.current = false;
  }, [ativa, idBase]);

  const ocupa = classeOcupaAba(abas.length, distribuir);
  const divide = ocupa !== 'flex-none';
  const largura = !divide ? 'px-3' : distribuir === 'sempre' ? 'justify-center px-3' : 'justify-center px-2 md:px-3 md:justify-start';
  const valida = abas.some(a => a.id === ativa && !a.desabilitada);
  const de = fundo === 'thead' ? 'from-thead' : 'from-white';
  return (
    <div className={`relative ${linha ? 'border-b border-line' : ''} ${className}`}>
      <div
        ref={faixa} role="tablist" aria-label={rotulo} onKeyDown={aoTecla}
        style={{ scrollPaddingInline: 16 }}
        className="flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <Highlight controlledItems value={valida ? ativa : null} className="inset-x-0 bottom-0 h-[3px] bg-gold">
        {abas.map(a => {
          const sel = a.id === ativa && !a.desabilitada;
          const cor = a.desabilitada ? 'text-ink-4 cursor-not-allowed' : sel ? 'text-navy' : 'text-ink-3 hover:text-navy';
          return (
            <HighlightItem key={a.id} value={a.id} disabled={a.desabilitada} className={`${ocupa} shrink-0 flex`}>
            <button
              type="button" role="tab" id={`${idBase}-aba-${a.id}`} aria-selected={sel} aria-controls={`${idBase}-painel`} tabIndex={sel ? 0 : -1}
              aria-disabled={a.desabilitada || undefined} title={a.dica}
              onClick={() => { if (!a.desabilitada) onChange(a.id); }}
              className={`${largura} ${altura === 'sm' ? 'h-11' : 'h-12'} w-full inline-flex items-center gap-1.5 text-sm font-bold whitespace-nowrap transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold ${cor}`}
            >
              {a.rotulo}
              {a.contagem !== undefined && (
                <span className={`min-w-5 h-5 px-1.5 rounded-full text-xs font-bold inline-flex items-center justify-center tabular-nums ${sel ? 'bg-navy text-white' : a.alerta && a.contagem > 0 ? 'bg-wine text-white' : 'bg-thead text-ink-3'}`}>{a.contagem}</span>
              )}
            </button>
            </HighlightItem>
          );
        })}
        </Highlight>
      </div>
      {bordas.esquerda && <span aria-hidden="true" className={`pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r ${de} to-transparent`} />}
      {bordas.direita && <span aria-hidden="true" className={`pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l ${de} to-transparent`} />}
    </div>
  );
}
