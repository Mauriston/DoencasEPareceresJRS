import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  GRUPOS_LEGISLACAO, GRUPO_PADRAO_LEGISLACAO, grupoDaLegislacao, temTextoDaLegislacao, carregarTextoDaLegislacao,
  renderizarLegislacaoComFiguras,
} from '../legislacao';
import { CAPAS_LEGISLACAO, CAPA_DGPM406, capaDaLegislacao } from '../legislacaoCapas';
import { urlImagem } from '../protocolosMarkdown';
import { NORMAS } from '../../scripts/legislacao/carga-normas';

const raiz = path.resolve(__dirname, '../..');
const pastaMd = path.join(raiz, 'content/legislacao');
const pastaPublic = path.join(raiz, 'public');

const NOVOS: Record<string, string> = {
  'dgpm-308-rev4': 'dgpm',
  'dgpm-401-rev4-mod3': 'dgpm',
  'portaria-gm-md-4569-2026': 'portarias',
  'res-cfm-2217-2018': 'cfm',
  'res-cfm-2473-2026': 'cfm',
  'matdoc': 'outras',
  'sgm-105-rev6': 'outras',
  'nordinavnatal-90-03': 'outras',
  'rdm': 'outras',
};
const SEM_CAPA = ['portaria-gm-md-4569-2026'];

const listar = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? listar(path.join(dir, e.name)) : [path.join(dir, e.name)]));

const md = (id: string) => fs.readFileSync(path.join(pastaMd, `${id}.md`), 'utf8');
const imagensDe = (texto: string) => [...texto.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)].map(m => m[1]);

describe('abas da Legislação', () => {
  it('são cinco, na ordem do plano', () => {
    expect(GRUPOS_LEGISLACAO.map(g => g.value)).toEqual(['dgpm', 'portarias', 'outras', 'leis', 'cfm']);
    expect(GRUPOS_LEGISLACAO.map(g => g.label)).toEqual(['DGPM', 'Portarias', 'Outras MB', 'Leis e Decretos', 'Res CFM']);
    expect(GRUPO_PADRAO_LEGISLACAO).toBe('dgpm');
  });

  it('classifica as 11 normas atuais e as 8 novas', () => {
    const atuais: Record<string, string> = {
      'lei-6880-1980': 'leis', 'lei-4375-1964': 'leis', 'lei-6782-1980': 'leis', 'lei-13954-2019': 'leis',
      'decreto-7003-2009': 'leis', 'mp-2215-2001': 'leis',
      'dgpm-310-rev5': 'dgpm',
      'res-cfm-1658-2002': 'cfm', 'res-cfm-2381-2024': 'cfm', 'res-cfm-2430-2025': 'cfm',
      'portaria-gm-md-3551-2021': 'portarias',
    };
    for (const [id, g] of Object.entries({ ...atuais, ...NOVOS })) expect(grupoDaLegislacao(id), id).toBe(g);
  });

  it('classifica pela identificação quando o id não ajuda', () => {
    expect(grupoDaLegislacao('x', 'Regulamento Disciplinar para a Marinha')).toBe('outras');
    expect(grupoDaLegislacao('x', 'LEI nº 1/2000')).toBe('leis');
  });
});

describe('normas novas: texto e capa', () => {
  for (const id of Object.keys(NOVOS)) {
    it(`${id} tem .md`, async () => {
      expect(fs.existsSync(path.join(pastaMd, `${id}.md`))).toBe(true);
      expect(temTextoDaLegislacao(id)).toBe(true);
      const t = await carregarTextoDaLegislacao(id);
      expect(t && t.length > 200).toBe(true);
    });

    it(`${id} ${SEM_CAPA.includes(id) ? 'não tem' : 'tem'} capa`, () => {
      const capa = capaDaLegislacao(id);
      if (SEM_CAPA.includes(id)) { expect(capa).toBeNull(); return; }
      expect(capa).not.toBeNull();
      expect(capa!.alt.length).toBeGreaterThan(5);
      expect(capa!.largura).toBeGreaterThan(0);
      expect(capa!.altura).toBeGreaterThan(0);
    });
  }

  it('o .md não traz âncoras internas nem HTML solto, e tem um único "# título"', () => {
    for (const id of Object.keys(NOVOS)) {
      const t = md(id);
      expect(t, id).not.toMatch(/\]\(#(?!\/)/);
      expect(t, id).not.toMatch(/<a id=/);
      const h1 = t.split('\n').filter(l => /^# [^#]/.test(l));
      expect(h1.length, id).toBe(1);
    }
  });
});

describe('arquivos de imagem', () => {
  it('capas existem em public/ e todo arquivo de public/legislacao/capas é citado', () => {
    const citados = new Set<string>();
    for (const capa of [...Object.values(CAPAS_LEGISLACAO), CAPA_DGPM406]) {
      expect(fs.existsSync(path.join(pastaPublic, capa.src)), capa.src).toBe(true);
      citados.add(path.join(pastaPublic, capa.src));
    }
    const dasCapas = listar(path.join(pastaPublic, 'legislacao/capas'));
    for (const f of dasCapas) expect(citados.has(f), f).toBe(true);
  });

  it('toda imagem citada nos .md existe e nenhuma sobra em public/legislacao', () => {
    const citadas = new Set<string>();
    for (const f of fs.readdirSync(pastaMd).filter(n => n.endsWith('.md'))) {
      for (const href of imagensDe(fs.readFileSync(path.join(pastaMd, f), 'utf8'))) {
        const abs = path.join(pastaPublic, href);
        expect(fs.existsSync(abs), `${f}: ${href}`).toBe(true);
        citadas.add(abs);
      }
    }
    for (const capa of Object.values(CAPAS_LEGISLACAO)) citadas.add(path.join(pastaPublic, capa.src));
    const sobras = listar(path.join(pastaPublic, 'legislacao')).filter(f => !citadas.has(f));
    expect(sobras).toEqual([]);
  });
});

describe('carga das normas (scripts/legislacao/carga-normas.ts)', () => {
  it('os ids da carga são os ids dos .md novos', () => {
    expect(NORMAS.map(n => n.id).sort()).toEqual(Object.keys(NOVOS).sort());
    for (const n of NORMAS) expect(fs.existsSync(path.join(pastaMd, `${n.id}.md`)), n.id).toBe(true);
  });

  it('cada norma classifica na aba esperada pela identificação do cadastro', () => {
    for (const n of NORMAS) expect(grupoDaLegislacao(n.id, n.legislacao), n.id).toBe(NOVOS[n.id]);
  });
});

describe('figuras no Markdown da Legislação', () => {
  it('opt-in: imagem vira figura ampliável com a URL resolvida pela base', () => {
    const html = renderizarLegislacaoComFiguras('![Modelo de ofício](legislacao/matdoc/01-oficio.webp)');
    expect(html).toContain('<figure class="md-figura">');
    expect(html).toContain(`data-ampliar="${urlImagem('legislacao/matdoc/01-oficio.webp')}"`);
    expect(html).toContain('<figcaption>Modelo de ofício</figcaption>');
    expect(html).toContain('loading="lazy"');
  });

  it('o restante do HTML é o do marked padrão', () => {
    const md = '## Título\n\n1. um\n2. dois\n\n| a | b |\n|---|---|\n| 1 | 2 |\n';
    expect(renderizarLegislacaoComFiguras(md)).toBe(renderizarLegislacaoComFiguras(md));
    expect(renderizarLegislacaoComFiguras(md)).toContain('<h2>Título</h2>');
    expect(renderizarLegislacaoComFiguras(md)).toContain('<table>');
  });
});

describe('referências clicáveis da NORDINAVNATAL nº 90-03', () => {
  it('Lei 6.880, Lei 13.954 e DGPM-406 apontam para itens existentes da Normas e Legislação', async () => {
    const md = (await carregarTextoDaLegislacao('nordinavnatal-90-03'))!;
    const html = renderizarLegislacaoComFiguras(md);
    const hrefs = [...html.matchAll(/href="(#\/normas\/legislacao\?[^"]+)"/g)].map(m => m[1].replace(/&amp;/g, '&'));
    expect(hrefs).toEqual([
      '#/normas/legislacao?grupo=leis&doc=lei-6880-1980',
      '#/normas/legislacao?grupo=leis&doc=lei-13954-2019',
      '#/normas/legislacao?grupo=dgpm&doc=dgpm-406',
    ]);
    for (const h of hrefs) {
      const doc = new URLSearchParams(h.split('?')[1]).get('doc')!;
      expect(doc === 'dgpm-406' || fs.existsSync(path.join(pastaMd, `${doc}.md`)), doc).toBe(true);
    }
  });
});

// ─── Normas em capítulos ─────────────────────────────────────────────────────
import { dividirEmCapitulos, titulosDoMarkdown, paginaDoTitulo, ID_INTRODUCAO, idsComTextoDaLegislacao, semTituloInicial } from '../legislacao';

const EM_CAPITULOS = ['dgpm-308-rev4', 'dgpm-310-rev5', 'dgpm-401-rev4-mod3', 'lei-4375-1964', 'lei-6880-1980', 'matdoc', 'mp-2215-2001', 'nordinavnatal-90-03', 'rdm', 'res-cfm-2217-2018', 'res-cfm-2430-2025', 'sgm-105-rev6'];
const ROLAGEM_UNICA = ['decreto-7003-2009', 'lei-13954-2019', 'lei-6782-1980', 'portaria-gm-md-4569-2026', 'res-cfm-1658-2002', 'res-cfm-2381-2024', 'res-cfm-2473-2026'];
const texto = (id: string) => semTituloInicial(md(id));

describe('dividirEmCapitulos', () => {
  it('cobre todas as normas: em capítulos (≥3 `##` que não são artigos) ou rolagem única', () => {
    const ids = fs.readdirSync(pastaMd).map(f => f.replace(/\.md$/, ''));
    expect([...EM_CAPITULOS, ...ROLAGEM_UNICA].sort()).toEqual(ids.sort());
  });
  it.each(ROLAGEM_UNICA)('%s: null (rolagem única)', id => {
    expect(dividirEmCapitulos(texto(id))).toBeNull();
  });
  it('a Portaria 3.551/2021 (texto composto) fica em rolagem única ou tem ids coerentes', async () => {
    const t = (await carregarTextoDaLegislacao('portaria-gm-md-3551-2021'))!;
    const n = dividirEmCapitulos(t);
    if (n) expect(n.capitulos.map(c => c.id)).toEqual(titulosDoMarkdown(t).filter(x => x.nivel === 2).map(x => x.id));
  });
  it.each(EM_CAPITULOS)('%s: ids iguais aos globais, soma = documento, itens h3+ corretos', id => {
    const t = texto(id);
    const n = dividirEmCapitulos(t)!;
    expect(n).not.toBeNull();
    const globais = titulosDoMarkdown(t);
    // soma dos pedaços = documento
    expect(((n.introducao?.markdown ?? '') + n.capitulos.map(c => c.markdown).join('')).trim()).toBe(t.trim());
    // ids dos capítulos = ids dos `##`; offset aponta o próprio título; itens = h3+ até o próximo capítulo
    n.capitulos.forEach((c, i) => {
      expect(globais[c.offsetTitulos].id).toBe(c.id);
      expect(globais[c.offsetTitulos].nivel).toBe(2);
      const fim = i + 1 < n.capitulos.length ? n.capitulos[i + 1].offsetTitulos : globais.length;
      expect(c.itens).toEqual(globais.slice(c.offsetTitulos + 1, fim));
      expect(c.itens.every(x => x.nivel >= 3)).toBe(true);
      // títulos lidos do pedaço isolado, com o offset, dão os mesmos ids
      expect(titulosDoMarkdown(c.markdown).map(x => x.texto)).toEqual(globais.slice(c.offsetTitulos, fim).map(x => x.texto));
    });
    expect(n.capitulos.map(c => c.id)).toEqual(globais.filter(x => x.nivel === 2).map(x => x.id));
    expect(new Set(globais.map(x => x.id)).size).toBe(globais.length);
  });
  it('resolve ?t= para o capítulo que contém o título (e para o texto inicial)', () => {
    const t = texto('dgpm-310-rev5');
    const n = dividirEmCapitulos(t)!;
    expect(n.introducao).not.toBeNull();
    for (const c of n.capitulos) {
      expect(paginaDoTitulo(n, c.id)).toBe(c.id);
      for (const it of c.itens) expect(paginaDoTitulo(n, it.id)).toBe(c.id);
    }
    for (const it of n.introducao!.itens) expect(paginaDoTitulo(n, it.id)).toBe(ID_INTRODUCAO);
    expect(paginaDoTitulo(n, 'nao-existe')).toBeNull();
  });
  it('as normas com texto convertido são todas cobertas pelas listas', () => {
    expect(idsComTextoDaLegislacao().filter(i => !EM_CAPITULOS.includes(i) && !ROLAGEM_UNICA.includes(i))).toEqual(['portaria-gm-md-3551-2021']);
  });
});
