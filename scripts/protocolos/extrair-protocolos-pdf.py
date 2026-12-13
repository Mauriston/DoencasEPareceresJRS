"""Converte o PDF dos Protocolos Clínicos do HNRe em um .md por protocolo.

Entrada : chunks.json (pymupdf4llm, page_chunks) + img/ (imagens extraídas)
          e, opcionalmente, o PDF (argv[1]) para gerar as páginas da capa.
Saída   : out/md/<nn>-<slug>.md, out/img/<slug>-<n>.webp,
          out/img/capa-<n>.webp (páginas 1 a 4, com o PDF) e out/indice.ts.
"""
import json, os, re, sys, unicodedata, shutil
from PIL import Image, ImageStat

RAIZ = os.path.dirname(os.path.abspath(__file__))
SAIDA_MD = os.path.join(RAIZ, 'out', 'md')
SAIDA_IMG = os.path.join(RAIZ, 'out', 'img')

# ── Seções e protocolos (índice do documento) ────────────────────────────────
# (romano, nome da seção, [(título do protocolo, página do PDF onde começa)])
ESTRUTURA = [
    ('I', 'Cardiologia', [
        ('CRISE HIPERTENSIVA', 11),
        ('DOR TORÁCICA', 18),
        ('PARADA CARDIORRESPIRATÓRIA', 24),
    ]),
    ('II', 'Neurologia', [
        ('ACIDENTE VASCULAR ENCEFÁLICO', 30),
        ('EPILEPSIAS E CRISES CONVULSIVAS', 34),
    ]),
    ('III', 'Pneumologia', [
        ('PNEUMONIA ADQUIRIDA NA COMUNIDADE', 38),
        ('CRISE ASMÁTICA', 42),
        ('DOENÇA PULMONAR OBSTRUTIVA CRÔNICA', 46),
        ('TROMBOEMBOLISMO PULMONAR', 54),
    ]),
    ('IV', 'Anestesiologia', [
        ('INTUBAÇÃO OROTRAQUEAL E VENTILAÇÃO MECÂNICA', 59),
        ('PARÂMETROS DA VENTILAÇÃO MECÂNICA NO PÓS-IOT', 66),
        ('MANEJO DA DOR AGUDA NA EMERGÊNCIA', 68),
    ]),
    ('V', 'Gastroenterologia', [
        ('HEMORRAGIA DIGESTIVA ALTA', 73),
        ('HEMORRAGIA DIGESTIVA BAIXA', 77),
        ('DOR ABDOMINAL E DIAGNÓSTICOS DIFERENCIAIS', 82),
    ]),
    ('VI', 'Hematologia', [
        ('CRISE FALCÊMICA', 87),
    ]),
    ('VII', 'Infectologia', [
        ('ARBOVIROSES', 92),
        ('INFECÇÕES DAS VIAS AÉREAS SUPERIORES', 99),
        ('INFECÇÕES DO TRATO URINÁRIO', 103),
    ]),
    ('VIII', 'Dermatologia', [
        ('FARMACODERMIAS E “RASH”', 108),
    ]),
    ('IX', 'Toxicologia', [
        ('INTOXICAÇÕES EXÓGENAS', 116),
    ]),
    ('X', 'Nefrologia', [
        ('DISTÚRBIOS HIDROELETROLÍTICOS E ÁCIDO-BÁSICOS', 123),
        ('RABDOMIÓLISE', 134),
    ]),
    ('XI', 'Endocrinologia', [
        ('CETOACIDOSE DIABÉTICA E ESTADO HIPERGLICÊMICO HIPEROSMOLAR', 138),
        ('INSUFICIÊNCIA SUPRARRENAL AGUDA', 144),
    ]),
    ('XII', 'Tocoginecologia', [
        ('URGÊNCIAS TOCOGINECOLÓGICAS', 149),
    ]),
    ('XIII', 'Urologia', [
        ('URGÊNCIAS UROLÓGICAS', 160),
    ]),
    ('XIV', 'Oftalmologia', [
        ('URGÊNCIAS OFTALMOLÓGICAS', 164),
    ]),
    ('XV', 'Oncologia', [
        ('NEUTROPENIA FEBRIL', 172),
    ]),
    ('XVI', 'Ortopedia e Traumatologia', [
        ('AVALIAÇÃO DA RADIOGRAFIA ORTOPÉDICA NA EMERGÊNCIA', 177),
        ('LOMBALGIA AGUDA ATRAUMÁTICA NA EMERGÊNCIA', 182),
        ('CUIDADOS PERI-OPERATÓRIOS EM ORTOPEDIA', 186),
        ('ABORDAGEM INICIAL AO PACIENTE POLITRAUMATIZADO', 191),
    ]),
    ('XVII', 'Psiquiatria', [
        ('AGITAÇÃO PSICOMOTORA', 196),
    ]),
    ('XVIII', 'Núcleo de Segurança do Paciente', [
        ('RECONHECIMENTO E PROTOCOLO À DETERIORAÇÃO CLÍNICA', 201),
    ]),
]

FIM_DO_TEXTO = 208  # última página do PDF


def slug(txt: str) -> str:
    t = unicodedata.normalize('NFKD', txt).encode('ascii', 'ignore').decode()
    t = re.sub(r'[^a-zA-Z0-9]+', '-', t).strip('-').lower()
    return re.sub(r'-{2,}', '-', t)


def normalizar(txt: str) -> str:
    """Minúsculas sem acento, só letras e dígitos — para comparar títulos."""
    t = unicodedata.normalize('NFKD', txt).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]', '', t.lower())


# ── 1. Lê os chunks e localiza o início de cada protocolo ────────────────────
chunks = {c['page']: c['text'] for c in json.load(open(os.path.join(RAIZ, 'chunks.json')))}

PROTOCOLOS = []  # (secao_romano, secao_nome, titulo, pagina_inicial)
for romano, secao, itens in ESTRUTURA:
    for titulo, pagina in itens:
        PROTOCOLOS.append({'secao': secao, 'romano': romano, 'titulo': titulo, 'pagina': pagina})

LINHA_TITULO = re.compile(r'^#{1,6} +(?:<mark>)?\*{0,2}(.+?)\*{0,2}(?:</mark>)? *$')


def achar_linha_titulo(pagina: int, titulo: str):
    """Índice da linha do título do protocolo na página, ou None."""
    alvo = normalizar(titulo)
    for i, linha in enumerate(chunks[pagina].split('\n')):
        m = LINHA_TITULO.match(linha)
        if m and normalizar(m.group(1)) == alvo:
            return i
    return None


# ── 2. Monta o texto bruto de cada protocolo ─────────────────────────────────
for idx, p in enumerate(PROTOCOLOS):
    i = achar_linha_titulo(p['pagina'], p['titulo'])
    if i is None:
        raise SystemExit(f"Título não encontrado na página {p['pagina']}: {p['titulo']}")
    p['linha'] = i

for idx, p in enumerate(PROTOCOLOS):
    fim_pagina = PROTOCOLOS[idx + 1]['pagina'] if idx + 1 < len(PROTOCOLOS) else FIM_DO_TEXTO + 1
    fim_linha = PROTOCOLOS[idx + 1]['linha'] if idx + 1 < len(PROTOCOLOS) else 0
    partes = []
    for pagina in range(p['pagina'], fim_pagina + 1):
        if pagina > FIM_DO_TEXTO:
            break
        linhas = chunks.get(pagina, '').split('\n')
        ini = p['linha'] if pagina == p['pagina'] else 0
        fim = fim_linha if pagina == fim_pagina else len(linhas)
        partes.append('\n'.join(linhas[ini:fim]))
    p['bruto'] = '\n'.join(partes)


# ── 3. Limpeza ───────────────────────────────────────────────────────────────
PAGINA_SOLTA = re.compile(r'^\*{0,2} *\d{1,3} *\*{0,2}$')
CABECALHO_TABELA = re.compile(r'^\|( *[-:]+ *\|)+$')


def e_imagem_util(caminho: str) -> bool:
    """Descarta imagens em branco (faixas decorativas vazias do PDF)."""
    with Image.open(caminho) as im:
        est = ImageStat.Stat(im.convert('L'))
    return est.stddev[0] > 3.0


def limpar(texto: str) -> list[str]:
    texto = texto.replace('<mark>', '').replace('</mark>', '')
    saida = []
    for linha in texto.split('\n'):
        bruta = linha.rstrip()
        if PAGINA_SOLTA.match(bruta.strip()):
            continue
        saida.append(bruta)
    return saida


def nivel_titulo(linha: str):
    m = re.match(r'^(#{1,6}) +(.*)$', linha)
    return (len(m.group(1)), m.group(2).strip()) if m else None


BOLD_SOLTO = re.compile(r'^\s*\*\*(\d+\.\s*[^*]+?)\*\*\s*$')
NUM_BOLD_SOLTO = re.compile(r'^\s*(\d+)\.\s*\*\*([^*]+?)\*\*\s*$')
BOLD_RECUADO = re.compile(r'^\s{3,}\*\*([^*]+?)\*\*\s*$')


def normalizar_titulos(linhas: list[str], titulo_protocolo: str) -> list[str]:
    """###→#(título), ####→##, #####/######→###. Remove ** do texto do título."""
    saida, primeiro = [], True
    for linha in linhas:
        nt = nivel_titulo(linha)
        if not nt:
            # Linhas soltas em negrito que o PDF usa como subtítulo viram ###.
            m = BOLD_SOLTO.match(linha) or BOLD_RECUADO.match(linha)
            if m:
                saida.append(f'### {m.group(1).strip()}')
                continue
            m = NUM_BOLD_SOLTO.match(linha)
            if m:
                saida.append(f'### {m.group(1)}. {m.group(2).strip()}')
                continue
            saida.append(linha)
            continue
        nivel, texto = nt
        texto = re.sub(r'\*\*(.+?)\*\*', r'\1', texto).strip()
        texto = re.sub(r'\s{2,}', ' ', texto)
        if primeiro and normalizar(texto) == normalizar(titulo_protocolo):
            saida.append(f'# {texto}')
            primeiro = False
            continue
        novo = 2 if nivel <= 4 else 3
        saida.append(f'{"#" * novo} {texto}')
    return saida


def celulas(linha: str) -> list[str]:
    return [c.strip() for c in linha.strip().strip('|').split('|')]


def enxugar_tabela(bloco: list[str]) -> list[str]:
    """Remove colunas cujas células só têm traços (marcadores do PDF virados coluna)."""
    linhas = [celulas(l) for l in bloco if not CABECALHO_TABELA.match(l)]
    if len(linhas) < 2:
        return bloco
    n = max(len(l) for l in linhas)
    if n < 3:
        return bloco
    descartar = []
    for c in range(n):
        valores = [l[c] if c < len(l) else '' for l in linhas]
        so_tracos = all(re.fullmatch(r'(?:-|<br>|\s)*', v or '') for v in valores)
        if so_tracos and any(v for v in valores):
            descartar.append(c)
    if not descartar:
        return bloco
    novo = []
    for l in linhas:
        mantidas = [(l[c] if c < len(l) else '') for c in range(n) if c not in descartar]
        novo.append('|' + '|'.join(mantidas) + '|')
    sep = '|' + '|'.join(['---'] * (n - len(descartar))) + '|'
    return [novo[0], sep] + novo[1:]


def titulo_vazado(bloco: list[str]) -> tuple[str | None, list[str]]:
    """Primeira linha que, na verdade, é o título da tabela esparramado em colunas."""
    if len(bloco) < 4:
        return None, bloco
    cab, corpo1 = celulas(bloco[0]), celulas(bloco[2])
    limpo = lambda c: re.sub(r'\*\*|<br>', '', c).strip()
    if not all(re.fullmatch(r'\*\*.+\*\*', c.replace('<br>', '').strip() or 'x') for c in corpo1):
        return None, bloco
    vazias = sum(1 for c in cab if not limpo(c))
    tem_quebra = any(c.strip().endswith('<br>') for c in cab)
    if not (vazias or tem_quebra):
        return None, bloco
    titulo = re.sub(r'\s{2,}', ' ', ''.join(limpo(c) for c in cab)).strip()
    titulo = re.sub(r'(?<=\S)-(?= )', ' -', titulo)
    if len(titulo) < 8:
        return None, bloco
    return titulo, [bloco[2], bloco[1]] + bloco[3:]


def juntar_tabelas(linhas: list[str]) -> list[str]:
    """Une tabelas que continuam na página seguinte (mesmo nº de colunas)."""
    saida = []
    i = 0
    while i < len(linhas):
        linha = linhas[i]
        if not linha.startswith('|'):
            saida.append(linha)
            i += 1
            continue
        # bloco de tabela
        bloco = []
        while i < len(linhas) and linhas[i].startswith('|'):
            bloco.append(linhas[i])
            i += 1
        anterior_tabela = None
        for j in range(len(saida) - 1, -1, -1):
            if saida[j].strip() == '':
                continue
            anterior_tabela = j if saida[j].startswith('|') else None
            break
        colunas = bloco[0].count('|')
        if anterior_tabela is not None and saida[anterior_tabela].count('|') == colunas:
            # continuação: descarta o cabeçalho vazio e o separador
            while len(saida) > anterior_tabela + 1:
                saida.pop()
            corpo = [l for l in bloco if not CABECALHO_TABELA.match(l)]
            if corpo and re.fullmatch(r'\|+', corpo[0].replace(' ', '')):
                corpo = corpo[1:]  # linha de cabeçalho vazia
            saida.extend(corpo)
        else:
            titulo, bloco = titulo_vazado(bloco)
            if titulo:
                saida.extend(['', f'### {titulo}', ''])
            saida.extend(enxugar_tabela(bloco))
    return saida


def comprimir_vazios(linhas: list[str]) -> list[str]:
    saida = []
    for linha in linhas:
        if linha.strip() == '' and saida and saida[-1].strip() == '':
            continue
        saida.append(linha.rstrip())
    while saida and saida[0].strip() == '':
        saida.pop(0)
    while saida and saida[-1].strip() == '':
        saida.pop()
    return saida


LEGENDA = re.compile(
    r'^\**\s*((?:TABELA|Tabela|QUADRO|Quadro|FIGURA|Figura|Fluxograma|FLUXOGRAMA|Gráfico|Algoritmo)\b.*)$')


# Siglas que continuam em caixa alta depois de passar o título para caixa de frase.
SIGLAS = ('IOT', 'DPOC', 'PCR', 'AVE', 'HDA', 'HDB', 'ITU', 'IAM', 'TEP', 'PAC', 'VM')


def frase(txt: str) -> str:
    """'4. TIPOS DE EMERGÊNCIAS' → 'Tipos de emergências'."""
    t = re.sub(r'^\d+(\.\d+)*[.)]?\s*', '', txt).strip().rstrip(':.')
    t = re.sub(r'\s{2,}', ' ', t)
    if not t.isupper():
        return t
    t = t[:1].upper() + t[1:].lower()
    for sigla in SIGLAS:
        t = re.sub(rf'(?<![\w]){sigla.lower()}(?![\w])', sigla, t)
    return t


def legenda_da_imagem(linhas: list[str], i: int, titulo_protocolo: str) -> str:
    """Texto alternativo: legenda vizinha, senão o último título antes da imagem."""
    vistos = 0
    for j in range(i + 1, min(i + 8, len(linhas))):
        alvo = linhas[j].strip()
        if not alvo:
            continue
        vistos += 1
        m = LEGENDA.match(alvo)
        if m:
            return re.sub(r'\*\*|\s{2,}', ' ', m.group(1)).strip().rstrip('.')[:180]
        if vistos >= 3 or alvo.startswith(('#', '|', '![')):
            break
    for j in range(i - 1, -1, -1):
        alvo = linhas[j].strip()
        m = LEGENDA.match(alvo)
        if m and j >= i - 4:
            return re.sub(r'\*\*|\s{2,}', ' ', m.group(1)).strip().rstrip('.')[:180]
        nt = nivel_titulo(linhas[j])
        if nt:
            return f'{frase(nt[1])} — {frase(titulo_protocolo)}'
    return f'Figura do protocolo {frase(titulo_protocolo)}'


LISTA = re.compile(r'^(\s*)(?:[-*+]|\d+[.)])\s+\S')


def arrumar_listas(linhas: list[str]) -> list[str]:
    """Numeração repetida ('1. 1. BASSAN') e linha em branco entre itens da lista."""
    limpas = [re.sub(r'^(\s*)(\d+)\.\s+\2\.\s+', r'\1\2. ', l) for l in linhas]
    saida = []
    for i, linha in enumerate(limpas):
        if linha.strip() == '' and saida and LISTA.match(saida[-1]):
            proxima = next((l for l in limpas[i + 1:] if l.strip() != ''), '')
            seguinte = limpas[i + 1] if i + 1 < len(limpas) else ''
            if LISTA.match(proxima) and seguinte.strip() != '':
                continue
        saida.append(linha)
    return saida


# Posto/graduação + corpo entre parênteses ("1T (Md)", "GM (RM2-Md)"): é assim que começa
# cada autor na linha única que vem do PDF.
POSTO = r'(?:1T|2T|CT|CC|CF|CMG|VA|CA|AE|GM|SO|1SG|2SG|3SG|CB|MN)'
ENTRE_AUTORES = re.compile(rf'(?<=\S)\s+(?={POSTO}\s*\()')
LINHA_AUTORES = re.compile(rf'^(?:\*\*|###\s+)({POSTO}\s*\([^)]*\)\s+\S.*?)\*{{0,2}}$')


def separar_autores(linhas: list[str]) -> list[str]:
    """Um autor por linha no início do protocolo (quebra do Markdown: dois espaços no fim).

    No PDF os autores vêm todos na mesma linha, e em dois protocolos como título (###).
    """
    for i, linha in enumerate(linhas[:6]):
        m = LINHA_AUTORES.match(linha.strip())
        if not m:
            continue
        autores = [a.strip() for a in ENTRE_AUTORES.split(m.group(1).strip()) if a.strip()]
        linhas[i] = '  \n'.join(f'**{a}**' for a in autores)
        break
    return linhas


def gerar_capa(pdf: str) -> list[str]:
    """Páginas 1 a 4 (capa, fachada, autoridades e folha de rosto) como imagens de página inteira."""
    import pymupdf  # só é preciso aqui; o resto do script trabalha sobre chunks.json
    import io
    nomes = []
    with pymupdf.open(pdf) as doc:
        for i in range(4):
            pix = doc[i].get_pixmap(dpi=150)
            nome = f'capa-{i + 1:02d}.webp'
            with Image.open(io.BytesIO(pix.tobytes('png'))) as im:
                im.convert('RGB').save(os.path.join(SAIDA_IMG, nome), 'WEBP', quality=86, method=6)
            nomes.append(nome)
    return nomes


# Blocos que a extração do PDF quebrou em colunas e que são repostos à mão
# (o texto é o do próprio PDF, só reorganizado).
CORRECOES: dict[str, list[tuple[str, str]]] = {
    'arboviroses': [(
        r'\|1\.\|Arboviroses.*?(?=\n\n|\Z)',
        '1. Arboviroses – Dengue, Chikungunya, Zika e Febre Amarela. Disponível em: '
        '<https://www.saude.ba.gov.br/suvisa/vigilancia-epidemiologica/doencas-de-transmissao-vetorial/'
        'arboviroses-dengue-chikungunya-zika-e-febre-amarela/>.\n'
        '2. DA DENGUE, M.; CHIKUNGUNYA, E.; SAÚDE. GUIA RÁPIDO. [s.l: s.n.]. Disponível em: '
        '<https://prefeitura.pbh.gov.br/sites/default/files/estrutura-de-governo/saude/2024/'
        'guia-rapido-manejo-arboviroses-3-4-24.pdf>. Acesso em: 7 maio 2025.\n'
        '3. MINISTÉRIO DA SAÚDE. Guia prático de arboviroses urbanas na atenção primária à saúde. '
        'Brasília, DF, 2024. Disponível em: '
        '<https://bvsms.saude.gov.br/bvs/publicacoes/guia_pratico_arboviroses_urbanas_aps.pdf>.\n'
        '4. BRASIL. Ministério da Saúde. Fluxograma do Manejo Clínico da Dengue. Brasília: '
        'Ministério da Saúde, 2025. Disponível em: '
        '<https://www.gov.br/saude/pt-br/assuntos/saude-de-a-a-z/a/arboviroses/publicacoes/'
        'fluxograma-manejo-clinico-da-dengue>. Acesso em: 7 maio 2025.',
    )],
}


# ── 4. Gera os arquivos ──────────────────────────────────────────────────────
shutil.rmtree(os.path.join(RAIZ, 'out'), ignore_errors=True)
os.makedirs(SAIDA_MD, exist_ok=True)
os.makedirs(SAIDA_IMG, exist_ok=True)

IMG_MD = re.compile(r'^!\[\]\((img/[^)]+)\)\s*$')
manifesto = []
total_imgs = 0

for ordem, p in enumerate(PROTOCOLOS, start=1):
    s = slug(p['titulo'])
    linhas = limpar(p['bruto'])
    linhas = normalizar_titulos(linhas, p['titulo'])
    linhas = juntar_tabelas(linhas)

    # imagens
    saida, n, repetidos = [], 0, {}
    for i, linha in enumerate(linhas):
        m = IMG_MD.match(linha.strip())
        if not m:
            saida.append(linha)
            continue
        origem = os.path.join(RAIZ, m.group(1))
        if not os.path.exists(origem) or not e_imagem_util(origem):
            continue
        n += 1
        nome = f'{s}-{n:02d}.webp'
        with Image.open(origem) as im:
            im = im.convert('RGB')
            if im.width > 1400:
                im = im.resize((1400, round(im.height * 1400 / im.width)), Image.LANCZOS)
            im.save(os.path.join(SAIDA_IMG, nome), 'WEBP', quality=84, method=6)
        alt = legenda_da_imagem(linhas, i, p['titulo']).replace(']', ')').replace('[', '(')
        repetidos[alt] = repetidos.get(alt, 0) + 1
        if repetidos[alt] > 1:
            alt = f'{alt} ({repetidos[alt]})'
        saida.append(f'![{alt}](protocolos/{nome})')
        total_imgs += 1

    linhas = separar_autores(arrumar_listas(comprimir_vazios(saida)))
    texto = '\n'.join(linhas)
    for padrao, troca in CORRECOES.get(s, []):
        novo, n_troca = re.subn(padrao, troca, texto, flags=re.S)
        if not n_troca:
            raise SystemExit(f'Correção não aplicada em {s}: {padrao[:40]}')
        texto = novo
    arquivo = f'{ordem:02d}-{s}.md'
    with open(os.path.join(SAIDA_MD, arquivo), 'w') as f:
        f.write(texto.rstrip() + '\n')
    manifesto.append({'ordem': ordem, 'id': s, 'arquivo': arquivo, 'secao': p['secao'],
                      'romano': p['romano'], 'titulo': p['titulo'], 'imagens': n,
                      'pagina': p['pagina']})

json.dump(manifesto, open(os.path.join(RAIZ, 'out', 'manifesto.json'), 'w'), ensure_ascii=False, indent=2)

# ── 5. Capa (precisa do PDF) e o índice em TypeScript ────────────────────────
capa = gerar_capa(sys.argv[1]) if len(sys.argv) > 1 else []
if not capa:
    print('AVISO: sem o PDF em argv[1], as páginas da capa não foram geradas.')

ALT_CAPA = [
    'Capa: Marinha do Brasil · Hospital Naval de Recife · Protocolos Clínico-Assistenciais 2025',
    'Fachada do Hospital Naval de Recife, com o brasão do HNRe',
    'Autoridades: Comandante da Marinha, Diretor-Geral do Pessoal da Marinha, Comandante do 3º '
    'Distrito Naval, Diretor de Saúde da Marinha e Diretora do Hospital Naval de Recife',
    'Folha de rosto: Marinha do Brasil · Comando do 3º Distrito Naval · Hospital Naval de Recife '
    '· Protocolos Clínico-Assistenciais 2025 · Recife, maio de 2025',
]

ts = ["""// Ficheiro: components/protocolos/indice.ts
// Índice dos Protocolos Clínico-Assistenciais do HNRe (2025): capa, seções e protocolos, na ordem
// do documento — SÓ os rótulos, SEM o texto. É o que a busca global da topbar carrega
// (components/shell/GlobalSearch.tsx); o texto de cada protocolo, bem maior, fica em
// ./catalogo.ts, importado apenas pela página (carregada sob demanda).
// GERADO por scripts/protocolos/extrair-protocolos-pdf.py — edite o script, não este arquivo.

export interface ProtocoloIndice {
  /** Id estável, usado na URL (?p=) e nas contagens da busca. */
  id: string;
  titulo: string;
  /** Título em caixa de frase, para o índice. */
  rotulo: string;
  secao: string;
  /** Arquivo em content/protocolos-hnre/ com o texto do protocolo. */
  arquivo: string;
}

export interface SecaoIndice {
  /** Numeral romano da seção no documento (I, II, …). */
  romano: string;
  nome: string;
  protocolos: ProtocoloIndice[];
}

/** Páginas 1 a 4 do PDF (capa, fachada, autoridades e folha de rosto), como imagens de página inteira. */
export const CAPA = {
  id: 'capa',
  rotulo: 'Capa',
  paginas: ["""]
for i, alt in enumerate(ALT_CAPA):
    ts.append(f"    {{ src: 'protocolos/capa-{i + 1:02d}.webp', alt: '{alt}' }},")
ts.append("""  ],
} as const;

export const SECOES_INDICE: SecaoIndice[] = [""")
for romano, nome, _ in ESTRUTURA:
    ts.append('  {')
    ts.append(f"    romano: '{romano}',")
    ts.append(f"    nome: '{nome}',")
    ts.append('    protocolos: [')
    for m in manifesto:
        if m['romano'] != romano:
            continue
        ts.append(f"      {{ id: '{m['id']}', titulo: '{m['titulo']}', rotulo: '{frase(m['titulo'])}', "
                  f"secao: '{nome}', arquivo: '{m['arquivo']}' }},")
    ts.append('    ],')
    ts.append('  },')
ts.append("""];

/** Todos os protocolos, na ordem do documento. */
export const PROTOCOLOS_INDICE: ProtocoloIndice[] = SECOES_INDICE.flatMap(s => s.protocolos);""")
with open(os.path.join(RAIZ, 'out', 'indice.ts'), 'w') as f:
    f.write('\n'.join(ts) + '\n')

print(f'{len(manifesto)} protocolos, {total_imgs} imagens, {len(capa)} páginas de capa')
for m in manifesto:
    print(f"  {m['ordem']:>2} {m['secao']:<32} {m['titulo'][:48]:<50} imgs={m['imagens']}")
