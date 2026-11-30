# Termo de Cientificação de Recurso — IS para conclusão de Curso de Formação (plano)

> Execução nativa. Design aprovado em conversa (30/11/2026): tipo novo no "Gerar Documento ▾", só para essa finalidade.

**Goal:** Novo documento da IS "Termo de Cientificação de Recurso" (tipo `termoCursoFormacao`): mesmo layout do Termo de Recurso, título "TERMO DE CIENTIFICAÇÃO DE RECURSO - <FINALIDADE>", declaração sem "pela JSD/COM3ºDN" e como única observação o texto da alínea "b" do item 17.13.3 da DGPM-406.

## Global Constraints
- Aparece só em IS da finalidade "IS para conclusão de Curso de Formação" com Nº do TIS e laudo inapto (também depois de finalizada); perfis iguais aos do Termo de Recurso; assina o Presidente com rubrica.
- Observação (exata): Conforme o disposto na alínea "b" do item 17.13.3 da DGPM-406 (9ª Revisão), os requerimentos serão dirigidos ao Titular do SDP, via Titular da OM do Aluno e deverão tramitar por Ofício com acesso restrito, acompanhados do resultado do exame de contraprova, sendo deferidos aqueles cujo laudo for negativo, recebendo o pertinente laudo de aptidão.
- O Termo de Recurso atual não muda (continua só em Verificações/Benefícios).

## Tasks
1. `utils/documentosIS.ts`: tipo, rótulo, perfis, `ehCursoFormacao`, `laudoInapto`, `termoCursoFormacaoCabe`, visibilidade, motivo, após finalizada — testes em `utils/__tests__/visibilidadeDocumentosIS.test.ts`.
2. `servidor/documentos/is/termoRecurso.ts` (montagem reutilizável) + `termoCursoFormacao.ts` (gerador) + `registro.ts` — testes em `utils/__tests__/termoCursoFormacao.test.ts`.
3. Front: `FormTermoCursoFormacao.tsx`, `registro.tsx`, ícone na Início; `tsc`, suíte, `check:ds`.
