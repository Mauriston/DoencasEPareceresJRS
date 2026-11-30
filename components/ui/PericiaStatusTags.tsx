// Ficheiro: components/ui/PericiaStatusTags.tsx
// Estados de uma Perícia Menor com o rótulo por extenso (antes: pílulas de
// uma letra — "V", "C", "R" —, ilegíveis e dependentes só da cor).
import React from 'react';
import { StatusTag } from './StatusTag';
import { TagAtributo } from './TagAtributo';
import { statusPericia, type PericiaMenorDoc } from '../../services/firestorePericiasMenores';

interface RegistroPericia {
  vigente: boolean;
  concluido: boolean;
  vdf?: boolean;
  dispensas: string;
}

/** "Dispensa": foi marcada "TODAS AS ATIVIDADES" (antes chamado de LTS). */
export const isAfastamentoLts = (r: Pick<RegistroPericia, 'dispensas'>) =>
  r.dispensas.toUpperCase().includes('TODAS AS ATIVIDADES');

export const isRestricaoPericia = (r: Pick<RegistroPericia, 'dispensas'>) =>
  r.dispensas.trim() !== '' && !isAfastamentoLts(r);

/** Estados de uma perícia gravada no Firestore (status derivado da data de término). */
export const registroPericia = (p: Pick<PericiaMenorDoc, 'dataTermino' | 'dispensas' | 'vdf'>, hoje?: string): RegistroPericia => {
  const vigente = statusPericia(p, hoje) === 'vigente';
  return { vigente, concluido: !vigente, vdf: p.vdf, dispensas: (p.dispensas ?? []).join(', ') };
};

export const PericiaStatusTags: React.FC<{ registro: RegistroPericia; mostrarVdf?: boolean }> = ({ registro, mostrarVdf = false }) => (
  <div className="flex gap-x-3 gap-y-1.5 flex-wrap items-center">
    {registro.vigente && <StatusTag tone="danger">Vigente</StatusTag>}
    {registro.concluido && !registro.vigente && <StatusTag tone="success">Concluída</StatusTag>}
    {mostrarVdf && registro.vdf && <TagAtributo title="Verificação de Deficiência Funcional">VDF</TagAtributo>}
    {isAfastamentoLts(registro) && <TagAtributo title="Dispensa de todas as atividades">Dispensa</TagAtributo>}
    {isRestricaoPericia(registro) && <TagAtributo>Restrições</TagAtributo>}
  </div>
);
