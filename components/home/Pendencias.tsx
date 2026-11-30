// Ficheiro: components/home/Pendencias.tsx
// Card "Pendências · por atraso" da Início (auditoria v3, 2a): uma lista só, ordenada pelo atraso, no lugar dos
// blocos "Precisa de atenção", "Pareceres não concluídos" e "Perícias Menores Vigentes" (H1). Cada linha traz o
// prazo com uma barra de progresso (vinho = além do prazo · ouro = termina hoje · navy = no prazo), a tag e abre o
// documento (PDF, quando existe) ou o registro/lista correspondente. Os itens chegam prontos e ordenados da Home.
import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Secao } from './Secao';
import { LinkPdf } from '../ui/LinkPdf';
import { StatusTag, type StatusTone } from '../ui/StatusTag';
import { Button } from '../ui/Button';
import { compativeis, destinoDaIS, type EntradaLote } from '../../utils/minutaMsgLote';

export interface Pendencia {
  id: string;
  icone: string;
  titulo: string;
  detalhe: string;
  prazo?: { texto: string; pct: number; tom: 'atraso' | 'hoje' | 'prazo' };
  tag: { rotulo: string; tom: StatusTone };
  /** Rota interna (sem PDF). */
  to: string;
  /** PDF arquivado: abre o documento (atestados num modal em tela cheia no desktop, com `tituloPdf`). */
  pdf?: string;
  tituloPdf?: string;
  /** Pendência "Minuta MSG" de resultado: dados da IS para a Minuta MSG em lote. */
  lote?: EntradaLote;
}

const COR_PRAZO = { atraso: 'bg-wine', hoje: 'bg-gold', prazo: 'bg-navy' } as const;

const Linha: React.FC<{ p: Pendencia; selecao?: { marcada: boolean; desabilitada: boolean; motivo?: string; onAlternar: () => void } }> = ({ p, selecao }) => {
  const corpo = (
    <>
      {selecao && (
        <input
          type="checkbox" checked={selecao.marcada} disabled={selecao.desabilitada} onChange={selecao.onAlternar}
          aria-label={`Selecionar ${p.titulo}`} className="accent-navy w-5 h-5 shrink-0"
        />
      )}
      <span className="w-9 h-9 rounded-lg bg-thead flex items-center justify-center shrink-0">
        <span className="material-symbols-outlined text-[20px] text-navy" aria-hidden="true">{p.icone}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-navy line-clamp-2 break-words">{p.titulo}</span>
        <span className="block text-xs text-ink-3 line-clamp-2 break-words">{p.detalhe}{p.prazo ? <span className="sm:hidden"> · {p.prazo.texto}</span> : null}</span>
      </span>
      {p.prazo && (
        <span className="hidden sm:flex w-36 shrink-0 flex-col gap-1">
          <span className="text-xs font-semibold text-ink-3 tabular-nums">{p.prazo.texto}</span>
          <span className="block h-1.5 rounded-full bg-thead overflow-hidden" aria-hidden="true">
            <span className={`block h-full rounded-full ${COR_PRAZO[p.prazo.tom]}`} style={{ width: `${Math.max(4, Math.min(100, p.prazo.pct))}%` }} />
          </span>
        </span>
      )}
      <StatusTag tone={p.tag.tom} className="shrink-0">{p.tag.rotulo}</StatusTag>
      {!selecao && <span className="material-symbols-outlined text-[20px] text-ink-4 shrink-0" aria-hidden="true">{p.pdf ? 'open_in_new' : 'chevron_right'}</span>}
    </>
  );
  const classe = 'flex items-center gap-3 px-4 py-2.5 min-h-[56px] border-t border-line hover:bg-thead transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold';
  if (selecao) {
    return (
      <label title={selecao.motivo} className={`${classe} ${selecao.desabilitada ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}>{corpo}</label>
    );
  }
  if (p.pdf && p.tituloPdf) return <LinkPdf url={p.pdf} tituloPdf={p.tituloPdf} className={classe}>{corpo}</LinkPdf>;
  if (p.pdf) return <a href={p.pdf} target="_blank" rel="noopener noreferrer" className={classe}>{corpo}</a>;
  return <Link to={p.to} className={classe}>{corpo}</Link>;
};

interface Props {
  itens: Pendencia[];
  /** Linhas mostradas; o resto vira "+N" no rodapé. */
  max?: number;
  /** Fontes da lista, na linha de apoio do título (ex.: "Pareceres · IS · Perícias menores"). */
  fontes: string;
  /** Pode minutar MSG (permissão inspecoes.gerarMinuta): habilita o botão "Minutar MSG em Lote". */
  podeLote?: boolean;
  /** "Gerar" no modo de seleção: recebe as IS escolhidas (2 ou mais, compatíveis entre si). */
  onGerarLote?: (selecionadas: EntradaLote[]) => void;
}

export const Pendencias: React.FC<Props> = ({ itens, max = 8, fontes, podeLote = false, onGerarLote }) => {
  const doLote = useMemo(() => itens.filter(p => p.lote), [itens]);
  const destinos = useMemo(() => new Map(doLote.map(p => [p.id, destinoDaIS(p.lote!)])), [doLote]);
  const [selecionando, setSelecionando] = useState(false);
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const mostraLote = podeLote && !!onGerarLote && doLote.length >= 2;
  const emSelecao = mostraLote && selecionando;
  // Ids marcados que ainda existem (uma IS registrada sai da lista).
  const marcadasValidas = marcadas.filter(id => destinos.has(id));
  const base = marcadasValidas.length ? destinos.get(marcadasValidas[0]) ?? null : null;

  const sair = () => { setSelecionando(false); setMarcadas([]); };
  const alternar = (id: string) => setMarcadas(m => (m.includes(id) ? m.filter(x => x !== id) : [...m, id]));
  const selecaoDe = (p: Pendencia) => {
    const destino = destinos.get(p.id) ?? null;
    const marcada = marcadasValidas.includes(p.id);
    const semDestino = !destino;
    const incompativel = !marcada && marcadasValidas.length > 0 && !compativeis(base, destino);
    return {
      marcada, desabilitada: semDestino || incompativel,
      motivo: semDestino ? 'Destinatário (PARA/INFO) a definir: minute esta IS individualmente' : incompativel ? 'Outra finalidade ou outros destinatários (PARA/INFO)' : undefined,
      onAlternar: () => alternar(p.id),
    };
  };
  const gerar = () => {
    const sel = doLote.filter(p => marcadasValidas.includes(p.id)).map(p => p.lote!);
    if (sel.length >= 2) onGerarLote?.(sel);
  };

  const lista = emSelecao ? doLote : itens.slice(0, max);
  const rodape = emSelecao ? (
    <div className="flex items-center justify-between gap-2 px-4 py-2 border-t border-line">
      <span className="text-xs text-ink-3" aria-live="polite">{marcadasValidas.length} selecionada{marcadasValidas.length !== 1 ? 's' : ''}{marcadasValidas.length === 1 ? ' · escolha mais uma' : ''}</span>
      <span className="flex items-center gap-2">
        <Button variant="secondary" size="sm" onClick={sair}>Cancelar</Button>
        <Button size="sm" icon="mail" disabled={marcadasValidas.length < 2} onClick={gerar}>Minutar MSG ({marcadasValidas.length})</Button>
      </span>
    </div>
  ) : (mostraLote || itens.length > max) ? (
    <div className="flex items-center justify-between gap-2 px-4 py-2 border-t border-line">
      <span className="text-xs text-ink-3">{itens.length > max ? `+${itens.length - max} pendência${itens.length - max !== 1 ? 's' : ''} nas listas.` : ''}</span>
      {mostraLote && <Button variant="secondary" size="sm" icon="forward_to_inbox" onClick={() => setSelecionando(true)}>Minutar MSG em Lote</Button>}
    </div>
  ) : null;

  return (
    <Secao
      id="home-pendencias"
      titulo={<span>Pendências <span className="font-semibold text-ink-3">· por atraso</span></span>}
      acao={<span className="hidden sm:inline text-xs text-ink-3">{emSelecao ? 'Escolha as IS da mesma MSG' : fontes}</span>}
    >
      {itens.length === 0 ? (
        <p className="px-4 pb-6 pt-2 text-sm text-ink-3">Nada pendente para você agora.</p>
      ) : (
        <>
          <ul>{lista.map(p => <li key={p.id}><Linha p={p} selecao={emSelecao ? selecaoDe(p) : undefined} /></li>)}</ul>
          {rodape}
        </>
      )}
    </Secao>
  );
};
