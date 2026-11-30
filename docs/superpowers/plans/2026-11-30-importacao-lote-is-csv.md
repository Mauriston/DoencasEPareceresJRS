# Importação em lote de IS finalizadas (CSV) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Botão exclusivo do Admin em Inspeções que importa em lote, de um CSV, IS já finalizadas (status "TIS assinado") com laudo apto padrão, datas replicadas e horário retroativo no primeiro slot livre do perito.

**Architecture:** Regras puras e testáveis em `utils/importacaoLoteIS.ts` (CSV → propostas por linha, laudo padrão, alocação de slots). A gravação reaproveita `importarInspecao` (`services/firestoreInspecoes.ts`), linha a linha. Um diálogo (`components/inspecoes/ImportarLoteISDialog.tsx`) mostra a pré-visualização (importa / ignorada + motivo) antes de gravar e o relatório depois.

**Tech Stack:** React + TypeScript + Vite, Tailwind, Firestore, vitest.

**Spec:** `docs/superpowers/specs/2026-11-30-importacao-lote-is-csv-design.md`

## Global Constraints

- Só `perfil === 'admin'` vê o botão e executa a importação (checar também no handler).
- Colunas do CSV: `IS, Finalidade, Nome, NIP, AMP, Situação, Início, Laudo, TIS` (separador `,` ou `;`, BOM tolerado, datas `DD/MM/AAAA`, cabeçalho sem diferenciar acento/caixa).
- IS importada: `status: 'tis_assinado'` (situação Finalizada), mesmo sem DS-1a (`ds1a: ''`), com `tis` da coluna TIS.
- `dataLaudo`, `dataEntrevista` (data + hora do slot) e `dataConclusao` = coluna **Laudo** da planilha; `dataAbertura` = coluna **Início**.
- Perito: AMP "MPI/HNRE <nome>" → perito do app; valem Júlio César, Mônica Virgínia, Mauriston, 1T Oliveira, 2T Cassundé; sem exigir que a data seja dia de atendimento do perito.
- Laudo padrão: primeiro modelo de categoria `apto` em `laudosPermitidos` da regra da finalidade/vínculo (`data/formasConclusaoIS.json`) que só tenha o campo `{{finalidade}}` ou nenhum; senão laudo vazio e a linha vai ao relatório como "sem laudo padrão".
- Não sobrescrever IS existente; não inventar laudo; IS em lote não gera pendência de e-mail de abertura nem de agendamento.
- Horário: primeiro slot livre do perito no dia (`slotsLivresDoDia`), contando slots já tomados por linhas anteriores do lote; sem slot livre → importa com a data, sem horário, e relata "sem horário".

## Review Focus

- CSV com `;`, aspas, BOM e linhas em branco ao final: parseia sem linha-fantasma.
- NIP com zeros à esquerda ou pontuação (`05034507`, `0503.4507`): acha o inspecionado.
- Duas IS do mesmo perito e dia no mesmo lote: não caem no mesmo slot.
- Reenvio do mesmo CSV: todas ignoradas como "já cadastrada", nada duplicado.
- Data inválida (`31/02/2026`) ou vazia: linha ignorada com motivo, lote segue.

---

### Task 1: Leitor de CSV e linhas normalizadas

**Files:**
- Create: `utils/importacaoLoteIS.ts`
- Test: `utils/__tests__/importacaoLoteIS.test.ts`

**Interfaces:**
- Produces:
  - `export interface LinhaLoteIS { linha: number; is: string; finalidade: string; nome: string; nip: string; amp: string; situacao: string; inicio: string; laudo: string; tis: string }` (`inicio`/`laudo` já em `AAAA-MM-DD` ou `''` se ilegível; `is` só dígitos sem zeros à esquerda via `numeroDaIs`; `nip` via `normalizarNip` de `utils/dados`).
  - `export const lerCsvLoteIS = (texto: string): { linhas: LinhaLoteIS[]; erro?: string }` — `erro` quando faltar coluna obrigatória (IS, Finalidade, NIP, AMP, Início, Laudo).

- [ ] **Step 1: Write the failing tests** — `lerCsvLoteIS` com: (a) CSV `;` com BOM e cabeçalho `Início`/`Laudo` → 1ª linha `{ is:'1248200', inicio:'2026-10-19', laudo:'2026-10-27', nip:'26211521' }`; (b) campo entre aspas com vírgula no nome; (c) linhas em branco no fim ignoradas; (d) cabeçalho sem `NIP` → `erro` contendo "NIP"; (e) data `31/02/2026` → `laudo: ''`.
- [ ] **Step 2: Run** `npx vitest run utils/__tests__/importacaoLoteIS.test.ts` — Expected: FAIL (módulo inexistente).
- [ ] **Step 3: Implement** `lerCsvLoteIS` em `utils/importacaoLoteIS.ts`; detectar separador pela 1ª linha; reutilizar `dataDoSinais`, `numeroDaIs` (`utils/importacaoIS.ts`) e `normalizarNip`.
- [ ] **Step 4: Run** o mesmo comando — Expected: PASS.
- [ ] **Step 5: Commit** `feat(is-lote): leitor de CSV`.

### Task 2: Laudo padrão e perito

**Files:**
- Modify: `utils/importacaoLoteIS.ts`
- Test: `utils/__tests__/importacaoLoteIS.test.ts`

**Interfaces:**
- Consumes: `regraDaIS`, `identificarLaudo`/`validarLaudo`, `FormasConclusao` (`utils/validacaoLaudo.ts`); `PeritoIS` (`services/peritosIS.ts`); `normalizarBusca` (`utils/corposQuadros.ts`).
- Produces:
  - `export const laudoAptoPadrao = (f: FormasConclusao, finalidade: string, vinculo: string, tipoServico?: TipoServico): string | null` — texto do modelo apto com `{{finalidade}}` preenchido com o nome da finalidade do app; `null` se não houver.
  - `export const peritoDoAmp = (amp: string, peritos: PeritoIS[]): PeritoIS | null` — pega o texto após a junta (`MPI/HNRE CASSUNDE` → `CASSUNDE`), compara por tokens normalizados como prefixo de palavras de `usuario`+`nome` (cobre `JULIO CESA` truncado); `null` se 0 ou >1 perito casar.

- [ ] **Step 1: Write the failing tests** — `laudoAptoPadrao(f,'Controle trienal','Carreira')` retorna string que, passada a `validarLaudo` com a mesma regra, não gera achado de severidade `erro`; finalidade sem modelo apto simples → `null`; `peritoDoAmp('MPI/HNRE CASSUNDE', [ {usuario:'2T CASSUNDÉ',...}, {usuario:'CT MAURISTON',...} ])` → o de Cassundé; `'MPI/HNRE JULIO CESA'` casa `CF JULIO CESAR`; nome ambíguo ou ausente → `null`.
- [ ] **Step 2: Run** o arquivo de teste — Expected: FAIL.
- [ ] **Step 3: Implement** as duas funções.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(is-lote): laudo apto padrão e perito`.

### Task 3: Proposta por linha e alocação de slots

**Files:**
- Modify: `utils/importacaoLoteIS.ts`, `services/firestoreInspecoes.ts` (tipo `DadosImportacaoIS` e `InspecaoDoc`)
- Test: `utils/__tests__/importacaoLoteIS.test.ts`

**Interfaces:**
- Consumes: `acharFinalidade` (`utils/importacaoIS.ts`), `vinculoDoInspecionado` (`services/firestoreMilitares.ts`), `tipoServicoDoCadastro` (`utils/contextoLaudo.ts`), `slotsLivresDoDia` (`utils/disponibilidadeAgenda.ts`), `chavesOcupadas`, `ocupadosDe`, `duracaoDoGrupo` (`utils/inspecoes.ts`).
- Produces:
  - `export interface ContextoLote { grupos: GrupoFinalidadeIS[]; formas: FormasConclusao; militares: MilitarRecord[]; peritos: PeritoIS[]; existentes: Set<string> /* ids de IS */; config: ConfigAgenda; bloqueios: BloqueioAgenda[]; ocupados: Set<string>; usuario: string }`
  - `export type ResultadoLinha = { linha: LinhaLoteIS; ok: true; dados: DadosImportacaoIS; avisos: string[] } | { linha: LinhaLoteIS; ok: false; motivo: string }`
  - `export const proporLote = (linhas: LinhaLoteIS[], ctx: ContextoLote): ResultadoLinha[]` — processa em ordem, adiciona ao `ocupados` (cópia) as `chavesOcupadas` de cada slot atribuído; motivos de `ok:false`: "IS já cadastrada", "Inspecionado (NIP) não cadastrado", "Finalidade não reconhecida", "Perito não identificado", "Data do laudo inválida"; avisos: "sem laudo padrão", "sem horário". `dados` inclui `emailsDispensados: { agendamento: <dataEntrevista> }` e `importadaEmLote: true`.
  - `InspecaoDoc` ganha `importadaEmLote?: boolean`; `DadosImportacaoIS` passa a incluir `'importadaEmLote' | 'emailsDispensados'` e o `completo` de `importarInspecao` já os grava.

- [ ] **Step 1: Write the failing tests** — com fixtures de `public/finalidadesIS.json` e `data/formasConclusaoIS.json` (padrão de `importacaoIS.test.ts`): linha válida → `ok`, `dados.status==='tis_assinado'`, `dataLaudo===dataConclusao===laudo` e `dataEntrevista` = `${laudo}T08:00`-like (1º slot livre, hora vinda de `slotsLivresDoDia`); duas linhas, mesmo perito/dia → horas diferentes; IS em `existentes` → `ok:false` "já cadastrada"; dia sem turno → aviso "sem horário" e `dataEntrevista` só a data; o doc produzido não é pendente: `agendamentoPendente(doc,hoje)===false` e `aberturaPendente(doc)===false`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** `proporLote` e ajustar os tipos em `services/firestoreInspecoes.ts`.
- [ ] **Step 4: Run** o teste e `npx tsc --noEmit` — Expected: PASS, sem erros de tipo.
- [ ] **Step 5: Commit** `feat(is-lote): proposta por linha e slots retroativos`.

### Task 4: Gravação do lote

**Files:**
- Modify: `services/firestoreInspecoes.ts`
- Test: coberto por Task 3 (regras) — aqui só tipagem e `tsc`

**Interfaces:**
- Consumes: `importarInspecao(id, dados, null, reservarSlot)`, `ResultadoLinha`.
- Produces: `export const importarLoteIS = async (propostas: Extract<ResultadoLinha,{ok:true}>[], onProgresso?: (feitas: number, total: number) => void): Promise<{ gravadas: string[]; falhas: { is: string; erro: string }[] }>` — grava em sequência; `reservarSlot = dados.dataEntrevista.includes('T')`; se o erro for "horário acabou de ser ocupado", refaz uma vez sem horário e relata aviso; qualquer outro erro vai para `falhas` sem interromper o lote.

- [ ] **Step 1: Implement** `importarLoteIS` em `services/firestoreInspecoes.ts`.
- [ ] **Step 2: Run** `npx tsc --noEmit` — Expected: sem erros.
- [ ] **Step 3: Commit** `feat(is-lote): gravação em lote`.

### Task 5: Diálogo e botão do Admin

**Files:**
- Create: `components/inspecoes/ImportarLoteISDialog.tsx`
- Modify: `components/Inspecoes.tsx` (junto de `ISPorFotoForm`, ~linha 754, e do menu de ações, usando `ehAdmin`, linha 151)

**Interfaces:**
- Consumes: `lerCsvLoteIS`, `proporLote`, `importarLoteIS`, `carregarFormasConclusao`; props de `Inspecoes.tsx`: `militares`, `peritos`, `config`, `bloqueios`, `lista`, `usuario`.
- Produces: `ImportarLoteISDialog: React.FC<{ aberto: boolean; onClose: () => void; contexto: Omit<ContextoLote,'formas'|'grupos'|'existentes'|'ocupados'> & { inspecoes: InspecaoRecord[] }; onConcluido: (gravadas: number) => void }>` — passos: escolher arquivo → pré-visualização em tabela (IS, nome, finalidade, perito, horário, laudo, situação importa/ignorada + motivo/avisos) → botão "Importar N IS" → barra de progresso → relatório (gravadas, ignoradas, falhas). Reaproveitar o dialog/drawer e os tokens de design usados em `ISPorFotoForm` (`casca`), sem classes `text-[Npx]` (regra do `verificar-ds`).
- Botão "Importar IS em lote (CSV)" renderizado só quando `ehAdmin`.

- [ ] **Step 1: Implement** o diálogo e o botão.
- [ ] **Step 2: Run** `npx tsc --noEmit && npm run lint --if-present && npx vitest run` — Expected: tudo passa (inclui o `verificar-ds`, se existir em `package.json` scripts).
- [ ] **Step 3: Verify manualmente** com `npm run dev` e um CSV de 3 linhas (uma válida, uma IS repetida, uma com NIP inexistente) logado como Admin; conferir que o botão não aparece para outro perfil.
- [ ] **Step 4: Commit** `feat(is-lote): diálogo e botão exclusivo do Admin`.

## Self-review

Cobertura da spec: botão Admin (T5), pré-visualização/relatório (T5), TIS assinado sem DS-1a e datas (T3), laudo padrão (T2), perito (T2), sem pendência de e-mail (T3, teste), slot retroativo (T3/T4), pular existentes e motivos (T3). Nota: IS finalizada nunca é pendente de abertura/agendamento (`aberturaPendente` exige `aberta`; `agendamentoPendente` exige agendada/reagendada); o `emailsDispensados.agendamento` e `importadaEmLote` são cinto e suspensório. Pendências de resultado/NAC não estão no escopo pedido.
