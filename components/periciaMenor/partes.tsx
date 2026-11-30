// Ficheiro: components/periciaMenor/partes.tsx
// Peças pequenas da Perícia Menor reaproveitadas na lista, no painel de detalhe e na Ficha do
// inspecionado (auditoria v3, seções 5 e 9): atributo só com o tipo (Dispensa total · Restrições),
// contagem regressiva do término (vinho só para "termina hoje" — G1), CID com o código em destaque,
// abas sublinhadas (ouro = ativa — G2) e o saldo acumulado de 30 dias.
import React, { useEffect, useState } from 'react';
import { TagAtributo } from '../ui/TagAtributo';
import { ROTULO_TIPO_PERICIA, type ContagemTermino, type TipoPericia } from '../../utils/periciaMenorResumo';
import { MAX_DIAS_ACUMULADOS } from '../../utils/periciaMenorRegras';

/** Tag do tipo: Dispensa total (navy contorno) ou Restrições (ouro). Sem "Vigente" (G1/PM9). */
export const TagTipoPericia: React.FC<{ tipo: TipoPericia }> = ({ tipo }) => {
  if (tipo === 'dispensa') return <TagAtributo title="Dispensa de todas as atividades">{ROTULO_TIPO_PERICIA.dispensa}</TagAtributo>;
  if (tipo === 'restricoes') return <TagAtributo>{ROTULO_TIPO_PERICIA.restricoes}</TagAtributo>;
  return <span className="text-xs text-ink-4">{ROTULO_TIPO_PERICIA.nenhum}</span>;
};

/** Chip da especialidade médica (deduzida do CID pela IA). Sem especialidade: nada. */
export const TagEspecialidade: React.FC<{ especialidade?: string; className?: string }> = ({ especialidade, className = '' }) =>
  especialidade ? <TagAtributo title="Especialidade (pelo CID)" className={className}>{especialidade}</TagAtributo> : null;

/** Cor da contagem: vinho só quando termina hoje (exige ação); navy enquanto vigente; ink-3 depois. */
export const classeContagem = (c: Pick<ContagemTermino, 'tom'>): string =>
  c.tom === 'hoje' ? 'text-wine' : c.tom === 'futuro' ? 'text-navy' : 'text-ink-3';

export const TextoContagem: React.FC<{ contagem: ContagemTermino; curto?: boolean; className?: string }> = ({ contagem, curto = false, className = '' }) => (
  <span className={`text-xs font-bold whitespace-nowrap tabular-nums ${classeContagem(contagem)} ${className}`}>{curto ? contagem.curto : contagem.texto}</span>
);

/** "M54.5 Dor lombar baixa" com o código em destaque. */
export const CidCodigo: React.FC<{ codigo: string; descricao: string; className?: string }> = ({ codigo, descricao, className = '' }) => (
  <span className={`break-words ${className}`}>
    {codigo && <strong className="font-bold text-navy tabular-nums">{codigo}</strong>}{codigo && descricao ? ' ' : ''}{descricao || (!codigo ? '—' : '')}
  </span>
);

/** Barra simples (navy) com o número escrito acima. */
export const BarraDias: React.FC<{ atual: number; total: number; rotulo: React.ReactNode; className?: string }> = ({ atual, total, rotulo, className = '' }) => {
  const pct = total > 0 ? Math.min(100, Math.round((atual / total) * 100)) : 0;
  return (
    <div className={className}>
      <div className="h-2 rounded-full bg-line overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={atual}>
        <div className="h-full rounded-full bg-navy transition-[width] duration-300 ease-out motion-reduce:transition-none" style={{ width: `${pct}%` }} />
      </div>
      <p className="text-xs text-ink-3 mt-1.5 tabular-nums">{rotulo}</p>
    </div>
  );
};

/** "Saldo: 18 de 30 dias" (limite de 30 dias acumulados, utils/periciaMenorRegras.ts → saldoAcumulado). */
export const SaldoAcumulado: React.FC<{ usados: number; restante: number; className?: string }> = ({ usados, restante, className = '' }) => (
  <div className={className}>
    <div className="flex items-baseline justify-between gap-2">
      <span className="text-sm font-bold text-navy tabular-nums">Saldo: {restante} de {MAX_DIAS_ACUMULADOS} dias</span>
      <span className={`text-xs tabular-nums ${restante === 0 ? 'font-bold text-wine' : 'text-ink-3'}`}>{usados} usado{usados !== 1 ? 's' : ''}</span>
    </div>
    <BarraDias atual={Math.min(usados, MAX_DIAS_ACUMULADOS)} total={MAX_DIAS_ACUMULADOS} rotulo="Perícias vigentes ou concluídas há até 10 dias contam no limite de 30." className="mt-1.5" />
  </div>
);

/** `true` a partir da largura informada (ex.: 1280 = mestre-detalhe lado a lado). */
export const useLarguraMinima = (px: number): boolean => {
  const consulta = `(min-width: ${px}px)`;
  const [ok, setOk] = useState(() => typeof window !== 'undefined' && window.matchMedia(consulta).matches);
  useEffect(() => {
    const mql = window.matchMedia(consulta);
    const h = () => setOk(mql.matches);
    h();
    mql.addEventListener('change', h);
    return () => mql.removeEventListener('change', h);
  }, [consulta]);
  return ok;
};
