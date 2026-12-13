// Ficheiro: components/shell/GlobalSearch.tsx
// Busca global (desktop: campo na topbar; celular: campo "Ir para…" no topo do menu, auditoria v3.2/1.1): páginas que o perfil pode acessar (a mesma matriz de
// permissões do menu), doenças/diagnósticos de Doenças de Lei, seções da Portaria GM-MD
// 3.551/2021, as normas e capítulos da Legislação, as seções e protocolos dos Protocolos Clínicos do HNRe e os documentos da
// Ordem Interna e POP — cada bloco só entra para quem pode acessar a página correspondente.
// Combobox acessível: setas, Enter e Esc; atalho "/" ou Ctrl+K foca o campo.
import React, { useContext, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { NavContext } from '../../context/NavContext';
import { getNavCategories } from '../../config/navigation';
import { canAccessPage } from '../../config/permissions';
import { doencaPath, pathForView, PORTARIA_3551_LEGISLACAO, protocoloPath } from '../../config/routes';
import { useIsDesktop } from '../../hooks/useIsDesktop';
import { DISEASES } from '../../constants';
import { DOENCAS_PORTARIA, portariaPathSecao } from '../../utils/portaria';
// Só os rótulos dos protocolos (components/protocolos/indice.ts); o texto, bem maior, fica no
// catálogo que só a página importa.
import { SECOES_INDICE } from '../protocolos/indice';
// Idem para a Ordem Interna e POP: índice LEVE (só metadados); o markdown dos documentos fica
// em components/ordemInterna/catalogo.ts, carregado só pela própria página.
import { DOCUMENTOS_OI, docPath } from '../ordemInterna/indice';

// Legislação: índice LEVE gerado dos .md (utils/legislacaoIndice.generated.ts) — normas e capítulos.
import { buscar, entradasLegislacao, type ResultadoBusca as Resultado } from '../../utils/buscaLegislacao';

interface GlobalSearchProps {
  className?: string;
  /** `topbar` (desktop) ou `menu` (celular, dentro do drawer: campo cheio, resultados na própria coluna). */
  variante?: 'topbar' | 'menu';
  /** Chamado depois de escolher um resultado (o drawer se fecha). */
  aoEscolher?: () => void;
}

export const GlobalSearch: React.FC<GlobalSearchProps> = ({ className = '', variante = 'topbar', aoEscolher }) => {
  const noMenu = variante === 'menu';
  const nav = useContext(NavContext);
  const navigate = useNavigate();
  const isDesktop = useIsDesktop();
  const [consulta, setConsulta] = useState('');
  const [aberto, setAberto] = useState(false);
  const [ativo, setAtivo] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const raizRef = useRef<HTMLDivElement>(null);

  // Sem useMemo de propósito: a matriz de permissões (canAccessPage) é lida de um cache que o
  // Firestore atualiza depois do 1º render; memoizar congelava o índice com permissões antigas.
  const montarIndice = (): Resultado[] => {
    const paginas = getNavCategories(nav?.authUser?.perfil, nav?.periciaMenorVigentes || 0, isDesktop)
      .flatMap(cat => cat.subitems.map(s => ({
        id: `p-${s.id}`, rotulo: s.label, contexto: cat.label === s.label ? 'Página' : cat.label, icone: s.icon, to: pathForView(s.id),
      })));
    // Doenças de Lei só entram na busca para quem pode acessar a página (mesma matriz de permissões do menu).
    const perfil = nav?.authUser?.perfil;
    const doencas = !canAccessPage('guide', perfil) ? [] : DISEASES.flatMap(d => [
      { id: `d-${d.id}`, rotulo: d.name, contexto: 'Doenças de Lei', icone: 'medical_information', to: doencaPath(d.id) },
      ...(d.diagnoses.length > 1 ? d.diagnoses.map((g, i) => ({
        id: `g-${d.id}-${i}`, rotulo: g.name, contexto: `em ${d.name}`, icone: 'diagnosis', to: doencaPath(d.id, i),
      })) : []),
    ]);
    // Seções da Portaria GM-MD nº 3.551/2021 (uma por doença) — abrem a Portaria já na seção (?secao=…).
    // A Portaria é item da Legislação (aba Portarias): mesma permissão da página 'laws'.
    const portaria = !canAccessPage('laws', perfil) ? [] : DOENCAS_PORTARIA.map(d => ({
      id: `pt-${d.secao}`, rotulo: d.nome, contexto: 'Portaria GM-MD 3.551', icone: 'article', to: portariaPathSecao(PORTARIA_3551_LEGISLACAO, d.secao),
    }));
    // Protocolos Clínicos do HNRe: cada protocolo abre direto (?p=…) e leva o nome da seção no
    // contexto, de modo que buscar pela seção ("cardiologia") traga os protocolos dela.
    const protocolos = !canAccessPage('protocolos', perfil) ? [] : SECOES_INDICE.flatMap(s => [
      { id: `ps-${s.romano}`, rotulo: s.nome, contexto: `Protocolos Clínicos · seção ${s.romano}`, icone: 'clinical_notes', to: protocoloPath(s.protocolos[0].id) },
      ...s.protocolos.map(p => ({
        id: `pc-${p.id}`, rotulo: p.rotulo, contexto: `Protocolos Clínicos · ${s.nome}`, icone: 'clinical_notes', to: protocoloPath(p.id),
      })),
    ]);
    // Ordem Interna da JRS/HNRe e POP JRS/HNRe — abrem a página já no documento (?doc=…).
    const ordemInterna = !canAccessPage('ordem-interna', perfil) ? [] : DOCUMENTOS_OI.map(d => ({
      id: `oi-${d.id}`, rotulo: d.titulo, contexto: d.subtitulo, icone: d.icone,
      to: docPath(pathForView('ordem-interna'), d.id),
    }));
    return [...paginas, ...doencas, ...portaria, ...protocolos, ...ordemInterna, ...entradasLegislacao(perfil)];
  };

  // Ordena por relevância (casa pelo rótulo antes de casar só pelo contexto) e limita a LIMITE_RESULTADOS.
  const resultados = buscar(montarIndice(), consulta);

  useEffect(() => { setAtivo(0); }, [consulta]);

  useEffect(() => {
    const aoTecla = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement;
      const digitando = /^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName) || alvo.isContentEditable;
      if ((e.key === '/' && !digitando) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
        if (noMenu) return; // o atalho é do campo da topbar (desktop)
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', aoTecla);
    return () => window.removeEventListener('keydown', aoTecla);
  }, []);

  useEffect(() => {
    if (!aberto) return;
    const aoClicarFora = (e: MouseEvent) => { if (!raizRef.current?.contains(e.target as Node)) setAberto(false); };
    document.addEventListener('mousedown', aoClicarFora);
    return () => document.removeEventListener('mousedown', aoClicarFora);
  }, [aberto]);

  const escolher = (r: Resultado) => {
    navigate(r.to);
    setConsulta('');
    setAberto(false);
    inputRef.current?.blur();
    aoEscolher?.();
  };

  const aoTecla = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setAberto(true); setAtivo(i => Math.min(i + 1, Math.max(resultados.length - 1, 0))); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAtivo(i => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter' && resultados[ativo]) { e.preventDefault(); escolher(resultados[ativo]); }
    else if (e.key === 'Escape') { setAberto(false); setConsulta(''); inputRef.current?.blur(); }
  };

  const mostrarLista = aberto && consulta.trim().length > 0;

  const rotulo = noMenu ? 'Ir para…' : 'Buscar páginas e doenças';
  return (
    <div ref={raizRef} className={`relative ${noMenu ? 'md:hidden' : 'hidden md:block'} ${className}`}>
      <div className="relative w-full">
        <span className={`material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[20px] pointer-events-none ${noMenu ? 'text-white/70' : 'text-ink-3'}`} aria-hidden="true">search</span>
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-expanded={mostrarLista}
          aria-controls={`busca-global-lista${noMenu ? '-menu' : ''}`}
          aria-autocomplete="list"
          aria-activedescendant={mostrarLista && resultados[ativo] ? `busca-${noMenu ? 'm-' : ''}${resultados[ativo].id}` : undefined}
          aria-label={rotulo}
          placeholder={noMenu ? 'Ir para…' : 'Buscar páginas e doenças…  ( / )'}
          value={consulta}
          onChange={e => { setConsulta(e.target.value); setAberto(true); }}
          onFocus={() => setAberto(true)}
          onKeyDown={aoTecla}
          autoComplete="off"
          className={`w-full min-h-[44px] md:min-h-[40px] pl-10 pr-3 rounded-lg border text-base md:text-sm focus:outline-none [&::-webkit-search-cancel-button]:hidden ${noMenu
            ? 'border-white/20 bg-white/10 text-white placeholder:text-white/70 focus:bg-white/15 focus:border-gold'
            : 'border-line bg-thead text-ink placeholder:text-ink-3 focus:bg-white focus:border-navy'}`}
        />
      </div>

      {mostrarLista && (
        <ul
          id={`busca-global-lista${noMenu ? '-menu' : ''}`}
          role="listbox"
          className={`${noMenu ? 'mt-2 max-h-[50vh]' : 'absolute left-0 right-0 top-11 max-h-[70vh] shadow-lg'} bg-white border border-line rounded-xl py-1.5 overflow-y-auto z-dropdown`}
        >
          {resultados.length === 0 ? (
            <li className="px-4 py-3 text-sm text-ink-3">Nada encontrado para “{consulta}”.</li>
          ) : resultados.map((r, i) => (
            <li key={r.id} id={`busca-${noMenu ? 'm-' : ''}${r.id}`} role="option" aria-selected={i === ativo}>
              <button
                type="button"
                onMouseDown={e => e.preventDefault()}
                onClick={() => escolher(r)}
                onMouseEnter={() => setAtivo(i)}
                className={`w-full text-left px-4 min-h-[44px] py-2 flex items-center gap-3 ${i === ativo ? 'bg-thead' : ''}`}
              >
                <span className="material-symbols-outlined text-[20px] text-navy shrink-0" aria-hidden="true">{r.icone}</span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-navy line-clamp-2">{r.rotulo}</span>
                  <span className="block text-xs text-ink-3 truncate">{r.contexto}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
