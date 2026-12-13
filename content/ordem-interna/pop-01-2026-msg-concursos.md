# POP JRS/HNRe nº 1/2026

**PROCEDIMENTO OPERACIONAL PADRÃO**

**MARINHA DO BRASIL — HOSPITAL NAVAL DE RECIFE**

| | |
|---|---|
| **Unidade** | Junta Regular de Saúde |
| **Número** | 01 |
| **Revisão** | Primeira |
| **Data** | 05MAR2026 |

## ASSUNTO

**CONFECÇÃO DE MENSAGENS COM RESULTADOS DE INSPEÇÕES DE SAÚDE COM FINALIDADE DE INGRESSO (CONCURSOS).**

## OBJETIVO

Estabelecer os procedimentos atinentes às Inspeções de Saúde (IS) com finalidade de Ingresso (concursos) especificamente quanto ao registro, extração e confecção das mensagens com os resultados das IS dos candidatos adotando como fonte os registros constantes no Sistema Informatizado Naval de Inspeções de Saúde (**SINAIS**).

## EXECUTANTES

- Agentes Médico-Periciais (AMP) da JRS/HNRe devidamente designados através de Portaria do Comandante do 3º Distrito Naval;
- Secretário da JRS/HNRe (1º ou 2º Sargento EF com acesso ao SINAIS); e
- Supervisor da JRS/HNRe (Suboficial EF com acesso ao SINAIS).

## MATERIAIS NECESSÁRIOS

- Estações de trabalho com computadores com acesso à internet;
- Perfis de acesso individual à internet com permissão de acesso ao ambiente Google (Google Drive e Google *Sheets*); e
- Planilhas eletrônicas (Google *Sheets*) de registro e acompanhamento dos resultados das IS de ingresso hospedadas na nuvem em um Drive Compartilhado, sob a responsabilidade do Presidente da JRS/HNRe. O acesso a esses documentos será restrito e exclusivo aos executantes deste Procedimento Padrão, sendo realizado por meio de logins e senhas individuais de suas contas Google.

## ESTRUTURA DA PLANILHA DE REGISTRO E ACOMPANHAMENTO

- O template da planilha de registro e acompanhamento dos resultados das IS na nuvem segue o padrão da planilha utilizada em concurso anterior, cuja cópia pode ser acessada por *link* próprio para melhor compreensão;
- A planilha é composta de 3 abas: "Principal", "Listas por Conclusões" e "Resumo";
- **A aba "Principal"** é composta por 8 colunas abaixo relacionadas e ilustrada com a imagem que segue:
  - **Data** (agendada): data no formato *"dd/mm/aaaa"*;
  - **nº Inscrição**: número com validação *Regex Pattern* `^[1-9][0-9]{4}-[0-9]$`;
  - **Candidato**: tipo texto com todas as letras maiúsculas;
  - **Conclusão**: tipo menu suspenso com as opções "APTO", "INAPTO", "FALTOU", "INSUFICIÊNCIA DOCUMENTAL" e "PENDENTE";
  - **Observações**: tipo texto com formatação condicional com cor de destaque caso seja inserido "INAPTO" ou "PENDENTE" na coluna conclusão;
  - **Recurso**: tipo caixa de seleção com valor Booleano do tipo Sim ou Não e formatação condicional com cor de destaque caso seja selecionado "INAPTO" na coluna "Conclusão";
  - **nº TIS**: número com validação de acordo com o *Regex Pattern* `^026\.000\.[0-9]+$`;
  - **Código DS-1A**: código alfanumérico de 11 dígitos com validação *Regex Pattern* `^[0-9]{4}[A-Z0-9]{7}$`;
  - **Data do Laudo**: data no formato *"dd/mm/aaaa"*, inserção automática, através de fórmulas do tipo excel, da data atual ao inserir dados da coluna "Código DS-1A".

![Aba "Principal" da planilha de acompanhamento, com as colunas Data, Insc, Candidato, Conclusão, Observações, Recurso, Nº TIS, Código DS-1A e Data laudo, agrupadas por data de agendamento e com formatação condicional por conclusão. Os números de inscrição e os nomes dos candidatos estão borrados nesta captura.](ordem-interna/pop-1-planilha-aba-principal.webp)

- **A aba "Listas por Conclusões"** é bloqueada para edições realizadas por usuários que não sejam o Presidente da JRS/HNRe. É composta por 4 subtabelas de preenchimento automático de acordo com a inserção de dados na coluna "Conclusão" da aba "Principal". Nessa aba, lançando mão da função *FILTER* combinada com a função *SEERRO* geradora de espaço em branco, os candidatos são categorizados e separados conforme a conclusão como "APTOS", "INAPTOS", "FALTAS", "IDM" e "RECURSO", conforme a imagem a seguir:

![Aba "Listas por Conclusões": cinco tabelas automáticas lado a lado — APTOS, INAPTOS, FALTAS, IDM e RECURSO — cada uma com as colunas INSC e CANDIDATO, preenchidas por fórmula FILTER. Os números de inscrição e os nomes dos candidatos estão borrados nesta captura.](ordem-interna/pop-1-planilha-listas-por-conclusoes.webp)

- **A aba "Resumo"** é bloqueada para edições realizadas por usuários que não sejam o Presidente da JRS/HNRe. É composta por uma tabela dinâmica que resume quantitativamente os dados da aba "Principal", de forma a ser utilizada na última etapa de conferência e certificação dos dados antes da tramitação da mensagem com os resultados das IS para o Senhor Vice-Diretor, conforme a imagem a seguir:

![Aba "Resumo": tabela dinâmica com os totais de candidatos por conclusão (APTO, FALTOU, INAPTO, INSUF DOCUMENTAL) cruzados com a coluna Recurso (Sim/Não) e o total geral.](ordem-interna/pop-1-planilha-resumo.webp)

## RESULTADOS ESPERADOS

- Fluxo constante de certificação dos resultados das IS, utilizando exclusivamente o SINAIS;
- Adoção de rotina de registro concomitante às realizações, por meio de planilhas automatizadas (JavaScript e IA), visando a erradicação de erros de transcrição; e
- Confecção de minutas seguindo o ciclo de redação, conferência e revisão por militares distintos.

## PROCEDIMENTOS

### 1. Recebimento da mensagem da OM organizadora local do concurso apresentando os candidatos para IS

**1.1. Secretário JRS/HNRe:**

a) Solicitar à Seção de Concursos da OM organizadora, via Zimbra, o detalhamento dos dados dos candidatos a serem inspecionados em planilha eletrônica com extensão *.csv* contendo as seguintes informações: nº de inscrição, nome do candidato, data de nascimento, CPF, sexo e ORDI;

b) Utilizar a planilha recebida para abrir todas as IS de todos os candidatos apresentados utilizando a funcionalidade do SINAIS "Importação em lote de candidatos";

c) **Checar** os prazos determinados para realização das IS pela JRS/HNRe constantes na mensagem de apresentação;

d) Estipular as datas dedicadas à realização das IS de acordo com a rotina de agendamentos da JRS/HNRe, obedecendo o limite de 10 candidatos por turno de atendimento, reservando dias exclusivos para as candidatas do sexo feminino e obedecendo a ordem alfabética geral dos nomes dos candidatos; e

e) Minutar a resposta da mensagem de apresentação dos candidatos contendo as datas dedicadas para o concurso e os candidatos agendados em cada data acompanhados dos respectivos números de inscrição.

**1.2. Supervisor JRS/HNRe:**

f) **Aprovar** as datas dedicadas às IS do concurso bem como os agendamentos em cada uma das datas;

g) **Criar** uma nova planilha no Drive Compartilhado para as IS do referido concurso utilizando o Template determinado do Google Planilhas; e

h) **Inserir** a lista de candidatos com seus respectivos números de inscrição nas colunas destinadas para esses dados de acordo com as datas agendadas e aprovadas.

### 2. Realização das IS e registro concomitante dos resultados na planilha de acompanhamento

**2.1. AMP membros da JRS/HNRe:**

a) Ao término de cada entrevista das IS do concurso em questão, o AMP responsável pela inserção dos dados no SINAIS deverá atualizar, ato contínuo, a planilha de acompanhamento imputando os devidos dados na coluna "Conclusão" e na coluna "Observações", quando pertinente;

b) O último AMP a votar no laudo exarado na IS deverá inserir o nº TIS gerado pelo SINAIS na coluna correspondente; e

c) O último AMP a assinar digitalmente o TIS deverá inserir o Código DS-1A gerado pelo SINAIS na coluna correspondente. Nessa etapa, a data atual é inserida automaticamente na coluna "Data Laudo" através de código JavaScript.

**2.2. Secretário JRS/HNRe:**

d) Após o término da IS e antes de liberar o candidato, o Secretário emitirá o **Termo de Cientificação de Resultado de IS de Ingresso / Seleção** em 2 vias, de acordo com o modelo presente no Anexo Y da Referência A, a ser datado e assinado pelo candidato, inserirá uma via digitalizada no SINAIS e entregará a outra via ao candidato; e

e) Nos casos onde a conclusão da IS registrada na planilha de acompanhamento for "FALTOU" ou "INSUF DOCUMENTAL", o Secretário emitirá o **Termo de Reconhecimento de Recurso** de acordo com o modelo presente no Anexo T da Referência A em 2 vias a serem datadas e assinadas pelo candidato e pelo Presidente da JRS/HNRe, inserirá uma via digitalizada no SINAIS e entregará a outra via ao candidato. Neste cenário, ato contínuo, o Secretário atualizará a planilha de acompanhamento marcando a caixa de seleção da coluna "Recurso" na IS do candidato em questão.

### 3. Conferência dos resultados finais e confecção da minuta da Mensagem

Em conformidade com o determinado na Referência B, no último dia dedicado às IS do concurso em questão e véspera do prazo para enviar a mensagem com os resultados compilados das IS.

**3.1. Supervisor JRS/HNRe:** acessar a aba "Listas por Conclusões", verificar a certificação dos dados relativos à coluna "Conclusão" da aba "Principal" cruzando as informações presentes no SINAIS candidato a candidato **(1º FILTRO DE VERIFICAÇÃO DE DADOS)**.

**3.2. Secretário JRS/HNRe:**

a) Gerar a minuta da mensagem (após a verificação realizada pelo Supervisor descrita no item anterior) clicando no botão próprio da planilha, que retorna automaticamente a minuta completa para ser copiada com todos os candidatos listados de acordo com as conclusões da IS e em conformidade com o padrão determinado na Referência D.

![Botão "Gerar Minuta" no cabeçalho da planilha de acompanhamento, destacado no canto superior direito acima da tabela de candidatos, cujos números de inscrição e nomes estão borrados nesta captura.](ordem-interna/pop-1-botao-gerar-minuta.webp)

![Janela "Gerador de Minuta" com a minuta gerada — cabeçalho da mensagem e a lista ALFA de candidatos considerados "Aptos para Ingresso" — com os números de inscrição e os nomes dos candidatos borrados nesta captura — e o botão "Copiar Minuta" destacado no rodapé.](ordem-interna/pop-1-gerador-de-minuta.webp)

b) Tramitar a minuta para o Supervisor JRS/HNRe, que realizará o cruzamento de dados da minuta e os presentes na aba "Listas por Conclusões". Após o cruzamento de dados, a linha da planilha referente à IS em questão será bloqueada a fim de evitar alterações tardias após a conferência **(2º FILTRO DE VERIFICAÇÃO DE DADOS)**.

### 4. Conferência e tramitação da minuta da mensagem para o Sr. Vice-Diretor

Etapa realizada pelo Presidente da JRS/HNRe, que fará as seguintes etapas de *check-back* de certificação dos dados **(3º FILTRO DE VERIFICAÇÃO DE DADOS)**:

**4.1. Verificar** a integridade das fórmulas e códigos da planilha para evitar alterações acidentais;

**4.2. Realizar buscas avançadas de IS no SINAIS** (Filtros: OM HNRe, Datas de conclusão, Finalidade Ingresso e Conclusões específicas);

**4.3.** Exportar os resultados do SINAIS em formato .csv para cada categoria de conclusão;

**4.4. Realizar auditoria digital:** cruzar os dados dos arquivos .csv com a planilha de acompanhamento via agente de IA (Gemini) para certificar a correspondência literal (caractere a caractere) entre o nome completo do inspecionado e o nº da IS, identificando automaticamente discrepâncias entre o SINAIS, a planilha e a minuta; e

**4.5. Tramitar a minuta para o Vice-Diretor.** Em caso de divergência, realizar os ajustes necessários com base nos dados brutos do SINAIS e revisar o processo para identificar falhas, com a publicação de nova revisão deste procedimento se cabível.

## CONSIDERAÇÕES FINAIS

- Visando fornecer fontes de consulta rápida aos executores, este procedimento é explicado em um vídeo tutorial e resumido em um infográfico, disponíveis em links próprios no documento original.

## REFERÊNCIAS

- A) [DGPM-406, 9ª Revisão](app:laws?grupo=dgpm&doc=dgpm-406); e
- B) Mensagem R-051858Z/SET/2025 de TERDIS.

---

| ELABORADO POR | REVISADO POR | APROVADO POR |
|---|---|---|
| **MAURISTON RENAN MARTINS SILVA**<br>Capitão-Tenente (Md)<br>Presidente da Junta Regular de Saúde | **EZENILDES RAMOS DE MIRANDA**<br>Capitão de Fragata (CD)<br>Chefe do Departamento de Saúde | **ÁLVARO ANTÔNIO CARDOSO BASTOS**<br>Capitão de Mar e Guerra (Md)<br>Vice-Diretor |

*Assinado digitalmente em 20/07/2026, 24/07/2026 e 27/07/2026, respectivamente.*

## ANEXO — FLUXOGRAMA DE CONFECÇÃO DE MENSAGENS COM RESULTADOS DE IS DE INGRESSO

![Fluxograma do POP 1/2026: raias do Secretário, Supervisor, AMP e Presidente, divididas nas fases de agendamento, inspeção e confecção da MSG, até a tramitação da minuta para o HNRe-02.](ordem-interna/pop-1-fluxograma-msg-concursos.svg)
