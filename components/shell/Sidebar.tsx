// Ficheiro: components/shell/Sidebar.tsx
// Barra lateral com os menus principais (as mesmas categorias e a mesma matriz
// de permissões da Página inicial — `getNavCategories`). No desktop o botão
// "Recolher menu" alterna dois modos, e a escolha fica no localStorage:
// - FIXA: 240px com rótulos sempre visíveis, empurrando o conteúdo;
// - TRILHO: 64px só com ícones. Nesse modo o menu se abre sozinho ao passar o
//   mouse (ou ao receber o foco pelo teclado) e se fecha ao sair — e essa
//   abertura FLUTUA sobre o conteúdo, que não se mexe: o trilho continua
//   ocupando os mesmos 64px na linha.
// Abaixo de 768px vira um drawer aberto pelo botão da topbar.
import React, { useContext, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { NavContext } from '../../context/NavContext';
import { getNavCategories, type NavCategory } from '../../config/navigation';
import { PAGE_DEFS, canAccessPage } from '../../config/permissions';
import type { NavItem } from '../../types';
import { pathForView } from '../../config/routes';
import { useIsDesktop } from '../../hooks/useIsDesktop';
import { useEscapeEmpilhado } from '../../hooks/useEscapeEmpilhado';
import { Avatar, UserDropdownContent, PERFIL_LABELS } from './UserMenu';
import { useChat } from '../chat/ChatContext';
import { ID_DRAWER_MENU } from './BarraInferior';
import { GlobalSearch } from './GlobalSearch';
import iconeJrs from '../../assets/icone-jrs.png';

const CHAVE_RECOLHIDA = 'jrs_sidebar_recolhida';

const lerPreferencia = (): boolean => {
  try {
    const salvo = localStorage.getItem(CHAVE_RECOLHIDA);
    if (salvo !== null) return salvo === '1';
  } catch { /* sem localStorage: segue o padrão */ }
  // 768–1279: trilho recolhido · ≥1280: sidebar de 240px.
  return typeof window !== 'undefined' && window.innerWidth < 1280;
};

export const Sidebar: React.FC = () => {
  const nav = useContext(NavContext);
  const chatNaoLidas = useChat()?.naoLidas || 0;
  const currentView = nav?.currentView;
  const authUser = nav?.authUser || null;
  const isMobileMenuOpen = nav?.isMobileMenuOpen || false;
  const setIsMobileMenuOpen = nav?.setIsMobileMenuOpen || (() => {});
  const isAvatarMenuOpen = nav?.isAvatarMenuOpen || false;
  const setIsAvatarMenuOpen = nav?.setIsAvatarMenuOpen || (() => {});
  const handleLogout = nav?.handleLogout || (() => {});
  const setCurrentView = nav?.setCurrentView || (() => {});

  const isDesktop = useIsDesktop();
  const categories = getNavCategories(authUser?.perfil, nav?.periciaMenorVigentes || 0, isDesktop);

  const [recolhida, setRecolhida] = useState<boolean>(lerPreferencia);
  // Recolhida, o menu se abre sozinho enquanto o ponteiro está sobre ele (ou enquanto algum
  // item dentro dele tem o foco do teclado) e volta ao trilho quando o ponteiro/foco sai.
  const [espiando, setEspiando] = useState(false);
  const trilho = recolhida && !espiando;
  useEffect(() => { if (!recolhida) setEspiando(false); }, [recolhida]);

  // Drawer do celular (aberto pelo "Menu" da barra inferior): Esc fecha; ao abrir, o foco vai
  // para o botão de fechar; ao fechar, volta para quem o abriu.
  const fecharDrawerRef = useRef<HTMLButtonElement>(null);
  const abriuDrawer = useRef<HTMLElement | null>(null);
  useEscapeEmpilhado(() => setIsMobileMenuOpen(false), isMobileMenuOpen && !isAvatarMenuOpen);
  useEffect(() => {
    if (isDesktop) return;
    if (isMobileMenuOpen) {
      abriuDrawer.current = document.activeElement as HTMLElement | null;
      fecharDrawerRef.current?.focus();
    } else if (abriuDrawer.current) {
      if (document.activeElement === document.body || !document.activeElement) abriuDrawer.current.focus?.();
      abriuDrawer.current = null;
    }
  }, [isMobileMenuOpen, isDesktop]);

  const alternarRecolhida = () => {
    setRecolhida(prev => {
      const proximo = !prev;
      try { localStorage.setItem(CHAVE_RECOLHIDA, proximo ? '1' : '0'); } catch { /* sem localStorage */ }
      return proximo;
    });
  };

  // Menu plano agrupado por tarefa (auditoria v2, N1–N3): o grupo é só um rótulo de seção,
  // toda linha é um link direto — sem accordion e, no trilho recolhido, sem reexpandir a sidebar.
  const renderGrupo = (cat: NavCategory, variante: 'desktop' | 'drawer', primeiro: boolean) => {
    const rail = variante === 'desktop' && trilho;
    return (
      <div key={cat.id} role="group" aria-labelledby={`grupo-${variante}-${cat.id}`}>
        {rail ? (
          !primeiro && <div className="mx-4 my-2 border-t border-white/10" aria-hidden="true" />
        ) : (
          <p id={`grupo-${variante}-${cat.id}`} className="px-5 pt-4 pb-1 text-xs font-bold uppercase tracking-[0.16em] text-white/60">{cat.label}</p>
        )}
        {rail && <span id={`grupo-${variante}-${cat.id}`} className="sr-only">{cat.label}</span>}
        {cat.subitems.map(sub => {
          const ativo = currentView === sub.id;
          // "Add à Tela de Início" não é página: abre o diálogo de instalação aqui mesmo (App.tsx).
          if (sub.id === 'instalar-app') {
            return (
              <button
                key={sub.id} type="button" title={sub.label} aria-label={rail ? sub.label : undefined}
                onClick={() => { setIsMobileMenuOpen(false); nav?.abrirInstalacaoApp(); }}
                className={`relative w-full flex items-center ${variante === 'drawer' ? 'h-11' : 'h-10'} px-5 transition-colors whitespace-nowrap text-white/80 hover:bg-white/10 hover:text-white font-semibold`}
              >
                <span className="material-symbols-outlined text-[24px] shrink-0" aria-hidden="true">{sub.icon}</span>
                {!rail && <span className="ml-3 text-sm truncate">{sub.label}</span>}
              </button>
            );
          }
          return (
            <Link
              key={sub.id}
              to={pathForView(sub.id)}
              title={sub.label}
              aria-label={rail ? sub.label : undefined}
              aria-current={ativo ? 'page' : undefined}
              className={`relative w-full flex items-center ${variante === 'drawer' ? 'h-11' : 'h-10'} px-5 transition-colors whitespace-nowrap ${
                ativo ? 'bg-white/10 text-white font-bold' : 'text-white/80 hover:bg-white/10 hover:text-white font-semibold'
              }`}
            >
              {ativo && <span className="absolute left-0 top-1/2 -translate-y-1/2 h-6 w-1 bg-gold rounded-r-full" aria-hidden="true" />}
              <span className="material-symbols-outlined text-[24px] shrink-0" aria-hidden="true">{sub.icon}</span>
              {!rail && <span className="ml-3 text-sm truncate">{sub.label}</span>}
              {sub.badge ? (
                <span className={`bg-wine text-white text-xs font-bold rounded-full min-w-5 h-5 px-1 flex items-center justify-center shrink-0 ${rail ? 'absolute top-1 right-2' : 'ml-auto'}`}>{sub.badge}</span>
              ) : null}
            </Link>
          );
        })}
      </div>
    );
  };

  // Links do topo, acima dos grupos: Início e, logo abaixo, o Painel (auditoria v3, 7a — "como estamos
  // no período"). No celular, o Painel só aparece aqui no Menu (não ocupa espaço da barra inferior).
  const painelDef = PAGE_DEFS.find(p => p.id === ('painel' as NavItem));
  const mostrarPainel = !!painelDef && canAccessPage('painel', authUser?.perfil);
  const renderLinkTopo = (variante: 'desktop' | 'drawer', item: { id: NavItem; to: string; label: string; icon: string }) => {
    const rail = variante === 'desktop' && trilho;
    const ativo = currentView === item.id;
    return (
      <Link
        key={item.id}
        to={item.to}
        title={item.label}
        aria-label={rail ? item.label : undefined}
        aria-current={ativo ? 'page' : undefined}
        className={`relative w-full flex items-center ${variante === 'drawer' ? 'h-11' : 'h-10'} px-5 transition-colors whitespace-nowrap ${
          ativo ? 'bg-white/10 text-white font-bold' : 'text-white/80 hover:bg-white/10 hover:text-white font-semibold'
        }`}
      >
        {ativo && <span className="absolute left-0 top-1/2 -translate-y-1/2 h-6 w-1 bg-gold rounded-r-full" aria-hidden="true" />}
        <span className="material-symbols-outlined text-[24px] shrink-0" aria-hidden="true">{item.icon}</span>
        {!rail && <span className="ml-3 text-sm truncate">{item.label}</span>}
      </Link>
    );
  };
  const renderInicio = (variante: 'desktop' | 'drawer') => (
    <>
      {renderLinkTopo(variante, { id: 'home', to: '/', label: 'Início', icon: 'home' })}
      {mostrarPainel && renderLinkTopo(variante, { id: 'painel' as NavItem, to: '/painel', label: painelDef!.label, icon: painelDef!.icon || 'monitoring' })}
    </>
  );

  const Marca: React.FC<{ rail?: boolean }> = ({ rail = false }) => (
    <Link to="/" title="Página inicial" className="flex flex-col items-center justify-center gap-1.5 py-4 shrink-0 border-b border-white/10">
      <span className="w-9 h-9 bg-white rounded-lg p-1 flex items-center justify-center shrink-0">
        <img src={iconeJrs} alt="JRS/HNRe" className="h-full w-full object-contain" />
      </span>
      {!rail && <span className="text-xs font-bold tracking-[0.16em] uppercase text-white whitespace-nowrap">JRS/HNRe</span>}
    </Link>
  );

  return (
    <>
      {/* DESKTOP: fixa (240) ou trilho (64). Recolhida, o painel se abre sobre o conteúdo
          enquanto o mouse/foco estiver nela — o <aside> mantém a largura do trilho, de modo
          que nada à direita se desloque. */}
      <aside
        aria-label="Menu principal"
        onMouseEnter={() => recolhida && setEspiando(true)}
        onMouseLeave={() => setEspiando(false)}
        onFocus={() => recolhida && setEspiando(true)}
        onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setEspiando(false); }}
        // Aberta por cima do conteúdo, sobe acima da topbar (z-dropdown) para não ficar recortada.
        className={`hidden md:block shrink-0 h-full relative transition-[width] duration-200 ${recolhida && !trilho ? 'z-dropdown' : 'z-topbar'} ${recolhida ? 'w-16' : 'w-60'}`}
      >
        <div
          className={`absolute inset-y-0 left-0 flex flex-col h-full bg-navy text-white transition-[width] duration-200 ${trilho ? 'w-16' : 'w-60'} ${
            recolhida && !trilho ? 'shadow-2xl' : ''
          }`}
        >
          <Marca rail={trilho} />
          <nav className="flex-1 overflow-y-auto overflow-x-hidden py-3">
            {renderInicio('desktop')}
            {categories.map((cat, i) => renderGrupo(cat, 'desktop', i === 0))}
          </nav>
          <button
            type="button"
            onClick={alternarRecolhida}
            aria-pressed={!recolhida}
            aria-label={recolhida ? 'Manter o menu aberto' : 'Recolher menu'}
            title={recolhida ? 'Manter o menu aberto' : 'Recolher menu (abre ao passar o mouse)'}
            className="shrink-0 h-12 px-5 flex items-center gap-3 border-t border-white/10 text-white/80 hover:text-white hover:bg-white/10 transition-colors"
          >
            <span className="material-symbols-outlined text-[24px] shrink-0" aria-hidden="true">{recolhida ? 'left_panel_open' : 'left_panel_close'}</span>
            {!trilho && <span className="text-sm font-semibold truncate">{recolhida ? 'Manter aberto' : 'Recolher menu'}</span>}
          </button>
        </div>
      </aside>

      {/* MOBILE: overlay + drawer aberto pelo botão da topbar. */}
      {isMobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-drawer bg-navy/60 backdrop-blur-sm animate-fade-in" onClick={() => setIsMobileMenuOpen(false)} />
      )}
      <aside
        id={ID_DRAWER_MENU}
        aria-label="Menu principal"
        // Fechado: fora da tela e fora da ordem de foco.
        inert={!isMobileMenuOpen}
        className={`md:hidden fixed top-0 left-0 h-full w-[min(280px,calc(100vw-56px))] pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] bg-navy text-white z-drawer shadow-2xl transform transition-transform duration-300 ease-in-out flex flex-col ${
          isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="relative flex items-center justify-center border-b border-white/10 shrink-0">
          <Marca />
          <button
            type="button"
            ref={fecharDrawerRef}
            onClick={() => setIsMobileMenuOpen(false)}
            className="absolute right-2 top-1/2 -translate-y-1/2 w-11 h-11 flex items-center justify-center text-white/80 hover:text-white transition-colors"
            aria-label="Fechar menu"
          >
            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">close</span>
          </button>
        </div>
        <div className="shrink-0 px-3 pt-3">
          <GlobalSearch variante="menu" aoEscolher={() => setIsMobileMenuOpen(false)} />
        </div>
        <nav className="flex-1 overflow-y-auto overflow-x-hidden py-3">
          {renderInicio('drawer')}
          {categories.map((cat, i) => renderGrupo(cat, 'drawer', i === 0))}
        </nav>
        <div className="relative shrink-0">
          {isAvatarMenuOpen && (
            <>
              <div className="fixed inset-0 z-dropdown" onClick={() => setIsAvatarMenuOpen(false)} />
              <div className="absolute left-3 right-3 bottom-full mb-2 z-dropdown">
                <UserDropdownContent
                  authUser={authUser}
                  onPerfilClick={() => { setIsAvatarMenuOpen(false); setCurrentView('perfil'); }}
                  onLogoutClick={() => { setIsAvatarMenuOpen(false); handleLogout(); }}
                  naoLidas={nav?.notificacoesNaoLidas}
                  onNotificacoesClick={nav?.abrirNotificacoes}
                  perfilReal={nav?.perfilReal}
                  verComo={nav?.verComo}
                  onVerComo={perfil => { setIsAvatarMenuOpen(false); nav?.setVerComo(perfil); }}
                />
              </div>
            </>
          )}
          <button
            type="button"
            onClick={() => setIsAvatarMenuOpen(!isAvatarMenuOpen)}
            className="w-full border-t border-white/10 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-center justify-end gap-3 text-right hover:bg-white/5 transition-colors"
          >
            <span className="min-w-0 flex flex-col items-end leading-tight">
              <span className="text-sm font-bold text-white truncate max-w-[170px]">{authUser?.usuario || 'Usuário'}</span>
              <span className={`text-xs truncate max-w-[170px] ${nav?.verComo ? 'font-bold text-gold' : 'font-medium text-white/70'}`}>{nav?.verComo ? `Vendo como ${PERFIL_LABELS[nav.verComo] || nav.verComo}` : (authUser?.cargo || ' ')}</span>
            </span>
            <Avatar nome={authUser?.nome} imageProfile={authUser?.imageProfile} size={36} badge={(nav?.notificacoesNaoLidas || 0) + (chatNaoLidas || 0)} />
          </button>
        </div>
      </aside>
    </>
  );
};
