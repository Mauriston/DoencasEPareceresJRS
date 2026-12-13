// Partes do inspecionado e datas dos modelos "Saúde Naval" das guias (utils/inspecionadoGuia.ts).
import { describe, expect, it } from 'vitest';
import { dataEmPartes, partesDoInspecionado } from '../inspecionadoGuia';

describe('partesDoInspecionado', () => {
  it('oficial: posto por extenso, sem quadro', () => {
    expect(partesDoInspecionado('CT (Md) 12.3456.78 FULANO DE TAL')).toEqual({ nome: 'FULANO DE TAL', nip: '12.3456.78', posto: 'Capitão-Tenente' });
    expect(partesDoInspecionado('1T (T) 99.8888.77 MARIA DA SILVA').posto).toBe('1º Tenente');
    expect(partesDoInspecionado('CMG (Md) 01.0000.01 BELTRANO').posto).toBe('Capitão de Mar e Guerra');
  });
  it('praça: sem especialidade', () => {
    expect(partesDoInspecionado('SO-EF 07.3836.57 CARLOS PEREIRA')).toEqual({ nome: 'CARLOS PEREIRA', nip: '07.3836.57', posto: 'Suboficial' });
    expect(partesDoInspecionado('1SG-EF 07.3836.57 CARLOS').posto).toBe('Primeiro-Sargento');
    expect(partesDoInspecionado('3SG-PT 07.3836.57 CARLOS').posto).toBe('Terceiro-Sargento');
  });
  it('cadastro do militar tem preferência; NIP só com dígitos é formatado', () => {
    expect(partesDoInspecionado('texto livre', { pgq: 'CC (Md)', nip: '12345678', nome: 'ANA' })).toEqual({ nome: 'ANA', nip: '12.3456.78', posto: 'Capitão de Corveta' });
  });
  it('posto desconhecido ou sem NIP: não inventa', () => {
    expect(partesDoInspecionado('DEP-FULANO 12.3456.78 BELTRANO').posto).toBe('');
    expect(partesDoInspecionado('SOMENTE UM NOME')).toEqual({ nome: 'SOMENTE UM NOME', nip: '', posto: '' });
  });
});

describe('dataEmPartes', () => {
  it('mês com 3 letras maiúsculas', () => {
    expect(dataEmPartes('1988-02-05')).toEqual({ dia: '05', mes: 'FEV', ano: '1988' });
    expect(dataEmPartes('2000-12-31')).toEqual({ dia: '31', mes: 'DEZ', ano: '2000' });
  });
  it('inválida → vazio', () => {
    expect(dataEmPartes('')).toEqual({ dia: '', mes: '', ano: '' });
    expect(dataEmPartes('1988-13-01')).toEqual({ dia: '', mes: '', ano: '' });
  });
});
