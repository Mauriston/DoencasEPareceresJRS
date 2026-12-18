// Ficheiro: components/inspecoes/AgendarNoHorarioDialog.tsx
// Clique num horário vazio do calendário: agenda ali uma IS já aberta (ainda sem entrevista) ou segue
// para o cadastro de uma nova IS nesse horário. O perito precisa atender o turno, o horário estar livre e
// ser do AMP de competência da finalidade da IS. Com só a data (botão "+" de um dia do calendário), escolhe
// a IS aberta, o perito com horário livre no dia e o horário.
import { ScrollFade } from '@animate-ui/react/primitives/effects/scroll-fade';
import React, { useMemo, useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { Segmented } from '../ui/Segmented';
import { AvatarRadioGroup } from '../ui/AvatarRadioGroup';
import { AvatarCheckboxGroup } from '../ui/AvatarCheckboxGroup';
import { opcaoAvatarDoPerito } from './InspecaoForm';
import { StatusTag } from '../ui/StatusTag';
import { SearchField } from '../ui/Field';
import { slotsLivresDoDia, SeletorHorario } from './SeletorHorario';
import { estadoDoSlotJuntaComMonica } from '../../utils/disponibilidadeAgenda';
import { agendarInspecao, type InspecaoRecord } from '../../services/firestoreInspecoes';
import { sincronizarAgendaIS } from '../../services/agendaGoogleIS';
import { avisarAgendamento } from '../../services/emailAgendamentoIS';
import type { PeritoIS } from '../../services/peritosIS';
import { candidatosAgendaNaData } from '../../utils/agendaJrsMpi';
import { normalizarBusca } from '../../utils/corposQuadros';
import {
  STATUS_IS, aguardaAgendamento, statusEfetivoIS, ocupadosDe, duracaoDaIS, peritoAtendeNoTurno, turnoDoSlot, dataBr, dataDeEntrevista, horaDeEntrevista, nomeDiaSemana, dataHoraBr,
  montarJuntaDaSelecao, type BloqueioAgenda, type ConfigAgenda,
} from '../../utils/inspecoes';

type Modo = 'aberta' | 'nova';

interface Props {
  /** AAAA-MM-DDThh:mm do horário clicado, ou só AAAA-MM-DD (dia inteiro: o horário é escolhido no diálogo). */
  dataHora: string;
  /** Perito filtrado no calendário ('' = todos). */
  peritoFiltro: string;
  inspecoes: InspecaoRecord[];
  peritos: PeritoIS[];
  config: ConfigAgenda;
  bloqueios: BloqueioAgenda[];
  podeCadastrar: boolean;
  onNova: () => void;
  onClose: () => void;
  onAgendada: (msg: string, tom?: 'success' | 'error') => void;
  /** Admin: pode agendar IS do MPI para os médicos da JRS que também atuam no MPI. */
  souAdmin: boolean;
}

const nomeCurto = (inspecionado: string): string => inspecionado.replace(/^.*?\d{2}\.\d{4}\.\d{2}\s*/, '') || inspecionado;

export const AgendarNoHorarioDialog: React.FC<Props> = ({ dataHora, peritoFiltro, inspecoes, peritos, config, bloqueios, podeCadastrar, onNova, onClose, onAgendada, souAdmin }) => {
  const soDia = !dataHora.includes('T');
  const data = dataDeEntrevista(dataHora);
  const hora = soDia ? '' : horaDeEntrevista(dataHora);
  // No modo dia não há "Nova IS" (o cadastro precisa do horário).
  const cadastrar = podeCadastrar && !soDia;
  const abertas = useMemo(() => inspecoes.filter(i => aguardaAgendamento(i.status) && !i.dataEntrevista).sort((a, b) => a.dataAbertura.localeCompare(b.dataAbertura) || a.is - b.is), [inspecoes]);

  const [modo, setModo] = useState<Modo>(abertas.length > 0 || !cadastrar ? 'aberta' : 'nova');
  const [busca, setBusca] = useState('');
  const [escolhida, setEscolhida] = useState<InspecaoRecord | null>(null);
  const [peritoUid, setPeritoUid] = useState('');
  // Admin: demais peritos da junta (seleção múltipla), além do `peritoUid` (o 1º escolhido).
  const [extras, setExtras] = useState<string[]>([]);
  const [horaEscolhida, setHoraEscolhida] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  const usuarioDoUid = (uid: string) => peritos.find(p => p.uid === uid)?.usuario || '';
  const ocupados = useMemo(() => ocupadosDe(inspecoes), [inspecoes]);
  // Livre para a IS (que dura 20, 30 ou 60 min conforme a finalidade); sem IS escolhida, vale 1 slot.
  const livre = (p: PeritoIS, is: InspecaoRecord | null = escolhida) => {
    if (soDia) return slotsLivresDoDia(p.uid, data, config, bloqueios, ocupados, is ? duracaoDaIS(is) : 20).length > 0;
    const t = turnoDoSlot(hora);
    return estadoDoSlotJuntaComMonica([p.uid], data, hora, uid => !!t && peritoAtendeNoTurno(config, uid, data, t), usuarioDoUid, bloqueios, ocupados, souAdmin, is ? duracaoDaIS(is) : 20) === 'livre';
  };

  const filtradas = useMemo(() => {
    const termos = normalizarBusca(busca).split(/\s+/).filter(Boolean);
    return abertas.filter(i => { const alvo = normalizarBusca(`${i.is} ${i.inspecionado} ${i.finalidade}`); return termos.every(t => alvo.includes(t)); });
  }, [abertas, busca]);

  // Peritos que podem atender esta IS neste horário (e o filtrado no calendário, se houver).
  const candidatos = useMemo(() => (escolhida ? candidatosAgendaNaData<PeritoIS>(peritos, escolhida.amp, data, souAdmin).filter(p => (!peritoFiltro || p.uid === peritoFiltro) && livre(p)) : []), [escolhida, peritos, peritoFiltro, souAdmin, config, bloqueios, ocupados]); // eslint-disable-line react-hooks/exhaustive-deps

  const escolher = (is: InspecaoRecord) => {
    setEscolhida(is); setErro(''); setHoraEscolhida(''); setExtras([]);
    const possiveis = candidatosAgendaNaData<PeritoIS>(peritos, is.amp, data, souAdmin).filter(p => (!peritoFiltro || p.uid === peritoFiltro) && livre(p, is));
    setPeritoUid(possiveis.length === 1 ? possiveis[0].uid : possiveis.find(p => p.uid === is.peritoUid)?.uid ?? '');
  };

  const peritoUids = useMemo(() => [...new Set([peritoUid, ...extras].filter(Boolean))], [peritoUid, extras]);

  const confirmar = async () => {
    const { principal, peritosJunta } = montarJuntaDaSelecao(peritoUids, candidatos);
    if (!escolhida) { setErro('Escolha a IS.'); return; }
    if (!principal) { setErro('Escolha o perito.'); return; }
    if (soDia && !horaEscolhida) { setErro('Escolha o horário.'); return; }
    const dataEntrevista = soDia ? `${data}T${horaEscolhida}` : dataHora;
    if (!soDia) {
      const t = turnoDoSlot(hora);
      const estado = estadoDoSlotJuntaComMonica(peritoUids, data, hora, uid => !!t && peritoAtendeNoTurno(config, uid, data, t), usuarioDoUid, bloqueios, ocupados, souAdmin, duracaoDaIS(escolhida));
      if (estado !== 'livre') {
        setErro(estado === 'ocupado' ? 'Um dos peritos da junta já tem IS neste horário.' : estado === 'bloqueado' ? 'Esse horário está bloqueado.' : 'Um dos peritos da junta não atende neste turno.');
        return;
      }
    }
    setSalvando(true); setErro('');
    try {
      const novo = {
        peritoUid: principal.uid, peritoNome: principal.nome, peritoGmail: principal.gmail, amp: escolhida.amp, dataEntrevista,
        ...(peritosJunta ? { peritosJunta } : {}),
      };
      const status = await agendarInspecao(escolhida, novo);
      const sync = await sincronizarAgendaIS({ ...escolhida, ...novo, status, situacao: 'andamento' });
      const base = `IS ${escolhida.is} agendada para ${dataHoraBr(dataEntrevista)}.`;
      if (!sync.ok) onAgendada(`${base} Mas o Google Agenda não foi atualizado: ${sync.erro}`, 'error');
      else onAgendada(sync.semConvidado ? `${base} O perito não tem Gmail cadastrado e não foi convidado.` : `${base} Evento criado no Google Agenda.`);
      // Verificações e Términos: a página pergunta se envia o e-mail de agendamento.
      avisarAgendamento({ ...escolhida, status }, dataEntrevista);
    } catch (e: any) {
      setErro(e?.message || 'Não foi possível agendar.');
      setSalvando(false);
    }
  };

  return (
    <Dialog
      title={soDia ? `Agendar IS em ${nomeDiaSemana(data)}, ${dataBr(data)}` : `${nomeDiaSemana(data)}, ${dataBr(data)} às ${hora}`}
      icon="event"
      size="md"
      onClose={() => { if (!salvando) onClose(); }}
      footer={(
        <>
          <Button variant="secondary" onClick={onClose} disabled={salvando}>Cancelar</Button>
          {modo === 'aberta'
            ? <Button icon="check" loading={salvando} disabled={!escolhida} onClick={confirmar}>{soDia ? 'Agendar' : 'Agendar neste horário'}</Button>
            : <Button icon="add" onClick={onNova}>Cadastrar IS neste horário</Button>}
        </>
      )}
    >
      <div className="space-y-4">
        {cadastrar && (
          <Segmented<Modo>
            ariaLabel="O que fazer neste horário" fullWidth value={modo} onChange={m => { setModo(m); setErro(''); }}
            options={[{ value: 'aberta', label: 'Agendar IS aberta', badge: abertas.length, badgeTone: 'neutro' }, { value: 'nova', label: 'Nova IS' }]}
          />
        )}

        {modo === 'nova' ? (
          <p className="text-ink-3">Abre o cadastro de uma nova IS já com a entrevista marcada para {dataBr(data)} às {hora}. O perito é escolhido a partir da finalidade (AMP de competência).</p>
        ) : (
          <>
            {erro && <p role="alert" className="text-sm font-semibold text-wine">{erro}</p>}
            {abertas.length === 0 ? (
              <p className="text-ink-3">Não há IS aberta aguardando agendamento.{cadastrar ? ' Use "Nova IS" para cadastrar uma.' : ''}</p>
            ) : (
              <>
                <SearchField label="Buscar IS aberta" value={busca} onChange={setBusca} placeholder="Buscar por nº, inspecionado ou finalidade…" autoComplete="off" />
                <ScrollFade asChild shrink={0} blur={0}><ul className="border border-line rounded-xl divide-y divide-line max-h-60 overflow-y-auto" aria-label="IS abertas">
                  {filtradas.length === 0 && <li className="px-3 py-3 text-ink-3">Nenhuma IS encontrada.</li>}
                  {filtradas.map(is => {
                    const st = STATUS_IS[statusEfetivoIS(is)];
                    const ativo = escolhida?.id === is.id;
                    return (
                      <li key={is.id}>
                        <button type="button" onClick={() => escolher(is)} aria-pressed={ativo} className={`w-full text-left px-3 py-2 min-h-[44px] ${ativo ? 'bg-thead' : 'hover:bg-thead'}`}>
                          <span className="flex items-start justify-between gap-2">
                            <span className="min-w-0">
                              <span className="block text-sm font-bold text-navy break-words">IS {is.is} · {nomeCurto(is.inspecionado)}</span>
                              <span className="block text-xs text-ink-3 break-words">{is.finalidade} · {is.amp}</span>
                            </span>
                            <StatusTag tone={st.tom}>{st.rotulo}</StatusTag>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul></ScrollFade>
              </>
            )}
            {escolhida && (candidatos.length === 0
              ? <p role="alert" className="text-sm font-semibold text-wine">Nenhum perito do AMP {escolhida.amp} está disponível {soDia ? 'neste dia' : 'neste horário'} (turno não configurado, bloqueio ou horário ocupado).</p>
              : souAdmin ? (
                <AvatarCheckboxGroup<string>
                  label="Perito(s) (junta: escolha 1 ou mais)" value={peritoUids}
                  onChange={uids => { setPeritoUid(uids[0] || ''); setExtras(uids.slice(1)); setHoraEscolhida(''); setErro(''); }}
                  options={candidatos.map(opcaoAvatarDoPerito)}
                />
              ) : (
                <AvatarRadioGroup<string>
                  label="Perito" value={peritoUid} onChange={v => { if (v !== peritoUid) { setPeritoUid(v); setHoraEscolhida(''); } setErro(''); }}
                  options={candidatos.map(opcaoAvatarDoPerito)}
                />
              ))}
            {soDia && escolhida && peritoUids.length > 0 && (
              <SeletorHorario
                semCampoData duracao={duracaoDaIS(escolhida)} peritoUid={peritoUid} extrasUid={extras} admin={souAdmin} usuarioDoUid={usuarioDoUid}
                data={data} onData={() => undefined}
                hora={horaEscolhida} onHora={h => { setHoraEscolhida(h); setErro(''); }} config={config} bloqueios={bloqueios} ocupados={ocupados}
              />
            )}
          </>
        )}
      </div>
    </Dialog>
  );
};
