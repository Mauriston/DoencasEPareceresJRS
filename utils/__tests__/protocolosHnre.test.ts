import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PROTOCOLOS, SECOES, protocoloPorId } from '../../components/protocolos/catalogo';

const RAIZ = path.resolve(__dirname, '..', '..');

describe('catálogo dos Protocolos Clínicos do HNRe (components/protocolos/catalogo.ts)', () => {
  it('tem as 18 seções e os 35 protocolos do documento, na ordem', () => {
    expect(SECOES).toHaveLength(18);
    expect(PROTOCOLOS).toHaveLength(35);
    expect(SECOES.map(s => s.romano)).toEqual([
      'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX',
      'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII',
    ]);
    expect(PROTOCOLOS[0].id).toBe('crise-hipertensiva');
    expect(PROTOCOLOS.at(-1)!.id).toBe('reconhecimento-e-protocolo-a-deterioracao-clinica');
  });

  it('não repete id e todo protocolo pertence à sua seção', () => {
    expect(new Set(PROTOCOLOS.map(p => p.id)).size).toBe(PROTOCOLOS.length);
    for (const secao of SECOES) {
      expect(secao.protocolos.length, `seção ${secao.nome}`).toBeGreaterThan(0);
      for (const p of secao.protocolos) expect(p.secao).toBe(secao.nome);
    }
  });

  it('todo protocolo traz o texto com o próprio título como H1', () => {
    for (const p of PROTOCOLOS) {
      expect(p.markdown.length, `protocolo ${p.id}`).toBeGreaterThan(800);
      expect(p.markdown.startsWith(`# ${p.titulo}`), `protocolo ${p.id}`).toBe(true);
      expect(p.markdown, `protocolo ${p.id}`).not.toContain('<mark>');
    }
  });

  it('protocoloPorId cai no primeiro protocolo quando o id não existe', () => {
    expect(protocoloPorId('dor-toracica').titulo).toBe('DOR TORÁCICA');
    expect(protocoloPorId('nao-existe').id).toBe(PROTOCOLOS[0].id);
    expect(protocoloPorId(null).id).toBe(PROTOCOLOS[0].id);
  });

  it('as imagens citadas no texto estão em public/protocolos/', () => {
    const citadas = new Set<string>();
    for (const p of PROTOCOLOS) {
      for (const [, arquivo] of p.markdown.matchAll(/\]\(protocolos\/([^)]+)\)/g)) {
        citadas.add(arquivo);
        expect(fs.existsSync(path.join(RAIZ, 'public', 'protocolos', arquivo)), `${p.id}: ${arquivo}`).toBe(true);
      }
    }
    expect(citadas.size).toBeGreaterThanOrEqual(59);
    // Nenhuma imagem sobrando na pasta (a extração grava só o que é citado).
    const naPasta = fs.readdirSync(path.join(RAIZ, 'public', 'protocolos'));
    expect(naPasta.filter(f => !citadas.has(f))).toEqual([]);
  });

  it('toda imagem tem texto alternativo', () => {
    for (const p of PROTOCOLOS) {
      for (const [, alt] of p.markdown.matchAll(/!\[([^\]]*)\]\(protocolos\//g)) {
        expect(alt.trim().length, `${p.id}: imagem sem alt`).toBeGreaterThan(3);
      }
    }
  });
});
