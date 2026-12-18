// Ficheiro: components/inspecoes/EscolhaEntrevista.tsx
// Campo "Data Entrevista" do cadastro e do agendamento de IS, em três passos: (1) calendário do mês
// (abre no mês atual, com mês anterior/próximo) em que só os dias com horário livre de algum perito do
// AMP de competência podem ser escolhidos — cada um mostra quantas IS do AMP já estão agendadas nele;
// (2) o(s) perito(s) com horário livre no dia — o Admin escolhe 1+ (junta: IS agendada para vários
// médicos ao mesmo tempo), os demais perfis escolhem só 1; (3) os horários livres para todos os
// escolhidos (SeletorHorario: turnos configurados, bloqueios e slots ocupados por outras IS). Regras
// puras em utils/disponibilidadeAgenda.
import React, { useMemo } from 'react';
import { AvatarRadioGroup } from '../ui/AvatarRadioGroup';
import { AvatarCheckboxGroup } from '../ui/AvatarCheckboxGroup';
import { CalendarioDisponibilidade } from './CalendarioDisponibilidade';
import { SeletorHorario } from './SeletorHorario';
import { opcaoAvatarDoPerito } from './InspecaoForm';
import type { PeritoIS } from '../../services/peritosIS';
import { ehMonicaVirginia } from '../../utils/agendaJrsMpi';
import {
  contarISPorDia, ehQuartaDeManha, peritosLivresNoDia, proximaDataLivre, slotsLivresDoDiaJuntaComMonica, type AgendaDisponibilidade,
} from '../../utils/disponibilidadeAgenda';
import { dataBr, hojeISO, nomeDiaSemana, DURACAO_SLOT_MIN, type BloqueioAgenda, type ConfigAgenda } from '../../utils/inspecoes';
import { TextLink } from '../ui/TextLink';

interface Props {
  amp: string;
  /** Peritos do AMP de competência. */
  candidatos: PeritoIS[];
  config: ConfigAgenda;
  bloqueios: BloqueioAgenda[];
  ocupados: Set<string>;
  /** IS cadastradas (para a contagem de agendadas por dia). */
  inspecoes: { id: string; amp: string; dataEntrevista: string; status: string }[];
  /** IS sendo reagendada (não entra na contagem). */
  ignorarId?: string;
  duracao?: number;
  data: string;
  peritoUid: string;
  hora: string;
  onData: (data: string) => void;
  onPerito: (uid: string) => void;
  onHora: (hora: string) => void;
  permitirDataPassada?: boolean;
  /** Mês aberto de início (padrão: o da data escolhida ou o mês atual). */
  mesInicial?: string;
  erroPerito?: string;
  erroHora?: string;
  /** Mostra "Limpar data" (a entrevista é opcional, ex.: no cadastro da IS). */
  permitirLimpar?: boolean;
  /** Admin: seleção múltipla de peritos (junta) em vez de um só (radio). */
  admin?: boolean;
  /** Admin: demais peritos da junta, além do principal (`peritoUid`) — ver utils/inspecoes.ts `montarJuntaDaSelecao`. */
  extras?: string[];
  onExtras?: (uids: string[]) => void;
}

export const EscolhaEntrevista: React.FC<Props> = ({
  amp, candidatos, config, bloqueios, ocupados, inspecoes, ignorarId, duracao = DURACAO_SLOT_MIN,
  data, peritoUid, hora, onData, onPerito, onHora, permitirDataPassada = false, mesInicial, erroPerito, erroHora, permitirLimpar = false,
  admin = false, extras = [], onExtras,
}) => {
  const agenda: AgendaDisponibilidade = useMemo(() => ({ config, bloqueios, ocupados, duracao }), [config, bloqueios, ocupados, duracao]);
  const contagem = useMemo(() => contarISPorDia(inspecoes, { amp, ignorarId }), [inspecoes, amp, ignorarId]);
  const usuarioDoUid = (uid: string) => candidatos.find(c => c.uid === uid)?.usuario || '';
  const monica = admin ? candidatos.find(c => ehMonicaVirginia(c.usuario)) : undefined;
  // Exceção pontual (só Admin): às quartas de manhã, Monica Virginia tem horário mesmo sem atender o turno
  // normalmente (ver utils/disponibilidadeAgenda.ts) — entra na lista do dia quando ela sozinha já tem algum
  // horário livre ali (11:10/11:30, ou os 4 quando acompanhada; aqui ainda não há acompanhante escolhido).
  const monicaLivreSozinhaNoDia = (d: string): boolean =>
    !!monica && ehQuartaDeManha(d, 'manha')
    && slotsLivresDoDiaJuntaComMonica([monica.uid], d, config, usuarioDoUid, bloqueios, ocupados, true, duracao).length > 0;
  // Cache por dia: o calendário consulta cada dia do mês a cada render.
  const cache = useMemo(() => new Map<string, PeritoIS[]>(), [candidatos, agenda]);
  const livresNoDia = (d: string): PeritoIS[] => {
    let l = cache.get(d);
    if (!l) {
      l = peritosLivresNoDia(candidatos, d, agenda);
      if (monica && !l.includes(monica) && monicaLivreSozinhaNoDia(d)) l = [...l, monica];
      cache.set(d, l);
    }
    return l;
  };
  const proxima = useMemo(() => proximaDataLivre(hojeISO(), candidatos, agenda), [candidatos, agenda]);
  const peritosDoDia = data ? livresNoDia(data) : [];
  const deQuem = amp === 'JRS' ? 'da JRS' : 'do MPI';
  // Junta atual (admin): o principal (peritoUid) + os demais escolhidos, sem duplicar.
  const peritoUids = useMemo(() => [...new Set([peritoUid, ...extras].filter(Boolean))], [peritoUid, extras]);

  // Ao escolher o dia: mantém o(s) perito(s) que ainda têm horário livre nele; com um só perito livre (e
  // nenhum escolhido ainda), já o escolhe.
  const escolherData = (d: string) => {
    onData(d);
    onHora('');
    const livres = livresNoDia(d);
    if (admin) {
      const restantes = peritoUids.filter(uid => livres.some(p => p.uid === uid));
      onPerito(restantes[0] || '');
      onExtras?.(restantes.slice(1));
      return;
    }
    onPerito(livres.some(p => p.uid === peritoUid) ? peritoUid : livres.length === 1 ? livres[0].uid : '');
  };

  // Admin: troca a seleção completa (ordem de escolha preservada pelo AvatarCheckboxGroup).
  const aoTrocarSelecao = (uids: string[]) => {
    onHora('');
    onPerito(uids[0] || '');
    onExtras?.(uids.slice(1));
  };

  if (candidatos.length === 0) {
    return <p role="alert" className="text-sm font-semibold text-wine">Não há perito ativo para o AMP {amp}. Cadastre o usuário médico em Usuários.</p>;
  }

  const contagemDe = (d: string) => contagem.get(d) ?? 0;
  // O(s) perito(s) já escolhido(s) continuam na lista mesmo sem horário livre (ex.: pré-preenchidos do calendário).
  const opcoesPerito = [...peritosDoDia, ...candidatos.filter(p => peritoUids.includes(p.uid) && !peritosDoDia.includes(p))].map(opcaoAvatarDoPerito);

  return (
    <div className="space-y-4">
      <div>
        <span className="block text-xs font-semibold text-ink-3 mb-1">Data Entrevista (peritos {deQuem})</span>
        <CalendarioDisponibilidade
          valor={data} onChange={escolherData} disponivel={d => livresNoDia(d).length > 0}
          contagem={contagemDe} mesInicial={mesInicial || data || hojeISO()} permitirDataPassada={permitirDataPassada}
        />
        {data && permitirLimpar && (
          <p className="mt-1 text-xs text-ink-3">{nomeDiaSemana(data)}, {dataBr(data)} · <TextLink onClick={() => { onData(''); onHora(''); }}>Limpar data</TextLink></p>
        )}
        {!data && (proxima
          ? <p className="mt-1 text-xs text-ink-3">Próxima data livre: <TextLink onClick={() => escolherData(proxima)}>{nomeDiaSemana(proxima)}, {dataBr(proxima)}</TextLink></p>
          : <p role="status" className="mt-1 text-xs font-semibold text-wine">Nenhuma data livre nos próximos meses para o AMP {amp}. O Admin define os turnos dos peritos em Configurações → "Agenda das IS — turnos dos peritos".</p>)}
      </div>

      {data && peritosDoDia.length === 0 && peritoUids.length === 0 && (
        <p role="alert" className="text-sm font-semibold text-wine">Nenhum perito {deQuem} tem horário livre em {dataBr(data)}. Escolha outra data.</p>
      )}
      {data && (peritosDoDia.length > 0 || peritoUids.length > 0) && (admin ? (
        <AvatarCheckboxGroup<string>
          label={`Perito(s) com horário em ${dataBr(data)} (junta: escolha 1 ou mais)`} error={erroPerito} value={peritoUids}
          onChange={aoTrocarSelecao} options={opcoesPerito}
        />
      ) : (
        <AvatarRadioGroup<string>
          label={`Perito com horário em ${dataBr(data)}`} error={erroPerito} value={peritoUid}
          onChange={v => { if (v !== peritoUid) { onPerito(v); onHora(''); } }}
          options={opcoesPerito}
        />
      ))}

      {data && peritoUids.length > 0 && (
        <SeletorHorario
          semCampoData duracao={duracao} peritoUid={peritoUid} extrasUid={extras} admin={admin} usuarioDoUid={usuarioDoUid}
          data={data} onData={onData} hora={hora} onHora={onHora}
          config={config} bloqueios={bloqueios} ocupados={ocupados} erro={erroHora}
        />
      )}
    </div>
  );
};
