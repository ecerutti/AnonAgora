// Búsqueda y filtros (F-AP-05, P-0019): los criterios que llegan en la dirección, sus errores,
// y el filtrado y el orden de las propuestas del ranking. La relevancia y las señales se
// calculan siempre sobre todas las propuestas vigentes (P-0010, P-0033): filtrar no cambia la
// relevancia de ninguna propuesta, solo cuáles se muestran.
import { diaEn } from '../../comun/dias';
import { leerIdentificador } from './identificadores';
import { ORDENES, ordenarFilas, type FilaDelRanking, type Orden } from './listado';

/** Filtro de apoyos propios (P-0019): todas, las que el ciudadano apoya o las que no. */
export type MisApoyos = 'todas' | 'si' | 'no';

export interface Rango {
  desde: number | null;
  hasta: number | null;
}

export interface RangoDeFechas {
  /** Días `AAAA-MM-DD` en la zona horaria del despliegue, incluidos los dos extremos. */
  desde: string | null;
  hasta: string | null;
}

export interface Criterios {
  /** Lo que se escribió en el buscador, sin espacios en los extremos. */
  texto: string;
  tendencia: boolean;
  emergente: boolean;
  misApoyos: MisApoyos;
  apoyos: Rango;
  fechas: RangoDeFechas;
  /** Números de las propuestas que tienen que mencionar, todas a la vez (P-0019). */
  menciona: string[];
  /** Vínculos de cada propuesta: las que menciona más las que la mencionan. */
  vinculos: Rango;
  /** Solo los avisos de retiro, en lugar de las propuestas (P-0033). */
  retiradas: boolean;
}

export const SIN_CRITERIOS: Criterios = {
  texto: '',
  tendencia: false,
  emergente: false,
  misApoyos: 'todas',
  apoyos: { desde: null, hasta: null },
  fechas: { desde: null, hasta: null },
  menciona: [],
  vinculos: { desde: null, hasta: null },
  retiradas: false,
};

/** Errores de los criterios, por campo; el criterio con error no se aplica. */
export interface ErroresDeCriterios {
  apoyos?: string;
  fechas?: string;
  menciona?: string;
  vinculos?: string;
}

/** Lo que se escribió en cada campo con error, para devolverlo al formulario tal cual. */
export type TextosDeCriterios = Partial<Record<CampoDeLaConsulta, string>>;

export type CampoDeLaConsulta =
  | 'q'
  | 'tendencia'
  | 'emergente'
  | 'mis'
  | 'apoyos_desde'
  | 'apoyos_hasta'
  | 'fecha_desde'
  | 'fecha_hasta'
  | 'menciona'
  | 'vinculos_desde'
  | 'vinculos_hasta'
  | 'retiradas';

export const LARGO_MAXIMO_DEL_TEXTO = 200;
const MAXIMO_DE_MENCIONADAS = 10;
const ENTERO = /^\d{1,6}$/;
const DIA = /^\d{4}-\d{2}-\d{2}$/;

function diaValido(texto: string): boolean {
  if (!DIA.test(texto)) return false;
  const fecha = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === texto;
}

function leerRango(desde: string, hasta: string, error: string): { rango: Rango; error?: string } {
  const valor = (t: string) => (t === '' ? null : ENTERO.test(t) ? Number(t) : undefined);
  const d = valor(desde);
  const h = valor(hasta);
  if (d === undefined || h === undefined) return { rango: { desde: null, hasta: null }, error };
  if (d !== null && h !== null && d > h) {
    return { rango: { desde: null, hasta: null }, error: 'El valor de “desde” no puede ser mayor que el de “hasta”.' };
  }
  return { rango: { desde: d, hasta: h } };
}

/**
 * Lee los criterios de la dirección. Un campo vacío no filtra. Un campo con un valor que no
 * se entiende tampoco filtra, y devuelve su error para mostrarlo junto al campo.
 */
export function leerCriterios(consulta: (campo: CampoDeLaConsulta) => string | undefined): {
  criterios: Criterios;
  errores: ErroresDeCriterios;
  textos: TextosDeCriterios;
} {
  const campo = (nombre: CampoDeLaConsulta) => (consulta(nombre) ?? '').trim();
  const marcado = (nombre: CampoDeLaConsulta) => campo(nombre) !== '';
  const errores: ErroresDeCriterios = {};
  const textos: TextosDeCriterios = {};

  const mis = campo('mis');
  const apoyos = leerRango(campo('apoyos_desde'), campo('apoyos_hasta'), 'Escribí cantidades de apoyos sin puntos ni comas.');
  if (apoyos.error) errores.apoyos = apoyos.error;
  const vinculos = leerRango(campo('vinculos_desde'), campo('vinculos_hasta'), 'Escribí cantidades de vínculos sin puntos ni comas.');
  if (vinculos.error) errores.vinculos = vinculos.error;

  let fechas: RangoDeFechas = { desde: campo('fecha_desde') || null, hasta: campo('fecha_hasta') || null };
  if ((fechas.desde !== null && !diaValido(fechas.desde)) || (fechas.hasta !== null && !diaValido(fechas.hasta))) {
    errores.fechas = 'Elegí fechas válidas.';
    fechas = { desde: null, hasta: null };
  } else if (fechas.desde !== null && fechas.hasta !== null && fechas.desde > fechas.hasta) {
    errores.fechas = 'La fecha “desde” no puede ser posterior a la fecha “hasta”.';
    fechas = { desde: null, hasta: null };
  }

  const menciona: string[] = [];
  const invalidos: string[] = [];
  for (const parte of campo('menciona').split(/[\s,;]+/).filter(Boolean)) {
    const id = leerIdentificador(parte);
    if (id === null) invalidos.push(parte);
    else if (!menciona.includes(id)) menciona.push(id);
  }
  if (invalidos.length) {
    // Como en el editor (`textos_para_el_ciudadano.md`, "Errores de los campos").
    const citados = invalidos.map((t) => `“${t}”`);
    const lista = citados.length === 1 ? citados[0] : `${citados.slice(0, -1).join(', ')} y ${citados.at(-1)}`;
    errores.menciona = `${lista} ${invalidos.length === 1 ? 'no es un número' : 'no son números'} de propuesta. Los números tienen cuatro caracteres, como #8KF2.`;
  } else if (menciona.length > MAXIMO_DE_MENCIONADAS) {
    errores.menciona = `Indicá hasta ${MAXIMO_DE_MENCIONADAS} propuestas.`;
  }
  if (errores.menciona) menciona.length = 0;

  for (const [error, campos] of [
    [errores.apoyos, ['apoyos_desde', 'apoyos_hasta']],
    [errores.vinculos, ['vinculos_desde', 'vinculos_hasta']],
    [errores.fechas, ['fecha_desde', 'fecha_hasta']],
    [errores.menciona, ['menciona']],
  ] as const) {
    if (error) for (const c of campos) textos[c] = campo(c).slice(0, 200);
  }

  return {
    criterios: {
      texto: campo('q').slice(0, LARGO_MAXIMO_DEL_TEXTO),
      tendencia: marcado('tendencia'),
      emergente: marcado('emergente'),
      misApoyos: mis === 'si' || mis === 'no' ? mis : 'todas',
      apoyos: apoyos.rango,
      fechas,
      menciona,
      vinculos: vinculos.rango,
      retiradas: marcado('retiradas'),
    },
    errores,
    textos,
  };
}

const hayRango = (r: Rango | RangoDeFechas) => r.desde !== null || r.hasta !== null;

/** Filtros de participación: no se aplican a los avisos de retiro, que no participan (P-0033). */
export function filtrosDeParticipacion(c: Criterios): number {
  return (
    Number(c.tendencia) +
    Number(c.emergente) +
    Number(c.misApoyos !== 'todas') +
    Number(hayRango(c.apoyos)) +
    Number(c.menciona.length > 0) +
    Number(hayRango(c.vinculos))
  );
}

/** Cantidad de filtros activos, sin contar el texto. */
export function filtrosActivos(c: Criterios): number {
  return filtrosDeParticipacion(c) + Number(hayRango(c.fechas)) + Number(c.retiradas);
}

export function hayCriterios(c: Criterios): boolean {
  return c.texto !== '' || filtrosActivos(c) > 0;
}

/**
 * El número de propuesta que se buscó, si lo que se escribió es un número (con o sin `#`).
 * La búsqueda por número lleva a la propuesta o a su aviso de retiro (P-0033).
 */
export function numeroBuscado(c: Criterios): string | null {
  return /^\S+$/.test(c.texto) ? leerIdentificador(c.texto) : null;
}

/** Orden de los resultados: los del listado y, con texto, la coincidencia con lo buscado. */
export type OrdenDeBusqueda = Orden | 'coincidencia';

export const ORDEN_POR_COINCIDENCIA = {
  etiqueta: 'Mejor coincidencia',
  bajada: 'Ordenadas por coincidencia con lo que buscaste.',
  descripcion: 'Propuestas de mayor a menor coincidencia con lo buscado',
};

export function datosDelOrden(orden: OrdenDeBusqueda) {
  return orden === 'coincidencia' ? ORDEN_POR_COINCIDENCIA : ORDENES[orden];
}

/** Con texto, el orden por defecto es la coincidencia (F-AP-05, paso 3); sin texto, no existe. */
export function leerOrdenDeBusqueda(texto: string | undefined, c: Criterios): OrdenDeBusqueda {
  const conTexto = c.texto !== '' && !c.retiradas;
  if (texto === undefined || texto === '') return conTexto ? 'coincidencia' : 'relevancia';
  if (texto === 'coincidencia') return conTexto ? 'coincidencia' : 'relevancia';
  return Object.hasOwn(ORDENES, texto) ? (texto as Orden) : conTexto ? 'coincidencia' : 'relevancia';
}

const ordenPorDefecto = (c: Criterios): OrdenDeBusqueda => (c.texto !== '' && !c.retiradas ? 'coincidencia' : 'relevancia');

/**
 * La dirección del listado con estos criterios, orden y página. Es la forma canónica: solo
 * lleva los criterios activos, en un orden fijo.
 */
export function direccionDelListado(c: Criterios, orden: OrdenDeBusqueda, pagina = 1): string {
  const p = new URLSearchParams();
  if (c.texto) p.set('q', c.texto);
  if (c.tendencia) p.set('tendencia', 'si');
  if (c.emergente) p.set('emergente', 'si');
  if (c.misApoyos !== 'todas') p.set('mis', c.misApoyos);
  if (c.apoyos.desde !== null) p.set('apoyos_desde', String(c.apoyos.desde));
  if (c.apoyos.hasta !== null) p.set('apoyos_hasta', String(c.apoyos.hasta));
  if (c.fechas.desde !== null) p.set('fecha_desde', c.fechas.desde);
  if (c.fechas.hasta !== null) p.set('fecha_hasta', c.fechas.hasta);
  if (c.menciona.length) p.set('menciona', c.menciona.join(' '));
  if (c.vinculos.desde !== null) p.set('vinculos_desde', String(c.vinculos.desde));
  if (c.vinculos.hasta !== null) p.set('vinculos_hasta', String(c.vinculos.hasta));
  if (c.retiradas) p.set('retiradas', 'si');
  if (orden !== ordenPorDefecto(c)) p.set('orden', orden);
  if (pagina > 1) p.set('pagina', String(pagina));
  const consulta = p.toString();
  return consulta ? `/?${consulta}` : '/';
}

/** Datos que vienen de la base para los criterios activos; cada uno, solo si su criterio está activo. */
export interface DatosDeLaBusqueda {
  /** Coincidencia de cada propuesta que coincide con el texto. */
  coincidencias?: ReadonlyMap<string, number>;
  /** Propuestas que mencionan a todas las indicadas. */
  mencionan?: ReadonlySet<string>;
  /** Vínculos de cada propuesta (las que menciona más las que la mencionan); sin vínculos, no figura. */
  vinculos?: ReadonlyMap<string, number>;
  /** Propuestas que el ciudadano apoya, calculadas con la clave de su sesión (P-0029). */
  apoyadas?: ReadonlySet<string>;
}

const enRango = (n: number, r: Rango) => (r.desde === null || n >= r.desde) && (r.hasta === null || n <= r.hasta);

/**
 * Las filas del ranking que cumplen todos los criterios (P-0019: combinados con AND),
 * ordenadas. El filtro de apoyos propios solo se aplica si llegan las propuestas apoyadas,
 * es decir, con sesión.
 */
export function filtrarYOrdenar(
  filas: readonly FilaDelRanking[],
  c: Criterios,
  datos: DatosDeLaBusqueda,
  orden: OrdenDeBusqueda,
  zonaHoraria: string,
): FilaDelRanking[] {
  const elegidas = filas.filter((f) => {
    if (datos.coincidencias && !datos.coincidencias.has(f.id)) return false;
    if (c.tendencia && !f.tendencia) return false;
    if (c.emergente && !f.emergente) return false;
    if (!enRango(f.apoyos, c.apoyos)) return false;
    if (c.fechas.desde !== null || c.fechas.hasta !== null) {
      const dia = diaEn(zonaHoraria, f.fechaPublicacion);
      if (c.fechas.desde !== null && dia < c.fechas.desde) return false;
      if (c.fechas.hasta !== null && dia > c.fechas.hasta) return false;
    }
    if (datos.mencionan && !datos.mencionan.has(f.id)) return false;
    if (datos.vinculos && !enRango(datos.vinculos.get(f.id) ?? 0, c.vinculos)) return false;
    if (datos.apoyadas && c.misApoyos !== 'todas' && datos.apoyadas.has(f.id) !== (c.misApoyos === 'si')) return false;
    return true;
  });
  if (orden !== 'coincidencia' || !datos.coincidencias) return ordenarFilas(elegidas, orden === 'coincidencia' ? 'relevancia' : orden);
  const coincidencia = datos.coincidencias;
  // A igual coincidencia, el orden por relevancia del listado.
  const porRelevancia = new Map(ordenarFilas(elegidas, 'relevancia').map((f, i) => [f.id, i]));
  return [...elegidas].sort(
    (a, b) => coincidencia.get(b.id)! - coincidencia.get(a.id)! || porRelevancia.get(a.id)! - porRelevancia.get(b.id)!,
  );
}

/** Una página de resultados. */
export function paginar<T>(filas: readonly T[], pagina: number, porPagina: number) {
  return {
    total: filas.length,
    paginas: Math.max(1, Math.ceil(filas.length / porPagina)),
    pagina,
    filas: filas.slice((pagina - 1) * porPagina, pagina * porPagina),
  };
}
