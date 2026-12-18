// Ficheiro: components/inspecoes/TabelaAgendaIS.tsx
// Lista das Inspeções de Saúde (auditoria v3, 2b · I4–I8 · 4g).
// Desktop: UMA tabela com colgroup fixo — Quando · IS · Inspecionado · Finalidade · Status · Perito (avatar) · ⋮ —
// e os grupos (Hoje, cada próximo dia, Entrevistados aguardando conclusão, Abertas sem agendamento; ou meses, na aba
// Finalizadas) como linhas de cabeçalho dentro dela: as colunas ficam alinhadas entre grupos (I7). A coluna Quando
// não repete o que o cabeçalho do grupo já diz (I6). Clique na linha (ou no nº da IS) abre o detalhe; clique no nome
// copia o nome completo; clique no perito troca o perito.
// Celular: um cartão por grupo, com o dia no cabeçalho, os avisos do dia (bloqueios, turno de concurso, férias) e,
// para quem agenda, linhas tracejadas "HH:MM livre · Agendar" entre as IS do dia.
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'motion/react';
import { MenuAcoes, type ItemMenu } from '../ui/MenuAcoes';
import { StatusTag } from '../ui/StatusTag';
import { AgendaDia, LinhaAgenda } from '../ui/AgendaDia';
import type { InspecaoRecord } from '../../services/firestoreInspecoes';
import type { PeritoIS } from '../../services/peritosIS';
import { useUrlArquivo } from '../../services/arquivosStorage';
import { iniciaisDe } from '../ui/AvatarRadioGroup';
import { copiarTexto } from './CampoCopiavel';
import { prazoIS, quandoIS, statusListaIS, type GrupoIS, type TipoGrupoIS } from './listaIS';

/** Aviso no cabeçalho de um dia (bloqueio, turno de concurso, férias). */
export interface AvisoDiaIS { chave: string; icone: string; texto: string }

export interface TabelaAgendaISProps {
  grupos: GrupoIS[];
  hoje: string;
  nomeDe: (is: InspecaoRecord) => string;
  /** Peritos do AMP: de onde sai a foto do avatar (por uid). Sem foto, mostra as iniciais. */
  peritos?: PeritoIS[];
  omDe: (is: InspecaoRecord) => string | undefined;
  onAbrir: (is: InspecaoRecord) => void;
  /** Ausente = sem permissão para trocar o perito desta IS. */
  onTrocarPerito?: (is: InspecaoRecord) => void;
  podeTrocarPerito: (is: InspecaoRecord) => boolean;
  itensDe: (is: InspecaoRecord) => ItemMenu[];
  /** Resultado de uma cópia feita pelo menu "Copiar" (clique direito na linha), para o aviso da página. */
  onCopiado?: (rotulo: string, ok: boolean) => void;
  /** Avisos do cabeçalho de um dia (AAAA-MM-DD). */
  avisosDe?: (data: string) => AvisoDiaIS[];
  /** Celular, quem agenda: horário livre a mostrar logo depois de cada IS do dia (id da IS → hh:mm). */
  livresDe?: (g: GrupoIS) => Map<string, string>;
  onAgendarHorario?: (dataHora: string) => void;
  /** Abaixo da lista (ex.: "Mostrar mais"). */
  rodape?: React.ReactNode;
}

const PONTO: Record<TipoGrupoIS, string> = { dia: 'bg-navy', aguardando: 'bg-gold-ink', abertas: 'bg-ink-3', mes: 'bg-ink-4' };

/** Foto do perito (ou iniciais), sem tooltip nem animação própria — usada tanto no avatar único quanto na pilha da junta. */
const FotoPerito: React.FC<{ nome: string; imageProfile?: string; className?: string }> = ({ nome, imageProfile, className = '' }) => {
  const { src } = useUrlArquivo(imageProfile);
  const iniciais = iniciaisDe(nome);
  return src
    ? <img src={src} alt="" className={`w-8 h-8 rounded-full object-cover border border-line ${className}`} />
    : <span aria-hidden="true" className={`w-8 h-8 rounded-full bg-navy text-white text-xs font-bold flex items-center justify-center ${className}`}>{iniciais || <span className="material-symbols-outlined text-[18px]">person</span>}</span>;
};

/** Avatar do perito (foto ou iniciais), que cresce com uma mola ao passar o mouse ou focar, com tooltip do nome. */
const AvatarPerito: React.FC<{ nome: string; imageProfile?: string }> = ({ nome, imageProfile }) => {
  const reduzirMovimento = useReducedMotion();
  return (
    <span className="relative inline-flex group/perito z-0 hover:z-10 focus-within:z-10">
      <motion.span
        className="inline-flex"
        style={{ transformOrigin: 'center' }}
        whileHover={reduzirMovimento ? undefined : { scale: 2.2 }}
        whileFocus={reduzirMovimento ? undefined : { scale: 2.2 }}
        transition={{ type: 'spring', stiffness: 400, damping: 20 }}
      >
        <FotoPerito nome={nome} imageProfile={imageProfile} />
      </motion.span>
      <span
        role="tooltip"
        className="pointer-events-none absolute left-1/2 bottom-full mb-1 -translate-x-1/2 z-20 whitespace-nowrap rounded-md bg-navy px-2 py-1 text-xs font-semibold text-white shadow-lg opacity-0 transition-opacity group-hover/perito:opacity-100 group-focus-within/perito:opacity-100"
      >
        {nome}
      </span>
    </span>
  );
};

/** Avatares de uma junta (2+ peritos agendados juntos): empilhados com sobreposição parcial (efeito baralho);
 * ao passar o mouse ou focar, todos crescem juntos (cascata, sem se desencontrar como no avatar único); o
 * tooltip mostra "JRS" em vez dos nomes individuais. */
const AvataresJunta: React.FC<{ peritos: { nome: string; imageProfile?: string }[] }> = ({ peritos }) => {
  const reduzirMovimento = useReducedMotion();
  return (
    <span className="relative inline-flex group/perito z-0 hover:z-10 focus-within:z-10">
      <motion.span
        className="inline-flex items-center"
        style={{ transformOrigin: 'center' }}
        whileHover={reduzirMovimento ? undefined : { scale: 1.6 }}
        whileFocus={reduzirMovimento ? undefined : { scale: 1.6 }}
        transition={{ type: 'spring', stiffness: 400, damping: 20 }}
      >
        {peritos.map((p, i) => (
          <FotoPerito key={i} nome={p.nome} imageProfile={p.imageProfile} className={`ring-2 ring-white ${i > 0 ? '-ml-3' : ''}`} />
        ))}
      </motion.span>
      <span
        role="tooltip"
        className="pointer-events-none absolute left-1/2 bottom-full mb-1 -translate-x-1/2 z-20 whitespace-nowrap rounded-md bg-navy px-2 py-1 text-xs font-semibold text-white shadow-lg opacity-0 transition-opacity group-hover/perito:opacity-100 group-focus-within/perito:opacity-100"
      >
        JRS
      </span>
    </span>
  );
};

const ICONE_GRUPO: Record<Exclude<TipoGrupoIS, 'dia'>, string> = { aguardando: 'pending_actions', abertas: 'event_busy', mes: 'event_available' };

interface ItemCopiar { rotulo: string; valor: string }
interface EstadoMenuContexto { x: number; y: number; itens: ItemCopiar[] }

/** Menu "Copiar" que abre no clique direito, na posição do ponteiro. Fecha com Esc, clique fora ou rolagem. */
const MenuContextoLinha: React.FC<{ estado: EstadoMenuContexto; onFechar: () => void; onCopiar: (item: ItemCopiar) => void }> = ({ estado, onFechar, onCopiar }) => {
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    menu.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const fora = (e: MouseEvent) => { if (!menu.current?.contains(e.target as Node)) onFechar(); };
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onFechar(); } };
    const soltar = () => onFechar();
    document.addEventListener('mousedown', fora);
    document.addEventListener('keydown', tecla, true);
    window.addEventListener('scroll', soltar, true);
    window.addEventListener('resize', soltar);
    return () => {
      document.removeEventListener('mousedown', fora);
      document.removeEventListener('keydown', tecla, true);
      window.removeEventListener('scroll', soltar, true);
      window.removeEventListener('resize', soltar);
    };
  }, [estado, onFechar]);

  const altura = estado.itens.length * 40 + 8;
  const top = Math.min(estado.y, window.innerHeight - altura - 8);
  const left = Math.min(estado.x, window.innerWidth - 220 - 8);

  return createPortal(
    <div ref={menu} role="menu" aria-label="Copiar" style={{ position: 'fixed', top, left }} className="z-dialog min-w-[200px] bg-white border border-line rounded-lg shadow-xl py-1">
      {estado.itens.map(item => (
        <button
          key={item.rotulo} type="button" role="menuitem"
          onClick={() => { onFechar(); onCopiar(item); }}
          className="w-full min-h-10 px-4 py-1.5 flex items-center gap-3 text-sm font-semibold text-left text-ink hover:bg-thead focus:bg-thead focus:outline-none"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">content_copy</span>
          Copiar {item.rotulo}
        </button>
      ))}
    </div>,
    document.body,
  );
};

export const TabelaAgendaIS: React.FC<TabelaAgendaISProps> = ({
  grupos, hoje, nomeDe, peritos, omDe, onAbrir, onTrocarPerito, podeTrocarPerito, itensDe, onCopiado, avisosDe, livresDe, onAgendarHorario, rodape,
}) => {
  const [menuContexto, setMenuContexto] = useState<EstadoMenuContexto | null>(null);

  const abrirMenuContexto = (e: React.MouseEvent, is: InspecaoRecord) => {
    e.preventDefault();
    e.stopPropagation();
    const nome = nomeDe(is);
    const itens: ItemCopiar[] = [
      { rotulo: 'IS', valor: String(is.is) },
      { rotulo: 'NIP', valor: is.inspecionadoId },
      { rotulo: 'Nome', valor: nome },
    ];
    if (is.tis?.trim()) itens.push({ rotulo: 'TIS', valor: is.tis.trim() });
    setMenuContexto({ x: e.clientX, y: e.clientY, itens });
  };

  const copiarItem = async (item: ItemCopiar) => { onCopiado?.(item.rotulo, await copiarTexto(item.valor)); };
  const perito = (is: InspecaoRecord) => {
    if (!is.peritoNome) return null;
    const junta = is.peritosJunta && is.peritosJunta.length > 1 ? is.peritosJunta : null;
    const avatar = junta
      ? <AvataresJunta peritos={junta.map(p => ({ nome: p.nome, imageProfile: peritos?.find(x => x.uid === p.uid)?.imageProfile }))} />
      : <AvatarPerito nome={is.peritoNome} imageProfile={peritos?.find(p => p.uid === is.peritoUid)?.imageProfile} />;
    const rotulo = junta ? `JRS: ${junta.map(p => p.nome).join(', ')}` : `Perito ${is.peritoNome}`;
    if (onTrocarPerito && podeTrocarPerito(is) && (is.peritoNome || is.dataEntrevista)) {
      return (
        <button
          type="button" onClick={e => { e.stopPropagation(); onTrocarPerito(is); }} aria-label={`${rotulo}. Trocar perito da IS ${is.is}`}
          className="rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
        >
          {avatar}
        </button>
      );
    }
    return <span aria-label={rotulo}>{avatar}</span>;
  };

  return (
    <>
      {/* Desktop: uma tabela só; os grupos são linhas de cabeçalho (colunas alinhadas entre grupos). */}
      <table className="hidden md:table w-full table-fixed text-sm">
        <caption className="sr-only">Inspeções de Saúde</caption>
        <colgroup>
          <col className="w-24" />
          <col className="w-20" />
          <col className="w-72" />
          <col className="w-48" />
          <col className="w-44" />
          <col className="w-16" />
          <col className="w-12" />
        </colgroup>
        <thead>
          <tr className="bg-thead text-xs text-ink-3 text-left border-y border-line">
            <th scope="col" className="px-4 py-2 font-semibold">Quando</th>
            <th scope="col" className="px-2 py-2 font-semibold">IS</th>
            <th scope="col" className="px-2 py-2 font-semibold">Inspecionado</th>
            <th scope="col" className="px-2 py-2 font-semibold">Finalidade</th>
            <th scope="col" className="px-2 py-2 font-semibold">Status</th>
            <th scope="col" className="px-2 py-2 font-semibold">Perito</th>
            <th scope="col"><span className="sr-only">Ações</span></th>
          </tr>
        </thead>
        {grupos.map(g => {
          const avisos = g.data && avisosDe ? avisosDe(g.data) : [];
          const ehHoje = g.data === hoje;
          return (
            <tbody key={g.chave}>
              <tr className="bg-navy/10 border-t-2 border-navy first:border-t-0">
                <th scope="rowgroup" colSpan={7} className="px-4 py-3 text-left font-normal">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${ehHoje ? 'bg-gold' : PONTO[g.tipo]}`} aria-hidden="true" />
                    <span className="text-sm font-bold text-navy first-letter:uppercase">{g.titulo}</span>
                    <span className="text-xs font-semibold text-ink-3">{g.dica}</span>
                    {avisos.map(a => (
                      <span key={a.chave} className="inline-flex items-center gap-1 text-xs font-semibold text-ink-3">
                        <span aria-hidden="true">·</span>
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">{a.icone}</span>{a.texto}
                      </span>
                    ))}
                  </span>
                </th>
              </tr>
              {g.itens.map(is => {
                const st = statusListaIS(is, hoje);
                const nome = nomeDe(is);
                const itens = itensDe(is);
                const q = quandoIS(is, g.tipo, hoje);
                return (
                  <tr
                    key={is.id} onClick={() => onAbrir(is)} onContextMenu={e => abrirMenuContexto(e, is)}
                    className="border-t border-line cursor-pointer hover:bg-thead/60 transition-colors"
                  >
                    <td className="px-4 py-2 leading-tight">
                      <span className="block font-bold text-navy tabular-nums whitespace-nowrap">{q.linha1}</span>
                      {q.linha2 && g.tipo !== 'dia' && <span className="block text-xs text-ink-3 tabular-nums whitespace-nowrap">{q.linha2}</span>}
                    </td>
                    <td className="px-2 py-1.5">
                      <button type="button" onClick={e => { e.stopPropagation(); onAbrir(is); }} aria-label={`Abrir IS ${is.is}`} className="font-bold text-navy tabular-nums rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold">
                        {is.is}
                      </button>
                    </td>
                    <td className="px-2 py-1.5 leading-tight min-w-0">
                      {(() => {
                        const om = omDe(is);
                        const texto = om ? `${nome} (${om})` : nome;
                        return <span className="block max-w-full font-semibold text-navy truncate" title={texto}>{texto}</span>;
                      })()}
                    </td>
                    <td className="px-2 py-1.5 align-top">
                      <span className="block text-xs text-ink leading-snug break-words">{is.finalidade}</span>
                    </td>
                    <td className="px-2 py-1.5 min-w-0"><StatusTag tone={st.tom} title={st.rotulo} className="max-w-full truncate">{st.rotulo}</StatusTag></td>
                    <td className="px-2 py-1.5 min-w-0" onClick={e => e.stopPropagation()}>{perito(is)}</td>
                    <td className="pr-2 py-1.5 text-right" onClick={e => e.stopPropagation()}>
                      {itens.length > 0 && <MenuAcoes size="sm" rotulo={`Ações da IS ${is.is}`} itens={itens} />}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          );
        })}
      </table>
      {rodape && <div className="hidden md:block border-t border-line px-4 py-2">{rodape}</div>}

      {/* Celular: AgendaDia/LinhaAgenda — faixa do dia (círculo + resumo), avisos do dia, hora à esquerda, status abaixo do
          nome, ⋮ ao lado; para quem agenda, linhas tracejadas "HH:MM livre · Agendar" entre as IS do dia. */}
      <div className="md:hidden flex flex-col gap-4">
        {grupos.map(g => {
          const avisos = g.data && avisosDe ? avisosDe(g.data) : [];
          const livres = g.data && livresDe ? livresDe(g) : null;
          return (
            <AgendaDia
              key={g.chave} titulo={g.titulo} resumo={g.dica} data={g.data || undefined} hoje={g.data === hoje}
              icone={g.data ? undefined : ICONE_GRUPO[g.tipo as Exclude<TipoGrupoIS, 'dia'>]} avisos={avisos}
            >
              {g.itens.map(is => {
                const st = statusListaIS(is, hoje);
                const itens = itensDe(is);
                const q = quandoIS(is, g.tipo, hoje);
                const prazo = prazoIS(is, hoje);
                const livre = livres?.get(is.id);
                const hora = g.tipo === 'dia'
                  ? q.linha1
                  : prazo
                    ? <span className={prazo.atrasada ? 'text-wine' : ''}>{q.linha2}</span>
                    : <>{q.linha1}{q.linha2 && <span className="block text-xs font-medium text-ink-3">{q.linha2}</span>}</>;
                return (
                  <React.Fragment key={is.id}>
                    <LinhaAgenda
                      hora={hora} nome={nomeDe(is)} onAbrir={() => onAbrir(is)} ariaLabel={`Abrir IS ${is.is}`}
                      meta={<>{[is.finalidade, is.peritoNome].filter(Boolean).join(' · ')}{prazo && <span className={prazo.atrasada ? 'font-semibold text-wine' : ''}> · {prazo.texto}</span>}</>}
                      status={<StatusTag tone={st.tom}>{st.rotulo}</StatusTag>}
                      acaoExtra={itens.length > 0 ? <MenuAcoes rotulo={`Ações da IS ${is.is}`} itens={itens} /> : undefined}
                    />
                    {livre && onAgendarHorario && g.data && (
                      <li className="px-4 py-2">
                        <button
                          type="button" onClick={() => onAgendarHorario(`${g.data}T${livre}`)}
                          className="w-full min-h-11 flex items-center gap-2 px-3 rounded-lg border border-dashed border-line text-sm font-semibold text-navy hover:bg-thead focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
                        >
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
                          <span className="tabular-nums">{livre}</span> livre · Agendar
                        </button>
                      </li>
                    )}
                  </React.Fragment>
                );
              })}
            </AgendaDia>
          );
        })}
        {rodape && <div className="px-1">{rodape}</div>}
      </div>
      {menuContexto && (
        <MenuContextoLinha estado={menuContexto} onFechar={() => setMenuContexto(null)} onCopiar={copiarItem} />
      )}
    </>
  );
};
