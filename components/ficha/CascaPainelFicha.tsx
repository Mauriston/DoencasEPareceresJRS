// Ficheiro: components/ficha/CascaPainelFicha.tsx
// Casca do PAINEL PRINCIPAL da Ficha do inspecionado (coluna da esquerda): cabeçalho do registro aberto
// (ícone, título, chip ao lado e linha de apoio), corpo e, embaixo, a BARRA DE AÇÕES da aba (botões
// específicos de cada aba — fixa no rodapé da tela ao rolar, a partir de md). Usada pelos detalhes que antes
// abriam num Drawer (InspecaoDetalhe e PericiaMenorPainel em modo "inline") e pelos painéis das abas novas.
import React, { useId } from 'react';
import { Button } from '../ui/Button';
import { MenuAcoes, type ItemMenu } from '../ui/MenuAcoes';
import type { AcaoRodape } from '../ui/AcoesRodape';

/** Item da barra que não é um botão simples (ex.: botão-menu "Enviar por email ▾"). */
export interface ItemBarraFicha { id: string; node: React.ReactNode }
export type AcaoBarraFicha = AcaoRodape | ItemBarraFicha;
const ehNodo = (a: AcaoBarraFicha): a is ItemBarraFicha => 'node' in a;

interface Props {
  titulo?: React.ReactNode;
  icone?: string;
  /** Ao lado do título (ex.: chip de status). */
  tituloExtra?: React.ReactNode;
  /** `tituloExtra` alinhado à margem direita do card (em vez de colado ao título). */
  extraNaDireita?: boolean;
  /** `tituloExtra` numa linha própria, abaixo do título; o título não quebra (reticências se faltar espaço). */
  extraAbaixo?: boolean;
  /** Linha de apoio sob o título. */
  subtitulo?: React.ReactNode;
  /** Botões da barra inferior (na ordem dada; a principal por último). Sem ações, a barra não aparece. */
  acoes?: AcaoBarraFicha[];
  /** Rótulo acessível quando não há título visível (ex.: aviso de "sem registros"). */
  rotulo?: string;
  children: React.ReactNode;
}

/** Barra inferior de ações da aba (também usada sozinha, sem casca). */
export const BarraAcoesFicha: React.FC<{ acoes: AcaoBarraFicha[] }> = ({ acoes: todas }) => {
  if (!todas.length) return null;
  // Ações destrutivas (ex.: "Excluir") nunca ficam na barra (BT1): vão para o ⋮ à esquerda (item vinho). Quem monta a ação
  // confirma com ConfirmDialog/diálogo próprio. As demais ficam numa linha, à direita (quebram sem esticar).
  const destrutiva = (a: AcaoBarraFicha) => !ehNodo(a) && a.variante === 'destructive';
  const menu: ItemMenu[] = todas.filter(destrutiva).map(a => { const x = a as AcaoRodape; return { rotulo: x.rotulo, icone: x.icone, perigo: true, onClick: x.onClick, desabilitado: x.disabled || x.loading }; });
  const acoes = todas.filter(a => !destrutiva(a));
  return (
    <div role="toolbar" aria-label="Ações da aba"
      className="md:sticky md:bottom-0 z-[1] border-t border-line bg-white/95 backdrop-blur-sm px-4 md:px-5 py-3 rounded-b-xl flex flex-wrap items-center justify-end gap-2 print:hidden">
      {menu.length > 0 && <div className="mr-auto"><MenuAcoes rotulo="Mais ações" itens={menu} /></div>}
      {acoes.map(a => ehNodo(a) ? <React.Fragment key={a.id}>{a.node}</React.Fragment> : (
        <Button key={a.id} variant={a.variante ?? 'primary'} icon={a.icone} onClick={a.onClick} disabled={a.disabled} loading={a.loading}>
          {a.rotulo}
        </Button>
      ))}
    </div>
  );
};

export const CascaPainelFicha: React.FC<Props> = ({ titulo, icone, tituloExtra, extraNaDireita = false, extraAbaixo = false, subtitulo, acoes = [], rotulo, children }) => {
  const tituloId = useId();
  return (
    <section aria-labelledby={titulo ? tituloId : undefined} aria-label={titulo ? undefined : rotulo}
      className="bg-white border border-line rounded-xl flex flex-col min-w-0">
      {titulo && (
        <header className="px-4 md:px-5 pt-4 pb-3 border-b border-line">
          <div className={`flex items-center gap-2 min-w-0 ${extraNaDireita ? '' : 'flex-wrap'}`}>
            {icone && <span className="material-symbols-outlined text-[24px] text-navy shrink-0" aria-hidden="true">{icone}</span>}
            <h2 id={tituloId} className={`font-heading font-bold md:font-extrabold text-h3 md:text-h2 text-navy min-w-0 ${extraAbaixo ? 'truncate' : 'break-words'}${extraNaDireita ? ' flex-1' : ''}`}>{titulo}</h2>
            {tituloExtra && !extraAbaixo && <div className="shrink-0 flex items-center">{tituloExtra}</div>}
          </div>
          {tituloExtra && extraAbaixo && <div className={`mt-2 flex items-center ${icone ? 'pl-8' : ''}`}>{tituloExtra}</div>}
          {subtitulo && <p className="text-xs text-ink-3 mt-1 tabular-nums break-words">{subtitulo}</p>}
        </header>
      )}
      <div className="p-4 md:p-5 text-sm text-ink flex-1 min-w-0">{children}</div>
      <BarraAcoesFicha acoes={acoes} />
    </section>
  );
};
