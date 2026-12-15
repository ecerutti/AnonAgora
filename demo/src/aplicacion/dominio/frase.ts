// Protocolo de la frase secreta, versión 1 (`protocolo_frase_secreta.md`, P-0008, P-0009): la
// normalización y el hash que el navegador aplica antes de enviar la frase. El servidor nunca
// ve la frase: recibe solo el hash. Este módulo no depende de Node, porque también corre en
// el navegador.

/** Forma normalizada de la frase tal como la escribió el ciudadano. */
export function normalizarFrase(frase: string): string {
  return (
    frase
      .toLowerCase()
      .normalize('NFKD')
      // Se quitan las marcas diacríticas, salvo la virgulilla que sigue a una "n": la ñ es una letra.
      .replace(/(ñ)|\p{M}/gu, (_marca, enie?: string) => enie ?? '')
      .normalize('NFC')
      .replace(/[^\p{L}\p{N}]/gu, ' ')
      .trim()
      .replace(/ +/g, ' ')
  );
}

export interface MinimosDeLaFrase {
  palabras: number;
  caracteres: number;
}

export const contarPalabras = (normalizada: string): number => (normalizada === '' ? 0 : normalizada.split(' ').length);
/** Puntos de código Unicode, incluidos los espacios. */
export const contarCaracteres = (normalizada: string): number => [...normalizada].length;

/** Qué mínimo no cumple la forma normalizada, o `undefined` si cumple los dos. */
export function minimoIncumplido(normalizada: string, minimos: MinimosDeLaFrase): 'palabras' | 'caracteres' | undefined {
  if (contarPalabras(normalizada) < minimos.palabras) return 'palabras';
  if (contarCaracteres(normalizada) < minimos.caracteres) return 'caracteres';
  return undefined;
}

/** `hex(SHA-256(UTF-8("frase-v1:" + forma_normalizada)))`: lo único que se envía al servidor. */
export async function hashDeLaFrase(frase: string): Promise<string> {
  const entrada = new TextEncoder().encode(`frase-v1:${normalizarFrase(frase)}`);
  const resumen = new Uint8Array(await crypto.subtle.digest('SHA-256', entrada));
  return Array.from(resumen, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Forma del hash que envía el navegador: 64 dígitos hexadecimales en minúsculas. */
export const esHashDeFrase = (valor: unknown): valor is string => typeof valor === 'string' && /^[0-9a-f]{64}$/.test(valor);
