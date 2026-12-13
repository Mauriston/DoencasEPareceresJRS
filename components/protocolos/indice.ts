// Ficheiro: components/protocolos/indice.ts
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
  paginas: [
    { src: 'protocolos/capa-01.webp', alt: 'Capa: Marinha do Brasil · Hospital Naval de Recife · Protocolos Clínico-Assistenciais 2025' },
    { src: 'protocolos/capa-02.webp', alt: 'Fachada do Hospital Naval de Recife, com o brasão do HNRe' },
    { src: 'protocolos/capa-03.webp', alt: 'Autoridades: Comandante da Marinha, Diretor-Geral do Pessoal da Marinha, Comandante do 3º Distrito Naval, Diretor de Saúde da Marinha e Diretora do Hospital Naval de Recife' },
    { src: 'protocolos/capa-04.webp', alt: 'Folha de rosto: Marinha do Brasil · Comando do 3º Distrito Naval · Hospital Naval de Recife · Protocolos Clínico-Assistenciais 2025 · Recife, maio de 2025' },
  ],
} as const;

export const SECOES_INDICE: SecaoIndice[] = [
  {
    romano: 'I',
    nome: 'Cardiologia',
    protocolos: [
      { id: 'crise-hipertensiva', titulo: 'CRISE HIPERTENSIVA', rotulo: 'Crise hipertensiva', secao: 'Cardiologia', arquivo: '01-crise-hipertensiva.md' },
      { id: 'dor-toracica', titulo: 'DOR TORÁCICA', rotulo: 'Dor torácica', secao: 'Cardiologia', arquivo: '02-dor-toracica.md' },
      { id: 'parada-cardiorrespiratoria', titulo: 'PARADA CARDIORRESPIRATÓRIA', rotulo: 'Parada cardiorrespiratória', secao: 'Cardiologia', arquivo: '03-parada-cardiorrespiratoria.md' },
    ],
  },
  {
    romano: 'II',
    nome: 'Neurologia',
    protocolos: [
      { id: 'acidente-vascular-encefalico', titulo: 'ACIDENTE VASCULAR ENCEFÁLICO', rotulo: 'Acidente vascular encefálico', secao: 'Neurologia', arquivo: '04-acidente-vascular-encefalico.md' },
      { id: 'epilepsias-e-crises-convulsivas', titulo: 'EPILEPSIAS E CRISES CONVULSIVAS', rotulo: 'Epilepsias e crises convulsivas', secao: 'Neurologia', arquivo: '05-epilepsias-e-crises-convulsivas.md' },
    ],
  },
  {
    romano: 'III',
    nome: 'Pneumologia',
    protocolos: [
      { id: 'pneumonia-adquirida-na-comunidade', titulo: 'PNEUMONIA ADQUIRIDA NA COMUNIDADE', rotulo: 'Pneumonia adquirida na comunidade', secao: 'Pneumologia', arquivo: '06-pneumonia-adquirida-na-comunidade.md' },
      { id: 'crise-asmatica', titulo: 'CRISE ASMÁTICA', rotulo: 'Crise asmática', secao: 'Pneumologia', arquivo: '07-crise-asmatica.md' },
      { id: 'doenca-pulmonar-obstrutiva-cronica', titulo: 'DOENÇA PULMONAR OBSTRUTIVA CRÔNICA', rotulo: 'Doença pulmonar obstrutiva crônica', secao: 'Pneumologia', arquivo: '08-doenca-pulmonar-obstrutiva-cronica.md' },
      { id: 'tromboembolismo-pulmonar', titulo: 'TROMBOEMBOLISMO PULMONAR', rotulo: 'Tromboembolismo pulmonar', secao: 'Pneumologia', arquivo: '09-tromboembolismo-pulmonar.md' },
    ],
  },
  {
    romano: 'IV',
    nome: 'Anestesiologia',
    protocolos: [
      { id: 'intubacao-orotraqueal-e-ventilacao-mecanica', titulo: 'INTUBAÇÃO OROTRAQUEAL E VENTILAÇÃO MECÂNICA', rotulo: 'Intubação orotraqueal e ventilação mecânica', secao: 'Anestesiologia', arquivo: '10-intubacao-orotraqueal-e-ventilacao-mecanica.md' },
      { id: 'parametros-da-ventilacao-mecanica-no-pos-iot', titulo: 'PARÂMETROS DA VENTILAÇÃO MECÂNICA NO PÓS-IOT', rotulo: 'Parâmetros da ventilação mecânica no pós-IOT', secao: 'Anestesiologia', arquivo: '11-parametros-da-ventilacao-mecanica-no-pos-iot.md' },
      { id: 'manejo-da-dor-aguda-na-emergencia', titulo: 'MANEJO DA DOR AGUDA NA EMERGÊNCIA', rotulo: 'Manejo da dor aguda na emergência', secao: 'Anestesiologia', arquivo: '12-manejo-da-dor-aguda-na-emergencia.md' },
    ],
  },
  {
    romano: 'V',
    nome: 'Gastroenterologia',
    protocolos: [
      { id: 'hemorragia-digestiva-alta', titulo: 'HEMORRAGIA DIGESTIVA ALTA', rotulo: 'Hemorragia digestiva alta', secao: 'Gastroenterologia', arquivo: '13-hemorragia-digestiva-alta.md' },
      { id: 'hemorragia-digestiva-baixa', titulo: 'HEMORRAGIA DIGESTIVA BAIXA', rotulo: 'Hemorragia digestiva baixa', secao: 'Gastroenterologia', arquivo: '14-hemorragia-digestiva-baixa.md' },
      { id: 'dor-abdominal-e-diagnosticos-diferenciais', titulo: 'DOR ABDOMINAL E DIAGNÓSTICOS DIFERENCIAIS', rotulo: 'Dor abdominal e diagnósticos diferenciais', secao: 'Gastroenterologia', arquivo: '15-dor-abdominal-e-diagnosticos-diferenciais.md' },
    ],
  },
  {
    romano: 'VI',
    nome: 'Hematologia',
    protocolos: [
      { id: 'crise-falcemica', titulo: 'CRISE FALCÊMICA', rotulo: 'Crise falcêmica', secao: 'Hematologia', arquivo: '16-crise-falcemica.md' },
    ],
  },
  {
    romano: 'VII',
    nome: 'Infectologia',
    protocolos: [
      { id: 'arboviroses', titulo: 'ARBOVIROSES', rotulo: 'Arboviroses', secao: 'Infectologia', arquivo: '17-arboviroses.md' },
      { id: 'infeccoes-das-vias-aereas-superiores', titulo: 'INFECÇÕES DAS VIAS AÉREAS SUPERIORES', rotulo: 'Infecções das vias aéreas superiores', secao: 'Infectologia', arquivo: '18-infeccoes-das-vias-aereas-superiores.md' },
      { id: 'infeccoes-do-trato-urinario', titulo: 'INFECÇÕES DO TRATO URINÁRIO', rotulo: 'Infecções do trato urinário', secao: 'Infectologia', arquivo: '19-infeccoes-do-trato-urinario.md' },
    ],
  },
  {
    romano: 'VIII',
    nome: 'Dermatologia',
    protocolos: [
      { id: 'farmacodermias-e-rash', titulo: 'FARMACODERMIAS E “RASH”', rotulo: 'Farmacodermias e “rash”', secao: 'Dermatologia', arquivo: '20-farmacodermias-e-rash.md' },
    ],
  },
  {
    romano: 'IX',
    nome: 'Toxicologia',
    protocolos: [
      { id: 'intoxicacoes-exogenas', titulo: 'INTOXICAÇÕES EXÓGENAS', rotulo: 'Intoxicações exógenas', secao: 'Toxicologia', arquivo: '21-intoxicacoes-exogenas.md' },
    ],
  },
  {
    romano: 'X',
    nome: 'Nefrologia',
    protocolos: [
      { id: 'disturbios-hidroeletroliticos-e-acido-basicos', titulo: 'DISTÚRBIOS HIDROELETROLÍTICOS E ÁCIDO-BÁSICOS', rotulo: 'Distúrbios hidroeletrolíticos e ácido-básicos', secao: 'Nefrologia', arquivo: '22-disturbios-hidroeletroliticos-e-acido-basicos.md' },
      { id: 'rabdomiolise', titulo: 'RABDOMIÓLISE', rotulo: 'Rabdomiólise', secao: 'Nefrologia', arquivo: '23-rabdomiolise.md' },
    ],
  },
  {
    romano: 'XI',
    nome: 'Endocrinologia',
    protocolos: [
      { id: 'cetoacidose-diabetica-e-estado-hiperglicemico-hiperosmolar', titulo: 'CETOACIDOSE DIABÉTICA E ESTADO HIPERGLICÊMICO HIPEROSMOLAR', rotulo: 'Cetoacidose diabética e estado hiperglicêmico hiperosmolar', secao: 'Endocrinologia', arquivo: '24-cetoacidose-diabetica-e-estado-hiperglicemico-hiperosmolar.md' },
      { id: 'insuficiencia-suprarrenal-aguda', titulo: 'INSUFICIÊNCIA SUPRARRENAL AGUDA', rotulo: 'Insuficiência suprarrenal aguda', secao: 'Endocrinologia', arquivo: '25-insuficiencia-suprarrenal-aguda.md' },
    ],
  },
  {
    romano: 'XII',
    nome: 'Tocoginecologia',
    protocolos: [
      { id: 'urgencias-tocoginecologicas', titulo: 'URGÊNCIAS TOCOGINECOLÓGICAS', rotulo: 'Urgências tocoginecológicas', secao: 'Tocoginecologia', arquivo: '26-urgencias-tocoginecologicas.md' },
    ],
  },
  {
    romano: 'XIII',
    nome: 'Urologia',
    protocolos: [
      { id: 'urgencias-urologicas', titulo: 'URGÊNCIAS UROLÓGICAS', rotulo: 'Urgências urológicas', secao: 'Urologia', arquivo: '27-urgencias-urologicas.md' },
    ],
  },
  {
    romano: 'XIV',
    nome: 'Oftalmologia',
    protocolos: [
      { id: 'urgencias-oftalmologicas', titulo: 'URGÊNCIAS OFTALMOLÓGICAS', rotulo: 'Urgências oftalmológicas', secao: 'Oftalmologia', arquivo: '28-urgencias-oftalmologicas.md' },
    ],
  },
  {
    romano: 'XV',
    nome: 'Oncologia',
    protocolos: [
      { id: 'neutropenia-febril', titulo: 'NEUTROPENIA FEBRIL', rotulo: 'Neutropenia febril', secao: 'Oncologia', arquivo: '29-neutropenia-febril.md' },
    ],
  },
  {
    romano: 'XVI',
    nome: 'Ortopedia e Traumatologia',
    protocolos: [
      { id: 'avaliacao-da-radiografia-ortopedica-na-emergencia', titulo: 'AVALIAÇÃO DA RADIOGRAFIA ORTOPÉDICA NA EMERGÊNCIA', rotulo: 'Avaliação da radiografia ortopédica na emergência', secao: 'Ortopedia e Traumatologia', arquivo: '30-avaliacao-da-radiografia-ortopedica-na-emergencia.md' },
      { id: 'lombalgia-aguda-atraumatica-na-emergencia', titulo: 'LOMBALGIA AGUDA ATRAUMÁTICA NA EMERGÊNCIA', rotulo: 'Lombalgia aguda atraumática na emergência', secao: 'Ortopedia e Traumatologia', arquivo: '31-lombalgia-aguda-atraumatica-na-emergencia.md' },
      { id: 'cuidados-peri-operatorios-em-ortopedia', titulo: 'CUIDADOS PERI-OPERATÓRIOS EM ORTOPEDIA', rotulo: 'Cuidados peri-operatórios em ortopedia', secao: 'Ortopedia e Traumatologia', arquivo: '32-cuidados-peri-operatorios-em-ortopedia.md' },
      { id: 'abordagem-inicial-ao-paciente-politraumatizado', titulo: 'ABORDAGEM INICIAL AO PACIENTE POLITRAUMATIZADO', rotulo: 'Abordagem inicial ao paciente politraumatizado', secao: 'Ortopedia e Traumatologia', arquivo: '33-abordagem-inicial-ao-paciente-politraumatizado.md' },
    ],
  },
  {
    romano: 'XVII',
    nome: 'Psiquiatria',
    protocolos: [
      { id: 'agitacao-psicomotora', titulo: 'AGITAÇÃO PSICOMOTORA', rotulo: 'Agitação psicomotora', secao: 'Psiquiatria', arquivo: '34-agitacao-psicomotora.md' },
    ],
  },
  {
    romano: 'XVIII',
    nome: 'Núcleo de Segurança do Paciente',
    protocolos: [
      { id: 'reconhecimento-e-protocolo-a-deterioracao-clinica', titulo: 'RECONHECIMENTO E PROTOCOLO À DETERIORAÇÃO CLÍNICA', rotulo: 'Reconhecimento e protocolo à deterioração clínica', secao: 'Núcleo de Segurança do Paciente', arquivo: '35-reconhecimento-e-protocolo-a-deterioracao-clinica.md' },
    ],
  },
];

/** Todos os protocolos, na ordem do documento. */
export const PROTOCOLOS_INDICE: ProtocoloIndice[] = SECOES_INDICE.flatMap(s => s.protocolos);
