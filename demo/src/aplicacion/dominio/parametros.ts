// Parámetros de la aplicación con sus valores por defecto de producción, que la demo usa
// sin cambios (DP-0002). El operador los ajusta por configuración (P-0024).
import type { Categoria } from './revisor';

export interface ParametrosDelRanking {
  /** Gravedad del decaimiento temporal (P-0010). */
  G: number;
  /** Multiplicador de tendencia (P-0010). */
  MT: number;
  /** Multiplicador de emergente (P-0010). */
  ME: number;
  /** Ventana de tendencia, en horas (P-0010, P-0029). */
  ventanaTendenciaHoras: number;
  /** Ventana de emergente, en días (P-0010, P-0029). */
  ventanaEmergenteDias: number;
  /** Percentil de apoyos nuevos a partir del cual una propuesta está en tendencia (P-0029). */
  percentilTendencia: number;
  /** Apoyos nuevos de toda la plataforma por debajo de los cuales no hay señales (P-0029). */
  minimoActividadSenales: number;
}

export const PARAMETROS_DEL_RANKING: ParametrosDelRanking = {
  G: 1.0,
  MT: 2.0,
  ME: 1.5,
  ventanaTendenciaHoras: 48,
  ventanaEmergenteDias: 7,
  percentilTendencia: 90,
  minimoActividadSenales: 20,
};

export interface LimitesDePropuesta {
  /** Largo máximo del título (P-0018). */
  titulo: number;
  /** Largo máximo del cuerpo (P-0018). */
  cuerpo: number;
  /** Máximo de vínculos por propuesta (`vinculacion_de_propuestas.md`). */
  vinculos: number;
}

export const LIMITES_DE_PROPUESTA: LimitesDePropuesta = { titulo: 200, cuerpo: 20_000, vinculos: 10 };

/** Propuestas por página del listado (maqueta de referencia). */
export const PROPUESTAS_POR_PAGINA = 10;

/** Propuestas por identidad cada 365 días (P-0017); 0 es sin límite. */
export const CUPO_ANUAL = 2;

/**
 * Umbrales propios del revisor de lenguaje por categoría (P-0011, "Consecuencias"): con un
 * umbral, la categoría cuenta si su puntaje lo alcanza; sin umbral, cuenta la marca de la API.
 * La demo usa la marca de la API en todas.
 */
export const UMBRALES_DEL_REVISOR: Partial<Record<Categoria, number>> = {};
