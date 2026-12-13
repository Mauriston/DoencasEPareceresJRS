// Ficheiro: components/bizus/PeriOp.tsx
// Subpágina "Cuidados Peri-op" (rotinas de enfermaria em ortopedia): objetivo, fases pré-operatória,
// pós-op imediato (24-48 h) e tardio, o que saber do intra-op, comunicação e quando avisar a Ortopedia.
import React from 'react';
import { Card } from '../ui/Card';
import {
  AVISAR_ORTOPEDIA, INTRAOP, OBJETIVO_PERIOP, POPS_IMEDIATO, POPS_TARDIO, PREOP_CHECKLIST, REFERENCIAS_PERIOP,
} from './dados';
import { PontoAlerta, Referencias, Rico, TituloSecao } from './partes';

const SubTitulo: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h3 className="text-xs font-bold tracking-label uppercase text-navy mt-4 mb-2 first:mt-0">{children}</h3>
);

export const PeriOp: React.FC = () => (
  <div className="flex flex-col gap-4 md:gap-6">
    {/* Objetivo */}
    <section aria-labelledby="bizus-periop-obj" className="bg-thead border-l-4 border-gold rounded-xl p-4 flex items-start gap-3">
      <span className="material-symbols-outlined text-[28px] text-navy shrink-0" aria-hidden="true">track_changes</span>
      <div>
        <h2 id="bizus-periop-obj" className="text-xs font-bold tracking-label uppercase text-navy mb-1">Objetivo</h2>
        <p className="text-sm text-ink leading-relaxed"><Rico texto={OBJETIVO_PERIOP} /></p>
      </div>
    </section>

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6 items-start">
      {/* Pré-operatório */}
      <Card as="section" aria-label="Fase pré-operatória">
        <TituloSecao icone="assignment_ind">Fase pré-operatória</TituloSecao>
        <SubTitulo>1. Confirmação de dados e preparo</SubTitulo>
        <ul className="flex flex-col gap-2 text-sm text-ink">
          {PREOP_CHECKLIST.map(i => (
            <li key={i.titulo} className="flex items-start gap-2">
              <span className="material-symbols-outlined text-[18px] text-navy shrink-0 mt-0.5" aria-hidden="true">check</span>
              <span><strong className="font-bold text-navy">{i.titulo}:</strong> {i.texto}</span>
            </li>
          ))}
        </ul>
        <SubTitulo>2. Avaliação clínica pré-anestésica</SubTitulo>
        <p className="text-sm text-ink">Certificar-se da avaliação anestésica e da ciência de riscos/necessidades especiais.</p>
        <SubTitulo>3. Comunicação com a equipe</SubTitulo>
        <p className="text-sm text-ink">Informar a equipe cirúrgica sobre alterações ou intercorrências no pré-op imediato.</p>
      </Card>

      {/* Pós-op imediato */}
      <Card as="section" aria-label="Pós-operatório imediato, 24 a 48 horas">
        <TituloSecao icone="monitor_heart">Pós-op imediato <span className="text-sm font-medium text-ink-3">(24-48 h)</span></TituloSecao>
        <ul className="flex flex-col gap-3.5 text-sm text-ink">
          {POPS_IMEDIATO.map(i => (
            <li key={i.titulo} className="flex items-start gap-3">
              <span className="material-symbols-outlined text-[22px] text-navy bg-thead rounded-lg p-1.5 shrink-0" aria-hidden="true">{i.icone}</span>
              <p><strong className="font-bold text-navy">{i.titulo}:</strong> {i.texto}</p>
            </li>
          ))}
        </ul>
      </Card>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6 items-start">
      {/* Intra-operatório: faixa navy (identidade); o ícone em ouro é o uso permitido sobre navy */}
      <section aria-labelledby="bizus-periop-intra" className="bg-navy text-white rounded-xl p-4 md:p-5" data-marca="">
        <div className="flex items-center gap-2 mb-3 pb-2 border-b border-white/20">
          <span className="material-symbols-outlined text-[22px] text-gold" aria-hidden="true">surgical</span>
          <h2 id="bizus-periop-intra" className="text-h3 text-white">Intra-operatório</h2>
        </div>
        <p className="text-sm text-white/90 mb-2">Conhecimento essencial para a enfermaria:</p>
        <ul className="flex flex-col gap-2 text-sm text-white/90">
          {INTRAOP.map(i => (
            <li key={i} className="flex items-start gap-2">
              <span className="material-symbols-outlined text-[16px] text-gold shrink-0 mt-1" aria-hidden="true">radio_button_checked</span>{i}
            </li>
          ))}
        </ul>
      </section>

      {/* Pós-op tardio */}
      <Card as="section" aria-label="Pós-operatório tardio, após 48 horas até a alta" className="lg:col-span-2">
        <TituloSecao icone="home_work">Pós-op tardio <span className="text-sm font-medium text-ink-3">(após 48 h até a alta)</span></TituloSecao>
        <ol className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm text-ink">
          {POPS_TARDIO.map((i, n) => (
            <li key={i.titulo}>
              <p className="font-bold text-navy mb-0.5">{n + 1}. {i.titulo}</p>
              <p>{i.texto}</p>
            </li>
          ))}
        </ol>
      </Card>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6 items-start">
      {/* Comunicação */}
      <Card as="section" aria-label="Comunicação">
        <TituloSecao icone="forum">Comunicação</TituloSecao>
        <p className="text-sm text-ink mb-2">Manter comunicação clara e regular entre médicos, enfermagem, fisioterapia e serviço social.</p>
        <p className="text-sm text-ink">Compartilhar informações sobre a progressão e as intercorrências. Participar dos <em>rounds</em> multidisciplinares.</p>
      </Card>

      {/* Avisar a Ortopedia */}
      <section aria-labelledby="bizus-periop-avisar" className="bg-wine-50 border border-wine-200 rounded-xl p-4 md:p-5 lg:col-span-2">
        <div className="flex items-center gap-2 mb-3 pb-2 border-b border-wine-200">
          <span className="material-symbols-outlined text-[22px] text-wine" aria-hidden="true">warning</span>
          <h2 id="bizus-periop-avisar" className="text-h3 text-wine">Avisar a Ortopedia (sinais de alerta)</h2>
        </div>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 text-sm font-medium text-navy">
          {AVISAR_ORTOPEDIA.map(a => (
            <li key={a} className="flex items-start gap-2.5"><PontoAlerta />{a}</li>
          ))}
        </ul>
      </section>
    </div>

    <Referencias itens={REFERENCIAS_PERIOP} rotulo="Referências bibliográficas" />
  </div>
);
