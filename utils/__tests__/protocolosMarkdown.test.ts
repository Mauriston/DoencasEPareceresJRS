import { describe, expect, it } from 'vitest';
import { renderizarProtocolo, urlImagem } from '../protocolosMarkdown';

describe('renderizador dos Protocolos Clínicos (utils/protocolosMarkdown.ts)', () => {
  it('põe a tabela num contêiner com rolagem lateral', () => {
    const html = renderizarProtocolo('|Sintoma|Frequência|\n|---|---|\n|Dispneia|73%|\n');
    expect(html).toContain('<div class="md-tabela"');
    expect(html).toContain('role="region"');
    expect(html).toContain('<th scope="col">Sintoma</th>');
    expect(html).toContain('<td>73%</td>');
  });

  it('resolve a imagem a partir da base do app e usa o texto alternativo como legenda', () => {
    const html = renderizarProtocolo('![Fluxograma da crise hipertensiva](protocolos/crise-hipertensiva-04.webp)');
    expect(html).toContain('<figure class="md-figura">');
    expect(html).toContain(`src="${urlImagem('protocolos/crise-hipertensiva-04.webp')}"`);
    expect(html).toContain('alt="Fluxograma da crise hipertensiva"');
    expect(html).toContain('<figcaption>Fluxograma da crise hipertensiva</figcaption>');
    expect(html).toContain('loading="lazy"');
  });

  it('imagem sem texto alternativo não vira figura com legenda vazia', () => {
    const html = renderizarProtocolo('![](protocolos/x.webp)');
    expect(html).toContain('<p class="md-figura">');
    expect(html).not.toContain('<figcaption>');
  });

  it('não reescreve URLs absolutas', () => {
    expect(urlImagem('https://exemplo.org/a.png')).toBe('https://exemplo.org/a.png');
    expect(urlImagem('data:image/png;base64,AAA')).toBe('data:image/png;base64,AAA');
  });

  it('mantém o restante do Markdown (títulos, listas e negrito)', () => {
    const html = renderizarProtocolo('# CRISE HIPERTENSIVA\n\n## INTRODUÇÃO\n\n- **Dose:** 10 mg\n');
    expect(html).toContain('<h1>CRISE HIPERTENSIVA</h1>');
    expect(html).toContain('<h2>INTRODUÇÃO</h2>');
    expect(html).toContain('<strong>Dose:</strong>');
  });
});
