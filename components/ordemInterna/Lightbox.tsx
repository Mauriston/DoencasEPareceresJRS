// Ficheiro: components/ordemInterna/Lightbox.tsx
// Modal só com a imagem, para ampliar os fluxogramas e as capturas da Ordem Interna
// e dos POP: os fluxogramas têm até 1.800 px de largura e, na coluna de leitura,
// ficam pequenos demais para ler as raias.
// Sem a faixa de título do <Dialog> de propósito — é a imagem sobre fundo escuro,
// com "ajustar à tela" (padrão) e "tamanho real" (rola para percorrer o desenho).
// Fecha com Esc (useEscapeEmpilhado, respeitando o empilhamento com o Drawer do
// índice), com o X ou tocando fora da imagem.
import React, { useState } from 'react';
import { IconButton } from '../ui/IconButton';
import { useEscapeEmpilhado } from '../../hooks/useEscapeEmpilhado';

interface LightboxProps {
  src: string;
  /** Texto alternativo da figura: é a legenda e o rótulo acessível do modal. */
  legenda: string;
  onFechar: () => void;
}

export const Lightbox: React.FC<LightboxProps> = ({ src, legenda, onFechar }) => {
  const [tamanhoReal, setTamanhoReal] = useState(false);
  useEscapeEmpilhado(onFechar);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={legenda ? `Imagem ampliada: ${legenda}` : 'Imagem ampliada'}
      className="fixed inset-0 z-dialog bg-black/90 flex flex-col animate-fade-in"
    >
      <div className="shrink-0 flex items-center justify-end gap-1 p-2">
        <IconButton
          icon={tamanhoReal ? 'zoom_out' : 'zoom_in'}
          label={tamanhoReal ? 'Ajustar a imagem à tela' : 'Ver a imagem em tamanho real'}
          variant="overlay"
          onClick={() => setTamanhoReal(v => !v)}
        />
        <IconButton icon="close" label="Fechar a imagem" variant="overlay" onClick={onFechar} />
      </div>

      {/* Tocar no fundo (fora da imagem) fecha; em tamanho real, a área rola nos dois eixos. */}
      <div
        className={`flex-1 min-h-0 overflow-auto overscroll-contain px-3 pb-3 md:px-6 md:pb-6 ${tamanhoReal ? '' : 'flex items-center justify-center'}`}
        onMouseDown={e => { if (e.target === e.currentTarget) onFechar(); }}
      >
        <img
          src={src}
          alt={legenda}
          className={tamanhoReal
            ? 'max-w-none h-auto mx-auto bg-white rounded-lg cursor-zoom-out'
            : 'max-w-full max-h-full object-contain bg-white rounded-lg cursor-zoom-in'}
          onClick={() => setTamanhoReal(v => !v)}
        />
      </div>

      {legenda && (
        <p className="shrink-0 max-h-20 overflow-y-auto px-4 pb-4 pt-1 text-xs leading-relaxed text-white/80 text-center max-w-3xl mx-auto">
          {legenda}
        </p>
      )}
    </div>
  );
};
