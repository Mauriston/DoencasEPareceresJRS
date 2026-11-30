// Ficheiro: components/concursos/ListaCandidatosMobile.tsx
// Lista de candidatos no celular (sem tabela), agrupada por data (auditoria v3.2, CG3 — arquétipo "Agenda"):
// um AgendaDia por data (faixa com o círculo do dia + resumo) e uma LinhaLista por candidato (nome 14/700 em até
// 2 linhas, matrícula/observações na meta, estado — StatusTag — no alto à direita). O toque abre o SheetCandidatoMobile.
// Dias já finalizados (sem filtro ativo) abrem e fecham pelo terciário "Mostrar candidatos".
import React from 'react';
import { AgendaDia } from '../ui/AgendaDia';
import { LinhaLista } from '../ui/Lista';
import { AcaoTerciaria } from '../ui/AcaoTerciaria';
import { TriagemBotao } from './Triagem';
import { CandidatoStatusTag } from '../ui/statusTheme';
import { hojeISO } from '../../utils/inspecoes';
import { type EstadoConcursoDetalhe } from './useConcursoDetalhe';

/** "30/10/2026" → "2026-10-30"; texto que não é data ("Sem data") → ''. */
const brParaISO = (br: string): string => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(br);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
};

export const ListaCandidatosMobile: React.FC<{ s: EstadoConcursoDetalhe }> = ({ s }) => {
  const {
    setCandidatoModalMobile, openDateGroups, mostrarBotaoTriagem, setTriagemAlvo, filtrosAtivos,
    gruposPorData, resumoDoGrupo, destaqueDaLinha, toggleDateGroup,
  } = s;
  const hoje = hojeISO();
  return (
    <div className="md:hidden flex flex-col gap-4" aria-label="Candidatos por data">
      {gruposPorData.map(grupo => {
        const grupoAccordion = grupo.finalizado && !filtrosAtivos;
        const expandidoGrupo = !grupoAccordion || openDateGroups.has(grupo.dataBR);
        const iso = brParaISO(grupo.dataBR);
        const n = grupo.itens.length;
        const resumo = `${n} candidato${n === 1 ? '' : 's'}${resumoDoGrupo(grupo.itens) ? ` · ${resumoDoGrupo(grupo.itens)}` : ''}`;
        return (
          <AgendaDia
            key={grupo.dataBR}
            titulo={grupo.dataBR}
            resumo={resumo}
            data={iso || undefined}
            hoje={iso === hoje}
            icone={iso ? undefined : 'event_busy'}
          >
            {grupoAccordion && (
              <li className="px-2 py-1">
                <AcaoTerciaria className="" onClick={() => toggleDateGroup(grupo.dataBR)} ariaLabel={`${expandidoGrupo ? 'Ocultar' : 'Mostrar'} os candidatos de ${grupo.dataBR}`}>
                  {expandidoGrupo ? 'Ocultar candidatos' : 'Mostrar candidatos'}
                </AcaoTerciaria>
              </li>
            )}
            {expandidoGrupo && grupo.itens.map(c => (
              <LinhaLista
                key={c.id}
                titulo={c.nome}
                nomePessoa
                meta={`Matrícula ${c.id}${c.observacoes ? ` · ${c.observacoes}` : ''}`}
                tag={c.status ? <CandidatoStatusTag status={c.status} /> : undefined}
                onAbrir={() => setCandidatoModalMobile(c)}
                acaoExtra={mostrarBotaoTriagem(c) ? <TriagemBotao triagem={c.triagem} onTriar={() => setTriagemAlvo(c)} onVer={() => setCandidatoModalMobile(c)} /> : undefined}
                className={destaqueDaLinha(c)}
              />
            ))}
          </AgendaDia>
        );
      })}
    </div>
  );
};
