// Ficheiro: config/routes.ts
// Mapa único entre as páginas do app (NavItem, usadas nas permissões por
// perfil e na navegação) e as rotas da URL. O app usa HashRouter porque é
// publicado no GitHub Pages (sem reescrita de rotas no servidor): as URLs são
// do tipo  …/DoencasEPareceresJRS/#/concursos/CPAEAM-2026.
//
// As permissões continuam sendo avaliadas por página (`canAccessPage`) no
// App.tsx — a rota só decide QUAL página abrir; o acesso negado continua
// sendo tratado pelo estado explícito de AccessDenied.
import { matchPath } from 'react-router-dom';
import type { NavItem } from '../types';

export interface RouteDef {
  view: NavItem;
  /** Padrão da rota (react-router); parâmetros opcionais carregam os subníveis. */
  path: string;
}

/** Rotas estáticas ANTES das dinâmicas que compartilham o prefixo (ex.: /concursos/indices vs /concursos/:id). */
/** Padrão da rota da Ficha do inspecionado (NIP só dígitos). */
export const FICHA_PATH = '/inspecionados/:nip';

export const ROUTES: RouteDef[] = [
  { view: 'home', path: '/' },
  { view: 'perfil', path: '/perfil' },
  // Painel: indicadores do período por seção (components/painel/; permissão de página 'painel').
  { view: 'painel', path: '/painel' },
  // Férias e afastamentos (Admin, médicos JRS/MPI e Secretaria; menu Administração).
  { view: 'ferias', path: '/ferias' },
  // Sobre o app: principais funcionalidades por área (liberada a todos por padrão; ajustável na matriz).
  { view: 'sobre', path: '/sobre' },
  // Feedback: formulário (usuários) e lista recebida (Admin) — components/Feedback.tsx.
  { view: 'feedback', path: '/feedback' },
  // Chat entre usuários (components/Chat.tsx): /chat lista as conversas; /chat/{a_b} abre a conversa. Acesso pelo menu do avatar.
  { view: 'chat', path: '/chat/:conversaId?' },
  // "Add à Tela de Início": abre o diálogo de instalação e volta para a Início (App.tsx).
  { view: 'instalar-app', path: '/instalar-app' },
  { view: 'guide', path: '/beneficios/doencas/:doencaId?/:diagnosticoIdx?' },
  { view: 'concursos', path: '/concursos/indices' },
  { view: 'exames', path: '/concursos/exames' },
  { view: 'concursosJRS', path: '/concursos/dia/:data' },
  { view: 'concursosJRS', path: '/concursos/:concursoId?' },
  // /inspecoes/{isId} abre o detalhe da IS; /inspecoes/{isId}/entrevista também inicia a gravação da entrevista (no celular).
  { view: 'inspecoes', path: '/inspecoes/:isId?/:acao?' },
  { view: 'pareceres', path: '/pareceres' },
  { view: 'pericia-menor', path: '/pericia-menor/:aba?/:pessoa?' },
  { view: 'mensagens', path: '/mensagens' },
  { view: 'escala', path: '/escala' },
  // Protocolos Clínico-Assistenciais do HNRe (2025): ?p=<id do protocolo> abre um protocolo.
  { view: 'protocolos', path: '/normas/protocolos-clinicos' },
  // Bizus Ortop: ?aba=radiografia|lombalgia|periop abre a subpágina.
  { view: 'bizus', path: '/normas/bizus-ortop' },
  { view: 'laws', path: '/normas/legislacao' },
  // Ordem Interna da JRS/HNRe e POP JRS/HNRe: ?doc=<id> abre um documento; sem ele, o índice em cards.
  { view: 'ordem-interna', path: '/normas/ordem-interna' },
  { view: 'videos', path: '/extras/videos' },
  { view: 'apresentacoes', path: '/extras/apresentacoes' },
  // Administração (só Admin; auditoria v3, 8b): /administracao/{secao} — usuarios, perfis, emails, agenda,
  // integracoes, registro (components/administracao/). As páginas antigas /usuarios e /configuracoes são aliases.
  { view: 'usuarios', path: '/administracao/:secao?' },
  { view: 'militares', path: '/inspecionados' },
  // Ficha do inspecionado (auditoria v3, seção 9): seções por permissão — o acesso é decidido na própria
  // página (components/ficha/FichaInspecionado.tsx), não pela página Inspecionados.
  { view: 'militares', path: FICHA_PATH },
  // Endereço antigo da página (antes "Militares"): continua abrindo a mesma tela.
  { view: 'militares', path: '/militares' },
];

// --- Aliases estáveis ----------------------------------------------------------
// Endereços curtos e fáceis de compartilhar que redirecionam (replace) para a rota canônica de ROUTES,
// preservando o que vier depois do prefixo (ex.: /doencas/<id>/0 → /beneficios/doencas/<id>/0).
// Não substituem nem quebram as rotas atuais: são só atalhos. Os subníveis seguem sendo tratados pela
// página de destino, e as permissões continuam avaliadas por página no App.tsx.
export interface AliasRota {
  /** Prefixo do alias (sem barra final). */
  de: string;
  /** Prefixo da rota canônica que o alias abre. */
  para: string;
}

/** Id (slug do documento no Firestore) da Portaria GM-MD nº 3.551/2021 na página Legislação. */
export const ID_PORTARIA_3551 = 'portaria-gm-md-3551-2021';
/** Endereço da Portaria 3.551/2021 dentro da Legislação (aba Portarias). Já tem '?': acrescente parâmetros com '&'. */
export const PORTARIA_3551_LEGISLACAO = `/normas/legislacao?grupo=portarias&doc=${ID_PORTARIA_3551}`;

/** Id da DGPM-406 (9ª Rev) na página Legislação: item virtual da aba DGPM (não depende do Firestore). */
export const ID_DGPM_406 = 'dgpm-406';
/** Endereço da DGPM-406 dentro da Legislação (aba DGPM). Já tem '?': acrescente parâmetros (?cap=&item=) com '&'. */
export const DGPM_406_LEGISLACAO = `/normas/legislacao?grupo=dgpm&doc=${ID_DGPM_406}`;

export const ALIASES: AliasRota[] = [
  { de: '/doencas', para: '/beneficios/doencas' },
  // A Portaria GM-MD 3.551/2021 virou item da aba Portarias da Legislação (o ?secao=&item= antigo é preservado).
  { de: '/beneficios/portaria', para: PORTARIA_3551_LEGISLACAO },
  { de: '/portaria', para: PORTARIA_3551_LEGISLACAO },
  { de: '/exames', para: '/concursos/exames' },
  { de: '/indices', para: '/concursos/indices' },
  // A DGPM-406 virou subpágina da aba DGPM da Legislação (o ?cap=&item= antigo é preservado).
  { de: '/normas/dgpm-406', para: DGPM_406_LEGISLACAO },
  { de: '/dgpm-406', para: DGPM_406_LEGISLACAO },
  { de: '/protocolos', para: '/normas/protocolos-clinicos' },
  { de: '/bizus', para: '/normas/bizus-ortop' },
  { de: '/legislacao', para: '/normas/legislacao' },
  { de: '/ordem-interna', para: '/normas/ordem-interna' },
  { de: '/pop', para: '/normas/ordem-interna' },
  { de: '/videos', para: '/extras/videos' },
  { de: '/apresentacoes', para: '/extras/apresentacoes' },
  // Antigas páginas soltas de Usuários e Configurações → área Administração.
  { de: '/usuarios', para: '/administracao/usuarios' },
  { de: '/configuracoes', para: '/administracao/emails' },
];

/** Destino canônico de um alias (mantendo o sufixo), ou undefined quando o caminho não é um alias. */
export const destinoDoAlias = (pathname: string): string | undefined => {
  const limpo = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const alias = ALIASES.find(a => limpo === a.de || limpo.startsWith(`${a.de}/`));
  if (!alias) return undefined;
  // `para` pode trazer uma query fixa (?grupo=…&doc=…): o sufixo do caminho entra antes dela.
  const [caminho, query] = alias.para.split('?');
  return `${caminho}${limpo.slice(alias.de.length)}${query ? `?${query}` : ''}`;
};

const BASE_PATHS: Record<NavItem, string> = {
  splash: '/',
  home: '/',
  perfil: '/perfil',
  configuracoes: '/administracao/emails',
  ferias: '/ferias',
  painel: '/painel',
  sobre: '/sobre',
  feedback: '/feedback',
  chat: '/chat',
  'instalar-app': '/instalar-app',
  guide: '/beneficios/doencas',
  concursos: '/concursos/indices',
  exames: '/concursos/exames',
  concursosJRS: '/concursos',
  inspecoes: '/inspecoes',
  pareceres: '/pareceres',
  'pericia-menor': '/pericia-menor',
  mensagens: '/mensagens',
  escala: '/escala',
  protocolos: '/normas/protocolos-clinicos',
  bizus: '/normas/bizus-ortop',
  laws: '/normas/legislacao',
  'ordem-interna': '/normas/ordem-interna',
  videos: '/extras/videos',
  apresentacoes: '/extras/apresentacoes',
  usuarios: '/administracao',
  militares: '/inspecionados',
};

/** Rota base (sem subníveis) de uma página. */
export const pathForView = (view: NavItem): string => BASE_PATHS[view] ?? '/';

/** Página correspondente a um pathname; undefined quando a rota não existe. */
export const viewForPath = (pathname: string): NavItem | undefined =>
  ROUTES.find(r => matchPath({ path: r.path, end: true }, pathname))?.view;

// --- Rotas públicas (sem login) ---------------------------------------------
// Duas telas de conteúdo exclusivamente normativo — Doenças Previstas em Lei e
// a Portaria GM-MD nº 3.551/2021 — abertas sem autenticação para serem
// compartilhadas por link com peritos de outras OM. Ficam FORA de ROUTES: quem
// decide entre o app autenticado e o shell público é components/Raiz.tsx,
// antes de o App montar. Nenhuma das duas lê Firestore ou Storage — todo o
// conteúdo já vem estático no bundle (constants.ts e content/*.md).
export const PUBLICO_DOENCAS = '/publico/doencas';
export const PUBLICO_PORTARIA = '/publico/portaria';
// Página informativa sobre o app (auditoria v3, 6e): só texto e capturas com dados fictícios; sem
// nenhum caminho para dentro do app (ShellPublico variante "informativo").
export const PUBLICO_SOBRE = '/publico/sobre';

const PADROES_PUBLICOS = [`${PUBLICO_DOENCAS}/:doencaId?/:diagnosticoIdx?`, PUBLICO_PORTARIA, PUBLICO_SOBRE];

/** A URL é de uma das páginas públicas (não passa pela tela de login). */
export const ehRotaPublica = (pathname: string): boolean =>
  PADROES_PUBLICOS.some(path => matchPath({ path, end: true }, pathname) !== null);

// Subníveis com nome próprio
export const doencaPath = (doencaId: string, diagnosticoIdx?: number, base: string = BASE_PATHS.guide): string =>
  `${base}/${encodeURIComponent(doencaId)}${diagnosticoIdx === undefined ? '' : `/${diagnosticoIdx}`}`;
/** Um protocolo dos Protocolos Clínicos do HNRe (?p=<id>; sem id, a capa). */
export const protocoloPath = (protocoloId?: string): string =>
  `${BASE_PATHS.protocolos}${protocoloId ? `?p=${encodeURIComponent(protocoloId)}` : ''}`;
/** Tabela dos candidatos agendados de todos os concursos num dia (AAAA-MM-DD). */
export const concursosDiaPath = (dataISO: string): string => `/concursos/dia/${dataISO}`;
export const concursoPath = (concursoId: string): string => `/concursos/${encodeURIComponent(concursoId)}`;
/** Detalhe de uma IS (e, opcionalmente, uma ação — ex.: 'entrevista', que abre a gravação no celular). */
export const inspecaoPath = (isId: string, acao?: string): string =>
  `/inspecoes/${encodeURIComponent(isId)}${acao ? `/${encodeURIComponent(acao)}` : ''}`;
/** Conversa do Chat (id = os dois uids em ordem, utils/chat.ts → idConversa). */
export const chatPath = (conversaId?: string): string => (conversaId ? `/chat/${encodeURIComponent(conversaId)}` : '/chat');
/** Subpágina da Administração (só Admin). */
export type SecaoAdministracao = 'usuarios' | 'perfis' | 'chat' | 'emails' | 'agenda' | 'integracoes' | 'documentos' | 'minutas' | 'registro';
export const administracaoPath = (secao?: SecaoAdministracao): string => (secao ? `/administracao/${secao}` : '/administracao');
/** Ficha do inspecionado (id = NIP só dígitos). */
export const fichaPath = (nip: string): string => `/inspecionados/${encodeURIComponent(nip)}`;
export const periciaMenorPath = (aba: 'novo' | 'historico', pessoa?: string): string =>
  `/pericia-menor/${aba}${pessoa ? `/${encodeURIComponent(pessoa)}` : ''}`;
