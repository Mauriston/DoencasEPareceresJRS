import { describe, expect, it } from 'vitest';
import { emailsDoCadastro } from '../emailsInspecionado';

describe('emailsDoCadastro', () => {
  it('os dois e-mails, institucional primeiro', () => {
    expect(emailsDoCadastro({ email: 'Fulano@marinha.mil.br ', emailPessoal: 'fulano@gmail.com' })).toEqual(['fulano@marinha.mil.br', 'fulano@gmail.com']);
  });
  it('sem repetição, ignorando vazios e inválidos', () => {
    expect(emailsDoCadastro({ email: 'a@b.com', emailPessoal: 'A@B.com' })).toEqual(['a@b.com']);
    expect(emailsDoCadastro({ email: '', emailPessoal: 'x@y.com' })).toEqual(['x@y.com']);
    expect(emailsDoCadastro({ email: 'invalido' })).toEqual([]);
    expect(emailsDoCadastro(undefined)).toEqual([]);
  });
});
