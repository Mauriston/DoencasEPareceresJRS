// Ficheiro: utils/emailsInspecionado.ts
// E-mails do inspecionado no cadastro (militares/{id}): o institucional (`email`) e o pessoal (`emailPessoal`).
// Os e-mails automáticos ao inspecionado vão para TODOS os cadastrados (os dois, quando houver dois).

const EMAIL = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/;

/** E-mails válidos do cadastro, sem repetição, em minúsculas: institucional primeiro, depois o pessoal. */
export const emailsDoCadastro = (m?: { email?: unknown; emailPessoal?: unknown } | null): string[] =>
  Array.from(new Set([m?.email, m?.emailPessoal].map(e => String(e ?? '').trim().toLowerCase()).filter(e => EMAIL.test(e))));
