// Ficheiro: components/OrdemInternaGuide.tsx
// Página "Ordem Interna e POP": a Ordem Interna nº 02-05D da JRS/HNRe e os três POP
// JRS/HNRe de 2026, transcritos dos PDF assinados para content/ordem-interna/*.md
// (proveniência em scripts/ordem-interna/README.md).
//
// O MESMO componente é índice e leitor, como na Legislação (components/LawReference.tsx):
//   • sem ?doc=  → índice em cards (um por documento, com assunto e data);
//   • com ?doc=  → o documento, no layout dos Protocolos Clínicos (components/ProtocolosGuide.tsx):
//     desktop com índice em 3/12 colunas, fixo e com rolagem própria, e texto em 9/12;
//     celular com barra fixa (documento atual) e o índice em drawer.
// O índice lateral é um ACORDEÃO: o primeiro nível são os quatro documentos (as
// subpáginas) e o painel de cada um traz as seções daquele documento.
// Busca no texto (como na DGPM-406 e nos Protocolos): destaca no documento aberto e mostra,
// no índice, quantas ocorrências há em cada documento.
// O texto renderizado tem três elementos interativos, todos tratados por delegação de
// clique no contêiner (o HTML vem do marked, o React não o reconcilia):
//   [data-secao]  → rola até a seção (lista de Anexos da Ordem Interna);
//   [data-rota]   → navega para outra página do app (DGPM-406, Legislação);
//   [data-storage]→ abre um PDF do Storage numa aba nova (Regimento Interno do HNRe);
//   [data-ampliar]→ abre a imagem no modal (Lightbox).
// O PDF assinado de cada documento abre numa nova aba pelo botão "Download" do cabeçalho
// (Firebase Storage, prefixo ordem-interna/ — exige login).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Container, PageHeader } from './ui/Page';
import { Button, ButtonLink } from './ui/Button';
import { Card } from './ui/Card';
import { GradeCards } from './ui/Grade';
import { IconButton } from './ui/IconButton';
import { MenuAcoes } from './ui/MenuAcoes';
import { Drawer } from './ui/Drawer';
import { SearchField } from './ui/Field';
import { TextLink } from './ui/TextLink';
import { Toast } from './ui/Toast';
import { CampoBusca, ContadorBusca, useBuscaNoTexto } from './normas/BuscaNoTexto';
import { DOCUMENTOS, documentoPorId, type DocumentoComTexto } from './ordemInterna/catalogo';
import { Lightbox } from './ordemInterna/Lightbox';
import { acharOcorrencias } from '../utils/normaMarkdown';
import { renderizarOrdemInterna } from '../utils/ordemInternaMarkdown';
import { getMainScroller } from '../utils/dom';
import { getStoragePdfUrl } from '../services/firebaseStorageNormas';

const DESCRICAO = 'Ordem Interna da Junta Regular de Saúde do HNRe e os Procedimentos Operacionais Padrão (POP) da JRS, com os fluxogramas dos anexos.';

// ─── Índice em cards (sem ?doc=) ─────────────────────────────────────────────

const CardDocumento: React.FC<{ doc: DocumentoComTexto; onAbrir: (id: string) => void }> = ({ doc, onAbrir }) => (
  <Card as="li" padding="none" className="relative hover:border-navy transition-colors">
    <button
      type="button"
      onClick={() => onAbrir(doc.id)}
      className="w-full h-full flex items-start gap-3 p-4 text-left rounded-xl hover:bg-paper transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold"
    >
      <span className="w-10 h-10 shrink-0 bg-paper rounded-full border border-line flex items-center justify-center">
        <span className="material-symbols-outlined text-[22px] text-navy" aria-hidden="true">{doc.icone}</span>
      </span>
      <span className="flex flex-col flex-1 min-w-0">
        <span className="text-h3 font-bold text-navy">{doc.titulo}</span>
        <span className="text-ink-3 font-body text-xs font-medium leading-relaxed mt-0.5">{doc.subtitulo}</span>
        <span className="text-ink-4 text-xs font-semibold tabular-nums mt-2">{doc.data} · {doc.secoes.length} seções</span>
      </span>
      <span className="material-symbols-outlined text-[22px] text-ink-3 shrink-0" aria-hidden="true">chevron_right</span>
    </button>
  </Card>
);

// ─── Índice lateral: acordeão de documentos (com ?doc=) ──────────────────────

interface IndiceProps {
  /** Documento exibido na página. */
  aberto: DocumentoComTexto;
  /** Documento com o painel de seções expandido (nem sempre é o exibido). */
  expandido: string | null;
  onExpandir: (id: string) => void;
  onIrDocumento: (id: string, secao?: string) => void;
  onIrSecao: (idSecao: string) => void;
  contagens?: Record<string, number> | null;
  /** Prefixo dos ids ARIA (o índice aparece duas vezes: aside do desktop e drawer do celular). */
  idBase: string;
}

const ListaIndice: React.FC<IndiceProps> = ({ aberto, expandido, onExpandir, onIrDocumento, onIrSecao, contagens, idBase }) => (
  <nav aria-label="Índice da Ordem Interna e dos POP">
    <ul className="flex flex-col gap-1">
      {DOCUMENTOS.map(doc => {
        const ativo = doc.id === aberto.id;
        const expandidoAqui = expandido === doc.id;
        const ocorrencias = contagens ? contagens[doc.id] ?? 0 : undefined;
        const painelId = `${idBase}-painel-${doc.id}`;
        return (
          <li key={doc.id}>
            <div className={`flex items-center gap-0.5 rounded-md transition-colors ${ativo ? 'bg-thead shadow-[inset_3px_0_0_#FAB932]' : 'hover:bg-paper'}`}>
              <button
                type="button"
                onClick={() => onIrDocumento(doc.id)}
                aria-current={ativo ? 'page' : undefined}
                className={`flex-1 min-w-0 text-left flex items-baseline gap-1.5 px-2.5 py-1.5 min-h-9 rounded-md text-sm ${ativo ? 'text-navy font-bold' : 'text-ink font-semibold'}`}
              >
                <span className="flex-1 min-w-0">{doc.rotulo}</span>
                {ocorrencias !== undefined && (
                  <span className={`text-xs tabular-nums px-1.5 rounded-full ${ocorrencias ? 'bg-gold/20 text-navy font-bold' : 'text-ink-4'}`}>
                    {ocorrencias}<span className="sr-only"> ocorrências</span>
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => onExpandir(doc.id)}
                aria-expanded={expandidoAqui}
                aria-controls={painelId}
                aria-label={`${expandidoAqui ? 'Recolher' : 'Expandir'} as seções de ${doc.rotulo}`}
                className="shrink-0 w-9 h-9 flex items-center justify-center rounded-md text-ink-3 hover:text-navy"
              >
                <span
                  className={`material-symbols-outlined text-[20px] transition-transform ${expandidoAqui ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                >
                  expand_more
                </span>
              </button>
            </div>
            {expandidoAqui && (
              <ul id={painelId} className="flex flex-col border-l border-line ml-3 pl-1 mt-0.5 mb-1">
                {doc.secoes.map(secao => (
                  <li key={secao.id}>
                    <button
                      type="button"
                      onClick={() => (ativo ? onIrSecao(secao.id) : onIrDocumento(doc.id, secao.id))}
                      className="w-full text-left px-2.5 py-1.5 min-h-9 rounded-md text-xs font-medium text-ink-3 hover:bg-paper hover:text-navy transition-colors"
                    >
                      {secao.rotulo}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  </nav>
);

// ─── Página ──────────────────────────────────────────────────────────────────

export const OrdemInternaGuide: React.FC = () => {
  // O documento exibido vem da URL (?doc=pop-1-2026), para o endereço ser compartilhável;
  // sem ele, o índice em cards. Abrir/trocar pelo índice reescreve o parâmetro no lugar
  // (replace), como nos Protocolos — o Voltar do navegador sai da página.
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const aberto = documentoPorId(searchParams.get('doc'));
  const [indiceAberto, setIndiceAberto] = useState(false);
  const [expandido, setExpandido] = useState<string | null>(aberto?.id ?? null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfFalhou, setPdfFalhou] = useState(false);
  const [termo, setTermo] = useState('');
  const [buscaMobile, setBuscaMobile] = useState(false);
  const [ampliada, setAmpliada] = useState<{ src: string; legenda: string } | null>(null);
  const [erroArquivo, setErroArquivo] = useState<string | null>(null);
  const conteudo = useRef<HTMLDivElement>(null);
  // Seção a rolar depois que o próximo documento terminar de renderizar.
  const secaoPendente = useRef<string | null>(null);

  // URL do PDF assinado do documento aberto (Storage, exige login) obtida de antemão: o botão
  // do cabeçalho é um <a target="_blank"> de verdade, sem pop-up bloqueado.
  useEffect(() => {
    if (!aberto) { setPdfUrl(null); setPdfFalhou(false); return; }
    let vivo = true;
    setPdfUrl(null);
    setPdfFalhou(false);
    getStoragePdfUrl(aberto.pdf)
      .then(u => { if (vivo) { setPdfUrl(u); setPdfFalhou(!u); } })
      .catch(() => { if (vivo) setPdfFalhou(true); });
    return () => { vivo = false; };
  }, [aberto?.pdf]);

  const html = useMemo(() => (aberto ? renderizarOrdemInterna(aberto.markdown) : ''), [aberto?.markdown]);
  // Reaplica os destaques da busca quando o documento exibido muda.
  const busca = useBuscaNoTexto(conteudo, termo, aberto?.id);
  const contagens = useMemo(() => {
    if (termo.trim().length < 2) return null;
    return Object.fromEntries(DOCUMENTOS.map(d => [d.id, acharOcorrencias(d.markdown, termo).length])) as Record<string, number>;
  }, [termo]);

  const mudarParams = (mut: (p: URLSearchParams) => void) => {
    const p = new URLSearchParams(searchParams);
    mut(p);
    setSearchParams(p, { replace: true });
  };
  const rolarAoTopo = () => {
    const scroller = getMainScroller();
    if (scroller) scroller.scrollTo({ top: 0 });
    else window.scrollTo({ top: 0 });
  };
  // As figuras entram com loading="lazy" e sem altura reservada: enquanto não carregam, o
  // documento é mais curto do que será e um destino abaixo delas fica no lugar errado. Antes
  // de rolar até uma seção, força o carregamento e espera (no máximo 1,5 s) a altura final.
  const alturaFinalDasFiguras = async () => {
    const raiz = conteudo.current;
    if (!raiz) return;
    const imgs: HTMLImageElement[] = Array.from(raiz.querySelectorAll('.md-figura-img'));
    const pendentes = imgs.filter(img => !img.complete || img.naturalWidth === 0);
    if (!pendentes.length) return;
    pendentes.forEach(img => { img.loading = 'eager'; });
    await Promise.race([
      Promise.all(pendentes.map(img => new Promise<void>(resolve => {
        img.addEventListener('load', () => resolve(), { once: true });
        img.addEventListener('error', () => resolve(), { once: true });
      }))),
      new Promise<void>(resolve => { window.setTimeout(resolve, 1500); }),
    ]);
  };

  // Rola até a seção (<h2 id>) deixando folga para a barra fixa do celular.
  const rolarAteSecao = (idSecao: string, suave = true) => {
    const el = document.getElementById(idSecao);
    if (!el) return false;
    const topo = el.getBoundingClientRect().top;
    const comportamento: ScrollBehavior = suave ? 'smooth' : 'auto';
    const scroller = getMainScroller();
    if (scroller) scroller.scrollTo({ top: scroller.scrollTop + topo - scroller.getBoundingClientRect().top - 72, behavior: comportamento });
    else window.scrollTo({ top: window.scrollY + topo - 72, behavior: comportamento });
    return true;
  };
  const abrir = (id: string, secao?: string) => {
    setIndiceAberto(false);
    setExpandido(id);
    secaoPendente.current = secao ?? null;
    mudarParams(p => p.set('doc', id));
    if (!secao) rolarAoTopo();
  };
  const irParaSecao = async (idSecao: string) => {
    setIndiceAberto(false);
    await alturaFinalDasFiguras();
    rolarAteSecao(idSecao);
  };
  const voltar = () => {
    setIndiceAberto(false);
    setBuscaMobile(false);
    setTermo('');
    mudarParams(p => p.delete('doc'));
    rolarAoTopo();
  };

  // Troca de documento pedida com uma seção de destino: o HTML novo só existe depois do render.
  useEffect(() => {
    if (!secaoPendente.current || !aberto) return;
    const alvo = secaoPendente.current;
    secaoPendente.current = null;
    requestAnimationFrame(() => { void alturaFinalDasFiguras().then(() => rolarAteSecao(alvo, false)); });
  }, [aberto?.id]);

  // PDF do Storage citado no texto (referência A): a URL assinada só existe em tempo de
  // execução, então a aba é aberta na hora (sem pré-carregar todos os arquivos citados).
  const abrirArquivo = async (caminho: string, rotulo: string) => {
    const avisar = (msg: string) => {
      setErroArquivo(msg);
      window.setTimeout(() => setErroArquivo(null), 6000);
    };
    try {
      const url = await getStoragePdfUrl(caminho);
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
      else avisar(`${rotulo}: arquivo indisponível no momento.`);
    } catch {
      avisar(`${rotulo}: não foi possível abrir o arquivo agora.`);
    }
  };

  // Delegação de clique no HTML do marked: âncoras de seção, links para outras páginas
  // do app e imagens ampliáveis (ver utils/ordemInternaMarkdown.ts).
  const aoClicarNoTexto = (e: React.MouseEvent<HTMLDivElement>) => {
    const alvo = e.target as HTMLElement;
    const ancora = alvo.closest<HTMLElement>('[data-secao]');
    if (ancora) { e.preventDefault(); irParaSecao(ancora.dataset.secao!); return; }
    const rota = alvo.closest<HTMLElement>('[data-rota]');
    if (rota) { e.preventDefault(); navigate(rota.dataset.rota!); return; }
    const arquivo = alvo.closest<HTMLElement>('[data-storage]');
    if (arquivo) { e.preventDefault(); abrirArquivo(arquivo.dataset.storage!, arquivo.textContent ?? 'o arquivo'); return; }
    const figura = alvo.closest<HTMLElement>('[data-ampliar]');
    if (figura) { e.preventDefault(); setAmpliada({ src: figura.dataset.ampliar!, legenda: figura.dataset.legenda ?? '' }); }
  };

  // ── Índice em cards ──
  if (!aberto) {
    return (
      <div className="flex flex-col flex-1">
        <Container size="data" className="pt-4 md:pt-8 pb-4 md:pb-10">
          <PageHeader title="Ordem Interna e POP" description={DESCRICAO} descricaoNoCelular />
          <GradeCards as="ul" colunas={4} aria-label="Documentos da Ordem Interna e POP">
            {DOCUMENTOS.map(doc => <CardDocumento key={doc.id} doc={doc} onAbrir={abrir} />)}
          </GradeCards>
        </Container>
      </div>
    );
  }

  // ── Leitor ──
  const posicao = DOCUMENTOS.indexOf(aberto);
  const anterior = posicao > 0 ? DOCUMENTOS[posicao - 1] : null;
  const proximo = posicao < DOCUMENTOS.length - 1 ? DOCUMENTOS[posicao + 1] : null;
  const propsIndice = {
    aberto, expandido, contagens,
    onExpandir: (id: string) => setExpandido(a => (a === id ? null : id)),
    onIrDocumento: abrir,
    onIrSecao: irParaSecao,
  };

  const download = pdfUrl ? (
    <ButtonLink href={pdfUrl} target="_blank" rel="noopener noreferrer" variant="primary" icon="download" className="hidden md:inline-flex">
      Download<span className="sr-only"> (abre o PDF assinado de {aberto.titulo} em nova aba)</span>
    </ButtonLink>
  ) : (
    <Button variant="primary" icon="download" loading={!pdfFalhou} disabled title={pdfFalhou ? 'PDF indisponível' : undefined} className="hidden md:inline-flex">
      Download
    </Button>
  );

  return (
    <div className="flex flex-col flex-1 relative">
      <Container size="data" className="pt-4 md:py-8 pb-4 md:pb-10">
        <PageHeader
          title={aberto.titulo}
          tituloTopbar="Ordem Interna e POP"
          description={`${aberto.subtitulo} · ${aberto.data}`}
          actions={(
            <>
              {/* Desktop: botões no cabeçalho. Celular (NV2): nada com texto na topbar — vai para o ⋮. */}
              <Button variant="secondary" icon="arrow_back" onClick={voltar} className="hidden md:inline-flex">
                Todos os documentos
              </Button>
              {download}
              <div className="md:hidden">
                <MenuAcoes rotulo="Mais ações da Ordem Interna e POP" itens={[
                  { rotulo: 'Todos os documentos', icone: 'arrow_back', onClick: voltar },
                  { rotulo: 'Buscar no texto', icone: 'search', onClick: () => setBuscaMobile(true) },
                  {
                    rotulo: 'Download (PDF)', icone: 'download',
                    desabilitado: !pdfUrl, dica: !pdfUrl ? (pdfFalhou ? 'PDF indisponível' : 'Carregando o PDF…') : undefined,
                    onClick: () => { if (pdfUrl) window.open(pdfUrl, '_blank', 'noopener,noreferrer'); },
                  },
                ]} />
              </div>
            </>
          )}
        />

        {/* Celular: barra fixa com o documento atual e o índice em drawer. */}
        <div className="md:hidden sticky top-0 z-sticky -mx-4 px-3 py-2 bg-white border-b border-line">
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
                  Ver ocorrências por documento ({Object.values(contagens).reduce((a: number, b: number) => a + b, 0)})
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
                <span className="flex-1 min-w-0 truncate text-sm font-bold text-navy">{aberto.rotulo}</span>
                <span className="material-symbols-outlined text-[22px] text-ink-3 shrink-0" aria-hidden="true">expand_more</span>
              </button>
            </div>
          )}
        </div>

        <div className="md:grid md:grid-cols-12 md:gap-6 md:items-start">
          {/* Desktop: índice fixo, com rolagem própria. */}
          <aside className="hidden md:block md:col-span-3 sticky top-4 max-h-[calc(100dvh-6rem)] overflow-y-auto overscroll-contain bg-white border border-line rounded-xl p-3">
            <div className="flex flex-col gap-1.5 mb-2">
              <CampoBusca valor={termo} onChange={setTermo} placeholder="Buscar no texto" onEnter={s => (s ? busca.anterior() : busca.proxima())} />
              <ContadorBusca {...busca} termo={termo} />
            </div>
            <ListaIndice {...propsIndice} idBase="oi-aside" />
          </aside>

          {/* Texto: 9 colunas, largura total do card. No celular, sem card (16 px de margem). */}
          <div ref={conteudo} className="md:col-span-9 -mx-4 px-4 py-5 bg-white md:mx-0 md:px-9 md:py-7 md:border md:border-line md:rounded-xl min-w-0">
            <p className="text-sm font-semibold text-ink-3 mb-2">
              Documento {posicao + 1} de {DOCUMENTOS.length} · {aberto.data}
            </p>
            <div
              key={aberto.id}
              onClick={aoClicarNoTexto}
              className="md-content md-protocolos md-ordem-interna !max-w-none"
              dangerouslySetInnerHTML={{ __html: html }}
            />
            {/* Celular (BT6): anterior/próximo no fim do documento, não na barra. */}
            <div className="md:hidden mt-8 pt-4 border-t border-line flex items-center justify-between gap-2">
              <IconButton icon="chevron_left" label={anterior ? `Anterior: ${anterior.rotulo}` : 'Anterior'} variant="ghost" disabled={!anterior} onClick={() => anterior && abrir(anterior.id)} />
              <TextLink onClick={voltar}>Todos os documentos</TextLink>
              <IconButton icon="chevron_right" label={proximo ? `Próximo: ${proximo.rotulo}` : 'Próximo'} variant="ghost" disabled={!proximo} onClick={() => proximo && abrir(proximo.id)} />
            </div>
          </div>
        </div>
      </Container>

      {indiceAberto && (
        <Drawer title="Índice" icon="toc" onClose={() => setIndiceAberto(false)}>
          <ListaIndice {...propsIndice} idBase="oi-drawer" />
        </Drawer>
      )}

      <Toast message={erroArquivo} tone="error" />

      {ampliada && <Lightbox src={ampliada.src} legenda={ampliada.legenda} onFechar={() => setAmpliada(null)} />}
    </div>
  );
};
