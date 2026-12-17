import { describe, it, expect } from 'vitest';
import { documentoISVisivel, motivoDocumentoISIndisponivel, perfilCompetenteIS, termoCursoFormacaoCabe, termoRecursoCabe, TAG_LAUDO_PERICIAL_PENDENTE } from '../documentosIS';

const MED = 'user_medicos';
const base = { situacao: 'andamento', amp: 'JRS', finalidade: 'Controle Periódico de Saúde', grupoFinalidade: 'Verificações e Términos', laudo: '', tis: '' };
const NAO = 'Não apresenta histórico médico de doença especificada na Lei no 7.713/1988.';
const HIST = 'Tem histórico médico de Neoplasia Maligna (C50.9), doença especificada na Lei no 7.713/1988.';
const BEN = { situacao: 'finalizada', amp: 'JRS', finalidade: 'Isenção de Imposto de Renda', grupoFinalidade: 'Benefícios', tis: '025.001.1' };

describe('visibilidade dos documentos da IS (oculta, não desabilita)', () => {
  it('Declaração de Comparecimento: só IS em andamento', () => {
    expect(documentoISVisivel('declaracaoComparecimento', MED, base)).toBe(true);
    expect(documentoISVisivel('declaracaoComparecimento', MED, { ...base, situacao: 'aberta' })).toBe(false);
    expect(documentoISVisivel('declaracaoComparecimento', MED, { ...base, situacao: 'finalizada' })).toBe(false);
  });
  it('Solicitação de Exames: em andamento e sem laudo', () => {
    expect(documentoISVisivel('solicitacaoExames', MED, base)).toBe(true);
    expect(documentoISVisivel('solicitacaoExames', MED, { ...base, laudo: 'Apto' })).toBe(false);
  });
  it('Papeleta: em andamento, JRS, VDF/Término, sem laudo', () => {
    const vdf = { ...base, finalidade: 'Verificação de Deficiência Funcional' };
    expect(documentoISVisivel('papeletaDispensa', MED, vdf)).toBe(true);
    expect(documentoISVisivel('papeletaDispensa', MED, { ...vdf, laudo: 'Incapaz' })).toBe(false);
    expect(documentoISVisivel('papeletaDispensa', MED, { ...vdf, amp: 'MPI' })).toBe(false);
    expect(documentoISVisivel('papeletaDispensa', MED, base)).toBe(false);
  });
  it('Termo de Recurso: exige TIS e o laudo certo por grupo', () => {
    const ver = { ...base, situacao: 'finalizada', tis: '025.001.1' };
    expect(termoRecursoCabe({ ...ver, laudo: 'Apto com restrições por 30 dias' })).toBe(true);
    expect(termoRecursoCabe({ ...ver, laudo: 'Apto' })).toBe(true);
    expect(termoRecursoCabe({ ...ver, laudo: 'Incapaz definitivamente para o SAM' })).toBe(true);
    expect(termoRecursoCabe({ ...ver, laudo: 'Incapaz temporariamente' })).toBe(false);
    expect(termoRecursoCabe({ ...ver, laudo: 'Apto', tis: '' })).toBe(false);
    expect(termoRecursoCabe({ ...BEN, laudo: NAO })).toBe(true);
    expect(termoRecursoCabe({ ...BEN, laudo: HIST })).toBe(false);
  });
  it('Laudo Pericial: só finalizada de Isenção de IR com a tag pendente; some ao gerar (tag removida)', () => {
    const pend = { ...BEN, laudo: HIST, tags: [TAG_LAUDO_PERICIAL_PENDENTE] };
    expect(documentoISVisivel('laudoPericial', 'user_secretaria', pend)).toBe(true);
    expect(documentoISVisivel('laudoPericial', 'user_secretaria', { ...pend, tags: [] })).toBe(false);
    expect(documentoISVisivel('laudoPericial', 'user_secretaria', { ...pend, laudo: NAO, tags: [] })).toBe(false);
    expect(documentoISVisivel('laudoPericial', 'user_secretaria', { ...pend, situacao: 'andamento' })).toBe(false);
  });
  it('competência: user_medicos_mpi só na própria junta; user_medicos e admin também atendem o MPI (extensão permanente)', () => {
    expect(perfilCompetenteIS('user_medicos', 'JRS')).toBe(true);
    expect(perfilCompetenteIS('user_medicos', 'MPI')).toBe(true);
    expect(perfilCompetenteIS('user_medicos_mpi', 'MPI')).toBe(true);
    expect(perfilCompetenteIS('user_medicos_mpi', 'JRS')).toBe(false);
    expect(perfilCompetenteIS('admin', 'MPI')).toBe(true);
  });
  it('o perito da própria IS pode agir mesmo sendo do outro AMP (ex.: médico do MPI perito de uma IS da JRS)', () => {
    expect(perfilCompetenteIS('user_medicos', 'MPI', true)).toBe(true);
    expect(perfilCompetenteIS('user_medicos_mpi', 'JRS', true)).toBe(true);
    expect(perfilCompetenteIS('user_medicos_mpi', 'JRS', false)).toBe(false);
    expect(perfilCompetenteIS('user_medicos_mpi', 'JRS')).toBe(false);
  });
});

describe('Termo de Cientificação de Recurso (IS para conclusão de Curso de Formação)', () => {
  const cf = { situacao: 'andamento', amp: 'MPI', finalidade: 'IS para conclusão de Curso de Formação', grupoFinalidade: 'Outros', laudo: 'Inapto para Conclusão de Curso de Formação', tis: '026.000.1' };
  it('cabe com Nº do TIS e laudo inapto, só nessa finalidade', () => {
    expect(termoCursoFormacaoCabe(cf)).toBe(true);
    expect(termoCursoFormacaoCabe({ ...cf, laudo: 'Apto para Conclusão de Curso de Formação' })).toBe(false);
    expect(termoCursoFormacaoCabe({ ...cf, laudo: '' })).toBe(false);
    expect(termoCursoFormacaoCabe({ ...cf, tis: '' })).toBe(false);
    expect(termoCursoFormacaoCabe({ ...cf, finalidade: 'Controle trienal', grupoFinalidade: 'Verificações e Términos' })).toBe(false);
  });
  it('aparece no menu (também finalizada) para os perfis do Termo de Recurso; o Termo de Recurso comum não aparece', () => {
    expect(documentoISVisivel('termoCursoFormacao', 'user_medicos_mpi', cf)).toBe(true);
    expect(documentoISVisivel('termoCursoFormacao', 'user_secretaria', { ...cf, situacao: 'finalizada' })).toBe(true);
    expect(documentoISVisivel('termoCursoFormacao', 'user_medicos_geral', cf)).toBe(false);
    expect(documentoISVisivel('termoCursoFormacao', 'admin', { ...cf, laudo: 'Apto' })).toBe(false);
    expect(documentoISVisivel('termoRecurso', 'admin', cf)).toBe(false);
  });
  it('servidor e menu usam o mesmo motivo de indisponibilidade', () => {
    expect(motivoDocumentoISIndisponivel('termoCursoFormacao', cf)).toBeNull();
    expect(motivoDocumentoISIndisponivel('termoCursoFormacao', { ...cf, finalidade: 'Controle trienal' })).toMatch(/Curso de Formação/);
    expect(motivoDocumentoISIndisponivel('termoCursoFormacao', { ...cf, laudo: 'Apto' })).toMatch(/inapto/i);
    expect(motivoDocumentoISIndisponivel('termoCursoFormacao', { ...cf, tis: '' })).toMatch(/TIS/);
  });
});
