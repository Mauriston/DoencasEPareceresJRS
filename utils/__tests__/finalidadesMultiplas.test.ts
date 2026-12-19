import { describe, it, expect } from 'vitest';
import { juntarFinalidades, finalidadesDaIS, alternarFinalidade, alinharLaudos, laudoComposto, laudosDaIS } from '../finalidadesMultiplas';

describe('finalidades múltiplas', () => {
  it('junta com " / " e lê docs antigos sem dividir', () => {
    expect(juntarFinalidades(['Engajamento', 'Deixar o SMI'])).toBe('Engajamento / Deixar o SMI');
    expect(finalidadesDaIS({ finalidade: 'Ingresso SAM / SMV' })).toEqual(['Ingresso SAM / SMV']);
    expect(finalidadesDaIS({ finalidade: 'A / B', finalidades: ['A', 'B'] })).toEqual(['A', 'B']);
  });
  it('alterna finalidade', () => {
    expect(alternarFinalidade(['A'], 'B')).toEqual(['A', 'B']);
    expect(alternarFinalidade(['A', 'B'], 'A')).toEqual(['B']);
  });
  it('laudo composto só com todos os laudos', () => {
    const l = alinharLaudos(['A', 'B'], [{ finalidade: 'A', laudo: 'x' }, { finalidade: 'C', laudo: 'z' }]);
    expect(l).toEqual([{ finalidade: 'A', laudo: 'x' }, { finalidade: 'B', laudo: '' }]);
    expect(laudoComposto(l)).toBe('');
    expect(laudoComposto([{ finalidade: 'a', laudo: 'x' }, { finalidade: 'b', laudo: 'y' }])).toBe('A: x\n\nB: y');
    expect(laudoComposto([{ finalidade: 'a', laudo: ' x ' }])).toBe('x');
  });
  it('doc antigo com uma finalidade usa o laudo existente', () => {
    expect(laudosDaIS({ finalidade: 'A', laudo: 'apto' })).toEqual([{ finalidade: 'A', laudo: 'apto' }]);
  });
});

import { acharFinalidades } from '../importacaoIS';
import { carregarFinalidadesIS } from '../corposQuadros';

describe('finalidades do SINAIS', () => {
  it('Benefícios: prefixo "BENEFÍCIO:" e várias finalidades separadas por vírgula', async () => {
    const grupos = await carregarFinalidadesIS();
    const r = acharFinalidades('BENEFÍCIO: PREEXISTÊNCIA DE DOENÇA ESPECIFICADA EM LEI - MILITAR , ISENÇÃO DE PAGAMENTO DE IMPOSTO DE RENDA - MILITAR', grupos);
    expect(r.map(f => f.finalidade)).toEqual(['BENEFÍCIO - PREEXISTÊNCIA DE DOENÇA ESPECIFICADA EM LEI - MILITAR', 'BENEFÍCIO - ISENÇÃO DE PAGAMENTO DE IMPOSTO DE RENDA - MILITAR']);
    expect(r.every(f => f.grupo === 'BENEFÍCIOS')).toBe(true);
  });
  it('Benefícios: variantes "- CIVIL" e "- MILITAR" do SINAIS', async () => {
    const grupos = await carregarFinalidadesIS();
    expect(acharFinalidades('BENEFÍCIO - ISENÇÃO DE PAGAMENTO DE IMPOSTO DE RENDA - CIVIL', grupos)[0]?.finalidade).toBe('BENEFÍCIO - ISENÇÃO DE PAGAMENTO DE IMPOSTO DE RENDA - CIVIL');
    expect(acharFinalidades('BENEFÍCIO - AUXÍLIO-INVALIDEZ DE MILITAR INATIVO', grupos)[0]?.finalidade).toBe('BENEFÍCIO - AUXÍLIO-INVALIDEZ DE MILITAR INATIVO');
  });
  it('composta: uma finalidade, regras de Verificações e Términos, um laudo por parte', async () => {
    const grupos = await carregarFinalidadesIS();
    const r = acharFinalidades('DEIXAR O SAM / VDF OU TR OU TI', grupos);
    expect(r).toEqual([{ finalidade: 'DEIXAR O SAM / VDF OU TR OU TI', grupo: 'VERIFICAÇÕES & TÉRMINOS', amp: 'JRS' }]);
    expect(laudosDaIS({ finalidade: 'ENGAJAMENTO / DEIXAR O SMI / VDF OU TR' }).map(l => l.finalidade)).toEqual(['ENGAJAMENTO', 'DEIXAR O SMI', 'VDF OU TR']);
  });
});
