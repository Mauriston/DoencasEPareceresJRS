# Spec: Agendamento multi-perito (JRS em junta), avatares empilhados, accordion AGENDAMENTO e MPI admin-only

Data: 2026-12-18

## 1. Resultado

Ao final:
- Quando o **Admin** agenda uma IS, os peritos aparecem com **caixas de seleção** (não radio): a IS pode ser
  agendada para **mais de um médico ao mesmo tempo** (uma junta), desde que todos tenham o horário livre.
  Para qualquer outro perfil, a escolha continua sendo de um perito só (radio), como hoje.
- Às **quartas de manhã**, Monica Virginia (que normalmente não atende esse turno) passa a estar disponível
  **só para o Admin**, com horários a partir de **11:10**; se ela for escolhida junto de 1+ outro médico nesse
  turno, os slots **11:50** e **12:10** também aparecem.
- Na tabela de Inspeções de Saúde, a coluna **Perito** mostra os avatares de todos os peritos agendados,
  parcialmente sobrepostos (efeito baralho); ao passar o mouse, todos crescem juntos (cascata) e o tooltip
  mostra **"JRS"** em vez dos nomes.
- No formulário de cadastro/edição de IS, a seção "Entrevista (opcional...)" e tudo que vem depois dela ficam
  dentro de um **accordion "AGENDAMENTO"**, inicialmente contraído.
- Na seção AGENDAMENTO, ao agendar IS de finalidade **MPI**, os 3 médicos da JRS que também atendem MPI
  (Mauriston, Júlio César, Monica Virginia) só aparecem como opção **para o Admin** — outros perfis (ex.: um
  médico do MPI agendando) não os veem como candidatos.

## 2. Escopo / não-objetivos

**Dentro do escopo:**
- Seleção multi-perito pelo Admin nos pontos de agendamento que já existem: cadastro de IS (`InspecaoForm` /
  `EscolhaEntrevista`), "Agendar IS" a partir da Ficha (`AgendarISFicha`), clique num horário do calendário
  (`AgendarNoHorarioDialog`), e troca de perito a partir da tabela.
- Reserva de horário (slot) para **cada** perito escolhido — ninguém da junta pode estar ocupado nesse horário.
- Exceção de disponibilidade de Monica Virginia nas quartas de manhã, só visível/usável pelo Admin.
- Coluna Perito da tabela: avatares empilhados + hover em cascata + tooltip "JRS" quando há mais de um perito.
- Accordion "AGENDAMENTO" no formulário de cadastro/edição de IS.
- Restrição admin-only para os 3 médicos JRS como candidatos de MPI.

**Fora do escopo (não mexe):**
- Laudo pericial, conclusão da IS, e-mails de agendamento/confirmação, painel/dashboards, pendências,
  exclusão de perícia: todos continuam a usar **um perito principal** (`peritoUid`/`peritoNome`), exatamente
  como hoje. Co-peritos de uma junta **não** viram assinantes de laudo nem entram nesses fluxos.
- Qualquer mudança na regra de competência AMP (JRS/MPI) além da restrição admin-only pedida.
- Qualquer repactuação da extensão permanente "JRS também atende MPI" (`agendaJrsMpi.ts`) além do above.

## 3. Restrições

- `InspecaoRecord.peritoUid`/`peritoNome`/`peritoGmail` são usados em ~30 arquivos (laudo, e-mails, painel,
  pendências, exclusão de perícia, administração). Não dá para trocar esse campo por um array sem reescrever
  tudo isso — e esses consumidores **não devem mudar** (fora do escopo, acima). A junta precisa ser um dado
  **adicional**.
- `cabeNoTurno`/`TURNOS` (manhã = 07:30–12:00) são regras puras e genéricas — a exceção de Monica Virginia nas
  quartas às 11:10+ (com 12:10 passando das 12:00) precisa ser uma exceção pontual, não uma mudança do turno
  geral.
- `candidatosAgendaDoAmp` (utils/agendaJrsMpi.ts) já estende os médicos da JRS ao MPI permanentemente; a
  restrição admin-only deve plugar nessa mesma lógica, sem novas listas de nomes/uids espalhadas pelo código.
- Reserva de slot em Firestore (coleção `COL_SLOTS`, chave `peritoUid__data-hora`) já é por perito; multi-perito
  = gravar/verificar uma chave por perito da junta, sem mudar o esquema dessa coleção.

## 4. Decisões já tomadas (não rediscutir)

- Multi-seleção é **só para o Admin**; outros perfis continuam vendo radio (um perito só), em todos os pontos
  de agendamento.
- Avatares empilhados + "JRS" no tooltip só aparecem quando a IS tem mais de um perito; com um só, mantém o
  comportamento atual (avatar único, tooltip com o nome).
- O accordion "AGENDAMENTO" engloba a seção "Entrevista (opcional...)" e tudo que vem depois dela no formulário
  (ver `components/inspecoes/InspecaoForm.tsx` linhas 334–360); começa contraído.

## 5. Decisões deste portão (confirmadas)

- **Junta = mesma entrevista, mesmo horário**, vários peritos presentes; todos precisam estar livres no slot.
- **Laudo pericial** (só gerado em IS de Benefícios): quando a IS foi feita em junta, continua com **só 1
  médico no documento — o Presidente (Mauriston), quando ele estiver na junta**; sem reformular o layout do
  laudo. Ou seja: o campo "principal" (`peritoUid`/`peritoNome`/`peritoGmail`, os já existentes) passa a ser
  calculado assim: se a junta inclui o Presidente, o principal é ele; senão, o principal é o 1º perito
  escolhido. Isso mantém o laudo, pendências, painel e exclusão de perícia **sem nenhuma mudança de código**.
- **E-mails de agendamento**: devem listar **todos** os peritos da junta (não só o principal) — único consumidor,
  além da agenda/tabela, que precisa do dado completo da junta.
- **Modelo de dados**: campo novo `peritosJunta?: { uid: string; nome: string; gmail: string }[]` em
  `InspecaoRecord`, com a lista completa (ordem de escolha), só quando há 2+ peritos; `peritoUid`/`peritoNome`/
  `peritoGmail` continuam existindo e são o "principal" (ver acima) — nenhum outro consumidor atual muda.
- **MPI admin-only**: regra fixa para os 3 médicos nomeados (Mauriston, Júlio César, Monica Virginia) — não
  generalizada por perfil — identificados pelo `uid` (a buscar em `peritosIS`/config, não por string de nome).
- **Monica Virginia, quartas de manhã**: só aparece como candidata quando **já há 1+ outro perito** escolhido
  nesse horário (nunca sozinha) — a partir de 11:10, com 11:50/12:10 liberados só nesse cenário acompanhado.
  Isso é uma exceção pontual (só ela, só quarta, só acompanhada), sem mudar `TURNOS`/`cabeNoTurno` gerais; o
  limite de atendimento dela nesse dia vai até 12:30, mantendo o turno da manhã de todos os outros em 12:00.
  Essa disponibilidade extra só é calculada/mostrada no caminho do Admin.

## 6. Quebra em tarefas

1. **Dados**: `InspecaoRecord.peritosJunta?: { uid; nome; gmail }[]` (serviço `firestoreInspecoes.ts`,
   `agendarInspecao`/`criarInspecao`/reagendamento); ao gravar, calcular `peritoUid`/`peritoNome`/`peritoGmail`
   (principal) = Presidente se estiver na junta, senão o 1º escolhido.
2. **Disponibilidade**: estender `estadoDoSlot`/`slotsLivresDoDia` (utils/disponibilidadeAgenda.ts) para checar
   e reservar o horário de **cada** perito da junta (todos "livre" no mesmo horário); reserva em `COL_SLOTS`
   grava uma chave por perito da junta.
3. **Exceção Monica Virginia quarta de manhã**: função pontual (não mexe em `TURNOS`/`cabeNoTurno` genéricos)
   usada só no caminho do Admin e só quando 1+ outro perito já está no horário: libera 11:10/11:30(se aplicável)
   /11:50/12:10 para ela nesse dia.
4. **UI de seleção**: `AvatarCheckboxGroup` (novo, ao lado do `AvatarRadioGroup` existente) usado em
   `EscolhaEntrevista`/`InspecaoForm`/`AgendarNoHorarioDialog`/troca de perito quando `usuario.perfil === 'admin'`;
   outros perfis continuam com `AvatarRadioGroup` (um perito só).
5. **Restrição MPI admin-only**: os 3 uids nomeados só entram como candidatos de MPI quando quem agenda é Admin
   (em `candidatosAgendaDoAmp`/pontos de uso que recebem o perfil de quem agenda).
6. **Tabela**: `AvatarPerito`/coluna Perito em `TabelaAgendaIS.tsx` para vários peritos: avatares sobrepostos,
   hover em cascata (motion em grupo), tooltip "JRS" quando > 1.
7. **Accordion AGENDAMENTO**: componente `Accordion` novo em `components/ui/`, usado em `InspecaoForm.tsx`
   envolvendo a seção "Entrevista (opcional...)" + tudo depois; contraído por padrão.
8. **E-mail de agendamento**: `emailAgendamentoIS.ts`/templates listam todos os peritos da junta quando houver.
9. Testes unitários das novas regras puras (disponibilidade multi-perito, exceção Monica Virginia, filtro
   admin-only de candidatos MPI, cálculo do principal) + verificação final (tsc, vitest, build).

## 7. Critérios de aceitação

- [ ] Admin agendando uma IS vê caixas de seleção de perito (não radio) em todos os pontos de agendamento;
      outros perfis continuam com radio.
- [ ] Ao escolher 2+ peritos, o horário só fica disponível se **todos** estiverem livres nele; confirmar reserva
      bloqueia o horário de todos.
- [ ] Quartas de manhã: Monica Virginia aparece como candidata só para o Admin, com slots a partir de 11:10;
      11:50/12:10 só aparecem quando há 1+ outro perito junto no mesmo horário.
- [ ] Tabela de IS: 2+ peritos → avatares sobrepostos, crescem juntos no hover, tooltip "JRS"; 1 perito → igual
      a hoje.
- [ ] Formulário de cadastro/edição de IS: accordion "AGENDAMENTO" contraído por padrão, com a seção Entrevista
      e tudo depois dentro dele.
- [ ] Agendamento de IS finalidade MPI: os 3 médicos JRS (extensão permanente) só aparecem como opção para o Admin.
- [ ] Laudo, e-mails, painel e pendências continuam usando só o perito principal (`peritoUid`/`peritoNome`),
      sem qualquer referência aos peritos adicionais da junta.
- [ ] `tsc --noEmit`, `vitest run` e `npm run build` passam.
