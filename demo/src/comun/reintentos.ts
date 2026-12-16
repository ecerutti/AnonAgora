// Política de reintentos de las llamadas de servidor a servidor (P-0022): la usan el canal
// del protocolo de emisión y el revisor de lenguaje.

export interface PoliticaDeReintentos {
  /** Pausa antes de cada reintento. */
  pausasMs: readonly number[];
  /** Si es verdadero, al agotarse las pausas se sigue reintentando con la última. */
  repetirUltima?: boolean;
  /** Plazo total, contando el primer intento. */
  plazoTotalMs: number;
  /** Tiempo máximo de cada intento. */
  tiempoPorIntentoMs: number;
}

/** Valores por defecto de P-0022 (Decisiones 1 y 4): 3 reintentos, 500 ms / 1 s / 2 s, 10 s en total. */
export const REINTENTOS_POR_DEFECTO: PoliticaDeReintentos = {
  pausasMs: [500, 1000, 2000],
  plazoTotalMs: 10_000,
  tiempoPorIntentoMs: 3000,
};
