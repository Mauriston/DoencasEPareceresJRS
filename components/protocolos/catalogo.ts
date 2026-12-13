// Ficheiro: components/protocolos/catalogo.ts
// Índice dos Protocolos Clínico-Assistenciais do HNRe (2025): seções e protocolos, na ordem
// do documento, com o texto de cada protocolo vindo de content/protocolos-hnre/*.md.
// GERADO por scripts/protocolos/extrair-protocolos-pdf.py — edite o script, não este arquivo.
const textos = import.meta.glob('../../content/protocolos-hnre/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const texto = (arquivo: string): string => {
  const chave = Object.keys(textos).find(k => k.endsWith(`/${arquivo}`));
  return chave ? textos[chave] : '';
};

export interface Protocolo {
  /** Id estável, usado na URL (?p=) e nas contagens da busca. */
  id: string;
  titulo: string;
  /** Título em caixa de frase, para o índice. */
  rotulo: string;
  secao: string;
  markdown: string;
}

export interface SecaoProtocolos {
  /** Numeral romano da seção no documento (I, II, …). */
  romano: string;
  nome: string;
  protocolos: Protocolo[];
}

export const SECOES: SecaoProtocolos[] = [
  {
    romano: 'I',
    nome: 'Cardiologia',
    protocolos: [
      { id: 'crise-hipertensiva', titulo: 'CRISE HIPERTENSIVA', rotulo: 'Crise hipertensiva', secao: 'Cardiologia', markdown: texto('01-crise-hipertensiva.md') },
      { id: 'dor-toracica', titulo: 'DOR TORÁCICA', rotulo: 'Dor torácica', secao: 'Cardiologia', markdown: texto('02-dor-toracica.md') },
      { id: 'parada-cardiorrespiratoria', titulo: 'PARADA CARDIORRESPIRATÓRIA', rotulo: 'Parada cardiorrespiratória', secao: 'Cardiologia', markdown: texto('03-parada-cardiorrespiratoria.md') },
    ],
  },
  {
    romano: 'II',
    nome: 'Neurologia',
    protocolos: [
      { id: 'acidente-vascular-encefalico', titulo: 'ACIDENTE VASCULAR ENCEFÁLICO', rotulo: 'Acidente vascular encefálico', secao: 'Neurologia', markdown: texto('04-acidente-vascular-encefalico.md') },
      { id: 'epilepsias-e-crises-convulsivas', titulo: 'EPILEPSIAS E CRISES CONVULSIVAS', rotulo: 'Epilepsias e crises convulsivas', secao: 'Neurologia', markdown: texto('05-epilepsias-e-crises-convulsivas.md') },
    ],
  },
  {
    romano: 'III',
    nome: 'Pneumologia',
    protocolos: [
      { id: 'pneumonia-adquirida-na-comunidade', titulo: 'PNEUMONIA ADQUIRIDA NA COMUNIDADE', rotulo: 'Pneumonia adquirida na comunidade', secao: 'Pneumologia', markdown: texto('06-pneumonia-adquirida-na-comunidade.md') },
      { id: 'crise-asmatica', titulo: 'CRISE ASMÁTICA', rotulo: 'Crise asmática', secao: 'Pneumologia', markdown: texto('07-crise-asmatica.md') },
      { id: 'doenca-pulmonar-obstrutiva-cronica', titulo: 'DOENÇA PULMONAR OBSTRUTIVA CRÔNICA', rotulo: 'Doença pulmonar obstrutiva crônica', secao: 'Pneumologia', markdown: texto('08-doenca-pulmonar-obstrutiva-cronica.md') },
      { id: 'tromboembolismo-pulmonar', titulo: 'TROMBOEMBOLISMO PULMONAR', rotulo: 'Tromboembolismo pulmonar', secao: 'Pneumologia', markdown: texto('09-tromboembolismo-pulmonar.md') },
    ],
  },
  {
    romano: 'IV',
    nome: 'Anestesiologia',
    protocolos: [
      { id: 'intubacao-orotraqueal-e-ventilacao-mecanica', titulo: 'INTUBAÇÃO OROTRAQUEAL E VENTILAÇÃO MECÂNICA', rotulo: 'Intubação orotraqueal e ventilação mecânica', secao: 'Anestesiologia', markdown: texto('10-intubacao-orotraqueal-e-ventilacao-mecanica.md') },
      { id: 'parametros-da-ventilacao-mecanica-no-pos-iot', titulo: 'PARÂMETROS DA VENTILAÇÃO MECÂNICA NO PÓS-IOT', rotulo: 'Parâmetros da ventilação mecânica no pós-IOT', secao: 'Anestesiologia', markdown: texto('11-parametros-da-ventilacao-mecanica-no-pos-iot.md') },
      { id: 'manejo-da-dor-aguda-na-emergencia', titulo: 'MANEJO DA DOR AGUDA NA EMERGÊNCIA', rotulo: 'Manejo da dor aguda na emergência', secao: 'Anestesiologia', markdown: texto('12-manejo-da-dor-aguda-na-emergencia.md') },
    ],
  },
  {
    romano: 'V',
    nome: 'Gastroenterologia',
    protocolos: [
      { id: 'hemorragia-digestiva-alta', titulo: 'HEMORRAGIA DIGESTIVA ALTA', rotulo: 'Hemorragia digestiva alta', secao: 'Gastroenterologia', markdown: texto('13-hemorragia-digestiva-alta.md') },
      { id: 'hemorragia-digestiva-baixa', titulo: 'HEMORRAGIA DIGESTIVA BAIXA', rotulo: 'Hemorragia digestiva baixa', secao: 'Gastroenterologia', markdown: texto('14-hemorragia-digestiva-baixa.md') },
      { id: 'dor-abdominal-e-diagnosticos-diferenciais', titulo: 'DOR ABDOMINAL E DIAGNÓSTICOS DIFERENCIAIS', rotulo: 'Dor abdominal e diagnósticos diferenciais', secao: 'Gastroenterologia', markdown: texto('15-dor-abdominal-e-diagnosticos-diferenciais.md') },
    ],
  },
  {
    romano: 'VI',
    nome: 'Hematologia',
    protocolos: [
      { id: 'crise-falcemica', titulo: 'CRISE FALCÊMICA', rotulo: 'Crise falcêmica', secao: 'Hematologia', markdown: texto('16-crise-falcemica.md') },
    ],
  },
  {
    romano: 'VII',
    nome: 'Infectologia',
    protocolos: [
      { id: 'arboviroses', titulo: 'ARBOVIROSES', rotulo: 'Arboviroses', secao: 'Infectologia', markdown: texto('17-arboviroses.md') },
      { id: 'infeccoes-das-vias-aereas-superiores', titulo: 'INFECÇÕES DAS VIAS AÉREAS SUPERIORES', rotulo: 'Infecções das vias aéreas superiores', secao: 'Infectologia', markdown: texto('18-infeccoes-das-vias-aereas-superiores.md') },
      { id: 'infeccoes-do-trato-urinario', titulo: 'INFECÇÕES DO TRATO URINÁRIO', rotulo: 'Infecções do trato urinário', secao: 'Infectologia', markdown: texto('19-infeccoes-do-trato-urinario.md') },
    ],
  },
  {
    romano: 'VIII',
    nome: 'Dermatologia',
    protocolos: [
      { id: 'farmacodermias-e-rash', titulo: 'FARMACODERMIAS E “RASH”', rotulo: 'Farmacodermias e “rash”', secao: 'Dermatologia', markdown: texto('20-farmacodermias-e-rash.md') },
    ],
  },
  {
    romano: 'IX',
    nome: 'Toxicologia',
    protocolos: [
      { id: 'intoxicacoes-exogenas', titulo: 'INTOXICAÇÕES EXÓGENAS', rotulo: 'Intoxicações exógenas', secao: 'Toxicologia', markdown: texto('21-intoxicacoes-exogenas.md') },
    ],
  },
  {
    romano: 'X',
    nome: 'Nefrologia',
    protocolos: [
      { id: 'disturbios-hidroeletroliticos-e-acido-basicos', titulo: 'DISTÚRBIOS HIDROELETROLÍTICOS E ÁCIDO-BÁSICOS', rotulo: 'Distúrbios hidroeletrolíticos e ácido-básicos', secao: 'Nefrologia', markdown: texto('22-disturbios-hidroeletroliticos-e-acido-basicos.md') },
      { id: 'rabdomiolise', titulo: 'RABDOMIÓLISE', rotulo: 'Rabdomiólise', secao: 'Nefrologia', markdown: texto('23-rabdomiolise.md') },
    ],
  },
  {
    romano: 'XI',
    nome: 'Endocrinologia',
    protocolos: [
      { id: 'cetoacidose-diabetica-e-estado-hiperglicemico-hiperosmolar', titulo: 'CETOACIDOSE DIABÉTICA E ESTADO HIPERGLICÊMICO HIPEROSMOLAR', rotulo: 'Cetoacidose diabética e estado hiperglicêmico hiperosmolar', secao: 'Endocrinologia', markdown: texto('24-cetoacidose-diabetica-e-estado-hiperglicemico-hiperosmolar.md') },
      { id: 'insuficiencia-suprarrenal-aguda', titulo: 'INSUFICIÊNCIA SUPRARRENAL AGUDA', rotulo: 'Insuficiência suprarrenal aguda', secao: 'Endocrinologia', markdown: texto('25-insuficiencia-suprarrenal-aguda.md') },
    ],
  },
  {
    romano: 'XII',
    nome: 'Tocoginecologia',
    protocolos: [
      { id: 'urgencias-tocoginecologicas', titulo: 'URGÊNCIAS TOCOGINECOLÓGICAS', rotulo: 'Urgências tocoginecológicas', secao: 'Tocoginecologia', markdown: texto('26-urgencias-tocoginecologicas.md') },
    ],
  },
  {
    romano: 'XIII',
    nome: 'Urologia',
    protocolos: [
      { id: 'urgencias-urologicas', titulo: 'URGÊNCIAS UROLÓGICAS', rotulo: 'Urgências urológicas', secao: 'Urologia', markdown: texto('27-urgencias-urologicas.md') },
    ],
  },
  {
    romano: 'XIV',
    nome: 'Oftalmologia',
    protocolos: [
      { id: 'urgencias-oftalmologicas', titulo: 'URGÊNCIAS OFTALMOLÓGICAS', rotulo: 'Urgências oftalmológicas', secao: 'Oftalmologia', markdown: texto('28-urgencias-oftalmologicas.md') },
    ],
  },
  {
    romano: 'XV',
    nome: 'Oncologia',
    protocolos: [
      { id: 'neutropenia-febril', titulo: 'NEUTROPENIA FEBRIL', rotulo: 'Neutropenia febril', secao: 'Oncologia', markdown: texto('29-neutropenia-febril.md') },
    ],
  },
  {
    romano: 'XVI',
    nome: 'Ortopedia e Traumatologia',
    protocolos: [
      { id: 'avaliacao-da-radiografia-ortopedica-na-emergencia', titulo: 'AVALIAÇÃO DA RADIOGRAFIA ORTOPÉDICA NA EMERGÊNCIA', rotulo: 'Avaliação da radiografia ortopédica na emergência', secao: 'Ortopedia e Traumatologia', markdown: texto('30-avaliacao-da-radiografia-ortopedica-na-emergencia.md') },
      { id: 'lombalgia-aguda-atraumatica-na-emergencia', titulo: 'LOMBALGIA AGUDA ATRAUMÁTICA NA EMERGÊNCIA', rotulo: 'Lombalgia aguda atraumática na emergência', secao: 'Ortopedia e Traumatologia', markdown: texto('31-lombalgia-aguda-atraumatica-na-emergencia.md') },
      { id: 'cuidados-peri-operatorios-em-ortopedia', titulo: 'CUIDADOS PERI-OPERATÓRIOS EM ORTOPEDIA', rotulo: 'Cuidados peri-operatórios em ortopedia', secao: 'Ortopedia e Traumatologia', markdown: texto('32-cuidados-peri-operatorios-em-ortopedia.md') },
      { id: 'abordagem-inicial-ao-paciente-politraumatizado', titulo: 'ABORDAGEM INICIAL AO PACIENTE POLITRAUMATIZADO', rotulo: 'Abordagem inicial ao paciente politraumatizado', secao: 'Ortopedia e Traumatologia', markdown: texto('33-abordagem-inicial-ao-paciente-politraumatizado.md') },
    ],
  },
  {
    romano: 'XVII',
    nome: 'Psiquiatria',
    protocolos: [
      { id: 'agitacao-psicomotora', titulo: 'AGITAÇÃO PSICOMOTORA', rotulo: 'Agitação psicomotora', secao: 'Psiquiatria', markdown: texto('34-agitacao-psicomotora.md') },
    ],
  },
  {
    romano: 'XVIII',
    nome: 'Núcleo de Segurança do Paciente',
    protocolos: [
      { id: 'reconhecimento-e-protocolo-a-deterioracao-clinica', titulo: 'RECONHECIMENTO E PROTOCOLO À DETERIORAÇÃO CLÍNICA', rotulo: 'Reconhecimento e protocolo à deterioração clínica', secao: 'Núcleo de Segurança do Paciente', markdown: texto('35-reconhecimento-e-protocolo-a-deterioracao-clinica.md') },
    ],
  },
];

/** Todos os protocolos, na ordem do documento. */
export const PROTOCOLOS: Protocolo[] = SECOES.flatMap(s => s.protocolos);

export const protocoloPorId = (id: string | null | undefined): Protocolo =>
  PROTOCOLOS.find(p => p.id === id) ?? PROTOCOLOS[0];
