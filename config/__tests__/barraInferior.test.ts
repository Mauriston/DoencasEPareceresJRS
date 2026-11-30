import { describe, it, expect, vi } from 'vitest';
vi.mock('../../services/firestorePermissions', () => ({ salvarPermissoesRemoto: vi.fn() }));
import { destinosBarraInferior, paginaForaDaBarra } from '../barraInferior';

const views = (perfil: string, concursoEmAndamento: boolean, viewAtual?: any) =>
  destinosBarraInferior(perfil, { concursoEmAndamento, viewAtual }).map(d => d.view);

describe('barra inferior (NV1) — página aberta por fora da barra', () => {
  it('não entra como destino: as posições são fixas', () => {
    expect(views('admin', true, 'dgpm406')).toEqual(['home', 'inspecoes', 'concursosJRS', 'pericia-menor']);
    expect(views('admin', true, 'militares')).toEqual(views('admin', true, 'home'));
  });
  it('acende o Menu com rótulo curto (≤ 10) — inclusive Perfil e Chat', () => {
    const d = destinosBarraInferior('admin', { concursoEmAndamento: true });
    expect(paginaForaDaBarra('ferias', d)).toMatchObject({ rotuloCurto: 'Férias' });
    expect(paginaForaDaBarra('escala', d)).toMatchObject({ rotuloCurto: 'Escala', nome: 'Escala de Serviço' });
    expect(paginaForaDaBarra('perfil', d)).toMatchObject({ rotuloCurto: 'Perfil' });
    expect(paginaForaDaBarra('chat', d)).toMatchObject({ rotuloCurto: 'Chat' });
    expect(paginaForaDaBarra('militares', d)!.rotuloCurto.length).toBeLessThanOrEqual(10);
    expect(paginaForaDaBarra('inspecoes', d)).toBeNull();
    expect(paginaForaDaBarra('home', d)).toBeNull();
  });
  it('todos os rótulos curtos têm no máximo 10 caracteres', () => {
    ['admin', 'user_medicos', 'user_medicos_geral', 'user_secretaria'].forEach(p =>
      destinosBarraInferior(p, { concursoEmAndamento: true }).forEach(x => expect(x.rotuloCurto.length).toBeLessThanOrEqual(10)));
  });
});

describe('barra inferior (4e) — destinos por perfil', () => {
  it('Admin/Médicos: Início · Inspeções · Concursos · Perícias', () => {
    expect(views('admin', true)).toEqual(['home', 'inspecoes', 'concursosJRS', 'pericia-menor']);
    expect(views('user_medicos', true)).toEqual(['home', 'inspecoes', 'concursosJRS', 'pericia-menor']);
  });
  it('sem concurso em andamento, Concursos sai e nada entra no lugar', () => {
    expect(views('admin', false)).toEqual(['home', 'inspecoes', 'pericia-menor']);
  });
  it('em /concursos sem concurso em andamento a barra não muda (o Menu acende)', () => {
    expect(views('admin', false, 'concursosJRS')).toEqual(['home', 'inspecoes', 'pericia-menor']);
  });
  it('Secretaria: o lugar de Perícias é de Exames (Exames mínimos)', () => {
    expect(views('user_secretaria', true)).toEqual(['home', 'inspecoes', 'concursosJRS', 'exames']);
    expect(views('user_secretaria', false)).toEqual(['home', 'inspecoes', 'exames']);
    expect(destinosBarraInferior('user_secretaria', { concursoEmAndamento: false }).find(x => x.view === 'exames')).toMatchObject({ rotulo: 'Exames', ariaLabel: 'Exames mínimos' });
  });
  it('Médicos Geral: Início · Atestados · Escala (3ª posição) · Exames', () => {
    const d = destinosBarraInferior('user_medicos_geral', { concursoEmAndamento: true });
    expect(d.map(x => x.view)).toEqual(['home', 'pericia-menor', 'escala', 'exames']);
    expect(d[1].rotulo).toBe('Atestados');
    expect(d[2]).toMatchObject({ rotulo: 'Escala', ariaLabel: 'Escala de Serviço' });
  });
  it('só o Médicos Geral recebe a Escala na barra', () => {
    expect(views('admin', true)).not.toContain('escala');
    expect(views('user_medicos', true)).not.toContain('escala');
  });
  it('o rótulo de Inspeções é "Inspeções" (não "IS") e o aria-label segue completo', () => {
    const d = destinosBarraInferior('admin', { concursoEmAndamento: false });
    expect(d.find(x => x.view === 'inspecoes')).toMatchObject({ rotulo: 'Inspeções', ariaLabel: 'Inspeções de Saúde' });
  });
  it('rótulos curtos (≤ 12) e Perícias com aria-label completo', () => {
    const d = destinosBarraInferior('user_medicos', { concursoEmAndamento: true });
    d.forEach(x => expect(x.rotulo.length).toBeLessThanOrEqual(12));
    expect(d.find(x => x.view === 'pericia-menor')).toMatchObject({ rotulo: 'Perícias', ariaLabel: 'Perícias Menores' });
  });
});
