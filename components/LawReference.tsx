// Ficheiro: components/LawReference.tsx
// Página Legislação: itens vindos do Firestore (coleção "legislacao"), agrupados
// em abas (DGPM · Portarias · Outras MB · Leis e Decretos · Res CFM, ?grupo=; padrão DGPM). A faixa de abas fica fixa sob a topbar em todos os estados (lista e leitor). A DGPM-406 e a Portaria 3.551 são
// itens com leitor próprio (?doc=dgpm-406 / ?doc=portaria-gm-md-3551-2021), sem depender do Firestore. O clique abre o
// texto da norma (?doc=<id>, content/legislacao/<id>.md) com índice e botão Download;
// sem texto convertido, abre o PDF do Storage em nova aba.
import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Container, PageHeader } from './ui/Page';
import { abrirPdf } from '../services/abrirPdf';
import { Card } from './ui/Card';
import { GradeCards } from './ui/Grade';
import { EmptyState } from './ui/EmptyState';
import { IconButton } from './ui/IconButton';
import { Toast } from './ui/Toast';
import { AbasSublinhadas } from './ui/AbasSublinhadas';
import { LegislacaoDocumento } from './LegislacaoDocumento';
import { ID_DGPM_406, ID_PORTARIA_3551 } from '../config/routes';
import { comItensVirtuais } from '../utils/legislacaoVirtual';

// Leitor próprio da Portaria 3.551/2021 (carrega os .md eager): só entra no chunk quando o item é aberto.
const PortariaGuide = React.lazy(() => import('./PortariaGuide').then(m => ({ default: m.PortariaGuide })));
// Leitor próprio da DGPM-406 (9ª Rev; carrega os .md eager): idem, só ao abrir o item.
const DGPM406Guide = React.lazy(() => import('./DGPM406Guide').then(m => ({ default: m.DGPM406Guide })));
import { GRUPOS_LEGISLACAO, GRUPO_PADRAO_LEGISLACAO, grupoDaLegislacao, carregarTextoDaLegislacao, temTextoDaLegislacao, type GrupoLegislacao } from '../utils/legislacao';
import { getMainScroller } from '../utils/dom';
import { LegislacaoForm } from './LegislacaoForm';
import { IMAGEM_PADRAO_LEGISLACAO, listarLegislacao, LegislacaoDoc } from '../services/firestoreLegislacao';
import { getStoragePdfUrl } from '../services/firebaseStorageNormas';

interface LawReferenceProps {
  /** Só o Admin cadastra novas legislações. */
  podeCadastrar?: boolean;
}

export const LawReference: React.FC<LawReferenceProps> = ({ podeCadastrar = false }) => {
  const [itensFirestore, setItens] = useState<LegislacaoDoc[] | null>(null);
  // Itens estáticos (DGPM-406) entram na lista mesmo sem documento no Firestore.
  const itens = useMemo(() => (itensFirestore ? comItensVirtuais(itensFirestore, IMAGEM_PADRAO_LEGISLACAO) : null), [itensFirestore]);
  const [erro, setErro] = useState(false);
  const [abrindo, setAbrindo] = useState<string | null>(null);
  const [novo, setNovo] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const [params, setParams] = useSearchParams();
  const grupoParam = params.get('grupo') as GrupoLegislacao | null;
  const grupo: GrupoLegislacao = GRUPOS_LEGISLACAO.some(g => g.value === grupoParam) ? grupoParam! : GRUPO_PADRAO_LEGISLACAO;
  const docId = params.get('doc');

  const carregar = () => listarLegislacao().then(setItens).catch(() => setErro(true));
  useEffect(() => { carregar(); }, []);

  const contagem = useMemo(() => {
    const c: Record<GrupoLegislacao, number> = { leis: 0, portarias: 0, dgpm: 0, cfm: 0, outras: 0 };
    (itens ?? []).forEach(i => { c[grupoDaLegislacao(i.id, i.legislacao)]++; });
    return c;
  }, [itens]);
  const visiveis = (itens ?? []).filter(i => grupoDaLegislacao(i.id, i.legislacao) === grupo);

  const rolarAoTopo = () => (getMainScroller() ?? window).scrollTo({ top: 0 });
  const mudarParams = (mut: (p: URLSearchParams) => void) => {
    const p = new URLSearchParams(params);
    mut(p);
    setParams(p);
  };
  // Aba (também a já ativa): vai à página inicial do grupo (lista de cards), sem nenhum parâmetro de documento.
  const escolherGrupo = (g: GrupoLegislacao) => {
    setParams(new URLSearchParams({ grupo: g }));
    rolarAoTopo();
  };
  const voltar = () => { mudarParams(p => ['doc', 't', 'secao', 'item', 'cap'].forEach(k => p.delete(k))); rolarAoTopo(); };

  const abrir = async (law: LegislacaoDoc) => {
    if (law.id === ID_DGPM_406 || temTextoDaLegislacao(law.id)) {
      mudarParams(p => { p.set('grupo', grupoDaLegislacao(law.id, law.legislacao)); p.set('doc', law.id); ['t', 'secao', 'item', 'cap'].forEach(k => p.delete(k)); });
      rolarAoTopo();
      return;
    }
    if (!law.pdfPath) { alert('O PDF desta norma ainda não está disponível.'); return; }
    setAbrindo(law.id);
    try {
      const pdfPath = law.pdfPath;
      let indisponivel = false;
      await abrirPdf(async () => { const url = await getStoragePdfUrl(pdfPath); if (!url) indisponivel = true; return url || ''; })
        .catch(e => { if (!indisponivel) throw e; });
      if (indisponivel) { alert('O PDF desta norma ainda não está disponível.'); return; }
    } catch {
      alert('Não foi possível abrir o PDF. Tente novamente.');
    } finally {
      setAbrindo(null);
    }
  };

  const lawAberta = docId ? (itens ?? []).find(i => i.id === docId) : undefined;
  // Texto da norma aberta: carregado sob demanda (chunk próprio por norma).
  const [textoAberto, setTextoAberto] = useState<{ id: string; md: string | null } | null>(null);
  const ehDgpm406 = docId === ID_DGPM_406; // idem: abre o leitor da DGPM-406 mesmo antes de a lista carregar
  const ehPortaria3551 = docId === ID_PORTARIA_3551; // não depende do Firestore: os links antigos da Portaria sempre abrem o leitor
  const idAberto = lawAberta && !ehPortaria3551 && !ehDgpm406 && temTextoDaLegislacao(lawAberta.id) ? lawAberta.id : null;
  useEffect(() => {
    if (!idAberto) return;
    let vivo = true;
    carregarTextoDaLegislacao(idAberto)
      .then(md => { if (vivo) setTextoAberto({ id: idAberto, md }); })
      .catch(() => { if (vivo) setTextoAberto({ id: idAberto, md: null }); });
    return () => { vivo = false; };
  }, [idAberto]);
  const carregandoNorma = <div className="flex flex-col flex-1"><Container size="data" className="pt-4 md:pt-8"><p className="text-sm text-ink-3">Carregando…</p></Container></div>;
  let leitor: React.ReactNode = null;
  if (ehDgpm406) leitor = <React.Suspense fallback={carregandoNorma}><DGPM406Guide /></React.Suspense>;
  else if (ehPortaria3551) leitor = <React.Suspense fallback={carregandoNorma}><PortariaGuide /></React.Suspense>;
  else if (lawAberta && idAberto) {
    if (textoAberto?.id !== idAberto) leitor = carregandoNorma;
    else if (textoAberto.md) leitor = <LegislacaoDocumento law={lawAberta} markdown={textoAberto.md} onVoltar={voltar} />;
  }

  // Faixa de abas igual à da Ficha: fixa logo abaixo da topbar, em todos os estados (lista e leitor).
  // --altura-abas-normas (48 px = item da aba) é lida pelos leitores para deslocar barras fixas, índices e âncoras.
  const faixaAbas = (
    <div className="sticky top-0 z-sticky bg-white border-b border-line print:static">
      <Container size="data">
        <AbasSublinhadas<GrupoLegislacao>
          idBase="legislacao"
          rotulo="Grupos de legislação"
          ativa={grupo}
          onChange={escolherGrupo}
          distribuir="nunca"
          className="-mx-4 px-4 md:mx-0 md:px-0"
          abas={GRUPOS_LEGISLACAO.map(g => ({ id: g.value, rotulo: g.label, contagem: itens ? contagem[g.value] : undefined }))}
        />
      </Container>
    </div>
  );
  const raiz = 'flex flex-col flex-1 [--altura-abas-normas:48px]';

  if (leitor) {
    return (
      <div className={raiz}>
        {faixaAbas}
        <div id="legislacao-painel" className="flex flex-col flex-1">{leitor}</div>
      </div>
    );
  }

  return (
    <div className={raiz}>
      {faixaAbas}
      <Container size="data" className="pt-4 md:pt-8 pb-4 md:pb-10">
        <PageHeader title="Normas e Legislação" description="Pesquise as leis e normas que fundamentam as inspeções de saúde."
          fab={podeCadastrar ? { icon: 'add', label: 'Cadastrar lei', onClick: () => setNovo(true) } : undefined}
        />

        {erro && <p className="text-sm text-ink-3">Não foi possível carregar a legislação.</p>}
        {!erro && itens === null && <p className="text-sm text-ink-3">Carregando…</p>}

        <div id="legislacao-painel" role="tabpanel" aria-labelledby={`legislacao-aba-${grupo}`}>
        {itens !== null && visiveis.length === 0 && <Card padding="none"><EmptyState icon="gavel" title="Nenhuma norma neste grupo" description="Escolha outro grupo acima para ver as demais leis." /></Card>}
        <GradeCards colunas={3}>
          {visiveis.map((law) => {
            const isBrasao = law.imageUrl.includes('brasao-da-republica');

            return (
              <Card key={law.id} padding="none" className="relative group hover:border-navy transition-colors flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => abrir(law)}
                  disabled={abrindo === law.id}
                  className="flex-1 min-w-0 flex items-center gap-3 p-4 hover:bg-paper transition-colors cursor-pointer text-left disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold"
                >
                  <div className="w-10 h-10 flex-shrink-0 bg-paper rounded-full overflow-hidden border border-line flex items-center justify-center p-0.5">
                    <img
                      src={law.imageUrl}
                      alt={law.legislacao}
                      className={`w-full h-full object-contain transition-transform duration-300 ${
                        isBrasao ? 'scale-[1.5]' : ''
                      }`}
                      referrerPolicy="no-referrer"
                    />
                  </div>

                  <div className="flex flex-col flex-1 min-w-0">
                    <h3 className="text-h3 text-navy mb-0.5">
                      {law.legislacao}
                    </h3>
                    <p className="text-ink-3 font-body text-xs font-medium leading-relaxed">
                      {law.titulo}
                    </p>
                  </div>
                </button>

                <IconButton
                  icon="info"
                  label={`Ementa: ${law.providencias}`}
                  variant="ghost"
                  size="sm"
                  className="mr-3"
                  onClick={() => alert(law.providencias)}
                />
              </Card>
            );
          })}
        </GradeCards>
        </div>
      </Container>
      <Toast message={aviso} />
      {novo && (
        <LegislacaoForm
          proximaOrdem={Math.max(0, ...(itens ?? []).map(i => i.ordem ?? 0)) + 1}
          onClose={() => setNovo(false)}
          onCriada={nome => {
            setNovo(false);
            carregar();
            setAviso(`${nome} cadastrada.`);
            window.setTimeout(() => setAviso(null), 4000);
          }}
        />
      )}
    </div>
  );
};
