// Ficheiro: components/Militares.tsx
// Página INSPECIONADOS: base de militares da ativa, servidores civis, dependentes e
// pensionistas (coleção "militares"). Busca, clique na linha abre a ficha do inspecionado (prévia no ⋮), edição dos dados, ativar/inativar para o
// appweb (só Admin), "Importar CSV" em lote (só Admin) e "Cadastrar novo" com duas abas: Militares (formulário em cascata com OM e
// quadros da MB) e Dep/Pens. (Dependente ou Pensionista).
import React, { useEffect, useMemo, useState } from 'react';
import { Container, PageHeader } from './ui/Page';
import { Button } from './ui/Button';
import { FilterChip } from './ui/FilterChip';
import { Dialog, ConfirmDialog } from './ui/Dialog';
import { Field, SearchField, controlClass } from './ui/Field';
import { ChoiceGroup } from './ui/ChoiceGroup';
import { StatusTag } from './ui/StatusTag';
import { EmptyState } from './ui/EmptyState';
import { Toast } from './ui/Toast';
import { Autocomplete, type OpcaoAutocomplete } from './ui/Autocomplete';
import { MenuAcoes } from './ui/MenuAcoes';
import { FiltroPopover } from './ui/FiltroPopover';
import { AbasSublinhadas } from './ui/AbasSublinhadas';
import { BarraFiltros } from './ui/BarraFiltros';
import { Lista, LinhaLista } from './ui/Lista';
import { CadastroInspecionado } from './militares/CadastroInspecionado';
import { ImportarInspecionadosCsv } from './militares/ImportarInspecionadosCsv';
import { MilitarDetalhe } from './militares/MilitarDetalhe';
import { InformacoesAdicionais, adicionaisDoMilitar, adicionaisParaPatch, validarAdicionais, type Adicionais } from './militares/InformacoesAdicionais';
import { enviarFotoMilitar } from '../services/militarFoto';
import { observarMilitares, atualizarMilitar, renomearMilitar, atualizarMilitaresEmLote, apagarMilitar, tipoDoInspecionado, OPCOES_SEXO, type MilitarRecord, type SexoInspecionado, type TipoInspecionado } from '../services/firestoreMilitares';
import { useNav } from '../context/NavContext';
import { canUseFeature } from '../config/permissions';
import { fichaPath } from '../config/routes';
import { useNavigate } from 'react-router-dom';
import { carregarOms, carregarCorposQuadros, carregarServicosHnre, normalizarBusca, montarInspecionado, separarPosto, aplicarSituacaoAoPgq, ehOficialMedico, omEhHnre, type OrganizacaoMilitar, type CorposQuadros, type PostoInfo, type ServicoHnre, type SituacaoMilitar } from '../utils/corposQuadros';
import { formatNip, formatCelular } from '../utils/format';
import { hojeISO } from '../utils/dados';
import { notificarAcao } from '../services/notificacoesPush';

type Filtro = 'todos' | 'ativos' | 'inativos';
type FiltroTipo = 'todos' | TipoInspecionado;

const ROTULO_TIPO: Record<TipoInspecionado, string> = { militar: 'Militar', dependente: 'Dependente', pensionista: 'Pensionista' };
const ROTULO_TIPO_PLURAL: Record<TipoInspecionado, string> = { militar: 'Militares', dependente: 'Dependentes', pensionista: 'Pensionistas' };
type ColunaOrdem = 'nome' | 'pgq' | 'om';

/** Posição hierárquica do posto/graduação dentro do P/G/Q (ex.: "CT (Md)" → CT; "CB-RM2-EF" → CB). Desconhecidos vão para o fim. */
const posicaoHierarquica = (pgq: string, postos: CorposQuadros['postos'] | undefined): number => {
  const sep = postos ? separarPosto(pgq, postos) : null;
  return sep && postos ? postos[sep.posto].ordem : 999;
};
const PAGINA = 100;

export const Militares: React.FC = () => {
  const nav = useNav();
  const navigate = useNavigate();
  const perfil = nav?.authUser?.perfil;
  const ehAdmin = perfil === 'admin';
  // Editar, apagar, ativar/inativar e ações em lote são só do Admin (firestore.rules); os demais perfis
  // consultam a base e, com a permissão "Cadastrar inspecionados", criam novos cadastros.
  const podeCadastrar = canUseFeature('militares.cadastrar', perfil);
  const [lista, setLista] = useState<MilitarRecord[] | null>(null);
  const [erroCarga, setErroCarga] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('ativos');
  const [busca, setBusca] = useState('');
  const [limite, setLimite] = useState(PAGINA);
  const [novo, setNovo] = useState(false);
  const [importando, setImportando] = useState(false);
  const [filtroTipo, setFiltroTipo] = useState<FiltroTipo>('todos');
  const [editando, setEditando] = useState<MilitarRecord | null>(null);
  const [detalhe, setDetalhe] = useState<MilitarRecord | null>(null);
  const [apagando, setApagando] = useState<MilitarRecord | null>(null);
  const [toast, setToast] = useState<{ msg: string; tone: 'success' | 'error' } | null>(null);
  const [oms, setOms] = useState<OrganizacaoMilitar[]>([]);
  const [postos, setPostos] = useState<CorposQuadros['postos']>();
  const [soHnre, setSoHnre] = useState(false);
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set());
  const [lote, setLote] = useState<null | 'posto' | 'servico' | 'inativar'>(null);
  const [ordem, setOrdem] = useState<{ col: ColunaOrdem; dir: 'asc' | 'desc' }>({ col: 'nome', dir: 'asc' });

  const avisar = (msg: string, tone: 'success' | 'error' = 'success') => { setToast({ msg, tone }); window.setTimeout(() => setToast(null), 4000); };

  useEffect(() => observarMilitares(setLista, e => setErroCarga(e.message || 'Não foi possível carregar os militares.')), []);
  useEffect(() => { carregarOms().then(setOms).catch(() => { /* sem lista, a edição mantém a OM atual */ }); }, []);
  useEffect(() => { carregarCorposQuadros().then(d => setPostos(d.postos)).catch(() => { /* sem hierarquia, P/G/Q fica no fim */ }); }, []);
  useEffect(() => { setLimite(PAGINA); }, [filtro, filtroTipo, busca, soHnre, ordem]);
  // A seleção vale só para o que está listado: mudou o filtro/busca, recomeça.
  useEffect(() => { setSelecionados(new Set()); }, [filtro, filtroTipo, busca, soHnre]);

  const ordenarPor = (col: ColunaOrdem) => setOrdem(o => (o.col === col ? { col, dir: o.dir === 'asc' ? 'desc' : 'asc' } : { col, dir: 'asc' }));

  const totais = useMemo(() => ({
    todos: lista?.length ?? 0,
    ativos: lista?.filter(m => m.ativo).length ?? 0,
    inativos: lista?.filter(m => !m.ativo).length ?? 0,
  }), [lista]);
  const totaisTipo = useMemo(() => ({
    militar: lista?.filter(m => tipoDoInspecionado(m) === 'militar').length ?? 0,
    dependente: lista?.filter(m => tipoDoInspecionado(m) === 'dependente').length ?? 0,
    pensionista: lista?.filter(m => tipoDoInspecionado(m) === 'pensionista').length ?? 0,
  }), [lista]);

  const opcoesTipo: { valor: FiltroTipo; rotulo: string; n: number }[] = [
    { valor: 'todos', rotulo: 'Todos os tipos', n: totais.todos },
    ...(['militar', 'dependente', 'pensionista'] as const).map(t => ({ valor: t, rotulo: ROTULO_TIPO_PLURAL[t], n: totaisTipo[t] })),
  ];

  const filtrada = useMemo(() => {
    const termos = normalizarBusca(busca).split(/\s+/).filter(Boolean);
    return (lista ?? [])
      .filter(m => (filtro === 'todos' ? true : filtro === 'ativos' ? m.ativo : !m.ativo))
      .filter(m => (filtroTipo === 'todos' ? true : tipoDoInspecionado(m) === filtroTipo))
      .filter(m => (soHnre ? m.om.trim().toUpperCase() === 'HNRE' : true))
      .filter(m => { const alvo = normalizarBusca(`${m.inspecionado} ${m.om} ${m.email} ${m.id}`); return termos.every(t => alvo.includes(t)); })
      .sort((a, b) => {
        const porNome = a.nome.localeCompare(b.nome, 'pt-BR');
        let cmp = 0;
        if (ordem.col === 'nome') cmp = porNome;
        else if (ordem.col === 'om') cmp = a.om.localeCompare(b.om, 'pt-BR', { sensitivity: 'base' }) || porNome;
        else cmp = posicaoHierarquica(a.pgq, postos) - posicaoHierarquica(b.pgq, postos) || a.pgq.localeCompare(b.pgq, 'pt-BR') || porNome;
        return ordem.dir === 'asc' ? cmp : -cmp;
      });
  }, [lista, filtro, filtroTipo, busca, soHnre, ordem, postos]);

  const alternarAtivo = async (m: MilitarRecord) => {
    try {
      await atualizarMilitar(m.id, { ativo: !m.ativo });
      notificarAcao('militar.editado');
      avisar(`${m.nome} agora está ${m.ativo ? 'inativo' : 'ativo'}.`);
    } catch (e: any) {
      avisar(e?.message || 'Não foi possível alterar o status.', 'error');
    }
  };

  const confirmarApagar = async () => {
    const m = apagando;
    if (!m) return;
    setApagando(null);
    try {
      await apagarMilitar(m.id);
      avisar(`${m.nome} apagado.`);
    } catch (e: any) {
      avisar(e?.message || 'Não foi possível apagar o cadastro.', 'error');
    }
  };

  // Clicar na linha (ou no nome, no celular) abre a ficha do inspecionado; a prévia fica no ⋮.
  const abrirFicha = (m: MilitarRecord) => navigate(fichaPath(m.id));
  const itensDe = (m: MilitarRecord) => [
    { rotulo: 'Ver prévia', icone: 'badge', onClick: () => setDetalhe(m) },
    ...(ehAdmin ? [
      { rotulo: m.ativo ? 'Inativar' : 'Ativar', icone: m.ativo ? 'person_off' : 'how_to_reg', onClick: () => alternarAtivo(m) },
      { rotulo: 'Editar', icone: 'edit', onClick: () => setEditando(m) },
      { rotulo: 'Apagar', icone: 'delete', perigo: true, onClick: () => setApagando(m) },
    ] : []),
  ];

  // Seleção para ações em lote (posto, serviço, inativar) só quando a busca contém "HNRe".
  const selecionavel = ehAdmin && normalizarBusca(busca).includes('hnre');
  const visiveis = filtrada.slice(0, limite);
  // Promoção e serviço do HNRe só fazem sentido para militares; dependentes e pensionistas ficam de fora.
  const escolhidos = useMemo(() => filtrada.filter(m => selecionados.has(m.id) && tipoDoInspecionado(m) === 'militar'), [filtrada, selecionados]);
  const todosMarcados = filtrada.length > 0 && escolhidos.length === filtrada.length;
  const alternarSelecao = (id: string) => setSelecionados(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const alternarTodos = () => setSelecionados(todosMarcados ? new Set() : new Set(filtrada.map(m => m.id)));
  const iconeOrdem = (c: ColunaOrdem) => (ordem.col === c ? (ordem.dir === 'asc' ? 'arrow_upward' : 'arrow_downward') : 'unfold_more');
  const ariaSort = (c: ColunaOrdem) => (ordem.col === c ? (ordem.dir === 'asc' ? 'ascending' as const : 'descending' as const) : 'none' as const);

  return (
    <div className="flex flex-col flex-1">
      <Toast message={toast?.msg ?? null} tone={toast?.tone} />
      <Container size="data" className={`pt-0 md:pt-8 pb-4 md:pb-10 flex flex-col gap-4`}>
        <PageHeader
          title="Inspecionados"
          description="Cadastro de militares da ativa, servidores civis, dependentes e pensionistas. Edite os dados e defina quem está ativo no appweb."
          // Importação em lote por CSV: exclusiva do Admin. "Cadastrar novo" é a primária: entra por último no
          // desktop e vira o FAB no celular (PageHeader `fab`), como em Pareceres — sem lotar a topbar.
          secundarias={[{ id: 'csv', rotulo: 'Importar CSV', icone: 'upload_file', onClick: () => setImportando(true), disabled: lista === null, permitido: ehAdmin }]}
          fab={podeCadastrar ? { icon: 'add', label: 'Cadastrar novo', onClick: () => setNovo(true) } : undefined}
        />

        {/* Situação do cadastro em abas sublinhadas (G2 — mesmo padrão de Inspeções, Concursos e Perícia Menor):
            ouro = ativa, contagem em pílula. Abaixo, busca + filtros em chip (tipo com opções = FiltroPopover; HNRe
            liga/desliga = FilterChip); no celular os chips rolam numa linha (M3). A lista é o painel das abas. */}
        <section aria-label="Lista de inspecionados" className="flex flex-col gap-4 md:gap-0 md:bg-white md:border md:border-line md:rounded-xl md:overflow-clip">
          <AbasSublinhadas<Filtro>
            rotulo="Situação do cadastro" idBase="militares-situacao" ativa={filtro} onChange={setFiltro} className="-mx-4 px-4 bg-white md:mx-0"
            abas={[
              { id: 'ativos', rotulo: 'Ativos', contagem: totais.ativos },
              { id: 'inativos', rotulo: 'Inativos', contagem: totais.inativos },
              { id: 'todos', rotulo: 'Todos', contagem: totais.todos },
            ]}
          />
          {/* Busca (44) → uma linha de chips roláveis → lista com "N itens" (CG2/CG3). */}
          <BarraFiltros
            className="md:p-4 md:flex-row md:items-center md:gap-2"
            busca={busca} onBusca={setBusca} rotuloBusca="Buscar inspecionado" placeholder="Buscar por nome, NIP, posto, OM ou e-mail…"
            rotuloFiltros="Filtros dos inspecionados"
            filtros={<>
              <FiltroPopover variante="chip" nome="Tipo de inspecionado" icone="badge" resumo={filtroTipo === 'todos' ? 'Todos os tipos' : ROTULO_TIPO_PLURAL[filtroTipo]} ativo={filtroTipo !== 'todos'}>
                {fechar => (
                  <fieldset>
                    <legend className="sr-only">Tipo de inspecionado</legend>
                    {opcoesTipo.map(({ valor, rotulo, n }) => (
                      <label key={valor} className="flex items-center gap-3 min-h-[44px] px-3 cursor-pointer hover:bg-thead">
                        <input type="radio" name="militares-tipo" className="w-5 h-5 shrink-0 accent-navy" checked={filtroTipo === valor} onChange={() => { setFiltroTipo(valor); fechar(); }} />
                        <span className={`flex-1 text-sm ${filtroTipo === valor ? 'font-bold text-navy' : 'font-semibold text-ink'}`}>{rotulo}</span>
                        <span className="text-xs text-ink-3 tabular-nums">{n}</span>
                      </label>
                    ))}
                  </fieldset>
                )}
              </FiltroPopover>
              <FilterChip ativo={soHnre} icon="local_hospital" onAlternar={() => setSoHnre(v => !v)}>Somente HNRe</FilterChip>
            </>}
          />

          <div id="militares-situacao-painel" role="tabpanel" aria-labelledby={`militares-situacao-aba-${filtro}`} className="md:border-t md:border-line">
          {erroCarga ? (
            <p role="alert" className="p-6 text-sm font-semibold text-wine">{erroCarga}</p>
          ) : lista === null ? (
            <p className="p-10 text-center text-sm text-ink-3" role="status">Carregando inspecionados…</p>
          ) : filtrada.length === 0 ? (
            <EmptyState icon="military_tech" title="Nenhum inspecionado encontrado" description="Ajuste a busca ou o filtro de situação." />
          ) : (
            <>
              {/* Mobile: Lista/LinhaLista — a linha abre a ficha (›); estado (StatusTag) no alto à direita; ⋮ (prévia, editar,
                  ativar/inativar, apagar) e a caixa de seleção em lote ficam ao lado, fora do botão da linha. */}
              <div className="md:hidden">
                {selecionavel && <label className="flex items-center gap-2 px-4 py-1 mb-2 text-xs font-semibold text-ink-3 min-h-[44px]">
                  <input type="checkbox" checked={todosMarcados} onChange={alternarTodos} className="w-5 h-5 accent-navy" />
                  Selecionar todos ({filtrada.length})
                </label>}
                <Lista
                  total={filtrada.length} singular="inspecionado" plural="inspecionados" rotulo="Inspecionados"
                  rodape={filtrada.length > visiveis.length ? <Button variant="secondary" onClick={() => setLimite(l => l + PAGINA)}>Mostrar mais</Button> : undefined}
                >
                  {visiveis.map(m => (
                    <LinhaLista
                      key={m.id} nomePessoa titulo={m.nome} ariaLabel={`Abrir a ficha de ${m.nome}`} onAbrir={() => abrirFicha(m)}
                      className={selecionados.has(m.id) ? 'bg-thead' : ''}
                      meta={<>
                        <span className="block">{formatNip(m.nip)} · {m.pgq}</span>
                        {soHnre && m.servico_label && <span className="block">{m.servico_label}</span>}
                        {tipoDoInspecionado(m) === 'dependente' && m.titularNome && <span className="block">Titular: {m.titularNome}</span>}
                      </>}
                      tag={<StatusTag tone={m.ativo ? 'success' : 'muted'}>{m.ativo ? 'Ativo' : 'Inativo'}</StatusTag>}
                      acaoExtra={<div className="flex items-center">
                        {selecionavel && <label className="w-11 h-11 flex items-center justify-center"><input type="checkbox" checked={selecionados.has(m.id)} onChange={() => alternarSelecao(m.id)} aria-label={`Selecionar ${m.nome}`} className="w-5 h-5 accent-navy" /></label>}
                        <MenuAcoes rotulo={`Ações para ${m.nome}`} itens={itensDe(m)} />
                      </div>}
                    />
                  ))}
                </Lista>
              </div>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-thead text-ink-3 text-xs border-b border-line">
                    <tr>
                      {selecionavel && (<th scope="col" className="pl-4 pr-0 py-3 w-10">
                        <input type="checkbox" checked={todosMarcados} onChange={alternarTodos} aria-label={`Selecionar todos os ${filtrada.length} militares da lista`} title="Selecionar todos da lista" className="w-5 h-5 accent-navy align-middle" />
                      </th>)}
                      <th scope="col" className="px-4 py-3 text-left font-semibold">NIP</th>
                      <th scope="col" aria-sort={ariaSort('pgq')} className="px-4 py-3 text-left font-semibold">
                        <button type="button" onClick={() => ordenarPor('pgq')} className="inline-flex items-center gap-1 min-h-[44px] font-semibold">Posto/Graduação<span className="material-symbols-outlined text-[16px]" aria-hidden="true">{iconeOrdem('pgq')}</span></button>
                      </th>
                      <th scope="col" aria-sort={ariaSort('nome')} className="px-4 py-3 text-left font-semibold">
                        <button type="button" onClick={() => ordenarPor('nome')} className="inline-flex items-center gap-1 min-h-[44px] font-semibold">Nome<span className="material-symbols-outlined text-[16px]" aria-hidden="true">{iconeOrdem('nome')}</span></button>
                      </th>
                      {soHnre && <th scope="col" className="px-4 py-3 text-left font-semibold">Serviço HNRe</th>}
                      <th scope="col" className="px-4 py-3 text-left font-semibold">Status</th>
                      <th scope="col" className="pr-2 py-3 w-14 text-right font-semibold"><span className="sr-only">Ações</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {visiveis.map(m => (
                      <tr key={m.id} onClick={() => abrirFicha(m)} className={`cursor-pointer hover:bg-thead transition-colors ${selecionados.has(m.id) ? 'bg-thead' : ''} ${m.ativo ? '' : 'text-ink-3'}`}>
                        {selecionavel && <td className="pl-4 pr-0 py-2" onClick={e => e.stopPropagation()}><input type="checkbox" checked={selecionados.has(m.id)} onChange={() => alternarSelecao(m.id)} aria-label={`Selecionar ${m.nome}`} className="w-5 h-5 accent-navy align-middle" /></td>}
                        <td className="px-4 py-2 tabular-nums whitespace-nowrap">{formatNip(m.nip)}</td>
                        <td className="px-4 py-2 whitespace-nowrap">{m.pgq}</td>
                        <td className="px-4 py-2 font-semibold text-navy"><button type="button" onClick={e => { e.stopPropagation(); abrirFicha(m); }} className="text-left" aria-label={`Abrir a ficha de ${m.nome}`}>{m.nome}</button>{tipoDoInspecionado(m) === 'dependente' && m.titularNome && <span className="block text-xs font-normal text-ink-3">Titular: {m.titularNome}</span>}</td>
                        {soHnre && <td className="px-4 py-2 text-ink">{m.servico_label || <span className="text-ink-4">—</span>}</td>}
                        <td className="px-4 py-2" onClick={e => e.stopPropagation()}>
                          {ehAdmin ? (
                            <button type="button" onClick={() => alternarAtivo(m)} title={m.ativo ? 'Clique para inativar' : 'Clique para ativar'} aria-label={`${m.ativo ? 'Inativar' : 'Ativar'} ${m.nome}`} className="min-h-[44px] flex items-center">
                              <StatusTag tone={m.ativo ? 'success' : 'muted'}>{m.ativo ? 'Ativo' : 'Inativo'}</StatusTag>
                            </button>
                          ) : (
                            <span className="min-h-[44px] flex items-center"><StatusTag tone={m.ativo ? 'success' : 'muted'}>{m.ativo ? 'Ativo' : 'Inativo'}</StatusTag></span>
                          )}
                        </td>
                        <td className="pr-2 py-1 text-right" onClick={e => e.stopPropagation()}><MenuAcoes rotulo={`Ações para ${m.nome}`} itens={itensDe(m)} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="hidden md:flex px-4 py-3 border-t border-line items-center justify-between gap-3 text-xs text-ink-3" role="status">
                <span>{visiveis.length} de {filtrada.length} inspecionado{filtrada.length !== 1 ? 's' : ''}</span>
                {filtrada.length > visiveis.length && <Button variant="secondary" onClick={() => setLimite(l => l + PAGINA)}>Mostrar mais</Button>}
              </div>
            </>
          )}
          </div>
        </section>
      </Container>

      {apagando && (
        <ConfirmDialog
          title="Apagar militar"
          message={<>Apagar definitivamente o cadastro de <strong>{apagando.nome}</strong> ({apagando.pgq})? Esta ação não pode ser desfeita. Se a intenção é só tirar o acesso ao appweb, use <strong>Inativar</strong>.</>}
          confirmLabel="Apagar"
          destructive
          onConfirm={confirmarApagar}
          onCancel={() => setApagando(null)}
        />
      )}
      {importando && ehAdmin && lista && <ImportarInspecionadosCsv existentes={lista} onClose={() => setImportando(false)} onImportado={(n, a) => { setImportando(false); avisar([n && `${n} inspecionado${n !== 1 ? 's' : ''} importado${n !== 1 ? 's' : ''}`, a && `${a} cadastro${a !== 1 ? 's' : ''} completado${a !== 1 ? 's' : ''}`].filter(Boolean).join(' e ') + '.'); }} />}
      {novo && <CadastroInspecionado onClose={() => setNovo(false)} onCriado={nome => { setNovo(false); avisar(`${nome} cadastrado.`); }} />}
      {lote === 'posto' && postos && <PromocaoEmLote militares={escolhidos} postos={postos} onClose={() => setLote(null)} onAplicado={n => { setLote(null); setSelecionados(new Set()); avisar(`Posto atualizado em ${n} militar${n !== 1 ? 'es' : ''}.`); }} onErro={m => avisar(m, 'error')} />}
      {lote === 'servico' && <ServicoEmLote militares={escolhidos} onClose={() => setLote(null)} onAplicado={n => { setLote(null); setSelecionados(new Set()); avisar(`Serviço do HNRe atualizado em ${n} militar${n !== 1 ? 'es' : ''}.`); }} onErro={m => avisar(m, 'error')} />}
      {lote === 'inativar' && (
        <ConfirmDialog
          title="Inativar militares"
          message={<>Inativar <strong>{escolhidos.filter(m => m.ativo).length}</strong> militar{escolhidos.filter(m => m.ativo).length !== 1 ? 'es' : ''} no appweb? Eles deixam de aparecer como ativos; os cadastros são mantidos e podem ser reativados depois.</>}
          confirmLabel="Inativar"
          destructive
          onConfirm={async () => {
            const alvos = escolhidos.filter(m => m.ativo);
            setLote(null);
            try {
              await atualizarMilitaresEmLote(alvos.map(m => ({ id: m.id, patch: { ativo: false } })));
              setSelecionados(new Set());
              avisar(`${alvos.length} militar${alvos.length !== 1 ? 'es' : ''} inativado${alvos.length !== 1 ? 's' : ''}.`);
            } catch (e: any) { avisar(e?.message || 'Não foi possível inativar.', 'error'); }
          }}
          onCancel={() => setLote(null)}
        />
      )}
      {detalhe && <MilitarDetalhe militar={detalhe} onClose={() => setDetalhe(null)} />}
      {editando && <MilitarEdicao militar={editando} oms={oms} postos={postos} onClose={() => setEditando(null)} onSalvo={nome => { setEditando(null); avisar(`Dados de ${nome} atualizados.`); }} />}
    </div>
  );
};

// ---------------------------------------------------------------------------

/** Edição do cadastro (só Admin) — também usada pelo ⋮ da Ficha do inspecionado. */
export const MilitarEdicao: React.FC<{ militar: MilitarRecord; oms: OrganizacaoMilitar[]; postos?: CorposQuadros['postos']; onClose: () => void; onSalvo: (nome: string) => void }> = ({ militar, oms, postos, onClose, onSalvo }) => {
  // Cadastro parcial (importação em lote de IS): campos obrigatórios ainda por preencher, destacados (ring dourado + aviso).
  const pendentes = new Set(militar.cadastroPendente ? militar.camposPendentes ?? [] : []);
  const destaque = (campo: string) => (pendentes.has(campo) ? 'ring-2 ring-gold rounded-lg p-2 -m-2' : '');
  const ajudaPendente = (campo: string, help?: string) => (pendentes.has(campo) ? 'Pendente: complete este campo (cadastro criado pela importação em lote de IS).' : help);
  const [nome, setNome] = useState(militar.nome);
  const [sexo, setSexo] = useState<SexoInspecionado | ''>(militar.sexo ?? '');
  const [nip, setNip] = useState(formatNip(militar.nip));
  const [pgq, setPgq] = useState(militar.pgq);
  const [email, setEmail] = useState(militar.email);
  const [celular, setCelular] = useState(formatCelular(militar.celular));
  const [dataNascimento, setDataNascimento] = useState(militar.dataNascimento ?? '');
  const [situacao, setSituacao] = useState<SituacaoMilitar>(militar.rm1 ? 'RM1' : militar.refo ? 'Refº' : '');
  const [vinculo, setVinculo] = useState<'Carreira' | 'Temporário' | 'Inativo'>(militar.temporario ? 'Temporário' : (militar.rm1 || militar.refo) ? 'Inativo' : 'Carreira');
  const [ativo, setAtivo] = useState<'Ativo' | 'Inativo'>(militar.ativo ? 'Ativo' : 'Inativo');
  const [omTexto, setOmTexto] = useState(militar.om);
  const [omSigla, setOmSigla] = useState(militar.om);
  const [adicionais, setAdicionais] = useState<Adicionais>(() => adicionaisDoMilitar(militar));
  const [erros, setErros] = useState<Record<string, string>>({});
  const [salvando, setSalvando] = useState(false);
  // Dependentes e pensionistas não têm OM própria, vínculo nem quadro: editam só os dados pessoais
  // (o dependente herda a OM do titular; o INSPECIONADO mantém o prefixo DEP-/PENS-).
  const tipo = tipoDoInspecionado(militar);
  const ehMilitar = tipo === 'militar';
  const hnre = ehMilitar && omEhHnre(omSigla);
  const medico = hnre && ehOficialMedico(pgq);

  const opcoesOm: OpcaoAutocomplete[] = useMemo(() => oms.map(o => ({ chave: `${o.sigla}|${o.nome}`, principal: o.sigla, secundaria: o.nome, busca: o.busca })), [oms]);

  const salvar = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const e: Record<string, string> = {};
    if (!nome.trim()) e.nome = 'Informe o nome completo.';
    if (nip.length !== 10) e.nip = 'O NIP tem o formato 00.0000.00.';
    if (tipo !== 'dependente' && !pgq.trim()) e.pgq = 'Informe o posto/graduação/quadro.';
    if (ehMilitar && vinculo === 'Inativo' && !situacao) e.situacao = 'Marque RM1 ou Refº.';
    if (ehMilitar && !omSigla && !situacao) e.om = 'Escolha a OM na lista.';
    if (celular && celular.replace(/\D/g, '').length < 10) e.celular = 'Informe o DDD e o número.';
    if (dataNascimento && dataNascimento > hojeISO()) e.dataNascimento = 'A data não pode ser futura.';
    if (hnre) Object.assign(e, validarAdicionais(adicionais, medico));
    setErros(e);
    if (Object.keys(e).length > 0) return;
    setSalvando(true);
    try {
      const nomeFinal = nome.trim().toUpperCase();
      const pgqFinal = tipo === 'dependente' ? militar.pgq : pgq.trim();
      const extras = hnre ? adicionaisParaPatch(adicionais, medico) : {};
      if (medico && adicionais.fotoNova) extras.fotoUrl = await enviarFotoMilitar(militar.id, adicionais.fotoNova);
      const alteracoes = {
        ...extras,
        nome: nomeFinal, ...(sexo ? { sexo } : {}), nip, pgq: pgqFinal, email: email.trim().toLowerCase(), ativo: ativo === 'Ativo',
        celular: celular.replace(/\D/g, ''), dataNascimento,
        inspecionado: montarInspecionado(pgqFinal, nip, nomeFinal),
        ...(ehMilitar ? { om: omSigla, temporario: vinculo === 'Temporário', rm1: situacao === 'RM1', refo: situacao === 'Refº' } : {}),
        // Cadastro parcial (importação em lote de IS) completado: sai das Pendências do Admin.
        ...(militar.cadastroPendente ? { cadastroPendente: false, camposPendentes: [] } : {}),
      };
      // O id do cadastro é o NIP só com dígitos: NIP novo = documento movido para o id novo.
      const idNovo = nip.replace(/\D/g, '');
      if (idNovo !== militar.id) await renomearMilitar(militar.id, idNovo, alteracoes);
      else { await atualizarMilitar(militar.id, alteracoes); notificarAcao('militar.editado'); }
      onSalvo(nomeFinal);
    } catch (err: any) {
      setErros({ geral: err?.message || 'Não foi possível salvar.' });
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Dialog
      title={`Editar ${ROTULO_TIPO[tipo].toLowerCase()} — ${militar.nome}`}
      icon="edit"
      size="lg"
      onClose={onClose}
      footer={(
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit" form="form-editar-militar" icon="save" loading={salvando}>Salvar alterações</Button>
        </>
      )}
    >
      <form id="form-editar-militar" onSubmit={salvar} noValidate className="space-y-4">
        {erros.geral && <p role="alert" className="text-sm font-semibold text-wine">{erros.geral}</p>}
        <Field label="Nome completo" required error={erros.nome}>
          {a => <input {...a} type="text" value={nome} onChange={e => setNome(e.target.value.toUpperCase())} className={`${a.className} uppercase`} autoComplete="off" />}
        </Field>
        <ChoiceGroup<SexoInspecionado> label="Sexo" emLinha options={OPCOES_SEXO} value={sexo} onChange={setSexo} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {tipo === 'dependente' ? (
            <Field label="Titular" help="O titular não pode ser alterado; para trocar, cadastre um novo dependente.">
              {a => <input {...a} type="text" value={`${militar.titularPosto ?? ''} ${militar.titularNome ?? ''}`.trim()} readOnly disabled />}
            </Field>
          ) : (
            <Field className={destaque('pgq')} label={ehMilitar ? 'Posto/Graduação/Quadro' : 'Posto/Graduação do pensionista'} required error={erros.pgq} help={ajudaPendente('pgq', ehMilitar ? 'Ex.: "CT (Md)", "1SG-EF".' : 'Ex.: "PENS-CMG".')}>
              {a => <input {...a} type="text" value={pgq} onChange={e => setPgq(e.target.value)} autoComplete="off" />}
            </Field>
          )}
          <Field label="NIP" required error={erros.nip}>
            {a => <input {...a} type="text" inputMode="numeric" value={nip} onChange={e => setNip(formatNip(e.target.value))} maxLength={10} className={`${a.className} tabular-nums`} />}
          </Field>
        </div>
        {ehMilitar && (
          <Autocomplete
            className={destaque('om')}
            label="OM" required={!situacao} error={erros.om} help={ajudaPendente('om')}
            valor={omTexto} opcoes={opcoesOm}
            onDigitar={t => { setOmTexto(t); setOmSigla(t === militar.om ? militar.om : ''); }}
            onSelecionar={o => { setOmTexto(`${o.principal} — ${o.secundaria}`); setOmSigla(o.principal); }}
          />
        )}
        <Field label="E-mail">
          {a => <input {...a} type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="off" />}
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Data de nascimento" error={erros.dataNascimento}>
            {a => <input {...a} type="date" value={dataNascimento} onChange={e => setDataNascimento(e.target.value)} />}
          </Field>
          <Field label="Celular" error={erros.celular}>
            {a => <input {...a} type="tel" inputMode="numeric" placeholder="(00) 00000-0000" value={celular} onChange={e => setCelular(formatCelular(e.target.value))} maxLength={15} autoComplete="off" />}
          </Field>
        </div>
        {ehMilitar && (
          <div className={destaque('vinculo')}>
            <ChoiceGroup<'Carreira' | 'Temporário' | 'Inativo'> label="Vínculo" value={vinculo} onChange={v => { setVinculo(v); if (v !== 'Inativo') { setSituacao(''); if (postos) setPgq(p => aplicarSituacaoAoPgq(p, '', postos)); } }} options={[{ value: 'Carreira', label: 'Carreira' }, { value: 'Temporário', label: 'Temporário' }, { value: 'Inativo', label: 'Inativo' }]} />
            {pendentes.has('vinculo') && <p className="mt-1 text-xs font-semibold text-gold-ink">Pendente: confirme o vínculo (cadastro criado pela importação em lote de IS).</p>}
          </div>
        )}
        {ehMilitar && vinculo === 'Inativo' && (
          <div className="flex flex-wrap items-center gap-x-6" role="group" aria-label="Situação na carreira">
            {(['RM1', 'Refº'] as const).map(v => (
              <label key={v} className={`flex items-center gap-3 min-h-[44px] ${situacao && situacao !== v ? 'opacity-50' : 'cursor-pointer'}`}>
                <input
                  type="checkbox" checked={situacao === v} disabled={!!situacao && situacao !== v} className="w-5 h-5 accent-navy"
                  onChange={() => { const novo = situacao === v ? '' : v; setSituacao(novo); setErros(x => ({ ...x, situacao: '' })); if (postos) setPgq(p => aplicarSituacaoAoPgq(p, novo, postos)); }}
                />
                <span className="text-sm font-semibold text-ink">{v}</span>
                <span className="text-xs text-ink-3">{v === 'RM1' ? 'Reserva da Marinha de 1ª Classe' : 'Reformado (idade-limite ou invalidez)'}</span>
              </label>
            ))}
            {erros.situacao && <p role="alert" className="w-full text-sm font-semibold text-wine">{erros.situacao}</p>}
          </div>
        )}
        {hnre && <InformacoesAdicionais valor={adicionais} onChange={setAdicionais} medico={medico} erros={erros} />}
        <ChoiceGroup<'Ativo' | 'Inativo'> label="Situação no appweb" value={ativo} onChange={setAtivo} options={[{ value: 'Ativo', label: 'Ativo' }, { value: 'Inativo', label: 'Inativo' }]} />
      </form>
    </Dialog>
  );
};

// ---------------------------------------------------------------------------

/** Troca o posto/graduação dos militares selecionados, preservando quadro/especialidade, e regrava o INSPECIONADO. */
const PromocaoEmLote: React.FC<{ militares: MilitarRecord[]; postos: CorposQuadros['postos']; onClose: () => void; onAplicado: (n: number) => void; onErro: (msg: string) => void }> = ({ militares, postos, onClose, onAplicado, onErro }) => {
  const [novoPosto, setNovoPosto] = useState('');
  const [salvando, setSalvando] = useState(false);

  const opcoes = useMemo(() => (Object.entries(postos) as [string, PostoInfo][]).sort((a, b) => a[1].ordem - b[1].ordem).map(([sigla, info]) => ({ sigla, ...info })), [postos]);

  const plano = useMemo(() => {
    if (!novoPosto) return { aplicar: [], iguais: 0, semPosto: [] as MilitarRecord[] };
    const aplicar: { m: MilitarRecord; pgq: string }[] = [];
    const semPosto: MilitarRecord[] = [];
    let iguais = 0;
    militares.forEach(m => {
      const sep = separarPosto(m.pgq, postos);
      if (!sep) { semPosto.push(m); return; }
      if (sep.posto === novoPosto) { iguais++; return; }
      aplicar.push({ m, pgq: `${novoPosto}${sep.resto}` });
    });
    return { aplicar, iguais, semPosto };
  }, [novoPosto, militares, postos]);

  const aplicar = async () => {
    setSalvando(true);
    try {
      await atualizarMilitaresEmLote(plano.aplicar.map(({ m, pgq }) => ({ id: m.id, patch: { pgq, inspecionado: montarInspecionado(pgq, m.nip, m.nome) } })));
      onAplicado(plano.aplicar.length);
    } catch (e: any) {
      onErro(e?.message || 'Não foi possível aplicar a alteração em lote.');
      setSalvando(false);
    }
  };

  return (
    <Dialog
      title="Alterar posto em lote"
      icon="military_tech"
      size="lg"
      onClose={onClose}
      footer={(
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button icon="check" loading={salvando} disabled={plano.aplicar.length === 0} onClick={aplicar}>
            {plano.aplicar.length > 0 ? `Aplicar a ${plano.aplicar.length} militar${plano.aplicar.length !== 1 ? 'es' : ''}` : 'Aplicar'}
          </Button>
        </>
      )}
    >
      <div className="space-y-4">
        <p>Novo posto/graduação para os <strong>{militares.length}</strong> militares selecionados. O quadro e a especialidade de cada um são mantidos; o INSPECIONADO é recalculado.</p>
        <Field label="Novo posto/graduação" required>
          {a => (
            /* ds-ok: select — campo de formulário, não barra de filtros */
            <select {...a} value={novoPosto} onChange={e => setNovoPosto(e.target.value)} className={`${a.className}`}>
              <option value="">Escolha…</option>
              {['Oficial', 'Praça', 'Servidor Civil'].map(cat => (
                <optgroup key={cat} label={cat}>
                  {opcoes.filter(o => o.categoria === cat).map(o => <option key={o.sigla} value={o.sigla}>{o.sigla} — {o.nome}</option>)}
                </optgroup>
              ))}
            </select>
          )}
        </Field>
        {novoPosto && (
          <>
            {plano.aplicar.length > 0 && (
              <div className="border border-line rounded-lg max-h-64 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-thead text-ink-3 sticky top-0"><tr><th scope="col" className="px-3 py-2 text-left font-semibold">Militar</th><th scope="col" className="px-3 py-2 text-left font-semibold">Antes</th><th scope="col" className="px-3 py-2 text-left font-semibold">Depois</th></tr></thead>
                  <tbody className="divide-y divide-line">
                    {plano.aplicar.map(({ m, pgq }) => (
                      <tr key={m.id}><td className="px-3 py-1.5 font-semibold text-navy">{m.nome}</td><td className="px-3 py-1.5 whitespace-nowrap">{m.pgq}</td><td className="px-3 py-1.5 whitespace-nowrap font-bold">{pgq}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {plano.iguais > 0 && <p className="text-xs text-ink-3">{plano.iguais} já {plano.iguais !== 1 ? 'estão' : 'está'} com este posto e {plano.iguais !== 1 ? 'serão ignorados' : 'será ignorado'}.</p>}
            {plano.semPosto.length > 0 && <p role="alert" className="text-xs font-semibold text-wine">Não foi possível identificar o posto de {plano.semPosto.map(m => m.nome).join(', ')}; edite {plano.semPosto.length !== 1 ? 'esses cadastros' : 'esse cadastro'} individualmente.</p>}
            {plano.aplicar.length === 0 && <p className="text-xs text-ink-3">Nenhuma alteração a aplicar.</p>}
          </>
        )}
      </div>
    </Dialog>
  );
};

// ---------------------------------------------------------------------------

/** Define o Serviço do HNRe (servico_label) dos militares selecionados que servem no HNRe. */
const ServicoEmLote: React.FC<{ militares: MilitarRecord[]; onClose: () => void; onAplicado: (n: number) => void; onErro: (msg: string) => void }> = ({ militares, onClose, onAplicado, onErro }) => {
  const [servicos, setServicos] = useState<ServicoHnre[]>([]);
  const [texto, setTexto] = useState('');
  const [escolhido, setEscolhido] = useState<ServicoHnre | null>(null);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => { carregarServicosHnre().then(setServicos).catch(() => setErro('Não foi possível carregar os serviços do HNRe.')); }, []);
  const alvos = militares.filter(m => omEhHnre(m.om));
  const opcoes: OpcaoAutocomplete[] = useMemo(() => servicos.map(s => ({ chave: s.servico_id, principal: s.servico, secundaria: s.servico_id, busca: normalizarBusca(`${s.servico_id} ${s.servico}`) })), [servicos]);

  const aplicar = async () => {
    if (!escolhido) { setErro('Escolha o serviço na lista.'); return; }
    setSalvando(true);
    try {
      await atualizarMilitaresEmLote(alvos.map(m => ({ id: m.id, patch: { servico_label: escolhido.servico_label } })));
      onAplicado(alvos.length);
    } catch (e: any) {
      onErro(e?.message || 'Não foi possível aplicar a alteração em lote.');
      setSalvando(false);
    }
  };

  return (
    <Dialog
      title="Alterar serviço do HNRe"
      icon="apartment"
      size="md"
      onClose={onClose}
      footer={(
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button icon="check" loading={salvando} disabled={alvos.length === 0} onClick={aplicar}>
            {alvos.length > 0 ? `Aplicar a ${alvos.length} militar${alvos.length !== 1 ? 'es' : ''}` : 'Aplicar'}
          </Button>
        </>
      )}
    >
      <div className="space-y-4">
        <p>Novo serviço (setor) para os militares selecionados que servem no HNRe.</p>
        {erro && <p role="alert" className="text-sm font-semibold text-wine">{erro}</p>}
        <Autocomplete
          label="Serviço do HNRe" required placeholder="Digite o nome ou o código do serviço"
          valor={texto} opcoes={opcoes}
          onDigitar={t => { setTexto(t); setEscolhido(null); setErro(''); }}
          onSelecionar={o => { const s = servicos.find(x => x.servico_id === o.chave); if (s) { setEscolhido(s); setTexto(s.servico_label); setErro(''); } }}
        />
        {militares.length > alvos.length && (
          <p className="text-xs text-ink-3">{militares.length - alvos.length} selecionado{militares.length - alvos.length !== 1 ? 's' : ''} não serve{militares.length - alvos.length !== 1 ? 'm' : ''} no HNRe e {militares.length - alvos.length !== 1 ? 'serão ignorados' : 'será ignorado'}.</p>
        )}
        {alvos.length === 0 && <p role="alert" className="text-xs font-semibold text-wine">Nenhum dos selecionados serve no HNRe.</p>}
      </div>
    </Dialog>
  );
};
