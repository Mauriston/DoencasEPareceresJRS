// Ficheiro: components/escala/CalendarioEscala.tsx
// Calendário mensal (desktop) da "Escala de Serviço", no desenho da visão Mês do CalendarioIS: cabeçalho de
// dias da semana, hoje em círculo navy, legenda e eventos em chips. Por dia: a Supervisão (evento de dia
// inteiro, navy, no topo), os médicos do SPA Dia 07–19 (ouro) e do SPA Noite 19–07 (vinho), um chip por médico.
// O retém NÃO aparece na célula: está no rich tooltip (TooltipIS) ao passar o mouse, focar por teclado ou tocar
// no evento (em toque alterna). Os chips do usuário logado ganham um anel. Fim de semana/feriado seguem a
// tinta de corDoDia. A navegação de mês fica com a página (props ano/mes0).
import React, { useEffect, useId, useMemo, useState } from 'react';
import { TooltipIS, type LinhaTooltip } from '../inspecoes/TooltipIS';
import type { EscalaDia } from '../../services/firestoreEscala';
import { chaveDia, chaveNome, corDoDia, feriados, nomeExibicao, type CorDia } from '../../utils/escalaSpa';

const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const FUNDO: Record<CorDia, string> = { branca: 'bg-white', vermelha: 'bg-wine-50', roxa: 'bg-blue-50' };

export type TipoEventoEscala = 'supervisao' | 'dia' | 'noite';

export interface EventoEscala {
  tipo: TipoEventoEscala;
  /** Nome como gravado (use nomeExibicao para mostrar). */
  nome: string;
  /** Horário legível ("24 h", "07–19", "19–07"). */
  horario: string;
  /** Linhas do tooltip: Escalado, Horário, Retém. */
  tooltip: LinhaTooltip[];
}

const HORARIO: Record<TipoEventoEscala, string> = { supervisao: 'Dia inteiro (24 h)', dia: '07–19 h', noite: '19–07 h' };
const TITULO: Record<TipoEventoEscala, string> = { supervisao: 'Supervisão', dia: 'SPA Dia', noite: 'SPA Noite' };

/** Eventos de um dia, na ordem supervisão, dia, noite — um por médico, cada um com os dados do tooltip. */
export const eventosDoDia = (d: EscalaDia): EventoEscala[] => {
  const lista = (v?: string[]) => (v ?? []).filter(n => !!n && !!n.trim());
  const juntar = (v: string[]) => v.map(nomeExibicao).join(' e ');
  const montar = (tipo: TipoEventoEscala, nome: string, escalados: string[], retem?: string): EventoEscala => ({
    tipo, nome, horario: HORARIO[tipo].replace(/ \(24 h\)$/, ''),
    tooltip: [
      { rotulo: 'Escalado', valor: juntar(escalados) },
      { rotulo: 'Horário', valor: HORARIO[tipo] },
      { rotulo: 'Retém', valor: retem ? nomeExibicao(retem) : '—' },
    ],
  });
  const ev: EventoEscala[] = [];
  if (d.supervisor && d.supervisor.trim()) ev.push(montar('supervisao', d.supervisor, [d.supervisor], d.retemSupervisao));
  const dia = lista(d.dia); dia.forEach(n => ev.push(montar('dia', n, dia, d.retemDia)));
  const noite = lista(d.noite); noite.forEach(n => ev.push(montar('noite', n, noite, d.retemNoite)));
  return ev;
};

const CHIP: Record<TipoEventoEscala, string> = {
  supervisao: 'bg-blue-50 text-navy border-blue-300',
  dia: 'bg-gold-50 text-gold-800 border-gold-300',
  noite: 'bg-green-50 text-green-800 border-green-300',
};

interface Dica { id: string; alvo: DOMRect; titulo: string; linhas: LinhaTooltip[] }

export const CalendarioEscala: React.FC<{ dias: EscalaDia[]; ano: number; mes0: number; usuario?: string }> = ({ dias, ano, mes0, usuario }) => {
  const idDica = useId();
  const eu = chaveNome(usuario);
  const hoje = (() => { const t = new Date(); return chaveDia(t.getFullYear(), t.getMonth(), t.getDate()); })();
  const porData = useMemo(() => new Map(dias.map(d => [d.data, d])), [dias]);
  const fer = useMemo(() => feriados(ano), [ano]);
  const totalDias = new Date(ano, mes0 + 1, 0).getDate();
  const offset = new Date(ano, mes0, 1).getDay();
  const celulas = Math.ceil((offset + totalDias) / 7) * 7;

  // Tooltip: mouse/foco mostram e escondem; o clique (toque) alterna.
  const [dica, setDica] = useState<(Dica & { chave: string }) | null>(null);
  const mostrar = (chave: string, ev: EventoEscala, el: HTMLElement) =>
    setDica({ chave, id: idDica, alvo: el.getBoundingClientRect(), titulo: TITULO[ev.tipo], linhas: ev.tooltip });
  const esconder = (chave: string) => setDica(d => (d?.chave === chave ? null : d));
  useEffect(() => {
    if (!dica) return;
    const fechar = () => setDica(null);
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') setDica(null); };
    window.addEventListener('scroll', fechar, true); window.addEventListener('resize', fechar); window.addEventListener('keydown', tecla);
    return () => { window.removeEventListener('scroll', fechar, true); window.removeEventListener('resize', fechar); window.removeEventListener('keydown', tecla); };
  }, [dica]);

  return (
    <div>
      <div className="bg-white rounded-xl border border-line overflow-clip">
        <div className="grid grid-cols-7 border-b border-line bg-thead text-xs font-semibold text-ink-3 uppercase">
          {SEMANA.map(n => <div key={n} className="px-2 py-2 text-center">{n}</div>)}
        </div>
        <div className="grid grid-cols-7" role="grid" aria-label={`Escala de ${MESES[mes0]} de ${ano}`}>
          {Array.from({ length: celulas }, (_, i) => {
            const d = i - offset + 1;
            const borda = `border-b border-line ${i % 7 !== 0 ? 'border-l' : ''}`;
            if (d < 1 || d > totalDias) return <div key={i} aria-hidden="true" className={`min-h-[104px] bg-thead/60 ${borda}`} />;
            const k = chaveDia(ano, mes0, d);
            const eventos = porData.has(k) ? eventosDoDia(porData.get(k)!) : [];
            return (
              <div key={i} role="gridcell" className={`min-h-[104px] p-1 ${borda} ${FUNDO[corDoDia(k)]}`}>
                <div className="flex items-center gap-1">
                  <span className={`inline-flex w-7 h-7 items-center justify-center rounded-full text-sm font-bold ${k === hoje ? 'bg-navy text-white' : 'text-navy'}`}>{d}</span>
                  {fer[k] && <span className="text-xs font-semibold text-wine truncate" title={`Feriado: ${fer[k]}`}>{fer[k]}</span>}
                </div>
                <div className="space-y-0.5 mt-0.5">
                  {eventos.map((ev, j) => {
                    const chave = `${k}|${ev.tipo}|${j}`;
                    const meu = !!eu && chaveNome(ev.nome) === eu;
                    const texto = nomeExibicao(ev.nome);
                    return (
                      <button
                        key={chave} type="button"
                        onPointerEnter={e => { if (e.pointerType === 'mouse') mostrar(chave, ev, e.currentTarget); }}
                        onPointerLeave={e => { if (e.pointerType === 'mouse') esconder(chave); }}
                        onFocus={e => { if (e.currentTarget.matches(':focus-visible')) mostrar(chave, ev, e.currentTarget); }}
                        onBlur={() => esconder(chave)}
                        onClick={e => { const el = e.currentTarget; setDica(d => (d?.chave === chave ? null : { chave, id: idDica, alvo: el.getBoundingClientRect(), titulo: TITULO[ev.tipo], linhas: ev.tooltip })); }}
                        aria-describedby={dica?.chave === chave ? idDica : undefined}
                        aria-label={`${TITULO[ev.tipo]} ${ev.horario}: ${texto}${meu ? ' (você)' : ''}`}
                        className={`flex w-full items-center gap-1 text-left truncate rounded border px-1 text-xs font-bold ${CHIP[ev.tipo]} ${meu ? 'ring-2 ring-navy ring-offset-1' : ''}`}
                      >
                        {ev.tipo === 'supervisao' && <span className="material-symbols-outlined text-[14px] shrink-0" aria-hidden="true">shield_person</span>}
                        {ev.tipo !== 'supervisao' && <span className="tabular-nums font-semibold shrink-0">{ev.horario.replace(' h', '')}</span>}
                        <span className="truncate">{texto}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs text-ink-3" aria-label="Legenda">
        {([['supervisao', 'Supervisão'], ['dia', 'Dia 07–19h'], ['noite', 'Noite 19–07h']] as const).map(([t, r]) => (
          <li key={t} className="flex items-center gap-1.5"><span className={`w-3 h-3 rounded border ${CHIP[t]}`} aria-hidden="true" />{r}</li>
        ))}
        <li className="flex items-center gap-1.5"><span className="w-3 h-3 rounded border border-line ring-2 ring-navy ring-offset-1" aria-hidden="true" />Seus serviços</li>
      </ul>
      {dica && <TooltipIS id={dica.id} alvo={dica.alvo} titulo={dica.titulo} linhas={dica.linhas} />}
    </div>
  );
};
