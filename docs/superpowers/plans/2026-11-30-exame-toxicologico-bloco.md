# Transcrição íntegra do exame toxicológico em bloco de código — plano

> Execução nativa (escolhida pelo usuário). Design aprovado em conversa (30/11/2026): sem doc de spec separado.

**Goal:** Exames toxicológicos enviados na aba Exames da Ficha são transcritos na íntegra (cabeçalho, laboratório, identificação com CPF/RG, amostra, janela, datas, procedimento, método, tabela com triagem/confirmação, rodapé, assinatura) e mostrados num único bloco de código; o Copiar leva o texto entre cercas ```.

**Architecture:** regras puras em `utils/examesIS.ts` (detecção, instruções da IA, limpeza da leitura) e `utils/examesFicha.ts` (texto copiável); `services/examesIS.ts` junta as instruções ao prompt; `PainelDocumentoIS.tsx` renderiza o bloco.

## Global Constraints
- Só a aba Exames/Atestados da Ficha (envio de candidatos de concurso não muda). Exames já gravados não são retranscritos (com `valores` seguem na grade).
- Toxicológico novo: `texto` = laudo inteiro, sem `valores`; a instrução vale no lugar da regra "desprezar cabeçalho e rodapé"; CPF e RG entram (decisão do usuário).
- Copiar: o texto entre cercas ``` (decisão do usuário).
- Detecção: `titulo` ou `exameMinimo` com "toxicolog" (sem acento/caixa).

## Tasks
1. `ehToxicologico`, `INSTRUCOES_TOXICOLOGICO`, `itensDaLeitura` sem `valores` em toxicológico com texto — testes em `utils/__tests__/examesIS.test.ts`.
2. `textoTranscricaoItem` com cercas para toxicológico com texto — testes em `utils/__tests__/examesFicha.test.ts`.
3. `services/examesIS.ts` (usa `INSTRUCOES_TOXICOLOGICO`) e `PainelDocumentoIS.tsx` (bloco `<pre>` monoespaçado com rolagem horizontal, só toxicológico com texto e sem `valores`); `tsc`, suíte, `check:ds`.
