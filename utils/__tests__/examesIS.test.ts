import { describe, it, expect } from 'vitest';
import { itensDaLeitura, textoParaCopiar, textosParaCopiar } from '../examesIS';

describe('exames da IS', () => {
  it('limpa a leitura da IA: tipo desconhecido vira "outro", data inválida sai, documento vazio sai', () => {
    const itens = itensDaLeitura({ documentos: [
      { tipo: 'exame_imagem', titulo: ' Ressonância  magnética do ombro direito ', data: '2026-09-10', emissor: 'Clínica X', texto: 'Técnica: …\r\n\r\n\r\nConclusão: tendinopatia.' },
      { tipo: 'qualquer', titulo: '', data: '31/02/2026', texto: 'Texto' },
      { tipo: 'parecer', titulo: '', texto: '' },
    ] });
    expect(itens).toHaveLength(2);
    expect(itens[0]).toEqual({ tipo: 'exame_imagem', titulo: 'Ressonância magnética do ombro direito', data: '2026-09-10', emissor: 'Clínica X', texto: 'Técnica: …\n\nConclusão: tendinopatia.' });
    expect(itens[1]).toMatchObject({ tipo: 'outro', titulo: 'Outro documento', data: '' });
    expect(itensDaLeitura({})).toEqual([]);
  });

  it('texto para copiar: título, data e o laudo na íntegra', () => {
    const item = { tipo: 'exame_laboratorial' as const, titulo: 'Hemograma', data: '2026-09-10', emissor: '', texto: 'Hb 14 g/dL' };
    expect(textoParaCopiar(item)).toBe('HEMOGRAMA — 10/09/2026\nHb 14 g/dL');
    expect(textosParaCopiar([item, { ...item, data: '', titulo: 'TSH', texto: '2,1' }])).toBe('HEMOGRAMA — 10/09/2026\nHb 14 g/dL\n\nTSH\n2,1');
  });
});

describe('categoriaDoItem e campos novos da leitura (Atestados e Laudos)', () => {
  it('usa a categoria da IA ou cai no tipo/título', async () => {
    const { categoriaDoItem, itensDaLeitura } = await import('../examesIS');
    expect(categoriaDoItem({ tipo: 'laudo_medico', titulo: 'x', categoria: 'relatorio' })).toBe('relatorio');
    expect(categoriaDoItem({ tipo: 'atestado', titulo: 'Atestado' })).toBe('atestado');
    expect(categoriaDoItem({ tipo: 'laudo_medico', titulo: 'Relatório médico' })).toBe('relatorio');
    expect(categoriaDoItem({ tipo: 'laudo_medico', titulo: 'Laudo' })).toBe('laudo');
    const [i] = itensDaLeitura({ documentos: [{ tipo: 'atestado', titulo: 'A', texto: 't', especialidade: ' Ortopedia ', categoria: 'xx' }] });
    expect(i.especialidade).toBe('Ortopedia');
    expect(i.categoria).toBeUndefined();
  });
});

describe('exame toxicológico: transcrição íntegra', () => {
  it('ehToxicologico reconhece pelo título ou pelo exame mínimo, sem acento nem caixa', async () => {
    const { ehToxicologico } = await import('../examesIS');
    expect(ehToxicologico({ titulo: 'EXAME TOXICOLÓGICO - PARTICULAR' })).toBe(true);
    expect(ehToxicologico({ titulo: 'Exame', exameMinimo: 'Exame toxicologico' })).toBe(true);
    expect(ehToxicologico({ titulo: 'Hemograma completo' })).toBe(false);
  });
  it('as instruções pedem o laudo inteiro, com cabeçalho, identificação (CPF e RG), janela e a tabela com triagem e confirmação', async () => {
    const { INSTRUCOES_TOXICOLOGICO } = await import('../examesIS');
    for (const t of ['cabeçalho', 'CPF', 'RG', 'janela de detecção', 'data da coleta', 'TRIAGEM', 'CONFIRMAÇÃO', 'rodapé', 'assinatura', 'no lugar da regra', 'NÃO devolva "valores"']) {
      expect(INSTRUCOES_TOXICOLOGICO, t).toContain(t);
    }
  });
  it('toxicológico com texto na íntegra não guarda "valores" (a tela mostra o bloco único)', () => {
    const texto = 'SODRE SL DIAGNOSTICOS\nNome: FULANO   CPF: 000\n\nCOCAINA      POSITIVO: 12.2 NG/MG';
    const [t] = itensDaLeitura({ documentos: [{ tipo: 'exame_laboratorial', titulo: 'EXAME TOXICOLÓGICO - PARTICULAR', data: '2026-11-11', texto, valores: [{ nome: 'COCAÍNA', valor: 'POSITIVO: 12.2 NG/MG' }] }] });
    expect(t.texto).toBe(texto);
    expect('valores' in t).toBe(false);
  });
  it('toxicológico sem texto mantém os valores; outros exames laboratoriais seguem com valores', () => {
    const [a] = itensDaLeitura({ documentos: [{ tipo: 'exame_laboratorial', titulo: 'Exame toxicológico', texto: '', valores: [{ nome: 'THC', valor: 'NEGATIVO' }] }] });
    expect(a.valores).toEqual([{ nome: 'THC', valor: 'NEGATIVO' }]);
    const [b] = itensDaLeitura({ documentos: [{ tipo: 'exame_laboratorial', titulo: 'Hemograma', texto: 'Hb 15', valores: [{ nome: 'Hb', valor: '15' }] }] });
    expect(b.valores).toEqual([{ nome: 'Hb', valor: '15' }]);
  });
});
