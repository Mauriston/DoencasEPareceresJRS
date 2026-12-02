// Ficheiro: components/ui/AbasSublinhadas.tsx
// Abas sublinhadas do app (auditoria v3, G2; v3.2, CG1) — o único desenho de abas. Antes em periciaMenor/partes.tsx.
// Item de 48 px (ou 44 no sheet), 14/700, ouro de 3 px sob a ativa; contagem em pílula (navy cheia na ativa, cinza nas demais).
// Até 3 abas dividem a largura (no celular; `distribuir` = 'sempre' faz o mesmo em todas as larguras — sheet e painel lateral);
// com 4+ abas (ou `distribuir` = 'nunca') cada aba fica do tamanho do rótulo e a faixa rola de lado. O rótulo nunca é cortado.
// Faixa rolável (padrão de 5 detalhes):
//  1. Esmaecido nas bordas que escondem conteúdo (sem barra de rolagem, é o único sinal de que a faixa continua).
//  2. Com ponteiro fino (mouse/trackpad — a roda não rola de lado), um botão "‹"/"›" aparece de cada lado com mais abas.
//  3. O esmaecido e o botão crescem aos poucos nos primeiros px de rolagem (progressoEsmaecido), não de repente.
//  4. O botão de um lado sem mais abas continua montado (só desabilitado, bem apagado) — não aparece do nada sob o
//     ponteiro, o que faria um clique rápido acertar uma aba por engano.
//  5. Seta ← → troca a aba com scroll-padding (maior com os botões) para a aba focada nunca ficar sob o esmaecido/botão.
// `idBase` liga cada aba ao painel `${idBase}-painel`. `linha={false}` tira o filete inferior quando quem envolve as
// abas já desenha a linha. `fundo` = cor do esmaecido (a mesma do fundo atrás das abas).
// O filete ouro desliza entre as abas (Highlight do Animate UI, spring; sem animação com prefers-reduced-motion).
import React, { useEffect, useRef, useState } from 'react';
import { Highlight, HighlightItem } from '@animate-ui/react/primitives/effects/highlight';
import { classeOcupaAba, progressoEsmaecido, type DistribuirAbas } from '../../utils/abasUi';

/** Largura (px) do esmaecido sozinho (sem o botão — toque, ou abas que ainda cabem todas). */
const LARGURA_ESMAECIDO = 24;
/** Largura (px) do esmaecido com o botão ‹ › por cima (ponteiro fino). */
const LARGURA_BOTAO = 36;
/** Opacidade mínima do botão desabilitado: "pequeno" mas percebido, nunca invisível (padrão de 5 detalhes, nº 4). */
const OPACIDADE_MIN_BOTAO = 0.35;

const reduzMovimento = (): boolean => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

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
  const [bordas, setBordas] = useState({ esquerda: 0, direita: 0, rola: false });
  const [ponteiroFino, setPonteiroFino] = useState(false);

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

  // Ponteiro fino (mouse/trackpad): só com ele mostra os botões ‹ › (nº 2 do padrão); acompanha a troca de
  // aparelho (ex.: mouse plugado numa tela de toque).
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(pointer: fine)');
    setPonteiroFino(mq.matches);
    const ouvir = () => setPonteiroFino(mq.matches);
    mq.addEventListener?.('change', ouvir);
    return () => mq.removeEventListener?.('change', ouvir);
  }, []);

  // Esmaecido/botões: mede a faixa ao montar, ao rolar e quando a largura ou as abas mudam.
  useEffect(() => {
    const el = faixa.current;
    if (!el) return;
    const medir = () => setBordas(antes => {
      const p = progressoEsmaecido(el.scrollLeft, el.clientWidth, el.scrollWidth);
      const rola = el.scrollWidth > el.clientWidth + 1;
      return antes.esquerda === p.esquerda && antes.direita === p.direita && antes.rola === rola ? antes : { ...p, rola };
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
    el.scrollIntoView({ block: 'nearest', inline: 'center', behavior: primeira.current || reduzMovimento() ? 'auto' : 'smooth' });
    primeira.current = false;
  }, [ativa, idBase]);

  // Botões ‹ ›: rolam quase uma tela da faixa (nº 2 do padrão).
  const rolar = (sentido: 1 | -1) => {
    const el = faixa.current;
    if (!el) return;
    el.scrollBy({ left: sentido * el.clientWidth * 0.8, behavior: reduzMovimento() ? 'auto' : 'smooth' });
  };

  const ocupa = classeOcupaAba(abas.length, distribuir);
  const divide = ocupa !== 'flex-none';
  const largura = !divide ? 'px-3' : distribuir === 'sempre' ? 'justify-center px-3' : 'justify-center px-2 md:px-3 md:justify-start';
  const valida = abas.some(a => a.id === ativa && !a.desabilitada);
  const de = fundo === 'thead' ? 'from-thead' : 'from-white';
  const botoes = bordas.rola && ponteiroFino;
  const larguraEsmaecido = botoes ? LARGURA_BOTAO : LARGURA_ESMAECIDO;
  return (
    <div className={`relative ${linha ? 'border-b border-line' : ''} ${className}`}>
      <div
        ref={faixa} role="tablist" aria-label={rotulo} onKeyDown={aoTecla}
        style={{ scrollPaddingInline: botoes ? LARGURA_BOTAO : 16 }}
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
      {bordas.rola && (
        <>
          {/* z-10: acima do item ativo da faixa (Highlight do Animate UI sobe o item para z-index 1). */}
          <span
            aria-hidden="true" style={{ opacity: bordas.esquerda, width: larguraEsmaecido }}
            className={`z-10 pointer-events-none absolute inset-y-0 left-0 bg-gradient-to-r ${de} to-transparent transition-opacity`}
          />
          <span
            aria-hidden="true" style={{ opacity: bordas.direita, width: larguraEsmaecido }}
            className={`z-10 pointer-events-none absolute inset-y-0 right-0 bg-gradient-to-l ${de} to-transparent transition-opacity`}
          />
        </>
      )}
      {botoes && (
        <>
          <button
            type="button" aria-label="Abas anteriores" disabled={bordas.esquerda === 0} onClick={() => rolar(-1)}
            style={{ width: LARGURA_BOTAO, opacity: Math.max(OPACIDADE_MIN_BOTAO, bordas.esquerda) }}
            className="z-10 absolute inset-y-0 left-0 inline-flex items-center justify-center text-ink-3 hover:text-navy disabled:hover:text-ink-3 transition-opacity"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">chevron_left</span>
          </button>
          <button
            type="button" aria-label="Próximas abas" disabled={bordas.direita === 0} onClick={() => rolar(1)}
            style={{ width: LARGURA_BOTAO, opacity: Math.max(OPACIDADE_MIN_BOTAO, bordas.direita) }}
            className="z-10 absolute inset-y-0 right-0 inline-flex items-center justify-center text-ink-3 hover:text-navy disabled:hover:text-ink-3 transition-opacity"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">chevron_right</span>
          </button>
        </>
      )}
    </div>
  );
}
