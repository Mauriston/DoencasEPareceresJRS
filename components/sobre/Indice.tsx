// Ficheiro: components/sobre/Indice.tsx
// Índice em abas da página "Sobre o app" (auditoria v3, 6c/6d; v3.2 CG1: abas sublinhadas, sem ícone): leva direto à seção da área. No celular as
// abas rolam de lado com esmaecido. São botões (não âncoras "#id"): no HashRouter o "#" é a rota.
import React, { useState } from 'react';
import { AbasSublinhadas } from '../ui/AbasSublinhadas';

/** Rola até a seção `id` e põe o foco no título dela (`${id}-titulo`, com tabIndex -1). */
export const rolarPara = (id: string) => {
  const alvo = document.getElementById(id);
  if (!alvo) return;
  const reduzir = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  alvo.scrollIntoView({ behavior: reduzir ? 'auto' : 'smooth', block: 'start' });
  (document.getElementById(`${id}-titulo`) ?? alvo).focus({ preventScroll: true });
};

export interface ItemIndice { id: string; rotulo: string; icone?: string }

export const IndiceChips: React.FC<{ itens: ItemIndice[]; rotulo: string; className?: string }> = ({ itens, rotulo, className = '' }) => {
  const [ativa, setAtiva] = useState(itens[0]?.id ?? '');
  return (
    <AbasSublinhadas
      abas={itens.map(i => ({ id: i.id, rotulo: i.rotulo }))}
      ativa={ativa}
      onChange={id => { setAtiva(id); rolarPara(id); }}
      rotulo={rotulo}
      idBase="sobre-indice"
      className={className}
    />
  );
};
