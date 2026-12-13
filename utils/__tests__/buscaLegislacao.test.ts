import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
vi.mock('../../services/firestorePermissions', () => ({ salvarPermissoesRemoto: vi.fn() }));
import { buscar, entradasDgpm406, entradasDoIndice, entradasLegislacao, legislacaoPath, type ResultadoBusca } from '../buscaLegislacao';
import { gerarIndiceLegislacao, serializarIndice } from '../legislacaoIndiceGerador';
import { INDICE_LEGISLACAO } from '../legislacaoIndice.generated';
import { METADADOS_NORMAS } from '../legislacaoIndice';
import { DGPM_406_LEGISLACAO, PORTARIA_3551_LEGISLACAO } from '../../config/routes';

const pastaMd = path.resolve(__dirname, '../../content/legislacao');
const idsMd = fs.readdirSync(pastaMd).filter(f => f.endsWith('.md')).map(f => f.replace(/\.md$/, '')).sort();
const lerMds = () => Object.fromEntries(idsMd.map(id => [id, fs.readFileSync(path.join(pastaMd, `${id}.md`), 'utf8')]));

describe('índice da Legislação gerado', () => {
  it('está em sincronia com os .md (rode: npx vite-node scripts/legislacao/gerar-indice.ts)', () => {
    const esperado = serializarIndice(gerarIndiceLegislacao(lerMds()));
    const atual = fs.readFileSync(path.resolve(__dirname, '../legislacaoIndice.generated.ts'), 'utf8');
    expect(atual).toBe(esperado);
  });
  it('todo .md tem metadados e todo metadado tem .md (a 3.551 usa o texto da Portaria)', () => {
    for (const id of idsMd) expect(METADADOS_NORMAS[id], `metadados de ${id}`).toBeDefined();
    const semMd = Object.keys(METADADOS_NORMAS).filter(id => !idsMd.includes(id));
    expect(semMd).toEqual(['portaria-gm-md-3551-2021']);
  });
  it('cada norma tem rótulo, título e grupo; os capítulos têm id e texto', () => {
    expect(INDICE_LEGISLACAO.map(n => n.id)).toEqual([...new Set([...idsMd, 'portaria-gm-md-3551-2021'])].sort());
    for (const n of INDICE_LEGISLACAO) {
      expect(n.legislacao && n.titulo && n.grupo).toBeTruthy();
      for (const c of n.capitulos) expect(c.id && c.texto).toBeTruthy();
    }
  });
  it('classifica por aba', () => {
    const g = Object.fromEntries(INDICE_LEGISLACAO.map(n => [n.id, n.grupo]));
    expect(g).toMatchObject({
      'lei-6880-1980': 'leis', 'portaria-gm-md-3551-2021': 'portarias', 'portaria-gm-md-4569-2026': 'portarias',
      'dgpm-310-rev5': 'dgpm', 'res-cfm-2217-2018': 'cfm', matdoc: 'outras', rdm: 'outras', 'sgm-105-rev6': 'outras',  'nordinavnatal-90-03': 'outras',
    });
  });
});

describe('entradas da Legislação na busca', () => {
  it('URL: grupo, doc e, para capítulos, o id do título em ?t=', () => {
    expect(legislacaoPath('outras', 'matdoc')).toBe('/normas/legislacao?grupo=outras&doc=matdoc');
    expect(legislacaoPath('outras', 'matdoc', 'oficio')).toBe('/normas/legislacao?grupo=outras&doc=matdoc&t=oficio');
  });
  it('um item por norma (rótulo = legislacao) e um por capítulo (contexto = "<legislacao> · <aba>")', () => {
    const e = entradasDoIndice(INDICE_LEGISLACAO);
    const norma = e.find(r => r.id === 'lg-matdoc')!;
    expect(norma).toMatchObject({ rotulo: 'MaTDoc', icone: 'menu_book', to: '/normas/legislacao?grupo=outras&doc=matdoc' });
    expect(norma.contexto).toBe('Manual Técnico de Produção de Documentos da MB · Outras MB');
    const cap = INDICE_LEGISLACAO.find(n => n.id === 'matdoc')!.capitulos[0];
    expect(e.find(r => r.id === `lg-matdoc-${cap.id}`)).toMatchObject({
      rotulo: cap.texto, contexto: 'MaTDoc · Outras MB', to: `/normas/legislacao?grupo=outras&doc=matdoc&t=${cap.id}`,
    });
    // a 3.551 abre o leitor próprio, sem capítulos (as doenças têm entradas à parte)
    expect(e.find(r => r.id === 'lg-portaria-gm-md-3551-2021')!.to).toBe(PORTARIA_3551_LEGISLACAO);
    expect(e.filter(r => r.id.startsWith('lg-portaria-gm-md-3551-2021-'))).toEqual([]);
  });
  it('permissões: só quem acessa a página Legislação recebe as entradas', () => {
    expect(entradasLegislacao('admin').length).toBeGreaterThan(100);
    expect(entradasLegislacao('user_medicos').length).toBeGreaterThan(100);
    expect(entradasLegislacao('user_medicos_geral')).toEqual([]);
    expect(entradasLegislacao('perfil_desconhecido')).toEqual([]);
    expect(entradasLegislacao(undefined)).toEqual([]);
  });
});

describe('DGPM-406 na busca da Legislação', () => {
  it('a norma e cada capítulo/anexo levam à subpágina da aba DGPM, com ?cap=', () => {
    const e = entradasDgpm406();
    expect(e[0]).toMatchObject({ id: 'lg-dgpm-406', rotulo: 'DGPM-406 REV 9', icone: 'anchor', to: DGPM_406_LEGISLACAO });
    expect(e.find(r => r.id === 'lg-dgpm-406-c12')).toMatchObject({ to: `${DGPM_406_LEGISLACAO}&cap=12`, contexto: 'DGPM-406 REV 9 · DGPM' });
    expect(e.find(r => r.id === 'lg-dgpm-406-a10')!.to).toBe(`${DGPM_406_LEGISLACAO}&cap=a10`);
    expect(e.find(r => r.id === 'lg-dgpm-406-a10')!.rotulo).toBe('Anexo N — Padrões psicofísicos admissionais');
    expect(e).toHaveLength(1 + 18 + 19);
  });
  it('só quem acessa a Legislação recebe; "dgpm-406 exames" encontra o Anexo O', () => {
    expect(entradasLegislacao('admin').some(r => r.id === 'lg-dgpm-406')).toBe(true);
    expect(entradasLegislacao('user_medicos_geral')).toEqual([]);
    const r = buscar(entradasLegislacao('admin'), 'anexo o exames minimos', 5);
    expect(r.map(x => x.id)).toContain('lg-dgpm-406-a11');
  });
});

describe('busca: casamento e relevância', () => {
  const idx: ResultadoBusca[] = [
    { id: 'c1', rotulo: 'Ofício', contexto: 'MaTDoc · Outras MB', icone: 'bookmark', to: '/a' },
    { id: 'n1', rotulo: 'MaTDoc', contexto: 'Manual · Outras MB', icone: 'menu_book', to: '/b' },
    { id: 'c2', rotulo: 'Do oficio de matdoc', contexto: 'RDM · Outras MB', icone: 'bookmark', to: '/c' },
  ];
  it('termos casam rótulo + contexto, sem acento nem caixa', () => {
    expect(buscar(idx, 'MATDOC oficio').map(r => r.id)).toEqual(['c2', 'c1']);
    expect(buscar(idx, '   ')).toEqual([]);
    expect(buscar(idx, 'inexistente')).toEqual([]);
  });
  it('o que casa pelo rótulo vem antes do que casa só pelo contexto; respeita o limite', () => {
    expect(buscar(idx, 'matdoc').map(r => r.id)).toEqual(['n1', 'c2', 'c1']);
    expect(buscar(idx, 'matdoc', 2)).toHaveLength(2);
  });
  it('"matdoc ofício" encontra capítulos reais do MaTDoc', () => {
    const e = entradasLegislacao('admin');
    const r = buscar(e, 'matdoc ofício', 50);
    expect(r.length).toBeGreaterThan(0);
    expect(r.every(x => x.to.includes('doc=matdoc') || x.contexto.toLowerCase().includes('matdoc') || x.rotulo.toLowerCase().includes('matdoc'))).toBe(true);
  });
});
