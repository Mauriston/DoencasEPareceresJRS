// Ficheiro: components/escala/ImportarEscalaPdf.tsx
// "Enviar escala (PDF)" (só Admin): lê até dois PDFs do mês — a escala de supervisão e a escala geral dos
// médicos —, detecta o tipo de cada um, mostra a prévia por data (Supervisor/Retém, Dia, Noite, Retém D/N)
// com os avisos e, ao gravar, salva os dias no Firestore (escalaSpa) e arquiva os PDFs no Storage para o
// botão "Baixar escala (PDF)" (BotaoBaixarEscalaPdf, exportado aqui).
import React, { useEffect, useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { Button, buttonClass } from '../ui/Button';
import { gravarEscala } from '../../services/firestoreEscala';
import { lerEscalaPdf, enviarPdfEscala, urlsPdfsEscala, baixarEscalaMesclada } from '../../services/escalaPdf';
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

  const gravar = async () => {
    if (!lidos.length) return;
    setGravando(true); setErro('');
    try {
      const n = await gravarEscala(dias);
      for (const l of lidos) await enviarPdfEscala(l.resultado.mes, l.resultado.tipo, l.file);
      onImportado(n, meses);
    } catch (e: any) {
      setErro(e?.message || 'Não foi possível gravar a escala.');
      setGravando(false);
    }
  };

  const nome = (n?: string) => n || '—';

  return (
    <Dialog
      title="Enviar escala (PDF)" icon="picture_as_pdf" size="lg" travado={gravando} onClose={onClose}
      footer={(
        <>
          <Button variant="secondary" onClick={onClose} disabled={gravando}>Cancelar</Button>
          <Button icon="save" onClick={gravar} loading={gravando} disabled={!lidos.length || lendo || !dias.length}>Gravar {dias.length ? `${dias.length} dia${dias.length !== 1 ? 's' : ''}` : ''}</Button>
        </>
      )}
    >
      <div className="space-y-4">
        <p className="text-ink-3">
          Envie os PDFs do mês: a <strong className="text-ink">escala de supervisão</strong> e a <strong className="text-ink">escala geral dos médicos</strong> (até dois arquivos; o tipo é reconhecido pelo título).
          Dias já registrados são atualizados; o restante é mantido. Os PDFs ficam guardados para o botão &quot;Baixar escala (PDF)&quot;.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <label className={`${buttonClass('primary')} cursor-pointer has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-gold`}>
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">upload_file</span>
            {lidos.length ? 'Trocar / adicionar PDF' : 'Selecionar PDF'}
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

/** "Baixar escala (PDF)": junta os PDFs arquivados do mês (AAAA-MM); some quando o mês não tem PDF. */
export const BotaoBaixarEscalaPdf: React.FC<{ mes: string }> = ({ mes }) => {
  const [tem, setTem] = useState(false);
  const [baixando, setBaixando] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    let vivo = true;
    setTem(false); setErro('');
    urlsPdfsEscala(mes).then(p => { if (vivo) setTem(!!(p.supervisao || p.spa)); }).catch(() => { if (vivo) setTem(false); });
    return () => { vivo = false; };
  }, [mes]);

  if (!tem) return null;
  const baixar = async () => {
    setBaixando(true); setErro('');
    try { await baixarEscalaMesclada(mes); }
    catch (e: any) { setErro(e?.message || 'Não foi possível baixar a escala.'); }
    finally { setBaixando(false); }
  };
  return (
    <>
      <Button variant="secondary" icon="picture_as_pdf" onClick={baixar} loading={baixando}>Baixar escala (PDF)</Button>
      {erro && <span role="alert" className="text-xs font-semibold text-wine">{erro}</span>}
    </>
  );
};
