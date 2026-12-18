// Ficheiro: components/inspecoes/TrocarPeritoDialog.tsx
// Troca do perito da IS por outro do mesmo AMP que atenda o turno e esteja livre no horário da entrevista.
//  - modo "arraste": aviso ao arrastar uma IS, no calendário, para um turno em que o perito dela não
//    atende; reagenda a IS para o horário de destino com o novo perito.
//  - modo "troca": clique na coluna Perito da tabela; mantém data e hora (a reserva do slot passa ao novo
//    perito, em transação). Sem entrevista marcada, lista todos os peritos do AMP.
import React, { useMemo, useState } from 'react';
import { deleteField } from 'firebase/firestore';
import { Dialog } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { ChoiceGroup } from '../ui/ChoiceGroup';
import { AvatarCheckboxGroup } from '../ui/AvatarCheckboxGroup';
import { opcaoAvatarDoPerito } from './InspecaoForm';
import { estadoDoSlotJuntaComMonica } from '../../utils/disponibilidadeAgenda';
import { agendarInspecao, atualizarInspecao, type InspecaoDoc, type InspecaoRecord } from '../../services/firestoreInspecoes';
import { sincronizarAgendaIS } from '../../services/agendaGoogleIS';
import { avisarAgendamento } from '../../services/emailAgendamentoIS';
import { peritosDoAmp, type PeritoIS } from '../../services/peritosIS';
import { candidatosAgendaNaData } from '../../utils/agendaJrsMpi';
import {
  ocupadosDe, duracaoDaIS, peritoAtendeNoTurno, turnoDoSlot, TURNOS, dataBr, dataDeEntrevista, horaDeEntrevista, nomeDiaSemana, dataHoraBr,
  montarJuntaDaSelecao, peritosDaIS, type BloqueioAgenda, type ConfigAgenda,
} from '../../utils/inspecoes';

interface Props {
  inspecao: InspecaoRecord;
  /** AAAA-MM-DDThh:mm de destino. */
  dataHora: string;
  modo?: 'arraste' | 'troca';
  peritos: PeritoIS[];
  config: ConfigAgenda;
  bloqueios: BloqueioAgenda[];
  inspecoes: InspecaoRecord[];
  onClose: () => void;
  onConcluido: (msg: string, tom?: 'success' | 'error') => void;
  /** Admin: pode trocar para um médico da JRS que atua no MPI só em agendamentos do Admin. */
  souAdmin: boolean;
}

export const TrocarPeritoDialog: React.FC<Props> = ({ inspecao, dataHora, modo = 'arraste', peritos, config, bloqueios, inspecoes, onClose, onConcluido, souAdmin }) => {
  const data = dataDeEntrevista(dataHora);
  const hora = horaDeEntrevista(dataHora);
  const turno = turnoDoSlot(hora);
  const rotuloTurno = TURNOS.find(t => t.id === turno)?.rotulo.toLowerCase() ?? 'turno';

  const ocupados = useMemo(() => ocupadosDe(inspecoes, inspecao.id), [inspecoes, inspecao.id]);
  const usuarioDoUid = (uid: string) => peritos.find(p => p.uid === uid)?.usuario || '';
  // Admin: a junta atual continua candidata (o slot dela já está liberado por `ocupadosDe(.., inspecao.id)`); os
  // demais perfis seguem só trocando por OUTRO perito (exclui o atual).
  const candidatos = useMemo(() => (dataHora ? candidatosAgendaNaData<PeritoIS>(peritos, inspecao.amp, data, souAdmin) : peritosDoAmp(peritos, inspecao.amp)).filter(p =>
    (souAdmin || p.uid !== inspecao.peritoUid)
    && (!dataHora || estadoDoSlotJuntaComMonica([p.uid], data, hora, u => !!turno && peritoAtendeNoTurno(config, u, data, turno), usuarioDoUid, bloqueios, ocupados, souAdmin, duracaoDaIS(inspecao)) === 'livre')),
  [peritos, inspecao, dataHora, data, hora, turno, config, bloqueios, ocupados, souAdmin]); // eslint-disable-line react-hooks/exhaustive-deps

  const juntaAtual = useMemo(() => peritosDaIS(inspecao), [inspecao]);
  const [peritoUid, setPeritoUid] = useState(souAdmin ? juntaAtual[0] || '' : (candidatos.length === 1 ? candidatos[0].uid : ''));
  // Admin: demais peritos da junta (seleção múltipla), além do `peritoUid` (o 1º escolhido).
  const [extras, setExtras] = useState<string[]>(souAdmin ? juntaAtual.slice(1) : []);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  const peritoUids = useMemo(() => [...new Set([peritoUid, ...extras].filter(Boolean))], [peritoUid, extras]);

  const confirmar = async () => {
    const { principal, peritosJunta } = montarJuntaDaSelecao(peritoUids, candidatos);
    if (!principal) { setErro('Escolha o novo perito.'); return; }
    if (dataHora) {
      const estado = estadoDoSlotJuntaComMonica(peritoUids, data, hora, u => !!turno && peritoAtendeNoTurno(config, u, data, turno), usuarioDoUid, bloqueios, ocupados, souAdmin, duracaoDaIS(inspecao));
      if (estado !== 'livre') {
        const junta = peritoUids.length > 1;
        setErro(estado === 'ocupado' ? `${junta ? 'Um dos peritos da junta' : 'Esse perito'} já tem IS neste horário.`
          : estado === 'bloqueado' ? 'Esse horário está bloqueado.'
            : `${junta ? 'Um dos peritos da junta não atende' : 'Esse perito não atende'} neste turno.`);
        return;
      }
    }
    setSalvando(true); setErro('');
    try {
      if (!dataHora) {
        const patch: Record<string, unknown> = { peritoUid: principal.uid, peritoNome: principal.nome, peritoGmail: principal.gmail };
        patch.peritosJunta = peritosJunta ?? deleteField();
        await atualizarInspecao(inspecao.id, patch as Partial<InspecaoDoc>);
        onConcluido(`IS ${inspecao.is}: perito ${principal.nome}${peritosJunta ? ` (junta de ${peritosJunta.length})` : ''}.`);
        return;
      }
      const novo = { peritoUid: principal.uid, peritoNome: principal.nome, peritoGmail: principal.gmail, amp: inspecao.amp, dataEntrevista: dataHora, peritosJunta: peritosJunta ?? null };
      const status = await agendarInspecao(inspecao, novo);
      const sync = await sincronizarAgendaIS({ ...inspecao, ...novo, status, situacao: 'andamento' });
      const base = modo === 'troca' ? `IS ${inspecao.is}: perito ${principal.nome}.` : `IS ${inspecao.is} reagendada para ${dataHoraBr(dataHora)} com ${principal.nome}.`;
      onConcluido(sync.ok ? base : `${base} Mas o Google Agenda não foi atualizado: ${sync.erro}`, sync.ok ? 'success' : 'error');
      // Nova data/hora (arraste): a página pergunta se envia o e-mail de agendamento. Só trocar o perito não conta.
      if (dataHora !== inspecao.dataEntrevista) avisarAgendamento({ ...inspecao, status }, dataHora);
    } catch (e: any) {
      setErro(e?.message || 'Não foi possível reagendar.');
      setSalvando(false);
    }
  };

  return (
    <Dialog
      title={modo === 'troca' ? `Perito da IS ${inspecao.is}` : 'O perito não atende neste turno'}
      icon={modo === 'troca' ? 'swap_horiz' : 'warning'}
      size="md"
      onClose={() => { if (!salvando) onClose(); }}
      footer={(
        <>
          <Button variant="secondary" onClick={onClose} disabled={salvando}>Cancelar</Button>
          <Button icon="swap_horiz" loading={salvando} disabled={candidatos.length === 0} onClick={confirmar}>{modo === 'troca' ? 'Trocar perito' : 'Trocar perito e reagendar'}</Button>
        </>
      )}
    >
      <div className="space-y-4">
        {modo === 'troca' ? (
          <p className="text-ink-3">Atual: <strong className="text-ink">{inspecao.peritoNome || '—'}</strong>{dataHora ? ` · ${nomeDiaSemana(data)}, ${dataHoraBr(dataHora)}` : ''}</p>
        ) : <p className="leading-relaxed"><strong>{inspecao.peritoNome}</strong> não atende na {rotuloTurno} de {nomeDiaSemana(data)}, {dataBr(data)}. Para manter a IS <strong>{inspecao.is}</strong> às <strong>{hora}</strong>, escolha outro perito {inspecao.amp === 'JRS' ? 'da JRS' : 'do MPI'}.</p>}
        {erro && <p role="alert" className="text-sm font-semibold text-wine">{erro}</p>}
        {candidatos.length === 0 ? (
          <p role="alert" className="text-sm font-semibold text-wine">Nenhum outro perito do AMP {inspecao.amp} disponível{dataHora ? ' neste horário' : ''}.</p>
        ) : souAdmin ? (
          <AvatarCheckboxGroup<string>
            label="Perito(s) (junta: escolha 1 ou mais)" value={peritoUids}
            onChange={uids => { setPeritoUid(uids[0] || ''); setExtras(uids.slice(1)); setErro(''); }}
            options={candidatos.map(opcaoAvatarDoPerito)}
          />
        ) : (
          <ChoiceGroup<string> label="Novo perito" value={peritoUid} onChange={v => { setPeritoUid(v); setErro(''); }} options={candidatos.map(p => ({ value: p.uid, label: p.usuario, avatar: { nome: p.usuario, imageProfile: p.imageProfile } }))} />
        )}
      </div>
    </Dialog>
  );
};
