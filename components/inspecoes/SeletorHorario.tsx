// Ficheiro: components/inspecoes/SeletorHorario.tsx
// Escolha de data + horário (slots de 20 min) da entrevista de uma IS para um perito, ou — Admin, junta —
// para vários ao mesmo tempo (`extrasUid`): só fica livre o horário em que todos estão livres. Mostra só
// os turnos em que algum deles atende naquele dia da semana (configuração do Admin) e marca cada slot
// como livre, ocupado (outra IS) ou bloqueado. Fins de semana não têm slots.
import React, { useMemo } from 'react';
import { Field } from '../ui/Field';
import {
  TURNOS, slotsDoTurno, ehDiaUtil, peritoAtendeNoTurno, slotsCobertos, horaFimEntrevista, DURACAO_SLOT_MIN, nomeDiaSemana, dataBr, hojeISO,
  type BloqueioAgenda, type ConfigAgenda,
} from '../../utils/inspecoes';
import { ehQuartaDeManha, estadoDoSlotJuntaComMonica } from '../../utils/disponibilidadeAgenda';
import { ehMonicaVirginia } from '../../utils/agendaJrsMpi';

// Regras puras em utils/disponibilidadeAgenda.ts (reexportadas para quem já importava daqui).
export { estadoDoSlot, slotsLivresDoDia } from '../../utils/disponibilidadeAgenda';

interface Props {
  peritoUid: string;
  /** Admin, junta: demais peritos escolhidos além de `peritoUid` — o horário só fica livre quando livre para todos. */
  extrasUid?: string[];
  /** Necessário para a exceção de disponibilidade de Monica Virginia às quartas de manhã (só Admin). */
  admin?: boolean;
  /** Login de cada perito (ver utils/agendaJrsMpi.ts `ehMonicaVirginia`); obrigatório com `extrasUid` ou `admin`. */
  usuarioDoUid?: (uid: string) => string;
  /** Data escolhida (AAAA-MM-DD). */
  data: string;
  onData: (data: string) => void;
  /** Horário escolhido (hh:mm). */
  hora: string;
  onHora: (hora: string) => void;
  config: ConfigAgenda;
  bloqueios: BloqueioAgenda[];
  /** Chaves de slot ocupadas por outras IS (ver chaveSlot). */
  ocupados: Set<string>;
  erro?: string;
  /** Duração da entrevista em minutos (20 padrão; 30 ou 60 conforme a finalidade). */
  duracao?: number;
  /** Esconde o campo de data (a data já foi escolhida, p.ex. num mini calendário). */
  semCampoData?: boolean;
  /** Libera datas anteriores a hoje no campo de data (só o Admin, ao cadastrar IS retroativa). */
  permitirDataPassada?: boolean;
}

export const SeletorHorario: React.FC<Props> = ({
  peritoUid, extrasUid = [], admin = false, usuarioDoUid = (_uid: string) => '', data, onData, hora, onHora, config, bloqueios, ocupados, erro,
  semCampoData, permitirDataPassada = false, duracao = DURACAO_SLOT_MIN,
}) => {
  const diaUtil = !!data && ehDiaUtil(data);
  const peritoUids = useMemo(() => [peritoUid, ...extrasUid].filter(Boolean), [peritoUid, extrasUid]);
  const junta = peritoUids.length > 1;
  const turnoAtende = (uid: string, turnoId: 'manha' | 'tarde') => !!data && diaUtil && peritoAtendeNoTurno(config, uid, data, turnoId);
  const turnos = useMemo(() => TURNOS.map(t => ({
    ...t,
    // Mostra o turno quando algum da junta atende nele normalmente, ou (Admin, quarta de manhã) quando
    // Monica Virginia está na junta e tem a exceção de disponibilidade desse turno.
    atende: peritoUids.some(uid => turnoAtende(uid, t.id))
      || (admin && t.id === 'manha' && ehQuartaDeManha(data, 'manha') && peritoUids.some(uid => ehMonicaVirginia(usuarioDoUid(uid)))),
    slots: slotsDoTurno(t.id).map(hhmm => ({
      hhmm, estado: estadoDoSlotJuntaComMonica(peritoUids, data, hhmm, uid => turnoAtende(uid, t.id), usuarioDoUid, bloqueios, ocupados, admin, duracao),
    })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
  })), [config, peritoUids, data, diaUtil, bloqueios, ocupados, duracao, admin]);

  const algumTurno = turnos.some(t => t.atende);
  const livres = turnos.reduce((n, t) => n + t.slots.filter(s => s.estado === 'livre').length, 0);

  return (
    <div className="space-y-3">
      {!semCampoData && (
        <Field label="Data da entrevista" error={!data ? erro : undefined}>
          {a => <input {...a} type="date" min={permitirDataPassada ? undefined : hojeISO()} value={data} onChange={e => { onData(e.target.value); onHora(''); }} />}
        </Field>
      )}

      {data && !diaUtil && <p className="text-xs font-semibold text-wine" role="status">{nomeDiaSemana(data)} não tem expediente de IS. Escolha um dia útil.</p>}
      {data && diaUtil && peritoUids.length === 0 && <p className="text-xs text-ink-3" role="status">Escolha o perito para ver os horários.</p>}
      {data && diaUtil && peritoUids.length > 0 && !algumTurno && (
        <p className="text-xs font-semibold text-wine" role="status">
          {junta ? 'Nenhum perito da junta atende' : 'O perito não atende'} em {nomeDiaSemana(data)} ({dataBr(data)}). O Admin define os turnos de cada perito em Configurações → "Agenda das IS — turnos dos peritos".
        </p>
      )}

      {data && diaUtil && peritoUids.length > 0 && algumTurno && (
        <div role="group" aria-label="Horários disponíveis" aria-invalid={erro && data ? true : undefined} className="space-y-3">
          {turnos.filter(t => t.atende).map(t => (
            <div key={t.id}>
              <p className="text-xs font-semibold text-ink-3 mb-1">{t.rotulo} · {t.inicio} às {t.fim}</p>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {t.slots.map(s => {
                  const ativo = s.hhmm === hora;
                  const indisponivel = s.estado !== 'livre';
                  return (
                    <button
                      key={s.hhmm}
                      type="button"
                      disabled={indisponivel}
                      aria-pressed={ativo}
                      onClick={() => onHora(s.hhmm)}
                      title={s.estado === 'ocupado' ? 'Ocupado por outra IS' : s.estado === 'bloqueado' ? 'Horário bloqueado' : s.estado === 'nao_cabe' ? `Não cabe no turno (${duracao} min)` : undefined}
                      className={`min-h-[44px] rounded-lg border text-sm font-bold tabular-nums transition-colors ${
                        ativo ? 'bg-navy text-white border-navy'
                          : s.estado === 'ocupado' ? 'bg-thead text-ink-4 border-line line-through cursor-not-allowed'
                          : s.estado === 'bloqueado' ? 'bg-wine/10 text-wine border-wine/30 cursor-not-allowed'
                          : s.estado === 'nao_cabe' ? 'bg-thead text-ink-4 border-line cursor-not-allowed opacity-60'
                          : 'bg-white text-navy border-line hover:bg-thead'
                      }`}
                    >
                      {s.hhmm}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          {duracao > DURACAO_SLOT_MIN && (
            <p className="text-xs font-semibold text-navy">Esta finalidade reserva {duracao} minutos: o horário escolhido ocupa {slotsCobertos('00:00', duracao).length} slots{hora ? ` (${hora} às ${horaFimEntrevista(hora, duracao)})` : ''}.</p>
          )}
          <p className="text-xs text-ink-3">
            {livres} horário{livres !== 1 ? 's' : ''} livre{livres !== 1 ? 's' : ''}{junta ? ' para todos os peritos da junta' : ''} · riscado = ocupado · vinho = bloqueado.
          </p>
          {erro && data && <p role="alert" className="text-xs font-semibold text-wine">{erro}</p>}
        </div>
      )}
    </div>
  );
};
