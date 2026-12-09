// Identificador de propuestas de la demo: Crockford Base32, 4 caracteres en mayúsculas,
// mostrado con prefijo `#` (`identificador_propuestas.md`).
import { randomInt } from 'node:crypto';

export const ALFABETO_CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const FORMATO = /^[0-9A-HJKMNP-TV-Z]{4}$/;

export function esIdentificadorValido(id: string): boolean {
  return FORMATO.test(id);
}

export function nuevoIdentificador(): string {
  let id = '';
  for (let i = 0; i < 4; i++) id += ALFABETO_CROCKFORD[randomInt(ALFABETO_CROCKFORD.length)];
  return id;
}

/**
 * Lee un identificador escrito por una persona: admite el `#`, minúsculas y los caracteres
 * que Crockford Base32 asimila (O → 0; I y L → 1). Devuelve null si no es válido.
 */
export function leerIdentificador(texto: string): string | null {
  const id = texto
    .trim()
    .replace(/^#/, '')
    .toUpperCase()
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
  return esIdentificadorValido(id) ? id : null;
}

export function mostrarIdentificador(id: string): string {
  return `#${id}`;
}
