# Auditoria de frontend v3.2 — telas de celular

> Base: `main@caced0e` (29/11/2026). Escopo: só as telas abaixo de 768 px (`md`).
> Método: app rodando em emuladores do Firebase com dados **fictícios** (os de `e2e/dados.mjs` mais registros inventados), capturas a 390 × 844 com toque, perfil Admin, e varredura do código.
> Régua: `docs/design.md` §0 e os tokens de `tailwind.config.js`.
> Imagens de apoio em `docs/auditoria-v3.2-telas/`:
> - `capturas/m-<pagina>.jpg` — primeira tela de cada página no celular (estado atual);
> - `recortes/c-<tema>-<pagina>.jpg` — o mesmo elemento recortado em várias páginas;
> - `pranchas/*.jpg` — as 9 pranchas da auditoria, incluindo os **mockups desktop × celular** da proposta (`v3-2-mockups-1.jpg`, `v3-2-mockups-2.jpg`) e os **wireframes** (`v3-2-wireframes.jpg`).
>
> O aviso escuro do Google Agenda em `m-inspecoes.jpg` e `m-is-detalhe.jpg` é do emulador; ignore.

---

## 1. Regras-alvo (valem para todas as telas abaixo de `md`)

Estas regras são o resultado final esperado. Cada achado da seção 3 aponta para uma delas. Ao terminar, registrar as regras novas em `docs/design.md` §0.

### 1.1 Shell

| Peça | Regra |
|---|---|
| Topbar | `‹` + título curto em caixa de frase + no máximo 2 `IconButton` ghost 44, sempre na ordem **busca · ⋮**. Nunca botão com texto. Título 18/800 (h1). Início é a única sem `‹` (tem o sino). |
| Barra inferior | **5 posições fixas** (4 destinos do perfil + Menu) com **largura constante**, com ou sem botão flutuante (reservar o espaço de 56 px do flutuante mesmo quando a página não tem). Página fora da barra **acende o Menu** com o nome da página no rótulo (“Menu · Férias”) em vez de inserir um 6º item. Rótulo ativo com no máximo 10 caracteres (definir `rotuloCurto` por destino). Perfil e Chat seguem a mesma regra. |
| Botão flutuante | “+” sempre que a ação é criar. Outra ação = flutuante **estendido** com rótulo. Nada de ícones próprios sem rótulo (`person_add`, `add_link`). |
| Busca | A lupa da topbar abre só a busca global. A busca da página é sempre um `SearchField` cheio no topo da lista. |

### 1.2 Hierarquia de botões no celular

| Tipo | Componente | Quando | Onde |
|---|---|---|---|
| Primário | `Button` (primary) / flutuante | A próxima ação da tela ou do sheet. **Uma por região visível.** | Página: botão flutuante. Sheet: rodapé fixo, à direita. Card: só se o card é a tela (formulário). |
| Secundário | `Button variant="secondary"` | Ação de apoio no conteúdo (gerar e-mail, enviar prints, exportar). | Dentro do card, à esquerda; até 2 por card; **nunca** largura total empilhado. |
| Terciário | `Button variant="ghost" size="sm"` + chevron `›` | Navegar a partir de um card (“Ver todos ›”, “Ver mês ›”). | Cabeçalho do card, à direita do título. Navy 14/700, alvo 44, **sem sublinhado**. |
| Ghost de ícone | `IconButton variant="ghost"` | Busca, ⋮, fechar, anterior/próximo. | Topbar e linhas. 44 × 44 sem borda. Contornado só isolado no conteúdo. |
| Link | `TextLink` (novo) | Referência dentro de frase. | Só em texto corrido: `text-blue underline underline-offset-2`. |
| Destrutivo | item vinho do `MenuAcoes` + `ConfirmDialog` | Excluir, limpar, desativar. | **No ⋮**, nunca no flutuante, nunca empilhado com a primária, nunca dois destrutivos lado a lado. Confirmação com botão vinho **cheio** à direita e “Cancelar” secundário. Modelo já implementado: `components/ficha/inspecoes/useMenuISHistorico.tsx`. |

### 1.3 Escala tipográfica móvel

| Elemento | Hoje | Alvo |
|---|---|---|
| Título da topbar (h1) | 16/700 | **18/800** |
| Título de seção (h2) | 20/800 (Painel, Concursos) · 18/800 (Ficha) | **18/800** |
| Título de sheet (Drawer) | 20/800 | **18/800** |
| Título de card (h3) | 16/700 · 20/800 (“Controle Trienal”) | **16/700** |
| Título de item de lista | 14/700–16/700 | **14/700** |
| Corpo | 14/400–16/400 | 14/400 · leitura (normas) 16/400 entrelinha 1,6 |
| Meta / dica | 12/500 · 12/400 | 12/500 `text-ink-3` |
| Número de KPI | 24/800 · 28/800 | **24/800** |
| Rótulo de KPI | 12/600 em cima ou embaixo | **12/600 em cima**, até 2 linhas, sem reticências |
| Sobrelinha (eyebrow) | 12/700 caixa alta espaçada | **não usar** no celular |
| h1 das normas (`.md-content h1`) | 28/800 caixa alta | **22/800** (o texto em caixa alta vem da fonte; converter para caixa de frase na renderização só se não alterar o conteúdo normativo — senão, só reduzir o tamanho) |
| Eixo de gráfico | ≈ 8 px | **12/500** |
| Rótulo da barra inferior | 13/700 | 14/700 |

Caixa alta só em nomes de pessoas em listas e cabeçalhos de tabela.

### 1.4 Grid e espaçamento (grade de 4 px)

- Margem da página 16; 4 colunas com calha 12.
- Card e sheet com padding **16** no celular; 20 só a partir de `md` (ajustar `Card` `md` para `p-4 md:p-5` e o corpo do `Drawer`).
- Linha de lista 12 vertical × 16 horizontal; alvo mínimo 44.
- **16 entre cards, 24 entre seções**, 0 sob a topbar quando há abas, 16 quando não há.
- Faixa que rola de lado: sangria (`-mx-4 px-4`) e `scroll-padding-inline: 16px`; nada cortado sem esmaecido.
- Folga inferior = `var(--tabbar-folga)` em todas as páginas (hoje `pb-28` em 4 telas e `pb-10` nas outras).
- Um nível de card: grupo interno vira divisória ou fundo `thead`, nunca card dentro de card.

### 1.5 Componentes-alvo

| Elemento | Componente-alvo | Observação |
|---|---|---|
| Abas | `AbasSublinhadas` | Hoje mora em `components/periciaMenor/partes.tsx`: **mover para `components/ui/`**. Até 3 abas dividem a largura; 4+ rolam com esmaecido na borda e `scrollIntoView` da ativa. `Segmented` só para alternar vista ou escolher valor. |
| Barra de filtros | `SearchField` + `FiltroPopover` / `FilterChip` | Ordem: busca (44) → **uma** linha de chips roláveis (pílula 36) → lista com “N itens” no pé. Nenhum `<select>` nativo na barra de filtros. Mover `FiltroPopover` de `components/inspecoes/` para `components/ui/`. |
| Lista | `Lista` / `LinhaLista` (novos) | Card `padding="none"`; linha 12 × 16; título 14/700, meta 12, tag no alto à direita; `›` quando abre detalhe; `⋮` só quando a linha tem ações e não abre nada; rodapé “N itens”. |
| Agenda | `AgendaDia` (novo ou extraído de Inspeções) | Grupo por dia: faixa `thead` com círculo do dia e resumo; hora à esquerda (52 px, `tabular-nums`); status abaixo do nome. |
| KPI | `KpiMini` (já existe, 0 usos) | Ajustar para a anatomia 1.3 e usar em Início, Painel, Concursos e PM. Grade 2 colunas no celular, nunca faixa lateral. |
| Ação de cabeçalho de card | `Button ghost sm` + `›` | Talvez um `CardHeader` com prop `acao`. |
| Estado × atributo | `StatusTag` × `TagAtributo` (novo) | Estado = ponto + texto colorido. Atributo (especialidade, CID, dispensa, temporário) = chip neutro retangular, sem ponto. |
| Estado vazio | `EmptyState` | Em todas. Dica descreve o verbo, **não** o nome de um botão. |
| Rodapé de sheet | `SheetRodape` (novo) | Rodapé fixo único: `⋮` à esquerda com as secundárias e a primária ocupando o resto. Substitui o flutuante estendido de `AcoesRodape` dentro de sheets e os botões empilhados em largura total do `Dialog/Drawer`. Corpo do sheet com folga do tamanho do rodapé. |
| Link | `TextLink` (novo) | Ver 1.2. |
| `IconButton` | — | Mudar o **padrão** de `variant` de `primary` para `ghost` e revisar os 2 usos com `primary`. |

---

## 2. Inventário (para medir o antes e depois)

- `Button`: 258 usos — primary 83 · secondary 117 · ghost 40 · destructive 7 · variante dinâmica 11.
- `ButtonLink`: 18 — ghost 10 · secondary 8.
- `IconButton`: 43 — secondary 23 · ghost 15 · overlay 3 · primary 2.
- `<button>` cru fora de `components/ui`: **253** — linha/card clicável 47 · ícone 28 · link de texto 26 · chip/pílula 20 · **primário à mão 16** · menu 9 · secundário à mão 3 · aba 3 · outros 59.
- Links de texto em 4 estilos: `text-blue underline`, `text-blue-600 underline` 12 px (`components/painel/partes.tsx` → `AcaoTexto`), `text-navy underline`, só `hover:underline`.

Meta: zerar primários/secundários à mão e links fora de `TextLink`; reduzir `<button>` cru aos casos legítimos (linha clicável inteira, alvos especiais).

---

## 3. Achados

Formato: **código · severidade · título** — problema → regra → onde mexer → aceite.

### Navegação

**NV1 · Alta · Barra inferior muda de forma a cada página**
- Problema: com botão flutuante a barra encolhe; sem ele ocupa a largura toda. A página fora da barra entra como 6º destino ativo com rótulo longo (“Escala de Serviço”, “Doenças de Lei”, “Inspecionado”) e espreme os outros ícones; Perfil e Chat não entram e a barra fica sem item ativo. O mesmo ícone muda de lugar entre telas. Ver `recortes/c-bar-*.jpg`.
- Regra: 1.1 Barra inferior.
- Onde: `components/shell/BarraInferior.tsx`, `config/barraInferior.ts`.
- Aceite: em todas as rotas e perfis, os 5 alvos ficam na mesma coordenada x (verificar por e2e comparando `getBoundingClientRect` de cada item em 3 rotas com e sem flutuante); rota fora da barra mostra Menu ativo com rótulo “Menu · <página>”.

**NV2 · Média · Topbar sem regra única**
- Problema: DGPM-406 põe o botão “DGPM-406 completa” na topbar e o título vira “DGP…”; Portaria corta em “Portaria GM-MD nº 3.551/…”; Ficha mostra o nome em caixa alta; Chat não tem `‹`; Painel troca o ⋮ por “atualizar”. Ver `recortes/c-top-*.jpg`.
- Regra: 1.1 Topbar.
- Onde: `components/shell/TituloPagina.tsx`, `components/shell/Topbar.tsx`, `components/DGPM406Guide.tsx`, `components/PortariaGuide.tsx`, `components/ficha/FichaInspecionado.tsx`, `components/Chat.tsx`, `components/painel/Painel.tsx`.
- Aceite: títulos curtos (“DGPM-406”, “Portaria 3.551”, “Inspecionado” na Ficha — o nome vai para o cabeçalho do conteúdo em 18/800); “DGPM-406 completa” e “atualizar” vão para o ⋮; Chat com `‹`.

**NV3 · Média · Duas lupas na mesma tela**
- Problema: a busca da página aparece de 5 jeitos — ícone contornado (Inspeções), `SearchField` (Inspecionados, PM, Pareceres), `CampoBusca`/`BuscaNoTexto` (normas), input cru (Concurso por dia, Chat, `AgendarNoHorarioDialog`) e botão circular (DGPM-406, Portaria) — ao lado da lupa global da topbar.
- Regra: 1.1 Busca.
- Onde: `components/Inspecoes.tsx`, `components/concursos/ConcursoDetalhe.tsx`, `components/chat/*`, `components/normas/BuscaNoTexto.tsx`, `components/DGPM406Guide.tsx`, `components/PortariaGuide.tsx`.
- Aceite: toda busca de página é `SearchField` (nas normas, a busca no texto pode abrir pelo ⋮ e mostrar um `SearchField` fixo).

### Congruência entre páginas

**CG1 · Alta · Seis desenhos de abas**
- Problema: sublinhadas que dividem a largura (Inspeções, Inspecionados, Escala, Férias); sublinhadas que transbordam e cortam o rótulo (Concursos “Encerrados”, PM “Homologações”, Pareceres “Con…”, Ficha “Afasta…”); abas próprias do Painel sem contagem; `Segmented` navy cheio como abas (Legislação, Feedback — “Elogio” cortado); chips com ícone como índice (Sobre). Ver `recortes/c-aba-*.jpg`.
- Regra: 1.5 Abas.
- Onde: `components/periciaMenor/partes.tsx` (mover), `components/painel/Painel.tsx`, `components/LawReference.tsx`/`components/LegislacaoDocumento.tsx`, `components/Feedback.tsx`, `components/Sobre.tsx`, `components/ficha/FichaInspecionado.tsx`, `components/concursos/AbasSituacao.tsx`, `components/Pareceres.tsx`, `components/PericiaMenor.tsx`.
- Aceite: um único componente de abas em todas essas telas; nenhum rótulo cortado sem esmaecido; aba ativa sempre visível.

**CG2 · Alta · Barra de filtros em seis arranjos**
- Problema: PM começa pelos selects e deixa a busca embaixo; Inspeções começa pela lupa; Pareceres e Inspecionados pela busca. Selects nativos cortam o texto (“Todos os anc”, “Todas as esp”, “Toda”). Férias põe os filtros dentro de um card; Usuários quebra os chips em 2 linhas e usa select “Perfil: todos”. Ver `recortes/c-fil-*.jpg`.
- Regra: 1.5 Barra de filtros.
- Onde: `components/PericiaMenor.tsx`, `components/Pareceres.tsx`, `components/concursos/ConcursosLista.tsx`, `components/concursos/ConcursoDetalhe.tsx`, `components/Ferias.tsx`, `components/UsuariosManagement.tsx`, `components/Inspecoes.tsx`, `components/Militares.tsx`.
- Aceite: mesma ordem em todas; zero `<select>` nativo em barra de filtros (formulários podem manter); chips numa linha rolável.

**CG3 · Alta · Cinco anatomias de lista**
- Problema: linhas de borda a borda (Inspecionados); card com linhas (PM, Pareceres); um card por item (Doenças de Lei); grupos por dia com faixa cinza (Concurso por dia); tabela com cabeçalho “Situaç…” cortado (Usuários). Tag à direita do nome (Inspecionados, Pareceres) ou embaixo (Inspeções, PM); fim da linha com ⋮, › ou nada. Ver `recortes/c-lis-*.jpg`.
- Regra: 1.5 Lista e Agenda.
- Onde: `components/Militares.tsx`, `components/Pareceres.tsx`, `components/PericiaMenor.tsx`, `components/DiseaseGuide.tsx`, `components/concursos/ListaCandidatosMobile.tsx`, `components/UsuariosManagement.tsx`, `components/inspecoes/TabelaAgendaIS.tsx`.
- Aceite: listas usam `Lista`/`LinhaLista`; agendas usam `AgendaDia`; Usuários sem cabeçalho de tabela no celular.

**CG4 · Média · Quatro desenhos de KPI**
- Problema: Início põe número em cima e rótulo embaixo com seta (`components/home/ContadoresHoje.tsx`, `flex-col-reverse`); Painel põe rótulo em cima e corta (“Finalizadas (TIS assin…”, “Tempo médio até o T…”); Concursos usa faixa lateral que corta o 3º cartão (`components/concursos/PainelConcursos.tsx`); Painel aninha cartões dentro de card. `KpiMini` tem 0 usos. Ver `recortes/c-kpi-*.jpg`.
- Regra: 1.3 KPI + 1.5 KPI.
- Aceite: todas as telas com KPI usam `KpiMini`; grade 2 × 2 no celular; rótulos em até 2 linhas.

**CG5 · Média · Ação do cabeçalho de card em quatro estilos**
- Problema: ghost navy (“Abrir calendário”, “Ver escala”, “Ver mês”), link azul sublinhado (“Ver tudo (4)” no Sobre), link com ícone de nova janela (“Abrir Inspeções” no Painel — `AcaoTexto`), botão secundário (“Abrir planilha” no card do concurso). Ver `recortes/c-hd-*.jpg` e `c-btn-concursos.jpg`.
- Regra: 1.2 Terciário.
- Onde: `components/Home.tsx`, `components/home/*`, `components/painel/partes.tsx`, `components/sobre/LinhaArea.tsx`, `components/concursos/PainelConcursos.tsx`.
- Aceite: todas as ações de cabeçalho de card são o terciário “Rótulo ›”.

**CG6 · Média · Estado e atributo com a mesma forma**
- Problema: tag contornada (“Agendada”, “Solicitado”), tag cheia com ponto (“Ativo”, “Aberta”), texto simples (“Ativo” em Usuários) e pílula cinza tanto para estado (“Sem status”) quanto para atributo (“Ortopedia”, “Dispensa total”).
- Regra: 1.5 Estado × atributo.
- Onde: `components/ui/StatusTag.tsx`, `components/ui/PericiaStatusTags.tsx`, `components/ui/statusTheme.tsx`, listas citadas em CG3.
- Aceite: todo estado via `StatusTag`; todo atributo via `TagAtributo`.

**CG7 · Baixa · Estados vazios e o botão que não existe**
- Problema: três formas (ícone + título + dica; só texto em Legislação e Vídeos). A dica cita um botão que no celular não tem rótulo: “pelo botão Enviar escala” (`components/EscalaSpa.tsx`), “Registre em "Registrar afastamento"” (`components/Ferias.tsx`) — no celular os dois são o “+” flutuante. Ver `recortes/c-vaz-*.jpg`.
- Regra: 1.5 Estado vazio.
- Aceite: `EmptyState` em todas as listas vazias; nenhuma dica cita nome de botão; quando a ação cabe, o vazio traz um botão secundário.

### Botões

**BT1 · Alta · Destrutivo perto da ação principal**
- Problema: no painel da Perícia Menor (`components/periciaMenor/PericiaMenorPainel.tsx`, `botaoExcluir`) “Excluir” é o 3º botão de largura total empilhado sob “Nova perícia para ele” e “Editar”, com o mesmo peso; no modo inline vai para a barra de ações (`CascaPainelFicha`). “Excluir” do documento da IS (`components/ficha/exames/PainelDocumentoIS.tsx`) e “Limpar” do candidato (`components/concursos/SheetCandidatoMobile.tsx`) entram na pilha de ações do rodapé. Em Usuários (`components/usuarios/DetalheUsuario.tsx`) “Excluir” e “Desativar” ficam lado a lado, os dois vinho.
- Regra: 1.2 Destrutivo. Modelo: `useMenuISHistorico.tsx`.
- Aceite: nenhum destrutivo em `AcoesRodape`/flutuante nem empilhado com a primária; todos no ⋮ com `ConfirmDialog`.

**BT2 · Alta · Dois rodapés de sheet**
- Problema: formulários com `AcoesRodape` usam flutuante estendido, que cobre campos (IS › “Concluir IS ˄” por cima do Laudo — `recortes/c-btn-is-detalhe.jpg`). Os demais diálogos (~58 com `footer=`) empilham botões em largura total (`Dialog`/`Drawer` com `flex-col-reverse`).
- Regra: 1.5 Rodapé de sheet.
- Onde: `components/ui/AcoesRodape.tsx`, `components/ui/Drawer.tsx`, `components/ui/Dialog.tsx` e os usos.
- Aceite: um só rodapé (`SheetRodape`) em todos os sheets no celular; nenhum campo coberto (o corpo rola até acima do rodapé).

**BT3 · Média · Primária ausente ou fora do lugar**
- Problema: card do concurso tem só “Abrir planilha” (secundário); Mensagens deixa “Gerar minuta” desabilitada em largura total fora do card, sem dizer o que falta (`components/Mensagens.tsx`, `recortes/c-btn-mensagens.jpg`); DGPM-406 põe “DGPM-406 completa” cinza cheio na topbar (parece desabilitado).
- Regra: 1.2.
- Aceite: primária desabilitada sempre com o motivo visível acima (“Adicione 2 imagens”); ação de navegação de card = terciário; nada na topbar (NV2).

**BT4 · Média · Link em quatro estilos**
- Problema: ver inventário (seção 2); além disso `ButtonLink ghost` faz papel de link de navegação.
- Regra: 1.2 Link e Terciário.
- Aceite: um `TextLink` no DS; `AcaoTexto` removido; nenhuma classe `underline` fora de `TextLink` e do Markdown.

**BT5 · Média · Botões desenhados à mão**
- Problema: 16 primários e 3 secundários à mão (sobretudo `components/concursos/ModaisConcurso.tsx`, `components/concursos/ModalImportarCsv.tsx`, `components/concursos/ModalRegistrarMensagem.tsx`, com `rounded-lg` e `rounded-xl` misturados); `IconButton` tem `primary` (navy cheio) como padrão.
- Regra: 1.2; 1.5 `IconButton`.
- Aceite: zero `<button>` com `bg-navy` cheio fora de `components/ui`; `IconButton` padrão `ghost`.

**BT6 · Baixa · Botão de ícone em três formas e flutuante com ícones próprios**
- Problema: quadrado contornado (busca de Inspeções), círculo contornado (anterior/próximo/busca nas normas, setas da Escala), ghost (topbar); flutuante com `person_add` (Usuários) e `add_link` (Vídeos) sem rótulo.
- Regra: 1.1 Botão flutuante; 1.2 Ghost de ícone.

### Tipografia

**TP1 · Alta · Hierarquia invertida**
- Problema: o h1 da página (topbar) tem 16/700 — igual ao título de card e menor que o título de seção do Painel (20/800), “Próximos dias” em Concursos (20/800), sheets (20/800), “Controle Trienal” na Ficha (20/800) e o h1 das normas (28/800). Ver `recortes/c-tip-*.jpg`.
- Regra: 1.3.
- Onde: `components/shell/TituloPagina.tsx`/`Breadcrumbs.tsx` (h1 móvel), `components/ui/Drawer.tsx` (título), `components/painel/partes.tsx` (`CabecalhoSecao`), `components/concursos/*` (Próximos dias), `components/ficha/*` (título do card da IS), `styles/app.css` (`.md-content h1/h2`).
- Aceite: medir no e2e que o h1 tem o maior tamanho da tela em Início, Painel, Ficha, Concursos e DGPM-406.

**TP2 · Média · Caixa alta onde não deveria**
- Problema: sobrelinha de data na Início (`Page` com `eyebrow` em `components/Home.tsx`); resumo em caixa alta em Concursos (“EM ANDAMENTO · TODOS OS ANOS · 1 CONCURSO…”, `components/concursos/ConcursosLista.tsx`); nome em caixa alta na topbar da Ficha; títulos de capítulo em caixa alta nas normas.
- Regra: 1.3 (sobrelinha não usar; caixa alta só em nomes em listas e cabeçalho de tabela).
- Aceite: data e resumo viram linha de descrição 14/500 `text-ink-3`.

**TP3 · Média · Texto cortado**
- Problema: rótulos de KPI, selects, títulos de pendência na Início (“1 IS de concurso …”, “JULIANA R. COS…”) e títulos da topbar.
- Aceite: nomes e rótulos em até 2 linhas (`line-clamp-2`), nunca `truncate` em nome de pessoa.

**TP4 · Baixa · Gráficos e tamanhos fora da escala**
- Problema: eixos do Painel com ~8 px; `.md-content h1` 28 px; KPI desktop `text-[1.75rem]`; rótulo da barra inferior 13 px.
- Aceite: eixos 12 px (rótulos alternados se faltar espaço); só tamanhos da escala.

### Grid e espaço

**GR1 · Média · Padding de card variando** — Card do DS 20, `Secao` da Início 16, KPIs da Início 16 × 12, Drawer 20, filtros de Férias card 16 + campo 16. Regra 1.4. Aceite: 16 em todo card e sheet abaixo de `md`.

**GR2 · Média · Ritmo vertical diferente por página** — Início começa com 16 e separa cards com 24 (`space-y-6`); Concursos começa com 24 (`pt-6`); PM, Pareceres e Ficha separam com 16; Doenças com 12. Faixas laterais começam rentes (KPIs de Concursos) ou terminam cortadas (chips de Inspeções). Regra 1.4. Aceite: `Container` das páginas com o mesmo `gap-4` entre cards e `gap-6` entre seções; topo conforme abas.

**GR3 · Baixa · Card dentro de card** — Painel aninha 4 KPIs dentro de “Realizando exames”; Férias põe os filtros dentro de um card. Regra 1.4.

---

## 4. Achados por página (checklist)

| Página | Achados | Arquétipo (ver `pranchas/v3-2-wireframes.jpg`) |
|---|---|---|
| Início | TP2 · CG4 · TP3 · CG5 | Painel e Início |
| Painel | CG1 · CG4 · GR3 · TP4 · NV2 · CG5 | Painel e Início |
| Inspeções de Saúde | NV3 · GR2 · CG6 | Agenda |
| IS · detalhe | BT2 · título do sheet 20/800 | Formulário em sheet |
| Inspecionados | CG3 · NV1 | Lista |
| Ficha do inspecionado | NV2 · CG1 · TP1 · BT1 (documentos) | Detalhe |
| Concursos | CG1 · CG2 · TP2 · CG4 · CG5 · TP1 | Painel e Início |
| Concurso · dia | CG2 · CG3 · NV3 · CG6 | Agenda |
| Perícia Menor | CG2 · CG1 · CG6 · BT1 | Lista |
| Pareceres | CG1 · CG2 · CG3 | Lista |
| Mensagens | BT3 · TP1 | Formulário |
| Escala | CG7 · NV1 · BT6 | Agenda |
| Férias | GR3 · CG7 | Lista |
| Doenças de Lei | CG3 · GR2 | Lista |
| Exames mínimos | — (Segmented como escolha está correto) | Formulário |
| DGPM-406 | NV2 · TP2 · TP4 · BT6 | Leitura |
| Portaria | NV2 · TP1 · BT6 | Leitura |
| Legislação | CG1 · CG7 | Lista |
| Usuários | CG2 · CG3 · CG6 · BT6 · BT1 | Lista |
| Meu perfil | NV1 | Detalhe |
| Sobre | CG1 · BT4 | Leitura |
| Chat | NV2 · NV1 · NV3 | Lista |
| Feedback | CG1 | Lista |
| Vídeos | CG7 · BT6 | Lista |

## 5. Arquétipos (wireframes)

1. **Lista** — topbar · abas · busca · chips · um card com linhas · “N itens” · flutuante “+”.
2. **Agenda** — chips · grupos por dia (faixa `thead` + círculo do dia) · hora à esquerda · status abaixo do nome.
3. **Painel e Início** — KPIs 2 × 2 · cards com cabeçalho título 16/700 + “Ver todos ›” · gráficos com eixo 12 · um nível de card.
4. **Detalhe** — topbar com o tipo · cabeçalho de conteúdo (nome 18/800 em 2 linhas + meta + tags) · abas · cards de 16 · secundárias no card · destrutivo no ⋮ · primária no flutuante.
5. **Leitura** — topbar curta (busca · índice) · corpo 16/1,6 · títulos 22/800 em caixa de frase · “Conceito” em quadro próprio · anterior/próximo no fim · sem barra inferior nem flutuante.
6. **Formulário em sheet** — alça · título 18/800 + fechar · campos 44 com texto 16 · `SheetRodape` (⋮ + primária) · destrutivo só no ⋮.

Os mockups desktop × celular de Início, Inspeções, Perícia Menor, Concursos, Ficha, Painel e Portaria estão em `pranchas/v3-2-mockups-1.jpg` e `pranchas/v3-2-mockups-2.jpg` — use como referência visual, não como especificação de pixel.

## 6. Ordem de execução sugerida

1. **Shell** — NV1, NV2, TP1 (h1 da topbar e título do Drawer). Corrige as 24 telas de uma vez.
2. **Componentes** — mover `AbasSublinhadas` e `FiltroPopover` para `ui/`; criar `Lista`/`LinhaLista`, `AgendaDia`, `TagAtributo`, `SheetRodape`, `TextLink`; ajustar `KpiMini`, `Card` (padding), `IconButton` (padrão ghost).
3. **Botões** — BT1–BT6.
4. **Páginas** — aplicar componentes e regras página a página (checklist da seção 4).
5. **Trava** — regras novas em `scripts/verificar-ds.mjs`: `IconButton` sem `variant`; `<button>` com `bg-navy` cheio fora de `ui/`; `<select>` dentro de barra de filtros; `underline` fora de `TextLink`/Markdown; `eyebrow` em página; `text-[Npx]` de texto fora da escala.
