// Ranking de propuestas (P-0010) y señales temporales (P-0029). Funciones puras: reciben
// el momento actual y los conteos, y no consultan la base ni el reloj.
import { MS_POR_DIA, MS_POR_HORA } from '../../comun/reloj';
import type { ParametrosDelRanking } from './parametros';

export interface DatosDeRanking {
  id: string;
  fechaPublicacion: Date;
  /** Apoyos vigentes (P-0018, P-0029). */
  apoyos: number;
  /** Apoyos vigentes cuya hora cae dentro de la ventana de tendencia (P-0029). */
  apoyosEnVentana: number;
}

export interface Clasificacion {
  edadDias: number;
  /** apoyos / (edad_en_dias + 1): el ritmo de P-0029, sin el exponente G. */
  ritmo: number;
  tendencia: boolean;
  emergente: boolean;
  score: number;
  /** Score normalizado de 0 a 100 respecto del mayor del momento (P-0010). */
  relevancia: number;
}

export function edadEnDias(fechaPublicacion: Date, ahora: Date): number {
  return Math.max(0, (ahora.getTime() - fechaPublicacion.getTime()) / MS_POR_DIA);
}

/** Comienzo de la ventana de tendencia: un apoyo cuenta si su hora es igual o posterior. */
export function inicioDeVentanaDeTendencia(ahora: Date, p: ParametrosDelRanking): Date {
  return new Date(ahora.getTime() - p.ventanaTendenciaHoras * MS_POR_HORA);
}

/** Percentil por rango más cercano. Devuelve 0 si no hay valores. */
export function percentil(valores: readonly number[], p: number): number {
  if (valores.length === 0) return 0;
  const ordenados = [...valores].sort((a, b) => a - b);
  const rango = Math.max(1, Math.ceil((p / 100) * ordenados.length));
  return ordenados[rango - 1]!;
}

/**
 * Clasifica todas las propuestas a la vez: la tendencia (percentil), la emergencia
 * (promedio) y la relevancia (normalización al mayor score) dependen del conjunto.
 * Recibe solo las propuestas vigentes: los avisos de retiro no participan del ranking ni
 * de las señales (P-0033).
 */
export function clasificar(
  propuestas: readonly DatosDeRanking[],
  ahora: Date,
  p: ParametrosDelRanking,
): Map<string, Clasificacion> {
  const edades = propuestas.map((x) => edadEnDias(x.fechaPublicacion, ahora));
  const ritmos = propuestas.map((x, i) => x.apoyos / (edades[i]! + 1));

  const actividad = propuestas.reduce((suma, x) => suma + x.apoyosEnVentana, 0);
  const hayActividad = actividad >= p.minimoActividadSenales;
  const umbralTendencia = percentil(
    propuestas.map((x) => x.apoyosEnVentana),
    p.percentilTendencia,
  );
  const ritmoPromedio = ritmos.length ? ritmos.reduce((a, b) => a + b, 0) / ritmos.length : 0;

  const parciales = propuestas.map((x, i) => {
    const edadDias = edades[i]!;
    const ritmo = ritmos[i]!;
    const tendencia = hayActividad && x.apoyosEnVentana >= 1 && x.apoyosEnVentana >= umbralTendencia;
    const emergente = hayActividad && edadDias < p.ventanaEmergenteDias && ritmo > ritmoPromedio;
    const multiplicador = (tendencia ? p.MT : 1) * (emergente ? p.ME : 1);
    const score = (x.apoyos / Math.pow(edadDias + 1, p.G)) * multiplicador;
    return { id: x.id, edadDias, ritmo, tendencia, emergente, score };
  });

  const mayor = Math.max(0, ...parciales.map((x) => x.score));
  const resultado = new Map<string, Clasificacion>();
  for (const { id, ...x } of parciales) {
    resultado.set(id, { ...x, relevancia: mayor > 0 ? Math.round((x.score / mayor) * 100) : 0 });
  }
  return resultado;
}
