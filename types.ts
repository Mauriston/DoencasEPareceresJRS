// Ficheiro: types.ts
export type NavItem = 'splash' | 'home' | 'guide' | 'laws' | 'dgpm406' | 'dgpm406-anexos' | 'protocolos' | 'ordem-interna' | 'bizus' | 'concursos' | 'concursosJRS' | 'portaria' | 'exames' | 'apresentacoes' | 'pareceres' | 'inspecoes' | 'videos' | 'pericia-menor' | 'mensagens' | 'usuarios' | 'militares' | 'perfil' | 'escala' | 'configuracoes' | 'ferias' | 'sobre' | 'painel' | 'feedback' | 'instalar-app' | 'chat';

export interface Diagnosis {
  name: string;
  criteria: string[];
  /** Índices de `criteria` exibidos em negrito (enquadramentos positivos). */
  highlight?: number[];
  /** Documentos próprios do diagnóstico; quando ausente, valem os da doença. */
  documents?: string[];
}

export interface Disease {
  id: string;
  name: string;
  definition: string;
  documents: string[];
  diagnoses: Diagnosis[];
  /** Cards extras exibidos após a Definição (quadro clínico, laboratorial, imagem…). */
  sections?: { title: string; items: string[] }[];
}

export interface Law {
  id: string;
  number: string;
  title: string;
  description: string;
  keyArticles: string[];
}