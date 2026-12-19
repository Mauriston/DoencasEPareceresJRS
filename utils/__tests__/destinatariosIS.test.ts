import { describe, expect, it } from 'vitest';
import {
  destinatariosDaMensagem, destinatariosPorChaves, destinoExibido, finalidadeDaTabela, tipoDoLaudo,
} from '../destinatariosIS';
import { postoDoInspecionado } from '../../services/destinatariosIA';

// Tabela do Anexo M da DGPM-406 (data/anexoM.json, planilha única DGPM-406/SINAIS):
// finalidade → vínculo(s) → laudo ("Any" = qualquer laudo).

const OP_OM_JUNTOS = { para: 'Órgão de Pessoal, OM de Origem', info: '—' };
const OP__OM = { para: 'Órgão de Pessoal', info: 'OM de Origem' };
const DN = { para: 'DN', info: 'DPM, OM de Origem' };
const DSM = { para: 'DSM', info: 'Órgão de Pessoal, OM de Origem' };
const INATIVOS = { para: 'DPM ou CPesFN', info: 'SVPM' };
const PENSIONISTAS = { para: 'DPM-BSB', info: 'OM de Origem' };
const JD = 'OM de Origem, Demais OM relacionadas no Ofício de apresentação';

describe('"Null" e vazio viram "—"', () => {
  it('destinoExibido', () => {
    expect(destinoExibido('Null')).toBe('—');
    expect(destinoExibido('')).toBe('—');
    expect(destinoExibido('SVPM')).toBe('SVPM');
  });
});

describe('finalidade cadastrada → finalidade da tabela (nomenclatura única: só nome igual)', () => {
  it('nome igual, sem espaço/caixa extra', () => {
    expect(finalidadeDaTabela('CONTROLE TRIENAL')).toBe('CONTROLE TRIENAL');
    expect(finalidadeDaTabela('  controle   trienal ')).toBe('CONTROLE TRIENAL');
    expect(finalidadeDaTabela('TÉRMINO DE INCAPACIDADE')).toBe('TÉRMINO DE INCAPACIDADE');
  });
  it('não cobertas pelo Anexo M → null (sem tradução de nomes)', () => {
    for (const f of ['CONTROLE ANUAL', 'CONTROLE PERIÓDICO', 'Finalidade inventada']) {
      // Existem no catálogo (data/finalidades.json) mas não têm linha no Anexo M.
      expect(finalidadeDaTabela(f), f).toBeNull();
    }
  });
});

describe('PARA/INFO: finalidade × vínculo × laudo', () => {
  it('"Any": qualquer laudo', () => {
    for (const laudo of ['Apto', 'Incapaz temporariamente por 30 dias', 'Incapaz definitivamente para o SAM']) {
      expect(destinatariosDaMensagem('CONTROLE TRIENAL', laudo, { vinculo: 'Carreira' })).toMatchObject({ ...OP_OM_JUNTOS, regra: 'tabela' });
      expect(destinatariosDaMensagem('CONTROLE SEMESTRAL DE RAIO-X - MILITAR', laudo, { vinculo: 'Temporário' })).toMatchObject(DSM);
      expect(destinatariosDaMensagem('DEIXAR O SMV', laudo, { vinculo: 'Temporário' })).toMatchObject(DN);
      expect(destinatariosDaMensagem('MISSÃO ANTÁRTICA', laudo, { vinculo: 'Carreira' })).toMatchObject({ para: 'SECIRM', info: 'Órgão de Pessoal, OM de Origem' });
    }
  });

  it('finalidade com uma só situação vale para qualquer vínculo (temporário é militar da ativa)', () => {
    expect(destinatariosDaMensagem('DEIXAR O SPG', 'Apto', { vinculo: 'Temporário' })).toMatchObject(OP_OM_JUNTOS);
    expect(destinatariosDaMensagem('DEIXAR O SPG', 'Apto')).toMatchObject(OP_OM_JUNTOS);
  });

  it('Benefícios: o vínculo do inspecionado escolhe a linha', () => {
    expect(destinatariosDaMensagem('BENEFÍCIO - ISENÇÃO DE PAGAMENTO DE IMPOSTO DE RENDA - MILITAR', 'Apto', { vinculo: 'Inativo' })).toMatchObject(INATIVOS);
    expect(destinatariosDaMensagem('BENEFÍCIO - ISENÇÃO DE PAGAMENTO DE IMPOSTO DE RENDA - CIVIL', 'Apto', { vinculo: 'Pensionista' })).toMatchObject(PENSIONISTAS);
    expect(destinatariosDaMensagem('BENEFÍCIO - PENSÃO MILITAR PARA PARENTE OU BENEFICIÁRIO INVÁLIDO', 'Incapaz', { vinculo: 'Dependente', titularInativo: true }))
      .toMatchObject({ para: 'CPesFN ou SVPM ou OMAC', info: '—' });
    expect(destinatariosDaMensagem('BENEFÍCIO - AUXÍLIO-INVALIDEZ DE MILITAR INATIVO', 'Apto', { vinculo: 'Inativo' })).toMatchObject(INATIVOS);
    // Dependente: depende do titular (duas situações, "Dependente (ativa)" e "Dependente (inativo)").
    expect(destinatariosDaMensagem('BENEFÍCIO - DEPENDÊNCIA DE FAMILIAR DE MILITAR', 'Apto', { vinculo: 'Dependente' })).toBeNull();
    expect(destinatariosDaMensagem('BENEFÍCIO - DEPENDÊNCIA DE FAMILIAR DE MILITAR', 'Apto', { vinculo: 'Dependente', titularInativo: false })).toMatchObject({ para: 'OM do militar', info: '—' });
    expect(destinatariosDaMensagem('BENEFÍCIO - DEPENDÊNCIA DE FAMILIAR DE MILITAR', 'Apto', { vinculo: 'Dependente', titularInativo: true })).toMatchObject({ para: 'CPesFN ou SVPM ou OMAC', info: '—' });
    // Sem vínculo e sem pista no laudo, finalidade com várias situações de destinos diferentes é ambígua.
    expect(destinatariosDaMensagem('BENEFÍCIO - DEPENDÊNCIA DE FAMILIAR DE MILITAR', 'Apto')).toBeNull();
  });

  it('Justiça e Disciplina: ativa → Órgão de Pessoal; temporário → DN', () => {
    expect(destinatariosDaMensagem('JUSTIÇA E DISCIPLINA - INQUÉRITO POLICIAL MILITAR', 'Imputável', { vinculo: 'Carreira' })).toMatchObject({ para: 'Órgão de Pessoal', info: JD });
    expect(destinatariosDaMensagem('JUSTIÇA E DISCIPLINA - INQUÉRITO POLICIAL MILITAR', 'Imputável', { vinculo: 'Temporário' })).toMatchObject({ para: 'DN', info: JD });
  });

  it('Término de Incapacidade', () => {
    const f = 'TÉRMINO DE INCAPACIDADE';
    expect(destinatariosDaMensagem(f, 'Apto para o SAM', { vinculo: 'Carreira' })).toMatchObject({ para: 'Órgão de Pessoal', info: 'SDP, OM de Origem', regra: 'tabela' });
    expect(destinatariosDaMensagem(f, 'Apto com restrições por 90 dias', { vinculo: 'Carreira' })).toMatchObject({ para: 'Órgão de Pessoal', info: 'SDP, OM de Origem' });
    expect(destinatariosDaMensagem(f, 'Incapaz definitivamente para o SAM', { vinculo: 'Carreira' })).toMatchObject(OP__OM);
    expect(destinatariosDaMensagem(f, 'Incapaz temporariamente por 30 dias', { vinculo: 'Carreira' })).toBeNull(); // sem linha no Anexo M
    expect(destinatariosDaMensagem(f, 'Apto com restrições por 60 dias', { vinculo: 'Temporário' })).toMatchObject(DN);
    expect(destinatariosDaMensagem(f, 'Incapaz definitivamente para o SAM com amparo legal', { vinculo: 'Temporário' })).toMatchObject({ para: 'DN + DPM', info: 'OM de Origem', regra: 'tabela' });
    // Sem "com amparo legal" no laudo, a linha de amparo legal não é usada por analogia.
    expect(destinatariosDaMensagem(f, 'Incapaz definitivamente para o SAM', { vinculo: 'Temporário' })).toBeNull();
    // Variante civil: finalidade própria, sem tradução automática.
    expect(destinatariosDaMensagem('TÉRMINO DE INCAPACIDADE - CIVIL', 'Apto para o SPG', { vinculo: 'Carreira' })).toMatchObject(OP_OM_JUNTOS);
  });

  it('Término de Restrições: "em prorrogação" tem linha própria', () => {
    const f = 'TÉRMINO DE RESTRIÇÕES';
    expect(destinatariosDaMensagem(f, 'Apto para o SAM', { vinculo: 'Carreira' })).toMatchObject(OP_OM_JUNTOS);
    expect(destinatariosDaMensagem(f, 'Apto com restrições por 30 dias', { vinculo: 'Carreira' })).toMatchObject({ para: 'Órgão de Pessoal, OM de Origem', info: 'SDP, OM de Origem' });
    expect(destinatariosDaMensagem(f, 'Apto para o SAM com restrições por 30 dias, em prorrogação', { vinculo: 'Carreira' }))
      .toMatchObject({ para: 'Órgão de Pessoal, OM de Origem', info: '—', laudo: 'Apto para o SAM com restrições (...) em prorrogação...' });
    expect(destinatariosDaMensagem(f, 'Apto', { vinculo: 'Temporário' })).toMatchObject(DN);
  });

  it('VDF: militar da ativa e temporário (finalidade -MILITAR; sem tradução automática de nome)', () => {
    const f = 'VERIFICAÇÃO DE DEFICIÊNCIA FUNCIONAL - MILITAR';
    expect(destinatariosDaMensagem(f, 'Apto com restrições por 90 dias', { vinculo: 'Carreira' })).toMatchObject({ para: 'Órgão de Pessoal', info: 'OM de Origem' });
    expect(destinatariosDaMensagem(f, 'Incapaz temporariamente, necessitando de 30 dias de LTS', { vinculo: 'Carreira' })).toMatchObject({ para: 'SDP', info: 'Órgão de Pessoal, OM de Origem' });
    expect(destinatariosDaMensagem(f, 'Incapaz definitivamente para o exercício da especialidade', { vinculo: 'Carreira' })).toMatchObject(OP__OM);
    expect(destinatariosDaMensagem(f, 'Apto com restrições por 90 dias', { vinculo: 'Temporário' })).toMatchObject({ para: 'SDP', info: 'DPM, OM de Origem' });
    expect(destinatariosDaMensagem(f, 'Incapaz temporariamente para o SMV', { vinculo: 'Carreira' })).toMatchObject(DN); // serviço do laudo prevalece
    expect(destinatariosDaMensagem(f, 'Apto com restrições', { inspecionado: '1T (RM2-Md) 12.3456.78 FULANO' })).toMatchObject({ para: 'SDP' });
    expect(destinatariosDaMensagem(f, 'Apto com restrições por 90 dias')).toBeNull(); // sem vínculo e sem serviço no laudo
  });

  it('VDF - Servidor Civil e VDF - SMI são finalidades próprias (sem sufixo automático)', () => {
    expect(destinatariosDaMensagem('VERIFICAÇÃO DE DEFICIÊNCIA FUNCIONAL - SERVIDOR CIVIL', 'Incapaz definitivamente para o SPG', { vinculo: 'Carreira' })).toMatchObject(OP__OM);
    for (const l of ['Apto A', 'Incapaz B1', 'Incapaz B2', 'Incapaz C']) {
      expect(destinatariosDaMensagem('VERIFICAÇÃO DE DEFICIÊNCIA FUNCIONAL - SMI', l, { vinculo: 'Temporário' }), l).toMatchObject({ para: 'DN', info: 'OM de Origem', regra: 'tabela' });
    }
  });
});

describe('busca pelas chaves (resposta da IA)', () => {
  it('chaves literais ou com variação de caixa/acento', () => {
    expect(destinatariosPorChaves('BENEFÍCIO - ISENÇÃO DE PAGAMENTO DE IMPOSTO DE RENDA - MILITAR', 'Inativo', 'Any')).toMatchObject(INATIVOS);
    expect(destinatariosPorChaves('beneficio - isencao de pagamento de imposto de renda - militar', 'inativo', 'qualquer')).toMatchObject(INATIVOS);
    expect(destinatariosPorChaves('TÉRMINO DE INCAPACIDADE', 'Carreira', 'Apto para o SAM')).toMatchObject({ info: 'SDP, OM de Origem' });
  });
  it('chave inexistente → null (a IA não inventa destinatário)', () => {
    expect(destinatariosPorChaves('Finalidade inventada', 'Carreira', 'Any')).toBeNull();
    expect(destinatariosPorChaves('TÉRMINO DE INCAPACIDADE', 'Carreira', 'Laudo inventado')).toBeNull();
  });
});

describe('auxiliares', () => {
  it('tipo do laudo ignora período e "em prorrogação"', () => {
    expect(tipoDoLaudo('Apto com restrições por 90 dias')).toBe('apto_restricoes');
    expect(tipoDoLaudo('Apto para o SAM com restrições por 90 dias, em prorrogação')).toBe('apto_restricoes');
    expect(tipoDoLaudo('Inapto com restrições')).toBeNull();
    expect(tipoDoLaudo('Continua incapaz temporariamente para o SAM')).toBe('incapaz_temporario');
    expect(tipoDoLaudo('Incapaz definitivamente para o SAM')).toBe('incapaz_definitivo');
  });
  it('posto enviado à IA sem NIP e nome', () => {
    expect(postoDoInspecionado('1T (RM2-Md) 12.3456.78 FULANO DE TAL')).toBe('1T (RM2-Md)');
    expect(postoDoInspecionado('3SG-EF 12345678 BELTRANO')).toBe('3SG-EF');
  });
});
