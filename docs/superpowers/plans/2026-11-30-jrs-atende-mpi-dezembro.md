# Médicos da JRS atendem IS do MPI na 1ª semana de dezembro/2026 — plano

> Execução nativa. Decisões do usuário (30/11/2026): janela 01/12–04/12/2026; o perito de uma IS pode agir sobre ela mesmo sendo de outro AMP; Admin entra como médico da JRS; MPI continua preferencial.

**Goal:** Na janela, médicos da JRS (perfis `user_medicos` e `admin`) aparecem como candidatos nas IS de competência MPI, depois dos médicos do MPI, com os próprios turnos/bloqueios; fora dela nada muda.

**Architecture:** `utils/agendaJrsMpi.ts` (puro): janela, `perfilAtendeAmp`, `candidatosAgendaDoAmp` (MPI primeiro, JRS depois), `peritoAtendeAmpNaData`, `bloqueiosParaAmp` (bloqueios sintéticos que tiram os médicos da JRS fora da janela, só em memória). As telas de agendamento trocam `peritosDoAmp`/`bloqueios` por esses derivados; sem os derivados o comportamento antigo (estrito) permanece. `perfilCompetenteIS` ganha o 3º argumento `ehPeritoDaIS`.

## Tasks
1. `utils/agendaJrsMpi.ts` + testes (`utils/__tests__/agendaJrsMpi.test.ts`).
2. `perfilCompetenteIS(perfil, amp, ehPeritoDaIS?)` + testes e os 4 usos (Ficha, menu do histórico, ações da IS, Início).
3. Telas: AgendarDialog, AgendarNoHorarioDialog, TrocarPeritoDialog, InspecaoForm, ISPorFotoForm.
