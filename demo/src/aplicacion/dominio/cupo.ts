// Cupo anual de propuestas (P-0017), registrado sin identidad (P-0030, Decisión 1). Cada
// publicación guarda una etiqueta calculada con la clave de cupo del ciudadano sobre el día y
// la posición de la publicación en ese día. Solo quien tiene la clave puede encontrar sus
// etiquetas, y la etiqueta no dice qué propuesta se publicó.
import { createHmac } from 'node:crypto';
import { sumarDias } from '../../comun/dias';

/** Días que un lugar queda ocupado desde el día de la publicación (P-0017). */
export const DIAS_DEL_CUPO = 365;

/** `HMAC-SHA-256(clave_de_cupo, "cupo-v1:" + día + ":" + posición)` (P-0030, Decisión 1). */
export function etiquetaDeCupo(claveDeCupo: Buffer, dia: string, posicion: number): Buffer {
  return createHmac('sha256', claveDeCupo).update(`cupo-v1:${dia}:${posicion}`, 'utf8').digest();
}

/** Los 365 días que terminan hoy, del más antiguo al más reciente. */
export function diasDeLaVentana(hoy: string): string[] {
  return Array.from({ length: DIAS_DEL_CUPO }, (_, i) => sumarDias(hoy, i - (DIAS_DEL_CUPO - 1)));
}

/** El primer día en que una etiqueta ya no cuenta: las de ese día o anteriores se purgan. */
export function ultimoDiaVencido(hoy: string): string {
  return sumarDias(hoy, -DIAS_DEL_CUPO);
}

export interface EstadoDelCupo {
  /** Propuestas cada 365 días; 0 es sin límite. */
  limite: number;
  /** Lugares disponibles, o null si no hay límite. */
  disponibles: number | null;
  /** Día en que se libera cada lugar ocupado, del más próximo al más lejano. */
  liberaciones: string[];
  /** Posición que va a tomar la próxima publicación de hoy. */
  posicionDeHoy: number;
}

/**
 * Estado del cupo a partir de los días de las publicaciones del último año (uno por
 * publicación, repetido si hubo varias el mismo día).
 */
export function estadoDelCupo(consumidos: readonly string[], hoy: string, limite: number): EstadoDelCupo {
  const ordenados = [...consumidos].sort();
  return {
    limite,
    disponibles: limite === 0 ? null : Math.max(0, limite - ordenados.length),
    liberaciones: ordenados.map((dia) => sumarDias(dia, DIAS_DEL_CUPO)),
    posicionDeHoy: ordenados.filter((dia) => dia === hoy).length,
  };
}

export const cupoAgotado = (estado: EstadoDelCupo): boolean => estado.disponibles === 0;
