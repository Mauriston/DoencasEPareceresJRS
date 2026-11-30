// Regras puras dos componentes de abas e listas (utils/abasUi.ts).
import { describe, expect, it } from 'vitest';
import { bordasEsmaecidas, classeOcupaAba, diaDoMes, resumoQuantidade, rotuloItens } from '../abasUi';

describe('classeOcupaAba', () => {
  it('até 3 abas dividem a largura', () => {
    expect(classeOcupaAba(2, 'celular')).toBe('flex-1 md:flex-none');
    expect(classeOcupaAba(3, 'sempre')).toBe('flex-1');
  });
  it('4+ abas rolam; "nunca" também', () => {
    expect(classeOcupaAba(4, 'celular')).toBe('flex-none');
    expect(classeOcupaAba(5, 'sempre')).toBe('flex-none');
    expect(classeOcupaAba(2, 'nunca')).toBe('flex-none');
  });
});

describe('bordasEsmaecidas', () => {
  it('sem rolagem: nenhuma borda', () => expect(bordasEsmaecidas(0, 300, 300)).toEqual({ esquerda: false, direita: false }));
  it('no início: só a direita', () => expect(bordasEsmaecidas(0, 300, 500)).toEqual({ esquerda: false, direita: true }));
  it('no meio: as duas', () => expect(bordasEsmaecidas(50, 300, 500)).toEqual({ esquerda: true, direita: true }));
  it('no fim (com subpixel): só a esquerda', () => expect(bordasEsmaecidas(199.6, 300, 500)).toEqual({ esquerda: true, direita: false }));
});

describe('rótulos', () => {
  it('rotuloItens', () => {
    expect(rotuloItens(1)).toBe('1 item');
    expect(rotuloItens(0)).toBe('0 itens');
    expect(rotuloItens(1234)).toBe('1.234 itens');
    expect(rotuloItens(2, 'inspeção', 'inspeções')).toBe('2 inspeções');
  });
  it('resumoQuantidade some com zero', () => {
    expect(resumoQuantidade(0, 'IS', 'IS')).toBe('');
    expect(resumoQuantidade(1, 'inspeção', 'inspeções')).toBe('1 inspeção');
  });
  it('diaDoMes', () => {
    expect(diaDoMes('2026-11-03')).toBe('3');
    expect(diaDoMes('2026-11-30')).toBe('30');
    expect(diaDoMes('x')).toBe('');
  });
});
