// Ficheiro: components/bizus/dados.ts
// Conteúdo das três subpáginas do Bizus Ortop (Radiografia Ortopédica, Lombalgia Aguda e Cuidados
// Peri-op), vindo do app "Bizus Ortop" (repositório spahnre). Só dados: o desenho está nos
// componentes da pasta. As radiografias ficam hospedadas em i.imgur.com, como no app de origem.

export type IdAbaBizus = 'radiografia' | 'lombalgia' | 'periop';

export interface Referencia {
  /** Texto completo, com o título entre ** (negrito) e o periódico entre _ (itálico). */
  texto: string;
  doi?: string;
}

/** Uma região do corpo: a linha de incidências e o diálogo com as radiografias de exemplo. */
export interface Incidencia {
  id: string;
  regiao: string;
  /** Incidências pedidas, no texto da linha (após "REGIÃO:"). */
  incidencias: string;
  /** Diálogo: o que procurar na imagem (aceita **negrito**). */
  procurar: string;
  imagens: string[];
  legenda: string;
}

const I = (id: string) => `https://i.imgur.com/${id}`;

export const INCIDENCIAS: Incidencia[] = [
  { id: 'mao', regiao: 'Mão', incidencias: 'AP e oblíqua.', procurar: '**Procurar:** Fraturas de falange, colo do 5º metacarpo (Boxer) e base do 1º metacarpo (Bennet). Luxações interfalangeanas.', imagens: [I('TwwicFw.jpeg'), I('bN3LzqN.jpeg')], legenda: 'Fraturas das falanges proximais dos 2º e 3º QDE' },
  { id: 'punho', regiao: 'Punho', incidencias: 'AP e perfil.', procurar: '**Procurar:** Fraturas do rádio distal: desvio dorsal (Colles), desvio volar (Smith), cisalhamento volar (Barton)', imagens: [I('OgLvdtA.jpeg'), I('ljJvbhW.jpeg'), I('bTsfKsS.jpeg')], legenda: 'Fratura de Colles' },
  { id: 'antebraco', regiao: 'Antebraço', incidencias: 'AP e perfil', procurar: '**Procurar:** Fraturas diafisárias do rádio e da ulna; fraturas de ambos os ossos associadas a luxações (Galeazzi — luxação da radioulnar distal | Monteggia — luxação da cabeça do rádio)', imagens: [I('NxyA4yH.jpeg'), I('0Hx8697.jpeg')], legenda: 'Fratura dos ossos do antebraço pediátrico' },
  { id: 'cotovelo', regiao: 'Cotovelo', incidencias: 'AP e perfil.', procurar: '**Procurar:** Fraturas da cabeça do rádio, olécrano e do úmero distal.', imagens: [I('5Z627F3.png'), I('dgIEfT6.png')], legenda: 'Fratura da cabeça do rádio' },
  { id: 'braco', regiao: 'Braço', incidencias: 'AP e perfil', procurar: '**Procurar:** Fraturas diafisárias: atenção para lesão do nervo radial (mão caída)', imagens: [I('WQDGdS1.jpeg'), I('JJCItTu.jpeg')], legenda: 'Fratura diafisária do úmero' },
  { id: 'ombro', regiao: 'Ombro', incidencias: 'AP verdadeiro, perfil de escápula e axilar. (Clavícula: AP e Zanca)', procurar: '**Procurar:** Fraturas do úmero proximal, fraturas da clavícula, luxação glenoumeral, luxação acromioclavicular.', imagens: [I('1L9svSW.jpeg'), I('lYt1Ab2.jpeg')], legenda: 'Luxação glenoumeral anterior' },
  { id: 'cervical', regiao: 'Coluna cervical', incidencias: 'AP e perfil. Incidência transoral (para C1-C2).', procurar: '**Procurar:** descontinuidade cortical, perda da altura ou desalinhamentos no perfil. Com suspeita elevada ou fratura confirmada, TC obrigatória.', imagens: [I('5b6PISy.jpeg'), I('UoFWp7M.jpeg')], legenda: 'Fratura-luxação C5-C6' },
  { id: 'toracolombar', regiao: 'Coluna toracolombar', incidencias: 'AP e perfil.', procurar: '**Procurar:** descontinuidade cortical, perda da altura ou desalinhamentos no perfil. Com suspeita elevada ou fratura confirmada, TC obrigatória.', imagens: [I('V3k3gAI.jpeg'), I('dR58o9Y.jpeg')], legenda: 'Fratura toracolombar por insuficiência (osteoporose)' },
  { id: 'bacia', regiao: 'Bacia', incidencias: 'AP e pata de rã', procurar: '**Procurar: fraturas da pelve:** ramos pubianos, ísquio, ilíaco, acetábulo. Avaliar a integridade do anel pélvico. **Fraturas do colo do fêmur, transtrocantéricas e subtrocantéricas.**', imagens: [I('vmxFGD8.png')], legenda: 'Fratura transtrocantérica esquerda' },
  { id: 'joelho', regiao: 'Joelho', incidencias: 'AP e perfil. Patela: axial.', procurar: '**Procurar: fraturas:** patela, côndilos femorais, platôs tibiais, cabeça da fíbula. Luxação patelar.', imagens: [I('yU1O5ok.png'), I('QxpzfJN.png')], legenda: 'Fratura do planalto tibial' },
  { id: 'perna', regiao: 'Perna', incidencias: 'AP e perfil', procurar: '**Procurar:** fraturas isoladas ou combinadas da tíbia e da fíbula.', imagens: [I('UOpPUvb.png'), I('cVMUsgz.png')], legenda: 'Fratura diafisária de tíbia' },
  { id: 'tornozelo', regiao: 'Tornozelo', incidencias: 'AP, AP verdadeiro e perfil', procurar: '**Procurar:** fraturas maleolares (medial, lateral, posterior).', imagens: [I('HKOoJ6O.png'), I('byrNfNh.png')], legenda: 'Fratura bimaleolar' },
  { id: 'pe', regiao: 'Pé', incidencias: 'AP e oblíquo', procurar: '**Procurar:** fraturas (calcâneo, tálus, metatarsais — base do 5º, falanges). Luxações (tarsometatarsais e interfalangeanas).', imagens: [I('OtuU801.png'), I('ACMmBaT.png'), I('lu9f8H0.png')], legenda: 'Fratura da base do 5º metatarsiano' },
];

/** Exemplo da "Regra fundamental": o risco de avaliar só a incidência em AP. */
export const ERRO_DIAGNOSTICO = {
  titulo: 'Erro diagnóstico em radiografia',
  texto: 'Observe as radiografias a seguir, que mostram fraturas dos 2º e 3º metatarsianos e o elevado risco de erro diagnóstico ao avaliar apenas a incidência em AP na figura A.',
  imagens: [I('tbIFTWS.png')],
  legenda: '',
};

export const PRINCIPIOS_RADIOGRAFIA: { titulo: string; texto: string }[] = [
  { titulo: 'Duas incidências', texto: 'Mínimo de duas vistas perpendiculares entre si (AP e perfil).' },
  { titulo: 'Incluir articulações', texto: 'Em ossos longos, incluir a articulação proximal e a distal.' },
  { titulo: 'Comparação', texto: 'Radiografar o lado oposto em crianças ou em dúvidas anatômicas.' },
  { titulo: 'História clínica', texto: 'Correlacionar a imagem com o ponto de dor máxima.' },
  { titulo: 'Reavaliar', texto: 'Se a clínica sugere fratura e o RX é normal, tratar como fratura e repetir em 7 a 10 dias.' },
  { titulo: 'Qualidade', texto: 'Não aceitar exames de má qualidade técnica.' },
  { titulo: 'Sistematização', texto: 'Avaliar alinhamento, osso, cartilagem e partes moles (ABCS).' },
];

export const CONTATOS_ORTOPEDIA: { nome: string; whatsapp: string }[] = [
  { nome: 'CT (Md) Mauriston', whatsapp: 'https://wa.me/5581986541187' },
  { nome: 'CT (RM2-Md) Júlio César', whatsapp: 'https://wa.me/5581992931840' },
];

export const ALERTAS_RADIOGRAFIA: { icone: string; texto: string }[] = [
  { icone: 'broken_image', texto: 'Deformidade óbvia ou exposição óssea' },
  { icone: 'person_alert', texto: 'Dor desproporcional (síndrome compartimental?)' },
  { icone: 'block', texto: 'Bloqueio articular ou instabilidade' },
  { icone: 'electrical_services', texto: 'Déficit neurovascular distal' },
  { icone: 'healing', texto: 'Edema ou equimoses' },
  { icone: 'bubble_chart', texto: 'Crepitações' },
];

export const REFERENCIAS_RADIOGRAFIA: Referencia[] = [
  { texto: 'Uzor, R.B., Monu, J.U.V., Pope, T.L. (2017). **Long Bone Trauma: Radiographic Pitfalls.** In: Peh, W. (eds) Pitfalls in Musculoskeletal Radiology. Springer, Cham.', doi: '10.1007/978-3-319-53496-1_12' },
  { texto: 'Wei C-J, Tsai W-C, Tiu C-M, Wu H-T, Chiou H-J, Chang C-Y. (2006). **Systematic analysis of missed extremity fractures in emergency radiology.** _Acta Radiologica_, 47(7):710-717.', doi: '10.1080/02841850600806340' },
  { texto: 'Sharma, H., Bhagat, S., & Gaine, W. J. (2007). **Reducing Diagnostic Errors in Musculoskeletal Trauma by Reviewing Non-Admission Orthopaedic Referrals in the Next-Day Trauma Meeting.** _Annals of The Royal College of Surgeons of England_, 89(7), 692–695.', doi: '10.1308/003588407X205305' },
  { texto: 'York, T., Franklin, C., Reynolds, K., Munro, G., Jenney, H., Harland, W., & Leong, D. (2022). **Reporting errors in plain radiographs for lower limb trauma-a systematic review and meta-analysis.** _Skeletal radiology_, 51(1), 171–182.', doi: '10.1007/s00256-021-03821-9' },
  { texto: 'Ha, A. S., Porrino, J. A., & Chew, F. S. (2014). **Radiographic pitfalls in lower extremity trauma.** _AJR. American journal of roentgenology_, 203(3), 492–500.', doi: '10.2214/AJR.14.12626' },
  { texto: 'Yu J. S. (2015). **Easily Missed Fractures in the Lower Extremity.** _Radiologic clinics of North America_, 53(4), 737–viii.', doi: '10.1016/j.rcl.2015.02.003' },
  { texto: 'Tyson, S., & Hatem, S. F. (2015). **Easily Missed Fractures of the Upper Extremity.** _Radiologic clinics of North America_, 53(4), 717–viii.', doi: '10.1016/j.rcl.2015.02.013' },
];

// ─── Lombalgia aguda ─────────────────────────────────────────────────────────

export const RED_FLAGS_LOMBALGIA: string[] = [
  'Febre / perda de peso inexplicada',
  'Histórico de câncer',
  'Imunossupressão / drogas IV',
  'Idade > 50 ou < 20 anos (início)',
  'Déficit neurológico progressivo',
  'Disfunção esfincteriana (cauda equina)',
  'Dor noturna refratária',
];

export const MANEJO_LOMBALGIA: { icone: string; titulo: string; texto: string }[] = [
  { icone: 'pill', titulo: '1ª linha: analgésicos/AINEs', texto: 'Dipirona 1 g de 6/6 h ou ibuprofeno 400-600 mg de 8/8 h (atenção gástrica/renal).' },
  { icone: 'relax', titulo: 'Relaxantes musculares', texto: 'Ciclobenzaprina 5-10 mg à noite (se espasmo intenso). Cuidado com a sedação.' },
  { icone: 'directions_run', titulo: 'Orientações', texto: '**Evitar repouso absoluto no leito.** Manter-se ativo dentro da tolerância. Calor local.' },
];

export const CRITERIOS_ALTA_LOMBALGIA: string[] = ['Dor controlada (VO)', 'Sem red flags', 'Exame neurológico normal'];

export const REFERENCIAS_LOMBALGIA: Referencia[] = [
  { texto: 'Deyo RA, Rainville J, Kent DL. (1992). **What can the history and physical examination tell us about low back pain?** _JAMA_, 268(6):760-765.' },
  { texto: 'Chou R, Qaseem A, Snow V, et al. (2007). **Diagnosis and treatment of low back pain: a joint clinical practice guideline from the American College of Physicians and the American Pain Society.** _Ann Intern Med_, 147(7):478-491.' },
  { texto: 'Koes BW, van Tulder MW, Lin CW, et al. (2010). **Clinical guidelines for the management of low back pain in primary care: an international comparison.** _Spine (Phila Pa 1976)_, 35(3):E1-E13.' },
  { texto: 'Jarvik JG, Deyo RA. (2002). **Diagnostic evaluation of low back pain with emphasis on imaging.** _Ann Intern Med_, 137(7):586-597.' },
];

// ─── Cuidados peri-operatórios ───────────────────────────────────────────────

export const OBJETIVO_PERIOP = 'Fornecer diretrizes concisas sobre os **cuidados peri-operatórios essenciais** para pacientes submetidos a cirurgias ortopédicas na enfermaria, direcionadas a médicos não ortopedistas, enfermagem, fisioterapia e outros membros da equipe multidisciplinar.';

export const PREOP_CHECKLIST: { titulo: string; texto: string }[] = [
  { titulo: 'Identificação', texto: 'Checar nome completo, data de nascimento e prontuário.' },
  { titulo: 'Procedimento', texto: 'Confirmar cirurgia, lateralidade e local.' },
  { titulo: 'Jejum', texto: 'Verificar tempo adequado (protocolo institucional).' },
  { titulo: 'Medicações', texto: 'Revisar uso, alergias e ajustes (anticoagulantes, insulina).' },
  { titulo: 'Preparo da pele', texto: 'Tricotomia, banho com clorexidina.' },
  { titulo: 'Consentimento', texto: 'Confirmar assinatura do TCLE.' },
  { titulo: 'Dispositivos/exames', texto: 'Meias antitrombóticas, curativos; exames válidos.' },
  { titulo: 'Educação', texto: 'Reforçar orientações (dor, mobilização, muletas, TVP).' },
];

export const POPS_IMEDIATO: { icone: string; titulo: string; texto: string }[] = [
  { icone: 'vital_signs', titulo: 'Monitorização', texto: 'Sinais vitais, dor (EVA), nível de consciência, curativo (sangramento/infecção), perfusão periférica/motricidade distal e sinais de náusea/retenção urinária.' },
  { icone: 'prescriptions', titulo: 'Manejo da dor', texto: 'Analgesia multimodal. Avaliar a eficácia e ajustar a dose. Uso de métodos não farmacológicos (gelo, elevação).' },
  { icone: 'blood_pressure', titulo: 'Prevenção de TEV', texto: 'Meias (TEDS) / compressão pneumática. Iniciar profilaxia (HBPM, DOACs) e mobilização precoce.' },
  { icone: 'sanitizer', titulo: 'Prevenção de ISC', texto: 'Curativo limpo/seco, técnica asséptica. Vigiar sinais flogísticos. Garantir a antibioticoprofilaxia.' },
  { icone: 'directions_walk', titulo: 'Mobilização / fisioterapia', texto: 'Início precoce, com restrições. Orientar transferências e auxílios.' },
  { icone: 'water_drop', titulo: 'Vesical e intestinal', texto: 'Monitorar a diurese (retenção) e o padrão de evacuação (constipação).' },
];

export const INTRAOP: string[] = [
  'Tipo de cirurgia realizada.',
  'Materiais (próteses, órteses).',
  'Intercorrências relevantes.',
  'Verificar as ordens pós-op (restrição de movimento, carga, drenos).',
];

export const POPS_TARDIO: { titulo: string; texto: string }[] = [
  { titulo: 'Reabilitação', texto: 'Progressão de carga e amplitude (orientação da fisioterapia). Monitorar a tolerância.' },
  { titulo: 'Dor e curativos', texto: 'Transição para analgesia oral/desmame. Trocas de curativo e retirada de dreno.' },
  { titulo: 'Complicações', texto: 'Manter as medidas de TEV. Vigiar infecção, soltura de prótese ou lesão nervosa.' },
  { titulo: 'Educação (alta)', texto: 'Cuidados domiciliares, sinais de alerta, retorno agendado e fisioterapia ambulatorial.' },
];

export const AVISAR_ORTOPEDIA: string[] = [
  'Dor desproporcional / não controlada',
  'Sinais de infecção do sítio cirúrgico',
  'Alteração de perfusão / cianose',
  'Déficit neurológico novo/progressivo',
  'Sinais de TEV (dor na panturrilha, dispneia)',
  'Febre persistente',
  'Drenagem excessiva / aspecto incomum',
  'Soltura/mau funcionamento de dispositivos',
];

export const REFERENCIAS_PERIOP: Referencia[] = [
  { texto: 'Fontes, B. V., Oliveira, A. M. de ., Moraes, É. B. de ., Antunes, J. de M., Salvetti, M. de G., & Carmo, T. G. do .. (2024). **Quality of nursing care in pain management in orthopedic surgical patients: a scoping review.** _Revista Da Escola De Enfermagem Da USP_, 58, e20240110.', doi: '10.1590/1980-220X-REEUSP-2024-0110en' },
];
