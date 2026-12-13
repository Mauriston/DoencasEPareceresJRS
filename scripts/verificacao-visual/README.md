# Verificação visual com emuladores do Firebase

Ferramenta para verificar visualmente qualquer página do app com dados
fictícios, sem tocar na base de produção. Sobe os emuladores do Firebase
(Auth + Firestore), semeia dados fictícios cobrindo os principais perfis e
páginas, inicia o `npm run dev` apontando para os emuladores, navega pelas
páginas com Playwright/Chromium e tira screenshots — tudo isso e descarta os
dados/derruba os emuladores ao final.

## Como rodar

```bash
npm run dev:seeded
```

Isso executa `scripts/verificacao-visual/orquestrar.mjs` dentro de
`firebase emulators:exec`, que:

1. Semeia os emuladores com `dados.mjs` (usuários, militares, IS, concursos,
   pareceres, perícias menores, escala do SPA, afastamentos etc.).
2. Sobe o servidor da app (`tsx server.ts`) na porta `3200`, apontando para
   os emuladores (`VITE_FIREBASE_EMULATORS=1`).
3. Usa o Chromium pré-instalado (via Playwright) para logar com os usuários
   fictícios e tirar screenshots de cada página/cenário definido em
   `capturas.mjs`, salvando em `scripts/verificacao-visual/screenshots/`
   (pasta recriada do zero a cada execução; ignorada pelo git).
4. Encerra o servidor. Ao `firebase emulators:exec` terminar, os emuladores
   são derrubados e todos os dados fictícios são descartados automaticamente
   (eles vivem só na memória do emulador) — não é preciso limpar nada à mão.

Para rodar só um subconjunto de cenários, passe um filtro (substring do `id`
do cenário em `capturas.mjs`) depois de `--`:

```bash
npm run dev:seeded -- inspecoes
```

## Usuários fictícios semeados

Todos com a senha `senha-dev-123` (constante `SENHA` em `dados.mjs`), um por
perfil existente no app:

| Perfil             | NIP de login | Observação                       |
|--------------------|--------------|-----------------------------------|
| `admin`             | `0000001`    | sem foto                          |
| `user_medicos`      | `0000002`    | perito JRS com foto (`imageProfile`) |
| `user_medicos`      | `0000003`    | perito JRS sem foto               |
| `user_medicos_mpi`  | `0000004`    | perito MPI sem foto               |
| `user_secretaria`   | `0000005`    | —                                  |
| `user_medicos_geral`| `0000006`    | —                                  |

## Dados fictícios para Inspeções de Saúde

`dados.mjs` semeia 12 IS cobrindo os casos pedidos para validar a página:

- Finalidades diferentes, algumas repetidas entre si, para checar o filtro de
  Finalidade populando só com as opções da aba (Ativas/Finalizadas) atual.
- Uma IS com finalidade de texto bem longo (`FINALIDADE_LONGA`), para checar
  a quebra de linha na coluna Finalidade.
- IS nas duas abas (Ativas e Finalizadas), com e sem data de entrevista.
- Peritos com foto e sem foto (fotos são `data:image/svg+xml;base64,...`
  embutidas — não dependem de rede/Storage), para o avatar com iniciais vs.
  foto e a animação de hover/foco.
- Pelo menos uma IS com OM preenchida no inspecionado, para o "Nome (OM)" na
  coluna Inspecionado.

## Reaproveitando para outras páginas

- `dados.mjs` exporta `semear()` e pode ser importado isoladamente, ou
  executado como script (`node scripts/verificacao-visual/dados.mjs`) contra
  emuladores já rodando.
- Para adicionar uma nova verificação visual, acrescente um objeto ao array
  `CAPTURAS` em `capturas.mjs`: `{ id, perfil, rodar(pagina, ctx) }`, onde
  `rodar` navega (`pagina.goto(\`${ctx.url}#/sua-rota\`)`), espera o que for
  relevante e chama `ctx.foto('sufixo')` (página inteira) ou
  `ctx.foto('sufixo', locator)` (um elemento específico).
- Se a nova verificação precisar de dados que `dados.mjs` ainda não semeia
  (outra coleção, outro cenário de uma página existente), acrescente ao
  módulo de dados em vez de criar um seed paralelo — mantém tudo reaproveitável
  num único lugar.

## Arquivos

- `dados.mjs` — dados fictícios e função `semear()` (Admin SDK).
- `capturas.mjs` — login via Playwright e lista de cenários/screenshots.
- `orquestrar.mjs` — ponto de entrada chamado pelo `npm run dev:seeded`.
- `screenshots/` — saída gerada (git-ignorada).
