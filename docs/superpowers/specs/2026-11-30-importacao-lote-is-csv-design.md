# Importação em lote de IS finalizadas (CSV) — design curto

## Intenção
Registrar de uma vez IS já concluídas (histórico) a partir de planilha CSV (colunas: IS, Finalidade, Nome, NIP, AMP, Situação, Início, Laudo, TIS), sem gerar pendências de e-mail.

## Metas
- Botão próprio na página Inspeções, exclusivo do Admin.
- Pré-visualização (importa / ignorada + motivo) antes de gravar; relatório final.
- Toda IS importada fica Finalizada (status "TIS assinado"), mesmo sem DS-1a, só com Nº do TIS.
- Data Laudo → dataLaudo, dataEntrevista e dataConclusao.
- Laudo: primeiro modelo apto de `laudosPermitidos` da regra da finalidade/vínculo (`data/formasConclusaoIS.json`, `utils/validacaoLaudo.ts`) para Controle Periódico, Licenciamento, Prorrogações e equivalentes; demais finalidades ficam sem laudo e vão ao relatório.
- Perito: coluna AMP "MPI/HNRE <nome>" → perito do app (Júlio César, Mônica Virgínia, Mauriston, 1T Oliveira, 2T Cassundé), sem exigir que a data seja dia de atendimento dele.
- Sem pendência de e-mail de abertura nem de agendamento.

## Não-metas / anti-metas
- Não sobrescrever IS já cadastrada (pula). Não inventar laudo.
- Linha com inspecionado (NIP) não cadastrado, finalidade não reconhecida ou perito desconhecido: ignorada com motivo.

## Abordagens
1. **Reaproveitar `importarInspecao` + `acharFinalidade` (escolhida):** parser CSV puro em `utils/importacaoLoteIS.ts` (testável) + diálogo Admin. Menor risco, mesma gravação da "IS por foto".
2. Nova rota no servidor: mais código, sem ganho.
3. Apps Script/planilha: foge do app.

## Horário na agenda (decisão do Admin)
A entrevista ocupa, retroativamente, o primeiro slot livre do perito na Data Laudo/Entrevista (`slotsLivresDoDia` em `utils/disponibilidadeAgenda.ts`, com turno, bloqueios e slots já ocupados; reserva via `gravarComSlot`). Os slots tomados por linhas anteriores do mesmo lote entram no conjunto de ocupados. Sem slot livre (fim de semana, fora do turno, dia cheio): a IS é importada com a data e sem horário, e a linha aparece no relatório como "sem horário".

## Detalhes
- Dispensa de e-mail: ampliar `emailsDispensados` com tipo `abertura` e gravar `agendamento` e `abertura` dispensados nas IS importadas; `aberturaPendente` e a pendência de agendamento respeitam isso. Também `emailAberturaEnviadoEm`/pendências Home não devem listá-las (já são finalizadas).
- Permissão: `ehAdmin` (perfil 'admin') no botão, e checagem no handler.
- Testes unitários do parser/regras (vitest).

## Deixado ao construtor
Textos exatos da UI, tolerância de cabeçalhos/separador (`,` ou `;`), formato de data DD/MM/AAAA.
