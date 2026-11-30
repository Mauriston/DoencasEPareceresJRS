// Ficheiro: components/ui/Fab.tsx
// FAB padrão único do app (auditoria v3, 4d/M7). Um só desenho para o FAB das páginas
// (<FabAcoes>) e para o das ações de sheet/drawer no celular (AcoesRodape):
//  • 0 ações → nada (nem espaço reservado; nunca um botão desabilitado);
//  • página: FAB redondo SÓ COM ÍCONE (sem rótulo; o nome vai em aria-label):
//      – 1 ação  → o ícone da ação (em geral "+");
//      – 2+      → "+" que abre a pilha (speed-dial) com TODAS as ações em pílulas com rótulo, a
//                  principal mais perto do polegar;
//  • sheet/drawer: FAB estendido (ícone + rótulo); 2–3 → principal + "˄" que abre a pilha com as demais.
//  A pilha abre/fecha com spring (motion, mesmo ritmo da barra inferior; instantânea com prefers-reduced-motion).
//  A pilha fecha ao tocar fora, ao escolher, com Esc ou ao trocar de rota.
// Posição: canto inferior direito, com área segura. O da página fica AO LADO da barra inferior
// flutuante (separado dela, centrado na mesma linha: variável --fab-bottom publicada pela
// BarraInferior) e permanece no lugar quando a barra se oculta; z-index do token sticky.
// COM a barra inferior (celular), o FAB da página entra por portal no ACESSÓRIO da barra (hooks/slotFabPagina.ts,
// BottomNavigationAccessory do Animate UI): barra e FAB viram um grupo que se ajusta ao conteúdo e MINIMIZA
// junto ao rolar (FAB 56 → 48 px, morph em spring). Sem a barra, cai no modo fixo (--fab-bottom). Só no celular (< md): no desktop as mesmas ações
// ficam no PageHeader (a principal por último).
//
// API para as páginas:
//   <FabAcoes acoes={[
//     { id: 'abrir-is', rotulo: 'Abrir IS', icone: 'event_available', to: '/inspecoes?novo=1', permitido: podeAbrirIS },
//     { id: 'pm', rotulo: termos.pagina === 'Atestados' ? 'Atestado' : 'Perícia Menor', icone: 'personal_injury', to: '/pericia-menor?novo=1', permitido: podeNovaPericia },
//     { id: 'exames', rotulo: 'Enviar exames', icone: 'upload_file', onClick: abrirEnvio, permitido: mostrarEnviarExames },
//   ]} />
// A ORDEM do array é a prioridade: a primeira ação com `permitido !== false` é a principal.
// Leia `permitido` de canUseFeature/canAccessPage no render (a matriz muda em tempo real).
import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useIsDesktop } from '../../hooks/useIsDesktop';
import { useEscapeEmpilhado } from '../../hooks/useEscapeEmpilhado';
import { registrarFabPagina, useSlotFab } from '../../hooks/slotFabPagina';

export interface AcaoFab {
  id: string;
  rotulo: string;
  /** Material Symbol. */
  icone: string;
  /** Ícone próprio (ex.: o símbolo do Claude) no lugar do Material Symbol — só o FAB da página usa. */
  iconeNode?: React.ReactNode;
  /** Uma das duas: ação ou rota (react-router). */
  onClick?: () => void;
  to?: string;
  /** false → a ação não entra (o perfil não pode). Padrão: true. */
  permitido?: boolean;
  variante?: 'primary' | 'secondary' | 'destructive';
  disabled?: boolean;
  loading?: boolean;
  /** Nome completo para leitores de tela, quando o rótulo é curto. */
  ariaLabel?: string;
  /** FAB da página com UMA ação que não é "criar" (ícone próprio, ex.: person_add/add_link): pílula estendida com o rótulo,
   *  fixa acima da barra inferior (o acessório de 56 px da barra só comporta o redondo "+"). Ignorado com 2+ ações. */
  estendido?: boolean;
}

const COR: Record<NonNullable<AcaoFab['variante']>, string> = {
  primary: 'bg-navy text-white border border-navy hover:bg-navy-hover active:bg-navy-pressed',
  secondary: 'bg-white text-navy border border-navy hover:bg-thead',
  destructive: 'bg-white text-wine border border-wine hover:bg-wine-50',
};
const FOCO = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold';
/** FAB redondo da página, só com ícone (56 px). */
const REDONDO = 'inline-flex items-center justify-center rounded-full shadow-lg transition-colors disabled:opacity-60 disabled:cursor-not-allowed';
const PILULA = 'inline-flex items-center gap-2 h-14 max-w-[calc(100vw-2rem)] pl-4 pr-5 shadow-lg text-sm font-bold transition-colors disabled:opacity-60 disabled:cursor-not-allowed';

/** Onde o FAB fica: na página (acompanha a barra inferior) ou num sheet/drawer (acima da área segura). */
export type PosicaoFab = 'pagina' | 'sheet';

/** Dentro do acessório da barra, o FAB preenche o acessório (que o primitivo redimensiona ao minimizar). */
const TAM_NO_ACESSORIO = 'w-full h-full';
const TAM_FIXO = 'w-14 h-14';

const classePosicao = (posicao: PosicaoFab) => (posicao === 'pagina'
  ? 'fixed right-[calc(1rem+env(safe-area-inset-right))] z-sticky transition-[bottom] duration-200 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none'
  : 'fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-sticky');
const estiloPosicao = (posicao: PosicaoFab): React.CSSProperties | undefined => (posicao === 'pagina'
  ? { bottom: 'var(--fab-bottom, calc(16px + env(safe-area-inset-bottom)))' }
  : undefined);

const Icone: React.FC<{ acao: AcaoFab }> = ({ acao }) => acao.iconeNode && !acao.loading ? (
  <span className="inline-flex items-center justify-center w-6 h-6 shrink-0" aria-hidden="true">{acao.iconeNode}</span>
) : (
  <span className={`material-symbols-outlined text-[24px] shrink-0 ${acao.loading ? 'animate-spin' : ''}`} aria-hidden="true">
    {acao.loading ? 'progress_activity' : acao.icone}
  </span>
);

interface FabFlutuanteProps {
  /** A principal PRIMEIRO; as demais na ordem de prioridade. */
  acoes: AcaoFab[];
  posicao: PosicaoFab;
}

/** O desenho do FAB (página: só ícone — 1 ação: o ícone dela; 2+: "+" e pilha · sheet: estendido). Use FabAcoes ou AcoesRodape. */
export const FabFlutuante: React.FC<FabFlutuanteProps> = ({ acoes, posicao }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [aberto, setAberto] = useState(false);
  const fab = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const reduzMovimento = useReducedMotion();
  const principal = acoes[0];
  const varias = acoes.length > 1;
  const estendidoPagina = posicao === 'pagina' && !varias && !!principal?.estendido;
  const soIcone = posicao === 'pagina' && !estendidoPagina;
  const nome = (a: AcaoFab) => a.ariaLabel ?? a.rotulo;

  const fechar = useCallback((devolverFoco = true) => {
    setAberto(false);
    if (devolverFoco) fab.current?.focus();
  }, []);
  useEscapeEmpilhado(() => fechar(), aberto);
  useEffect(() => { setAberto(false); }, [pathname]);
  // Avisa a barra inferior que há FAB de página: ela abre o acessório e o FAB entra nele (portal).
  useEffect(() => (posicao === 'pagina' && !estendidoPagina ? registrarFabPagina() : undefined), [posicao, estendidoPagina]);
  const slot = useSlotFab();
  const noAcessorio = posicao === 'pagina' && !!slot && !estendidoPagina;
  const tam = noAcessorio ? TAM_NO_ACESSORIO : TAM_FIXO;
  useEffect(() => {
    if (!aberto) return;
    // Foco no item mais perto do polegar (a principal, último da pilha).
    const itens = menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)');
    itens?.[itens.length - 1]?.focus();
  }, [aberto]);

  const executar = (a: AcaoFab) => {
    if (a.to) navigate(a.to);
    else a.onClick?.();
  };

  if (!principal) return null;

  if (!varias) {
    const unico = (
      <div data-acoes-fab="" className={noAcessorio ? 'relative size-full' : classePosicao(posicao)} style={noAcessorio ? undefined : estendidoPagina ? { bottom: 'calc(var(--tabbar-h, 16px) + 12px)' } : estiloPosicao(posicao)}>
        <button
          type="button"
          onClick={() => executar(principal)}
          disabled={principal.disabled || principal.loading}
          aria-busy={principal.loading || undefined}
          aria-label={soIcone ? nome(principal) : principal.ariaLabel}
          title={soIcone ? nome(principal) : undefined}
          className={`${soIcone ? `${REDONDO} ${tam}` : `${PILULA} rounded-full`} ${FOCO} ${COR[principal.variante ?? 'primary']}`}
        >
          <Icone acao={principal} />
          {!soIcone && <span className="truncate">{principal.rotulo}</span>}
        </button>
      </div>
    );
    return noAcessorio && slot ? createPortal(unico, slot) : unico;
  }

  const navegar = (e: React.KeyboardEvent) => {
    const itens: HTMLButtonElement[] = menu.current ? Array.from(menu.current.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')) : [];
    if (!itens.length) return;
    const i = itens.indexOf(document.activeElement as HTMLButtonElement);
    const ir = (n: number) => { e.preventDefault(); itens[(n + itens.length) % itens.length].focus(); };
    if (e.key === 'ArrowDown') ir(i + 1);
    else if (e.key === 'ArrowUp') ir(i - 1);
    else if (e.key === 'Home') ir(0);
    else if (e.key === 'End') ir(itens.length - 1);
    else if (e.key === 'Tab') fechar(false);
  };

  // Pilha de cima para baixo: as demais (a de menor prioridade no alto) e a principal por último.
  const pilha = [...acoes.slice(1).reverse(), principal];

  // O fundo fica SEMPRE no próprio lugar (nunca no portal nem no <body>): a barra inferior e o menu vivem dentro do
  // contêiner raiz do app (fixed → contexto de empilhamento próprio); um fundo no <body> ficaria por cima de tudo isso
  // e engoliria o toque nos itens. No próprio lugar ele (z-sticky) fica abaixo da barra (z-topbar), como sempre foi.
  const fundo = aberto ? <div className="fixed inset-0 z-sticky bg-black/10 animate-backdrop-in" onClick={() => fechar()} aria-hidden="true" /> : null;
  const varios = (
      <div data-acoes-fab="" className={noAcessorio ? 'relative size-full' : `${classePosicao(posicao)} flex flex-col items-end gap-3`} style={noAcessorio ? undefined : estiloPosicao(posicao)}>
        <AnimatePresence>
          {aberto && (
            <div key="pilha" ref={menu} id={menuId} role="menu" aria-label="Ações" onKeyDown={navegar} className={`flex flex-col items-end gap-2 ${noAcessorio ? 'absolute bottom-full right-0 mb-3' : ''}`}>
              {pilha.map((a, i) => {
                const ordem = pilha.length - 1 - i; // a principal (última da pilha) aparece primeiro
                return (
                  <motion.button
                    key={a.id}
                    type="button"
                    role="menuitem"
                    disabled={a.disabled || a.loading}
                    aria-busy={a.loading || undefined}
                    aria-label={a.ariaLabel}
                    onClick={() => { fechar(); executar(a); }}
                    initial={reduzMovimento ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={reduzMovimento ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.92 }}
                    transition={reduzMovimento ? { duration: 0 } : { type: 'spring', stiffness: 400, damping: 30, delay: ordem * 0.03 }}
                    className={`${PILULA} rounded-full ${FOCO} ${COR[a === principal ? (a.variante ?? 'primary') : (a.variante === 'destructive' ? 'destructive' : 'secondary')]}`}
                  >
                    <Icone acao={a} />
                    <span className="truncate">{a.rotulo}</span>
                  </motion.button>
                );
              })}
            </div>
          )}
        </AnimatePresence>
        <button
          ref={fab}
          type="button"
          aria-label={aberto ? 'Fechar ações' : soIcone
            ? `Ações: ${acoes.map(nome).join(', ')}`
            : `${nome(principal)} e mais ${acoes.length - 1} ${acoes.length - 1 === 1 ? 'ação' : 'ações'}`}
          aria-haspopup="menu"
          aria-expanded={aberto}
          aria-controls={aberto ? menuId : undefined}
          onClick={() => (aberto ? fechar() : setAberto(true))}
          className={`${aberto || soIcone ? `${tam} justify-center rounded-full` : `${PILULA} rounded-2xl pr-3`} inline-flex items-center shadow-lg ${FOCO} ${COR.primary}`}
        >
          {aberto ? (
            <span className="material-symbols-outlined text-[26px]" aria-hidden="true">close</span>
          ) : soIcone ? (
            <span className="material-symbols-outlined text-[26px]" aria-hidden="true">add</span>
          ) : (
            <>
              <Icone acao={principal} />
              <span className="truncate">{principal.rotulo}</span>
              <span className="material-symbols-outlined text-[22px] -ml-0.5 shrink-0" aria-hidden="true">expand_less</span>
            </>
          )}
        </button>
      </div>
  );
  return (
    <>
      {fundo}
      {noAcessorio && slot ? createPortal(varios, slot) : varios}
    </>
  );
};

/**
 * FAB da página (só no celular). `acoes` em ordem de prioridade; as não permitidas saem.
 * Renderizado no próprio lugar (sem portal): os sheets/drawers da página (z-drawer) ficam por
 * cima dele. Não o coloque dentro de um elemento com `transform`/`filter` (viraria o bloco de
 * contenção do `position: fixed`).
 */
export const FabAcoes: React.FC<{ acoes: AcaoFab[] }> = ({ acoes }) => {
  const isDesktop = useIsDesktop();
  const permitidas = acoes.filter(a => a.permitido !== false);
  if (isDesktop || !permitidas.length) return null;
  return <FabFlutuante acoes={permitidas} posicao="pagina" />;
};
