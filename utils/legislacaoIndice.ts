// Ficheiro: utils/legislacaoIndice.ts
// Metadados (rótulo e título) das normas da página Legislação, em mapa estático versionado.
// Os 11 primeiros espelham os documentos da coleção "legislacao" do Firestore (lidos uma vez,
// só leitura); os 8 últimos são os da carga de scripts/legislacao/carga-normas.ts. Quem gera o
// índice de busca (scripts/legislacao/gerar-indice.ts) e o teste de sincronia leem este mapa:
// todo content/legislacao/<id>.md precisa de uma entrada aqui.
export interface MetadadosNorma {
  /** Rótulo curto da norma (campo `legislacao` do Firestore). */
  legislacao: string;
  /** Título/assunto (campo `titulo`). */
  titulo: string;
}

export const METADADOS_NORMAS: Record<string, MetadadosNorma> = {
  'decreto-7003-2009': { legislacao: 'DECRETO PRESIDENCIAL nº 7.003/2009', titulo: 'Regulamentação da Licença para Tratamento de Saúde' },
  'dgpm-310-rev5': { legislacao: 'DGPM-310 REV 5', titulo: 'Norma de Nomeações e Afastamentos na MB' },
  'lei-13954-2019': { legislacao: 'LEI nº 13.954/2019', titulo: 'Sistema de Proteção Social dos Militares' },
  'lei-4375-1964': { legislacao: 'LEI nº 4.375/1964', titulo: 'Lei do Serviço Militar' },
  'lei-6782-1980': { legislacao: 'LEI nº 6.782/1980', titulo: 'Equiparação do Acidente de Serviço à Doença Profissional' },
  'lei-6880-1980': { legislacao: 'LEI nº 6.880/1980', titulo: 'Estatuto dos Militares' },
  'mp-2215-2001': { legislacao: 'MP nº 2.215/2001', titulo: 'Reestruturação da Remuneração das Forças Armadas' },
  'portaria-gm-md-3551-2021': { legislacao: 'PORTARIA GM-MD nº 3551/2021', titulo: 'Doenças Previstas em Lei' },
  'res-cfm-1658-2002': { legislacao: 'RESOLUÇÃO CFM nº 1.658/2002', titulo: 'Norma CFM Atestados Médicos' },
  'res-cfm-2381-2024': { legislacao: 'RESOLUÇÃO CFM nº 2.381/2024', titulo: 'Norma CFM Documentos Médicos' },
  'res-cfm-2430-2025': { legislacao: 'RESOLUÇÃO CFM nº 2.430/2025', titulo: 'Norma CFM Ato Médico-Pericial' },
  'dgpm-308-rev4': { legislacao: 'DGPM-308 REV 4', titulo: 'Normas para Prestação do Serviço Militar pelos Militares da Reserva da Marinha' },
  'dgpm-401-rev4-mod3': { legislacao: 'DGPM-401 REV 4 MOD 3', titulo: 'Normas para Assistência Médico-Hospitalar' },
  'portaria-gm-md-4569-2026': { legislacao: 'PORTARIA GM-MD nº 4.569/2026', titulo: 'Instruções Gerais para a Inspeção de Saúde de Convocados nas Forças Armadas (IGISC)' },
  'res-cfm-2217-2018': { legislacao: 'RESOLUÇÃO CFM nº 2.217/2018', titulo: 'Código de Ética Médica' },
  'res-cfm-2473-2026': { legislacao: 'RESOLUÇÃO CFM nº 2.473/2026', titulo: 'Comissões de Ética Médica dos estabelecimentos de saúde' },
  matdoc: { legislacao: 'MaTDoc', titulo: 'Manual Técnico de Produção de Documentos da MB' },
  'sgm-105-rev6': { legislacao: 'SGM-105 REV 6 (NODAM)', titulo: 'Normas sobre Documentação Administrativa e Arquivamento na Marinha' },
  'nordinavnatal-90-03': { legislacao: 'NORDINAVNATAL nº 90-03', titulo: 'Controle e acompanhamento de militares do Serviço Militar Temporário agregados ou encostados' },
  rdm: { legislacao: 'RDM', titulo: 'Regulamento Disciplinar para a Marinha (Decreto nº 88.545/1983)' },
};
