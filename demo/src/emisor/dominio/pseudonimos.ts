// Generación del pseudónimo (P-0002, P-0025; `design/capa_de_identidad/identity_wordlists.md`):
// animal + color o adjetivo + número de 1 a 999, y una letra de sufijo cuando el espacio sin
// letra está saturado.
import { randomInt } from 'node:crypto';
import { ADJETIVOS, ANIMALES, COLORES } from './listas_de_palabras';

/** Letras admitidas como sufijo: sin las que se confunden con dígitos y sin la Ñ. */
export const LETRAS_DE_SUFIJO = 'ACDEFGHJKLMNPQRTUVWXY';
export const NUMERO_MAXIMO = 999;

/** Devuelve un entero al azar en `[0, tope)`. */
export type Azar = (tope: number) => number;

const SEGUNDAS_PALABRAS: readonly string[] = [...COLORES, ...ADJETIVOS];

export function generarPseudonimo(conLetra: boolean, azar: Azar = randomInt): string {
  const animal = ANIMALES[azar(ANIMALES.length)]!;
  const segunda = SEGUNDAS_PALABRAS[azar(SEGUNDAS_PALABRAS.length)]!;
  const numero = azar(NUMERO_MAXIMO) + 1;
  const letra = conLetra ? LETRAS_DE_SUFIJO[azar(LETRAS_DE_SUFIJO.length)]! : '';
  return `${animal} ${segunda} ${numero}${letra}`;
}

/** No se consiguió un pseudónimo libre: el espacio está prácticamente agotado. */
export class SinPseudonimosLibres extends Error {
  constructor() {
    super('No se encontró un pseudónimo libre');
    this.name = 'SinPseudonimosLibres';
  }
}

export interface OpcionesDeBusqueda {
  /** Consulta-con-reserva en la aplicación destino (P-0025). */
  reservar: (pseudonimo: string) => Promise<'libre' | 'ocupado'>;
  /** Intentos ocupados consecutivos sin letra tras los cuales se agrega el sufijo. */
  umbralDeSufijo: number;
  /** Intentos con sufijo antes de desistir. */
  intentosConSufijo?: number;
  azar?: Azar;
}

/**
 * Genera candidatos hasta que la aplicación destino reserva uno. El sufijo de letra se activa
 * solo: si `umbralDeSufijo` candidatos seguidos sin letra están ocupados, los siguientes
 * llevan letra (P-0025, Decisión 3). El emisor no guarda ningún estado de agotamiento.
 */
export async function buscarPseudonimoLibre(opciones: OpcionesDeBusqueda): Promise<string> {
  const intentos = opciones.umbralDeSufijo + (opciones.intentosConSufijo ?? 20);
  for (let intento = 0; intento < intentos; intento++) {
    const candidato = generarPseudonimo(intento >= opciones.umbralDeSufijo, opciones.azar);
    if ((await opciones.reservar(candidato)) === 'libre') return candidato;
  }
  throw new SinPseudonimosLibres();
}
