// Detalle de una propuesta (F-AP-06) y aviso de retiro (P-0033): sus datos y los de las
// propuestas vinculadas.
import type { FilaDeRetiro, FilaDelListado } from '../datos/propuestas';
import { clasificarFilas, ordenarFilas, type FilaDelRanking } from './listado';
import type { ParametrosDelRanking } from './parametros';

/**
 * Una propuesta vinculada, tal como se lista en el detalle. Un vínculo puede llevar a un aviso
 * de retiro, que no tiene apoyos porque no participa (P-0033): ahí `apoyos` es null.
 */
export interface PropuestaVinculada {
  id: string;
  titulo: string;
  apoyos: number | null;
}

export interface DetalleDePropuesta {
  propuesta: FilaDelRanking;
  cuerpo: string;
  /** Propuestas que esta menciona (vínculos salientes): las vigentes por relevancia, después los avisos. */
  menciona: PropuestaVinculada[];
  /** Propuestas que mencionan a esta (vínculos entrantes), en el mismo orden. */
  laMencionan: PropuestaVinculada[];
}

/** Un aviso de retiro: no tiene datos de participación ni vínculos salientes (P-0023, P-0033). */
export interface AvisoDeRetiro {
  id: string;
  titulo: string;
  cuerpo: string;
  fechaRetiro: Date;
  laMencionan: PropuestaVinculada[];
}

type Vinculos = { menciona: readonly string[]; laMencionan: readonly string[] };

/** Resuelve los vínculos contra las propuestas vigentes y los avisos; ignora los que no están. */
function resolver(
  ids: readonly string[],
  vigentes: ReadonlyMap<string, FilaDelRanking>,
  retiradas: ReadonlyMap<string, FilaDeRetiro>,
): PropuestaVinculada[] {
  const propuestas = ordenarFilas(
    ids.map((id) => vigentes.get(id)).filter((f): f is FilaDelRanking => f !== undefined),
    'relevancia',
  ).map((f) => ({ id: f.id, titulo: f.titulo, apoyos: f.apoyos }));
  const avisos = ids
    .map((id) => retiradas.get(id))
    .filter((f): f is FilaDeRetiro => f !== undefined)
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((f) => ({ id: f.id, titulo: f.titulo, apoyos: null }));
  return [...propuestas, ...avisos];
}

/**
 * La relevancia y las señales se calculan sobre todas las propuestas vigentes, igual que en el
 * listado, para que el detalle muestre los mismos valores. Devuelve null si la propuesta no
 * está entre las vigentes.
 */
export function armarDetalle(
  filas: readonly FilaDelListado[],
  retiradas: readonly FilaDeRetiro[],
  ahora: Date,
  parametros: ParametrosDelRanking,
  id: string,
  cuerpo: string,
  vinculos: Vinculos,
): DetalleDePropuesta | null {
  const vigentes = new Map(clasificarFilas(filas, ahora, parametros).map((f) => [f.id, f]));
  const propuesta = vigentes.get(id);
  if (!propuesta) return null;
  const avisos = new Map(retiradas.map((f) => [f.id, f]));
  return {
    propuesta,
    cuerpo,
    menciona: resolver(vinculos.menciona, vigentes, avisos),
    laMencionan: resolver(vinculos.laMencionan, vigentes, avisos),
  };
}

/** El aviso de retiro con las propuestas que lo mencionan, que se mantienen (P-0023, Decisión 9). */
export function armarAviso(
  aviso: { id: string; titulo: string; cuerpo: string; fechaRetiro: Date },
  filas: readonly FilaDelListado[],
  retiradas: readonly FilaDeRetiro[],
  ahora: Date,
  parametros: ParametrosDelRanking,
  laMencionan: readonly string[],
): AvisoDeRetiro {
  const vigentes = new Map(clasificarFilas(filas, ahora, parametros).map((f) => [f.id, f]));
  const avisos = new Map(retiradas.map((f) => [f.id, f]));
  return { ...aviso, laMencionan: resolver(laMencionan, vigentes, avisos) };
}
