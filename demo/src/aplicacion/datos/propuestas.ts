// Operaciones sobre propuestas, vínculos y apoyos, con las reglas de la aplicación.
// Las usa tanto el uso real como el seed (DI-0003, Decisión 3), que solo cambia el reloj.
import { sql, type Kysely, type Transaction } from 'kysely';
import { diaEn } from '../../comun/dias';
import type { Reloj } from '../../comun/reloj';
import { etiquetaDeApoyo, horaDeApoyo } from '../dominio/apoyos';
import { buscarCausal, tituloDeRetiro } from '../dominio/causales';
import type { ClavesDeSesion } from '../dominio/credencial';
import { cupoAgotado, estadoDelCupo, etiquetaDeCupo } from '../dominio/cupo';
import { esIdentificadorValido, nuevoIdentificador } from '../dominio/identificadores';
import type { LimitesDePropuesta } from '../dominio/parametros';
import type { TablasAplicacion } from '../esquema';
import { diasConsumidos } from './cupo';

type Base = Kysely<TablasAplicacion> | Transaction<TablasAplicacion>;

export type MotivoDeRechazo =
  | 'identificador_invalido'
  | 'identificador_en_uso'
  | 'titulo_vacio'
  | 'titulo_largo'
  | 'cuerpo_vacio'
  | 'cuerpo_largo'
  | 'demasiados_vinculos'
  | 'vinculo_repetido'
  | 'vinculo_inexistente'
  | 'vinculo_retirado'
  | 'propuesta_inexistente'
  | 'propuesta_retirada'
  | 'causal_inexistente'
  | 'apoyo_repetido'
  | 'cupo_agotado';

export class RechazoDePropuesta extends Error {
  /** Las propuestas vinculadas que causaron el rechazo, si fue por un vínculo. */
  readonly ids: readonly string[];
  constructor(readonly motivo: MotivoDeRechazo, ids: readonly string[] = []) {
    super(ids.length ? `${motivo}: ${ids.join(', ')}` : motivo);
    this.name = 'RechazoDePropuesta';
    this.ids = ids;
  }
}

export interface PropuestaNueva {
  id: string;
  titulo: string;
  cuerpo: string;
  /** Identificadores de las propuestas que vincula. */
  vinculos: string[];
}

/** Controles que no necesitan la base. Devuelve título y cuerpo sin espacios en los extremos. */
function validar(limites: LimitesDePropuesta, nueva: Omit<PropuestaNueva, 'id'>): { titulo: string; cuerpo: string } {
  const titulo = nueva.titulo.trim();
  const cuerpo = nueva.cuerpo.trim();
  if (!titulo) throw new RechazoDePropuesta('titulo_vacio');
  if ([...titulo].length > limites.titulo) throw new RechazoDePropuesta('titulo_largo');
  if (!cuerpo) throw new RechazoDePropuesta('cuerpo_vacio');
  if ([...cuerpo].length > limites.cuerpo) throw new RechazoDePropuesta('cuerpo_largo');
  if (nueva.vinculos.length > limites.vinculos) throw new RechazoDePropuesta('demasiados_vinculos');
  if (new Set(nueva.vinculos).size !== nueva.vinculos.length) throw new RechazoDePropuesta('vinculo_repetido');
  return { titulo, cuerpo };
}

/**
 * Guarda la propuesta y sus vínculos dentro de la transacción. Los vínculos solo pueden
 * apuntar a propuestas vigentes que ya existían en ese momento (P-0033), y quedan fijos
 * (P-0023). El bloqueo compartido de las propuestas vinculadas hace esperar a la publicación
 * si un retiro de alguna está en curso, y la rechaza después.
 */
async function guardar(t: Transaction<TablasAplicacion>, ahora: Date, nueva: PropuestaNueva): Promise<void> {
  const existente = await t.selectFrom('propuestas').select('id').where('id', '=', nueva.id).executeTakeFirst();
  if (existente) throw new RechazoDePropuesta('identificador_en_uso');

  if (nueva.vinculos.length) {
    const destinos = await t
      .selectFrom('propuestas')
      .select(['id', 'retirada_por'])
      .where('id', 'in', nueva.vinculos)
      .where('fecha_publicacion', '<=', ahora)
      .forShare()
      .execute();
    const encontrados = new Set(destinos.map((d) => d.id));
    const inexistentes = nueva.vinculos.filter((id) => !encontrados.has(id));
    if (inexistentes.length) throw new RechazoDePropuesta('vinculo_inexistente', inexistentes);
    const retirados = destinos.filter((d) => d.retirada_por !== null).map((d) => d.id);
    if (retirados.length) throw new RechazoDePropuesta('vinculo_retirado', retirados);
  }

  await t
    .insertInto('propuestas')
    .values({ id: nueva.id, titulo: nueva.titulo, cuerpo: nueva.cuerpo, fecha_publicacion: ahora, retirada_por: null })
    .execute();
  if (nueva.vinculos.length) {
    await t
      .insertInto('vinculos')
      .values(nueva.vinculos.map((destino) => ({ origen: nueva.id, destino })))
      .execute();
  }
}

/**
 * Publica una propuesta con sus vínculos, fechada en el momento del reloj. No invoca al
 * revisor de lenguaje, no descuenta cupo ni registra el apoyo del autor: es la operación del
 * seed, que da los apoyos con apoyantes ficticios (DI-0003).
 */
export async function publicar(
  base: Kysely<TablasAplicacion>,
  reloj: Reloj,
  limites: LimitesDePropuesta,
  nueva: PropuestaNueva,
): Promise<void> {
  if (!esIdentificadorValido(nueva.id)) throw new RechazoDePropuesta('identificador_invalido');
  const { titulo, cuerpo } = validar(limites, nueva);
  const ahora = reloj.ahora();
  await base.transaction().execute((t) => guardar(t, ahora, { ...nueva, titulo, cuerpo }));
}

/** Intentos ante un choque con otra publicación: número ya tomado o posición del cupo ya tomada. */
const INTENTOS_DE_PUBLICACION = 5;

/** El error de PostgreSQL por una clave única repetida, con el nombre de la restricción. */
function restriccionRepetida(error: unknown): string | undefined {
  const e = error as { code?: unknown; constraint?: unknown };
  return e?.code === '23505' && typeof e.constraint === 'string' ? e.constraint : undefined;
}

export interface CupoDeLaPublicacion {
  /** Propuestas cada 365 días; 0 es sin límite. */
  limite: number;
  zonaHoraria: string;
}

/**
 * Publicación de un ciudadano (F-AP-08, paso 6), ya aprobada por el revisor de lenguaje. En
 * una única transacción guarda la propuesta con sus vínculos, la etiqueta de cupo con la
 * primera posición libre del día (P-0030, Decisión 1) y el apoyo automático del autor
 * (P-0012, P-0029). No escribe ni bloquea el registro del ciudadano (P-0030, Decisión 3).
 * Publicar es atómico (P-0033): la propuesta queda publicada y vigente, o no se crea.
 *
 * Si la posición del cupo ya la tomó otra sesión del mismo ciudadano, la transacción se
 * anula y el cupo se vuelve a evaluar. Devuelve el número de la propuesta publicada.
 */
export async function publicarComoCiudadano(
  base: Kysely<TablasAplicacion>,
  reloj: Reloj,
  limites: LimitesDePropuesta,
  cupo: CupoDeLaPublicacion,
  claves: Pick<ClavesDeSesion, 'claveDeApoyos' | 'claveDeCupo'>,
  borrador: Omit<PropuestaNueva, 'id'>,
): Promise<string> {
  const { titulo, cuerpo } = validar(limites, borrador);
  for (let intento = 1; ; intento++) {
    const id = nuevoIdentificador();
    const ahora = reloj.ahora();
    const hoy = diaEn(cupo.zonaHoraria, ahora);
    try {
      await base.transaction().execute(async (t) => {
        const estado = estadoDelCupo(await diasConsumidos(t, claves.claveDeCupo, hoy), hoy, cupo.limite);
        if (cupoAgotado(estado)) throw new RechazoDePropuesta('cupo_agotado');
        await guardar(t, ahora, { id, titulo, cuerpo, vinculos: borrador.vinculos });
        await t
          .insertInto('cupo')
          .values({ etiqueta: etiquetaDeCupo(claves.claveDeCupo, hoy, estado.posicionDeHoy), dia: hoy })
          .execute();
        await apoyar(t, reloj, claves.claveDeApoyos, id);
      });
      return id;
    } catch (error) {
      const repetida = error instanceof RechazoDePropuesta && error.motivo === 'identificador_en_uso';
      const choque = repetida || restriccionRepetida(error) !== undefined;
      if (!choque || intento >= INTENTOS_DE_PUBLICACION) throw error;
    }
  }
}

/**
 * Retiro por causal legal (P-0023, Decisión 7): la propuesta conserva solo su id; título y
 * cuerpo pasan a ser los textos de la causal, la fecha pasa a ser la del retiro, y se
 * eliminan sus apoyos y sus vínculos salientes. Los vínculos entrantes se mantienen.
 */
export async function retirar(
  base: Kysely<TablasAplicacion>,
  reloj: Reloj,
  id: string,
  causalId: string,
): Promise<void> {
  const causal = buscarCausal(causalId);
  if (!causal) throw new RechazoDePropuesta('causal_inexistente');
  const ahora = reloj.ahora();
  await base.transaction().execute(async (t) => {
    const propuesta = await t
      .selectFrom('propuestas')
      .select(['id', 'retirada_por'])
      .where('id', '=', id)
      .forUpdate()
      .executeTakeFirst();
    if (!propuesta) throw new RechazoDePropuesta('propuesta_inexistente');
    if (propuesta.retirada_por) throw new RechazoDePropuesta('propuesta_retirada');

    await t.deleteFrom('apoyos').where('propuesta_id', '=', id).execute();
    await t.deleteFrom('vinculos').where('origen', '=', id).execute();
    await t
      .updateTable('propuestas')
      .set({ titulo: tituloDeRetiro(causal), cuerpo: causal.largo, fecha_publicacion: ahora, retirada_por: causal.id })
      .where('id', '=', id)
      .execute();
  });
}

/**
 * Registra un apoyo (P-0029): la etiqueta se calcula con la clave de apoyos y la hora es la
 * del reloj truncada a la hora. Una propuesta retirada no admite apoyos. Corre dentro de una
 * transacción: el bloqueo compartido de la propuesta hace esperar al apoyo si un retiro está
 * en curso, y lo rechaza después.
 */
export async function apoyar(
  t: Transaction<TablasAplicacion>,
  reloj: Reloj,
  claveDeApoyos: Buffer,
  propuestaId: string,
): Promise<void> {
  const base = t;
  const propuesta = await base
    .selectFrom('propuestas')
    .select('retirada_por')
    .where('id', '=', propuestaId)
    .forShare()
    .executeTakeFirst();
  if (!propuesta) throw new RechazoDePropuesta('propuesta_inexistente');
  if (propuesta.retirada_por) throw new RechazoDePropuesta('propuesta_retirada');
  const resultado = await base
    .insertInto('apoyos')
    .values({
      etiqueta: etiquetaDeApoyo(claveDeApoyos, propuestaId),
      propuesta_id: propuestaId,
      hora: horaDeApoyo(reloj.ahora()),
    })
    .onConflict((oc) => oc.column('etiqueta').doNothing())
    .executeTakeFirst();
  if (resultado.numInsertedOrUpdatedRows === 0n) throw new RechazoDePropuesta('apoyo_repetido');
}

/**
 * Retira el apoyo del ciudadano (P-0012, P-0029): elimina la fila de su etiqueta, sin dejar
 * ningún registro del retiro. Devuelve si había un apoyo para retirar. Solo escribe la tabla
 * de apoyos (P-0030, Decisión 3).
 */
export async function retirarApoyo(base: Base, claveDeApoyos: Buffer, propuestaId: string): Promise<boolean> {
  const resultado = await base
    .deleteFrom('apoyos')
    .where('etiqueta', '=', etiquetaDeApoyo(claveDeApoyos, propuestaId))
    .where('propuesta_id', '=', propuestaId)
    .executeTakeFirst();
  return resultado.numDeletedRows > 0n;
}

/** Si el ciudadano apoya la propuesta: busca la etiqueta que calcula con su clave (P-0029). */
export async function apoyaLaPropuesta(base: Base, claveDeApoyos: Buffer, propuestaId: string): Promise<boolean> {
  const fila = await base
    .selectFrom('apoyos')
    .select('propuesta_id')
    .where('etiqueta', '=', etiquetaDeApoyo(claveDeApoyos, propuestaId))
    .executeTakeFirst();
  return fila !== undefined;
}

export async function cantidadDePropuestas(base: Base): Promise<number> {
  const { cantidad } = await base
    .selectFrom('propuestas')
    .select((eb) => eb.fn.countAll<number>().as('cantidad'))
    .executeTakeFirstOrThrow();
  return cantidad;
}

/**
 * Acceso único a las propuestas vigentes (P-0033): las que no tienen causal de retiro
 * registrada. Toda función de participación (listado, ranking, señales, búsqueda, filtros,
 * vínculos para el editor) parte de acá, para que un aviso de retiro nunca se trate como una propuesta.
 */
export const propuestasVigentes = (base: Base) => base.selectFrom('propuestas as p').where('p.retirada_por', 'is', null);

export interface FilaDelListado {
  id: string;
  titulo: string;
  fecha_publicacion: Date;
  apoyos: number;
  apoyos_en_ventana: number;
}

/** Las propuestas vigentes con sus conteos: el ranking necesita el conjunto completo. */
export async function propuestasConConteos(base: Base, inicioDeVentana: Date): Promise<FilaDelListado[]> {
  return propuestasVigentes(base)
    .leftJoin('apoyos as a', 'a.propuesta_id', 'p.id')
    .select([
      'p.id',
      'p.titulo',
      'p.fecha_publicacion',
      sql<number>`count(a.etiqueta)`.as('apoyos'),
      sql<number>`count(a.etiqueta) filter (where a.hora >= ${inicioDeVentana})`.as('apoyos_en_ventana'),
    ])
    .groupBy('p.id')
    .execute();
}

/** Un aviso de retiro (P-0033): su número, el título con la causal y la fecha del retiro. */
export interface FilaDeRetiro {
  id: string;
  titulo: string;
  fechaRetiro: Date;
}

/** Los avisos de retiro, del más reciente al más antiguo. */
export async function propuestasRetiradas(base: Base): Promise<FilaDeRetiro[]> {
  const filas = await base
    .selectFrom('propuestas')
    .select(['id', 'titulo', 'fecha_publicacion'])
    .where('retirada_por', 'is not', null)
    .orderBy('fecha_publicacion', 'desc')
    .orderBy('id')
    .execute();
  return filas.map((f) => ({ id: f.id, titulo: f.titulo, fechaRetiro: f.fecha_publicacion }));
}

/** Cantidad de propuestas retiradas: el listado la muestra siempre (P-0033). */
export async function cantidadDeRetiros(base: Base): Promise<number> {
  const { cantidad } = await base
    .selectFrom('propuestas')
    .select((eb) => eb.fn.countAll<number>().as('cantidad'))
    .where('retirada_por', 'is not', null)
    .executeTakeFirstOrThrow();
  return cantidad;
}

/**
 * Título, cuerpo y fecha de una propuesta, y si fue retirada, o undefined si no existe. En un
 * aviso de retiro, título y cuerpo son los textos de la causal y la fecha es la del retiro.
 */
export async function datosDePropuesta(
  base: Base,
  id: string,
): Promise<{ titulo: string; cuerpo: string; fecha: Date; retirada: boolean } | undefined> {
  const fila = await base
    .selectFrom('propuestas')
    .select(['titulo', 'cuerpo', 'fecha_publicacion', 'retirada_por'])
    .where('id', '=', id)
    .executeTakeFirst();
  return fila && { titulo: fila.titulo, cuerpo: fila.cuerpo, fecha: fila.fecha_publicacion, retirada: fila.retirada_por !== null };
}

/** Vínculos de una propuesta: las que menciona (salientes) y las que la mencionan (entrantes). */
export async function vinculosDePropuesta(base: Base, id: string): Promise<{ menciona: string[]; laMencionan: string[] }> {
  const filas = await base
    .selectFrom('vinculos')
    .select(['origen', 'destino'])
    .where((eb) => eb.or([eb('origen', '=', id), eb('destino', '=', id)]))
    .execute();
  return {
    menciona: filas.filter((f) => f.origen === id).map((f) => f.destino),
    laMencionan: filas.filter((f) => f.destino === id).map((f) => f.origen),
  };
}

/**
 * Título de cada propuesta que un borrador quiere vincular, y si fue retirada. Las que no
 * existen no aparecen. La vista previa lo usa para mostrar a qué propuestas apunta cada número
 * y para indicar cuál no se puede vincular (P-0033); la publicación lo vuelve a comprobar.
 */
export async function propuestasParaVincular(
  base: Base,
  ids: readonly string[],
): Promise<Map<string, { titulo: string; retirada: boolean }>> {
  if (ids.length === 0) return new Map();
  const filas = await base.selectFrom('propuestas').select(['id', 'titulo', 'retirada_por']).where('id', 'in', [...ids]).execute();
  return new Map(filas.map((f) => [f.id, { titulo: f.titulo, retirada: f.retirada_por !== null }]));
}
