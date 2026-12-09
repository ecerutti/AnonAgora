// Detalle de una propuesta (F-AP-06): sus datos del ranking y los de las propuestas vinculadas.
import type { FilaDelListado } from '../datos/propuestas';
import { clasificarFilas, ordenarFilas, type FilaDelRanking } from './listado';
import type { ParametrosDelRanking } from './parametros';

export interface DetalleDePropuesta {
  propuesta: FilaDelRanking;
  cuerpo: string;
  /** Propuestas que esta menciona (vínculos salientes), de mayor a menor relevancia. */
  menciona: FilaDelRanking[];
  /** Propuestas que mencionan a esta (vínculos entrantes), de mayor a menor relevancia. */
  laMencionan: FilaDelRanking[];
}

/**
 * La relevancia y las señales se calculan sobre todas las propuestas, igual que en el
 * listado, para que el detalle muestre los mismos valores. Devuelve null si no existe.
 */
export function armarDetalle(
  filas: readonly FilaDelListado[],
  ahora: Date,
  parametros: ParametrosDelRanking,
  id: string,
  cuerpo: string,
  vinculos: { menciona: readonly string[]; laMencionan: readonly string[] },
): DetalleDePropuesta | null {
  const porId = new Map(clasificarFilas(filas, ahora, parametros).map((f) => [f.id, f]));
  const propuesta = porId.get(id);
  if (!propuesta) return null;
  const buscar = (ids: readonly string[]) =>
    ordenarFilas(
      ids.map((v) => porId.get(v)).filter((f): f is FilaDelRanking => f !== undefined),
      'relevancia',
    );
  return { propuesta, cuerpo, menciona: buscar(vinculos.menciona), laMencionan: buscar(vinculos.laMencionan) };
}
