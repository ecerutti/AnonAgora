import { describe, expect, it } from 'vitest';
import { contarCaracteres, contarPalabras, esHashDeFrase, hashDeLaFrase, minimoIncumplido, normalizarFrase } from './frase';

// Vectores de prueba de `protocolo_frase_secreta.md`: toda implementación debe reproducirlos.
const VECTORES = [
  ['El Año pasado fuimos a Mar del Plata', 'el año pasado fuimos a mar del plata', 8, 36, 'aa22c4566651186e83a1bce4f54b76cdf844ce8d766cd38eb81893e0cab9ead3'],
  ['  el año, pasado... FUIMOS a mar-del-plata!! ', 'el año pasado fuimos a mar del plata', 8, 36, 'aa22c4566651186e83a1bce4f54b76cdf844ce8d766cd38eb81893e0cab9ead3'],
  ['Mi pingüino Ñandú come 3 manzanas 🍎', 'mi pinguino ñandu come 3 manzanas', 6, 33, '8c823a8bb07954d9e75110f144f1dac8071e0478dfa8132954cfd434934b7210'],
  ['mi PINGUINO ñandu come 3 manzanas', 'mi pinguino ñandu come 3 manzanas', 6, 33, '8c823a8bb07954d9e75110f144f1dac8071e0478dfa8132954cfd434934b7210'],
] as const;

describe('protocolo de la frase secreta, versión 1', () => {
  it.each(VECTORES)('reproduce el vector de %j', async (frase, normalizada, palabras, caracteres, hash) => {
    expect(normalizarFrase(frase)).toBe(normalizada);
    expect(contarPalabras(normalizada)).toBe(palabras);
    expect(contarCaracteres(normalizada)).toBe(caracteres);
    expect(await hashDeLaFrase(frase)).toBe(hash);
  });

  it('conserva la ñ y la distingue de la n', () => {
    expect(normalizarFrase('AÑO')).toBe('año');
    expect(normalizarFrase('año')).toBe('año');
    expect(normalizarFrase('año')).not.toBe(normalizarFrase('ano'));
  });

  it('ignora acentos, diéresis, puntuación, símbolos y espacios de más', () => {
    expect(normalizarFrase('¡Canción—del  PINGÜINO\t(2024)!')).toBe('cancion del pinguino 2024');
    expect(normalizarFrase('ﬁesta ＡＢＣ')).toBe('fiesta abc');
    expect(normalizarFrase('  \n ')).toBe('');
  });

  it('cuenta los caracteres por punto de código, no por unidad UTF-16', () => {
    expect(contarCaracteres('𝒜𝒜 ñ')).toBe(4);
    expect(contarPalabras('')).toBe(0);
  });

  it('evalúa los mínimos sobre la forma normalizada', () => {
    const minimos = { palabras: 4, caracteres: 20 };
    expect(minimoIncumplido(normalizarFrase('tres palabras largas'), minimos)).toBe('palabras');
    expect(minimoIncumplido(normalizarFrase('a b c d'), minimos)).toBe('caracteres');
    expect(minimoIncumplido(normalizarFrase('!!! ... --- ???'), minimos)).toBe('palabras');
    expect(minimoIncumplido(normalizarFrase('El Año pasado fuimos a Mar del Plata'), minimos)).toBeUndefined();
  });

  it('reconoce la forma del hash que envía el navegador', () => {
    expect(esHashDeFrase('aa22c4566651186e83a1bce4f54b76cdf844ce8d766cd38eb81893e0cab9ead3')).toBe(true);
    for (const valor of ['AA22C4566651186E83A1BCE4F54B76CDF844CE8D766CD38EB81893E0CAB9EAD3', 'aa22', '', undefined, 42]) {
      expect(esHashDeFrase(valor)).toBe(false);
    }
  });
});
