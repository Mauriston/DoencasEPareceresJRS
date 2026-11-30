// Ficheiro: components/ui/AgendaDia.tsx
// Agenda do celular agrupada por dia (auditoria v3.2, CG3 — arquétipo "Agenda"). Extraído do cartão do dia de
// components/inspecoes/TabelaAgendaIS.tsx (que continua com o seu — a aplicação nas páginas é outra fase).
// <AgendaDia> = card com a faixa `thead` (círculo do dia — hoje em navy — + título + resumo), avisos opcionais e as linhas;
// <LinhaAgenda> = hora à esquerda (52 px, tabular-nums), nome (14/700, até 2 linhas, nunca truncate), meta 12/500 e o
// status ABAIXO do nome; `›` quando abre; `⋮` só se há ações e a linha não abre. Em ≥ md use a tabela da página
// (sem calendário em grade abaixo de 768 px).
import React from 'react';
import { Card } from './Card';
import { MenuAcoes, type ItemMenu } from './MenuAcoes';
import { diaDoMes } from '../../utils/abasUi';

export const NumeroDia: React.FC<{ data: string; hoje?: boolean }> = ({ data, hoje = false }) => (
  <span aria-hidden="true" className={`inline-flex items-center justify-center shrink-0 w-10 h-10 rounded-full font-heading font-bold leading-none text-h3 tabular-nums ${hoje ? 'bg-navy text-white' : 'bg-white text-navy border border-line'}`}>
    {diaDoMes(data)}
  </span>
);

interface AgendaDiaProps {
  /** Título do grupo ("Hoje, segunda", "Abertas sem agendamento"). */
  titulo: string;
  /** Resumo ("3 inspeções · 1 livre"). */
  resumo?: React.ReactNode;
  /** AAAA-MM-DD: mostra o círculo com o dia do mês. Sem data, use `icone`. */
  data?: string;
  hoje?: boolean;
  /** Material Symbol no lugar do círculo (grupos sem data). */
  icone?: string;
  /** Avisos do dia (bloqueio, férias…): linhas de apoio logo abaixo da faixa. */
  avisos?: { chave: string; icone: string; texto: string }[];
  children: React.ReactNode;
  className?: string;
}

export const AgendaDia: React.FC<AgendaDiaProps> = ({ titulo, resumo, data, hoje = false, icone, avisos = [], children, className = '' }) => (
  <Card as="section" padding="none" aria-label={titulo} className={className}>
    <h3 className="flex items-center gap-3 px-4 py-3 bg-thead border-b border-line">
      {data
        ? <NumeroDia data={data} hoje={hoje} />
        : <span className="material-symbols-outlined text-[24px] text-ink-3 w-10 text-center shrink-0" aria-hidden="true">{icone ?? 'event'}</span>}
      <span className="min-w-0 leading-tight">
        <span className="block text-sm font-bold text-navy first-letter:uppercase">{titulo}</span>
        {resumo && <span className="block mt-0.5 text-xs font-medium text-ink-3">{resumo}</span>}
      </span>
    </h3>
    {avisos.map(a => (
      <p key={a.chave} className="flex items-center gap-2 px-4 py-2 border-b border-line text-xs font-semibold text-ink-3">
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{a.icone}</span>
        <span className="min-w-0">{a.texto}</span>
      </p>
    ))}
    <ul className="divide-y divide-line">{children}</ul>
  </Card>
);

interface LinhaAgendaProps {
  /** Hora ("08:30") ou duas linhas (hora + "30 min"). */
  hora: React.ReactNode;
  nome: React.ReactNode;
  nomePessoa?: boolean;
  meta?: React.ReactNode;
  /** Status (StatusTag) ABAIXO do nome. */
  status?: React.ReactNode;
  onAbrir?: () => void;
  /** ⋮ só quando a linha não abre nada. */
  acoes?: ItemMenu[];
  rotuloAcoes?: string;
  /** Ação de ícone ao lado da linha que abre o detalhe (ex.: ⋮ com ações) — fica fora do botão da linha. */
  acaoExtra?: React.ReactNode;
  ariaLabel?: string;
}

export const LinhaAgenda: React.FC<LinhaAgendaProps> = ({ hora, nome, nomePessoa = true, meta, status, onAbrir, acoes, rotuloAcoes, acaoExtra, ariaLabel }) => {
  const corpo = (
    <>
      <span className="w-[52px] shrink-0 text-sm font-bold text-navy tabular-nums leading-snug">{hora}</span>
      <span className="min-w-0 flex-1">
        <span className={`block text-sm font-bold text-navy leading-snug line-clamp-2 break-words ${nomePessoa ? 'uppercase' : ''}`}>{nome}</span>
        {meta && <span className="block mt-0.5 text-xs font-medium text-ink-3 leading-snug break-words">{meta}</span>}
        {status && <span className="block mt-1.5">{status}</span>}
      </span>
    </>
  );
  const rotulo = ariaLabel ?? (typeof nome === 'string' ? nome : undefined);
  if (onAbrir) {
    return (
      <li className={acaoExtra ? 'flex items-start pr-2' : undefined}>
        <button type="button" onClick={onAbrir} aria-label={rotulo} className="w-full min-w-0 min-h-11 flex items-start gap-3 px-4 py-3 text-left hover:bg-thead focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold">
          {corpo}
          <span className="material-symbols-outlined text-[20px] text-ink-4 shrink-0 -mr-1 self-center" aria-hidden="true">chevron_right</span>
        </button>
        {acaoExtra && <div className="shrink-0 pt-1">{acaoExtra}</div>}
      </li>
    );
  }
  const temAcoes = !!acoes && acoes.length > 0;
  return (
    <li className="flex items-start min-h-11">
      <div className="flex-1 min-w-0 flex items-start gap-3 pl-4 pr-4 py-3">{corpo}</div>
      {temAcoes && <div className="shrink-0 pr-2 pt-1"><MenuAcoes rotulo={rotuloAcoes ?? `Ações${rotulo ? `: ${rotulo}` : ''}`} itens={acoes!} /></div>}
    </li>
  );
};
