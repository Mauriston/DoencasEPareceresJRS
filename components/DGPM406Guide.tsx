// Ficheiro: components/DGPM406Guide.tsx
// Leitor da DGPM-406 (9ª Rev), subpágina da aba DGPM da Legislação (?doc=dgpm-406, aberta por components/LawReference.tsx), com o mesmo índice da Portaria (components/PortariaGuide.tsx,
// auditoria v3 §10): desktop com índice em 3/12 colunas, fixo e com rolagem própria, texto
// em 9 colunas (largura total do card); celular com barra fixa (item atual, anterior/próximo) e o
// índice em drawer. Diferença: aqui o índice TROCA o documento exibido — um capítulo ou
// anexo por vez. Ao abrir a página, sempre o Capítulo 1 (nenhuma seleção é restaurada).
// Busca no texto (como na Portaria): destaca no documento aberto e mostra, no índice,
// quantas ocorrências há em cada capítulo/anexo.
// O PDF integral abre numa nova aba pelo botão primário do cabeçalho.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Container, PageHeader } from './ui/Page';
import { Button, ButtonLink } from './ui/Button';
import { IconButton } from './ui/IconButton';
import { MenuAcoes } from './ui/MenuAcoes';
import { Drawer } from './ui/Drawer';
import { MarkdownContent } from './MarkdownContent';
import { SearchField } from './ui/Field';
import { CampoBusca, ContadorBusca, useBuscaNoTexto } from './normas/BuscaNoTexto';
import { DestaquesNorma } from './normas/DestaquesNorma';
import { acharOcorrencias } from '../utils/normaMarkdown';
import { useStoragePdf } from '../hooks/useStoragePdf';
import { getMainScroller } from '../utils/dom';
import { anexoPdfPath, getStoragePdfUrl, NORMA_COMPLETA_PDF_PATH } from '../services/firebaseStorageNormas';
import { TextLink } from './ui/TextLink';
import { CAPA_DGPM406 } from '../utils/legislacaoCapas';
import { urlImagem } from '../utils/protocolosMarkdown';
import { useBreadcrumbs } from '../context/BreadcrumbContext';
import { CHAPTERS, ANEXOS, toSentenceCase } from './dgpm406/indice';

// Texto-fonte dos capítulos/anexos (extraído da DGPM-406, 9ª Rev). Só os
// itens com arquivo .md correspondente ganham um "mdKey" e abrem a página
// renderizada; os demais continuam apontando para o PDF no Drive.
const chapterModules = import.meta.glob('../content/dgpm-406/capitulo-*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const anexoModules = import.meta.glob('../content/dgpm-406/anexos/anexo-*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const getModule = (modules: Record<string, string>, fileName: string): string | undefined => {
  const key = Object.keys(modules).find(k => k.endsWith(`/${fileName}`));
  return key ? modules[key] : undefined;
};

// ─── Índice ──────────────────────────────────────────────────────────────────

interface ItemDoc { id: string; rotulo: string; titulo: string; numero?: string; markdown?: string; codigoAnexo?: string }

const ITENS_CAPITULOS: ItemDoc[] = CHAPTERS.map(c => ({
  id: c.id,
  rotulo: c.chapter,
  titulo: toSentenceCase(c.title),
  numero: c.chapter.match(/^Capítulo (\d+)$/)?.[1],
  markdown: c.mdKey ? getModule(chapterModules, c.mdKey) : undefined,
}));
const ITENS_ANEXOS: ItemDoc[] = ANEXOS.map(a => ({
  id: a.id,
  rotulo: a.anexo.replace(/^ANEXO\b/, 'Anexo'),
  titulo: a.title.charAt(0).toUpperCase() + a.title.slice(1),
  numero: a.anexo.replace(/^ANEXO\s+/i, ''),
  markdown: a.mdKey ? getModule(anexoModules, a.mdKey) : undefined,
  codigoAnexo: a.anexo.replace(/^ANEXO\s+/i, ''),
}));
const ORDEM: ItemDoc[] = [...ITENS_CAPITULOS, ...ITENS_ANEXOS];
const itemDe = (id: string) => ORDEM.find(i => i.id === id) ?? ORDEM[0];
const INICIAL = 'c1';

const ItemIndice: React.FC<{ item: ItemDoc; ativo: boolean; onIr: (id: string) => void; ocorrencias?: number }> = ({ item, ativo, onIr, ocorrencias }) => (
  <li>
    <button
      type="button"
      onClick={() => onIr(item.id)}
      aria-current={ativo ? 'page' : undefined}
      className={`w-full text-left grid ${ocorrencias !== undefined ? 'grid-cols-[28px_minmax(0,1fr)_auto]' : 'grid-cols-[28px_minmax(0,1fr)]'} gap-1.5 items-baseline px-2.5 py-1.5 min-h-9 rounded-md text-sm transition-colors ${
        ativo ? 'bg-thead text-navy font-bold shadow-[inset_3px_0_0_#FAB932]' : 'text-ink hover:bg-paper'
      }`}
    >
      <span className="text-xs text-ink-3 tabular-nums">{item.numero}</span>
      <span>{item.titulo}</span>
      {ocorrencias !== undefined && (
        <span className={`text-xs tabular-nums px-1.5 rounded-full ${ocorrencias ? 'bg-gold/20 text-navy font-bold' : 'text-ink-4'}`}>
          {ocorrencias}<span className="sr-only"> ocorrências</span>
        </span>
      )}
    </button>
  </li>
);

const ListaIndice: React.FC<{ ativo: string; onIr: (id: string) => void; contagens?: Record<string, number> | null }> = ({ ativo, onIr, contagens }) => (
  <nav aria-label="Índice da DGPM-406" className="flex flex-col gap-1">
    <p className="text-xs font-bold tracking-label uppercase text-ink-3 px-2.5 pt-1">Capítulos · {ITENS_CAPITULOS.length}</p>
    <ul className="flex flex-col">
      {ITENS_CAPITULOS.map(i => <ItemIndice key={i.id} item={i} ativo={ativo === i.id} onIr={onIr} ocorrencias={contagens ? contagens[i.id] ?? 0 : undefined} />)}
    </ul>
    <p className="text-xs font-bold tracking-label uppercase text-ink-3 px-2.5 pt-2 mt-1 border-t border-line">Anexos · {ITENS_ANEXOS.length}</p>
    <ul className="flex flex-col">
      {ITENS_ANEXOS.map(i => <ItemIndice key={i.id} item={i} ativo={ativo === i.id} onIr={onIr} ocorrencias={contagens ? contagens[i.id] ?? 0 : undefined} />)}
    </ul>
  </nav>
);

// ─── Página ──────────────────────────────────────────────────────────────────

export const DGPM406Guide: React.FC = () => {
  // Começa no Capítulo 1, salvo o deep link ?cap=N (capítulo) e ?item=6.2.2 (destaca e rola até o item) —
  // usado pelos alertas de validação do laudo (components/inspecoes/conclusao/LaudoAssistidoIS.tsx).
  // Item da aba DGPM da Legislação (/normas/legislacao?grupo=dgpm&doc=dgpm-406): a migalha leva a Normas e Legislação › DGPM-406;
  // a página não repete o cabeçalho da Legislação (LawReference devolve só o leitor quando ?doc=dgpm-406).
  useBreadcrumbs([{ label: 'DGPM-406 (9ª Rev)' }]);
  const [searchParams] = useSearchParams();
  const capParam = searchParams.get('cap');
  // ?cap=N → capítulo N; ?cap=a10 → o anexo de id a10 (usado pela busca global).
  const idDoParametro = (cap: string | null): string | null => (cap && ORDEM.some(i => i.id === `c${cap}`) ? `c${cap}` : cap && ORDEM.some(i => i.id === cap) ? cap : null);
  const [ativo, setAtivo] = useState<string>(() => idDoParametro(capParam) ?? INICIAL);
  // Link novo (ex.: busca global) com a página já aberta: segue o ?cap=.
  useEffect(() => { const id = idDoParametro(capParam); if (id) setAtivo(id); }, [capParam]);
  const [indiceAberto, setIndiceAberto] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfFalhou, setPdfFalhou] = useState(false);
  const [termo, setTermo] = useState(() => (searchParams.get('item') || '').slice(0, 40));
  const [buscaMobile, setBuscaMobile] = useState(false);
  const conteudo = useRef<HTMLDivElement>(null);
  const { open: openPdf, busy: baixandoPdf } = useStoragePdf();

  // URL do PDF integral (Storage, exige login) obtida de antemão: o botão do cabeçalho é um
  // <a target="_blank"> de verdade, sem pop-up bloqueado.
  useEffect(() => {
    let vivo = true;
    getStoragePdfUrl(NORMA_COMPLETA_PDF_PATH)
      .then(u => { if (vivo) { setPdfUrl(u); setPdfFalhou(!u); } })
      .catch(() => { if (vivo) setPdfFalhou(true); });
    return () => { vivo = false; };
  }, []);

  const item = itemDe(ativo);
  // Reaplica os destaques quando o documento exibido muda.
  const busca = useBuscaNoTexto(conteudo, termo, item.id);
  const contagens = useMemo(() => {
    if (termo.trim().length < 2) return null;
    return Object.fromEntries(ORDEM.map(i => [i.id, i.markdown ? acharOcorrencias(i.markdown, termo).length : 0])) as Record<string, number>;
  }, [termo]);
  const posicao = ORDEM.indexOf(item);
  const anterior = posicao > 0 ? ORDEM[posicao - 1] : null;
  const proximo = posicao < ORDEM.length - 1 ? ORDEM[posicao + 1] : null;

  const irPara = (id: string) => {
    setIndiceAberto(false);
    setAtivo(id);
    const scroller = getMainScroller();
    if (scroller) scroller.scrollTo({ top: 0 });
    else window.scrollTo({ top: 0 });
  };

  return (
    <div className="flex flex-col flex-1 relative">
      <Container size="data" className="pt-4 md:py-8 pb-4 md:pb-10">
        <PageHeader
          title="DGPM-406"
          description="Normas Reguladoras para Inspeções de Saúde na Marinha · 9ª Revisão · capítulos e anexos"
          actions={(
            <>
              {/* Desktop: botão no cabeçalho. Celular (NV2): nada com texto na topbar — "DGPM-406 completa" vai para o ⋮. */}
              {pdfUrl ? (
                <ButtonLink href={pdfUrl} target="_blank" rel="noopener noreferrer" variant="primary" icon="picture_as_pdf" className="hidden md:inline-flex">
                  DGPM-406 completa<span className="sr-only"> (abre o PDF em nova aba)</span>
                </ButtonLink>
              ) : (
                <Button variant="primary" icon="picture_as_pdf" loading={!pdfFalhou} disabled title={pdfFalhou ? 'PDF indisponível' : undefined} className="hidden md:inline-flex">DGPM-406 completa</Button>
              )}
              <div className="md:hidden">
                <MenuAcoes rotulo="Mais ações da DGPM-406" itens={[
                  { rotulo: 'Buscar no texto', icone: 'search', onClick: () => setBuscaMobile(true) },
                  {
                    rotulo: 'DGPM-406 completa (PDF)', icone: 'picture_as_pdf',
                    desabilitado: !pdfUrl, dica: !pdfUrl ? (pdfFalhou ? 'PDF indisponível' : 'Carregando o PDF…') : undefined,
                    onClick: () => { if (pdfUrl) window.open(pdfUrl, '_blank', 'noopener,noreferrer'); },
                  },
                ]} />
              </div>
            </>
          )}
        />

        {/* Celular: barra fixa com o item atual, anterior/próximo e o índice em drawer. */}
        <div className="md:hidden sticky top-[var(--altura-abas-normas,0px)] z-sticky -mx-4 px-3 py-2 bg-white border-b border-line">
          {buscaMobile ? (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-1.5">
                <SearchField
                  value={termo} onChange={setTermo} label="Buscar no texto" autoFocus className="flex-1 min-w-0"
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (e.shiftKey) busca.anterior(); else busca.proxima(); } }}
                />
                <ContadorBusca {...busca} termo={termo} />
                <IconButton icon="close" label="Fechar a busca" variant="ghost" onClick={() => { setBuscaMobile(false); setTermo(''); }} />
              </div>
              {contagens && (
                <TextLink onClick={() => setIndiceAberto(true)}>
                  Ver ocorrências por capítulo/anexo ({Object.values(contagens).reduce((a: number, b: number) => a + b, 0)})
                </TextLink>
              )}
            </div>
          ) : (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIndiceAberto(true)}
              aria-haspopup="dialog"
              className="flex-1 min-w-0 h-11 flex items-center gap-2 pl-3 pr-1.5 rounded-full border border-line text-left"
            >
              <span className="material-symbols-outlined text-[20px] text-navy shrink-0" aria-hidden="true">toc</span>
              <span className="flex-1 min-w-0 truncate text-sm font-bold text-navy">{item.rotulo} · {item.titulo}</span>
              <span className="material-symbols-outlined text-[22px] text-ink-3 shrink-0" aria-hidden="true">expand_more</span>
            </button>
          </div>
          )}
        </div>

        <div className="md:grid md:grid-cols-12 md:gap-6 md:items-start">
          {/* Desktop: índice fixo, com rolagem própria. */}
          <aside className="hidden md:block md:col-span-3 sticky top-[calc(var(--altura-abas-normas,0px)+1rem)] max-h-[calc(100dvh-6rem-var(--altura-abas-normas,0px))] overflow-y-auto overscroll-contain bg-white border border-line rounded-xl p-3">
            <div className="flex flex-col gap-1.5 mb-2">
              <CampoBusca valor={termo} onChange={setTermo} placeholder="Buscar no texto" onEnter={s => (s ? busca.anterior() : busca.proxima())} />
              <ContadorBusca {...busca} termo={termo} />
            </div>
            <ListaIndice ativo={item.id} onIr={irPara} contagens={contagens} />
          </aside>

          {/* Texto: 9 colunas, largura total do card. No celular, sem card (16 px de margem). */}
          <div ref={conteudo} className="md:col-span-9 -mx-4 px-4 py-5 bg-white md:mx-0 md:px-9 md:py-7 md:border md:border-line md:rounded-xl min-w-0">
            {/* Capa (primeira página do PDF) no topo, só ao abrir o primeiro item (Capítulo 1). */}
            {posicao === 0 && (
              <div className="flex justify-center mb-8">
                <img
                  src={urlImagem(CAPA_DGPM406.src)}
                  alt={CAPA_DGPM406.alt}
                  width={CAPA_DGPM406.largura}
                  height={CAPA_DGPM406.altura}
                  loading="eager"
                  decoding="async"
                  className="w-full max-w-[794px] h-auto rounded-lg border border-line bg-white"
                />
              </div>
            )}
            <div>
              <DestaquesNorma pagina="dgpm406" doc={item.id} raiz={conteudo} className="mb-4" />
              <p className="text-sm font-semibold text-ink-3 mb-2">
                {item.codigoAnexo ? `Anexos · ${posicao - ITENS_CAPITULOS.length + 1} de ${ITENS_ANEXOS.length}` : `Capítulos · ${posicao + 1} de ${ITENS_CAPITULOS.length}`}
              </p>
              {item.markdown ? (
                <MarkdownContent key={item.id} markdown={item.markdown} className="!max-w-none" />
              ) : (
                <div className="flex flex-col items-start gap-3">
                  <h2 className="text-titulo md:text-h1 font-extrabold text-navy leading-tight">{item.rotulo} — {item.titulo}</h2>
                  <p className="text-sm text-ink-3">O texto deste anexo ainda não está disponível na página. Abra o PDF do anexo.</p>
                  {item.codigoAnexo && (
                    <Button variant="secondary" icon="picture_as_pdf" loading={baixandoPdf} onClick={() => openPdf(anexoPdfPath(item.codigoAnexo!), `${item.rotulo} — ${item.titulo}`)}>
                      PDF do {item.rotulo}
                    </Button>
                  )}
                </div>
              )}
            </div>
            {/* Celular (BT6): anterior/próximo no fim do capítulo, não na barra. */}
            <div className="md:hidden mt-8 pt-4 border-t border-line flex items-center justify-between gap-2">
              <IconButton icon="chevron_left" label={anterior ? `Anterior: ${anterior.rotulo}` : 'Anterior'} variant="ghost" disabled={!anterior} onClick={() => anterior && irPara(anterior.id)} />
              <span className="text-xs font-medium text-ink-3 text-center">{item.rotulo}</span>
              <IconButton icon="chevron_right" label={proximo ? `Próximo: ${proximo.rotulo}` : 'Próximo'} variant="ghost" disabled={!proximo} onClick={() => proximo && irPara(proximo.id)} />
            </div>
          </div>
        </div>
      </Container>

      {indiceAberto && (
        <Drawer title="Índice" icon="toc" onClose={() => setIndiceAberto(false)}>
          <ListaIndice ativo={item.id} onIr={irPara} contagens={contagens} />
        </Drawer>
      )}

    </div>
  );
};
