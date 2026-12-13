// Ficheiro: utils/__tests__/escalaPdf.test.ts
// Testes da leitura dos PDFs de escala (utils/escalaPdf.ts), com o texto posicionado dos PDFs reais de NOV2026.
import { describe, it, expect } from 'vitest';
import {
  detectarTipoEscala, lerMesEscala, parseSupervisao, parseSpa, validarEscalaPdf, mesclarDias, formatarNomeEscala,
  itensParaTexto, lerItensEscala,
} from '../escalaPdf';
import { ITENS_SUPERVISAO_NOV2026, ITENS_SPA_NOV2026 } from './fixtures/escalaPdfFixtures';

describe('formatarNomeEscala', () => {
  it('posto em maiúsculas, nome em Title Case, sem parênteses', () => {
    expect(formatarNomeEscala('2T (RM2-Md) MIKHAEL')).toBe('2T Mikhael');
    expect(formatarNomeEscala('1T (RM2-Md) GUIMARÂES')).toBe('1T Guimarâes');
    expect(formatarNomeEscala('CT MAURISTON')).toBe('CT Mauriston');
    expect(formatarNomeEscala('1T MÔNICA VIRGÍNIA')).toBe('1T Mônica Virgínia');
    expect(formatarNomeEscala('CT NÉLIA NOGUEIRA')).toBe('CT Nélia Nogueira');
    expect(formatarNomeEscala('  ct   júlio   césar ')).toBe('CT Júlio César');
  });
  it('conectores em minúsculas, exceto no início', () => {
    expect(formatarNomeEscala('CT MARIA DE LOURDES E SILVA')).toBe('CT Maria de Lourdes e Silva');
    expect(formatarNomeEscala('DA SILVA')).toBe('Da Silva');
    expect(formatarNomeEscala('')).toBe('');
  });
});

describe('detecção', () => {
  const sup = itensParaTexto(ITENS_SUPERVISAO_NOV2026), spa = itensParaTexto(ITENS_SPA_NOV2026);
  it('tipo e mês de cada PDF', () => {
    expect(detectarTipoEscala(sup)).toBe('supervisao');
    expect(detectarTipoEscala(spa)).toBe('spa');
    expect(detectarTipoEscala('outro documento')).toBeNull();
    expect(lerMesEscala(sup)).toBe('2026-11');
    expect(lerMesEscala(spa)).toBe('2026-11');
    expect(lerMesEscala('Dezembro 2026')).toBe('2026-12');
    expect(lerMesEscala('Recife, PE, 27 de outubro de 2026.')).toBeNull();
  });
});

describe('parseSupervisao (PDF real NOV2026)', () => {
  const dias = parseSupervisao(ITENS_SUPERVISAO_NOV2026, '2026-11');
  const dia = (d: string) => dias.find(x => x.data === `2026-11-${d}`);
  it('30 dias, só de novembro', () => {
    expect(dias).toHaveLength(30);
    expect(dias.every(d => d.data.startsWith('2026-11-'))).toBe(true);
    expect(dias.every(d => d.supervisor && d.retemSupervisao)).toBe(true);
  });
  it('liga as células à data pela coluna', () => {
    expect(dia('01')).toMatchObject({ supervisor: 'CT Júlio César', retemSupervisao: '1T Valéria' });
    expect(dia('04')).toMatchObject({ supervisor: '1T Mônica Virgínia', retemSupervisao: '1T Valéria' });
    expect(dia('30')).toMatchObject({ supervisor: '1T Santiago', retemSupervisao: '1T Itamar' });
  });
  it('ignora a assinatura', () => {
    expect(JSON.stringify(dias)).not.toMatch(/Escalante|Alvaro/i);
  });
});

describe('parseSpa (PDF real NOV2026)', () => {
  const dias = parseSpa(ITENS_SPA_NOV2026, '2026-11');
  it('30 dias', () => { expect(dias).toHaveLength(30); });
  it('dia 1', () => {
    expect(dias[0]).toEqual({
      data: '2026-11-01', dia: ['2T Mikhael', '2T Araujo'], noite: ['1T Diogenes', '1T Barbosa'], retemDia: '1T Kildare', retemNoite: '1T Kildare',
    });
  });
  it('dia 4', () => { expect(dias[3].noite?.[1]).toBe('1T Guimarâes'); });
  it('lerItensEscala identifica tipo, mês e não gera avisos', () => {
    const r = lerItensEscala(ITENS_SPA_NOV2026)!;
    expect(r).toMatchObject({ tipo: 'spa', mes: '2026-11', origem: 'texto' });
    expect(r.avisos).toEqual([]);
    expect(lerItensEscala(ITENS_SUPERVISAO_NOV2026)).toMatchObject({ tipo: 'supervisao', mes: '2026-11', avisos: [] });
  });
  it('sem cabeçalhos legíveis, separa os nomes pelo posto', () => {
    const itens = [
      { str: '3', x: 103, y: 100 },
      { str: '2T (RM2-Md) LEÃO 2T (RM2-Md) ARAUJO 1T (RM2-Md) BARRETO 1T (RM2-Md) COSTA 1T (RM2-Md) BARRETO 1T (RM2-Md) ALBUQUERQUE', x: 200, y: 100 },
    ];
    expect(parseSpa(itens, '2026-11')[0]).toMatchObject({ dia: ['2T Leão', '2T Araujo'], noite: ['1T Barreto', '1T Costa'], retemDia: '1T Barreto', retemNoite: '1T Albuquerque' });
  });
});

describe('validarEscalaPdf', () => {
  it('escala completa não tem avisos', () => {
    expect(validarEscalaPdf({ mes: '2026-11', dias: parseSpa(ITENS_SPA_NOV2026, '2026-11') })).toEqual([]);
  });
  it('sinaliza data fora do mês e duplicada', () => {
    const av = validarEscalaPdf({ mes: '2026-11', dias: [{ data: '2026-12-01', supervisor: 'CT A' }, { data: '2026-11-01', supervisor: 'CT A' }, { data: '2026-11-01', supervisor: 'CT B' }] });
    expect(av.some(a => /fora do mês/.test(a))).toBe(true);
    expect(av.some(a => /repetida/.test(a))).toBe(true);
    expect(av.some(a => /1 dia\(s\) lido\(s\); o mês tem 30/.test(a))).toBe(true);
  });
  it('sinaliza nome sem posto e plantão com mais de 2', () => {
    const av = validarEscalaPdf({ mes: '2026-11', dias: [{ data: '2026-11-01', supervisor: 'Fulano', dia: ['CT A', 'CT B', 'CT C'] }] });
    expect(av.some(a => /não começa com o posto/.test(a))).toBe(true);
    expect(av.some(a => /mais de 2 médicos/.test(a))).toBe(true);
  });
});

describe('mesclarDias', () => {
  it('une supervisão e SPA por data, em ordem', () => {
    const sup = parseSupervisao(ITENS_SUPERVISAO_NOV2026, '2026-11'), spa = parseSpa(ITENS_SPA_NOV2026, '2026-11');
    const m = mesclarDias(sup, spa);
    expect(m).toHaveLength(30);
    expect(m[0]).toMatchObject({ data: '2026-11-01', supervisor: 'CT Júlio César', retemDia: '1T Kildare', dia: ['2T Mikhael', '2T Araujo'] });
  });
  it('b prevalece só no que traz; vazio não apaga', () => {
    const m = mesclarDias([{ data: '2026-11-02', supervisor: 'CT A', dia: ['CT X'] }, { data: '2026-11-01' }], [{ data: '2026-11-02', supervisor: 'CT B', dia: [] }]);
    expect(m.map(d => d.data)).toEqual(['2026-11-01', '2026-11-02']);
    expect(m[1]).toEqual({ data: '2026-11-02', supervisor: 'CT B', dia: ['CT X'] });
  });
});
