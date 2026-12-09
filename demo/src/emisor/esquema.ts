// Tablas del esquema del emisor. El emisor no conoce ninguna tabla de la aplicación destino.
import type { ColumnType } from 'kysely';

export const ESQUEMA_EMISOR = 'emisor';

/**
 * Registro del emisor (P-0015, P-0031): solo `{anon_seed, fecha_emision}`. Las filas se
 * guardan por lotes de emisión, y `fecha_emision` es el día de apertura del lote.
 */
export interface TablaEmisiones {
  anon_seed: Buffer;
  fecha_emision: ColumnType<string, string, never>;
}

export interface TablasEmisor {
  emisiones: TablaEmisiones;
}
