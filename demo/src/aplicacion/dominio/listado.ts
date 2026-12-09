// Listado de propuestas (F-AP-04): orden, paginación y datos de cada fila.
import type { FilaDelListado } from '../datos/propuestas';
import type { ParametrosDelRanking } from './parametros';
import { clasificar, type Clasificacion } from './ranking';

export type Orden = 'relevancia' | 'menor-relevancia' | 'apoyos' | 'menos-apoyos' | 'recientes' | 'antiguas';

/**
 * Criterios del selector de orden, en pares: cada uno con su inverso. La lista exacta es
 * decisión de UX (F-AP-04); el orden por defecto es la relevancia descendente (P-0010).
 */
export const ORDENES: Record<Orden, { etiqueta: string; bajada: string; descripcion: string }> = {
  relevancia: {
    etiqueta: 'Mayor relevancia',
    bajada: 'Ordenadas por relevancia: lo que está generando interés ahora.',
    descripcion: 'Propuestas de mayor a menor relevancia',
  },
  'menor-relevancia': {
    etiqueta: 'Menor relevancia',
    bajada: 'Ordenadas de menor a mayor relevancia.',
    descripcion: 'Propuestas de menor a mayor relevancia',
  },
  apoyos: {
    etiqueta: 'Más apoyos',
    bajada: 'Ordenadas de más a menos apoyos.',
    descripcion: 'Propuestas de más a menos apoyos',
  },
  'menos-apoyos': {
    etiqueta: 'Menos apoyos',
    bajada: 'Ordenadas de menos a más apoyos.',
    descripcion: 'Propuestas de menos a más apoyos',
  },
  recientes: {
    etiqueta: 'Más recientes',
    bajada: 'Las publicadas más recientemente primero.',
    descripcion: 'Propuestas de la más reciente a la más antigua',
  },
  antiguas: {
    etiqueta: 'Más antiguas',
    bajada: 'Las publicadas hace más tiempo primero.',
    descripcion: 'Propuestas de la más antigua a la más reciente',
  },
};

export function leerOrden(texto: string | undefined): Orden {
  return texto !== undefined && Object.hasOwn(ORDENES, texto) ? (texto as Orden) : 'relevancia';
}

export function leerPagina(texto: string | undefined): number {
  const n = Number(texto);
  return Number.isInteger(n) && n >= 1 ? n : 1;
}

export interface FilaDelRanking extends Clasificacion {
  id: string;
  titulo: string;
  apoyos: number;
  fechaPublicacion: Date;
}

export interface Listado {
  total: number;
  paginas: number;
  pagina: number;
  filas: FilaDelRanking[];
}

type Comparador = (a: FilaDelRanking, b: FilaDelRanking) => number;
const desempate: Comparador = (a, b) => a.id.localeCompare(b.id);
const porRelevancia: Comparador = (a, b) =>
  b.score - a.score || b.apoyos - a.apoyos || b.fechaPublicacion.getTime() - a.fechaPublicacion.getTime() || desempate(a, b);
const porApoyos: Comparador = (a, b) => b.apoyos - a.apoyos || b.score - a.score || desempate(a, b);
const porFecha: Comparador = (a, b) => b.fechaPublicacion.getTime() - a.fechaPublicacion.getTime() || desempate(a, b);
/** El orden inverso es exactamente el mismo listado dado vuelta, desempates incluidos. */
const inverso = (comparar: Comparador): Comparador => (a, b) => comparar(b, a);

const COMPARADORES: Record<Orden, Comparador> = {
  relevancia: porRelevancia,
  'menor-relevancia': inverso(porRelevancia),
  apoyos: porApoyos,
  'menos-apoyos': inverso(porApoyos),
  recientes: porFecha,
  antiguas: inverso(porFecha),
};

/** Calcula la relevancia y las señales de cada propuesta (P-0010), sin ordenarlas. */
export function clasificarFilas(
  filas: readonly FilaDelListado[],
  ahora: Date,
  parametros: ParametrosDelRanking,
): FilaDelRanking[] {
  const clasificacion = clasificar(
    filas.map((f) => ({
      id: f.id,
      fechaPublicacion: f.fecha_publicacion,
      apoyos: f.apoyos,
      apoyosEnVentana: f.apoyos_en_ventana,
    })),
    ahora,
    parametros,
  );
  return filas.map((f) => ({
    id: f.id,
    titulo: f.titulo,
    apoyos: f.apoyos,
    fechaPublicacion: f.fecha_publicacion,
    ...clasificacion.get(f.id)!,
  }));
}

export function ordenarFilas(filas: readonly FilaDelRanking[], orden: Orden): FilaDelRanking[] {
  return [...filas].sort(COMPARADORES[orden]);
}

export function armarListado(
  filas: readonly FilaDelListado[],
  ahora: Date,
  parametros: ParametrosDelRanking,
  orden: Orden,
  pagina: number,
  porPagina: number,
): Listado {
  const ordenadas = ordenarFilas(clasificarFilas(filas, ahora, parametros), orden);
  const paginas = Math.max(1, Math.ceil(ordenadas.length / porPagina));
  return {
    total: ordenadas.length,
    paginas,
    pagina,
    filas: ordenadas.slice((pagina - 1) * porPagina, pagina * porPagina),
  };
}
