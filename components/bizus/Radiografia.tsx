// Ficheiro: components/bizus/Radiografia.tsx
// Subpágina "Radiografia Ortopédica" (avaliação na emergência): regra fundamental, princípios,
// incidências por região — cada linha abre as radiografias de exemplo — e sinais de alerta.
import React, { useState } from 'react';
import { Card } from '../ui/Card';
import { IconButton } from '../ui/IconButton';
import { TextLink } from '../ui/TextLink';
import {
  ALERTAS_RADIOGRAFIA, CONTATOS_ORTOPEDIA, ERRO_DIAGNOSTICO, INCIDENCIAS, PRINCIPIOS_RADIOGRAFIA, REFERENCIAS_RADIOGRAFIA,
} from './dados';
import { DialogoImagens, PontoAlerta, Referencias, TituloSecao } from './partes';

type Aberto = { titulo: string; texto: string; imagens: string[]; legenda?: string } | null;

export const Radiografia: React.FC = () => {
  const [aberto, setAberto] = useState<Aberto>(null);

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      {/* Regra fundamental */}
      <section aria-labelledby="bizus-regra" className="bg-wine-50 border border-wine-200 rounded-xl p-4 md:p-5 text-center">
        <h2 id="bizus-regra" className="text-xs font-bold tracking-label uppercase text-wine mb-1">Regra fundamental</h2>
        <div className="flex items-center justify-center gap-1">
          <p className="text-h3 text-navy">Mínimo de 2 incidências ortogonais</p>
          <IconButton
            icon="photo_library" variant="ghost"
            label="Ver exemplo de erro diagnóstico"
            onClick={() => setAberto({ titulo: ERRO_DIAGNOSTICO.titulo, texto: ERRO_DIAGNOSTICO.texto, imagens: ERRO_DIAGNOSTICO.imagens })}
          />
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6 items-start">
        <div className="flex flex-col gap-4 md:gap-6">
          {/* Princípios */}
          <Card as="section" aria-label="Princípios gerais">
            <TituloSecao icone="fact_check">Princípios gerais</TituloSecao>
            <ol className="flex flex-col gap-2.5 text-sm text-ink">
              {PRINCIPIOS_RADIOGRAFIA.map((p, i) => (
                <li key={p.titulo} className="flex items-start gap-2.5">
                  <span className="material-symbols-outlined text-[20px] text-green shrink-0" aria-hidden="true">check_circle</span>
                  <span><strong className="font-bold text-navy">{i + 1}. {p.titulo}:</strong> {p.texto}</span>
                </li>
              ))}
            </ol>
            <div className="mt-3 pt-3 border-t border-line flex items-start gap-2.5 text-sm">
              <span className="material-symbols-outlined text-[20px] text-navy shrink-0" aria-hidden="true">help</span>
              <div className="min-w-0">
                <p className="font-bold text-navy">Dúvidas: faça contato com os ortopedistas de bordo</p>
                <ul className="mt-1 flex flex-col gap-1">
                  {CONTATOS_ORTOPEDIA.map(c => (
                    <li key={c.whatsapp}><TextLink href={c.whatsapp}>{c.nome} (WhatsApp)</TextLink></li>
                  ))}
                </ul>
              </div>
            </div>
          </Card>

          {/* Sinais de alerta */}
          <section aria-labelledby="bizus-alerta" className="bg-wine-50 border border-wine-200 rounded-xl p-4 md:p-5">
            <div className="flex items-center gap-2 mb-3">
              <span className="material-symbols-outlined text-[22px] text-wine" aria-hidden="true">warning</span>
              <h2 id="bizus-alerta" className="text-h3 text-wine">Sinais de alerta</h2>
            </div>
            <ul className="flex flex-col gap-2 text-sm text-navy">
              {ALERTAS_RADIOGRAFIA.map(a => (
                <li key={a.texto} className="flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-[20px] text-wine shrink-0" aria-hidden="true">{a.icone}</span>
                  {a.texto}
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* Incidências por região */}
        <Card as="section" aria-label="Incidências radiográficas" padding="none">
          <div className="px-4 md:px-5 pt-4 md:pt-5">
            <TituloSecao icone="radiology">Incidências radiográficas</TituloSecao>
          </div>
          <ul>
            {INCIDENCIAS.map(inc => (
              <li key={inc.id} className="flex items-center justify-between gap-3 pl-4 md:pl-5 pr-2 py-1.5 border-t border-line first:border-t-0">
                <p className="text-sm text-ink min-w-0 py-1.5">
                  <strong className="font-bold text-navy uppercase">{inc.regiao}:</strong> {inc.incidencias}
                </p>
                <IconButton
                  icon="photo_library" variant="ghost"
                  label={`Ver radiografias: ${inc.regiao}`}
                  onClick={() => setAberto({ titulo: inc.regiao.toUpperCase(), texto: inc.procurar, imagens: inc.imagens, legenda: inc.legenda })}
                />
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Referencias itens={REFERENCIAS_RADIOGRAFIA} />
      {aberto && <DialogoImagens {...aberto} onClose={() => setAberto(null)} />}
    </div>
  );
};
