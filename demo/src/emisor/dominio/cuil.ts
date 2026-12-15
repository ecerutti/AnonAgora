// CUIL ficticio de la simulación (DP-0002, `simulacion_autenticar.md`): lleva el prefijo 99,
// que no se asigna a personas reales. La demo rechaza cualquier otro, de modo que no se puede
// ingresar un CUIL real.
import { randomInt } from 'node:crypto';
import type { Azar } from './pseudonimos';

export const PREFIJO_FICTICIO = '99';
const PESOS = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];

function digitoVerificador(diez: string): number | undefined {
  const suma = [...diez].reduce((total, digito, i) => total + Number(digito) * PESOS[i]!, 0);
  const resto = 11 - (suma % 11);
  if (resto === 11) return 0;
  return resto === 10 ? undefined : resto;
}

/** Devuelve los once dígitos de un CUIL ficticio, o `undefined` si no lo es. */
export function leerCuilFicticio(texto: string): string | undefined {
  const digitos = texto.trim().replace(/[\s\-.]/g, '');
  return /^\d{11}$/.test(digitos) && digitos.startsWith(PREFIJO_FICTICIO) ? digitos : undefined;
}

/** "99-12345678-3". */
export function formatearCuil(digitos: string): string {
  return `${digitos.slice(0, 2)}-${digitos.slice(2, 10)}-${digitos.slice(10)}`;
}

/** Genera al azar un CUIL ficticio con su dígito verificador. */
export function generarCuilFicticio(azar: Azar = randomInt): string {
  for (;;) {
    const diez = PREFIJO_FICTICIO + String(azar(100_000_000)).padStart(8, '0');
    const verificador = digitoVerificador(diez);
    if (verificador !== undefined) return formatearCuil(`${diez}${verificador}`);
  }
}
