// Ficheiro: components/escala/ImportarEscalaPdf.tsx
// "Enviar escala (PDF)" (só Admin): lê até dois PDFs do mês — a escala de supervisão e a escala geral dos
// médicos —, detecta o tipo de cada um, mostra a prévia por data (Supervisor/Retém, Dia, Noite, Retém D/N)
// com os avisos e, ao gravar, salva os dias no Firestore (escalaSpa) e arquiva os PDFs no Storage para o
// botão "Baixar escala (PDF)" (BotaoBaixarEscalaPdf, exportado aqui). Depois de gravar, o servidor espelha a
// escala na agenda "SPA HNRe" do Google Agenda; o resultado aparece aqui (falha na agenda não desfaz o salvo).
import React, { useEffect, useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { Button, buttonClass } from '../ui/Button';
import { gravarEscala } from '../../services/firestoreEscala';
import { sincronizarAgendaEscala, type ResultadoAgendaSpa } from '../../services/googleServidor';
import { lerEscalaPdf, enviarPdfEscala, urlsPdfsEscala, type PdfsEscalaMes } from '../../services/escalaPdf';
import { getStorage, ref, getDownloadURL } from 'firebase/storage';
import { app } from '../../services/firebaseAuth';
import { abrirPdf } from '../../services/abrirPdf';
import { mesclarDias, type ResultadoPdfEscala, type TipoEscalaPdf } from '../../utils/escalaPdf';

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const rotuloMes = (am: string) => { const [a, m] = am.split('-'); return `${MESES[Number(m) - 1]}/${a}`; };
const ROTULO_TIPO: Record<TipoEscalaPdf, string> = { supervisao: 'Supervisão', spa: 'Escala geral' };

interface Lido { file: File; resultado: ResultadoPdfEscala }

interface Props {
  onClose: () => void;
  onImportado: (dias: number, meses: string[]) => void;
}

export const ImportarEscalaPdf: React.FC<Props> = ({ onClose, onImportado }) => {
  const [lidos, setLidos] = useState<Lido[]>([]);
  const [lendo, setLendo] = useState(false);
  const [erro, setErro] = useState('');
  const [gravando, setGravando] = useState(false);
  // Escala já gravada: o modal fica só com o resultado da agenda até o "Concluir".
  const [gravado, setGravado] = useState<{ n: number; meses: string[]; agenda?: ResultadoAgendaSpa; erroAgenda?: string } | null>(null);

  const ler = async (arquivos: FileList | null) => {
    if (!arquivos?.length) return;
    setErro(''); setLendo(true);
    const novos: Lido[] = [];
    const falhas: string[] = [];
    for (const file of Array.from(arquivos).slice(0, 2)) {
      try {
        if (file.type && file.type !== 'application/pdf') throw new Error('não é um PDF');
        novos.push({ file, resultado: await lerEscalaPdf(file) });
      } catch (e: any) {
        falhas.push(`${file.name}: ${e?.message || 'não foi possível ler.'}`);
      }
    }
    // um PDF por tipo: o novo substitui o anterior do mesmo tipo
    setLidos(ant => [...ant.filter(a => !novos.some(n => n.resultado.tipo === a.resultado.tipo)), ...novos]
      .sort((a, b) => a.resultado.tipo.localeCompare(b.resultado.tipo) * -1));
    if (falhas.length) setErro(falhas.join(' '));
    setLendo(false);
  };

  const dias = mesclarDias([], lidos.flatMap(l => l.resultado.dias));
  const meses = [...new Set(lidos.map(l => l.resultado.mes))];
  const avisosMes = meses.length > 1 ? ['Os PDFs são de meses diferentes.'] : [];

  // Agenda SPA HNRe (servidor): também pelo "Tentar de novo" se falhar — a escala já está gravada.
  const sincronizar = async (n: number, ms: string[]) => {
    setGravado({ n, meses: ms });
    try {
      setGravado({ n, meses: ms, agenda: await sincronizarAgendaEscala(ms.map(String)) });
    } catch (e: any) {
      setGravado({ n, meses: ms, erroAgenda: e?.message || 'Não foi possível atualizar a agenda.' });
    }
  };

  const gravar = async () => {
    if (!lidos.length) return;
    setGravando(true); setErro('');
    try {
      const n = await gravarEscala(dias);
      for (const l of lidos) await enviarPdfEscala(l.resultado.mes, l.resultado.tipo, l.file);
      await sincronizar(n, meses.map(String));
      setGravando(false);
    } catch (e: any) {
      setErro(e?.message || 'Não foi possível gravar a escala.');
      setGravando(false);
    }
  };

  const nome = (n?: string) => n || '—';

  if (gravado) {
    const { agenda, erroAgenda } = gravado;
    const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
    return (
      <Dialog title="Enviar Escala" icon="upload_file" size="md" onClose={() => onImportado(gravado.n, gravado.meses)}
        footer={(
          <>
            {erroAgenda && <Button variant="secondary" icon="refresh" onClick={() => void sincronizar(gravado.n, gravado.meses)}>Tentar de novo</Button>}
            <Button icon="check" onClick={() => onImportado(gravado.n, gravado.meses)} disabled={!agenda && !erroAgenda}>Concluir</Button>
          </>
        )}>
        <div className="space-y-2 text-sm" role="status">
          <p className="font-semibold text-navy">Escala gravada: {plural(gravado.n, 'dia', 'dias')}.</p>
          {!agenda && !erroAgenda && <p className="text-ink-3">Atualizando a agenda SPA HNRe…</p>}
          {erroAgenda && <p role="alert" className="font-semibold text-wine">Agenda SPA HNRe não atualizada: {erroAgenda}</p>}
          {agenda && <p>Agenda SPA HNRe: {plural(agenda.criados, 'evento criado', 'eventos criados')}, {plural(agenda.atualizados, 'atualizado', 'atualizados')}.</p>}
          {agenda && agenda.naoEncontrados.length > 0 && <p className="text-wine">Sem convite (usuário ou e-mail não encontrado): {agenda.naoEncontrados.join(', ')}.</p>}
          {agenda && agenda.falhas.length > 0 && <p role="alert" className="text-wine">Falhas: {agenda.falhas.slice(0, 10).join('; ')}.</p>}
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog
      title="Enviar Escala" icon="upload_file" size="lg" travado={gravando} onClose={onClose}
      footer={(
        <>
          <Button variant="secondary" onClick={onClose} disabled={gravando}>Cancelar</Button>
          <Button icon="save" onClick={gravar} loading={gravando} disabled={!lidos.length || lendo || !dias.length}>Gravar {dias.length ? `${dias.length} dia${dias.length !== 1 ? 's' : ''}` : ''}</Button>
        </>
      )}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <label className={`${buttonClass('primary')} cursor-pointer has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-gold`}>
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">upload_file</span>
            {lidos.length ? 'Trocar / adicionar PDF' : 'Selecionar PDFs'}
            <input type="file" multiple accept=".pdf,application/pdf" className="sr-only" disabled={gravando || lendo} onChange={e => { void ler(e.target.files); e.target.value = ''; }} />
          </label>
          {lendo && <span role="status" className="text-xs text-ink-3">Lendo o PDF…</span>}
        </div>
        {erro && <p role="alert" className="text-sm font-semibold text-wine">{erro}</p>}
        {lidos.length > 0 && (
          <div className="space-y-3">
            <ul className="space-y-1 text-sm">
              {lidos.map(l => (
                <li key={l.resultado.tipo} className="flex flex-wrap items-center gap-x-2">
                  <strong className="text-navy">{ROTULO_TIPO[l.resultado.tipo]}</strong>
                  <span className="text-ink-3">{rotuloMes(l.resultado.mes)} · {l.resultado.dias.length} dia{l.resultado.dias.length !== 1 ? 's' : ''} · {l.resultado.origem === 'ia' ? 'lido pela IA' : 'lido do texto'}</span>
                  <span className="text-xs text-ink-3 break-all">{l.file.name}</span>
                </li>
              ))}
            </ul>
            {[...avisosMes, ...lidos.flatMap(l => l.resultado.avisos.map(a => `${ROTULO_TIPO[l.resultado.tipo]}: ${a}`))].length > 0 && (
              <div className="rounded-lg border border-wine/30 bg-wine/5 p-3">
                <p className="text-xs font-bold text-wine mb-1">Confira antes de gravar:</p>
                <ul className="text-xs text-ink space-y-0.5 max-h-32 overflow-y-auto">
                  {[...avisosMes, ...lidos.flatMap(l => l.resultado.avisos.map(a => `${ROTULO_TIPO[l.resultado.tipo]}: ${a}`))].slice(0, 50).map((a, i) => <li key={i}>{a}</li>)}
                </ul>
              </div>
            )}
            <div className="border border-line rounded-lg overflow-auto max-h-[35vh]">
              <table className="w-full text-xs">
                <thead className="bg-thead text-ink-3 sticky top-0">
                  <tr>{['Data', 'Supervisor / Retém', 'Dia', 'Noite', 'Retém D / N'].map(h => <th key={h} scope="col" className="px-2 py-1.5 text-left font-semibold">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {dias.map(d => (
                    <tr key={d.data}>
                      <td className="px-2 py-1 whitespace-nowrap">{d.data.split('-').reverse().join('/')}</td>
                      <td className="px-2 py-1"><span className="font-semibold text-navy">{nome(d.supervisor)}</span> / {nome(d.retemSupervisao)}</td>
                      <td className="px-2 py-1">{(d.dia ?? []).join(' - ') || '—'}</td>
                      <td className="px-2 py-1">{(d.noite ?? []).join(' - ') || '—'}</td>
                      <td className="px-2 py-1">{nome(d.retemDia)} / {nome(d.retemNoite)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
};

/** PDFs arquivados do mês (AAAA-MM) e abertura de cada um a partir do Storage (services/abrirPdf, como nos demais PDFs do app). */
export const usePdfsEscala = (mes: string) => {
  const [pdfs, setPdfs] = useState<PdfsEscalaMes>({});
  const [erro, setErro] = useState('');

  useEffect(() => {
    let vivo = true;
    setPdfs({}); setErro('');
    urlsPdfsEscala(mes).then(p => { if (vivo) setPdfs(p); }).catch(() => { if (vivo) setPdfs({}); });
    return () => { vivo = false; };
  }, [mes]);

  const abrir = (tipo: TipoEscalaPdf) => {
    const p = pdfs[tipo];
    if (!p) return;
    setErro('');
    abrirPdf(() => getDownloadURL(ref(getStorage(app), p.caminho))).catch(() => setErro('Não foi possível abrir o PDF.'));
  };
  return { pdfs, erro, abrir };
};
