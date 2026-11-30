// Ficheiro: components/home/ContadoresHoje.tsx
// Faixa "Hoje" da Início (auditoria v3, 2a/2d): até 4 contadores escolhidos pelo perfil. Cada contador DECLARA
// a permissão de que depende (`permitido`, lida de canAccessPage/canUseFeature no render) e o link já filtrado da
// lista; a faixa só monta os que o perfil pode abrir, na ordem de prioridade recebida, e no máximo 4.
// Regras: valor 0 continua visível (a faixa não muda de posição de um dia para o outro); vinho só quando o
// contador é de atraso e o valor é maior que 0; as colunas acompanham a quantidade (4, 3, 2 ou 1 card ocupando a
// largura toda, sem card vazio). Sem nenhum contador possível, a faixa não aparece. Cada contador é um KpiMini-link.
// Valores numéricos contam até o valor (CountingNumber, Animate UI, spring) e, ao mudar, seguem de onde estão;
// com prefers-reduced-motion mostram o valor na hora, e o aria-label do link já leva o valor final.
import React from 'react';
import { KpiMini } from '../ui/KpiMini';
import { useIsDesktop } from '../../hooks/useIsDesktop';
import { CountingNumber } from '@animate-ui/react/primitives/texts/counting-number';

export interface ContadorHoje {
  id: string;
  rotulo: string;
  valor: number | string;
  /** Linha de apoio (12 px, ink-3). No celular fica oculta: o card mostra só número e rótulo (4b). */
  dica?: string;
  /** Lista já filtrada que o card abre. */
  to: string;
  /** Contador de atraso: número em vinho quando > 0. */
  atraso?: boolean;
  /** A dica em vinho (ex.: "1 além do prazo" num contador que não é de atraso). */
  dicaAtraso?: boolean;
  /** Permissão de que depende (canAccessPage/canUseFeature). false → não entra na faixa. */
  permitido: boolean;
}

export const MAX_CONTADORES = 4;

/** Os contadores que entram na faixa: os permitidos, na ordem de prioridade, até 4. */
export const contadoresDaFaixa = (todos: ContadorHoje[]): ContadorHoje[] => todos.filter(c => c.permitido).slice(0, MAX_CONTADORES);

const COLUNAS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-2 md:grid-cols-3',
  4: 'grid-cols-2 md:grid-cols-4',
};

export const ContadoresHoje: React.FC<{ contadores: ContadorHoje[] }> = ({ contadores }) => {
  const desktop = useIsDesktop();
  if (contadores.length === 0) return null;
  return (
    <section aria-label="Hoje">
      <ul className={`grid ${COLUNAS[contadores.length] ?? COLUNAS[4]} gap-3`}>
        {contadores.map(c => {
          const vinho = !!c.atraso && typeof c.valor === 'number' && c.valor > 0;
          return (
            <li key={c.id} className="min-w-0">
              {/* KpiMini do DS (rótulo em cima, até 2 linhas; número 24/800). A dica só aparece no desktop. */}
              <KpiMini
                to={c.to} className="h-full"
                ariaLabel={`${c.valor} · ${c.rotulo}${c.dica ? `. ${c.dica}` : ''}`}
                label={c.rotulo}
                value={typeof c.valor === 'number' ? <CountingNumber number={c.valor} aria-hidden="true" /> : c.valor}
                valueClass={vinho ? 'text-wine' : 'text-navy'}
                hint={desktop ? c.dica : undefined}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
};
