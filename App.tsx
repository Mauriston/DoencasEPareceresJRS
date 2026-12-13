// Ficheiro: App.tsx
import { iniciarModelosMSG } from './services/modelosMinutaMSG';
import React, { useState, useEffect, useReducer, useRef, useMemo, lazy, Suspense } from 'react';
import { Navigate, useLocation, useNavigate, useNavigationType, useRoutes } from 'react-router-dom';
import { Login } from './components/Login';
import { Home } from './components/Home';
import { Sidebar } from './components/shell/Sidebar';
import { LaunchScreen, useAberturaConcluida } from './components/shell/LaunchScreen';
import { BannerAniversariantes } from './components/shell/BannerAniversariantes';
import { ChatProvider } from './components/chat/ChatContext';
import { BannerChat } from './components/chat/BannerChat';
import { Topbar } from './components/shell/Topbar';
import { BarraInferior } from './components/shell/BarraInferior';
import { TituloPaginaProvider } from './components/shell/TituloPagina';
import { BreadcrumbProvider } from './context/BreadcrumbContext';
import { ALIASES, FICHA_PATH, ROUTES, destinoDoAlias, pathForView, viewForPath } from './config/routes';
import { Dialog } from './components/ui/Dialog';
import { Button } from './components/ui/Button';
import { EmptyState } from './components/ui/EmptyState';
import { Page } from './components/ui/Page';
import { SincronizadorAgendaConcursos } from './components/inspecoes/SincronizadorAgendaConcursos';
import { AccessDenied } from './components/ui/AccessDenied';
import { PAGE_DEFS } from './config/permissions';
import { NavItem } from './types';
import { NavContext, AuthUser, getPrimeiroNome } from './context/NavContext';
import { canAccessPage, canUseFeature, setPermissoesCache } from './config/permissions';
import { InstallAppTutorial } from './components/InstallAppTutorial';
import { InstallAppQrDialog } from './components/InstallAppQrDialog';
import { NotificacoesConvite } from './components/NotificacoesConvite';
import { NotificacoesPainel } from './components/NotificacoesPainel';
import { onAuthChange, logoutUsuario } from './services/firebaseAuth';
import { entrarComToken } from './services/handoff';
import {
  detectarPlataformaTutorial, isMobileDevice, isStandalone, deveExibirAvisoPwa, avisoPwaJaNestaSessao, marcarAvisoPwaNestaSessao,
  marcarTutorialConcluidoLocal, tutorialConcluidoLocal,
} from './utils/pwa';
import { getUsuarioProfile, setUsuarioPublico, updateUsuarioProfile, UsuarioRecord } from './services/firestoreUsuarios';
import { observarPermissoes, salvarPermissoesRemoto, type PermissoesArmazenadas } from './services/firestorePermissions';
import { observarPericiasMenores, statusPericia } from './services/firestorePericiasMenores';
import { definirAtorAuditoria } from './services/auditoriaIS';
import {
  desvincularAparelho, observarNotificacoes, marcarNotificacaoLida, apagarNotificacoes,
  consumirNotifDaUrl, ouvirCliquesDoPush, type NotificacaoRecord,
} from './services/notificacoesPush';
import { useIsDesktop } from './hooks/useIsDesktop';
import { useUsoDiario } from './hooks/useUsoDiario';

// Carregamento sob demanda (code splitting por rota): cada página vira um chunk próprio, baixado
// só quando a rota é aberta. Home e Login ficam no pacote principal (primeira tela).
const paginaLazy = <K extends string>(carregar: () => Promise<Record<K, React.ComponentType<any>>>, nome: K) =>
  lazy(() => carregar().then(m => ({ default: m[nome] })));
const Perfil = paginaLazy(() => import('./components/Perfil'), 'Perfil');
const Ferias = paginaLazy(() => import('./components/Ferias'), 'Ferias');
const Sobre = paginaLazy(() => import('./components/Sobre'), 'Sobre');
const Feedback = paginaLazy(() => import('./components/Feedback'), 'Feedback');
const Chat = paginaLazy(() => import('./components/Chat'), 'Chat');
const DiseaseGuide = paginaLazy(() => import('./components/DiseaseGuide'), 'DiseaseGuide');
const LawReference = paginaLazy(() => import('./components/LawReference'), 'LawReference');
const DGPM406Guide = paginaLazy(() => import('./components/DGPM406Guide'), 'DGPM406Guide');
const ProtocolosGuide = paginaLazy(() => import('./components/ProtocolosGuide'), 'ProtocolosGuide');
const OrdemInternaGuide = paginaLazy(() => import('./components/OrdemInternaGuide'), 'OrdemInternaGuide');
const BizusOrtopGuide = paginaLazy(() => import('./components/BizusOrtopGuide'), 'BizusOrtopGuide');
const ConcursosGuide = paginaLazy(() => import('./components/ConcursosGuide'), 'ConcursosGuide');
const ConcursosJRS = paginaLazy(() => import('./components/ConcursosJRS'), 'ConcursosJRS');
const ExamesGuide = paginaLazy(() => import('./components/ExamesGuide'), 'ExamesGuide');
const Apresentacoes = paginaLazy(() => import('./components/Apresentacoes'), 'Apresentacoes');
const Pareceres = paginaLazy(() => import('./components/Pareceres'), 'Pareceres');
const Videos = paginaLazy(() => import('./components/Videos'), 'Videos');
const PericiaMenor = paginaLazy(() => import('./components/PericiaMenor'), 'PericiaMenor');
const EscalaSpa = paginaLazy(() => import('./components/EscalaSpa'), 'EscalaSpa');
const Mensagens = paginaLazy(() => import('./components/Mensagens'), 'Mensagens');
const Administracao = paginaLazy(() => import('./components/administracao/Administracao'), 'Administracao');
const Militares = paginaLazy(() => import('./components/Militares'), 'Militares');
// Ficha do inspecionado: o acesso é por seção (permissões checadas na própria página).
const FichaInspecionado = paginaLazy(() => import('./components/ficha/FichaInspecionado'), 'FichaInspecionado');
const Inspecoes = paginaLazy(() => import('./components/Inspecoes'), 'Inspecoes');
const Painel = paginaLazy(() => import('./components/painel/Painel'), 'Painel');

/** Redireciona um alias de config/routes.ts para a rota canônica (replace, sem entrar no histórico). */
const RedirecionarAlias: React.FC = () => {
  const { pathname, search } = useLocation();
  // A query do endereço antigo (ex.: ?secao=&item=) é somada à do destino, se houver.
  const [caminho, queryDestino] = (destinoDoAlias(pathname) ?? '/').split('?');
  const query = new URLSearchParams(queryDestino);
  new URLSearchParams(search).forEach((v, k) => query.set(k, v));
  const qs = query.toString();
  return <Navigate to={`${caminho}${qs ? `?${qs}` : ''}`} replace />;
};

// Chave do antigo armazenamento (localStorage, só neste navegador) das
// permissões — mantido aqui apenas para a migração automática de uma vez
// (ver efeito abaixo): se um admin abrir o app num navegador que ainda tem
// essa configuração local e o documento compartilhado no Firestore ainda
// não existir, promove-a automaticamente em vez de descartar silenciosamente
// o que o admin já tinha configurado.
const LEGACY_PERMISSOES_STORAGE_KEY = 'jrs_permissoes_config';
const lerPermissoesLegadoLocalStorage = (): PermissoesArmazenadas | null => {
  try {
    const raw = localStorage.getItem(LEGACY_PERMISSOES_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return { pages: parsed.pages || {}, features: parsed.features || {} };
  } catch {
    return null;
  }
};

const buildAuthUser = (profile: UsuarioRecord): AuthUser => ({
  uid: profile.id,
  usuario: profile.usuario,
  nome: profile.nome,
  perfil: profile.perfil,
  postoGraduacao: profile.postoGraduacao,
  cargo: profile.cargo,
  nip: profile.nip,
  crmPe: profile.crmPe,
  rqe: profile.rqe,
  email: profile.email,
  gmail: profile.gmail,
  celular: profile.celular,
  imageProfile: profile.imageProfile,
  senhaTemporaria: !!profile.senhaTemporaria,
  pwaTutorialConcluido: !!profile.pwaTutorialConcluido,
  pwaAvisoExibicoes: Number(profile.pwaAvisoExibicoes) || 0,
  aparencia: profile.aparencia,
});

// Quem abriu o app tocando num push chega com ?notif=<id>: lido (e removido da
// URL) já no carregamento, para marcar a notificação como lida após o login.
const NOTIF_ABERTA_PELO_PUSH = consumirNotifDaUrl();

interface AppProps {
  /** Token do login por QR code (#h=…), lido em index.tsx ANTES de o roteador ler o hash. */
  handoffToken?: string | null;
}

const App: React.FC<AppProps> = ({ handoffToken = null }) => {
  // A página atual vem da URL (HashRouter); `currentView` continua sendo o
  // identificador usado pelas permissões, pela sidebar e pela Home.
  const location = useLocation();
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const currentView: NavItem = viewForPath(location.pathname) ?? 'home';
  const [periciaMenorVigentes, setPericiaMenorVigentes] = useState(0);
  const [authUserReal, setAuthUser] = useState<AuthUser | null>(null);
  // "Ver como" (só Admin): troca a visualização do app para outro perfil, sem alterar o perfil de fato.
  const [verComo, setVerComoState] = useState<string | null>(() => {
    try { return sessionStorage.getItem('jrs_ver_como'); } catch { return null; }
  });
  const setVerComo = (perfil: string | null) => {
    setVerComoState(perfil);
    try { if (perfil) sessionStorage.setItem('jrs_ver_como', perfil); else sessionStorage.removeItem('jrs_ver_como'); } catch { /* sem sessionStorage */ }
  };
  const authUser = useMemo<AuthUser | null>(
    () => (authUserReal && authUserReal.perfil === 'admin' && verComo ? { ...authUserReal, perfil: verComo } : authUserReal),
    [authUserReal, verComo],
  );
  const aberturaConcluida = useAberturaConcluida();
  const [authLoading, setAuthLoading] = useState(true);
  const [permissoesLoading, setPermissoesLoading] = useState(true);
  const [senhaAlertDismissed, setSenhaAlertDismissed] = useState(false);
  const [pwaDialogAberto, setPwaDialogAberto] = useState(false);
  // Login vindo do QR code do desktop (#h=<custom token>): o token é lido e
  // removido da barra de endereço em index.tsx; enquanto a troca por sessão
  // acontece, mantemos a tela de carregamento em vez de piscar o Login.
  const [handoffPendente, setHandoffPendente] = useState(!!handoffToken);
  const mainRef = useRef<HTMLElement>(null);
  const sentinelaRef = useRef<HTMLDivElement>(null);
  const [rolou, setRolou] = useState(false);
  // null enquanto ainda não verificamos; depois, true/false conforme já
  // existe (ou não) um resultado salvo para este usuário.
  const isDesktop = useIsDesktop();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  // Estado do menu do usuário (avatar) compartilhado entre o Header (que o
  // renderiza) e o item de rodapé do drawer mobile do Sidebar (que também
  // precisa abri-lo).
  const [isAvatarMenuOpen, setIsAvatarMenuOpen] = useState(false);
  // A matriz de permissões (config/permissoes no Firestore) é compartilhada
  // entre todos os usuários/dispositivos — o listener fica aberto durante
  // toda a sessão para refletir em tempo real uma alteração feita por um
  // admin em outro lugar. Como canAccessPage/canUseFeature continuam
  // síncronos (lêem um cache em memória), forçamos um novo render do app
  // a cada atualização para que as páginas já montadas releiam o cache.
  const [, forcarRerenderPermissoes] = useReducer(x => x + 1, 0);

  // Ator do log de auditoria das IS (ver services/auditoriaIS.ts).
  useEffect(() => {
    definirAtorAuditoria(authUser ? { uid: authUser.uid, usuario: authUser.usuario, nome: authUser.nome } : null);
  }, [authUser?.uid]);

  // Modelos das Minutas MSG (Administração › Modelos de Minuta MSG): ativos para as minutas geradas neste aparelho.
  useEffect(() => (authUserReal ? iniciarModelosMSG() : undefined), [authUserReal?.uid]);

  // Histórico de notificações do usuário (badge do avatar e lista do menu).
  const [notificacoes, setNotificacoes] = useState<NotificacaoRecord[]>([]);
  const [notificacoesAbertas, setNotificacoesAbertas] = useState(false);
  // Todos os perfis recebem notificações, mas só das ações que o próprio perfil
  // pode executar (o servidor filtra pela matriz de permissões — ver
  // config/notificacoesAcoes.ts). Ex.: user_medicos_geral só ouve da Perícia Menor.
  useEffect(() => {
    if (!authUserReal) { setNotificacoes([]); return; }
    return observarNotificacoes(authUserReal.uid, setNotificacoes);
  }, [authUserReal?.uid]);
  useEffect(() => {
    if (authUserReal && NOTIF_ABERTA_PELO_PUSH) void marcarNotificacaoLida(authUserReal.uid, NOTIF_ABERTA_PELO_PUSH);
  }, [authUserReal?.uid]);
  // Push tocado com o app já aberto: o service worker foca a janela e manda a rota.
  useEffect(() => ouvirCliquesDoPush((rota, notifId) => {
    if (authUserReal && notifId) void marcarNotificacaoLida(authUserReal.uid, notifId);
    if (rota.startsWith('/')) navigate(rota);
  }), [authUserReal?.uid, navigate]);
  const notificacoesNaoLidas = notificacoes.filter(n => !n.lida).length;

  // Aviso da triagem para o MPI: nos 3 primeiros acessos (por aparelho) ao app.
  const [avisoTriagem, setAvisoTriagem] = useState(false);
  useEffect(() => {
    if (!authUser || authUser.perfil !== 'user_medicos_mpi') { setAvisoTriagem(false); return; }
    const chave = `jrs_aviso_triagem_${authUser.uid}`;
    let vistos = 0;
    try { vistos = Number(localStorage.getItem(chave) || 0); } catch { /* sem localStorage */ }
    if (vistos >= 3) return;
    try { localStorage.setItem(chave, String(vistos + 1)); } catch { /* sem localStorage */ }
    setAvisoTriagem(true);
  }, [authUser?.uid, authUser?.perfil]);

  useEffect(() => {
    if (!authUser) {
      // Sem usuário autenticado as regras do Firestore negam a leitura do
      // documento — não há por que assinar nem bloquear a tela de login.
      setPermissoesCache(null);
      setPermissoesLoading(false);
      return;
    }
    setPermissoesLoading(true);
    const unsubscribe = observarPermissoes(dados => {
      if (dados === null && authUserReal?.perfil === 'admin') {
        const legado = lerPermissoesLegadoLocalStorage();
        if (legado) {
          // Doc remoto ainda não existe: promove a configuração que este
          // admin já tinha localmente em vez de perdê-la. O próprio
          // onSnapshot dispara de novo com os dados reais em seguida.
          salvarPermissoesRemoto(legado).catch(() => {});
          return;
        }
      }
      setPermissoesCache(dados);
      setPermissoesLoading(false);
      forcarRerenderPermissoes();
    });
    return unsubscribe;
  }, [authUser?.uid]);

  useEffect(() => {
    if (!handoffToken) return;
    entrarComToken(handoffToken)
      .catch(() => {}) // token inválido/expirado: segue para o login normal
      .finally(() => setHandoffPendente(false));
  }, [handoffToken]);

  // Diálogo "adicionar à tela de início": abre sozinho nos 3 primeiros acessos de cada usuário (todos os perfis),
  // uma vez por sessão do navegador e depois dos avisos que bloqueiam (senha temporária, triagem). O contador
  // fica no perfil (pwaAvisoExibicoes), então vale em qualquer aparelho; quem já concluiu o tutorial ou já disse
  // que instalou não o vê mais. Menu › Ajuda › "Add à Tela de Início" abre sempre, sem contar.
  useEffect(() => {
    const u = authUserReal;
    if (!u || (u.senhaTemporaria && !senhaAlertDismissed) || avisoTriagem) return;
    if (!deveExibirAvisoPwa({
      exibicoes: u.pwaAvisoExibicoes, concluido: u.pwaTutorialConcluido || tutorialConcluidoLocal(),
      standalone: isStandalone(), jaNestaSessao: avisoPwaJaNestaSessao(u.uid),
    })) return;
    marcarAvisoPwaNestaSessao(u.uid);
    const exibicoes = (u.pwaAvisoExibicoes || 0) + 1;
    setAuthUser(prev => (prev ? { ...prev, pwaAvisoExibicoes: exibicoes } : prev));
    updateUsuarioProfile(u.uid, { pwaAvisoExibicoes: exibicoes }).catch(() => {});
    setPwaDialogAberto(true);
  }, [authUserReal?.uid, authUserReal?.senhaTemporaria, senhaAlertDismissed, avisoTriagem]); // eslint-disable-line react-hooks/exhaustive-deps

  // Menu › Ajuda › "Add à Tela de Início" (rota /instalar-app): abre o diálogo na hora, mesmo depois das 3
  // exibições, e volta para a Início (o menu lateral abre o diálogo sem sair da página — Sidebar.tsx).
  useEffect(() => {
    if (currentView !== 'instalar-app' || !authUser) return;
    setPwaDialogAberto(true);
    navigate(pathForView('home'), { replace: true });
  }, [currentView, authUser?.uid]); // eslint-disable-line react-hooks/exhaustive-deps

  // Já abriu pelo ícone da tela inicial: não há mais o que ensinar.
  useEffect(() => {
    if (authUser && !authUser.pwaTutorialConcluido && isStandalone()) concluirTutorialPwa();
  }, [authUser?.uid]);

  useEffect(() => {
    const unsubscribe = onAuthChange(async (firebaseUser) => {
      if (!firebaseUser) {
        setAuthUser(null);
        setAuthLoading(false);
        return;
      }
      try {
        const profile = await getUsuarioProfile(firebaseUser.uid);
        if (!profile || !profile.ativo) {
          await logoutUsuario();
          setAuthUser(null);
          return;
        }
        setAuthUser(buildAuthUser(profile));
        setSenhaAlertDismissed(false);
        setPwaDialogAberto(false);
        // (Sem navegar para a Home aqui: com URL por tela, recarregar a página ou
        // abrir um link direto precisa manter a tela — o logout já volta ao início.)
        // Auto-cura do espelho público (menu suspenso de login): garante que
        // este usuário sempre apareça na lista, mesmo se o registro em
        // "usuarios_publicos" nunca tiver sido criado/estiver desatualizado.
        setUsuarioPublico(profile.id, { usuario: profile.usuario, ativo: profile.ativo }).catch(() => {});
      } catch {
        await logoutUsuario();
        setAuthUser(null);
      } finally {
        setAuthLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authUser || authUser.perfil === 'user_secretaria') return;
    return observarPericiasMenores(
      lista => setPericiaMenorVigentes(lista.filter(p => statusPericia(p) === 'vigente').length),
      () => {},
    );
  }, [authUser]);

  // Tutorial do ícone na tela inicial concluído (ou "já instalei"): grava
  // neste aparelho e no perfil (vale para o desktop também). A gravação no
  // perfil é best-effort — o localStorage já garante este aparelho.
  const concluirTutorialPwa = () => {
    marcarTutorialConcluidoLocal();
    if (!authUser) return;
    setAuthUser(prev => (prev ? { ...prev, pwaTutorialConcluido: true } : prev));
    updateUsuarioProfile(authUser.uid, { pwaTutorialConcluido: true }).catch(() => {});
  };

  const handleLogout = async () => {
    setVerComo(null);
    // Ainda logado: as regras só deixam o dono apagar o token deste aparelho.
    await Promise.race([desvincularAparelho(), new Promise(r => setTimeout(r, 3000))]);
    logoutUsuario();
    navigate('/', { replace: true });
  };

  const updateAuthUser = (patch: Partial<AuthUser>) => {
    setAuthUser(prev => (prev ? { ...prev, ...patch } : prev));
  };

  const setCurrentView = (view: NavItem) => {
    navigate(pathForView(view));
  };

  // O drawer mobile fecha a cada navegação; a nova página volta ao topo e
  // recebe o foco (leitores de tela e teclado começam no conteúdo).
  useEffect(() => {
    setIsMobileMenuOpen(false);
    setIsAvatarMenuOpen(false);
    // POP (botão voltar/avançar) preserva a rolagem natural do navegador não — mas aqui o
    // container de rolagem é único e simples: sempre começa no topo.
    mainRef.current?.scrollTo({ top: 0 });
    if (navigationType !== 'POP') mainRef.current?.focus({ preventScroll: true });
  }, [location.pathname]);

  // Medição de uso do app (uso_diario, só contagens; seção Uso do app do Painel): todas as páginas, inclusive a Início.
  useUsoDiario(authUser?.uid, currentView);

  // F31: a topbar ganha sombra quando o conteúdo rola por baixo dela
  // (o container que rola é o <main>, não a janela).
  useEffect(() => {
    const main = mainRef.current;
    const sentinela = sentinelaRef.current;
    if (!main || !sentinela) return;
    const obs = new IntersectionObserver(([entrada]) => setRolou(!entrada.isIntersecting), { root: main, threshold: 0 });
    obs.observe(sentinela);
    return () => obs.disconnect();
  }, [authUser?.uid, permissoesLoading, authLoading, handoffPendente]);

  const can = (pageId: string) => canAccessPage(pageId, authUser?.perfil);
  const paginaLabel = (pageId: string) => PAGE_DEFS.find(p => p.id === pageId)?.label;

  // As permissões continuam sendo checadas página a página (can) — a URL só
  // escolhe a página; sem permissão, o estado explícito de acesso negado.
  const renderView = (view: NavItem) => {
    switch (view) {
      case 'home': return <Home />;
      case 'perfil': return <Perfil />;
      case 'guide': return can('guide') ? <DiseaseGuide /> : <AccessDenied pagina={paginaLabel('guide')} />;
      case 'laws': return can('laws') ? <LawReference podeCadastrar={authUser?.perfil === 'admin'} /> : <AccessDenied pagina={paginaLabel('laws')} />;
      case 'dgpm406': return can('dgpm406') ? <DGPM406Guide /> : <AccessDenied pagina={paginaLabel('dgpm406')} />;
      case 'ordem-interna': return can('ordem-interna') ? <OrdemInternaGuide /> : <AccessDenied pagina={paginaLabel('ordem-interna')} />;
      case 'protocolos': return can('protocolos') ? <ProtocolosGuide /> : <AccessDenied pagina={paginaLabel('protocolos')} />;
      case 'bizus': return can('bizus') ? <BizusOrtopGuide /> : <AccessDenied pagina={paginaLabel('bizus')} />;
      case 'concursos': return can('concursos') ? <ConcursosGuide /> : <AccessDenied pagina={paginaLabel('concursos')} />;
      case 'exames': return can('exames') ? <ExamesGuide /> : <AccessDenied pagina={paginaLabel('exames')} />;

      // PÁGINAS RESTRITAS POR PERFIL (config/permissions.ts, editável em Usuários)
      case 'pareceres': return can('pareceres') ? <Pareceres /> : <AccessDenied pagina={paginaLabel('pareceres')} />;
      case 'concursosJRS': return can('concursosJRS') ? <ConcursosJRS /> : <AccessDenied pagina={paginaLabel('concursosJRS')} />;
      case 'pericia-menor': return can('pericia-menor') ? <PericiaMenor /> : <AccessDenied pagina={paginaLabel('pericia-menor')} />;
      case 'escala': return can('escala') ? <EscalaSpa /> : <AccessDenied pagina={paginaLabel('escala')} />;
      case 'mensagens': return can('mensagens') ? <Mensagens /> : <AccessDenied pagina={paginaLabel('mensagens')} />;
      case 'apresentacoes': return can('apresentacoes') ? <Apresentacoes /> : <AccessDenied pagina={paginaLabel('apresentacoes')} />;
      case 'videos': return can('videos') ? <Videos /> : <AccessDenied pagina={paginaLabel('videos')} />;

      case 'inspecoes': return can('inspecoes') ? <Inspecoes /> : <AccessDenied pagina={paginaLabel('inspecoes')} />;
      case 'militares': return can('militares') ? <Militares /> : <AccessDenied pagina={paginaLabel('militares')} />;

      // Administração (/administracao/{secao}: usuários, perfis, e-mails, agenda, integrações, registro): só o Admin.
      case 'usuarios': return authUser?.perfil === 'admin' ? <Administracao /> : <AccessDenied pagina="Administração" />;
      // Sem rota própria desde a Administração (/configuracoes é alias de /administracao/emails).
      case 'configuracoes': return authUser?.perfil === 'admin' ? <Administracao /> : <AccessDenied pagina="Administração" />;
      // Férias e afastamentos: usuários da JRS (Admin, médicos JRS/MPI e Secretaria); só o Admin altera.
      case 'ferias': return canAccessPage('ferias', authUser?.perfil) ? <Ferias /> : <AccessDenied pagina="Férias" />;
      case 'sobre': return canAccessPage('sobre', authUser?.perfil) ? <Sobre /> : <AccessDenied pagina="Sobre o app" />;
      case 'chat': return <Chat />;
      case 'feedback': return canAccessPage('feedback', authUser?.perfil) ? <Feedback /> : <AccessDenied pagina="Feedback" />;
      case 'painel': return can('painel') ? <Painel /> : <AccessDenied pagina={paginaLabel('painel')} />;

      default: return <Home />;
    }
  };

  // Hook antes de qualquer retorno antecipado (ordem de hooks estável).
  const rotas = useRoutes([
    ...ROUTES.map(r => ({ path: r.path, element: r.path === FICHA_PATH ? <FichaInspecionado /> : renderView(r.view) })),
    // Aliases estáveis (/doencas, /estudo…) redirecionam para a rota canônica.
    ...ALIASES.flatMap(a => [a.de, `${a.de}/*`]).map(path => ({ path, element: <RedirecionarAlias /> })),
    {
      path: '*',
      element: (
        <Page title="Página não encontrada" size="form">
          <EmptyState icon="travel_explore" title="Esse endereço não existe" description="A página pode ter sido movida. Volte à Página inicial ou use a busca no topo." action={<Button icon="home" onClick={() => navigate('/')}>Ir para a Página inicial</Button>} />
        </Page>
      ),
    },
  ]);

  if (authLoading || handoffPendente || !aberturaConcluida) {
    return <LaunchScreen />;
  }

  if (!authUser) {
    return <Login />;
  }

  if (permissoesLoading) {
    return <LaunchScreen />;
  }

  const mostrarAlertaSenha = !!authUser.senhaTemporaria && currentView !== 'perfil' && !senhaAlertDismissed;
  // Fila de avisos pós-login (auditoria v2, L4): só a senha temporária é diálogo. A instalação
  // do app vira aviso não bloqueantes na Início; o
  // tutorial (celular) ou o QR code (desktop) só abre quando o usuário pede.
  const pwaPendente =
    !authUser.pwaTutorialConcluido &&
    !tutorialConcluidoLocal() &&
    !isStandalone();
  const mostrarTutorialPwa = pwaDialogAberto && isMobileDevice();
  const mostrarQrPwa = pwaDialogAberto && !isMobileDevice();

  return (
    <NavContext.Provider
      value={{
        currentView,
        setCurrentView,
        navigate: (to, opcoes) => navigate(to, opcoes),
        authUser,
        avisos: { pwaPendente },
        abrirInstalacaoApp: () => setPwaDialogAberto(true),
        notificacoesNaoLidas,
        abrirNotificacoes: () => { setIsAvatarMenuOpen(false); setIsMobileMenuOpen(false); setNotificacoesAbertas(true); },
        perfilReal: authUserReal?.perfil,
        verComo: authUserReal?.perfil === 'admin' ? verComo : null,
        setVerComo,
        updateAuthUser,
        handleLogout,
        periciaMenorVigentes,
        isMobileMenuOpen,
        setIsMobileMenuOpen,
        isAvatarMenuOpen,
        setIsAvatarMenuOpen,
      }}
    >
      {/* Mantém o Google Agenda em dia com os dias de concurso, em qualquer página (a de Inspeções faz a sua própria). */}
      <SincronizadorAgendaConcursos ativo={canAccessPage('inspecoes', authUser.perfil) && canUseFeature('inspecoes.agendar', authUser.perfil) && currentView !== 'inspecoes'} />
      <ChatProvider authUser={authUser}>
      <BreadcrumbProvider>
      <TituloPaginaProvider>
      <div className="fixed inset-0 flex bg-canvas text-ink overflow-hidden antialiased">
        <button
          type="button"
          onClick={() => mainRef.current?.focus()}
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[300] focus:bg-navy focus:text-white focus:px-4 focus:py-2 focus:rounded-lg"
        >
          Pular para o conteúdo
        </button>
        <Sidebar />
        <div className="flex-1 flex flex-col h-full min-w-0">
          <Topbar rolou={rolou} />
          {/* Único container de rolagem do app: as telas só crescem; toolbars e
              cabeçalhos de tabela usam `sticky` dentro dele. */}
          {/* Banners flutuantes (aniversariantes do dia e novas mensagens do Chat), por cima do conteúdo (não rolam com ele). */}
          <div className="relative flex-1 min-h-0 flex flex-col">
          <div className="absolute inset-x-0 top-0 z-dropdown px-3 pt-3 md:px-6 flex flex-col items-center gap-2 pointer-events-none" aria-live="polite">
            <BannerAniversariantes authUser={authUser} />
            <BannerChat uid={authUser.uid} />
          </div>
          <main id="conteudo" ref={mainRef} tabIndex={-1} className="flex-1 min-h-0 overflow-y-auto focus:outline-none">
            <div ref={sentinelaRef} className="h-px -mb-px" aria-hidden="true" />
            {/* Única transição de troca de tela (CSS, 150 ms); Page e as telas não repetem o fade. */}
            {/* Folga embaixo no celular (barra inferior, 4e): calc(78px + área segura), publicada pela BarraInferior. */}
            <div key={currentView} className="flex flex-col min-h-full w-full animate-fade-in pb-[var(--tabbar-folga,0px)] md:pb-0">
              <Suspense fallback={<div className="flex flex-1 items-center justify-center py-24" role="status" aria-label="Carregando a página"><div className="w-8 h-8 border-2 border-navy/20 border-t-navy rounded-full animate-spin" /></div>}>
                {rotas}
              </Suspense>
            </div>
          </main>
          </div>
        </div>
        {/* Celular: destinos do perfil + Menu, oculta ao rolar (mesmo contêiner do `rolou`). */}
        <BarraInferior alvo={mainRef} />
      </div>
      </TituloPaginaProvider>
      </BreadcrumbProvider>
      </ChatProvider>

      {mostrarAlertaSenha && (
        <Dialog
          title="Altere sua senha inicial"
          icon="warning"
          onClose={() => setSenhaAlertDismissed(true)}
          footer={(
            <>
              <Button variant="secondary" onClick={() => setSenhaAlertDismissed(true)}>Depois</Button>
              <Button onClick={() => { setSenhaAlertDismissed(true); setCurrentView('perfil'); }}>Alterar senha</Button>
            </>
          )}
        >
          <p className="text-ink-3 leading-relaxed">
            Você ainda está usando a senha temporária. Por segurança, altere sua senha de acesso.
          </p>
        </Dialog>
      )}

      {notificacoesAbertas && (
        <NotificacoesPainel
          lista={notificacoes}
          onClose={() => setNotificacoesAbertas(false)}
          onVistas={ids => { void apagarNotificacoes(authUser.uid, ids).catch(e => console.error('Falha ao apagar notificações:', e)); }}
          onAbrir={n => {
            setNotificacoesAbertas(false);
            if (n.rota && n.rota !== '/') navigate(n.rota);
          }}
        />
      )}

      <NotificacoesConvite
        key={authUser.uid}
        usuario={authUserReal?.usuario || authUser.usuario}
        aguardar={mostrarAlertaSenha || pwaDialogAberto || avisoTriagem}
        onInstalarApp={() => setPwaDialogAberto(true)}
      />

      {avisoTriagem && !mostrarAlertaSenha && (
        <Dialog
          title="Triagem dos concursos"
          icon="monitor_heart"
          onClose={() => setAvisoTriagem(false)}
          footer={<Button onClick={() => setAvisoTriagem(false)}>Entendi</Button>}
        >
          <p className="text-ink-3 leading-relaxed">
            Os dados da triagem das IS de concurso (biometria, oftalmologia e alterações na entrevista, no
            exame clínico ou nos exames) agora são lançados na tabela do concurso, pelo botão
            <strong className="text-navy"> TRIAR</strong>, ao lado do nome de cada candidato.
          </p>
        </Dialog>
      )}

      {mostrarTutorialPwa && (
        <InstallAppTutorial
          plataformaInicial={detectarPlataformaTutorial()}
          onClose={() => setPwaDialogAberto(false)}
          onComplete={() => { setPwaDialogAberto(false); concluirTutorialPwa(); }}
        />
      )}

      {mostrarQrPwa && (
        <InstallAppQrDialog
          onClose={() => setPwaDialogAberto(false)}
          onAlreadyInstalled={() => { setPwaDialogAberto(false); concluirTutorialPwa(); }}
        />
      )}

    </NavContext.Provider>
  );
};

export default App;
