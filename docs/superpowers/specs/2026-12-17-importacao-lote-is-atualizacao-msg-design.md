# Importação em lote de IS (CSV): atualizar IS existentes + minuta MSG sem DS-1a

> Addendum de `2026-12-17-importacao-lote-is-csv-sinais-design.md` (já construído e mergeado).
> Este documento cobre só o que muda/acrescenta.

## Intenção

Hoje, ao importar um CSV cujo número de IS já está cadastrado, a linha é recusada ("IS já
cadastrada"). O pedido: atualizar a IS existente em vez de recusar — e, quando essa atualização
**finaliza pela primeira vez** uma IS que não tem Código DS-1A (o caso normal de IS importada/
atualizada em lote), tratar dois pontos específicos: (a) os e-mails de resultado/NAC ficam
pendentes (não dispensados); (b) perguntar se a MSG de resultado já foi enviada por fora do app e,
conforme a resposta, minutar e registrar automaticamente (com `[xxxxx]` no lugar do DS-1A) ou deixar
como pendência (minuta futura usa `[xxxxxx]` + aviso).

## Resultado

1. Linha do CSV com IS já cadastrada: em vez de recusada, atualiza a IS existente (merge-patch, como
   `importarInspecao` já faz — campo vazio do CSV não apaga o que já estava gravado).
2. IS existente **não finalizada** que a CSV finaliza agora (TIS preenchido): segue a mesma lógica de
   data/perito/laudo/overbooking já existente para criação, só que grava como atualização.
3. IS existente **já finalizada**: atualização segura, sem mexer em horário/laudo/entrevista já
   gravados (reimportar o mesmo CSV não causa churn de agenda nem apaga laudo).
4. Nessas finalizações por atualização (item 2), nenhum e-mail de resultado/NAC é dispensado — já é o
   comportamento atual (`emailsDispensados` só cobre `agendamento`); só confirmar com teste.
5. Quando há ao menos uma linha do item 2 no lote, a prévia pergunta **uma vez, para o lote inteiro**:
   "As MSGs de resultado dessas IS já foram enviadas (fora do app)?"
   - **Sim**: ao gravar, minuta de resultado é montada e **registrada automaticamente** (sem
     confirmação extra) para cada uma dessas IS, com `[xxxxx]` no lugar do Código DS-1A.
   - **Não**: nada é minutado agora; essas IS entram na pendência "Minuta MSG" (Início) mesmo sem
     DS-1A (hoje a pendência exige DS-1A preenchido). Quando a minuta for gerada depois (fluxo normal
     "Minutar MSG" da Ficha), aparece `[xxxxxx]` no lugar do DS-1A e um aviso na tela.

## Escopo / não-objetivos

- Não mexe na lógica de criação de IS nova (já construída) além de reaproveitá-la.
- Não resolve a minuta "de verdade" com o DS-1A real — isso continua manual, quando o código existir.
- Não adiciona pergunta por linha; é uma pergunta só, por lote (decisão já tomada no portão).
- Atualização de IS já finalizada não dispara pergunta de MSG nem agendamento novo (ver item 3).
- Não altera `MinutarMsgLoteDialog`/modelo m02 (mensagem de lote fixa, recurso à parte).

## Restrições

- Reaproveitar `importarInspecao(id, dados, atual, reservarSlot, opts)` — já faz merge-patch correto
  (campo vazio não apaga) e já marca `finalizadaEm` só se `atual.situacao !== 'finalizada'`.
- `registrarMensagemIS` (services/mensagensIS.ts) é o único jeito de registrar mensagem tramitada —
  reaproveitar, não duplicar.
- O placeholder "sem DS-1A" é o valor literal `'[xxxxx]'`/`'[xxxxxx]'` passado como campo `ds1a` para
  `camposResultadoDaIS`/`camposMensagemResultado` — essas funções já tratam `ds1a` não vazio como
  valor literal (só usam o genérico `[preencher: código DS-1A]` quando `ds1a` está vazio). Não precisa
  mexer nessas funções.

## Decisões anteriores (não rediscutir)

- Pergunta "MSG já enviada?" é **uma por lote** (não por linha) — confirmado no portão.
- Formato do CSV, cadastro parcial, IA de finalidade, overbooking de horário: já decididos e
  construídos na spec anterior; inalterados aqui.

## Decisões deste portão (a confirmar)

- Novo campo em `InspecaoDoc`: `ds1aPendenteLote?: boolean` — true quando a IS foi finalizada por
  atualização em lote sem DS-1A **e** a resposta do lote foi "MSG ainda não enviada". Usado só para
  (a) a pendência "Minuta MSG" aceitar essa IS mesmo com DS-1A vazio e (b) a tela "Minutar MSG" usar
  `[xxxxxx]` + aviso.
- `semMinutaMsg` (utils/pendenciasHomeIS.ts) ganha uma cláusula OR: `!!(is.ds1a||'').trim() ||
  is.ds1aPendenteLote`, no lugar de exigir só DS-1A preenchido. IS criadas (não atualizadas) pela
  importação em lote continuam sem essa pendência, como hoje (nunca ganham o flag).
- `ContextoLote.existentes: Set<string>` vira `Map<string, InspecaoRecord>` (id → registro atual).
- Repetição do mesmo nº de IS **dentro do mesmo lote** continua recusada, mas a mensagem muda de
  "IS já cadastrada" para "IS repetida no lote" (já que "cadastrada" deixou de ser recusa).

## Quebra em tarefas

1. **`utils/importacaoLoteIS.ts`**: `existentes` vira mapa; `proporLote` atualiza (não recusa) IS
   já cadastrada; ramo "já finalizada" (update seguro, sem recálculo de horário/laudo); ramo "finaliza
   agora" grava `atual` e, se aplicável, fica `pendente_resposta` (ou monta `minutaParaRegistrar`/
   `ds1aPendenteLote` conforme `ctx.respostaMsgJaEnviada`).
2. **`services/firestoreInspecoes.ts`**: `importarLoteIS` recebe `atual` por proposta (passa a
   `importarInspecao`) e, quando a proposta trouxer `minutaParaRegistrar`, registra a mensagem
   (best-effort; falha vira item do relatório, não interrompe o lote).
3. **`utils/pendenciasHomeIS.ts`**: `ISPendenciaHome.ds1aPendenteLote?: boolean`; `semMinutaMsg` com
   a cláusula OR.
4. **`components/ficha/inspecoes/MinutarMsgIS.tsx`**: ao montar a minuta de uma IS com
   `ds1aPendenteLote && !ds1a`, usa `ds1a: '[xxxxxx]'` e mostra aviso.
5. **`components/inspecoes/ImportarLoteISDialog.tsx`**: pergunta Sim/Não do lote (uma vez, quando
   houver linha "finaliza agora sem DS-1A"); passa a resposta para `proporLote` e, ao gravar, passa
   `quem` para `importarLoteIS` registrar a minuta.
6. Testes: `utils/__tests__/importacaoLoteIS.test.ts` (atualização, já-finalizada, pendente de
   resposta, minutaParaRegistrar com `[xxxxx]`) e `utils/__tests__/pendenciasHomeIS.test.ts`
   (`ds1aPendenteLote`).

## Critérios de aceitação

- [ ] IS já cadastrada no CSV: vira atualização (merge-patch), não recusa.
- [ ] IS existente já finalizada: atualização não muda horário/laudo/entrevista já gravados.
- [ ] IS existente não finalizada + TIS preenchido: finaliza por atualização, mesma lógica de
      horário/laudo da criação.
- [ ] Repetir o mesmo nº de IS dentro do lote: recusado como "IS repetida no lote".
- [ ] `emailsDispensados` da finalização por atualização não inclui `resultado` nem `nac`
      (`resultadoPendente`/`pendenteNac` retornam true para essas IS).
- [ ] Lote com ao menos uma finalização-por-atualização sem DS-1A: prévia fica pendente de resposta
      (Sim/Não) até o Admin responder; demais linhas do lote não dependem dessa resposta.
- [ ] Resposta "Sim" (MSG já enviada): ao gravar, mensagem registrada automaticamente por IS, com
      `[xxxxx]` no lugar do DS-1A; a IS não entra na pendência "Minuta MSG" (mensagem já existe).
- [ ] Resposta "Não": nada minutado ao gravar; IS fica com `ds1aPendenteLote: true` e aparece na
      pendência "Minuta MSG" mesmo sem DS-1A.
- [ ] "Minutar MSG" manual de uma IS com `ds1aPendenteLote` mostra `[xxxxxx]` no lugar do DS-1A e um
      aviso na tela.
- [ ] IS criadas (não atualizadas) pela importação em lote continuam sem a pendência "Minuta MSG"
      (comportamento inalterado).
- [ ] `npx tsc --noEmit`, `npx vitest run` e `npm run build` sem erros.
