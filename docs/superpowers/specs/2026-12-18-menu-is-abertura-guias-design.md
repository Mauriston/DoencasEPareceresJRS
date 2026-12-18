# Menu ⋮ da IS: e-mail de abertura e guias de exames (manual, por linha)

## 1. Resultado

No menu ⋮ de cada linha da tabela "Inspeções de Saúde" (`components/Inspecoes.tsx`,
função `itensDe`), três itens novos, cada um só visível quando elegível e some assim que
feito:

1. **"Enviar e-mail de abertura"** — IS "Aberta" (situação `aberta`: status `aberta`,
   `atrasada` ou `realizando_exames`) sem e-mail de abertura ainda enviado. Abre o
   `EnviarAberturaDialog` já existente. Some assim que o envio é registrado
   (`emailAberturaEnviadoEm`/`emailAberturaPara`).
2. **"Gerar guias de exames"** — IS "Aberta", "Agendada" ou "Reagendada", finalidade
   com exames mínimos (mesmo critério do `GuiasExamesCard`: `casarFinalidadeAnexoO` +
   `finalidadeTemExamesMinimos`, sem IA) e `guiasExames` ainda vazio. Abre o
   `GerarGuiasDialog` já existente, manual (sem `automatico`). Ao gerar com sucesso,
   pergunta "Enviar guias por e-mail?" (`EnviarGuiasDialog` com `perguntar`). Se não
   gerar (motivo), só avisa. Some assim que `guiasExames` existir.
3. **"Enviar e-mail com exames"** — mesma janela de status do item 2, com
   `guiasExames` já preenchido e ainda não enviado ao inspecionado
   (`!guiasEnviadasAoInspecionado`). Abre o `EnviarGuiasDialog` direto na escolha de
   destinatário (sem `perguntar`, sem `destino` fixo — igual ao botão "Enviar por
   e-mail" do `GuiasExamesCard`). Some assim que enviado.

## 2. Escopo / não-objetivos

- Só a tabela de Inspeções de Saúde. **Não** mexe no menu "Mais ações da ficha" do
  topo da página Inspecionados (pedido retirado pelo usuário no meio da conversa).
- Reaproveita os três dialogs já existentes (`EnviarAberturaDialog`,
  `GerarGuiasDialog`, `EnviarGuiasDialog`) sem alterar o comportamento deles.
- Não cria pendências novas na Início (as pendências de lote já existem, de uma
  sessão anterior).
- Não cria permissões novas: reaproveita `inspecoes.enviarEmails` (itens 1 e 3) e
  `inspecoes.cadastrar` (item 2) — o mesmo par que já libera essas ações no
  `GuiasExamesCard`/`PosCriacaoIS`. Só os **rótulos** dessas duas permissões, na
  página de Administração › Permissões, ganham uma frase citando o menu ⋮ da IS.

## 3. Restrições

- Seguir a convenção de estado/dialogs já usada em `Inspecoes.tsx` (um `useState`
  por dialog, renderização condicional no fim do JSX, `avisar(msg, tom)` para o
  toast).
- `guiasPendenteLote`/`guiasEnvioPendenteLote` (`utils/pendenciasHomeIS.ts`) já
  fazem uma checagem parecida ("tem exames mínimos e falta gerar/enviar"), mas
  amarrada a `importadaEmLote` e à situação estritamente `'aberta'`. Aqui a janela
  é mais ampla (inclui Agendada/Reagendada) e vale para qualquer IS, lote ou não.

## 4. Decisões anteriores

- Os três dialogs não mudam de assinatura nem de comportamento interno.
- `aguardaAgendamento(status)` (`utils/inspecoes.ts`) já define "aberta sem
  agendamento" como `status === 'aberta' || status === 'realizando_exames'`.

## 5. Decisões deste portão

- Novo helper puro em `utils/inspecoes.ts`: `statusComGuiasExames(status) =
  aguardaAgendamento(status) || status === 'agendada' || status === 'reagendada'`
  (cobre "Aberta, Agendada ou Reagendada"; exclui Faltou e as demais fases de
  andamento, onde as guias já perderam o sentido).
- Reaproveitar as permissões existentes (`inspecoes.enviarEmails`,
  `inspecoes.cadastrar`) em vez de criar permissões novas — mesmo par que já
  governa essas ações no `GuiasExamesCard`. Os rótulos em
  `config/permissions.ts` são atualizados para citar o menu ⋮.
- "Gerar guias de exames": critério de elegibilidade igual ao `GuiasExamesCard`
  (casamento exato com o Anexo O, sem a IA de identificação de finalidade que o
  fluxo automático de abertura usa) — mantém o item previsível (não aparece/some
  por causa de uma chamada de IA em segundo plano).

## 6. Quebra em tarefas

1. `utils/inspecoes.ts`: helper `statusComGuiasExames` + teste.
2. `Inspecoes.tsx`: 3 itens novos em `itensDe` (com as condições acima) + estados
   (`enviandoAbertura`, `gerandoGuias`, `enviandoGuiasEmail`) + render dos 3
   dialogs, incluindo a sequência "gerou → pergunta enviar por e-mail" entre
   `GerarGuiasDialog` e `EnviarGuiasDialog`.
3. `config/permissions.ts`: atualizar os rótulos de `inspecoes.enviarEmails` e
   `inspecoes.cadastrar`.
4. Testes do helper novo; `tsc`/`vitest`/`build`.

## 7. Critérios de aceitação

1. IS com situação `aberta` (aberta/atrasada/realizando_exames) sem e-mail de
   abertura enviado mostra "Enviar e-mail de abertura" no ⋮; depois de enviado,
   some.
2. IS Aberta/Realizando Exames/Agendada/Reagendada, finalidade com exames
   mínimos, sem `guiasExames`: mostra "Gerar guias de exames"; depois de geradas,
   some.
3. Ao gerar com sucesso, pergunta Sim/Não "Enviar guias por e-mail?"; Sim abre a
   escolha de destinatário (inspecionado/SEC-JRS).
4. Mesma janela de status, com `guiasExames` já preenchido e ainda não enviado
   ao inspecionado: mostra "Enviar e-mail com exames"; depois de enviado, some.
5. Nenhuma permissão nova: `inspecoes.enviarEmails` e `inspecoes.cadastrar`
   continuam sendo as que liberam esses itens, com o rótulo delas em
   Administração › Permissões citando o menu ⋮.
6. `tsc`, `vitest` e `npm run build` passam.
