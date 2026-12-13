# Carga das normas da página Legislação

`carga-normas.ts` envia ao Firebase Storage (`legislacao/<id>.pdf`) e cadastra no Firestore
(`legislacao/<id>`) as normas novas (8 + NORDINAVNATAL nº 90-03): DGPM-308, DGPM-401, Portaria GM-MD 4.569/2026, Res. CFM
2.217/2018 e 2.473/2026, MaTDoc, SGM-105 REV 6 e RDM. O texto de cada uma está em
`content/legislacao/<id>.md` (o id é o mesmo do documento) e as capas em `public/legislacao/capas/`.

```bash
# 1) ensaio: só lê; mostra o que seria enviado/criado
npx tsx scripts/legislacao/carga-normas.ts <pasta-dos-pdfs> --dry-run
# 2) carga de verdade
npx tsx scripts/legislacao/carga-normas.ts <pasta-dos-pdfs>
```

- Credencial: `GOOGLE_APPLICATION_CREDENTIALS` (service account do projeto `jrs-app-web`, Admin SDK).
- Não sobrescreve: documento ou PDF já existente é pulado. `ordem` = maior ordem existente + 1, + 2…
- Falha, sem gravar nada, se faltar o PDF de uma norma ainda não cadastrada; norma já cadastrada pode ficar sem PDF na pasta.
- O **MaTDoc (14,6 MB)** só sobe por este script (Admin SDK): o formulário do app limita o PDF a 10 MB.
- `imageUrl` reaproveita as imagens já usadas (DGPM → a da DGPM-310; CFM → a da Res. 2.430/2025; Portaria → a da 3.551/2021; Outras MB → a da DGPM-310).
