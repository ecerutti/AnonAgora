// Consultas de la búsqueda y los filtros (F-AP-05, P-0019). Las de propuestas parten de las
// propuestas vigentes (P-0033); los avisos de retiro tienen su propia consulta y nunca se
// mezclan con ellas.
import { sql, type Kysely, type Transaction } from 'kysely';
import { etiquetaDeApoyo } from '../dominio/apoyos';
import type { TablasAplicacion } from '../esquema';
import { propuestasVigentes, type FilaDeRetiro } from './propuestas';

type Base = Kysely<TablasAplicacion> | Transaction<TablasAplicacion>;

/**
 * La consulta de texto: el texto se normaliza con la misma función que las propuestas
 * (migración `0005_busqueda`) y se interpreta como en un buscador web (comillas para una
 * frase exacta, un guion para excluir una palabra).
 */
const consultaDeTexto = (texto: string) => sql`websearch_to_tsquery('spanish', texto_de_busqueda(${texto}))`;

/**
 * Las propuestas vigentes que coinciden con el texto, con su coincidencia: más alta cuanto
 * más aparecen las palabras, y el título pesa más que el cuerpo (P-0019). Un texto hecho solo
 * de palabras vacías ("el", "de") no busca nada y no coincide con ninguna.
 */
export async function coincidenciasDeTexto(base: Base, texto: string): Promise<Map<string, number>> {
  const consulta = consultaDeTexto(texto);
  const filas = await propuestasVigentes(base)
    .where(sql<boolean>`p.busqueda @@ ${consulta}`)
    .select(['p.id', sql<number>`ts_rank(p.busqueda, ${consulta})`.as('coincidencia')])
    .execute();
  return new Map(filas.map((f) => [f.id, Number(f.coincidencia)]));
}

/**
 * Las propuestas vigentes que mencionan a todas las indicadas (P-0019). Una indicada puede
 * ser un aviso de retiro: sus vínculos entrantes se mantienen (P-0033, Decisión 3).
 */
export async function propuestasQueMencionan(base: Base, ids: readonly string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const filas = await propuestasVigentes(base)
    .innerJoin('vinculos as v', 'v.origen', 'p.id')
    .where('v.destino', 'in', [...ids])
    .groupBy('v.origen')
    .having(sql<number>`count(distinct v.destino)`, '=', ids.length)
    .select('v.origen')
    .execute();
  return new Set(filas.map((f) => f.origen));
}

/** Vínculos de cada propuesta: las que menciona más las que la mencionan. Sin vínculos, no figura. */
export async function cantidadDeVinculos(base: Base): Promise<Map<string, number>> {
  const filas = await base
    .selectFrom(
      base
        .selectFrom('vinculos')
        .select('origen as id')
        .unionAll(base.selectFrom('vinculos').select('destino as id'))
        .as('extremos'),
    )
    .select(['id', sql<number>`count(*)`.as('cantidad')])
    .groupBy('id')
    .execute();
  return new Map(filas.map((f) => [f.id, Number(f.cantidad)]));
}

const ETIQUETAS_POR_CONSULTA = 1000;

/**
 * De las propuestas indicadas, las que el ciudadano apoya. Sin la clave de apoyos de la sesión
 * no se puede saber (P-0029): se calcula la etiqueta de cada propuesta y se buscan las que
 * existen, como hace el detalle con una sola.
 */
export async function propuestasApoyadas(base: Base, claveDeApoyos: Buffer, ids: readonly string[]): Promise<Set<string>> {
  const apoyadas = new Set<string>();
  for (let i = 0; i < ids.length; i += ETIQUETAS_POR_CONSULTA) {
    const etiquetas = ids.slice(i, i + ETIQUETAS_POR_CONSULTA).map((id) => etiquetaDeApoyo(claveDeApoyos, id));
    const filas = await base.selectFrom('apoyos').select('propuesta_id').where('etiqueta', 'in', etiquetas).execute();
    for (const f of filas) apoyadas.add(f.propuesta_id);
  }
  return apoyadas;
}

/**
 * Los avisos de retiro que coinciden con el texto, si hay texto, del más reciente al más
 * antiguo. El texto de un aviso es el de su causal (P-0023).
 */
export async function retiradasQueCoinciden(base: Base, texto: string): Promise<FilaDeRetiro[]> {
  let consulta = base
    .selectFrom('propuestas')
    .select(['id', 'titulo', 'fecha_publicacion'])
    .where('retirada_por', 'is not', null);
  if (texto !== '') consulta = consulta.where(sql<boolean>`busqueda @@ ${consultaDeTexto(texto)}`);
  const filas = await consulta.orderBy('fecha_publicacion', 'desc').orderBy('id').execute();
  return filas.map((f) => ({ id: f.id, titulo: f.titulo, fechaRetiro: f.fecha_publicacion }));
}

/** Una propuesta para vincular desde el editor (H-12): vigente, con su título y sus apoyos. */
export interface PropuestaVinculable {
  id: string;
  titulo: string;
  apoyos: number;
}

/**
 * Propuestas vigentes para vincular (F-AP-08, H-12): la del número escrito, si existe y está
 * vigente, y las que coinciden con el texto, de mayor a menor coincidencia. Un aviso de retiro
 * no se puede vincular (P-0033).
 */
export async function buscarVinculables(
  base: Base,
  texto: string,
  numero: string | null,
  limite: number,
): Promise<PropuestaVinculable[]> {
  const consulta = consultaDeTexto(texto);
  const filas = await propuestasVigentes(base)
    .where((eb) => {
      const porTexto = eb(sql<boolean>`p.busqueda @@ ${consulta}`, '=', true);
      return numero === null ? porTexto : eb.or([porTexto, eb('p.id', '=', numero)]);
    })
    .select([
      'p.id',
      'p.titulo',
      sql<number>`(select count(*) from apoyos a where a.propuesta_id = p.id)`.as('apoyos'),
      sql<number>`case when p.id = ${numero ?? ''} then 1e9 else ts_rank(p.busqueda, ${consulta}) end`.as('orden'),
    ])
    .orderBy('orden', 'desc')
    .orderBy('p.id')
    .limit(limite)
    .execute();
  return filas.map((f) => ({ id: f.id, titulo: f.titulo, apoyos: Number(f.apoyos) }));
}
