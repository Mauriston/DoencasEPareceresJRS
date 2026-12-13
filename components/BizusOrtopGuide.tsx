// Ficheiro: components/BizusOrtopGuide.tsx
// Bizus Ortop: consulta rápida de Ortopedia para o plantão — Radiografia Ortopédica (incidências e
// radiografias de exemplo), Lombalgia Aguda e Cuidados Peri-op. Conteúdo do app "Bizus Ortop"
// (repositório spahnre) no design system do app. A subpágina vem da URL (?aba=radiografia|lombalgia|periop),
// para o endereço ser compartilhável; cada uma é uma função liberada à parte no perfil
// (Administração › Perfis e permissões › Bizus Ortop).
import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Container, PageHeader } from './ui/Page';
import { AbasSublinhadas, type AbaSublinhada } from './ui/AbasSublinhadas';
import { EmptyState } from './ui/EmptyState';
import { Radiografia } from './bizus/Radiografia';
import { Lombalgia } from './bizus/Lombalgia';
import { PeriOp } from './bizus/PeriOp';
import type { IdAbaBizus } from './bizus/dados';
import { canUseFeature, type FeatureKey } from '../config/permissions';
import { useNav } from '../context/NavContext';

const ABAS: { id: IdAbaBizus; rotulo: string; funcao: FeatureKey }[] = [
  { id: 'radiografia', rotulo: 'Radiografia Ortopédica', funcao: 'bizus.radiografia' },
  { id: 'lombalgia', rotulo: 'Lombalgia Aguda', funcao: 'bizus.lombalgia' },
  { id: 'periop', rotulo: 'Cuidados Peri-op', funcao: 'bizus.periop' },
];

const SUBTITULO: Record<IdAbaBizus, string> = {
  radiografia: 'Avaliação na emergência',
  lombalgia: 'Manejo atraumático',
  periop: 'Rotinas de enfermaria em ortopedia',
};

export const BizusOrtopGuide: React.FC = () => {
  const nav = useNav();
  const perfil = nav?.authUser?.perfil;
  const [searchParams, setSearchParams] = useSearchParams();
  const liberadas = ABAS.filter(a => canUseFeature(a.funcao, perfil));
  const pedida = searchParams.get('aba');
  const ativa = (liberadas.find(a => a.id === pedida) ?? liberadas[0])?.id;

  const trocar = (id: IdAbaBizus) => {
    const params = new URLSearchParams(searchParams);
    params.set('aba', id);
    // replace: trocar de subpágina não empilha histórico (o Voltar sai da página).
    setSearchParams(params, { replace: true });
  };

  const abas: AbaSublinhada<IdAbaBizus>[] = liberadas.map(a => ({ id: a.id, rotulo: a.rotulo }));

  return (
    <div className="flex flex-col flex-1 relative">
      <Container size="data" className="pt-4 md:py-8 pb-4 md:pb-10">
        <PageHeader
          title="Bizus Ortop"
          description="Protocolos clínicos e ortopédicos para a emergência: diagnóstico e manejo"
        />
        {!ativa ? (
          <EmptyState icon="lock" title="Nenhuma subpágina liberada" description="O seu perfil não tem acesso às subpáginas do Bizus Ortop. Fale com o Admin." />
        ) : (
          <div className="flex flex-col gap-4 md:gap-6">
            <AbasSublinhadas<IdAbaBizus>
              rotulo="Subpáginas do Bizus Ortop"
              idBase="bizus"
              abas={abas}
              ativa={ativa}
              onChange={trocar}
            />
            <p className="text-xs font-bold tracking-label uppercase text-ink-3 -mt-2">{SUBTITULO[ativa]}</p>
            <div role="tabpanel" id="bizus-painel" aria-labelledby={`bizus-aba-${ativa}`}>
              {ativa === 'radiografia' && <Radiografia />}
              {ativa === 'lombalgia' && <Lombalgia />}
              {ativa === 'periop' && <PeriOp />}
            </div>
          </div>
        )}
      </Container>
    </div>
  );
};
