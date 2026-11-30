// Ficheiro: components/inspecoes/ImportarLoteISDialog.tsx
// Importação em lote de IS já finalizadas por CSV (só Admin). Passos: escolher o arquivo → pré-visualização
// (importa / ignorada + motivo) → gravar → relatório. Regras em utils/importacaoLoteIS.ts; gravação em importarLoteIS.
import React, { useMemo, useRef, useState } from 'react';
import { CascaFormulario } from '../ficha/CascaFormulario';
import { Button } from '../ui/Button';
import { AcoesRodape } from '../ui/AcoesRodape';
import { importarLoteIS, type InspecaoRecord } from '../../services/firestoreInspecoes';
import type { MilitarRecord } from '../../services/firestoreMilitares';
import type { PeritoIS } from '../../services/peritosIS';
import { carregarFinalidadesIS } from '../../utils/corposQuadros';
import { carregarFormasConclusao } from '../../utils/validacaoLaudo';
import { lerCsvLoteIS, proporLote, type ResultadoLinha } from '../../utils/importacaoLoteIS';
import { ocupadosDe, type BloqueioAgenda, type ConfigAgenda } from '../../utils/inspecoes';

interface Props {
  militares: MilitarRecord[];
  peritos: PeritoIS[];
  config: ConfigAgenda;
  bloqueios: BloqueioAgenda[];
  inspecoes: InspecaoRecord[];
  usuario: string;
  onClose: () => void;
  /** Lote gravado (≥ 1 IS): a página avisa e recarrega. */
  onConcluido: (gravadas: number) => void;
}

interface Relatorio { gravadas: number; semHorario: string[]; falhas: { is: string; erro: string }[] }

const fmt = (iso: string) => (iso ? iso.split('-').reverse().join('/') : '—');

export const ImportarLoteISDialog: React.FC<Props> = ({ militares, peritos, config, bloqueios, inspecoes, usuario, onClose, onConcluido }) => {
  const entrada = useRef<HTMLInputElement>(null);
  const [lendo, setLendo] = useState(false);
  const [erro, setErro] = useState('');
  const [resultados, setResultados] = useState<ResultadoLinha[] | null>(null);
  const [progresso, setProgresso] = useState<{ feitas: number; total: number } | null>(null);
  const [relatorio, setRelatorio] = useState<Relatorio | null>(null);

  const aceitas = useMemo(() => (resultados ?? []).filter((r): r is Extract<ResultadoLinha, { ok: true }> => r.ok), [resultados]);
  const ignoradas = (resultados?.length ?? 0) - aceitas.length;

  const escolher = async (arquivo: File | undefined) => {
    if (!arquivo) return;
    setErro(''); setLendo(true); setResultados(null); setRelatorio(null);
    try {
      const lido = lerCsvLoteIS(await arquivo.text());
      if (lido.erro) throw new Error(lido.erro);
      if (!lido.linhas.length) throw new Error('Nenhuma linha encontrada no arquivo.');
      const [grupos, formas] = await Promise.all([carregarFinalidadesIS(), carregarFormasConclusao()]);
      setResultados(proporLote(lido.linhas, {
        grupos, formas, militares, peritos, config, bloqueios, usuario,
        existentes: new Set(inspecoes.map(i => i.id)), ocupados: ocupadosDe(inspecoes),
      }));
    } catch (e: any) {
      setErro(e?.message || 'Não foi possível ler o arquivo.');
    } finally {
      setLendo(false);
      if (entrada.current) entrada.current.value = '';
    }
  };

  const gravar = async () => {
    setProgresso({ feitas: 0, total: aceitas.length });
    const r = await importarLoteIS(aceitas.map(a => ({ is: a.linha.is, dados: a.dados })), (feitas, total) => setProgresso({ feitas, total }));
    setProgresso(null);
    setRelatorio({ gravadas: r.gravadas.length, semHorario: r.semHorario, falhas: r.falhas });
    if (r.gravadas.length) onConcluido(r.gravadas.length);
  };

  const gravando = !!progresso;
  return (
    <CascaFormulario
      title="Importar IS em lote (CSV)" icon="upload_file"
      onClose={() => { if (!gravando) onClose(); }}
      footer={(
        <>
          <Button variant="secondary" className="max-md:hidden" onClick={onClose} disabled={gravando}>{relatorio ? 'Fechar' : 'Cancelar'}</Button>
          {!relatorio && aceitas.length > 0 && (
            <AcoesRodape acoes={[{ id: 'gravar', rotulo: `Importar ${aceitas.length} IS`, icone: 'save', onClick: () => void gravar(), loading: gravando }]} />
          )}
        </>
      )}
    >
      <div className="space-y-4">
        {!resultados && !relatorio && (
          <div className="space-y-3">
            <p className="text-sm text-ink">
              Planilha CSV com as colunas IS, Finalidade, Nome, NIP, AMP, Situação, Início, Laudo e TIS. Linhas com Situação
              "Aberta", sem laudo e sem TIS, viram IS Abertas e não agendadas, com o médico já selecionado. As demais viram IS finalizadas (TIS
              assinado) com o laudo apto padrão da finalidade; a Data Laudo vira Data Entrevista e Data Conclusão, e a entrevista ocupa o
              primeiro horário livre do perito naquele dia. Nenhum e-mail de abertura ou agendamento fica pendente.
            </p>
            <input ref={entrada} type="file" accept=".csv,text/csv" className="sr-only" id="csv-lote-is" onChange={e => void escolher(e.target.files?.[0])} />
            <Button variant="primary" icon="upload_file" loading={lendo} onClick={() => entrada.current?.click()}>Escolher arquivo CSV</Button>
          </div>
        )}
        {erro && <p role="alert" className="text-sm font-semibold text-wine">{erro}</p>}

        {resultados && !relatorio && (
          <>
            <p className="text-sm font-semibold text-navy" aria-live="polite">
              {aceitas.length} para importar · {ignoradas} ignorada{ignoradas !== 1 ? 's' : ''}
            </p>
            <ul className="space-y-2">
              {resultados.map(r => (
                <li key={r.linha.linha} className={`rounded-lg border p-3 text-sm ${r.ok ? 'border-line' : 'border-wine/40 bg-wine/5'}`}>
                  <p className="font-semibold text-navy">IS {r.linha.is || '—'} · {r.linha.nome || r.linha.nip}</p>
                  <p className="text-ink-3">{r.linha.finalidade} · {r.linha.amp}</p>
                  {r.ok ? (
                    <>
                      {r.dados.status === 'aberta' ? (
                        <p className="text-ink">Aberta em {fmt(r.dados.dataAbertura)} · não agendada · {r.dados.peritoNome || 'sem médico'}</p>
                      ) : (
                        <>
                          <p className="text-ink">
                            Laudo {fmt(r.dados.dataLaudo)} · {r.dados.dataEntrevista.includes('T') ? `horário ${r.dados.dataEntrevista.slice(11, 16)}` : 'sem horário'} · {r.dados.peritoNome}
                          </p>
                          <p className="text-ink">{r.dados.laudo || 'Sem laudo padrão (campo Laudo fica vazio)'}</p>
                        </>
                      )}
                      {r.avisos.length > 0 && <p className="font-semibold text-navy">{r.avisos.join(' · ')}</p>}
                    </>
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
            {relatorio.semHorario.length > 0 && <p className="text-sm text-ink">Gravadas só com a data (horário tomado por outra IS): {relatorio.semHorario.join(', ')}.</p>}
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
