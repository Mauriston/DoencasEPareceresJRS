// Ficheiro: components/EscalaSpa.tsx
// Página "Escala de Serviço": escala de serviço do SPA (coleção "escalaSpa", enviada pelo Admin em PDF).
//  - Desktop: calendário do mês (components/escala/CalendarioEscala): Supervisão, Dia 07–19 e Noite 19–07 em chips
//    por médico; o retém aparece no tooltip.
//  - Celular: abas "Todos · Meus serviços" e a lista por dia, como a "Programação" do Google Agenda
//    (Supervisão · Dia · Noite): escalados um por linha, sem o retém — que fica num ícone de info (toque abre).
//  - Admin: envia os PDFs da escala; todos podem baixar o PDF do mês.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Container, PageHeader } from './ui/Page';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { IconButton } from './ui/IconButton';
import { controlClass } from './ui/Field';
import { EmptyState } from './ui/EmptyState';
import { Toast } from './ui/Toast';
import { useNav } from '../context/NavContext';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { observarEscalaPeriodo, type EscalaDia } from '../services/firestoreEscala';
import { chaveDia, chaveNome, corDoDia, feriados, nomeExibicao, type CorDia } from '../utils/escalaSpa';
import { ImportarEscalaPdf, usePdfsEscala } from './escala/ImportarEscalaPdf';
import { MenuAcoes, type ItemMenu } from './ui/MenuAcoes';
import { CalendarioEscala } from './escala/CalendarioEscala';
import { AbasSublinhadas } from './ui/AbasSublinhadas';

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const SEMANA = ['dom.', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.'];
const pad = (n: number) => String(n).padStart(2, '0');
const CHAVE_MES = 'jrs_escala_mes';

/** Ponto de cor do dia na lista do celular (mesma distinção de fim de semana/feriado/festa maior). */
const PONTO: Record<CorDia, string> = { branca: 'bg-line', vermelha: 'bg-wine-300', roxa: 'bg-blue-300' };

const hojeChave = () => { const d = new Date(); return chaveDia(d.getFullYear(), d.getMonth(), d.getDate()); };

export const EscalaSpa: React.FC = () => {
  const nav = useNav();
  const usuario = nav?.authUser?.usuario;
  const ehAdmin = nav?.authUser?.perfil === 'admin';
  const isDesktop = useIsDesktop();
  const eu = chaveNome(usuario);
  const hoje = hojeChave();

  const [mes, setMes] = useState<{ y: number; m: number }>(() => {
    try {
      const s = JSON.parse(localStorage.getItem(CHAVE_MES) || 'null');
      if (s && typeof s.y === 'number' && typeof s.m === 'number') return s;
    } catch { /* sem localStorage */ }
    const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() };
  });
  const pdfsMes = usePdfsEscala(`${mes.y}-${pad(mes.m + 1)}`);
  // Download (menu): abre o PDF salvo no Storage — Supervisão ou Plantão (escala geral do SPA). Só os do mês.
  const itensDownload: ItemMenu[] = [
    ...(pdfsMes.pdfs.supervisao ? [{ rotulo: 'Supervisão', icone: 'picture_as_pdf', onClick: () => pdfsMes.abrir('supervisao') }] : []),
    ...(pdfsMes.pdfs.spa ? [{ rotulo: 'Plantão', icone: 'picture_as_pdf', onClick: () => pdfsMes.abrir('spa') }] : []),
  ];
  const [dias, setDias] = useState<EscalaDia[] | null>(null);
  const [erro, setErro] = useState('');
  const [importando, setImportando] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  // Celular: "Todos" os dias ou só os "Meus serviços" (dias em que o usuário está escalado, retém incluído).
  // ?aba=meus (KPI "Serviços no mês" da Início) abre já em "Meus serviços".
  const [searchParams] = useSearchParams();
  const [filtroDias, setFiltroDias] = useState<'todos' | 'meus'>(searchParams.get('aba') === 'meus' ? 'meus' : 'todos');
  // Retém aberto (um por vez) no ícone de info da linha — chave "AAAA-MM-DD|Dia".
  const [retemAberto, setRetemAberto] = useState<string | null>(null);
  useEffect(() => {
    if (!retemAberto) return;
    const fechar = (ev: Event) => { const el = ev.target as HTMLElement | null; if (!el?.closest?.('[data-retem]')) setRetemAberto(null); };
    const tecla = (ev: KeyboardEvent) => { if (ev.key === 'Escape') setRetemAberto(null); };
    document.addEventListener('pointerdown', fechar); document.addEventListener('keydown', tecla);
    return () => { document.removeEventListener('pointerdown', fechar); document.removeEventListener('keydown', tecla); };
  }, [retemAberto]);

  const irPara = (y: number, m: number) => {
    if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; }
    setMes({ y, m });
    try { localStorage.setItem(CHAVE_MES, JSON.stringify({ y, m })); } catch { /* sem localStorage */ }
  };

  const inicio = chaveDia(mes.y, mes.m, 1);
  const totalDias = new Date(mes.y, mes.m + 1, 0).getDate();
  const fim = chaveDia(mes.y, mes.m, totalDias);
  useEffect(() => {
    setDias(null); setErro('');
    return observarEscalaPeriodo(inicio, fim, setDias, e => setErro(e.message || 'Não foi possível carregar a escala.'));
  }, [inicio, fim]);

  const porData = useMemo(() => new Map((dias ?? []).map(d => [d.data, d])), [dias]);
  const fer = useMemo(() => feriados(mes.y), [mes.y]);
  const anos = useMemo(() => { const a = new Date().getFullYear(); return [...new Set([a - 1, a, a + 1, mes.y])].sort(); }, [mes.y]);

  const souEu = (n?: string) => !!eu && chaveNome(n) === eu;
  // O nome nunca quebra entre o posto e o nome ("1T MÔNICA VIRGÍNIA" fica junto): se não couber na
  // linha, desce inteiro; se não couber nem sozinho, termina em "…" (nome completo no title).
  const Nome: React.FC<{ n?: string; forte?: boolean }> = ({ n, forte }) => {
    const texto = n ? nomeExibicao(n) : '—';
    return (
      <span title={n ? texto : undefined} className={`inline-block max-w-full truncate align-bottom ${souEu(n) ? 'bg-gold/30 rounded px-0.5 -mx-0.5' : ''} ${forte ? 'font-extrabold text-navy' : 'font-semibold text-ink'}`}>{texto}</span>
    );
  };
  // ---- Seletor de mês (‹ Mês/Ano ›) ----
  const seletor = (
    <div className="flex items-center gap-2">
      <IconButton icon="chevron_left" label="Mês anterior" variant="ghost" onClick={() => irPara(mes.y, mes.m - 1)} />
      <select aria-label="Mês" value={mes.m} onChange={e => irPara(mes.y, Number(e.target.value))} className={`${controlClass} !w-auto font-bold text-navy cursor-pointer`}>
        {MESES.map((nome, i) => <option key={nome} value={i}>{nome}</option>)}
      </select>
      <select aria-label="Ano" value={mes.y} onChange={e => irPara(Number(e.target.value), mes.m)} className={`${controlClass} !w-auto font-bold text-navy cursor-pointer tabular-nums`}>
        {anos.map(a => <option key={a} value={a}>{a}</option>)}
      </select>
      <IconButton icon="chevron_right" label="Próximo mês" variant="ghost" onClick={() => irPara(mes.y, mes.m + 1)} />
    </div>
  );

  // ---- Celular: lista por dia (Supervisão · Dia · Noite) ----
  const refHoje = useRef<HTMLLIElement>(null);
  useEffect(() => { if (!isDesktop && dias) refHoje.current?.scrollIntoView({ block: 'start' }); }, [isDesktop, dias]);
  // Escalados um por linha (sem o " - "): a dupla do plantão fica empilhada.
  const empilhados = (lista?: string[]) => (lista && lista.length
    ? lista.map((n, i) => <React.Fragment key={n + i}>{i > 0 && <br />}<Nome n={n} forte /></React.Fragment>)
    : <span className="text-ink-4">—</span>);
  const linhaEvento = (chave: string, rotulo: string, conteudo: React.ReactNode, minha: boolean, retem?: string) => {
    const id = `${chave}|${rotulo}`;
    const aberto = retemAberto === id;
    return (
      <div className={`relative flex items-start gap-2 text-sm py-1 px-2 -mx-2 rounded ${minha ? 'bg-gold/20' : ''}`} data-retem={retem ? id : undefined}>
        <span className="w-[5.5rem] shrink-0 text-xs font-bold text-ink-3 uppercase tracking-wide pt-0.5">{rotulo}</span>
        <span className="min-w-0 flex-1 text-pretty">{conteudo}</span>
        {retem && (
          <>
            <button
              type="button"
              aria-label={`Retém de ${rotulo.toLowerCase()}: ${nomeExibicao(retem)}`}
              aria-expanded={aberto}
              onClick={() => setRetemAberto(aberto ? null : id)}
              className="shrink-0 -my-1 -mr-1 w-8 h-8 inline-flex items-center justify-center rounded-full text-ink-4 hover:text-navy hover:bg-thead focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">info</span>
            </button>
            {aberto && (
              <span role="tooltip" className="absolute right-0 top-full mt-1 z-dropdown max-w-[16rem] rounded-lg bg-navy text-white text-xs font-semibold px-3 py-2 shadow-lg">
                Retém: <span className={souEu(retem) ? 'text-gold' : ''}>{nomeExibicao(retem)}</span>
              </span>
            )}
          </>
        )}
      </div>
    );
  };
  const meuDia = (e?: EscalaDia) => !!e && (souEu(e.supervisor) || souEu(e.retemSupervisao) || (e.dia ?? []).some(souEu) || souEu(e.retemDia) || (e.noite ?? []).some(souEu) || souEu(e.retemNoite));
  const diasDoMes = Array.from({ length: totalDias }, (_, i) => i + 1);
  const diasVisiveis = filtroDias === 'meus' ? diasDoMes.filter(d => meuDia(porData.get(chaveDia(mes.y, mes.m, d)))) : diasDoMes;
  const totalMeus = diasDoMes.filter(d => meuDia(porData.get(chaveDia(mes.y, mes.m, d)))).length;
  const lista = diasVisiveis.length === 0 ? (
    <Card padding="none"><EmptyState icon="event_busy" title={`Sem serviços seus em ${MESES[mes.m].toLowerCase()} de ${mes.y}`} description="Veja a escala completa do mês para conferir os plantões dos colegas." acao={{ rotulo: 'Ver escala completa', onClick: () => setFiltroDias('todos') }} /></Card>
  ) : (
    <ul className="bg-white rounded-xl border border-line divide-y divide-line overflow-clip">
      {diasVisiveis.map(d => {
        const k = chaveDia(mes.y, mes.m, d);
        const e = porData.get(k);
        const cor = corDoDia(k);
        const dow = new Date(mes.y, mes.m, d).getDay();
        const ehHoje = k === hoje;
        return (
          <li key={k} ref={ehHoje ? refHoje : undefined} className={`flex gap-3 px-3 py-2.5 scroll-mt-20 ${ehHoje ? 'shadow-[inset_3px_0_0_rgb(var(--c-gold-400))]' : ''}`}>
            <div className="w-11 shrink-0 text-center pt-0.5">
              <div className={`mx-auto w-9 h-9 rounded-full flex items-center justify-center text-base font-extrabold ${ehHoje ? 'bg-navy text-white' : 'text-navy'}`}>{d}</div>
              <div className="text-xs font-semibold text-ink-3 flex items-center justify-center gap-1">
                <span className={`w-1.5 h-1.5 rounded-full ${PONTO[cor]}`} aria-hidden="true" />{SEMANA[dow]}
              </div>
            </div>
            <div className="min-w-0 flex-1">
              {fer[k] && <p className="text-xs font-semibold text-wine mb-0.5">{fer[k]}</p>}
              {e ? (
                <>
                  {linhaEvento(k, 'Supervisão', <Nome n={e.supervisor} forte />, souEu(e.supervisor) || souEu(e.retemSupervisao), e.retemSupervisao)}
                  {linhaEvento(k, 'Dia', empilhados(e.dia), (e.dia ?? []).some(souEu) || souEu(e.retemDia), e.retemDia)}
                  {linhaEvento(k, 'Noite', empilhados(e.noite), (e.noite ?? []).some(souEu) || souEu(e.retemNoite), e.retemNoite)}
                </>
              ) : <p className="text-sm text-ink-4 py-1">Sem escala registrada.</p>}
            </div>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="flex flex-col flex-1">
      <Toast message={toast} tone="success" />
      <Container size="data" className={`pt-0 md:pt-8 pb-4 md:pb-10 flex flex-col gap-4 md:gap-6`}>
        <PageHeader
          title="Escala de Serviço"
          description="Supervisão do SPA (24 h, com retém) e plantões de 12 h (dia e noite)."
          // Ações do Admin: no celular vão para o FAB (Enviar escala é a principal), não para a topbar.
          fab={ehAdmin ? { icon: 'upload_file', label: 'Enviar Escala', onClick: () => setImportando(true) } : undefined}
          // Secundária à esquerda da primária: Download junta os PDFs do mês num só (só aparece se o mês tem PDF).
          // Desktop: menu "Download" à esquerda da primária. Celular: as opções entram na pilha do FAB.
          actions={isDesktop && itensDownload.length ? <MenuAcoes rotulo="Download da escala" botao={{ texto: 'Download', icone: 'download' }} itens={itensDownload} /> : undefined}
          secundarias={isDesktop ? [] : itensDownload.map((i, n) => ({ id: `download-${n}`, rotulo: `PDF ${i.rotulo}`, icone: 'picture_as_pdf', onClick: i.onClick }))}
        />
        {pdfsMes.erro && <p role="alert" className="text-xs font-semibold text-wine -mt-4">{pdfsMes.erro}</p>}

        {!isDesktop && (
          <AbasSublinhadas<'todos' | 'meus'>
            rotulo="Dias da escala" idBase="escala-dias" ativa={filtroDias} onChange={setFiltroDias}
            className="-mx-4 px-4 bg-white"
            abas={[{ id: 'todos', rotulo: 'Todos', contagem: totalDias }, { id: 'meus', rotulo: 'Meus serviços', contagem: totalMeus }]}
          />
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {seletor}
        </div>

        {erro ? (
          <Card role="alert" className="text-sm font-semibold text-wine">{erro}</Card>
        ) : dias === null ? (
          <Card role="status" className="p-10 text-center text-sm text-ink-3">Carregando a escala…</Card>
        ) : dias.length === 0 ? (
          <Card padding="none">
            <EmptyState icon="calendar_month" title={`Sem escala para ${MESES[mes.m].toLowerCase()} de ${mes.y}`} description={ehAdmin ? 'Envie os PDFs da escala do mês para publicá-la.' : 'A escala deste mês ainda não foi publicada.'}
              acao={ehAdmin ? { rotulo: 'Enviar Escala', icone: 'upload_file', onClick: () => setImportando(true) } : undefined} />
          </Card>
        ) : isDesktop ? <CalendarioEscala dias={dias} ano={mes.y} mes0={mes.m} usuario={usuario} /> : (
          // Painel das abas "Todos · Meus serviços" (celular): liga o tablist à lista (aria-controls).
          <div id="escala-dias-painel" role="tabpanel" aria-labelledby={`escala-dias-aba-${filtroDias}`}>{lista}</div>
        )}
      </Container>

      {importando && ehAdmin && (
        <ImportarEscalaPdf
          onClose={() => setImportando(false)}
          onImportado={(n, meses) => {
            setImportando(false);
            setToast(`Escala gravada: ${n} dia${n !== 1 ? 's' : ''}.`);
            window.setTimeout(() => setToast(null), 4000);
            const [y, m] = (meses[0] || '').split('-').map(Number);
            if (y && m) irPara(y, m - 1);
          }}
        />
      )}
    </div>
  );
};
