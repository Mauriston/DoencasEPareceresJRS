# Ordem Interna e POP — origem do conteúdo

Conteúdo da página **Consulta › Ordem Interna e POP** (`content/ordem-interna/*.md` e
`public/ordem-interna/*`), extraído dos PDFs assinados que estão no Google Drive da JRS
(pasta `1taJQ7QUKq_RBG9_i0CpsDxvk9tMbjgC1` e subpastas).

## PDFs de origem (Drive) → Firebase Storage

| Documento | Arquivo no Drive | Caminho no Storage |
|---|---|---|
| Ordem Interna HNRe-02-05D | `ORDEM INTERNA HNRe-02-05D JUNTA REGULAR DE SAÚDE.pdf` (`1I2LwlAUeGhwXkdVuOQ5uYdRCamKooo5U`) | `ordem-interna/ordem-interna-hnre-02-05d.pdf` |
| POP 1/2026 | `POP JRS-HNRe 1.2026 MSG IS INGRESSO ASSINADO.pdf` (`1hlFWabLgTuORlI-GYE0q_j73646EgJ5W`) | `ordem-interna/pop-jrs-hnre-01-2026.pdf` |
| POP 2/2026 | `POP JRS-HNRe 2.2026 ATESTADOS DE ORIGEM ASSINADO.pdf` (`16Ch5BgpgzWmtfjCpl8MN9BWNRc1ti3FR`) | `ordem-interna/pop-jrs-hnre-02-2026.pdf` |
| POP 3/2026 | `POP JRS-HNRe 3.2026 ATESTADOS E PERICIAS MENORES ASSINADO.pdf` (`1uUunka2qOBMny2wbVvDPWDPHhx5mePOD`) | `ordem-interna/pop-jrs-hnre-03-2026.pdf` |
| Regimento Interno do HNRe | `PORTARIA HNRe, 107/2025 - REGIMENTO INTERNO.pdf` (`1CN9YSAPTE0fOgRL11GTPaPL2274odkPb`) | `ordem-interna/regimento-interno-hnre-107-2025.pdf` |

O Regimento Interno (Portaria nº 107/HNRe, de 23OUT2025, 34 páginas, assinada pela
Diretora) é a **referência A** da Ordem Interna: no texto, o link
`[Regimento Interno do HNRe](storage:ordem-interna/regimento-interno-hnre-107-2025.pdf)`
abre o PDF numa aba nova. Ele não tem subpágina própria — não é documento da JRS.

Carga: `npx tsx scripts/ordem-interna/upload-ordem-interna-storage.ts <pasta-com-os-5-pdfs>`
(nomes dos arquivos na pasta = nomes de destino). Regras de leitura: `storage.rules`,
bloco `match /ordem-interna/{arquivo=**}`.

## Texto (markdown)

O texto de `content/ordem-interna/*.md` foi transcrito dos PDFs assinados (pymupdf4llm +
conferência página a página contra o PDF renderizado). **A transcrição é fiel ao documento
assinado**, inclusive onde o original tem repetição — por exemplo, no item 5.6 da Ordem
Interna as alíneas "a" e "c" são idênticas no PDF assinado; isso NÃO é erro de transcrição.

## Imagens (`public/ordem-interna/`)

Para cada fluxograma foi escolhida a fonte de maior qualidade **cujo conteúdo confere com o
documento assinado** (cada SVG do Drive foi renderizado e comparado com a imagem do PDF).

| Arquivo | Origem | Observação |
|---|---|---|
| `anexo-a-fluxograma-is-jrs.webp` | imagem embutida em `Anexo A - Fluxograma IS JRS.pdf` (2500×1406) | O SVG do Drive `Fluxograma ANEXO A - IS JRS.svg` **não serve**: apesar do nome, o desenho é o fluxograma do MPI, não o da JRS. |
| `anexo-b-fluxograma-is-mpi.svg` | `FLUXOGRAMA ANEXO B - IS MPI.svg` | Confere com o PDF assinado. |
| `anexo-c-fluxograma-is-mpiq.svg` | `FLUXOGRAMA-ANEXO-C-IS-MPIQ.svg` | Confere com o PDF assinado. |
| `anexo-d-fluxograma-tramitacao-ao.svg` | `FLUXOGRAMA-ANEX0-D-AO.svg` | Confere com o PDF assinado. |
| `anexo-e-fluxograma-cancelamento-is.webp` | imagem embutida em `Anexo E - Fluxograma Cancelamento IS.pdf` (2500×1133) | O SVG do Drive `FLUXOGRAMA-ANEXO-E-CANCELAMENTO-IS.svg` é uma **versão anterior** (tem um gateway de convergência a mais e eventos de fim diferentes). |
| `pop-1-fluxograma-msg-concursos.svg` | `FLUXOGRAMA-MSG-IS-CONCURSOS.svg` | **Divergência conhecida:** a página de anexo do PDF assinado do POP 1/2026 traz, por engano, o fluxograma de Atestado de Origem (o mesmo do POP 2). Aqui é renderizado o fluxograma correto, que corresponde ao título do anexo e ao procedimento descrito. |
| `pop-2-fluxograma-tramitacao-ao.svg` | idem `anexo-d-fluxograma-tramitacao-ao.svg` | É o mesmo diagrama do Anexo D da Ordem Interna. |
| `pop-3-fluxograma-atestados-bordo.svg` | `FLUXOGRAMA ATESTADOS MÉDICOS MILITARES DE BORDO.svg` | Confere com o PDF assinado. |
| `pop-1-planilha-aba-principal.webp`, `pop-1-planilha-listas-por-conclusoes.webp`, `pop-1-planilha-resumo.webp`, `pop-1-botao-gerar-minuta.webp`, `pop-1-gerador-de-minuta.webp` | imagens embutidas no PDF assinado do POP 1/2026 | Ilustrações do corpo do POP (abas da planilha e gerador de minuta), convertidas para WebP. |

Os SVGs do Drive são exportações do bpmn-js; antes de entrar em `public/` foram limpos dos
elementos de edição (`djs-hit`, `djs-outline`, classe `selected`), que não fazem parte do
desenho.

## Dados pessoais nas capturas do POP 1/2026

As capturas do corpo do POP 1/2026 vêm da planilha real de um concurso e mostravam
número de inscrição e nome de candidatos. Nas quatro em que isso aparecia —
`pop-1-planilha-aba-principal.webp`, `pop-1-planilha-listas-por-conclusoes.webp`,
`pop-1-botao-gerar-minuta.webp` e `pop-1-gerador-de-minuta.webp` — essas colunas foram
**pixelizadas de forma irreversível** (bloco de 9 px seguido de desfoque gaussiano),
preservando a estrutura da planilha, as conclusões, os destaques e as setas.
`pop-1-planilha-resumo.webp` só traz totais e não precisou de tratamento.
O PDF assinado no Storage continua íntegro (é o documento oficial, atrás de login).
