# Minutar MSG: geração direta, seleção múltipla e rodapé da aba Mensagens

## Resultado
Na Ficha do inspecionado:
1. O botão "Minutar MSG" do cabeçalho passa a aparecer também quando há IS **não finalizada** com o campo
   **Nº do TIS preenchido** (não só IS finalizada/TIS assinado como hoje).
2. Clicar no botão não abre mais o dialog "Apenas ver / Ver e registrar": a minuta é gerada **e registrada
   na hora**, e o usuário é levado direto para a aba Mensagens, já com a mensagem recém-criada selecionada.
3. Havendo mais de uma IS elegível (sem mensagem registrada ainda), surge um dialog com **caixas de seleção**
   (múltipla escolha) para o usuário escolher para quais IS gerar a minuta — uma mensagem é registrada por
   IS escolhida.
4. Na aba Mensagens, o botão "Copiar tudo" sai do rodapé do painel do HISTÓRICO (barra lateral) e vai para o
   rodapé do painel PRINCIPAL (abaixo dos campos DE/PARA/INFO/ASSUNTO/TEXTO da mensagem em exibição).
5. Nesse mesmo rodapé, surge um botão secundário **"Atualizar minuta"** quando a IS ligada à mensagem em
   exibição foi editada (atualizadoEm) depois que a mensagem foi registrada (registradoEm). Ele gera e
   registra uma **nova** mensagem (a coleção é só-leitura depois de gravada — `firestore.rules` proíbe
   update), que passa a ser a mais recente no histórico e é selecionada automaticamente.

## Escopo / não-objetivos
- Não mexe no "Minutar MSG" da barra da IS em Inspeções de Saúde (`InspecaoDetalhe.tsx`/`mostraMinutaMsg`) —
  é um recurso **diferente**, só da página Inspeções de Saúde (drawer), fora de escopo.
- Não mexe em `minutaIncapacidadeDisponivel` nem em `mostraMinutaMsg` (usado só por `InspecaoDetalhe.tsx`).
- Não adiciona edição dos campos da minuta antes de registrar (continua gerada automaticamente, com a
  sugestão de IA para PARA/INFO quando a tabela do Anexo M não decide sozinha — igual a hoje).
- Não muda a minuta em lote (`MinutarMsgLoteDialog.tsx`, Início da Secretaria) — fluxo próprio, fora de escopo.
- "Atualizar minuta" não edita o registro antigo (imutável) — cria um novo; o antigo continua no histórico.

## Restrições
- `firestore.rules`: `mensagensIS` tem `allow update: if false` — qualquer "atualização" de minuta é sempre
  um novo documento.
- `podeMinutarMsg` (utils/mensagensIS.ts) é usado também por `pendenciasHomeIS.ts` (`semMinutaMsg`), mas lá já
  é condicionado a `is.situacao === 'finalizada'` antes de chamar `podeMinutarMsg` — generalizar a regra para
  IS não finalizada ali não muda nada (a guarda de `situacao` já filtra antes).
- `InspecaoRecord.atualizadoEm` já existe e é tocado em todo update de IS (services/firestoreInspecoes.ts) —
  dá para comparar com `MensagemISRecord.registradoEm` sem migração de dados.

## Decisões anteriores (não se rediscute)
- A estrutura de campos da minuta (DE/PARA/INFO/ASSUNTO/TEXTO) e sua geração (`camposMinutaMsgIS`,
  `sugerirDestinatariosIA`) continuam as mesmas.
- Registrar (`registrarMensagemIS`/`registrarMensagemLote`) já existe e não muda de assinatura.

## Decisões deste portão
1. **Regra de elegibilidade generalizada** — `podeMinutarMsg` passa a ser:
   `is.status === 'tis_assinado' || (is.status !== 'cancelada' && !!is.tis?.trim())`
   — ou seja, deixa de exigir a finalidade/laudo específicos de "incapacidade definitiva para o SAM"
   (`minutaIncapacidadeDisponivel`) para o caso de IS não finalizada: basta o Nº do TIS estar preenchido,
   em qualquer finalidade, enquanto não cancelada.
2. Elegíveis para a seleção múltipla = IS que passam em `podeMinutarMsg` e que a pessoa é competente para
   (mesmo filtro de hoje, `isMinutaveis`), **sem mensagem registrada ainda** (mesmo conjunto de `msgPendentes`
   hoje). Se só 1, pula a seleção e gera direto. Se 0, o botão do cabeçalho não aparece (mesma regra de hoje
   para `alvoMinuta`/`podeMinutar`, só que com a nova `isMinutaveis`).
3. "Atualizar minuta": aparece apenas quando `is.atualizadoEm` (da IS ligada à mensagem aberta) é mais recente
   que `mensagem.registradoEm`. Clicar registra nova mensagem com os campos recalculados a partir do estado
   atual da IS (mesmo caminho de `preparar()`/`registrar()` de hoje) e seleciona a nova mensagem.
4. O dialog de seleção múltipla mostra finalidade + nº da IS de cada opção, com todas desmarcadas por padrão
   (usuário escolhe quais quer gerar agora); "Confirmar" desabilitado sem nenhuma marcada.

## Quebra em tarefas
1. `utils/mensagensIS.ts`: generalizar `podeMinutarMsg`; ajustar teste correspondente.
2. `components/ficha/inspecoes/MinutarMsgIS.tsx`: remover o dialog "ver/registrar"; vira direto
   gerar+registrar para 1 IS; adicionar modo de seleção múltipla (novo dialog de checkboxes) quando a
   Ficha passar mais de uma IS candidata.
3. `components/ficha/FichaInspecionado.tsx`: trocar `setMinutando(alvoMinuta)` por um fluxo que decide
   entre 1 IS (atual) ou várias (abre o novo seletor), usando `msgPendentes` como universo elegível.
4. `components/ficha/inspecoes/PainelMensagemIS.tsx`: adicionar rodapé com "Copiar tudo" (+ "Atualizar
   minuta" condicional); receber a IS correspondente (ou só os dois timestamps) como prop nova.
5. `components/ficha/FichaInspecionado.tsx`: remover o "Copiar tudo" do rodapé do `painelApoio` (histórico)
   e repassar a lógica de copiar/atualizar para o novo rodapé do painel principal.
6. Testes unitários (mensagensIS.test.ts) + `tsc`/`vitest`/`build`.

## Critérios de aceitação
- [ ] IS não finalizada com Nº do TIS preenchido (qualquer finalidade, status ≠ cancelada) entra em
      `isMinutaveis`/habilita o botão "Minutar MSG".
- [ ] Com exatamente 1 IS elegível sem mensagem: clique no botão gera e registra a minuta e navega para a
      aba Mensagens com ela selecionada, sem dialog intermediário.
- [ ] Com 2+ IS elegíveis sem mensagem: dialog de checkboxes aparece; ao confirmar com N marcadas, N
      mensagens são registradas e a aba Mensagens abre com a mais recente selecionada.
- [ ] Aba Mensagens: "Copiar tudo" está no rodapé do painel principal (não mais na barra lateral) e copia
      todos os campos da mensagem atual de uma vez.
- [ ] "Atualizar minuta" só aparece quando a IS foi editada depois do registro da mensagem atual; ao clicar,
      uma nova mensagem (com dados recalculados) é registrada e selecionada; a mensagem antiga permanece no
      histórico, inalterada.
- [ ] `npx tsc --noEmit`, `npx vitest run` e `npm run build` passam.
