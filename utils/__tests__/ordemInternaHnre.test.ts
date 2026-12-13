import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DOCUMENTOS, documentoPorId } from '../../components/ordemInterna/catalogo';
import { DOCUMENTOS_OI, docPath } from '../../components/ordemInterna/indice';
import { idSecao, renderizarOrdemInterna, resolverAncora, resolverRota, resolverStorage, secoesDoMarkdown } from '../ordemInternaMarkdown';
import { DGPM_406_LEGISLACAO, pathForView } from '../../config/routes';
import { REGIMENTO_INTERNO_PDF_PATH } from '../../services/firebaseStorageNormas';

const RAIZ = path.resolve(__dirname, '..', '..');
const PASTA_IMAGENS = path.join(RAIZ, 'public', 'ordem-interna');

describe('catálogo da Ordem Interna e POP (components/ordemInterna/)', () => {
  it('tem os 4 documentos do pedido, na ordem, com id estável', () => {
    expect(DOCUMENTOS.map(d => d.id)).toEqual(['ordem-interna', 'pop-1-2026', 'pop-2-2026', 'pop-3-2026']);
    expect(DOCUMENTOS.map(d => d.titulo)).toEqual([
      'Ordem Interna JRS/HNRe',
      'POP JRS/HNRe 1/2026',
      'POP JRS/HNRe 2/2026',
      'POP JRS/HNRe 3/2026',
    ]);
    // Os subtítulos são os que aparecem nos cards do índice.
    expect(DOCUMENTOS.map(d => d.subtitulo)).toEqual([
      'Normas para o funcionamento da Junta Regular de Saúde',
      'Confecção de MSG de Concursos',
      'Tramitação de AO',
      'Atestados de Militares de Bordo',
    ]);
  });

  it('o índice leve (usado pela busca global) e o catálogo descrevem os mesmos documentos', () => {
    expect(DOCUMENTOS_OI.map(d => d.id)).toEqual(DOCUMENTOS.map(d => d.id));
    expect(new Set(DOCUMENTOS.map(d => d.id)).size).toBe(DOCUMENTOS.length);
    expect(docPath('/normas/ordem-interna', 'pop-2-2026')).toBe('/normas/ordem-interna?doc=pop-2-2026');
  });

  it('todo documento traz o texto transcrito do PDF, com o próprio H1', () => {
    for (const d of DOCUMENTOS) {
      expect(d.markdown.length, `documento ${d.id}`).toBeGreaterThan(5000);
      expect(d.markdown.startsWith('# '), `documento ${d.id}`).toBe(true);
      expect(d.markdown, `documento ${d.id}`).not.toContain('<mark>');
      expect(d.markdown, `documento ${d.id}`).toContain('MARINHA DO BRASIL');
    }
  });

  it('cada documento aponta para o PDF assinado no prefixo ordem-interna/ do Storage', () => {
    for (const d of DOCUMENTOS) {
      expect(d.pdf, `documento ${d.id}`).toMatch(/^ordem-interna\/[a-z0-9-]+\.pdf$/);
    }
    expect(new Set(DOCUMENTOS.map(d => d.pdf)).size).toBe(DOCUMENTOS.length);
  });

  it('documentoPorId abre o índice (undefined) quando não há id ou ele não existe', () => {
    expect(documentoPorId('pop-3-2026')!.titulo).toBe('POP JRS/HNRe 3/2026');
    expect(documentoPorId('nao-existe')).toBeUndefined();
    expect(documentoPorId(null)).toBeUndefined();
    expect(documentoPorId('')).toBeUndefined();
  });

  it('as imagens citadas no texto estão em public/ordem-interna/ e nenhuma sobra na pasta', () => {
    const citadas = new Set<string>();
    for (const d of DOCUMENTOS) {
      for (const [, arquivo] of d.markdown.matchAll(/\]\(ordem-interna\/([^)]+)\)/g)) {
        citadas.add(arquivo);
        expect(fs.existsSync(path.join(PASTA_IMAGENS, arquivo)), `${d.id}: ${arquivo}`).toBe(true);
      }
    }
    // 5 fluxogramas dos anexos da OI + 1 de cada POP + as 5 capturas do corpo do POP 1.
    expect(citadas.size).toBe(13);
    expect(fs.readdirSync(PASTA_IMAGENS).filter(f => !citadas.has(f))).toEqual([]);
  });

  it('toda imagem tem texto alternativo descritivo', () => {
    for (const d of DOCUMENTOS) {
      const alts = [...d.markdown.matchAll(/!\[([^\]]*)\]\(ordem-interna\//g)].map(m => m[1].trim());
      expect(alts.length, `documento ${d.id}`).toBeGreaterThan(0);
      for (const alt of alts) expect(alt.length, `${d.id}: imagem sem alt`).toBeGreaterThan(20);
    }
  });

  it('a OI traz os 5 anexos com fluxograma e cada POP traz o seu', () => {
    const oi = DOCUMENTOS[0];
    for (const letra of ['A', 'B', 'C', 'D', 'E']) {
      expect(oi.markdown, `anexo ${letra}`).toContain(`## ANEXO ${letra} —`);
    }
    for (const d of DOCUMENTOS.slice(1)) {
      expect(d.secoes.at(-1)!.titulo, `documento ${d.id}`).toMatch(/^ANEXO —/);
    }
  });
});

describe('renderização da Ordem Interna e dos POP (utils/ordemInternaMarkdown.ts)', () => {
  it('idSecao gera uma âncora estável, sem acentos', () => {
    expect(idSecao('5. ATRIBUIÇÕES')).toBe('sec-5-atribuicoes');
    expect(idSecao('ANEXO A — FLUXOGRAMA DE INSPEÇÕES DE SAÚDE DA JRS')).toBe('sec-anexo-a-fluxograma-de-inspecoes-de-saude-da-jrs');
  });

  it('secoesDoMarkdown lista os títulos de nível 2, com rótulo em caixa de frase', () => {
    const secoes = secoesDoMarkdown('# Título\n\n## 1. PROPÓSITO\n\ntexto\n\n## ANEXO A — FLUXOGRAMA\n');
    expect(secoes).toEqual([
      { id: 'sec-1-proposito', titulo: '1. PROPÓSITO', rotulo: 'Propósito' },
      { id: 'sec-anexo-a-fluxograma', titulo: 'ANEXO A — FLUXOGRAMA', rotulo: 'Anexo A — fluxograma' },
    ]);
  });

  it('o rótulo do índice preserva as siglas e a letra do anexo', () => {
    const oi = DOCUMENTOS[0].secoes.map(s => s.rotulo);
    expect(oi).toContain('Anexo A — fluxograma de inspeções de saúde da JRS');
    expect(oi).toContain('Anexo E — fluxograma de cancelamento de IS por não comparecimento');
    expect(oi).toContain('Responsável pela carga');
    expect(DOCUMENTOS[1].secoes.map(s => s.rotulo)).toContain('Estrutura da planilha de registro e acompanhamento');
    expect(DOCUMENTOS[2].secoes.map(s => s.rotulo)).toContain('Modelos para utilização');
  });

  it('cada seção do índice lateral tem âncora própria no HTML do documento', () => {
    for (const d of DOCUMENTOS) {
      const html = renderizarOrdemInterna(d.markdown);
      expect(new Set(d.secoes.map(s => s.id)).size, `documento ${d.id}`).toBe(d.secoes.length);
      expect(d.secoes.length, `documento ${d.id}`).toBeGreaterThan(5);
      for (const s of d.secoes) expect(html, `${d.id}: âncora de ${s.titulo}`).toContain(`<h2 id="${s.id}">`);
    }
  });

  it('as imagens viram <figure> com legenda e a URL resolvida a partir da base do app', () => {
    const html = renderizarOrdemInterna('![Legenda do fluxograma](ordem-interna/anexo-a-fluxograma-is-jrs.webp)');
    expect(html).toContain('<figure class="md-figura">');
    expect(html).toContain('src="/ordem-interna/anexo-a-fluxograma-is-jrs.webp"');
    expect(html).toContain('<figcaption>Legenda do fluxograma</figcaption>');
    expect(html).toContain('loading="lazy"');
  });

  it('a lista "A) …" vira alíneas por letra, com o marcador fora do corpo', () => {
    const html = renderizarOrdemInterna('- A) Regimento Interno do HNRe;\n- B) DGPM-406 (9ª Revisão).\n');
    expect(html).toContain('<ol class="md-alineas" type="A">');
    expect(html).toContain('<span class="md-alinea-marcador">A)</span>');
    expect(html).toContain('<span class="md-alinea-marcador">B)</span>');
    // O "A) " sai do corpo (fica só no marcador).
    expect(html).toContain('>Regimento Interno do HNRe;<');
    expect(html).not.toContain('>A) Regimento');
  });

  it('uma lista comum continua sendo <ul>', () => {
    const html = renderizarOrdemInterna('- primeiro item\n- segundo item\n');
    expect(html).toContain('<ul>');
    expect(html).not.toContain('md-alineas');
  });

  it('resolverAncora casa a chave curta do .md com o id completo da seção', () => {
    const secoes = secoesDoMarkdown(DOCUMENTOS[0].markdown);
    expect(resolverAncora('#anexo-a', secoes)).toBe('sec-anexo-a-fluxograma-de-inspecoes-de-saude-da-jrs');
    expect(resolverAncora('#anexo-e', secoes)).toBe(secoes.at(-1)!.id);
    expect(resolverAncora('#nao-existe', secoes)).toBeNull();
    expect(resolverAncora('https://exemplo.org', secoes)).toBeNull();
  });

  it('resolverRota converte "app:<página>" no caminho da rota', () => {
    expect(resolverRota('app:laws?grupo=dgpm&doc=dgpm-406')).toBe(DGPM_406_LEGISLACAO);
    expect(resolverRota('app:laws?doc=res-cfm-2430-2025&grupo=cfm'))
      .toBe(`${pathForView('laws')}?doc=res-cfm-2430-2025&grupo=cfm`);
    expect(resolverRota('app:pagina-que-nao-existe')).toBeNull();
    expect(resolverRota('#anexo-a')).toBeNull();
    expect(resolverRota('https://exemplo.org')).toBeNull();
  });

  it('resolverStorage aceita só um caminho de arquivo do Storage', () => {
    expect(resolverStorage(`storage:${REGIMENTO_INTERNO_PDF_PATH}`)).toBe(REGIMENTO_INTERNO_PDF_PATH);
    expect(resolverStorage('storage:')).toBeNull();
    expect(resolverStorage('storage:sem-pasta.pdf')).toBeNull();
    expect(resolverStorage('storage:pasta/../fora.pdf')).toBeNull();
    expect(resolverStorage('storage:pasta/arq uivo.pdf')).toBeNull();
    expect(resolverStorage('app:laws?grupo=dgpm&doc=dgpm-406')).toBeNull();
    expect(resolverStorage('#anexo-a')).toBeNull();
  });

  it('todo link interno do texto resolve para uma seção, uma rota do app ou um arquivo do Storage', () => {
    for (const d of DOCUMENTOS) {
      const secoes = secoesDoMarkdown(d.markdown);
      for (const [, href] of d.markdown.matchAll(/\]\((#[^)]+|app:[^)]+|storage:[^)]+)\)/g)) {
        const alvo = href.startsWith('#')
          ? resolverAncora(href, secoes)
          : href.startsWith('storage:') ? resolverStorage(href) : resolverRota(href);
        expect(alvo, `${d.id}: link ${href}`).not.toBeNull();
      }
    }
  });

  it('a referência A da Ordem Interna abre o Regimento Interno guardado no Storage', () => {
    const html = renderizarOrdemInterna(DOCUMENTOS[0].markdown);
    expect(html).toContain(`<button type="button" class="md-ancora md-arquivo" data-storage="${REGIMENTO_INTERNO_PDF_PATH}">Regimento Interno do HNRe</button>`);
  });

  it('a Ordem Interna lista os 5 anexos como links para as próprias seções', () => {
    const html = renderizarOrdemInterna(DOCUMENTOS[0].markdown);
    for (const letra of ['a', 'b', 'c', 'd', 'e']) {
      expect(html, `anexo ${letra}`).toContain(`<button type="button" class="md-ancora" data-secao="sec-anexo-${letra}-`);
    }
  });

  it('as referências levam à DGPM-406 (OI e os 3 POP) e à Resolução CFM 2.430 na Legislação', () => {
    const rotaDgpm = `data-rota="${DGPM_406_LEGISLACAO.replace('&', '&amp;')}"`;
    for (const d of DOCUMENTOS) {
      expect(renderizarOrdemInterna(d.markdown), `documento ${d.id}`).toContain(rotaDgpm);
    }
    expect(renderizarOrdemInterna(DOCUMENTOS[0].markdown))
      .toContain(`data-rota="${pathForView('laws')}?doc=res-cfm-2430-2025&amp;grupo=cfm"`);
  });

  it('as imagens ficam dentro do botão que abre o modal de ampliação', () => {
    const html = renderizarOrdemInterna('![Legenda do fluxograma](ordem-interna/anexo-a-fluxograma-is-jrs.webp)');
    expect(html).toContain('class="md-figura-zoom"');
    expect(html).toContain('data-ampliar="/ordem-interna/anexo-a-fluxograma-is-jrs.webp"');
    expect(html).toContain('data-legenda="Legenda do fluxograma"');
    expect(html).toContain('aria-label="Ampliar a imagem: Legenda do fluxograma"');
  });

  it('as tabelas ficam num contêiner com rolagem lateral (celular)', () => {
    const html = renderizarOrdemInterna('| a | b |\n|---|---|\n| 1 | 2 |\n');
    expect(html).toContain('class="md-tabela"');
    expect(html).toContain('<th scope="col">a</th>');
  });
});
