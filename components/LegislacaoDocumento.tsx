// Ficheiro: components/LegislacaoDocumento.tsx
// Texto de uma norma da página Legislação (?doc=<id>), no padrão da DGPM-406 e da
// Portaria (auditoria v3, §10): índice fixo em 3/12 colunas no desktop (Drawer no
// celular) + texto em 9 colunas, na largura total do card. O PDF original abre numa nova aba
// pelo botão "Download" do cabeçalho (<a target="_blank" rel="noopener">).
// Normas "em capítulos" (utils/legislacao.ts → dividirEmCapitulos: ≥3 títulos `##` que não são artigos)
// seguem o modelo dos Protocolos Clínicos: UM capítulo por vez (capa → texto inicial → capítulos),
// ?c=<idDoCapítulo> na URL, anterior/próximo e índice em accordion (um capítulo aberto por vez, com os
// itens h3+ dentro). As demais normas mantêm a rolagem única. Os ids dos títulos são sempre os globais
// de titulosDoMarkdown (busca global ?t=): no capítulo são aplicados por posição, com o offset dele.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Container, PageHeader } from './ui/Page';
import { Button, ButtonLink } from './ui/Button';
import { Drawer } from './ui/Drawer';
import { IconButton } from './ui/IconButton';
import { MarkdownContent } from './MarkdownContent';
import { DestaquesNorma } from './normas/DestaquesNorma';
import { useBreadcrumbs } from '../context/BreadcrumbContext';
import { getStoragePdfUrl } from '../services/firebaseStorageNormas';
import { Lightbox } from './ordemInterna/Lightbox';
import {
  ID_INTRODUCAO, dividirEmCapitulos, itensDoIndice, paginaDoTitulo, renderizarLegislacaoComFiguras, titulosDoMarkdown, type TituloIndice,
} from '../utils/legislacao';
import { getMainScroller } from '../utils/dom';
import { capaDaLegislacao, ID_CAPA_DOCUMENTO } from '../utils/legislacaoCapas';
import { urlImagem } from '../utils/protocolosMarkdown';
import type { LegislacaoDoc } from '../services/firestoreLegislacao';

interface LegislacaoDocumentoProps {
  law: LegislacaoDoc;
  markdown: string;
  /** Mantido por compatibilidade: o Voltar saiu do cabeçalho (a trilha da topbar já volta). */
  onVoltar?: () => void;
}

const ListaIndice: React.FC<{ itens: TituloIndice[]; ativo: string | null; onIr: (id: string) => void }> = ({ itens, ativo, onIr }) => (
  <nav aria-label="Índice">
    <p className="px-2 pb-2 text-xs font-bold uppercase tracking-wide text-ink-3">Índice</p>
    <ul className="flex flex-col gap-0.5">
      {itens.map(t => (
        <li key={t.id}>
          <button
            type="button"
            onClick={() => onIr(t.id)}
            aria-current={ativo === t.id ? 'location' : undefined}
            className={`w-full text-left rounded-lg py-1.5 pr-2 text-sm leading-snug transition-colors hover:bg-paper focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold ${t.nivel > 2 ? 'pl-5' : 'pl-2'} ${ativo === t.id ? 'bg-thead font-bold text-navy' : 'text-ink'}`}
          >
            {t.texto}
          </button>
        </li>
      ))}
    </ul>
  </nav>
);

/** Uma "página" do modo capítulos: a capa, o texto inicial ou um capítulo. */
interface Pagina {
  id: string;
  rotulo: string;
  /** Sem markdown = a capa. */
  markdown?: string;
  offsetTitulos: number;
  itens: TituloIndice[];
}

const recuo = (nivel: number) => (nivel <= 3 ? 'pl-5' : nivel === 4 ? 'pl-8' : 'pl-11');

/** Índice em accordion por capítulo (desenho do ProtocolosGuide): "Capa" no topo; um capítulo aberto por vez. */
const ListaIndiceCapitulos: React.FC<{
  paginas: Pagina[];
  ativa: string;
  item: string | null;
  onIr: (pagina: string, item?: string) => void;
  idPrefixo: string;
}> = ({ paginas, ativa, item, onIr, idPrefixo }) => {
  const [aberta, setAberta] = useState<string | null>(ativa);
  useEffect(() => { setAberta(ativa); }, [ativa]);
  const classeAtivo = 'bg-thead text-navy font-bold shadow-[inset_3px_0_0_#FAB932]';
  return (
    <nav aria-label="Índice" className="flex flex-col gap-0.5">
      {paginas.map(p => {
        const ehAtiva = p.id === ativa;
        if (p.markdown === undefined) {
          return (
            <button
              key={p.id} type="button" onClick={() => onIr(p.id)} aria-current={ehAtiva ? 'page' : undefined}
              className={`w-full text-left flex items-center gap-2 px-2.5 py-2 min-h-9 rounded-md text-sm transition-colors ${ehAtiva ? classeAtivo : 'text-ink hover:bg-paper font-semibold'}`}
            >
              <span className="material-symbols-outlined text-[20px] text-ink-3" aria-hidden="true">menu_book</span>
              {p.rotulo}
            </button>
          );
        }
        const aberto = aberta === p.id;
        const idPainel = `${idPrefixo}-cap-${p.id}`;
        return (
          <div key={p.id} className="border-t border-line first-of-type:border-t-0">
            <button
              type="button"
              onClick={() => { if (ehAtiva) setAberta(aberto ? null : p.id); else onIr(p.id); }}
              aria-expanded={p.itens.length ? aberto : undefined}
              aria-controls={p.itens.length ? idPainel : undefined}
              aria-current={ehAtiva && !p.itens.length ? 'page' : undefined}
              className={`w-full text-left flex items-start gap-1.5 px-2.5 py-2 min-h-9 rounded-md transition-colors hover:bg-paper ${ehAtiva ? 'text-navy' : 'text-ink-3'}`}
            >
              <span className={`material-symbols-outlined text-[20px] shrink-0 transition-transform ${aberto ? 'rotate-180' : ''} ${p.itens.length ? '' : 'invisible'}`} aria-hidden="true">expand_more</span>
              <span className={`flex-1 min-w-0 text-xs tracking-label uppercase ${ehAtiva ? 'font-bold' : 'font-semibold'}`}>{p.rotulo}</span>
            </button>
            {aberto && p.itens.length > 0 && (
              <ul id={idPainel} className="flex flex-col pb-1">
                {p.itens.map(t => (
                  <li key={t.id}>
                    <button
                      type="button" onClick={() => onIr(p.id, t.id)} aria-current={item === t.id ? 'location' : undefined}
                      className={`w-full text-left pr-2.5 py-1.5 min-h-9 rounded-md text-sm leading-snug transition-colors ${recuo(t.nivel)} ${item === t.id ? classeAtivo : 'text-ink hover:bg-paper'}`}
                    >
                      {t.texto}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </nav>
  );
};

const BarraCapitulos: React.FC<{ paginas: Pagina[]; posicao: number; onIr: (id: string) => void; className?: string }> = ({ paginas, posicao, onIr, className = '' }) => {
  const anterior = posicao > 0 ? paginas[posicao - 1] : null;
  const proximo = posicao < paginas.length - 1 ? paginas[posicao + 1] : null;
  return (
    <div className={`flex items-center justify-between gap-2 ${className}`}>
      <IconButton icon="chevron_left" label={anterior ? `Anterior: ${anterior.rotulo}` : 'Anterior'} variant="ghost" disabled={!anterior} onClick={() => anterior && onIr(anterior.id)} />
      <span className="text-xs font-medium text-ink-3 text-center">{paginas[posicao].rotulo} · {posicao + 1} de {paginas.length}</span>
      <IconButton icon="chevron_right" label={proximo ? `Próximo: ${proximo.rotulo}` : 'Próximo'} variant="ghost" disabled={!proximo} onClick={() => proximo && onIr(proximo.id)} />
    </div>
  );
};

/** Texto (sem tags) da norma inteira como a página o renderiza: serve para os destaques de outros capítulos não virarem "órfãos". */
const textoRenderizado = (markdown: string): string => {
  const div = document.createElement('div');
  div.innerHTML = `<div class="md-content">${renderizarLegislacaoComFiguras(markdown)}</div>`;
  const nos: string[] = [];
  const w = document.createTreeWalker(div, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) nos.push((n as Text).data);
  return nos.join('');
};

export const LegislacaoDocumento: React.FC<LegislacaoDocumentoProps> = ({ law, markdown }) => {
  useBreadcrumbs([{ label: law.legislacao }]);
  const titulos = useMemo(() => titulosDoMarkdown(markdown), [markdown]);
  const norma = useMemo(() => dividirEmCapitulos(markdown), [markdown]);
  const capa = capaDaLegislacao(law.id);
  // Calculado só quando algum destaque não está no capítulo aberto (e uma única vez por texto).
  const textoCompleto = useMemo(() => {
    if (!norma) return undefined;
    let memo: string | null = null;
    return () => (memo ??= textoRenderizado(markdown));
  }, [norma, markdown]);
  const [searchParams, setSearchParams] = useSearchParams();
  const tituloParam = searchParams.get('t');
  const capituloParam = searchParams.get('c');

  // Modo capítulos: capa → texto inicial → capítulos. Modo único: nenhuma página, o texto todo rola.
  const paginas = useMemo<Pagina[]>(() => {
    if (!norma) return [];
    const lista: Pagina[] = [];
    if (capa) lista.push({ id: ID_CAPA_DOCUMENTO, rotulo: 'Capa', offsetTitulos: 0, itens: [] });
    if (norma.introducao) lista.push({ id: ID_INTRODUCAO, rotulo: 'Texto inicial', markdown: norma.introducao.markdown, offsetTitulos: 0, itens: norma.introducao.itens });
    norma.capitulos.forEach(c => lista.push({ id: c.id, rotulo: c.titulo, markdown: c.markdown, offsetTitulos: c.offsetTitulos, itens: c.itens }));
    return lista;
  }, [norma, capa]);
  // ?t= (busca global) vence ?c=: abre o capítulo que contém o título. Sem nenhum, a 1ª página (a capa, se houver).
  const idDoTitulo = norma && tituloParam ? paginaDoTitulo(norma, tituloParam) : null;
  const idAtual = idDoTitulo ?? (paginas.some(p => p.id === capituloParam) ? capituloParam! : paginas[0]?.id ?? '');
  const posicao = Math.max(0, paginas.findIndex(p => p.id === idAtual));
  const pagina: Pagina | null = norma ? paginas[posicao] : null;

  // "Capa" no topo do índice só quando há imagem de capa; o resto vem dos títulos do texto.
  const indice = useMemo(() => {
    if (norma) return paginas;
    const itens = itensDoIndice(titulos);
    return capa ? [{ id: ID_CAPA_DOCUMENTO, texto: 'Capa', nivel: 2 }, ...itens] : itens;
  }, [norma, paginas, titulos, capa]);
  const [ampliada, setAmpliada] = useState<{ src: string; legenda: string } | null>(null);
  const texto = useRef<HTMLDivElement>(null);
  const [ativo, setAtivo] = useState<string | null>(null);
  const [indiceAberto, setIndiceAberto] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfIndisponivel, setPdfIndisponivel] = useState(!law.pdfPath);

  // URL do PDF (Storage, exige login) obtida de antemão: o botão é um <a target="_blank"> de verdade.
  useEffect(() => {
    if (!law.pdfPath) return;
    let vivo = true;
    getStoragePdfUrl(law.pdfPath)
      .then(u => { if (vivo) { setPdfUrl(u); setPdfIndisponivel(!u); } })
      .catch(() => { if (vivo) setPdfIndisponivel(true); });
    return () => { vivo = false; };
  }, [law.pdfPath]);

  // Os ids dos títulos (mesma ordem de titulosDoMarkdown) entram no HTML renderizado: por posição, a partir do
  // offset da página (0 na rolagem única). Reaplicados antes de cada rolagem: uma nova renderização pode recriar o HTML.
  const offset = pagina?.offsetTitulos ?? 0;
  const aplicarIds = React.useCallback(() => {
    const els = texto.current?.querySelectorAll<HTMLElement>('h2, h3, h4, h5, h6');
    els?.forEach((el, i) => { if (titulos[offset + i]) el.id = titulos[offset + i].id; });
  }, [titulos, offset]);
  // Sem deps: o React 19 reatribui o innerHTML a cada render do pai (objeto __html novo) e isso apaga os ids.
  useLayoutEffect(aplicarIds);

  // A rolagem espera o Drawer (celular) fechar: ao fechar, ele devolve o foco ao botão "Índice" e a página
  // voltaria ao topo. Por isso o destino fica pendente e a rolagem roda no efeito, depois do fechamento.
  // `id` null = topo da página (troca de capítulo sem item).
  const [destino, setDestino] = useState<{ id: string | null } | null>(null);
  const irPara = (id: string) => {
    setIndiceAberto(false);
    setAtivo(id);
    setDestino({ id });
  };
  // Modo capítulos: troca a página (?c=, replace — o Voltar sai da norma, como nos Protocolos) e rola ao item ou ao topo.
  const irParaPagina = (idPagina: string, item?: string) => {
    setIndiceAberto(false);
    setAtivo(item ?? null);
    const params = new URLSearchParams(searchParams);
    params.set('c', idPagina);
    params.delete('t');
    setSearchParams(params, { replace: true });
    setDestino({ id: item ?? null });
  };
  useEffect(() => {
    if (!destino || indiceAberto) return;
    const quadro = requestAnimationFrame(() => {
      aplicarIds();
      const el = destino.id ? document.getElementById(destino.id) : null;
      if (el) { el.scrollIntoView({ behavior: pagina ? 'auto' : 'smooth', block: 'start' }); return; }
      const rolador = getMainScroller();
      if (rolador) rolador.scrollTo({ top: 0 }); else window.scrollTo({ top: 0 });
    });
    return () => cancelAnimationFrame(quadro);
  }, [destino, indiceAberto, aplicarIds, pagina]);

  // Entrada por link da busca global (?t=<id do título>): abre o capítulo que o contém (modo capítulos) e rola
  // até ele depois de o texto estar no DOM e de os ids serem aplicados (e depois do "começa no topo" do shell).
  useEffect(() => {
    if (!tituloParam) return;
    let raf = 0;
    const t = setTimeout(() => {
      raf = requestAnimationFrame(() => {
        aplicarIds();
        const el = document.getElementById(tituloParam);
        if (!el) return;
        setAtivo(tituloParam);
        el.scrollIntoView({ behavior: 'auto', block: 'start' });
      });
    }, 0);
    return () => { clearTimeout(t); cancelAnimationFrame(raf); };
  }, [tituloParam, markdown, idAtual, aplicarIds]);

  const download = pdfUrl ? (
    <ButtonLink href={pdfUrl} target="_blank" rel="noopener noreferrer" variant="primary" icon="download">
      Download<span className="sr-only"> (abre o PDF em nova aba)</span>
    </ButtonLink>
  ) : (
    <Button variant="primary" icon="download" disabled loading={!pdfIndisponivel} title={pdfIndisponivel ? 'PDF indisponível' : undefined}>
      Download
    </Button>
  );

  const rotuloMobile = pagina ? pagina.rotulo : (indice as TituloIndice[]).find(t => t.id === ativo)?.texto ?? 'Índice';
  const imagemCapa = capa && (
    <div id={ID_CAPA_DOCUMENTO} className="scroll-mt-[calc(5rem+var(--altura-abas-normas,0px))] flex justify-center mb-8">
      <button
        type="button"
        onClick={() => setAmpliada({ src: urlImagem(capa.src), legenda: capa.alt })}
        aria-label={`Ampliar a imagem: ${capa.alt}`}
        className="block w-full max-w-[794px] cursor-zoom-in rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
      >
        <img
          src={urlImagem(capa.src)}
          alt={capa.alt}
          width={capa.largura}
          height={capa.altura}
          loading="eager"
          decoding="async"
          className="w-full h-auto rounded-lg border border-line bg-white"
        />
      </button>
    </div>
  );
  const conteudoMd = pagina ? pagina.markdown : markdown;

  return (
    <div className="flex flex-col flex-1">
      <Container size="data" className="pt-4 md:pt-8 pb-4 md:pb-10">
        <PageHeader
          title={law.legislacao}
          description={law.titulo}
          descricaoNoCelular
          actions={download}
        />

        {indice.length > 0 && (
          <div className="md:hidden sticky top-[var(--altura-abas-normas,0px)] z-sticky -mx-4 px-3 py-2 bg-white border-b border-line">
            <button
              type="button"
              onClick={() => setIndiceAberto(true)}
              aria-haspopup="dialog"
              className="w-full h-10 flex items-center gap-2 pl-3 pr-1.5 rounded-full border border-line text-left"
            >
              <span className="material-symbols-outlined text-[20px] text-navy shrink-0" aria-hidden="true">toc</span>
              <span className="flex-1 min-w-0 truncate text-sm font-bold text-navy">{rotuloMobile}</span>
              <span className="material-symbols-outlined text-[22px] text-ink-3 shrink-0" aria-hidden="true">expand_more</span>
            </button>
          </div>
        )}

        <div className="md:grid md:grid-cols-12 md:gap-6 md:items-start">
          {indice.length > 0 && (
            <aside className="hidden md:block md:col-span-3 sticky top-[calc(var(--altura-abas-normas,0px)+1rem)] max-h-[calc(100dvh-6rem-var(--altura-abas-normas,0px))] overflow-y-auto overscroll-contain bg-white border border-line rounded-xl p-3">
              {pagina
                ? <ListaIndiceCapitulos paginas={paginas} ativa={pagina.id} item={ativo} onIr={irParaPagina} idPrefixo="indice-desktop" />
                : <ListaIndice itens={indice as TituloIndice[]} ativo={ativo} onIr={irPara} />}
            </aside>
          )}
          <div
            ref={texto}
            className={`${indice.length > 0 ? 'md:col-span-9' : 'md:col-span-12'} -mx-4 px-4 py-5 bg-white md:mx-0 md:px-9 md:py-7 md:border md:border-line md:rounded-xl min-w-0`}
          >
            <DestaquesNorma pagina="legislacao" doc={law.id} raiz={texto} className="mb-4" textoCompleto={textoCompleto} />
            {pagina && <BarraCapitulos paginas={paginas} posicao={posicao} onIr={irParaPagina} className="mb-4" />}
            {/* Capa: primeira página do PDF, antes do texto (modo único) ou como a 1ª página (capítulos). Sem títulos aqui dentro (aplicarIds casa h2–h6 por posição). */}
            {(!pagina || pagina.markdown === undefined) && imagemCapa}
            {conteudoMd !== undefined && (
              <div
                key={idAtual}
                className="[&_h2]:scroll-mt-[calc(5rem+var(--altura-abas-normas,0px))] [&_h3]:scroll-mt-[calc(5rem+var(--altura-abas-normas,0px))] [&_h4]:scroll-mt-[calc(5rem+var(--altura-abas-normas,0px))]"
                onClick={e => {
                  const figura = (e.target as HTMLElement).closest<HTMLElement>('[data-ampliar]');
                  if (figura) { e.preventDefault(); setAmpliada({ src: figura.dataset.ampliar!, legenda: figura.dataset.legenda ?? '' }); }
                }}
              >
                <MarkdownContent markdown={conteudoMd} figuras className="!max-w-none md-legislacao" />
              </div>
            )}
            {pagina && <BarraCapitulos paginas={paginas} posicao={posicao} onIr={irParaPagina} className="mt-8 pt-4 border-t border-line" />}
          </div>
        </div>
      </Container>

      {ampliada && <Lightbox src={ampliada.src} legenda={ampliada.legenda} onFechar={() => setAmpliada(null)} />}

      {indiceAberto && (
        <Drawer title="Índice" icon="toc" onClose={() => setIndiceAberto(false)}>
          {pagina
            ? <ListaIndiceCapitulos paginas={paginas} ativa={pagina.id} item={ativo} onIr={irParaPagina} idPrefixo="indice-drawer" />
            : <ListaIndice itens={indice as TituloIndice[]} ativo={ativo} onIr={irPara} />}
        </Drawer>
      )}
    </div>
  );
};
