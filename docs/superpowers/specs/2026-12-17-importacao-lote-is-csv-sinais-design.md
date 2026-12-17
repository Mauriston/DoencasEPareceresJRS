# Importação em lote de IS (CSV do SINAIS) — redesenho

## Intenção
Reformular "Importar IS em lote (CSV)" (Inspeções de Saúde) para aceitar o CSV exportado direto do
SINAIS (hoje o formato aceito é outro e o usuário nem consegue montar o arquivo certo — erro
"Esta operação não é permitida em células de colunas com tipo." ao tentar adaptar manualmente).
Também aceitar vários arquivos de uma vez (drag-and-drop) e, quando o inspecionado da linha não
estiver cadastrado, criar um cadastro parcial e sinalizá-lo como pendência do Admin.

## Formato do CSV do SINAIS (dado, não a inventar)
Colunas: `Código`, `Finalidade`, `Inspecionado`, `AMP`, `Situação`, `Início`, `Laudo`, `TIS`.
- Encoding **ISO-8859-1** (Excel/SINAIS), não UTF-8 — hoje `ImportarInspecionadosCsv` já faz esse
  fallback (`t.includes('�') → windows-1252`); aqui adotamos o mesmo padrão testando também 8859-1.
- `Inspecionado` é uma única célula **multilinha**: 1ª linha = nome; linhas seguintes em branco/tabs;
  perto do fim, uma linha "NIP 00000000" (há um caractere invisível/NBSP sobrando após o número); a
  última linha é só "(PG)" — o posto/graduação entre parênteses (`AM`, `GR`, `CB`, `2SG`, `SO`,
  `Outros` = sem posto reconhecido, civil/dependente/pensionista sem NIP).
- `Início` = data de abertura da IS (`dataAbertura`). `Laudo` = data do laudo/entrevista (como no
  formato antigo). `TIS` = nº do TIS (texto, ex. `026.000.69263`) — presença/ausência dele (e não o
  texto de `Situação`, que no SINAIS é o status interno do fluxo de assinatura, ex. "Pendente
  Assinaturas", "TIS Assinado") decide se a linha é aberta ou finalizada.

## Resultado (o que passa a existir)
1. Drawer "Importar IS em lote" com área de arrastar-e-soltar (ou escolher) **um ou mais** `.csv`;
   cada arquivo é lido e as linhas de todos entram numa prévia só (mesma lógica de aceitas/ignoradas
   de hoje), com o nome do arquivo de origem na linha para rastreio em caso de erro.
2. Parser novo (`utils/importacaoLoteIS.ts`) para as colunas acima, com extração de nome/NIP/P-G da
   célula `Inspecionado`.
3. Regra de finalização por `TIS` (não mais por `Situação`):
   - `TIS` vazio → IS **Aberta**, `dataAbertura = Início`, sem laudo/entrevista.
   - `TIS` preenchido → IS **Finalizada** (`tis_assinado`), mesmo sem DS-1a: laudo = 1º modelo "apto"
     padrão da finalidade (como hoje); `Laudo` (data) vira `dataLaudo`/`dataEntrevista`/`dataConclusao`;
     entrevista ocupa o 1º horário livre do perito naquele dia (lógica atual de
     `slotsLivresDoDia`/turnos); **sem horário livre, usa um horário do turno mesmo que já ocupado**
     (overbooking) — são todas IS do passado (já com TIS assinado), não há agenda real a proteger.
     Se `Laudo` vier vazio, usa `Início` no lugar (mantém a IS historicamente consistente).
4. Perito/AMP:
   - `AMP` no formato antigo `MPI/HNRE <nome>` → casa com o perito do app (como hoje, `peritoDoAmp`).
   - `AMP` = `JRS/HNRE` (ou com sufixo tipo `JRS/HNRE ... JSD/COM3ªDN` — usa só a 1ª junta) **e IS
     finalizada** → perito = **CT (Md) Mauriston** (fixo, é o Presidente da JRS).
   - `AMP` = `JRS/HNRE` **e IS aberta**, com `Início` igual a hoje ou futura → a linha ganha, na
     própria prévia, um seletor de **data de agendamento** + **perito** (lista de peritos do app);
     só pode ser marcada para importar depois de ambos escolhidos (vira a entrevista/`dataEntrevista`
     da IS, agendada normalmente — não é uma IS do passado, então passa pela checagem de horário
     livre de verdade, sem overbooking).
   - `AMP` = `JRS/HNRE` e IS aberta com `Início` passada → trata como o caso 2 (perito Mauriston,
     sem perguntar), pois é também um registro histórico — não há e-mail de abertura nem agendamento
     pendente em nenhum dos casos (`emailsDispensados` como hoje).
5. Finalidade: tenta `acharFinalidade` (hoje, determinístico/prefixo) primeiro; sem match, chama uma
   vez por arquivo o Gemini (`services/geminiAI.ts`, no padrão de `services/sinaisIA.ts`) com a lista
   de finalidades do app e o conjunto de textos de `Finalidade` sem match, pedindo a mais próxima (ou
   nenhuma); input e output cacheados por texto para não repetir chamada em linhas iguais.
6. Inspecionado não cadastrado (por NIP):
   - NIP ausente/ilegível (ex. "(Outros)" sem NIP) → linha ignorada, motivo "sem NIP: cadastre o
     inspecionado manualmente" (não há como gerar o id do cadastro, que é o NIP).
   - NIP presente e não encontrado na base → cria automaticamente um `MilitarDoc` parcial: `nip`,
     `nome`, `pgq` (sigla do posto extraída, ex. `AM`), `inspecionado` (`montarInspecionado`),
     `ativo: true`, campo novo `cadastroPendente: true`, e `om`/`vinculo` (→ `temporario`) **em
     branco** — nenhum dos dois assume padrão. A IS da linha é gravada normalmente, ligada a esse
     cadastro.
   - Cadastros assim criados entram no card "Pendências" do Admin (novo item, 1 por cadastro:
     "Completar cadastro — NOME"), que abre a Ficha do inspecionado já com o drawer de edição
     (`MilitarEdicao`) aberto e os campos obrigatórios que faltam (`om` e `vínculo`, já que nenhum
     dos dois veio preenchido) destacados com um estilo de aviso (borda/texto `gold`, já usado
     noutros destaques do app) — só os obrigatórios, nunca os opcionais.
7. Relatório final (como hoje): gravadas / sem horário (não deve mais ocorrer, mas mantém o aviso se
   acontecer) / falhas, mais um resumo "N cadastros pendentes criados".

## Escopo / não-objetivos
- Não mexe na importação "IS por foto" nem na "Importar inspecionados (CSV)" (cadastro em lote
  dedicado) — são fluxos independentes; este import só cria cadastro **mínimo e marcado como
  pendente** quando falta na base, nunca edita um cadastro já existente.
- Não tenta inferir sexo, OM, vínculo, quadro/especialidade do inspecionado: ficam para o Admin
  completar via pendência.
- Não oferece desfazer importação em lote (como hoje); erro de digitação vira edição manual depois.
- Não paraleliza upload com progresso por arquivo — cada arquivo é só lido e concatenado; "gravar" é
  um lote único (mesma barra de progresso de hoje).

## Decisões já tomadas (não rediscutir)
- Critério de finalizar = presença de `TIS`, não o texto de `Situação`.
- Fonte de nome/NIP/posto = célula `Inspecionado` (parse por linha), não colunas novas.
- Overbooking (reaproveitar horário ocupado) só se aplica às IS finalizadas do próprio lote (sempre
  passado); IS aberta nunca ocupa horário sozinha neste import (fica sem entrevista, como hoje).
- Encoding do arquivo: ISO-8859-1/Windows-1252 com fallback UTF-8 (mesmo padrão já usado no import
  de inspecionados).
- Perito default `JRS/HNRE` → CT (Md) Mauriston é fixo no código (é o Presidente da Junta); não um
  campo de configuração.

## Decisões do portão (confirmadas, não rediscutir)
1. IS aberta com `AMP` "JRS/HNRE" e `Início` hoje/futuro: a linha ganha seletor de **data +
   perito** na própria prévia (ver item 4 acima) — sem isso, não entra no lote a importar.
2. Cadastro parcial criado: `om` **e** `vínculo` ficam em branco e são os dois campos destacados
   como pendência na Ficha (nenhum padrão é assumido).
3. Finalidade sem casamento determinístico: usa Gemini (infra de `sinaisIA.ts`) e mostra "finalidade
   via IA: confira" na linha.

## Quebra em tarefas (BUILD, após aprovação)
1. `utils/importacaoLoteIS.ts`: novo parser da célula `Inspecionado` (nome/NIP/posto) + leitor CSV
   com as colunas do SINAIS + ajuste da regra de finalização (TIS-driven) e do mapeamento AMP→perito
   (JRS/HNRE finalizada → Mauriston; JRS/HNRE aberta e futura/hoje → ignorada com motivo, conforme
   decisão do item 1 acima) + overbooking no fallback de horário.
2. `services/firestoreInspecoes.ts` / `services/firestoreMilitares.ts`: `importarLoteIS` passa a
   também criar os `MilitarDoc` parciais (`cadastroPendente: true`) que faltarem, na mesma
   transação/lote, e retornar quantos cadastros foram criados.
3. IA de finalidade: `services/sinaisIA.ts` (ou arquivo novo `services/finalidadeIA.ts`) com uma
   função que recebe a lista de finalidades do app + textos não casados e devolve o melhor match (ou
   null) por texto.
4. `components/inspecoes/ImportarLoteISDialog.tsx`: input de arquivo com `multiple` + drag-and-drop
   (padrão de `EnviarPdfHome.tsx`), textos atualizados, resumo com "N cadastros pendentes criados".
5. `components/home/Pendencias.tsx` / `components/Home.tsx`: novo tipo de pendência "Completar
   cadastro" por `MilitarRecord` com `cadastroPendente`, abrindo a Ficha com `MilitarEdicao` já
   aberta e os campos faltantes destacados.
6. `components/Militares.tsx` (`MilitarEdicao`): prop `destacar?: string[]` (nomes de campo) para
   aplicar estilo de aviso nesses campos; ao salvar com sucesso, remove `cadastroPendente`.
7. Testes unitários (vitest) do parser novo (`utils/__tests__/importacaoLoteIS.test.ts`): célula
   `Inspecionado` com variações (sem NIP, "(Outros)", posto truncado), TIS vazio/preenchido,
   overbooking, AMP JRS/HNRE finalizada/aberta.

## Critérios de aceitação
- [ ] Arrastar 2 arquivos CSV reais do SINAIS (incluindo o anexo de exemplo) resulta numa prévia só,
  sem erro de leitura, com encoding correto (acentos certos).
- [ ] Linha com `TIS` preenchido vira IS finalizada com laudo apto padrão, `dataEntrevista`/
  `dataConclusao` = `Laudo` (+ horário), mesmo em dia cheio (overbooking) ou fora do turno do perito.
- [ ] Linha com `TIS` vazio vira IS aberta com `dataAbertura = Início`.
- [ ] `AMP` "JRS/HNRE" finalizada é atribuída a CT (Md) Mauriston sem perguntar nada.
- [ ] NIP não cadastrado (mas presente) cria o cadastro parcial e a IS; o cadastro aparece no card
  de Pendências do Admin; clicar nele abre a Ficha com o campo OM destacado para completar.
- [ ] NIP ausente na célula `Inspecionado` é ignorado com motivo claro, sem travar o restante do lote.
- [ ] Finalidade com grafia diferente da do app (mas presente na lista) é casada via IA quando o
  determinístico falha, e a linha mostra aviso "finalidade via IA".
- [ ] Nenhum e-mail de abertura/agendamento fica pendente para as IS importadas por este fluxo.
