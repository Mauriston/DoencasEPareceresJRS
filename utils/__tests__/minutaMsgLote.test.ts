import { describe, it, expect } from 'vitest';
import { CATALOGO_MINUTAS_MSG } from '../catalogoMinutasMSG';
import { camposMsgLote, compativeis, destinoDaIS, type EntradaLote } from '../minutaMsgLote';

const M02 = CATALOGO_MINUTAS_MSG.find(m => m.chave === 'm02')!.padrao;
const entrada = (n: number, p: Partial<EntradaLote['is']> = {}, extra: Partial<EntradaLote> = {}): EntradaLote => ({
  is: {
    id: String(1000 + n), is: 1000 + n, finalidade: 'Controle trienal', grupoFinalidade: 'Controle Periódico', inspecionado: `1T (MD) 0000000${n} FULANO ${n}`,
    dataAbertura: '2026-06-01', amp: 'JRS', dataLaudo: '2026-06-18', laudo: 'Apto para Controle trienal', tis: `026.000.${n}`, ds1a: `2026Z12DAE${n}`, ...p,
  },
  om: 'HNRe', vinculo: 'Carreira', ...extra,
});

describe('camposMsgLote', () => {
  it('repete a linha UNO por IS (UNO, DOIS), tira as linhas-exemplo e preenche assunto e DS-1A de cada uma', () => {
    const c = camposMsgLote(M02, [entrada(1), entrada(2)]);
    expect(c.assunto).toBe('INSPEÇÕES DE SAÚDE FIM CONTROLE TRIENAL');
    const linhas = c.texto.split('\n');
    expect(linhas[0]).toMatch(/^ALFA - PTC JRS\/HNRe concluiu as IS FIM CONTROLE TRIENAL dos MIL abaixo relacionados:/);
    expect(linhas[1]).toMatch(/^UNO - em 18JUN2026: .*FULANO 1 \(HNRe\) e exarou o seguinte laudo: “Apto para Controle trienal”\. +ACD TIS nº 026\.000\.1 e Código DS-1A: 2026Z12DAE1;$/);
    expect(linhas[2]).toMatch(/^DOIS - em 18JUN2026: .*FULANO 2 .*DS-1A: 2026Z12DAE2;$/);
    expect(c.texto).not.toMatch(/TRÊS…|\{\{/);
    // Linha em branco entre o bloco UNO/DOIS (1º nível → 2º nível) e o próximo item de 1º nível (BRAVO).
    expect(linhas[3]).toBe('');
    expect(linhas[4]).toMatch(/^BRAVO - /);
  });
  it('não duplica a linha em branco quando o modelo já tem uma ali (M02 já inclui uma)', () => {
    const l = camposMsgLote(M02, [entrada(1), entrada(2)]).texto.split('\n');
    expect(l.filter(x => x === '').length).toBe(1);
  });
  it('acrescenta a linha em branco quando o modelo NÃO tem uma ali', () => {
    const semBranco = { ...M02, texto: M02.texto.split('\n').filter(l => l.trim() !== '').join('\n') };
    const l = camposMsgLote(semBranco, [entrada(1), entrada(2)]).texto.split('\n');
    expect(l.filter(x => x === '').length).toBe(1);
  });
  it('só a IS com restrições (Verificações e Términos) leva o trecho "Deverá ser dispensada de …", sem parênteses', () => {
    const v = entrada(2, { grupoFinalidade: 'Verificações e Términos', finalidade: 'Controle trienal', restricoes: 'Serviço Armado; Serviço Noturno' });
    const l = camposMsgLote(M02, [entrada(1), v]).texto.split('\n');
    expect(l[1]).not.toMatch(/Deverá/);
    expect(l[2]).toMatch(/Deverá ser dispensada de Serviço Armado, Serviço Noturno\)?/);
    expect(l[2]).not.toMatch(/\(Deverá/);
  });
  it('mais de dez IS: continua a numeração', () => {
    const l = camposMsgLote(M02, Array.from({ length: 12 }, (_, i) => entrada(i + 1))).texto.split('\n');
    expect(l[11]).toMatch(/^ONZE - /);
    expect(l[12]).toMatch(/^DOZE - /);
  });
  it('sem linha após o bloco de itens: não acrescenta linha em branco no fim', () => {
    const c = camposMsgLote({ ...M02, texto: 'ALFA - intro:\nUNO - item {{tis}}' }, [entrada(1), entrada(2)]);
    expect(c.texto.split('\n')).toEqual(['ALFA - intro:', expect.stringMatching(/^UNO - /), expect.stringMatching(/^DOIS - /)]);
  });
  it('modelo sem linha ordinal: erro claro', () => {
    expect(() => camposMsgLote({ ...M02, texto: 'ALFA - nada\nBRAVO - nada' }, [entrada(1), entrada(2)])).toThrow(/linha/i);
  });
});

describe('compatibilidade de lote', () => {
  it('destinoDaIS traz finalidade, PARA e INFO da tabela', () => {
    const d = destinoDaIS(entrada(1));
    expect(d).not.toBeNull();
    expect(d!.finalidade).toBe('CONTROLE TRIENAL');
    expect(d!.para).not.toMatch(/preencher/i);
  });
  it('mesma finalidade e mesmos destinatários são compatíveis; diferentes, não; nulo, nunca', () => {
    const a = { finalidade: 'CONTROLE TRIENAL', para: 'SVCVPM', info: 'PESMAR' };
    expect(compativeis(a, { ...a })).toBe(true);
    expect(compativeis(a, { ...a, para: 'OUTRO' })).toBe(false);
    expect(compativeis(a, { ...a, info: 'OUTRO' })).toBe(false);
    expect(compativeis(a, { ...a, finalidade: 'DEIXAR O SAM' })).toBe(false);
    expect(compativeis(a, null)).toBe(false);
    expect(compativeis(null, a)).toBe(false);
  });
});
