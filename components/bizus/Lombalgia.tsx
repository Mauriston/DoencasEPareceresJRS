// Ficheiro: components/bizus/Lombalgia.tsx
// Subpágina "Lombalgia Aguda" (manejo atraumático): definição, red flags, fluxograma "quando pedir
// imagem" (desenhado em HTML, sem biblioteca de diagramas), manejo inicial e critérios de alta.
import React from 'react';
import { Card } from '../ui/Card';
import { CRITERIOS_ALTA_LOMBALGIA, MANEJO_LOMBALGIA, RED_FLAGS_LOMBALGIA, REFERENCIAS_LOMBALGIA } from './dados';
import { PontoAlerta, Referencias, Rico, TituloSecao } from './partes';

/** Caixa do fluxograma. O tom diz o desfecho: verde = sem imagem (estado positivo), ouro = RX + laboratório, vinho = RM. */
const Caixa: React.FC<{ tom?: 'neutro' | 'verde' | 'ouro' | 'vinho'; children: React.ReactNode; className?: string }> = ({ tom = 'neutro', children, className = '' }) => {
  const classe = {
    neutro: 'bg-white border-navy text-navy',
    verde: 'bg-green-50 border-green text-navy',
    ouro: 'bg-gold-100 border-gold-500 text-navy',
    vinho: 'bg-wine-50 border-wine text-wine',
  }[tom];
  return <div className={`border-2 rounded-lg px-3 py-2 text-sm font-bold text-center ${classe} ${className}`}>{children}</div>;
};

const Seta: React.FC<{ rotulo?: string }> = ({ rotulo }) => (
  <div className="flex flex-col items-center text-ink-3" aria-hidden="true">
    {rotulo && <span className="text-xs font-bold text-navy">{rotulo}</span>}
    <span className="material-symbols-outlined text-[20px] leading-none">arrow_downward</span>
  </div>
);

const Fluxograma: React.FC = () => (
  <figure aria-label="Fluxograma: quando solicitar imagem na lombalgia aguda" className="flex flex-col items-center gap-1.5 py-2">
    <Caixa>Lombalgia aguda</Caixa>
    <Seta />
    <Caixa className="rounded-full px-5">Red flags?</Caixa>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1.5 w-full max-w-xl mt-1.5">
      {/* Não */}
      <div className="flex flex-col items-center gap-1.5">
        <Seta rotulo="Não" />
        <Caixa tom="verde" className="w-full"><span className="uppercase">Não pedir imagem</span><span className="block font-semibold">Tratamento sintomático</span></Caixa>
      </div>
      {/* Sim */}
      <div className="flex flex-col items-center gap-1.5">
        <Seta rotulo="Sim" />
        <Caixa className="rounded-full px-5">Suspeita?</Caixa>
        <div className="grid grid-cols-1 gap-1.5 w-full">
          <Seta rotulo="Fratura / infecção / tumor" />
          <Caixa tom="ouro">Raio-X + laboratório</Caixa>
          <Seta rotulo="Déficit neuro / cauda equina" />
          <Caixa tom="vinho">Ressonância magnética</Caixa>
        </div>
      </div>
    </div>
  </figure>
);

export const Lombalgia: React.FC = () => (
  <div className="flex flex-col gap-4 md:gap-6">
    {/* Definição */}
    <section aria-labelledby="bizus-lomb-def" className="bg-thead border-l-4 border-gold rounded-xl p-4 flex items-start gap-3">
      <span className="material-symbols-outlined text-[28px] text-navy shrink-0" aria-hidden="true">personal_injury</span>
      <div>
        <h2 id="bizus-lomb-def" className="text-xs font-bold tracking-label uppercase text-navy mb-1">Lombalgia aguda atraumática</h2>
        <p className="text-sm text-ink">Dor lombar de início recente (&lt; 6 semanas) sem história de trauma significativo.</p>
      </div>
    </section>

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6 items-start">
      {/* Red flags */}
      <section aria-labelledby="bizus-lomb-flags" className="bg-wine-50 border border-wine-200 rounded-xl p-4 md:p-5">
        <div className="flex items-center gap-2 mb-3 pb-2 border-b border-wine-200">
          <span className="material-symbols-outlined text-[22px] text-wine" aria-hidden="true">flag</span>
          <h2 id="bizus-lomb-flags" className="text-h3 text-wine">Red flags (sinais de alerta)</h2>
        </div>
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-x-4 gap-y-2.5 text-sm font-medium text-navy">
          {RED_FLAGS_LOMBALGIA.map(f => (
            <li key={f} className="flex items-start gap-2.5"><PontoAlerta />{f}</li>
          ))}
        </ul>
      </section>

      {/* Fluxograma */}
      <Card as="section" aria-label="Quando solicitar imagem?">
        <TituloSecao icone="image">Quando solicitar imagem?</TituloSecao>
        <Fluxograma />
      </Card>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6 items-start">
      {/* Manejo inicial */}
      <Card as="section" aria-label="Manejo inicial">
        <TituloSecao icone="medication">Manejo inicial</TituloSecao>
        <ul className="flex flex-col gap-3.5 text-sm text-ink">
          {MANEJO_LOMBALGIA.map(m => (
            <li key={m.titulo} className="flex items-start gap-3">
              <span className="material-symbols-outlined text-[22px] text-navy bg-thead rounded-lg p-1.5 shrink-0" aria-hidden="true">{m.icone}</span>
              <div>
                <p className="font-bold text-navy">{m.titulo}</p>
                <p><Rico texto={m.texto} /></p>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      {/* Critérios de alta */}
      <section aria-labelledby="bizus-lomb-alta" className="bg-thead border border-line rounded-xl p-4 md:p-5">
        <h2 id="bizus-lomb-alta" className="text-xs font-bold tracking-label uppercase text-navy mb-3">Critérios de alta</h2>
        <ul className="flex flex-wrap gap-2">
          {CRITERIOS_ALTA_LOMBALGIA.map(c => (
            <li key={c} className="inline-flex items-center gap-1.5 px-3 h-8 bg-white rounded-full border border-green-200 text-xs font-bold text-navy">
              <span className="material-symbols-outlined text-[16px] text-green" aria-hidden="true">check</span>{c}
            </li>
          ))}
        </ul>
      </section>
    </div>

    <Referencias itens={REFERENCIAS_LOMBALGIA} />
  </div>
);
