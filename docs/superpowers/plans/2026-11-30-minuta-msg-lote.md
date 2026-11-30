# Minutar MSG em lote Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (execução nativa escolhida pelo usuário). Steps com checkbox.

**Goal:** Botão "Minutar MSG em Lote" no card Pendências da Início que junta várias IS compatíveis numa só MSG (modelo m02 do Admin) e registra uma cópia na ficha de cada inspecionado.

**Architecture:** Construtor puro (`utils/minutaMsgLote.ts`) + leitura do modelo m02 salvo (`services/modelosMinutaMSG.ts`) + registro por IS (`services/mensagensIS.ts`) + modo de seleção no card (`components/home/Pendencias.tsx`) + diálogo (`components/home/MinutarMsgLoteDialog.tsx`).

**Tech Stack:** React + TypeScript, vitest.

**Spec:** `docs/superpowers/specs/2026-11-30-minuta-msg-lote-design.md`

## Global Constraints
- Modelo: `config/minutasMSG.m02` (padrão `CATALOGO_MINUTAS_MSG` chave `m02`); linha "UNO - …" é o molde repetido (UNO, DOIS, TRÊS…); linhas-exemplo DOIS/"TRÊS…" saem; "(Deverá ser dispensada de {{restricoes}})" só com restrições (Verificações e Términos), sem os parênteses.
- Compatível = mesma finalidade e mesmos PARA/INFO (tabela Anexo M); IS com "[preencher…]" ou minuta de incapacidade definitiva: não selecionável.
- Botão só com ≥ 2 pendências "Minuta MSG" e permissão `inspecoes.gerarMinuta`; modo de seleção lista todas (sem o limite de 8).
- Registro: um doc `mensagensIS` por IS (campos atuais; sem mudar `firestore.rules`).

## Review Focus
- Lote com 1 IS marcada ou 0: botão de gerar desabilitado.
- Restrições mistas (uma IS com, outra sem): só a com restrições leva o trecho.
- Mais de 10 IS: numeração continua (ONZE…/"11 -").
- Falha parcial ao registrar: relata quais IS ficaram sem registro.
- Modelo salvo sem linha ordinal: erro claro, nada gravado.

### Task 1: Construtor do texto e compatibilidade
**Files:** Create `utils/minutaMsgLote.ts`; Modify `utils/minutaMensagemResultado.ts` (export `restricoesDaMensagem`); Test `utils/__tests__/minutaMsgLote.test.ts`.
**Interfaces — Produces:** `EntradaLote { is: ISParaMinuta & { id: string; dataConclusao?: string }; om?: string; feminino?: boolean; vinculo?: string }`; `DestinoLote { finalidade; para; info }`; `destinoDaIS(e: EntradaLote): DestinoLote | null`; `compativeis(a: DestinoLote | null, b: DestinoLote | null): boolean`; `camposMsgLote(modelo: Record<string,string>, entradas: EntradaLote[]): CamposMsgIS` (lança `Error` se o modelo não tiver linha ordinal).
- [ ] RED: testes (2 IS → UNO/DOIS, sem "TRÊS…", assunto, DS-1A por IS; restrições mistas; 12 IS; modelo sem ordinal lança; compativeis).
- [ ] Implementar; GREEN; commit.

### Task 2: Serviços
**Files:** Modify `services/modelosMinutaMSG.ts` (guardar cru, `modeloLoteAtivo(): Record<string,string>`), `services/mensagensIS.ts` (`registrarMensagemLote`).
**Interfaces — Produces:** `modeloLoteAtivo()` = `minutaCatalogoComPadrao(m02, cru.m02)`; `registrarMensagemLote(isList: {id;is;inspecionadoId;finalidade}[], campos: CamposMsgIS, quem): Promise<{ registradas: string[]; falhas: { is: number; erro: string }[] }>`.
- [ ] Implementar; `tsc`; commit.

### Task 3: Card e diálogo
**Files:** Modify `components/home/Pendencias.tsx`, `components/Home.tsx`; Create `components/home/MinutarMsgLoteDialog.tsx`.
**Interfaces — Consumes:** Task 1 e 2. `Pendencia` ganha `lote?: EntradaLote` (só nas pendências "Minuta MSG"); `Pendencias` ganha `podeLote?: boolean`, `onGerarLote?: (sel: EntradaLote[]) => void`.
- [ ] Modo de seleção (checkbox por linha, desabilita incompatíveis, rodapé com "Minutar MSG em Lote" / "Gerar (N)" / "Cancelar"); diálogo só leitura com Registrar; `tsc`, `vitest`, `check:ds`; commit.
