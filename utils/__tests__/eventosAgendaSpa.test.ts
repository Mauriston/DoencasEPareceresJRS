// Eventos do Google Agenda "SPA HNRe" a partir da escala (utils/eventosAgendaSpa.ts).
import { describe, it, expect } from 'vitest';
import { acharEventoExistente, montarEventosDia, nomeNaAgenda, resolverConvidados } from '../eventosAgendaSpa';

const dia = {
  data: '2026-11-01',
  supervisor: 'CT (RM2-Md) Júlio César', retemSupervisao: '1T (RM2-Md) Valéria',
  dia: ['2T (RM2-Md) Mikhael', '2T (RM2-Md) Araújo'], retemDia: '1T Kildare',
  noite: ['1T Diógenes', '1T Barbosa'],
};

describe('eventos da agenda SPA HNRe', () => {
  it('monta título, descrição e dia inteiro no padrão da agenda', () => {
    const [sup, d, n] = montarEventosDia(dia);
    expect(sup.summary).toBe('📅  Supervisão: CT JÚLIO CÉSAR');
    expect(sup.description).toBe('📅 SPA Supervisão\n • SVÇ: CT JÚLIO CÉSAR\n • RETÉM: 1T VALÉRIA');
    expect(d.summary).toBe('📅  DIA: 2T MIKHAEL, 2T ARAÚJO');
    expect(d.description).toBe('📅 SPA DIA\n • SVÇ: 2T MIKHAEL, 2T ARAÚJO\n • RETÉM: 1T KILDARE');
    expect(n.summary).toBe('📅  NOITE: 1T DIÓGENES, 1T BARBOSA');
    expect(n.description).toBe('📅 SPA NOITE\n • SVÇ: 1T DIÓGENES, 1T BARBOSA'); // sem retém: linha omitida
    expect(sup.start).toEqual({ date: '2026-11-01' });
    expect(sup.end).toEqual({ date: '2026-11-02' });
  });

  it('cor do dia: domingo 4, terça 8, Natal 3 (igual para os eventos do dia)', () => {
    expect(montarEventosDia(dia).map(e => e.colorId)).toEqual(['4', '4', '4']);
    expect(montarEventosDia({ data: '2026-11-03', dia: ['1T A'] })[0].colorId).toBe('8');
    expect(montarEventosDia({ data: '2026-12-25', dia: ['1T A'] })[0].colorId).toBe('3');
  });

  it('vira o mês/ano no fim do dia e pula o tipo sem médico', () => {
    const ev = montarEventosDia({ data: '2026-12-31', noite: ['1T A'] });
    expect(ev).toHaveLength(1);
    expect(ev[0].end).toEqual({ date: '2027-01-01' });
  });

  it('nome sem "(RM2-Md)" e em maiúsculas', () => {
    expect(nomeNaAgenda('1T (RM2-Md) Valéria')).toBe('1T VALÉRIA');
  });

  it('convidados: gmail, senão email; retém fora; sem cadastro vai para não encontrados', () => {
    const usuarios = [
      { usuario: 'CT JÚLIO CÉSAR', gmail: 'Julio@gmail.com', email: 'julio@mb.mil.br' },
      { usuario: '2T MIKHAEL', gmail: '', email: 'mikhael@mb.mil.br' },
      { usuario: '1T VALÉRIA', gmail: 'valeria@gmail.com' },
    ];
    const [sup, d] = montarEventosDia(dia);
    expect(resolverConvidados(sup.escalados, usuarios)).toEqual({ emails: ['julio@gmail.com'], naoEncontrados: [] });
    expect(resolverConvidados(d.escalados, usuarios)).toEqual({ emails: ['mikhael@mb.mil.br'], naoEncontrados: ['2T ARAÚJO'] });
  });

  it('acha o evento existente do dia e tipo, tolerando espaços e caixa; não confunde tipo nem dia', () => {
    const eventos = [
      { id: 'a', start: { date: '2026-11-01' }, summary: '📅 supervisão:  ct x' },
      { id: 'b', start: { date: '2026-11-01' }, summary: '📅  DIA: 2T A' },
      { id: 'c', start: { date: '2026-11-02' }, summary: '📅  NOITE: 1T B' },
      { id: 'd', start: { date: '2026-11-01' }, summary: '📅  NOITE: 1T B', status: 'cancelled' },
    ];
    expect(acharEventoExistente(eventos, '2026-11-01', 'supervisao')?.id).toBe('a');
    expect(acharEventoExistente(eventos, '2026-11-01', 'dia')?.id).toBe('b');
    expect(acharEventoExistente(eventos, '2026-11-01', 'noite')).toBeUndefined();
    expect(acharEventoExistente(eventos, '2026-11-02', 'noite')?.id).toBe('c');
  });
});
