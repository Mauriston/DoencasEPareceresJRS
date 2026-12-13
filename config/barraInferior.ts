// Ficheiro: config/barraInferior.ts
// Destinos da barra inferior do celular (auditoria v3, 4e/M4). Lê a MESMA matriz de páginas da
// sidebar (canAccessPage), em tempo de execução: se o Admin muda a matriz em Usuários, a barra
// muda junto. Ordem fixa — Início · Inspeções · Concursos · Perícias (Mensagens no lugar de Perícias
// para quem não acessa Perícia Menor) —, removidos os que o perfil não acessa; "Menu" (o drawer
// com o resto) é sempre o último e fica a cargo do componente (BarraInferior.tsx).
//  • Concursos só entra com ≥ 1 concurso "Em andamento".
//  • Auditoria v3.2 (NV1): a barra tem posições FIXAS (destinos do perfil + Menu). Uma página fora da barra (Inspecionados,
//    Concursos sem andamento, Normas, Férias, Perfil, Chat…) NÃO entra como destino: acende o Menu com o rótulo
//    "Menu · <página>" (ver `paginaForaDaBarra`).
//  • Médicos Geral: Início · Atestados · Escala · Exames (Escala de Serviço na 3ª posição).
//  • Secretaria: o lugar de Perícias/Mensagens é de Exames (Exames mínimos).
//  • Com menos de 2 páginas de TRABALHO (Inspeções, Concursos, Perícias/Mensagens) — o Médicos Geral —,
//    a barra completa com a página de consulta do perfil (Exames mínimos). A ausência de
//    concurso em andamento não conta: nenhum destino entra para "tapar o buraco".
//  • Todos os itens mostram o rótulo (embaixo do ícone), ativos ou não; o nome completo vai no aria-label.
import type { NavItem } from '../types';
import { canAccessPage, PAGE_DEFS } from './permissions';
import { termosPericia } from './termosPericia';

export interface DestinoBarra {
  view: NavItem;
  rotulo: string;
  /** Rótulo do item na barra (sempre visível): no máximo 10 caracteres (auditoria v3.2, 1.1). */
  rotuloCurto: string;
  /** Nome completo para leitores de tela, quando o rótulo é abreviado. */
  ariaLabel?: string;
  icone: string;
}

interface Contexto {
  /** Existe concurso com situação "Em andamento" (decidido na abertura/troca de rota). */
  concursoEmAndamento: boolean;
  /** Página atual: em /concursos o item aparece (ativo) mesmo sem concurso em andamento. */
  viewAtual?: NavItem;
}

export const destinosBarraInferior = (perfil: string | undefined, { concursoEmAndamento }: Contexto): DestinoBarra[] => {
  const pode = (id: string) => canAccessPage(id, perfil);
  const destinos: DestinoBarra[] = [{ view: 'home', rotulo: 'Início', rotuloCurto: 'Início', icone: 'home' }];
  let paginasTrabalho = 0;

  if (pode('inspecoes')) {
    paginasTrabalho++;
    destinos.push({ view: 'inspecoes', rotulo: 'Inspeções', rotuloCurto: 'Inspeções', ariaLabel: 'Inspeções de Saúde', icone: 'event_available' });
  }
  if (pode('concursosJRS')) {
    paginasTrabalho++;
    if (concursoEmAndamento) destinos.push({ view: 'concursosJRS', rotulo: 'Concursos', rotuloCurto: 'Concursos', icone: 'fact_check' });
  }
  const secretaria = perfil === 'user_secretaria';
  if (secretaria && pode('exames')) {
    // Secretaria: o lugar de Perícias/Mensagens é de Exames mínimos.
    destinos.push({ view: 'exames', rotulo: 'Exames', rotuloCurto: 'Exames', ariaLabel: 'Exames mínimos', icone: 'science' });
  } else if (pode('pericia-menor')) {
    paginasTrabalho++;
    const atestados = termosPericia(perfil).pagina === 'Atestados';
    destinos.push(atestados
      ? { view: 'pericia-menor', rotulo: 'Atestados', rotuloCurto: 'Atestados', icone: 'personal_injury' }
      : { view: 'pericia-menor', rotulo: 'Perícias', rotuloCurto: 'Perícias', ariaLabel: 'Perícias Menores', icone: 'personal_injury' });
  } else if (pode('mensagens')) {
    paginasTrabalho++;
    destinos.push({ view: 'mensagens', rotulo: 'Mensagens', rotuloCurto: 'Mensagens', icone: 'chat' });
  }
  if (perfil === 'user_medicos_geral' && pode('escala')) {
    destinos.push({ view: 'escala', rotulo: 'Escala', rotuloCurto: 'Escala', ariaLabel: 'Escala de Serviço', icone: 'calendar_month' });
  }
  if (paginasTrabalho < 2 && pode('exames') && !destinos.some(d => d.view === 'exames')) {
    destinos.push({ view: 'exames', rotulo: 'Exames', rotuloCurto: 'Exames', ariaLabel: 'Exames mínimos', icone: 'science' });
  }
  return destinos;
};

/** Rótulo curto (≤ 10 caracteres) das páginas fora da barra, para "Menu · <página>". */
const ROTULO_FORA: Partial<Record<NavItem, string>> = {
  militares: 'Inspecion.', concursosJRS: 'Concursos', concursos: 'Índices', exames: 'Exames', apresentacoes: 'Slides',
  pareceres: 'Pareceres', inspecoes: 'Inspeções', videos: 'Vídeos', 'pericia-menor': 'Perícias', mensagens: 'Mensagens',
  usuarios: 'Usuários', perfil: 'Perfil', escala: 'Escala', configuracoes: 'Config.', ferias: 'Férias', sobre: 'Sobre',
  painel: 'Painel', feedback: 'Feedback', 'instalar-app': 'Instalar', chat: 'Chat', guide: 'Doenças', laws: 'Legislação', 'ordem-interna': 'OI e POP',
  dgpm406: 'DGPM-406', 'dgpm406-anexos': 'DGPM-406', portaria: 'Portaria',
};

/** Página aberta que não é destino da barra (nem a Início): o Menu acende com "Menu · <rotuloCurto>". Perfil e Chat entram aqui. */
export const paginaForaDaBarra = (view: NavItem | undefined, destinos: DestinoBarra[]): { rotuloCurto: string; nome: string } | null => {
  if (!view || view === 'home' || view === 'splash' || destinos.some(d => d.view === view)) return null;
  const nome = view === 'perfil' ? 'Meu perfil' : view === 'chat' ? 'Chat' : view === 'configuracoes' ? 'Configurações'
    : view === 'militares' ? 'Inspecionados' : view === 'dgpm406-anexos' ? 'DGPM-406' : (PAGE_DEFS.find(p => p.id === view)?.label ?? view);
  return { rotuloCurto: ROTULO_FORA[view] ?? nome.slice(0, 10), nome };
};
