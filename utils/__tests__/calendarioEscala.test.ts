// Ficheiro: utils/__tests__/calendarioEscala.test.ts
// Testes do helper puro eventosDoDia (eventos e tooltip do calendário da escala).
import { describe, it, expect } from 'vitest';
import { eventosDoDia } from '../../components/escala/CalendarioEscala';

describe('eventosDoDia', () => {
  it('ordena supervisão, dia e noite, um evento por médico, com retém no tooltip', () => {
    const ev = eventosDoDia({ data: '2026-05-01', supervisor: 'CT ANA', retemSupervisao: 'CT BIA', dia: ['1T A', '1T B'], retemDia: '1T C', noite: ['1T D'], retemNoite: '' });
    expect(ev.map(e => e.tipo)).toEqual(['supervisao', 'dia', 'dia', 'noite']);
    expect(ev[0].tooltip).toEqual([{ rotulo: 'Escalado', valor: 'CT ANA' }, { rotulo: 'Horário', valor: 'Dia inteiro (24 h)' }, { rotulo: 'Retém', valor: 'CT BIA' }]);
    expect(ev[1].tooltip[0].valor).toBe('1T A e 1T B');
    expect(ev[1].tooltip[2].valor).toBe('1T C');
    expect(ev[3].tooltip[2].valor).toBe('—');
  });
  it('dia sem escalados gera lista vazia', () => {
    expect(eventosDoDia({ data: '2026-05-02', supervisor: '', retemSupervisao: '', dia: [], retemDia: '', noite: [], retemNoite: '' })).toEqual([]);
  });
});
