import { describe, it, expect } from 'vitest';
import { SCRIPT_PAGINACAO_ANEXO_AGENDA_IS } from '../../servidor/email/paginacaoAnexoAgendaIS';
import { TEMPLATE_ANEXO_AGENDA_IS } from '../../servidor/email/templateAnexoAgendaIS';

type Cfg = { inicio1: number; inicioN: number; limite: number; limiteUltima: number };
const carregar = () => {
  const win: { __distribuirLinhas?: (a: number[], c: Cfg) => number[][] } = {};
  new Function('window', 'document', SCRIPT_PAGINACAO_ANEXO_AGENDA_IS)(win, undefined);
  return win.__distribuirLinhas!;
};
// Página de 100: a 1ª começa em 40 (cabeçalho + título); as seguintes em 10 (margem + cabeçalho da tabela); limite 90; a barra
// ocupa 25, então na última página as linhas terminam em 70.
const cfg: Cfg = { inicio1: 40, inicioN: 10, limite: 90, limiteUltima: 70 };
const linhas = (n: number, h = 10) => Array.from({ length: n }, () => h);

describe('distribuirLinhas (paginação do anexo das IS agendadas)', () => {
  it('poucas linhas: uma página só', () => {
    expect(carregar()(linhas(3), cfg)).toEqual([[0, 1, 2]]);
  });
  it('a última página reserva espaço para a barra do rodapé: o excesso vai para uma página nova', () => {
    // 1ª página: 40 + 5 linhas = 90 (cabem 5); com a barra só cabem 3 (até 70) → 2 linhas passam para outra página.
    const p = carregar()(linhas(5), cfg);
    expect(p).toEqual([[0, 1, 2], [3, 4]]);
  });
  it('várias páginas: as do meio usam o limite cheio (sem barra) e a última respeita o limite da barra', () => {
    const p = carregar()(linhas(20), cfg);
    // 1ª: 5 linhas (40→90); 2ª: 8 linhas (10→90); 3ª: 7 linhas (10→80) > 70 → corta em 6.
    expect(p.map(x => x.length)).toEqual([5, 8, 6, 1]);
    expect(p.flat()).toEqual(Array.from({ length: 20 }, (_, i) => i));
  });
  it('cada página respeita o limite; a última, o limite da barra', () => {
    const alturas = [12, 18, 9, 25, 11, 14, 30, 8, 16, 22, 10, 13, 27, 9, 15];
    const p = carregar()(alturas, cfg);
    p.forEach((idxs, n) => {
      const fim = (n === 0 ? cfg.inicio1 : cfg.inicioN) + idxs.reduce((s, i) => s + alturas[i], 0);
      expect(fim, `página ${n + 1}`).toBeLessThanOrEqual(n === p.length - 1 ? cfg.limiteUltima : cfg.limite);
    });
    expect(p.flat()).toEqual(alturas.map((_, i) => i));
  });
  it('lista vazia: uma página vazia; linha maior que a página fica sozinha (sem laço infinito)', () => {
    expect(carregar()([], cfg)).toEqual([[]]);
    expect(carregar()([500], cfg)).toEqual([[0]]);
    expect(carregar()([500, 10], cfg).flat()).toEqual([0, 1]);
  });
});

describe('script e template do anexo', () => {
  it('o script não contém chaves duplas (o renderizador de templates as interpretaria)', () => {
    expect(SCRIPT_PAGINACAO_ANEXO_AGENDA_IS).not.toMatch(/\{\{|\}\}/);
  });
  it('o template marca cabeçalho, título, lista e barra (e continua sem JavaScript)', () => {
    for (const marca of ['data-cab', 'data-titulo', 'data-lista', 'data-barra']) {
      expect(TEMPLATE_ANEXO_AGENDA_IS.match(new RegExp(marca, 'g'))!.length, marca).toBe(2);
    }
    expect(TEMPLATE_ANEXO_AGENDA_IS).not.toMatch(/<script/i);
  });
  it('numera como "1 - 3" (n - total) só quando há mais de uma página', () => {
    expect(SCRIPT_PAGINACAO_ANEXO_AGENDA_IS).toContain("(n + 1) + ' - ' + todas.length");
    expect(SCRIPT_PAGINACAO_ANEXO_AGENDA_IS).toContain('todas.length > 1');
  });
});
