# Minutar MSG em lote (card Pendências da Início) — design curto

## Intenção
Resolver de uma vez várias pendências "Minuta MSG de resultado" de IS com mesma finalidade e mesmos destinatários, numa única MSG, registrando uma cópia na ficha de cada inspecionado.

## Metas
- Card Pendências da Início, com ≥ 2 pendências "Minuta MSG" de resultado: botão "Minutar MSG em Lote" na barra inferior do card.
- Clique → caixas de seleção nas linhas dessas pendências (modo de seleção lista todas, sem o limite de 8 linhas). Escolhida a 1ª IS, ficam desabilitadas as de outra finalidade ou com PARA/INFO diferentes (PARA/INFO pela tabela do Anexo M via `camposMinutaMsgIS`; IS com "[preencher…]" ficam desabilitadas).
- Texto: modelo do catálogo "2. Resultado de mais de uma IS" (`m02`) **salvo pelo Admin** (config/minutasMSG.m02), com o padrão de `utils/catalogoMinutasMSG.ts` como reserva. A linha "UNO - …" é o molde do item, repetido por IS com UNO, DOIS, TRÊS…; as linhas-exemplo DOIS/"TRÊS…" do modelo saem. `{{finalidade}}`, `{{para}}`, `{{info}}` vêm da 1ª IS; `{{inspecionado}}`, `{{om}}`, `{{data_conclusao}}` (DDMMMAAAA), `{{laudo}}`, `{{tis}}`, `{{ds1a}}`, `{{restricoes}}` por IS. O trecho "(Deverá ser dispensada de {{restricoes}})" só aparece nas IS com restrições (sem os parênteses); nas demais sai inteiro.
- Pré-visualização só leitura (DE, PARA, INFO, ASSUNTO, TEXTO) e "Registrar": grava um documento em `mensagensIS` por IS, com a mesma minuta — aparece na aba Mensagens da ficha de cada inspecionado e tira cada IS da pendência.

## Não-metas
- Sem IA de destinatários no lote. Sem mudar `firestore.rules` (os documentos usam os campos de hoje). Sem mexer no "Minutar MSG" de uma IS.

## Abordagens
1. **Construtor puro em `utils/minutaMsgLote.ts` + modo de seleção no card + diálogo (escolhida):** usa o modelo m02 salvo, reaproveita registro e destinatários existentes.
2. Texto fixo no código: ignora o modelo que o Admin edita; descartada.

## Detalhes
- Modelo ativo: `services/modelosMinutaMSG.ts` passa a guardar o `cru` (m02) além de `definirModelosMSG`.
- Permissão do botão: a de "Minutar MSG" (`inspecoes.gerarMinuta`).

## Deixado ao construtor
Rótulos, ordem das linhas, tratamento de ordinais acima de DEZ (numerar "11)…" se faltar nome).
