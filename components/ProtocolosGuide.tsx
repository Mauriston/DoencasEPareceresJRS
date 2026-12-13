// Ficheiro: components/ProtocolosGuide.tsx
// Leitor dos Protocolos Clínico-Assistenciais do HNRe (2025) com o mesmo índice da DGPM-406
// (components/DGPM406Guide.tsx, auditoria v3 §10): desktop com índice em 3/12 colunas, fixo e com
// rolagem própria, texto em 9 colunas (largura total do card); celular com barra fixa (protocolo
// atual) e o índice em drawer. O índice TROCA o documento exibido — um protocolo por vez, agrupado
// pelas 18 seções do documento. Ao abrir a página, o primeiro protocolo (salvo o deep link ?p=<id>).
// Busca no texto (como na DGPM-406): destaca no protocolo aberto e mostra, no índice, quantas
// ocorrências há em cada protocolo.
// Diferença para a DGPM-406: o texto tem TABELAS e IMAGENS (fluxogramas, quadros e radiografias
// extraídos do PDF para public/protocolos/) — ver utils/protocolosMarkdown.ts.
// O PDF integral abre numa nova aba pelo botão "Download" do cabeçalho.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Container, PageHeader } from './ui/Page';
import { Button, ButtonLink } from './ui/Button';
import { IconButton } from './ui/IconButton';
import { MenuAcoes } from './ui/MenuAcoes';
import { Drawer } from './ui/Drawer';
import { SearchField } from './ui/Field';
import { TextLink } from './ui/TextLink';
import { CampoBusca, ContadorBusca, useBuscaNoTexto } from './normas/BuscaNoTexto';
import { PROTOCOLOS, SECOES, protocoloPorId, type Protocolo } from './protocolos/catalogo';
import { acharOcorrencias } from '../utils/normaMarkdown';
import { renderizarProtocolo } from '../utils/protocolosMarkdown';
import { getMainScroller } from '../utils/dom';
import { getStoragePdfUrl, PROTOCOLOS_HNRE_PDF_PATH } from '../services/firebaseStorageNormas';

// ─── Índice ──────────────────────────────────────────────────────────────────

const ItemIndice: React.FC<{ item: Protocolo; ativo: boolean; onIr: (id: string) => void; ocorrencias?: number }> = ({ item, ativo, onIr, ocorrencias }) => (
  <li>
    <button
      type="button"
      onClick={() => onIr(item.id)}
      aria-current={ativo ? 'page' : undefined}
      className={`w-full text-left grid ${ocorrencias !== undefined ? 'grid-cols-[minmax(0,1fr)_auto]' : 'grid-cols-1'} gap-1.5 items-baseline px-2.5 py-1.5 min-h-9 rounded-md text-sm transition-colors ${
        ativo ? 'bg-thead text-navy font-bold shadow-[inset_3px_0_0_#FAB932]' : 'text-ink hover:bg-paper'
      }`}
    >
      <span>{item.rotulo}</span>
      {ocorrencias !== undefined && (
        <span className={`text-xs tabular-nums px-1.5 rounded-full ${ocorrencias ? 'bg-gold/20 text-navy font-bold' : 'text-ink-4'}`}>
          {ocorrencias}<span className="sr-only"> ocorrências</span>
        </span>
      )}
    </button>
  </li>
);

const ListaIndice: React.FC<{ ativo: string; onIr: (id: string) => void; contagens?: Record<string, number> | null }> = ({ ativo, onIr, contagens }) => (
  <nav aria-label="Índice dos Protocolos Clínicos" className="flex flex-col gap-1">
    {SECOES.map((secao, i) => (
      <React.Fragment key={secao.romano}>
        <p className={`text-xs font-bold tracking-label uppercase text-ink-3 px-2.5 pt-2 ${i ? 'mt-1 border-t border-line' : 'pt-1'}`}>
          {secao.romano} · {secao.nome}
        </p>
        <ul className="flex flex-col">
          {secao.protocolos.map(p => (
            <ItemIndice key={p.id} item={p} ativo={ativo === p.id} onIr={onIr} ocorrencias={contagens ? contagens[p.id] ?? 0 : undefined} />
          ))}
        </ul>
      </React.Fragment>
    ))}
  </nav>
);

// ─── Página ──────────────────────────────────────────────────────────────────

export const ProtocolosGuide: React.FC = () => {
  // O protocolo exibido vem da URL (?p=<id>, ex.: ?p=crise-hipertensiva), para o endereço ser
  // compartilhável; sem ele, o primeiro protocolo. Trocar pelo índice reescreve o parâmetro no
  // lugar (replace), para o Voltar sair da página — como na DGPM-406.
  const [searchParams, setSearchParams] = useSearchParams();
  const item = protocoloPorId(searchParams.get('p'));
  const [indiceAberto, setIndiceAberto] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfFalhou, setPdfFalhou] = useState(false);
  const [termo, setTermo] = useState('');
  const [buscaMobile, setBuscaMobile] = useState(false);
  const conteudo = useRef<HTMLDivElement>(null);

  // URL do PDF integral (Storage, exige login) obtida de antemão: o botão do cabeçalho é um
  // <a target="_blank"> de verdade, sem pop-up bloqueado.
  useEffect(() => {
    let vivo = true;
    getStoragePdfUrl(PROTOCOLOS_HNRE_PDF_PATH)
      .then(u => { if (vivo) { setPdfUrl(u); setPdfFalhou(!u); } })
      .catch(() => { if (vivo) setPdfFalhou(true); });
    return () => { vivo = false; };
  }, []);

  const html = useMemo(() => renderizarProtocolo(item.markdown), [item.markdown]);
  // Reaplica os destaques da busca quando o protocolo exibido muda.
  const busca = useBuscaNoTexto(conteudo, termo, item.id);
  const contagens = useMemo(() => {
    if (termo.trim().length < 2) return null;
    return Object.fromEntries(PROTOCOLOS.map(p => [p.id, acharOcorrencias(p.markdown, termo).length])) as Record<string, number>;
  }, [termo]);
  const posicao = PROTOCOLOS.indexOf(item);
  const anterior = posicao > 0 ? PROTOCOLOS[posicao - 1] : null;
  const proximo = posicao < PROTOCOLOS.length - 1 ? PROTOCOLOS[posicao + 1] : null;

  const irPara = (id: string) => {
    setIndiceAberto(false);
    const params = new URLSearchParams(searchParams);
    params.set('p', id);
    setSearchParams(params, { replace: true });
    const scroller = getMainScroller();
    if (scroller) scroller.scrollTo({ top: 0 });
    else window.scrollTo({ top: 0 });
  };

  const download = pdfUrl ? (
    <ButtonLink href={pdfUrl} target="_blank" rel="noopener noreferrer" variant="primary" icon="download" className="hidden md:inline-flex">
      Download<span className="sr-only"> (abre o PDF dos Protocolos Clínicos em nova aba)</span>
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
          title="Protocolos Clínicos"
          description="Protocolos Clínico-Assistenciais do HNRe · 2025 · 18 seções e 35 protocolos"
          actions={(
            <>
              {/* Desktop: botão no cabeçalho. Celular (NV2): nada com texto na topbar — vai para o ⋮. */}
              {download}
              <div className="md:hidden">
                <MenuAcoes rotulo="Mais ações dos Protocolos Clínicos" itens={[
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

        {/* Celular: barra fixa com o protocolo atual e o índice em drawer. */}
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
                  Ver ocorrências por protocolo ({Object.values(contagens).reduce((a: number, b: number) => a + b, 0)})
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
                <span className="flex-1 min-w-0 truncate text-sm font-bold text-navy">{item.secao} · {item.rotulo}</span>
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
            <ListaIndice ativo={item.id} onIr={irPara} contagens={contagens} />
          </aside>

          {/* Texto: 9 colunas, largura total do card. No celular, sem card (16 px de margem). */}
          <div ref={conteudo} className="md:col-span-9 -mx-4 px-4 py-5 bg-white md:mx-0 md:px-9 md:py-7 md:border md:border-line md:rounded-xl min-w-0">
            <p className="text-sm font-semibold text-ink-3 mb-2">
              Seção {item.secao} · {posicao + 1} de {PROTOCOLOS.length}
            </p>
            <div
              key={item.id}
              className="md-content md-protocolos !max-w-none"
              dangerouslySetInnerHTML={{ __html: html }}
            />
            {/* Celular (BT6): anterior/próximo no fim do protocolo, não na barra. */}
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
