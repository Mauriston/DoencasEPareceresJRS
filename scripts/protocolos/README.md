# Protocolos Clínico-Assistenciais do HNRe (2025)

Dois scripts de carga, rodados **uma vez** quando o documento é publicado ou revisado.
A página que consome tudo isso é `components/ProtocolosGuide.tsx` (Consulta › Protocolos Clínicos).

## 1. Extrair o texto, as tabelas e as imagens do PDF

```bash
pip install pymupdf pymupdf4llm pillow
```

```bash
python3 scripts/protocolos/extrair-protocolos-pdf.py <caminho-do-pdf>
```

O script lê `chunks.json` (o Markdown por página gerado por `pymupdf4llm`, com `page_chunks=True`,
`write_images=True`) e grava, numa pasta `out/` ao lado dele:

* `out/md/NN-<slug>.md` — um arquivo por protocolo, 35 ao todo, com os títulos normalizados
  (`#` protocolo, `##` seção do protocolo, `###` subtítulo), um autor por linha no começo do
  protocolo, tabelas em GFM (incluindo as que continuam na página seguinte) e as figuras no lugar
  em que aparecem no PDF;
* `out/img/<slug>-NN.webp` — as figuras (fluxogramas, quadros e radiografias), sem as decorativas
  e sem as faixas em branco;
* `out/img/capa-NN.webp` — as páginas 1 a 4 do PDF (capa, fachada, autoridades e folha de rosto)
  inteiras, a 150 dpi, que a página mostra ao abrir. Só saem quando o PDF é passado no argumento;
* `out/indice.ts` — o índice pronto para `components/protocolos/indice.ts` (capa, 18 seções e 35
  protocolos, sem o texto);
* `out/manifesto.json` — seções, protocolos e contagem de imagens.

Copie o resultado para o app:

```bash
cp out/md/*.md    content/protocolos-hnre/
cp out/img/*.webp public/protocolos/
cp out/indice.ts  components/protocolos/indice.ts
```

O caminho das imagens dentro dos `.md` é sempre relativo — `protocolos/<arquivo>.webp` — e é
resolvido em tempo de execução a partir da base do app (`utils/protocolosMarkdown.ts`).

`utils/__tests__/protocolosHnre.test.ts` confere o resultado: 18 seções, 35 protocolos, nenhum id
repetido, todo texto começando pelo próprio título, as 4 páginas da capa com texto alternativo, um
autor por linha onde há mais de um, toda imagem citada existente em `public/protocolos/` e nenhuma
imagem sobrando na pasta.

## 2. Enviar o PDF integral ao Firebase Storage

```bash
npx tsx scripts/protocolos/upload-protocolos-storage.ts <caminho-do-pdf>
```

Grava em `protocolos-hnre/protocolos-clinicos-hnre-2025.pdf`
(`PROTOCOLOS_HNRE_PDF_PATH`, em `services/firebaseStorageNormas.ts`), que é o que o botão
**Download** da página abre em nova aba. A leitura exige login — ver o bloco
`match /protocolos-hnre/{arquivo=**}` em `storage.rules`, que precisa estar publicado
(`firebase deploy --only storage`, ou Console do Firebase › Storage › Regras).
