// Normalización del texto contra la ofuscación deliberada, antes de enviarlo al revisor de
// lenguaje (P-0011). El revisor recibe el texto original y esta versión normalizada.
//
// Las sustituciones de caracteres vienen de una biblioteca existente (obscenity): los
// caracteres Unicode que imitan letras latinas y el leetspeak (`@` y `4` por a, `3` por e,
// `1` y `!` por i, `0` por o, `$` y `5` por s, etc.). La única regla propia quita los
// separadores intercalados entre caracteres sueltos (`m.i.e.r.d.a`), que la biblioteca solo
// resuelve borrando todo lo que no es letra, espacios incluidos.
import { resolveConfusablesTransformer, resolveLeetSpeakTransformer } from 'obscenity';

const confusable = resolveConfusablesTransformer().transform;
const leetspeak = resolveLeetSpeakTransformer().transform;

/** Un carácter que puede formar parte de una palabra ofuscada. */
const CARACTER = String.raw`[\p{L}\p{N}@$!|]`;

/**
 * Tres o más caracteres sueltos separados por un mismo tipo de separador (punto, guion,
 * guion bajo, asterisco, punto medio...), sin letras ni números pegados a los extremos.
 */
const INTERCALADOS = new RegExp(
  String.raw`(?<![\p{L}\p{N}])${CARACTER}(?:[.\-_*·•~+'’]${CARACTER}){2,}(?![\p{L}\p{N}])`,
  'gu',
);

/**
 * Palabra en la que se resuelve el leetspeak: letras, números, `@` y `$`, con `!` o `|` solo
 * entre ellos, para no convertir los signos de puntuación del final de una frase.
 */
const PALABRA = /[\p{L}\p{N}@$]+(?:[!|]+[\p{L}\p{N}@$]+)*/gu;

/** Resuelve el leetspeak en las palabras que tienen al menos una letra: "2026" queda igual. */
function resolverLeetspeak(palabra: string): string {
  if (!/\p{L}/u.test(palabra)) return palabra;
  return [...palabra]
    .map((caracter) => {
      const resuelto = leetspeak(caracter.codePointAt(0)!);
      return resuelto === undefined ? '' : String.fromCodePoint(resuelto);
    })
    .join('');
}

/** La versión normalizada del texto (P-0011, "Normalización previa"). */
export function normalizarParaElRevisor(texto: string): string {
  const sinImitaciones = [...texto]
    .map((caracter) => {
      const resuelto = confusable(caracter.codePointAt(0)!);
      return resuelto === undefined ? '' : String.fromCodePoint(resuelto);
    })
    .join('');
  return sinImitaciones
    .toLocaleLowerCase('es')
    .replace(INTERCALADOS, (secuencia) => secuencia.replace(/[.\-_*·•~+'’]/g, ''))
    .replace(PALABRA, resolverLeetspeak);
}
