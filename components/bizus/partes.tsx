// Ficheiro: components/bizus/partes.tsx
// Peças compartilhadas das subpáginas do Bizus Ortop: texto com **negrito**/_itálico_, o título de
// card com ícone, a lista de referências (recolhível) e o diálogo de radiografias com zoom.
import React, { useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { TextLink } from '../ui/TextLink';
import type { Referencia } from './dados';

/** Texto com **negrito** e _itálico_ (o conteúdo vem de dados.ts, nunca de entrada do usuário). */
export const Rico: React.FC<{ texto: string }> = ({ texto }) => (
  <>
    {texto.split(/(\*\*[^*]+\*\*|_[^_]+_)/g).filter(Boolean).map((parte, i) => {
      if (parte.startsWith('**')) return <strong key={i} className="font-bold text-navy">{parte.slice(2, -2)}</strong>;
      if (parte.length > 2 && parte.startsWith('_') && parte.endsWith('_')) return <em key={i}>{parte.slice(1, -1)}</em>;
      return <React.Fragment key={i}>{parte}</React.Fragment>;
    })}
  </>
);

/** Título de card com ícone: h2 da seção (16/700 navy). */
export const TituloSecao: React.FC<{ icone: string; children: React.ReactNode; tom?: 'navy' | 'wine' }> = ({ icone, children, tom = 'navy' }) => (
  <div className={`flex items-center gap-2 mb-3 pb-2 border-b ${tom === 'wine' ? 'border-wine-200' : 'border-line'}`}>
    <span className={`material-symbols-outlined text-[22px] shrink-0 ${tom === 'wine' ? 'text-wine' : 'text-navy'}`} aria-hidden="true">{icone}</span>
    <h2 className={`text-h3 ${tom === 'wine' ? 'text-wine' : 'text-navy'}`}>{children}</h2>
  </div>
);

/** Ponto de lista de alerta (vinho). */
export const PontoAlerta: React.FC = () => <span className="w-2 h-2 rounded-full bg-wine shrink-0 mt-1.5" aria-hidden="true" />;

export const Referencias: React.FC<{ itens: Referencia[]; rotulo?: string }> = ({ itens, rotulo = 'Referências' }) => (
  <details className="group bg-white border border-line rounded-xl overflow-hidden">
    <summary className="flex items-center justify-between gap-3 px-4 md:px-5 min-h-12 cursor-pointer list-none [&::-webkit-details-marker]:hidden hover:bg-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-gold">
      <span className="flex items-center gap-2 text-sm font-bold text-navy">
        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">menu_book</span>
        {rotulo}
        <span className="text-xs font-semibold text-ink-3 tabular-nums">({itens.length})</span>
      </span>
      <span className="material-symbols-outlined text-[22px] text-ink-3 transition-transform group-open:rotate-180" aria-hidden="true">expand_more</span>
    </summary>
    <ul className="px-4 md:px-5 pb-4 pt-3 border-t border-line flex flex-col gap-3 text-xs text-ink-3">
      {itens.map(r => (
        <li key={r.texto} className="pl-3 border-l-2 border-gold">
          <p className="leading-relaxed"><Rico texto={r.texto} /></p>
          {r.doi && <p className="mt-1"><TextLink href={`https://doi.org/${r.doi}`}>doi.org/{r.doi}</TextLink></p>}
        </li>
      ))}
    </ul>
  </details>
);

interface DialogoImagensProps {
  titulo: string;
  /** Texto de apoio acima das imagens (aceita **negrito**). */
  texto: string;
  imagens: string[];
  legenda?: string;
  onClose: () => void;
}

/** Radiografias de exemplo: abre ao tocar no ícone da linha; tocar numa imagem a amplia em tela cheia. */
export const DialogoImagens: React.FC<DialogoImagensProps> = ({ titulo, texto, imagens, legenda, onClose }) => {
  const [ampliada, setAmpliada] = useState<string | null>(null);
  const [falhas, setFalhas] = useState<Record<string, boolean>>({});
  return (
    <>
      <Dialog
        title={titulo}
        icon="photo_library"
        size="md"
        onClose={onClose}
        footer={<Button variant="primary" onClick={onClose}>Entendido</Button>}
      >
        <p className="text-sm text-ink leading-relaxed mb-4"><Rico texto={texto} /></p>
        <div className="flex flex-col gap-3">
          {imagens.map((src, i) => (
            falhas[src] ? (
              <div key={src} role="img" aria-label="Imagem indisponível" className="p-8 bg-paper rounded-lg border border-dashed border-line text-center text-xs text-ink-3">
                <span className="material-symbols-outlined text-[40px] block mb-2 text-ink-4" aria-hidden="true">image_not_supported</span>
                Imagem de referência indisponível no momento.
              </div>
            ) : (
              <button
                key={src}
                type="button"
                onClick={() => setAmpliada(src)}
                aria-label={`Ampliar radiografia ${i + 1} de ${imagens.length}`}
                className="block w-full rounded-lg border border-line bg-black overflow-hidden cursor-zoom-in focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
              >
                <img
                  src={src}
                  alt={`${titulo}: radiografia ${i + 1} de ${imagens.length}${legenda ? ` — ${legenda}` : ''}`}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setFalhas(f => ({ ...f, [src]: true }))}
                  className="w-full h-auto"
                />
              </button>
            )
          ))}
        </div>
        {legenda && <p className="mt-3 text-xs italic text-ink-3 text-right">{legenda}</p>}
      </Dialog>
      {ampliada && (
        <Dialog
          title={titulo}
          icon="zoom_in"
          size="xl"
          forma="centro"
          onClose={() => setAmpliada(null)}
          footer={<Button variant="secondary" onClick={() => setAmpliada(null)}>Fechar</Button>}
        >
          <img src={ampliada} alt={`${titulo}: radiografia ampliada`} referrerPolicy="no-referrer" className="w-full max-h-[70vh] object-contain bg-black rounded-lg" />
        </Dialog>
      )}
    </>
  );
};
