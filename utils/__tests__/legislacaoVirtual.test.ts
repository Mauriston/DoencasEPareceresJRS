import { describe, it, expect } from 'vitest';
import { comItensVirtuais, itemVirtualDgpm406 } from '../legislacaoVirtual';
import { grupoDaLegislacao } from '../legislacao';
import { ID_DGPM_406 } from '../../config/routes';
import type { LegislacaoDoc } from '../../services/firestoreLegislacao';

const PADRAO = 'https://exemplo.org/padrao.png';
const doc = (id: string, legislacao: string, imageUrl = 'https://exemplo.org/x.png'): LegislacaoDoc =>
  ({ id, ordem: 1, legislacao, titulo: 't', providencias: 'p', imageUrl, pdfPath: null });

const LISTA = [doc('lei-6880-1980', 'LEI nº 6.880/1980'), doc('dgpm-310-rev5', 'DGPM-310 REV 5', 'https://exemplo.org/dgpm.png'), doc('dgpm-401-rev4-mod3', 'DGPM-401 REV 4 MOD 3')];

describe('item virtual da DGPM-406 na Legislação', () => {
  it('é da aba DGPM e aponta para o PDF integral', () => {
    const v = itemVirtualDgpm406(PADRAO);
    expect(v).toMatchObject({ id: 'dgpm-406', legislacao: 'DGPM-406 REV 9', titulo: 'Normas Reguladoras para Inspeções de Saúde na Marinha', pdfPath: 'dgpm406/dgpm-406-9rev.pdf', imageUrl: PADRAO });
    expect(v.providencias).toContain('DGPM-406');
    expect(grupoDaLegislacao(v.id, v.legislacao)).toBe('dgpm');
    expect(ID_DGPM_406).toBe(v.id);
  });
  it('entra antes do primeiro item da aba DGPM, sem reordenar os demais, e usa a imagem da DGPM-310', () => {
    const r = comItensVirtuais(LISTA, PADRAO);
    expect(r.map(i => i.id)).toEqual(['lei-6880-1980', 'dgpm-406', 'dgpm-310-rev5', 'dgpm-401-rev4-mod3']);
    expect(r[1].imageUrl).toBe('https://exemplo.org/dgpm.png');
    expect(LISTA).toHaveLength(3); // não altera o array recebido
  });
  it('sem DGPM-310 usa a imagem padrão; sem itens DGPM vai ao fim', () => {
    expect(comItensVirtuais([doc('lei-6880-1980', 'LEI nº 6.880/1980')], PADRAO).map(i => [i.id, i.imageUrl])).toEqual([['lei-6880-1980', 'https://exemplo.org/x.png'], ['dgpm-406', PADRAO]]);
    expect(comItensVirtuais([], PADRAO).map(i => i.id)).toEqual(['dgpm-406']);
  });
  it('se o Firestore já traz a DGPM-406, vale o documento dele (nada é injetado)', () => {
    const com = [...LISTA, doc('dgpm-406', 'DGPM-406 REV 9')];
    expect(comItensVirtuais(com, PADRAO)).toBe(com);
  });
});
