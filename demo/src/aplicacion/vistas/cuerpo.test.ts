import { describe, expect, it } from 'vitest';
import { renderizarCuerpo } from './cuerpo';

describe('cuerpo de una propuesta', () => {
  it('escapa el HTML del texto', () => {
    const html = renderizarCuerpo('Hola <script>alert(1)</script> <b onclick="x()">negrita</b>\n\n<iframe src="x"></iframe>');
    expect(html).not.toMatch(/<script|<b |<iframe/);
    expect(html).toContain('&lt;script&gt;');
  });

  it('no muestra imágenes ni enlaces activos (P-0018)', () => {
    for (const texto of [
      '![foto](https://e.example.org/a.png)',
      '[mirá esto](https://e.example.org/x)',
      '<https://e.example.org/x>',
      '[uno][r]\n\n[r]: https://e.example.org/r',
      '[peligro](javascript:alert(1))',
      'Escribí a alguien@example.org',
    ]) {
      const html = renderizarCuerpo(texto);
      expect(html, texto).not.toMatch(/<a[\s>]|<img|href=|src=/);
    }
  });

  it('muestra las direcciones como texto plano marcado, sin el punto final', () => {
    expect(renderizarCuerpo('Ver https://datos.example.org/aire.')).toBe(
      '<p>Ver <span class="url-plana">https://datos.example.org/aire</span>.</p>\n',
    );
    // La definición de una referencia queda visible como texto.
    expect(renderizarCuerpo('[r]: https://e.example.org/r')).toContain('https://e.example.org/r');
  });

  it('empieza los títulos del cuerpo en h2 y conserva listas, negritas y tachado', () => {
    const html = renderizarCuerpo('# Uno\n\n## Dos\n\n### Tres\n\n- **a**\n- ~~b~~\n\n1. c');
    expect(html).toContain('<h2>Uno</h2>');
    expect(html).toContain('<h2>Dos</h2>');
    expect(html).toContain('<h3>Tres</h3>');
    expect(html).not.toContain('<h1');
    expect(html).toContain('<strong>a</strong>');
    expect(html).toContain('<s>b</s>');
    expect(html).toContain('<ol>');
  });
});
