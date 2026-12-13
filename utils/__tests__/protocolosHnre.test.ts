import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CAPA, PROTOCOLOS, SECOES, protocoloPorId } from '../../components/protocolos/catalogo';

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
    const citadas = new Set<string>(CAPA.paginas.map(p => p.src.replace('protocolos/', '')));
    for (const p of PROTOCOLOS) {
      for (const [, arquivo] of p.markdown.matchAll(/\]\(protocolos\/([^)]+)\)/g)) {
        citadas.add(arquivo);
        expect(fs.existsSync(path.join(RAIZ, 'public', 'protocolos', arquivo)), `${p.id}: ${arquivo}`).toBe(true);
      }
    }
    expect(citadas.size).toBeGreaterThanOrEqual(63);
    // Nenhuma imagem sobrando na pasta (a extração grava só o que é citado, mais as 4 da capa).
    const naPasta = fs.readdirSync(path.join(RAIZ, 'public', 'protocolos'));
    expect(naPasta.filter(f => !citadas.has(f))).toEqual([]);
  });

  it('a capa traz as 4 primeiras páginas do PDF, com texto alternativo e arquivo no lugar', () => {
    expect(CAPA.id).toBe('capa');
    expect(CAPA.paginas).toHaveLength(4);
    expect(PROTOCOLOS.some(p => p.id === CAPA.id)).toBe(false);
    for (const pagina of CAPA.paginas) {
      expect(pagina.src).toMatch(/^protocolos\/capa-\d\d\.webp$/);
      expect(pagina.alt.length).toBeGreaterThan(20);
      expect(fs.existsSync(path.join(RAIZ, 'public', pagina.src)), pagina.src).toBe(true);
    }
  });

  it('cada protocolo com 2 ou mais autores põe um por linha', () => {
    const POSTO = /^\*\*(?:1T|2T|CT|CC|CF|CMG|VA|CA|AE|GM) \([^)]+\) \S/;
    let comVarios = 0;
    for (const p of PROTOCOLOS) {
      const terceira = p.markdown.split('\n')[2] ?? '';
      if (!POSTO.test(terceira)) continue; // 11-parâmetros… segue direto no texto, sem autores
      // Um autor por linha: a linha termina em ** e a quebra é a do Markdown (dois espaços).
      expect(terceira, p.id).toMatch(/\*\*(?: {2})?$/);
      const bloco = p.markdown.split('\n\n')[1] ?? '';
      const linhas = bloco.split('\n');
      expect(linhas.every(l => POSTO.test(l)), p.id).toBe(true);
      if (linhas.length > 1) {
        comVarios += 1;
        for (const l of linhas.slice(0, -1)) expect(l.endsWith('**  '), `${p.id}: ${l}`).toBe(true);
      }
    }
    expect(comVarios).toBeGreaterThanOrEqual(20);
  });

  it('toda imagem tem texto alternativo', () => {
    for (const p of PROTOCOLOS) {
      for (const [, alt] of p.markdown.matchAll(/!\[([^\]]*)\]\(protocolos\//g)) {
        expect(alt.trim().length, `${p.id}: imagem sem alt`).toBeGreaterThan(3);
      }
    }
  });
});
