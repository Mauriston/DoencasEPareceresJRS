// Ficheiro: components/inspecoes/ImportarLoteISDialog.tsx
// Importação em lote de IS por CSV do SINAIS (só Admin). Passos: arrastar/escolher um ou mais arquivos →
// pré-visualização (importa / ignorada + motivo / precisa de data+perito) → gravar → relatório. Regras em
// utils/importacaoLoteIS.ts; gravação em importarLoteIS (cria também os cadastros parciais pendentes).
import React, { useMemo, useRef, useState } from 'react';
import { CascaFormulario } from '../ficha/CascaFormulario';
import { Button } from '../ui/Button';
import { AcoesRodape } from '../ui/AcoesRodape';
import { importarLoteIS, type InspecaoRecord } from '../../services/firestoreInspecoes';
import type { MilitarDoc, MilitarRecord } from '../../services/firestoreMilitares';
import type { PeritoIS } from '../../services/peritosIS';
import { carregarFinalidadesIS } from '../../utils/corposQuadros';
import { carregarFormasConclusao } from '../../utils/validacaoLaudo';
import {
  lerCsvLoteIS, proporLote, chaveLinha, MOTIVO_PENDENTE_MSG_LOTE,
  type LinhaLoteIS, type ResultadoLinha,
} from '../../utils/importacaoLoteIS';
import { ocupadosDe, hojeISO, type BloqueioAgenda, type ConfigAgenda } from '../../utils/inspecoes';
import { resolverFinalidadesIA } from '../../services/finalidadeIA';

interface Props {
  militares: MilitarRecord[];
  peritos: PeritoIS[];
  config: ConfigAgenda;
  bloqueios: BloqueioAgenda[];
  inspecoes: InspecaoRecord[];
  usuario: string;
  uid: string;
  onClose: () => void;
  /** Lote gravado (≥ 1 IS): a página avisa e recarrega. */
  onConcluido: (gravadas: number) => void;
}

interface Relatorio { gravadas: number; semHorario: string[]; falhas: { is: string; erro: string }[]; cadastrosCriados: number; semMinuta: string[] }

const fmt = (iso: string) => (iso ? iso.split('-').reverse().join('/') : '—');

/** Lê um arquivo tentando UTF-8; o CSV exportado do SINAIS costuma vir em ISO-8859-1/Windows-1252. */
const lerArquivoTexto = async (f: File): Promise<string> => {
  const buf = await f.arrayBuffer();
  let t = new TextDecoder('utf-8').decode(buf);
  if (t.includes('\uFFFD')) t = new TextDecoder('windows-1252').decode(buf);
  return t;
};

export const ImportarLoteISDialog: React.FC<Props> = ({ militares, peritos, config, bloqueios, inspecoes, usuario, uid, onClose, onConcluido }) => {
  const entrada = useRef<HTMLInputElement>(null);
  const [arrastando, setArrastando] = useState(false);
  const [lendo, setLendo] = useState(false);
  const [erro, setErro] = useState('');
  const [linhas, setLinhas] = useState<LinhaLoteIS[] | null>(null);
  const [iaFinalidades, setIaFinalidades] = useState<Map<string, { finalidade: string; grupo: string; amp: string } | null>>(new Map());
  const [respostas, setRespostas] = useState<Map<string, { data: string; peritoUid: string }>>(new Map());
  /** "As MSGs de resultado dessas IS já foram enviadas?" — uma resposta só para o lote inteiro. */
  const [respostaMsgJaEnviada, setRespostaMsgJaEnviada] = useState<boolean | undefined>(undefined);
  const [progresso, setProgresso] = useState<{ feitas: number; total: number } | null>(null);
  const [relatorio, setRelatorio] = useState<Relatorio | null>(null);

  // Listas de referência (finalidades e formas de conclusão), carregadas junto com o(s) arquivo(s).
  const [grupos, setGrupos] = useState<Awaited<ReturnType<typeof carregarFinalidadesIS>> | null>(null);
  const [formas, setFormas] = useState<Awaited<ReturnType<typeof carregarFormasConclusao>> | null>(null);

  const resultados = useMemo<ResultadoLinha[] | null>(() => {
    if (!linhas || !grupos || !formas) return null;
    return proporLote(linhas, {
      grupos, formas, militares, peritos, config, bloqueios, usuario,
      existentes: new Map(inspecoes.map(i => [i.id, i])), ocupados: ocupadosDe(inspecoes),
      iaFinalidades, respostasAbertaJrs: respostas, hoje: hojeISO(), respostaMsgJaEnviada,
    });
  }, [linhas, grupos, formas, militares, peritos, config, bloqueios, inspecoes, usuario, iaFinalidades, respostas, respostaMsgJaEnviada]);

  const aceitas = useMemo(() => (resultados ?? []).filter((r): r is Extract<ResultadoLinha, { ok: true }> => r.ok === true), [resultados]);
  const pendentesResposta = useMemo(() => (resultados ?? []).filter((r): r is Extract<ResultadoLinha, { ok: 'pendente_resposta' }> => r.ok === 'pendente_resposta'), [resultados]);
  const pendenteMsgLote = pendentesResposta.some(r => r.motivo === MOTIVO_PENDENTE_MSG_LOTE);
  const ignoradas = (resultados?.length ?? 0) - aceitas.length - pendentesResposta.length;
  const novosCadastros = useMemo(() => {
    const porNip = new Map<string, MilitarDoc>();
    aceitas.forEach(a => { if (a.novoCadastro) porNip.set(a.novoCadastro.nip, a.novoCadastro); });
    return [...porNip.values()];
  }, [aceitas]);

  const escolher = async (arquivos: FileList | File[] | null) => {
    const lista = arquivos ? Array.from(arquivos).filter(f => /\.csv$/i.test(f.name) || f.type.includes('csv')) : [];
    if (!lista.length) return;
    setErro(''); setLendo(true); setLinhas(null); setRelatorio(null); setRespostas(new Map()); setRespostaMsgJaEnviada(undefined);
    try {
      const todasLinhas: LinhaLoteIS[] = [];
      const erros: string[] = [];
      for (const f of lista) {
        const texto = await lerArquivoTexto(f);
        const lido = lerCsvLoteIS(texto, f.name);
        if (lido.erro) { erros.push(`${f.name}: ${lido.erro}`); continue; }
        todasLinhas.push(...lido.linhas);
      }
      if (!todasLinhas.length) throw new Error(erros.length ? erros.join(' ') : 'Nenhuma linha encontrada nos arquivos.');
      if (erros.length) setErro(erros.join(' '));
      const [g, f] = await Promise.all([carregarFinalidadesIS(), carregarFormasConclusao()]);
      setGrupos(g); setFormas(f);
      // Finalidades sem casamento determinístico: resolve por IA (uma chamada só, textos únicos).
      const { acharFinalidade } = await import('../../utils/importacaoIS');
      const semCasamento = todasLinhas.filter(l => !acharFinalidade(l.finalidade, g)).map(l => l.finalidade);
      if (semCasamento.length) {
        try { setIaFinalidades(await resolverFinalidadesIA(semCasamento, g)); }
        catch { /* segue sem IA: essas linhas ficam "finalidade não reconhecida" */ }
      }
      setLinhas(todasLinhas);
    } catch (e: any) {
      setErro(e?.message || 'Não foi possível ler o(s) arquivo(s).');
    } finally {
      setLendo(false);
      if (entrada.current) entrada.current.value = '';
    }
  };

  const gravar = async () => {
    setProgresso({ feitas: 0, total: aceitas.length });
    const r = await importarLoteIS(
      aceitas.map(a => ({ is: a.linha.is, dados: a.dados, atual: a.atual, minutaParaRegistrar: a.minutaParaRegistrar })),
      (feitas, total) => setProgresso({ feitas, total }),
      novosCadastros,
      { uid, usuario },
    );
    setProgresso(null);
    setRelatorio({ gravadas: r.gravadas.length, semHorario: r.semHorario, falhas: r.falhas, cadastrosCriados: r.cadastrosCriados, semMinuta: r.semMinuta });
    if (r.gravadas.length) onConcluido(r.gravadas.length);
  };

  const responder = (l: LinhaLoteIS, campo: 'data' | 'peritoUid', valor: string) => {
    setRespostas((m: Map<string, { data: string; peritoUid: string }>) => {
      const n = new Map(m);
      const chave = chaveLinha(l);
      const atual = n.get(chave) ?? { data: '', peritoUid: '' };
      const data = campo === 'data' ? valor : atual.data;
      const peritoUid = campo === 'peritoUid' ? valor : atual.peritoUid;
      n.set(chave, { data, peritoUid });
      return n;
    });
  };

  const gravando = !!progresso;
  const carregandoListas = !!linhas && (!grupos || !formas);
  return (
    <CascaFormulario
      title="Importar IS em lote (CSV)" icon="upload_file"
      onClose={() => { if (!gravando) onClose(); }}
      footer={(
        <>
          <Button variant="secondary" className="max-md:hidden" onClick={onClose} disabled={gravando}>{relatorio ? 'Fechar' : 'Cancelar'}</Button>
          {!relatorio && !carregandoListas && aceitas.length > 0 && (
            <AcoesRodape acoes={[{ id: 'gravar', rotulo: `Importar ${aceitas.length} IS`, icone: 'save', onClick: () => void gravar(), loading: gravando }]} />
          )}
        </>
      )}
    >
      <div className="space-y-4">
        {!linhas && !relatorio && (
          <div className="space-y-3">
            <p className="text-sm text-ink">
              Envie um ou mais CSVs exportados do SINAIS (colunas Código, Finalidade, Inspecionado, AMP, Situação,
              Início, Laudo e TIS). TIS vazio vira IS Aberta (data de Início); TIS preenchido vira IS Finalizada (TIS
              assinado), mesmo sem DS-1a, com o laudo apto padrão da finalidade — a Data Laudo vira Data
              Entrevista/Conclusão, na 1ª hora livre do perito naquele dia (ou qualquer hora do turno, se o dia já
              estiver cheio). Inspecionado sem cadastro (mas com NIP) é cadastrado automaticamente como pendência do
              Admin. Nenhum e-mail de abertura ou agendamento fica pendente. IS já cadastrada é atualizada (não
              recusada); se a atualização finalizar a IS agora, sem DS-1A, a prévia pergunta se a MSG de resultado
              já foi enviada.
            </p>
            <div
              role="button" tabIndex={0} aria-label="Escolher CSVs"
              onClick={() => entrada.current?.click()}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); entrada.current?.click(); } }}
              onDragOver={e => { e.preventDefault(); setArrastando(true); }}
              onDragLeave={() => setArrastando(false)}
              onDrop={e => { e.preventDefault(); setArrastando(false); void escolher(e.dataTransfer.files); }}
              className={`flex flex-col items-center gap-1 rounded-xl border-2 border-dashed p-6 text-center cursor-pointer ${arrastando ? 'border-navy bg-thead' : 'border-line hover:bg-thead'}`}
            >
              <span className="material-symbols-outlined text-navy" aria-hidden="true">upload_file</span>
              <span className="text-sm font-semibold text-ink">{lendo ? 'Lendo…' : 'Toque para escolher ou arraste os CSVs'}</span>
            </div>
            <input ref={entrada} type="file" accept=".csv,text/csv" multiple className="sr-only" onChange={e => void escolher(e.target.files)} />
          </div>
        )}
        {erro && <p role="alert" className="text-sm font-semibold text-wine">{erro}</p>}
        {carregandoListas && <p className="text-sm text-ink-3" role="status">Carregando listas de referência…</p>}

        {resultados && !relatorio && !carregandoListas && (
          <>
            <p className="text-sm font-semibold text-navy" aria-live="polite">
              {aceitas.length} para importar
              {pendentesResposta.length > 0 ? ` · ${pendentesResposta.length} precisa${pendentesResposta.length !== 1 ? 'm' : ''} de data e perito` : ''}
              {ignoradas > 0 ? ` · ${ignoradas} ignorada${ignoradas !== 1 ? 's' : ''}` : ''}
              {novosCadastros.length > 0 ? ` · ${novosCadastros.length} cadastro${novosCadastros.length !== 1 ? 's' : ''} novo${novosCadastros.length !== 1 ? 's' : ''} (pendente)` : ''}
            </p>
            {pendenteMsgLote && (
              <div className="rounded-lg border border-gold/60 bg-gold/5 p-3 space-y-2">
                <p className="text-sm font-semibold text-navy">
                  Esta atualização finaliza IS já cadastradas sem Código DS-1A. As MSGs de resultado dessas IS já foram enviadas (fora do app)?
                </p>
                <div className="flex gap-2">
                  <Button variant={respostaMsgJaEnviada === true ? 'primary' : 'secondary'} onClick={() => setRespostaMsgJaEnviada(true)}>
                    Sim — minutar e registrar agora
                  </Button>
                  <Button variant={respostaMsgJaEnviada === false ? 'primary' : 'secondary'} onClick={() => setRespostaMsgJaEnviada(false)}>
                    Não — deixar pendente
                  </Button>
                </div>
              </div>
            )}
            <ul className="space-y-2">
              {resultados.map(r => (
                <li key={`${r.linha.arquivo}:${r.linha.linha}`} className={`rounded-lg border p-3 text-sm ${r.ok === true ? 'border-line' : r.ok === 'pendente_resposta' ? 'border-gold/60 bg-gold/5' : 'border-wine/40 bg-wine/5'}`}>
                  <p className="font-semibold text-navy">IS {r.linha.is || '—'} · {r.linha.nome || r.linha.nip}</p>
                  <p className="text-ink-3">{r.linha.finalidade} · {r.linha.amp}{r.linha.arquivo ? ` · ${r.linha.arquivo}` : ''}</p>
                  {r.ok === true ? (
                    <>
                      {r.dados.status === 'aberta' ? (
                        <p className="text-ink">Aberta em {fmt(r.dados.dataAbertura)} · {r.dados.dataEntrevista ? `agendada ${fmt(r.dados.dataEntrevista.slice(0, 10))} ${r.dados.dataEntrevista.slice(11, 16)}` : 'não agendada'} · {r.dados.peritoNome || 'sem médico'}</p>
                      ) : (
                        <>
                          <p className="text-ink">
                            Laudo {fmt(r.dados.dataLaudo)} · {r.dados.dataEntrevista.includes('T') ? `horário ${r.dados.dataEntrevista.slice(11, 16)}` : 'sem horário'} · {r.dados.peritoNome}
                          </p>
                          <p className="text-ink">{r.dados.laudo || 'Sem laudo padrão (campo Laudo fica vazio)'}</p>
                        </>
                      )}
                      {r.atual && <p className="font-semibold text-gold-ink">Atualiza IS já cadastrada</p>}
                      {r.novoCadastro && <p className="font-semibold text-gold-ink">Cadastro novo (pendente): OM e Vínculo a completar</p>}
                      {r.minutaParaRegistrar && <p className="font-semibold text-green-700">Minuta MSG será registrada automaticamente (DS-1A pendente)</p>}
                      {r.dados.ds1aPendenteLote && <p className="font-semibold text-gold-ink">Minuta MSG fica pendente (sem DS-1A)</p>}
                      {r.avisos.length > 0 && <p className="font-semibold text-navy">{r.avisos.join(' · ')}</p>}
                    </>
                  ) : r.ok === 'pendente_resposta' ? (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <label className="text-xs font-semibold text-ink-3">
                        Data
                        <input
                          type="date" className="ml-1 rounded border border-line px-2 py-1 text-sm"
                          value={respostas.get(chaveLinha(r.linha))?.data ?? ''}
                          onChange={e => responder(r.linha, 'data', e.target.value)}
                        />
                      </label>
                      <label className="text-xs font-semibold text-ink-3">
                        Perito
                        <select
                          className="ml-1 rounded border border-line px-2 py-1 text-sm"
                          value={respostas.get(chaveLinha(r.linha))?.peritoUid ?? ''}
                          onChange={e => responder(r.linha, 'peritoUid', e.target.value)}
                        >
                          <option value="">Selecione…</option>
                          {peritos.map(p => <option key={p.uid} value={p.uid}>{p.usuario}</option>)}
                        </select>
                      </label>
                    </div>
                  ) : <p role="alert" className="font-semibold text-wine">Ignorada: {r.motivo}</p>}
                </li>
              ))}
            </ul>
          </>
        )}

        {gravando && <p aria-live="polite" className="text-sm font-semibold text-navy">Gravando {progresso!.feitas} de {progresso!.total}…</p>}

        {relatorio && (
          <div className="space-y-2" aria-live="polite">
            <p className="text-sm font-semibold text-navy">{relatorio.gravadas} IS importada{relatorio.gravadas !== 1 ? 's' : ''}.</p>
            {relatorio.cadastrosCriados > 0 && (
              <p className="text-sm text-ink">{relatorio.cadastrosCriados} cadastro{relatorio.cadastrosCriados !== 1 ? 's' : ''} novo{relatorio.cadastrosCriados !== 1 ? 's' : ''} criado{relatorio.cadastrosCriados !== 1 ? 's' : ''} como pendência (completar OM e Vínculo na página Início).</p>
            )}
            {relatorio.semHorario.length > 0 && <p className="text-sm text-ink">Gravadas só com a data (horário tomado por outra IS): {relatorio.semHorario.join(', ')}.</p>}
            {relatorio.semMinuta.length > 0 && <p className="text-sm font-semibold text-wine">IS gravadas, mas sem registrar a minuta MSG automaticamente: {relatorio.semMinuta.join(', ')}.</p>}
            {relatorio.falhas.length > 0 && (
              <ul role="alert" className="text-sm font-semibold text-wine space-y-1">
                {relatorio.falhas.map(f => <li key={f.is}>IS {f.is}: {f.erro}</li>)}
              </ul>
            )}
          </div>
        )}
      </div>
    </CascaFormulario>
  );
};
