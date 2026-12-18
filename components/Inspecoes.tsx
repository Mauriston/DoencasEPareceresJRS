// Ficheiro: components/Inspecoes.tsx
// Página INSPEÇÕES DE SAÚDE: cadastro das IS (exceto as de concursos), agendamento das entrevistas em
// slots de 20 min por perito, acompanhamento de prazos e minutas de mensagem. O status muda sozinho
// (Conclusão da IS no detalhe; Falta, Restituição, Reabrir e Cancelar IS no menu ⋮ da linha).
// Lista (auditoria v3, 2b): abas sublinhadas Ativas · Finalizadas (com contagem) e filtros em chips — Atrasadas,
// Sem agendamento, Minhas, Perito, Período —, numa linha rolável no celular (M3). Uma tabela só, na ordem de
// trabalho: Hoje → próximos dias → entrevistados aguardando conclusão → abertas sem agendamento; Finalizadas por
// mês, paginadas ("Mostrar mais"). Ver inspecoes/TabelaAgendaIS e inspecoes/listaIS.
// Calendário (formato do Google Agenda) só a partir de md (4g): no celular a página força a Lista, mesmo com a
// preferência salva ou ?visao=calendario. Cabeçalho: "Enviar e-mails" (menu com as pendências de cada
// lista; badge com a soma) · "Bloqueios" · "Abrir IS" por último. No celular: "E-mails" na linha das abas e o FAB "+"
// com Abrir IS (manual) · Abrir IS (print do SINAIS) (4d); Bloqueios só no ⋮ da topbar.
// Filtros pela URL (contadores da Início e do Painel):
//   ?situacao=atrasadas | sem_agendamento | finalizadas | hoje   (hoje vira o período "Hoje" e sai da URL)
//   ?situacao=aguardando (entrevistados aguardando conclusão) | msg_pendentes (Minuta MSG de cancelamento por falta pendente)
//   ?amp=JRS | MPI (só as IS dessa junta) · ?perito=<uid> · ?minhas=1 · ?dia=AAAA-MM-DD (período daquele dia) · ?visao=calendario|tabela · ?novo=manual|print
// As IS com entrevista marcada são sincronizadas com a agenda "JRS/HNRe" do Google Agenda, com o perito como
// convidado (ver services/agendaGoogleIS.ts).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { retomarAfastamentosPendentes } from '../services/afastamentosIS';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Container, PageHeader } from './ui/Page';
import { Button } from './ui/Button';
import { EmptyState } from './ui/EmptyState';
import { Toast } from './ui/Toast';
import { ConfirmDialog } from './ui/Dialog';
import { FilterChip } from './ui/FilterChip';
import { FabAcoes } from './ui/Fab';
import { MenuAcoes, type ItemMenu } from './ui/MenuAcoes';
import { TabelaAgendaIS, type AvisoDiaIS } from './inspecoes/TabelaAgendaIS';
import { FiltroPeriodo, type FiltroPeriodoValor } from './inspecoes/FiltroPeriodo';
import { FiltroPopover } from './ui/FiltroPopover';
import { BarraFiltros } from './ui/BarraFiltros';
import { AbasSublinhadas } from './ui/AbasSublinhadas';
import { agruparAtivasIS, agruparFinalizadasIS, ordenarFinalizadasIS, type GrupoIS } from './inspecoes/listaIS';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { InspecaoForm, type DadosInspecionadoIS } from './inspecoes/InspecaoForm';
import { PosCriacaoIS, deveTentarGuias } from './inspecoes/guias/PosCriacaoIS';
import { ISPorFotoForm } from './inspecoes/ISPorFotoForm';
import { ImportarLoteISDialog } from './inspecoes/ImportarLoteISDialog';
import { InspecaoDetalhe } from './inspecoes/InspecaoDetalhe';
import { AgendarDialog } from './inspecoes/AgendarDialog';
import { TrocarPeritoDialog } from './inspecoes/TrocarPeritoDialog';
import { AgendarNoHorarioDialog } from './inspecoes/AgendarNoHorarioDialog';
import { MinutaDialog } from './inspecoes/MinutaDialog';
import { EnviarResultadoDialog } from './inspecoes/EnviarResultadoDialog';
import { EnviarAgendamentoDialog } from './inspecoes/EnviarAgendamentoDialog';
import { EnviarResultadoBeneficiosDialog } from './inspecoes/emails/EnviarResultadoBeneficiosDialog';
import { resultadoBeneficiosDisponivel, resultadoBeneficiosEnviado } from '../utils/resultadoBeneficiosIS';
import { avisarAgendamento, observarAgendamentos, type AgendamentoFeito } from '../services/emailAgendamentoIS';
import { agendamentoJaEnviado, ehElegivelAgendamento } from '../utils/emailAgendamentoIS';
import { EmailsDaIS } from './inspecoes/EmailsDaIS';
import { emailDoInspecionado } from '../services/emailResultadoIS';
import { CalendarioIS } from './inspecoes/CalendarioIS';
import { BloqueiosDialog } from './inspecoes/BloqueiosDialog';
import { NovoParecerForm } from './pareceres/NovoParecerForm';
import { useNav } from '../context/NavContext';
import { canUseFeature, canAccessPage } from '../config/permissions';
import { podeUsarEntrevista } from '../config/entrevistas';
import { observarMilitares, vinculoDoInspecionado, type MilitarRecord } from '../services/firestoreMilitares';
import {
  observarInspecoes, observarBloqueios, observarConfigAgenda, cancelarInspecao, cancelarPorFalta, marcarMinutaFaltaEnviada, excluirInspecaoCompleta, agendarInspecao, atualizarInspecao, type InspecaoRecord,
} from '../services/firestoreInspecoes';
import type { ParecerRecord } from '../services/firestorePareceres';
import { mostraMinutaMsg, fasesDeEntrevista } from './inspecoes/InspecaoDetalhe';
import { patchReabrirIS, podeReabrirIS, restituicaoDoStatus } from '../utils/conclusaoIS';
import { podeArrastarIS } from '../utils/calendarioIS';
import { useDiasConcursos, useSincronizarAgendaConcursos } from '../hooks/useDiasConcursos';
import { tituloDiaConcurso, ehBloqueioDeConcurso } from '../services/agendaConcursos';
import { estadoDoSlot } from './inspecoes/SeletorHorario';
import { concursoPath, fichaPath } from '../config/routes';
import { carregarPeritos, type PeritoIS } from '../services/peritosIS';
import { sincronizarAgendaIS, removerEventoAgendaIS } from '../services/agendaGoogleIS';
import { minutaCancelamento, minutaResultadoDaIS } from '../utils/minutasIS';
import { OBS_CANCELADA_FALTA, temMinutaFaltaPendente } from '../utils/faltaIS';
import { postoDoInspecionado, sugerirDestinatariosIA } from '../services/destinatariosIA';
import { normalizarBusca } from '../utils/corposQuadros';
import {
  STATUS_IS, aguardaAgendamento, statusComGuiasExames, statusEfetivoIS, dataHoraBr, hojeISO, podeCancelarIS, situacaoDoStatus, bloqueioNoDia, ehDiaUtil,
  TURNOS, slotsDoTurno, minutosDe, horaDeEntrevista, dataDeEntrevista, duracaoDaIS, peritoAtendeNoTurno, ocupadosDe, turnoDoSlot,
  type BloqueioAgenda, type ConfigAgenda, type StatusIS,
} from '../utils/inspecoes';
import { EnviarAberturaDialog } from './inspecoes/guias/EnviarAberturaDialog';
import { GerarGuiasDialog } from './inspecoes/guias/GerarGuiasDialog';
import { EnviarGuiasDialog } from './inspecoes/guias/EnviarGuiasDialog';
import { casarFinalidadeAnexoO, guiasEnviadasAoInspecionado, situacaoGuias } from '../utils/guiasExamesIS';
import { finalidadeTemExamesMinimos } from '../utils/guiasExames';
import { intervaloDoPeriodo } from '../utils/periodos';
import { passaNoPeriodo } from '../utils/agendaIS';

type Visao = 'tabela' | 'calendario';
type Aba = 'ativas' | 'finalizadas';
/** ?situacao= que vira estado da lista (os demais valores são consumidos e saem da URL). */
type SituacaoURL = 'atrasadas' | 'sem_agendamento' | 'finalizadas' | 'aguardando' | 'msg_pendentes';
const SITUACOES_URL: SituacaoURL[] = ['atrasadas', 'sem_agendamento', 'finalizadas', 'aguardando', 'msg_pendentes'];
/** Rótulo do chip das situações que só chegam pela URL (KPIs da Início). */
const ROTULO_SITUACAO_URL: Partial<Record<SituacaoURL, { rotulo: string; icone: string }>> = {
  aguardando: { rotulo: 'Entrevistados · aguardando conclusão', icone: 'pending_actions' },
  msg_pendentes: { rotulo: 'Minuta MSG pendente', icone: 'mail' },
};
/** Finalizadas por página ("Mostrar mais"). */
const PAGINA_FINALIZADAS = 30;
const CHAVE_VISAO = 'jrs_inspecoes_visao';
// Padrão: Calendário (o usuário só vê Tabela de novo se já tiver escolhido essa visão antes).
const lerVisaoSalva = (): Visao => { try { return localStorage.getItem(CHAVE_VISAO) === 'tabela' ? 'tabela' : 'calendario'; } catch { return 'calendario'; } };
const diaDoParam = (v: string | null): string => (/^\d{4}-\d{2}-\d{2}$/.test(v ?? '') ? v! : '');
const periodoDoDia = (dia: string, hoje: string): FiltroPeriodoValor => (dia === hoje ? { id: 'hoje' } : { id: 'custom', custom: { inicio: dia, fim: dia } });

/** Texto do bloqueio no cabeçalho do dia (bloqueio de turno/horário, férias e afastamentos). */
const textoBloqueio = (b: BloqueioAgenda): string => {
  const quem = b.peritoUid === '*' ? 'todos os peritos' : (b.peritoNome || 'perito');
  if (b.dataFim && b.dataFim !== b.data) return `${b.motivo || 'Afastamento'} · ${quem}`;
  const quando = b.hora ? `${b.hora} bloqueado` : b.turno === 'manha' ? 'Manhã bloqueada' : b.turno === 'tarde' ? 'Tarde bloqueada' : 'Dia bloqueado';
  return `${quando}${b.horaFim ? ` até ${b.horaFim}` : ''} · ${quem}${b.motivo ? ` — ${b.motivo}` : ''}`;
};

/** IS finalizadas de concursos não entram aqui; aqui só as cadastradas na página. */
const nomeCurto = (inspecionado: string): string => inspecionado.replace(/^.*?\d{2}\.\d{4}\.\d{2}\s*/, '') || inspecionado;

const VISOES: { value: Visao; label: string; icon: string }[] = [
  { value: 'tabela', label: 'Tabela', icon: 'table_rows' },
  { value: 'calendario', label: 'Calendário', icon: 'calendar_month' },
];

/** Alternância Tabela · Calendário com ícone e rótulo visível (radiogroup no estilo do Segmented). */
const AlternarVisao: React.FC<{ value: Visao; onChange: (v: Visao) => void }> = ({ value, onChange }) => {
  const raiz = useRef<HTMLDivElement>(null);
  const aoTecla = (e: React.KeyboardEvent) => {
    const passo = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!passo) return;
    e.preventDefault();
    const i = (VISOES.findIndex(o => o.value === value) + passo + VISOES.length) % VISOES.length;
    onChange(VISOES[i].value);
    requestAnimationFrame(() => raiz.current?.querySelectorAll<HTMLElement>('[role="radio"]')[i]?.focus());
  };
  return (
    <div ref={raiz} role="radiogroup" aria-label="Forma de visualização" onKeyDown={aoTecla} className="inline-flex shrink-0 gap-1 p-1 rounded-lg bg-thead border border-line">
      {VISOES.map(o => {
        const ativo = o.value === value;
        return (
          <button
            key={o.value} type="button" role="radio" aria-checked={ativo} tabIndex={ativo ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={`inline-flex items-center gap-1.5 justify-center h-8 px-3 rounded-md text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${ativo ? 'bg-navy text-white' : 'text-ink-3 hover:bg-white hover:text-navy'}`}
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{o.icon}</span>
            {o.label}
          </button>
        );
      })}
    </div>
  );
};

export const Inspecoes: React.FC = () => {
  const nav = useNav();
  const usuario = nav?.authUser;
  const perfil = usuario?.perfil;
  const ehAdmin = perfil === 'admin';
  const ehSecretaria = perfil === 'user_secretaria';

  const podeCadastrar = canUseFeature('inspecoes.cadastrar', perfil);
  const podeAgendar = canUseFeature('inspecoes.agendar', perfil);
  const podeEditar = canUseFeature('inspecoes.editar', perfil);
  const podeMinuta = canUseFeature('inspecoes.gerarMinuta', perfil);
  const podeBloquear = canUseFeature('inspecoes.bloquearAgenda', perfil);
  const podeParecer = canUseFeature('pareceres.gerar', perfil);
  const podeCadastrarInspecionado = canUseFeature('militares.cadastrar', perfil);
  // Gravar entrevista: perfis da junta (config/entrevistas.ts) E a função inspecoes.gravarEntrevista (padrão: só o Admin).
  const podeGravarEntrevista = podeUsarEntrevista(perfil) && canUseFeature('inspecoes.gravarEntrevista', perfil);
  const podeReabrir = canUseFeature('inspecoes.reabrir', perfil);
  const podeEnviarExames = canUseFeature('inspecoes.enviarExames', perfil);

  const [lista, setLista] = useState<InspecaoRecord[] | null>(null);
  const [erroCarga, setErroCarga] = useState('');
  const [bloqueios, setBloqueios] = useState<BloqueioAgenda[]>([]);
  const [config, setConfig] = useState<ConfigAgenda>({});
  const { dias: diasConcursos, concursosAtivos } = useDiasConcursos();
  const [militares, setMilitares] = useState<MilitarRecord[]>([]);
  const [peritos, setPeritos] = useState<PeritoIS[]>([]);

  // Visão: ?visao= (ex.: cabeçalho do card "Agenda de inspeções" da Início) ou a última escolhida neste navegador.
  // Abaixo de md não há calendário (4g): a visão efetiva é sempre a Lista.
  const desktop = useIsDesktop();
  const [searchParams, setSearchParams] = useSearchParams();
  const [visao, setVisaoEstado] = useState<Visao>(() => {
    const v = searchParams.get('visao');
    return v === 'calendario' || v === 'tabela' ? v : lerVisaoSalva();
  });
  const setVisao = (v: Visao) => { setVisaoEstado(v); try { localStorage.setItem(CHAVE_VISAO, v); } catch { /* sem localStorage */ } };
  const visaoEfetiva: Visao = desktop ? visao : 'tabela';

  // Filtros da Lista (o calendário tem navegação própria). Aba, chips Atrasadas/Sem agendamento, perito e Minhas
  // ficam na URL (deep link da Início e do Painel); período e busca, no estado. Padrão: Ativas · todos os períodos.
  // ?dia=AAAA-MM-DD (card "Agenda de inspeções" da Início) e ?situacao=hoje viram o período e saem da URL.
  const situacaoParam = searchParams.get('situacao');
  const situacao: SituacaoURL | null = SITUACOES_URL.includes(situacaoParam as SituacaoURL) ? situacaoParam as SituacaoURL : null;
  const aba: Aba = situacao === 'finalizadas' ? 'finalizadas' : 'ativas';
  const minhas = searchParams.get('minhas') === '1';
  const peritoParam = searchParams.get('perito') ?? '';
  const ampParam = searchParams.get('amp') === 'JRS' || searchParams.get('amp') === 'MPI' ? searchParams.get('amp') as 'JRS' | 'MPI' : null;
  const finalidadeParam = searchParams.get('finalidade') ?? '';
  const [periodo, setPeriodo] = useState<FiltroPeriodoValor | null>(() => {
    const dia = diaDoParam(searchParams.get('dia'));
    return dia ? periodoDoDia(dia, hojeISO()) : situacaoParam === 'hoje' ? { id: 'hoje' } : null;
  });
  const [busca, setBusca] = useState('');
  const [limiteFinalizadas, setLimiteFinalizadas] = useState(PAGINA_FINALIZADAS);
  /** Muda vários parâmetros da URL numa chamada só (null remove). */
  const mudarURL = (mudancas: Record<string, string | null>) => {
    setSearchParams(prev => {
      const proximo = new URLSearchParams(prev);
      Object.entries(mudancas).forEach(([k, v]) => { if (v === null || v === '') proximo.delete(k); else proximo.set(k, v); });
      return proximo;
    }, { replace: true });
  };
  const irParaAba = (a: Aba) => { mudarURL({ situacao: a === 'finalizadas' ? 'finalizadas' : null }); setLimiteFinalizadas(PAGINA_FINALIZADAS); };
  const alternarSituacao = (s: 'atrasadas' | 'sem_agendamento') => mudarURL({ situacao: situacao === s ? null : s });

  const [novo, setNovo] = useState<{ dataEntrevista?: string; peritoUid?: string; inspecionadoId?: string } | null>(null);
  const [porFoto, setPorFoto] = useState(false);
  const [importandoLote, setImportandoLote] = useState(false);
  const [detalheId, setDetalheIdEstado] = useState<string | null>(null);
  // Deep link /inspecoes/{isId}[/{acao}] (ex.: QR "Abrir no celular" da gravação da entrevista): abre o
  // detalhe da IS; ao fechar, a URL volta para /inspecoes. A ação (ex.: 'entrevista') é lida pelo próprio
  // InspecaoDetalhe via useParams.
  const { isId: isIdDaRota } = useParams();
  const navigate = useNavigate();
  useEffect(() => { if (isIdDaRota) setDetalheIdEstado(isIdDaRota); }, [isIdDaRota]);
  const setDetalheId = (id: string | null) => {
    setDetalheIdEstado(id);
    if (id === null && isIdDaRota) navigate('/inspecoes', { replace: true });
  };
  // Clique na IS: abre a Ficha do inspecionado na aba Inspeções de Saúde com a IS selecionada; sem
  // inspecionado vinculado, o detalhe da IS (drawer) como antes.
  const [agendando, setAgendando] = useState<InspecaoRecord | null>(null);
  const abrirFicha = (is: InspecaoRecord) => {
    if (is.inspecionadoId) navigate(`${fichaPath(is.inspecionadoId)}?aba=is&reg=${encodeURIComponent(is.id)}`);
    else setDetalheId(is.id);
  };
  // Na tabela: sempre abre a ficha, mesmo para IS aberta e sem agendamento — o agendamento é feito pelo item
  // "Agendar" do menu ⋮ da linha, não mais pelo clique.
  const abrirISTabela = abrirFicha;
  // No calendário: IS aberta e NÃO agendada (sem data da entrevista — não aparece no histórico da ficha) abre
  // o "Agendar IS" para completar o agendamento.
  const abrirISCalendario = (is: InspecaoRecord) => {
    if (!is.dataEntrevista && podeAgendar && aguardaAgendamento(is.status)) { setAgendando(is); return; }
    abrirFicha(is);
  };
  const [trocandoPerito, setTrocandoPerito] = useState<{ is: InspecaoRecord; dataHora: string; modo: 'arraste' | 'troca' } | null>(null);
  const [horarioVazio, setHorarioVazio] = useState<string | null>(null);
  const [minuta, setMinuta] = useState<InspecaoRecord | null>(null);
  const [enviandoResultado, setEnviandoResultado] = useState<InspecaoRecord | null>(null);
  const [enviandoBeneficios, setEnviandoBeneficios] = useState<InspecaoRecord | null>(null);
  // Menu ⋮ da linha: e-mail de abertura, gerar guias de exames (com a pergunta de enviar por e-mail ao gerar) e
  // enviar guias por e-mail quando já geradas (docs/superpowers/specs/2026-12-18-menu-is-abertura-guias-design.md).
  const [enviandoAbertura, setEnviandoAbertura] = useState<InspecaoRecord | null>(null);
  const [gerandoGuias, setGerandoGuias] = useState<InspecaoRecord | null>(null);
  const [perguntarEnviarGuias, setPerguntarEnviarGuias] = useState<InspecaoRecord | null>(null);
  const [enviandoGuiasEmail, setEnviandoGuiasEmail] = useState<InspecaoRecord | null>(null);
  /** E-mails de agendamento/reagendamento (todos os grupos) a confirmar depois de agendar ou pedidos pelo menu; um por vez. */
  const [filaAgendamento, setFilaAgendamento] = useState<(AgendamentoFeito & { origem: 'agendamento' | 'menu' })[]>([]);
  // A confirmação depois de agendar é só para Admin e Secretaria (quem envia o e-mail de agendamento).
  // E-mails da IS (matriz de permissões: inspecoes.enviarEmails; padrão Admin e Secretaria).
  const podeEmails = canUseFeature('inspecoes.enviarEmails', perfil);
  const perguntaAgendamento = podeEmails;
  useEffect(() => {
    if (!perguntaAgendamento) return;
    return observarAgendamentos(a => setFilaAgendamento(f => (f.some(x => x.isId === a.isId && x.dataEntrevista === a.dataEntrevista) ? f : [...f, { ...a, origem: 'agendamento' }])));
  }, [perguntaAgendamento]);
  /** Depois de abrir a IS: guias de exames, e-mail de abertura e envio das guias (inspecoes/guias/PosCriacaoIS). */
  const [posCriacao, setPosCriacao] = useState<{ is: InspecaoRecord; dados: DadosInspecionadoIS } | null>(null);
  const [parecerPara, setParecerPara] = useState<{ is: InspecaoRecord; inicial?: ParecerRecord } | null>(null);
  const [confirmando, setConfirmando] = useState<{ tipo: 'falta' | 'cancelar'; is: InspecaoRecord } | null>(null);
  const [apagando, setApagando] = useState<InspecaoRecord | null>(null);
  const [bloqueiosAberto, setBloqueiosAberto] = useState(false);
  const [toast, setToast] = useState<{ msg: string; tone: 'success' | 'error' } | null>(null);

  const avisar = (msg: string, tone: 'success' | 'error' = 'success') => { setToast({ msg, tone }); window.setTimeout(() => setToast(null), tone === 'error' ? 7000 : 4500); };

  useEffect(() => observarInspecoes(setLista, e => setErroCarga(e.message || 'Não foi possível carregar as inspeções.')), []);
  // Afastamentos (LTS/Restrições) das Verificações e Términos que ficaram pendentes (aba fechada no meio,
  // erro da IA abaixo do limite): quem edita IS retoma em segundo plano, até 3 por vez.
  useEffect(() => { if (podeEditar && lista?.length) retomarAfastamentosPendentes(lista); }, [podeEditar, lista]);
  useEffect(() => observarBloqueios(setBloqueios), []);
  useEffect(() => observarConfigAgenda(setConfig), []);
  // ?dia=, ?situacao=hoje, ?visao= e ?novo= viram estado e saem da URL (também quando a Início/Painel navega para cá
  // com a página já aberta). No celular, ?visao=calendario cai na Lista (do dia, se vier ?dia=).
  // Atalho da Início ("+ Abrir IS"): ?novo=manual abre o formulário; ?novo=print, a IS por foto. Respeita a permissão.
  // Da Ficha do inspecionado: ?novo=manual&inspecionado=<nip> abre o formulário já com o inspecionado escolhido.
  useEffect(() => {
    const dia = diaDoParam(searchParams.get('dia'));
    const hojeParam = searchParams.get('situacao') === 'hoje';
    const v = searchParams.get('visao');
    const novoParam = searchParams.get('novo');
    if (!searchParams.has('dia') && !hojeParam && !v && !novoParam) return;
    if (dia) setPeriodo(periodoDoDia(dia, hojeISO()));
    else if (hojeParam) setPeriodo({ id: 'hoje' });
    if (v === 'calendario' || v === 'tabela') setVisao(v);
    const inspecionadoParam = searchParams.get('inspecionado')?.trim() || '';
    if (novoParam && podeCadastrar) { if (novoParam === 'print') setPorFoto(true); else setNovo(inspecionadoParam ? { inspecionadoId: inspecionadoParam } : {}); }
    const resto = new URLSearchParams(searchParams);
    resto.delete('dia'); resto.delete('visao'); resto.delete('novo'); resto.delete('inspecionado');
    if (hojeParam) resto.delete('situacao');
    setSearchParams(resto, { replace: true });
  }, [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => observarMilitares(setMilitares), []);
  useEffect(() => { carregarPeritos().then(setPeritos).catch(() => setPeritos([])); }, []);

  const hoje = hojeISO();
  // Dias de concurso não bloqueiam mais a agenda: só os bloqueios cadastrados valem (o concurso aparece no calendário
  // como aviso no cabeçalho do dia).
  const bloqueiosTodos = bloqueios;
  const podeVerConcursos = canAccessPage('concursosJRS', perfil);

  // Google Agenda: quem agenda mantém os eventos dos dias de concurso (com aviso de erro nesta página).
  useSincronizarAgendaConcursos(podeAgendar, diasConcursos, concursosAtivos, msg => avisar(msg, 'error'));

  // Sigla da OM do inspecionado (dependente herda a do titular; pensionista não tem).
  const omPorId = useMemo(() => new Map(militares.map(m => [m.id, m.om])), [militares]);
  const detalhe = detalheId ? lista?.find(i => i.id === detalheId) ?? null : null;
  const avisouRotaInvalida = useRef<string | null>(null);
  useEffect(() => {
    if (!isIdDaRota || !lista || lista.some(i => i.id === isIdDaRota) || avisouRotaInvalida.current === isIdDaRota) return;
    avisouRotaInvalida.current = isIdDaRota;
    avisar(`IS ${isIdDaRota} não encontrada.`, 'error');
    setDetalheId(null);
  }, [isIdDaRota, lista]);

  const intervalo = useMemo(() => (periodo ? intervaloDoPeriodo(periodo.id, hoje, periodo.custom) : null), [periodo, hoje]);
  // Minhas = o usuário como perito; senão o perito do chip (?perito=uid).
  const peritoAlvo = minhas ? (usuario?.uid ?? '') : peritoParam;

  // Perito + período + busca (sem aba, finalidade nem chips): base das contagens das abas, dos chips e das
  // opções do filtro de Finalidade (que não deve se autofiltrar pela própria Finalidade escolhida).
  const baseSemFinalidade = useMemo(() => {
    const termos = normalizarBusca(busca).split(/\s+/).filter(Boolean);
    return (lista ?? [])
      .filter(i => (peritoAlvo ? i.peritoUid === peritoAlvo : true))
      .filter(i => (ampParam ? i.amp === ampParam : true))
      .filter(i => (intervalo ? passaNoPeriodo(i, intervalo) : true))
      .filter(i => { const alvo = normalizarBusca(`${i.is} ${i.inspecionado} ${i.inspecionadoId} ${i.finalidade} ${i.peritoNome} ${STATUS_IS[statusEfetivoIS(i, hoje)].rotulo}`); return termos.every(t => alvo.includes(t)); });
  }, [lista, peritoAlvo, ampParam, intervalo, busca, hoje]);
  const base = useMemo(() => (finalidadeParam ? baseSemFinalidade.filter(i => i.finalidade === finalidadeParam) : baseSemFinalidade), [baseSemFinalidade, finalidadeParam]);

  const ativasBase = useMemo(() => base.filter(i => i.situacao !== 'finalizada'), [base]);
  const finalizadasBase = useMemo(() => ordenarFinalizadasIS(base.filter(i => i.situacao === 'finalizada')), [base]);
  // Opções do filtro de Finalidade: as finalidades presentes na aba em exibição, sem o próprio filtro aplicado.
  const finalidadesDisponiveis = useMemo(() => {
    const fonte = aba === 'finalizadas' ? baseSemFinalidade.filter(i => i.situacao === 'finalizada') : baseSemFinalidade.filter(i => i.situacao !== 'finalizada');
    const finalidades: string[] = fonte.map(i => i.finalidade).filter((f): f is string => !!f);
    return Array.from(new Set(finalidades)).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [aba, baseSemFinalidade]);
  const contagens = useMemo(() => ({
    ativas: ativasBase.length,
    finalizadas: finalizadasBase.length,
    atrasadas: ativasBase.filter(i => statusEfetivoIS(i, hoje) === 'atrasada').length,
    semAgendamento: ativasBase.filter(i => !i.dataEntrevista).length,
  }), [ativasBase, finalizadasBase, hoje]);

  // Ordem de trabalho (Ativas) ou meses (Finalizadas, paginadas).
  const grupos: GrupoIS[] = useMemo(() => {
    if (situacao === 'msg_pendentes') {
      const itens = base.filter(temMinutaFaltaPendente).sort((a, b) => a.is - b.is);
      return itens.length ? [{ chave: 'msg', tipo: 'abertas', titulo: 'Minuta MSG de cancelamento por falta pendente', dica: `${itens.length} IS`, itens }] : [];
    }
    if (aba === 'finalizadas') return agruparFinalizadasIS(finalizadasBase.slice(0, limiteFinalizadas));
    if (situacao === 'aguardando') return agruparAtivasIS(ativasBase.filter(i => !!i.dataEntrevista && dataDeEntrevista(i.dataEntrevista) < hoje), hoje);
    const filtradas = situacao === 'atrasadas' ? ativasBase.filter(i => statusEfetivoIS(i, hoje) === 'atrasada')
      : situacao === 'sem_agendamento' ? ativasBase.filter(i => !i.dataEntrevista) : ativasBase;
    return agruparAtivasIS(filtradas, hoje);
  }, [aba, situacao, base, ativasBase, finalizadasBase, limiteFinalizadas, hoje]);
  const restantesFinalizadas = aba === 'finalizadas' ? Math.max(0, finalizadasBase.length - limiteFinalizadas) : 0;
  const filtrosAtivos = !!situacao && situacao !== 'finalizadas' || !!peritoAlvo || !!ampParam || !!periodo || !!busca || !!finalidadeParam;
  const limparFiltros = () => { mudarURL({ situacao: aba === 'finalizadas' ? 'finalizadas' : null, perito: null, minhas: null, amp: null, finalidade: null }); setPeriodo(null); setBusca(''); };

  /** Cabeçalho do dia: turno de concurso, bloqueios (todos os peritos ou do perito filtrado), férias e afastamentos. */
  const avisosDoDia = (data: string): AvisoDiaIS[] => [
    ...diasConcursos.filter(c => c.data === data).map(c => ({ chave: c.chave, icone: 'fact_check', texto: `Concurso: ${tituloDiaConcurso(c)}` })),
    ...bloqueios
      .filter(b => !ehBloqueioDeConcurso(b) && bloqueioNoDia(b, data) && (!peritoAlvo || b.peritoUid === '*' || b.peritoUid === peritoAlvo))
      .map(b => ({ chave: b.id, icone: b.dataFim && b.dataFim !== b.data ? 'event_busy' : 'block', texto: textoBloqueio(b) })),
  ];

  // Celular, quem agenda: 1º horário livre (de algum perito, ou do filtrado) em cada intervalo entre IS do dia.
  const ocupados = useMemo(() => (desktop || !podeAgendar ? new Set<string>() : ocupadosDe(lista ?? [])), [desktop, podeAgendar, lista]);
  const livresDoGrupo = (g: GrupoIS): Map<string, string> => {
    const livres = new Map<string, string>();
    const data = g.data;
    if (!data || data < hoje || !ehDiaUtil(data)) return livres;
    const agora = new Date();
    const minAgora = agora.getHours() * 60 + agora.getMinutes();
    const candidatos = peritoAlvo ? peritos.filter(p => p.uid === peritoAlvo) : peritos;
    const livre = (hhmm: string) => {
      const t = turnoDoSlot(hhmm);
      if (!t || (data === hoje && minutosDe(hhmm) <= minAgora)) return false;
      return candidatos.some(p => estadoDoSlot(p.uid, data, hhmm, peritoAtendeNoTurno(config, p.uid, data, t), bloqueios, ocupados) === 'livre');
    };
    const slots = TURNOS.flatMap(t => slotsDoTurno(t.id));
    const itens = g.itens.filter(i => i.dataEntrevista);
    itens.forEach((is, idx) => {
      const proxima = itens[idx + 1];
      if (!proxima) return;
      const hora = horaDeEntrevista(is.dataEntrevista);
      const fim = minutosDe(hora) + duracaoDaIS(is);
      const inicioProxima = minutosDe(horaDeEntrevista(proxima.dataEntrevista));
      const slot = slots.find(h => minutosDe(h) >= fim && minutosDe(h) + 20 <= inicioProxima && livre(h));
      if (slot) livres.set(is.id, slot);
    });
    return livres;
  };

  // ----- ações -----

  const sincronizar = async (is: InspecaoRecord) => {
    const r = await sincronizarAgendaIS(is);
    if (!r.ok) avisar(`Google Agenda não atualizado: ${r.erro}`, 'error');
    else avisar(r.semConvidado ? 'Evento sincronizado. O perito não tem Gmail cadastrado e não foi convidado.' : 'Evento sincronizado com o Google Agenda "JRS/HNRe".');
  };

  const aoCriada = (is: InspecaoRecord, dados: DadosInspecionadoIS = {}) => {
    setNovo(null);
    // Guias de exames e e-mail de abertura primeiro; a pergunta do e-mail de agendamento vem depois (fimPosCriacao).
    if (deveTentarGuias(is) || podeEmails) setPosCriacao({ is, dados });
    else if (is.dataEntrevista) avisarAgendamento(is, is.dataEntrevista);
    if (is.dataEntrevista) {
      avisar(`IS ${is.is} cadastrada e agendada. Sincronizando com o Google Agenda…`);
      sincronizarAgendaIS(is).then(r => {
        if (!r.ok) avisar(`IS ${is.is} cadastrada, mas o Google Agenda não foi atualizado: ${r.erro}`, 'error');
        else avisar(r.semConvidado ? `IS ${is.is} agendada. O perito não tem Gmail cadastrado e não foi convidado.` : `IS ${is.is} agendada e sincronizada com o Google Agenda.`);
      });
    } else avisar(`IS ${is.is} cadastrada.`);
  };

  const fimPosCriacao = () => {
    const is = posCriacao?.is;
    setPosCriacao(null);
    if (is?.dataEntrevista) avisarAgendamento(is, is.dataEntrevista);
  };

  /** IS por foto (lote): cada IS gravada com horário reservado sincroniza o Google Agenda. */
  const aoGravarPorFoto = (is: InspecaoRecord, _criada: boolean, reservada: boolean) => {
    if (reservada) sincronizarAgendaIS(is).then(r => { if (!r.ok) avisar(`IS ${is.is} gravada, mas o Google Agenda não foi atualizado: ${r.erro}`, 'error'); });
    if (reservada && is.dataEntrevista) avisarAgendamento(is, is.dataEntrevista);
  };
  /** Lote gravado: fecha o painel; com uma IS só, abre o detalhe dela. */
  const aoConcluirPorFoto = (gravadas: number, unica: InspecaoRecord | null) => {
    setPorFoto(false);
    avisar(unica ? `IS ${unica.is} gravada.` : `${gravadas} IS gravada${gravadas !== 1 ? 's' : ''}.`);
    if (unica) setDetalheId(unica.id);
  };

  /** Muda o status por uma ação do menu (Falta, Restituição, Reabrir IS) e atualiza o Google Agenda se a situação mudar. */
  const mudarStatus = async (is: InspecaoRecord, status: StatusIS, msg: string) => {
    try {
      await atualizarInspecao(is.id, { status });
      avisar(msg);
      if (is.dataEntrevista && situacaoDoStatus(status) !== is.situacao) {
        sincronizarAgendaIS({ ...is, status, situacao: situacaoDoStatus(status) }).then(r => { if (!r.ok) avisar(`Google Agenda não atualizado: ${r.erro}`, 'error'); });
      }
    } catch (e: any) {
      avisar(e?.message || 'Não foi possível alterar o status.', 'error');
    }
  };

  const reabrir = async (is: InspecaoRecord) => {
    const patch = patchReabrirIS(is);
    if (!patch) return;
    try {
      await atualizarInspecao(is.id, patch);
      avisar(`IS ${is.is} reaberta.`);
      if (is.dataEntrevista) sincronizarAgendaIS({ ...is, ...patch }).then(r => { if (!r.ok) avisar(`Google Agenda não atualizado: ${r.erro}`, 'error'); });
    } catch (e: any) {
      avisar(e?.message || 'Não foi possível reabrir a IS.', 'error');
    }
  };

  const confirmarAcao = async () => {
    const alvo = confirmando;
    if (!alvo) return;
    setConfirmando(null);
    // Falta: a IS é cancelada por falta e finalizada automaticamente (utils/faltaIS.ts); fica a pendência da Minuta MSG.
    if (alvo.tipo === 'falta') {
      try {
        await cancelarPorFalta(alvo.is);
        if (alvo.is.eventoAgendaId) await removerEventoAgendaIS(alvo.is);
        avisar(`IS ${alvo.is.is}: cancelada por falta e finalizada. Minuta MSG de cancelamento pendente.`);
      } catch (e: any) {
        avisar(e?.message || 'Não foi possível registrar a falta.', 'error');
      }
      return;
    }
    try {
      await cancelarInspecao(alvo.is);
      if (alvo.is.eventoAgendaId) await removerEventoAgendaIS(alvo.is);
      avisar(`IS ${alvo.is.is} cancelada.`);
    } catch (e: any) {
      avisar(e?.message || 'Não foi possível cancelar a IS.', 'error');
    }
  };

  /** Parecer pedido a partir da IS: a IS passa a "Parecer solicitado". */
  const aoParecerGerado = async (is: InspecaoRecord, nome: string) => {
    setParecerPara(null);
    avisar(`Pedido de parecer de ${nome} gerado.`);
    const atual = lista?.find(i => i.id === is.id) ?? is;
    if (fasesDeEntrevista(atual)) await mudarStatus(atual, 'parecer_solicitado', `Pedido de parecer de ${nome} gerado. IS ${is.is}: Parecer solicitado.`);
  };

  const confirmarApagar = async () => {
    const is = apagando;
    if (!is) return;
    setApagando(null);
    try {
      if (is.eventoAgendaId) await removerEventoAgendaIS(is);
      await excluirInspecaoCompleta(is);
      setDetalheId(null);
      avisar(`IS ${is.is} apagada.`);
    } catch (e: any) {
      avisar(e?.message || 'Não foi possível apagar a IS.', 'error');
    }
  };

  /** IS arrastada no calendário: reagenda no novo horário, com o mesmo perito, e atualiza o Google Agenda. */
  const reagendarArrastando = async (is: InspecaoRecord, dataEntrevista: string) => {
    try {
      const novo = { peritoUid: is.peritoUid, peritoNome: is.peritoNome, peritoGmail: is.peritoGmail, amp: is.amp, dataEntrevista };
      const status = await agendarInspecao(is, novo);
      const r = await sincronizarAgendaIS({ ...is, ...novo, status, situacao: 'andamento' });
      avisar(r.ok ? `IS ${is.is} reagendada para ${dataHoraBr(dataEntrevista)}.` : `IS ${is.is} reagendada, mas o Google Agenda não foi atualizado: ${r.erro}`, r.ok ? 'success' : 'error');
      avisarAgendamento({ ...is, status }, dataEntrevista);
    } catch (e: any) {
      avisar(e?.message || 'Não foi possível reagendar.', 'error');
    }
  };

  const omDe = (is: InspecaoRecord) => omPorId.get(is.inspecionadoId);
  const vinculoDe = (is: InspecaoRecord) => { const m = militares.find(x => x.id === is.inspecionadoId); return m ? vinculoDoInspecionado(m) : undefined; };
  // Mesmo critério do GuiasExamesCard: casamento exato com o Anexo O (sem a IA de identificação da finalidade).
  const temExamesMinimosIS = (is: InspecaoRecord): boolean => { const f = casarFinalidadeAnexoO(is.finalidade); return !!f && finalidadeTemExamesMinimos(f); };
  const dadosMinuta = (is: InspecaoRecord) => ({ is: is.is, finalidade: is.finalidade, grupoFinalidade: is.grupoFinalidade, inspecionado: is.inspecionado, dataAbertura: is.dataAbertura, amp: is.amp, om: omDe(is), dataEntrevista: is.dataEntrevista });

  const itensDe = (is: InspecaoRecord): ItemMenu[] => {
    const itens: ItemMenu[] = [];
    // Aberta e Realizando Exames (guias entregues): "Agendar".
    if (podeAgendar && aguardaAgendamento(is.status)) itens.push({ rotulo: is.dataEntrevista ? 'Reagendar' : 'Agendar', icone: 'event', onClick: () => setAgendando(is) });
    if (podeAgendar && is.status === 'faltou') itens.push({ rotulo: 'Reagendar', icone: 'event', onClick: () => setAgendando(is) });
    // Agendada/Reagendada: reagendar enquanto der para remarcar (sem laudo, TIS nem DS-1a; não é de concurso).
    if (podeAgendar && !aguardaAgendamento(is.status) && is.status !== 'faltou' && podeArrastarIS(is)) itens.push({ rotulo: 'Reagendar', icone: 'event', onClick: () => setAgendando(is) });
    if (podeEditar && fasesDeEntrevista(is)) itens.push({ rotulo: 'Falta', icone: 'person_off', onClick: () => setConfirmando({ tipo: 'falta', is }) });
    const restituicao = restituicaoDoStatus(is.status);
    if (restituicao && podeEditar && !ehSecretaria) itens.push({ rotulo: restituicao.rotulo, icone: 'undo', onClick: () => { mudarStatus(is, restituicao.status, `IS ${is.is}: ${restituicao.rotulo}.`); } });
    if (podeMinuta && mostraMinutaMsg(is)) itens.push({ rotulo: 'Minuta MSG', icone: 'mail', onClick: () => setMinuta(is) });
    // Os e-mails (agendamento, resultado, faltas, NAC) ficam no menu "Enviar e-mail" do cabeçalho; o resultado de
    // Benefícios também aqui, assim que a IS tem Nº do TIS (Assinaturas pendentes ou TIS assinado) e enquanto não foi enviado.
    if (podeEmails && resultadoBeneficiosDisponivel(is) && !resultadoBeneficiosEnviado(is)) itens.push({ rotulo: 'E-mail de resultado (Benefícios)', icone: 'mark_email_unread', onClick: () => setEnviandoBeneficios(is) });
    // E-mail de abertura, gerar guias de exames e enviar guias por e-mail (manual, qualquer IS elegível — não só
    // as importadas em lote, que já têm a pendência correspondente na Início).
    if (podeEmails && is.situacao === 'aberta' && !is.emailAberturaEnviadoEm && !is.emailAberturaPara) {
      itens.push({ rotulo: 'Enviar e-mail de abertura', icone: 'forward_to_inbox', onClick: () => setEnviandoAbertura(is) });
    }
    if (podeCadastrar && statusComGuiasExames(is.status) && temExamesMinimosIS(is) && situacaoGuias(is, true) === 'sem_guias') {
      itens.push({ rotulo: 'Gerar guias de exames', icone: 'lab_profile', onClick: () => setGerandoGuias(is) });
    }
    if (podeEmails && statusComGuiasExames(is.status) && is.guiasExames && !guiasEnviadasAoInspecionado(is)) {
      itens.push({ rotulo: 'Enviar e-mail com exames', icone: 'forward_to_inbox', onClick: () => setEnviandoGuiasEmail(is) });
    }
    if (podeAgendar && is.dataEntrevista && is.status !== 'cancelada' && !(is.agendaSincronizada && is.eventoAgendaId)) itens.push({ rotulo: 'Sincronizar com o Google Agenda', icone: 'sync', onClick: () => { sincronizar(is); } });
    // Reabrir IS concluída: função inspecoes.reabrir ou quem concluiu (apaga a Data da Conclusão e quem concluiu).
    if (podeEditar && podeReabrirIS(is, usuario?.uid, podeReabrir)) itens.push({ rotulo: 'Reabrir IS', icone: 'lock_open', onClick: () => { void reabrir(is); } });
    if (canUseFeature('inspecoes.cancelar', perfil) && podeCancelarIS(is, hoje)) itens.push({ rotulo: 'Cancelar IS', icone: 'cancel', perigo: true, onClick: () => setConfirmando({ tipo: 'cancelar', is }) });
    // Apagar IS (com tudo o que é dela, no servidor): função inspecoes.excluir, só IS não finalizada; o Admin apaga qualquer uma.
    if (ehAdmin || (canUseFeature('inspecoes.excluir', perfil) && is.situacao !== 'finalizada')) itens.push({ rotulo: 'Apagar IS', icone: 'delete', perigo: true, onClick: () => setApagando(is) });
    return itens;
  };

  // E-mail de agendamento: o 1º da fila cuja IS já está na lista (a gravação pode chegar um instante depois).
  // Sai da fila quando a IS mudou de data, foi cancelada ou o e-mail daquela data já foi enviado.
  const agendamentoAtual = useMemo(() => {
    const item = filaAgendamento[0];
    const is = item && lista?.find(i => i.id === item.isId);
    return item && is ? { item, is } : null;
  }, [filaAgendamento, lista]);
  useEffect(() => {
    if (!agendamentoAtual) return;
    const { item, is } = agendamentoAtual;
    const descartar = is.dataEntrevista === item.dataEntrevista
      ? !ehElegivelAgendamento(is) || agendamentoJaEnviado(is)
      // Reagendada de novo antes de responder: vale só o aviso mais novo da mesma IS.
      : filaAgendamento.slice(1).some(x => x.isId === item.isId);
    if (descartar) setFilaAgendamento(f => f.slice(1));
  }, [agendamentoAtual, filaAgendamento]);
  const proximoAgendamento = () => setFilaAgendamento(f => f.slice(1));

  // ----- apresentação -----

  const peritosFiltraveis = peritos;
  // ?email=tipo (links antigos): o menu "Enviar emails" mudou para a Início.
  const emailParam = searchParams.get('email');
  useEffect(() => {
    if (!emailParam) return;
    mudarURL({ email: null });
    if (podeEmails) navigate(`/?email=${encodeURIComponent(emailParam)}`, { replace: true });
  }, [emailParam]); // eslint-disable-line react-hooks/exhaustive-deps

  const nomePeritoFiltro = peritoParam ? (peritos.find(p => p.uid === peritoParam)?.usuario ?? 'Perito') : '';
  const souPerito = !!usuario && peritos.some(p => p.uid === usuario.uid);
  const abas: { id: Aba; rotulo: string; n: number }[] = [
    { id: 'ativas', rotulo: 'Ativas', n: contagens.ativas },
    { id: 'finalizadas', rotulo: 'Finalizadas', n: contagens.finalizadas },
  ];
  const badge = (n: number, alerta = false) => (
    <span className={`min-w-5 h-5 px-1.5 inline-flex items-center justify-center rounded-full text-xs font-bold tabular-nums ${alerta ? 'bg-wine text-white' : 'bg-thead text-ink-3 border border-line'}`}>{n}</span>
  );

  const conteudoLista = erroCarga ? (
    <p role="alert" className="bg-white rounded-xl border border-line md:border-0 md:border-t md:rounded-none p-6 text-sm font-semibold text-wine">{erroCarga}</p>
  ) : lista === null ? (
    <p className="bg-white rounded-xl border border-line md:border-0 md:border-t md:rounded-none p-10 text-center text-sm text-ink-3" role="status">Carregando inspeções…</p>
  ) : grupos.length === 0 ? (
    <div className="bg-white rounded-xl border border-line md:border-0 md:border-t md:rounded-none">
      <EmptyState
        icon="event_available" title="Nenhuma IS encontrada"
        description={lista.length === 0 ? 'Cadastre a primeira IS para começar.' : 'Ajuste os filtros, o período ou a busca.'}
        action={filtrosAtivos ? <Button variant="secondary" onClick={limparFiltros}>Limpar filtros</Button> : undefined}
      />
    </div>
  ) : (
    <TabelaAgendaIS
      grupos={grupos} hoje={hoje} peritos={peritos}
      nomeDe={is => nomeCurto(is.inspecionado)} omDe={omDe}
      onAbrir={abrirISTabela}
      podeTrocarPerito={is => !['cancelada', 'tis_assinado'].includes(is.status)}
      onTrocarPerito={podeAgendar ? is => setTrocandoPerito({ is, dataHora: is.dataEntrevista, modo: 'troca' }) : undefined}
      itensDe={itensDe}
      onCopiado={(rotulo, ok) => avisar(ok ? `${rotulo} copiado para a área de transferência.` : 'Não foi possível copiar; selecione o texto e copie manualmente.', ok ? 'success' : 'error')}
      avisosDe={avisosDoDia}
      livresDe={podeAgendar && !desktop && aba === 'ativas' ? livresDoGrupo : undefined}
      onAgendarHorario={podeAgendar ? setHorarioVazio : undefined}
      rodape={restantesFinalizadas > 0 ? (
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Button variant="ghost" size="sm" icon="expand_more" onClick={() => setLimiteFinalizadas(l => l + PAGINA_FINALIZADAS)}>
            Mostrar mais {Math.min(PAGINA_FINALIZADAS, restantesFinalizadas)} finalizadas
          </Button>
          <span className="text-xs text-ink-3 tabular-nums">{limiteFinalizadas} de {finalizadasBase.length}</span>
        </span>
      ) : undefined}
    />
  );

  return (
    <div className="flex flex-col flex-1">
      <Toast message={toast?.msg ?? null} tone={toast?.tone} />
      <Container size="data" className={`pt-0 md:pt-8 pb-4 md:pb-10 flex flex-col gap-4`}>
        <PageHeader
          title="Inspeções de Saúde"
          description="Cadastro, agenda e prazos das IS (exceto concursos)."
          actions={podeBloquear || podeCadastrar ? (
            <>
            {/* Celular (4b): ⋮ na topbar com os Bloqueios; Abrir IS vai para o FAB. */}
            {podeBloquear && (
              <span className="md:hidden">
                <MenuAcoes
                  rotulo="Mais ações"
                  itens={[{ rotulo: 'Bloqueios da agenda', icone: 'block', onClick: () => setBloqueiosAberto(true) }]}
                />
              </span>
            )}
            <div className="hidden md:flex items-center gap-2">
              {/* Desktop: ⋮ à esquerda do botão primário com os Bloqueios (não é mais um botão secundário). */}
              {podeBloquear && (
                <MenuAcoes
                  rotulo="Mais ações"
                  itens={[{ rotulo: 'Bloqueios da agenda', icone: 'block', onClick: () => setBloqueiosAberto(true) }]}
                />
              )}
              {podeCadastrar && (
                <MenuAcoes
                  rotulo="Abrir IS" botao={{ texto: 'Abrir IS', icone: 'add', primario: true }}
                  itens={[
                    { rotulo: 'Manualmente', icone: 'edit_note', onClick: () => setNovo({}) },
                    { rotulo: 'Enviar print', icone: 'photo_camera', onClick: () => setPorFoto(true) },
                    ...(ehAdmin ? [{ rotulo: 'Importar IS em lote (CSV)', icone: 'upload_file', onClick: () => setImportandoLote(true) }] : []),
                  ]}
                />
              )}
            </div>
            </>
          ) : undefined}
        />

        {visaoEfetiva === 'calendario' ? (
          erroCarga ? <p role="alert" className="bg-white rounded-xl border border-line p-6 text-sm font-semibold text-wine">{erroCarga}</p>
            : lista === null ? <p className="bg-white rounded-xl border border-line p-10 text-center text-sm text-ink-3" role="status">Carregando inspeções…</p>
              : (
                <CalendarioIS
                  inspecoes={lista} bloqueios={bloqueiosTodos} config={config} peritoUid="" diasConcursos={diasConcursos} souAdmin={ehAdmin}
                  controleVisao={<AlternarVisao value={visao} onChange={setVisao} />}
                  onAbrirConcurso={podeVerConcursos ? id => nav?.navigate(concursoPath(id)) : undefined}
                  onAbrir={abrirISCalendario}
                  onNovoNoHorario={podeAgendar ? setHorarioVazio : undefined}
                  onReagendar={podeAgendar ? reagendarArrastando : undefined}
                  onTrocarPerito={podeAgendar ? (is, dataHora) => setTrocandoPerito({ is, dataHora, modo: 'arraste' }) : undefined}
                  onAviso={avisar}
                />
              )
        ) : (
          <section aria-label="Lista de IS" className="md:bg-white md:border md:border-line md:rounded-xl md:overflow-clip">
            {/* Abas sublinhadas (AbasSublinhadas — ouro = ativa, contagem em pílula, dividem a largura no celular) · vista só com ícone (G2). */}
            <div className="flex items-end justify-between gap-2 border-b border-line -mx-4 px-4 md:mx-0 bg-white md:bg-transparent">
              <AbasSublinhadas<Aba>
                rotulo="Situação das IS" idBase="inspecoes" ativa={aba} onChange={irParaAba} linha={false}
                className="flex-1 md:flex-none -mb-px"
                abas={abas.map(t => ({ id: t.id, rotulo: t.rotulo, contagem: t.n }))}
              />
              {desktop && <div className="flex items-center gap-1 pb-1.5"><AlternarVisao value={visao} onChange={setVisao} /></div>}
            </div>

            {/* Busca (SearchField cheio, 44) → UMA linha de chips roláveis (BarraFiltros); sem lupa contornada (NV3). */}
            <BarraFiltros
              className="py-4 md:py-3 md:px-4 md:flex-row md:items-center md:gap-2"
              busca={busca} onBusca={setBusca} rotuloBusca="Buscar IS" placeholder="Nº da IS, inspecionado, NIP ou finalidade"
              rotuloFiltros="Filtros das IS"
              filtros={<>
                {(contagens.atrasadas > 0 || situacao === 'atrasadas') && (
                  <FilterChip ativo={situacao === 'atrasadas'} icon="warning" onAlternar={() => alternarSituacao('atrasadas')}>
                    Atrasadas {badge(contagens.atrasadas, true)}
                  </FilterChip>
                )}
                {situacao && ROTULO_SITUACAO_URL[situacao] && (
                  <FilterChip ativo icon={ROTULO_SITUACAO_URL[situacao]!.icone} onAlternar={() => mudarURL({ situacao: null })}>
                    {ROTULO_SITUACAO_URL[situacao]!.rotulo}
                  </FilterChip>
                )}
                {ampParam && (
                  <FilterChip ativo icon="groups" onAlternar={() => mudarURL({ amp: null })}>Médicos {ampParam}</FilterChip>
                )}
                <FilterChip ativo={situacao === 'sem_agendamento'} icon="event_busy" onAlternar={() => alternarSituacao('sem_agendamento')}>
                  Sem agendamento {badge(contagens.semAgendamento)}
                </FilterChip>
                {(souPerito || minhas) && (
                  <FilterChip ativo={minhas} icon="person" onAlternar={() => mudarURL({ minhas: minhas ? null : '1', perito: null })}>Minhas</FilterChip>
                )}
                <FiltroPopover variante="chip" nome="Perito" icone="stethoscope" resumo={nomePeritoFiltro || 'Perito'} ativo={!!peritoParam}>
                  {fechar => (
                    <fieldset>
                      <legend className="sr-only">Perito</legend>
                      {[{ uid: '', usuario: 'Todos os peritos' }, ...peritosFiltraveis].map(p => (
                        <label key={p.uid || 'todos'} className="flex items-center gap-3 min-h-10 px-3 cursor-pointer hover:bg-thead">
                          <input
                            type="radio" name="inspecoes-perito" className="w-5 h-5 shrink-0 accent-navy" checked={peritoParam === p.uid && !minhas || (!p.uid && !peritoParam && !minhas)}
                            onChange={() => { mudarURL({ perito: p.uid || null, minhas: null }); fechar(); }}
                          />
                          <span className={`text-sm ${peritoParam === p.uid ? 'font-bold text-navy' : 'font-semibold text-ink'}`}>{p.usuario}</span>
                        </label>
                      ))}
                    </fieldset>
                  )}
                </FiltroPopover>
                {finalidadesDisponiveis.length > 0 && (
                  <FiltroPopover variante="chip" nome="Finalidade" icone="flag" resumo={finalidadeParam || 'Finalidade'} ativo={!!finalidadeParam}>
                    {fechar => (
                      <fieldset>
                        <legend className="sr-only">Finalidade</legend>
                        {[{ valor: '', rotulo: 'Todas as finalidades' }, ...finalidadesDisponiveis.map(f => ({ valor: f, rotulo: f }))].map(opt => (
                          <label key={opt.valor || 'todas'} className="flex items-center gap-3 min-h-10 px-3 cursor-pointer hover:bg-thead">
                            <input
                              type="radio" name="inspecoes-finalidade" className="w-5 h-5 shrink-0 accent-navy"
                              checked={finalidadeParam === opt.valor}
                              onChange={() => { mudarURL({ finalidade: opt.valor || null }); fechar(); }}
                            />
                            <span className={`text-sm ${finalidadeParam === opt.valor ? 'font-bold text-navy' : 'font-semibold text-ink'}`}>{opt.rotulo}</span>
                          </label>
                        ))}
                      </fieldset>
                    )}
                  </FiltroPopover>
                )}
                <FiltroPeriodo variante="chip" value={periodo} onChange={setPeriodo} onLimpar={() => setPeriodo(null)} />
              </>}
            />

            <div id="inspecoes-painel" role="tabpanel" aria-labelledby={`inspecoes-aba-${aba}`}>{conteudoLista}</div>
          </section>
        )}
      </Container>

      {/* Celular: FAB "+" (4d) com Abrir IS manual · Abrir IS pelo print do SINAIS · Bloqueios. */}
      <FabAcoes acoes={[
        { id: 'abrir-is', rotulo: 'Abrir IS', ariaLabel: 'Abrir IS manualmente', icone: 'add', onClick: () => setNovo({}), permitido: podeCadastrar },
        { id: 'is-print', rotulo: 'Abrir IS', ariaLabel: 'Abrir IS pelo print do SINAIS', icone: 'photo_camera', onClick: () => setPorFoto(true), permitido: podeCadastrar },
      ]} />

      {novo && usuario && (
        <InspecaoForm
          militares={militares} peritos={peritos} config={config} bloqueios={bloqueiosTodos} inspecoes={lista ?? []}
          usuario={{ uid: usuario.uid, usuario: usuario.usuario, perfil: usuario.perfil }}
          podeCadastrarInspecionado={podeCadastrarInspecionado} podeAgendar={podeAgendar}
          inicial={novo} onClose={() => setNovo(null)} onCriada={aoCriada}
        />
      )}

      {posCriacao && (
        <PosCriacaoIS
          key={posCriacao.is.id}
          is={posCriacao.is} dados={posCriacao.dados} podeEmails={podeEmails}
          militar={militares.find(m => m.id === posCriacao.is.inspecionadoId)}
          onAviso={avisar} onFim={fimPosCriacao}
        />
      )}

      {porFoto && usuario && (
        <ISPorFotoForm
          militares={militares} peritos={peritos} config={config} bloqueios={bloqueiosTodos} inspecoes={lista ?? []}
          usuario={{ uid: usuario.uid, usuario: usuario.usuario, perfil: usuario.perfil }}
          podeCadastrarInspecionado={podeCadastrarInspecionado} onClose={() => setPorFoto(false)} onGravada={aoGravarPorFoto} onConcluido={aoConcluirPorFoto}
        />
      )}

      {importandoLote && ehAdmin && usuario && (
        <ImportarLoteISDialog
          militares={militares} peritos={peritos} config={config} bloqueios={bloqueiosTodos} inspecoes={lista ?? []} usuario={usuario.usuario} uid={usuario.uid}
          onClose={() => setImportandoLote(false)}
          onConcluido={n => avisar(`${n} IS importada${n !== 1 ? 's' : ''} em lote.`)}
        />
      )}

      {detalhe && (
        <InspecaoDetalhe
          inspecao={detalhe}
          om={omDe(detalhe)}
          permissoes={{ editar: podeEditar, minuta: podeMinuta, parecer: podeParecer, entrevista: podeGravarEntrevista, exames: podeEnviarExames, reabrir: podeReabrir }}
          onClose={() => setDetalheId(null)}
          onMinuta={() => setMinuta(detalhe)}
          onSolicitarParecer={() => setParecerPara({ is: detalhe })}
          onDuplicarParecer={p => setParecerPara({ is: detalhe, inicial: p })}
          onSituacaoMudou={is => { sincronizarAgendaIS(is).then(r => { if (!r.ok) avisar(`IS atualizada, mas o Google Agenda não: ${r.erro}`, 'error'); }); }}
          onAviso={avisar}
          emails={(
            <EmailsDaIS
              is={detalhe} om={omDe(detalhe)} hoje={hoje} podeEnviar={podeEmails}
              onEnviarAgendamento={is => setFilaAgendamento(f => [...f, { isId: is.id, dataEntrevista: is.dataEntrevista, origem: 'menu' }])}
              onEnviarResultado={setEnviandoResultado}
              onEnviarResultadoBeneficios={setEnviandoBeneficios}
              onAviso={avisar}
            />
          )}
        />
      )}

      {trocandoPerito && (
        <TrocarPeritoDialog
          inspecao={trocandoPerito.is} dataHora={trocandoPerito.dataHora} modo={trocandoPerito.modo} peritos={peritos} config={config} bloqueios={bloqueiosTodos} inspecoes={lista ?? []} souAdmin={ehAdmin}
          onClose={() => setTrocandoPerito(null)} onConcluido={(msg, tom) => { setTrocandoPerito(null); avisar(msg, tom); }}
        />
      )}

      {horarioVazio && (
        <AgendarNoHorarioDialog
          dataHora={horarioVazio} peritoFiltro="" inspecoes={lista ?? []} peritos={peritos} config={config} bloqueios={bloqueiosTodos} souAdmin={ehAdmin}
          podeCadastrar={podeCadastrar && (ehAdmin || horarioVazio.slice(0, 10) >= hoje)}
          onNova={() => { setNovo({ dataEntrevista: horarioVazio }); setHorarioVazio(null); }}
          onClose={() => setHorarioVazio(null)}
          onAgendada={(msg, tom) => { setHorarioVazio(null); avisar(msg, tom); }}
        />
      )}

      {agendando && (
        <AgendarDialog
          inspecao={agendando} peritos={peritos} config={config} bloqueios={bloqueiosTodos} inspecoes={lista ?? []} souAdmin={ehAdmin}
          onClose={() => setAgendando(null)} onAgendada={(msg, tom) => { setAgendando(null); avisar(msg, tom); }}
        />
      )}

      {minuta && (minuta.status === 'cancelada' ? (
        <MinutaDialog
          titulo={`Minuta de cancelamento — IS ${minuta.is}`}
          textoInicial={minuta.minutaCancelamento || minutaCancelamento(dadosMinuta(minuta))}
          confirmar={temMinutaFaltaPendente(minuta) ? {
            rotulo: 'Marcar minuta como enviada', icone: 'mark_email_read',
            aviso: 'Copia a minuta e tira a pendência "Minuta MSG de cancelamento por falta".',
            onConfirmar: async texto => {
              await marcarMinutaFaltaEnviada(minuta, texto);
              avisar(`IS ${minuta.is}: minuta de cancelamento por falta marcada como enviada.`);
              setMinuta(null);
            },
          } : undefined}
          onClose={() => setMinuta(null)} onAviso={avisar}
        />
      ) : (
        <MinutaDialog
          titulo={`Minuta MSG — IS ${minuta.is}`}
          textoInicial={minutaResultadoDaIS(minuta, { om: omDe(minuta), vinculo: vinculoDe(minuta) })}
          sugerirDestinatarios={async () => {
            const s = await sugerirDestinatariosIA({
              finalidade: minuta.finalidade, grupoFinalidade: minuta.grupoFinalidade, vinculo: vinculoDe(minuta),
              posto: postoDoInspecionado(minuta.inspecionado), laudo: minuta.laudo || '',
            });
            return s && {
              para: s.para, info: s.info,
              origem: `Linha: ${s.finalidadeIS} › ${s.situacaoInspecionado} › ${s.laudo}.${s.justificativa ? ` ${s.justificativa}` : ''}`,
            };
          }}
          onClose={() => setMinuta(null)} onAviso={avisar}
        />
      ))}

      {agendamentoAtual && agendamentoAtual.is.dataEntrevista === agendamentoAtual.item.dataEntrevista && ehElegivelAgendamento(agendamentoAtual.is) && !agendamentoJaEnviado(agendamentoAtual.is) && (
        <EnviarAgendamentoDialog
          key={`${agendamentoAtual.item.isId}|${agendamentoAtual.item.dataEntrevista}`}
          inspecao={agendamentoAtual.is} origem={agendamentoAtual.item.origem} om={omDe(agendamentoAtual.is)}
          emailCadastrado={emailDoInspecionado(militares.find(m => m.id === agendamentoAtual.is.inspecionadoId))}
          onClose={proximoAgendamento}
          onEnviado={(msg, tom) => { proximoAgendamento(); avisar(msg, tom); }}
        />
      )}

      {enviandoResultado && (
        <EnviarResultadoDialog
          inspecao={enviandoResultado}
          emailCadastrado={emailDoInspecionado(militares.find(m => m.id === enviandoResultado.inspecionadoId))}
          onClose={() => setEnviandoResultado(null)}
          onEnviado={(msg, tom) => { setEnviandoResultado(null); avisar(msg, tom); }}
        />
      )}

      {enviandoBeneficios && (
        <EnviarResultadoBeneficiosDialog
          inspecao={lista?.find(i => i.id === enviandoBeneficios.id) ?? enviandoBeneficios}
          militar={militares.find(m => m.id === enviandoBeneficios.inspecionadoId)}
          emailCadastrado={emailDoInspecionado(militares.find(m => m.id === enviandoBeneficios.inspecionadoId))}
          onClose={() => setEnviandoBeneficios(null)}
          onEnviado={(msg, tom) => { setEnviandoBeneficios(null); avisar(msg, tom); }}
        />
      )}

      {enviandoAbertura && (
        <EnviarAberturaDialog
          inspecao={enviandoAbertura}
          emailCadastrado={emailDoInspecionado(militares.find(m => m.id === enviandoAbertura.inspecionadoId))}
          comExamesMinimos={temExamesMinimosIS(enviandoAbertura)}
          onClose={() => setEnviandoAbertura(null)}
          onEnviado={(msg, tom) => { setEnviandoAbertura(null); avisar(msg, tom); }}
        />
      )}

      {gerandoGuias && (
        <GerarGuiasDialog
          is={gerandoGuias} militar={militares.find(m => m.id === gerandoGuias.inspecionadoId)}
          onClose={() => setGerandoGuias(null)}
          onConcluido={r => {
            const is = gerandoGuias; setGerandoGuias(null);
            if (r.gerado) { avisar(`Guias de exames da IS ${is.is} geradas.`); setPerguntarEnviarGuias(is); }
            else avisar(r.motivo || `Esta IS não tem guias de exames.`, 'error');
          }}
        />
      )}

      {perguntarEnviarGuias && (
        <EnviarGuiasDialog
          inspecao={perguntarEnviarGuias}
          emailCadastrado={emailDoInspecionado(militares.find(m => m.id === perguntarEnviarGuias.inspecionadoId))}
          perguntar
          onClose={() => setPerguntarEnviarGuias(null)}
          onEnviado={msg => { setPerguntarEnviarGuias(null); avisar(msg); }}
        />
      )}

      {enviandoGuiasEmail && (
        <EnviarGuiasDialog
          inspecao={enviandoGuiasEmail}
          emailCadastrado={emailDoInspecionado(militares.find(m => m.id === enviandoGuiasEmail.inspecionadoId))}
          onClose={() => setEnviandoGuiasEmail(null)}
          onEnviado={msg => { setEnviandoGuiasEmail(null); avisar(msg); }}
        />
      )}

      {parecerPara && (
        <NovoParecerForm
          inicial={parecerPara.inicial}
          prefill={{ militarId: parecerPara.is.inspecionadoId, finalidade: parecerPara.is.finalidade }}
          vinculoIS={{ isId: parecerPara.is.id, is: parecerPara.is.is }}
          onClose={() => setParecerPara(null)}
          onGerado={nome => { aoParecerGerado(parecerPara.is, nome); }}
        />
      )}

      {confirmando && (
        <ConfirmDialog
          title={confirmando.tipo === 'falta' ? 'Falta' : 'Cancelar IS'}
          message={confirmando.tipo === 'falta'
            ? <>Registrar falta na <strong>IS {confirmando.is.is}</strong> ({nomeCurto(confirmando.is.inspecionado)})? A IS será <strong>cancelada por falta e finalizada</strong>, com "{OBS_CANCELADA_FALTA}" nas observações, e fica pendente a Minuta MSG de cancelamento por falta.</>
            : <>Cancelar a <strong>IS {confirmando.is.is}</strong> ({nomeCurto(confirmando.is.inspecionado)})?</>}
          confirmLabel={confirmando.tipo === 'falta' ? 'Registrar falta' : 'Cancelar IS'} cancelLabel="Voltar"
          destructive={confirmando.tipo === 'cancelar'} onConfirm={confirmarAcao} onCancel={() => setConfirmando(null)}
        />
      )}

      {apagando && (
        <ConfirmDialog
          title="Apagar IS"
          message={<>Apagar definitivamente a <strong>IS {apagando.is}</strong> ({nomeCurto(apagando.inspecionado)})? Também são apagados tudo o que é dela: exames, entrevistas, e-mails e mensagens registradas, guias, pedidos de parecer vinculados, o horário reservado e o evento no Google Agenda. Esta ação não pode ser desfeita.</>}
          confirmLabel="Apagar" destructive onConfirm={confirmarApagar} onCancel={() => setApagando(null)}
        />
      )}

      {bloqueiosAberto && usuario && (
        <BloqueiosDialog
          peritos={peritosFiltraveis} config={config} bloqueios={bloqueios}
          usuario={{ uid: usuario.uid, usuario: usuario.usuario, perfil: usuario.perfil }}
          onClose={() => setBloqueiosAberto(false)} onAviso={avisar}
        />
      )}
    </div>
  );
};
