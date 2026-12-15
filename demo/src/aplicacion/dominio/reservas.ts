// Reservas de pseudónimos y registros pendientes (P-0025, P-0026). La unicidad vale sobre la
// forma normalizada del pseudónimo, que es la clave primaria de la tabla: reservar es insertar
// la fila, y dos emisiones no pueden tomar el mismo pseudónimo aunque lleguen a la vez. La
// unicidad vale también contra el registro de ciudadanos: un pseudónimo en uso no se reserva.
import { createHash, randomBytes } from 'node:crypto';
import type { Kysely, Transaction } from 'kysely';
import { FlujoInconsistente } from '../../comun/canal/pedidos';
import { normalizarPseudonimo } from '../../comun/pseudonimo';
import type { TablasAplicacion } from '../esquema';

export const hashDelTicket = (ticket: string) => createHash('sha256').update(ticket, 'utf8').digest();

/** Ticket opaco de un solo uso (P-0026): 256 bits al azar. Solo se guarda su hash. */
function nuevoTicket(): { ticket: string; hash: Buffer } {
  const ticket = randomBytes(32).toString('base64url');
  return { ticket, hash: hashDelTicket(ticket) };
}

/** Quita la fila vencida que todavía ocupe el pseudónimo, si la hay. */
async function quitarVencida(transaccion: Transaction<TablasAplicacion>, normalizado: string, ahora: Date) {
  await transaccion
    .deleteFrom('reservas')
    .where('pseudonimo_normalizado', '=', normalizado)
    .where('vence', '<=', ahora)
    .execute();
}

/**
 * Toma el pseudónimo para el flujo, si está libre. Primero inserta la fila, que es lo que
 * excluye a otras emisiones, y recién después mira el registro de ciudadanos: así ve el alta
 * que pudo estar terminando mientras la inserción esperaba.
 */
async function tomar(transaccion: Transaction<TablasAplicacion>, fila: TablasAplicacion['reservas']): Promise<boolean> {
  const insertada = await transaccion
    .insertInto('reservas')
    .values(fila)
    .onConflict((conflicto) => conflicto.column('pseudonimo_normalizado').doNothing())
    .executeTakeFirst();
  if (insertada.numInsertedOrUpdatedRows !== 1n) return false;
  const enUso = await transaccion
    .selectFrom('ciudadanos')
    .select('pseudonimo_normalizado')
    .where('pseudonimo_normalizado', '=', fila.pseudonimo_normalizado)
    .executeTakeFirst();
  if (!enUso) return true;
  await transaccion.deleteFrom('reservas').where('id_flujo', '=', fila.id_flujo).execute();
  return false;
}

export interface OpcionesDeReserva {
  idFlujo: string;
  pseudonimo: string;
  ahora: Date;
  /** Duración de la reserva. */
  duracionMs: number;
}

/**
 * Consulta-con-reserva (P-0025): si el pseudónimo está libre, lo reserva para el flujo y
 * responde `libre`; si lo tiene otra reserva vigente u otro registro, responde `ocupado`. Un
 * flujo tiene una sola reserva: la nueva reemplaza a la anterior.
 */
export function reservar(base: Kysely<TablasAplicacion>, opciones: OpcionesDeReserva): Promise<'libre' | 'ocupado'> {
  const normalizado = normalizarPseudonimo(opciones.pseudonimo);
  return base.transaction().execute(async (transaccion) => {
    const delFlujo = await transaccion
      .selectFrom('reservas')
      .select(['anon_id'])
      .where('id_flujo', '=', opciones.idFlujo)
      .forUpdate()
      .executeTakeFirst();
    if (delFlujo?.anon_id) throw new FlujoInconsistente();
    if (delFlujo) await transaccion.deleteFrom('reservas').where('id_flujo', '=', opciones.idFlujo).execute();
    await quitarVencida(transaccion, normalizado, opciones.ahora);
    const tomado = await tomar(transaccion, {
      pseudonimo_normalizado: normalizado,
      pseudonimo: opciones.pseudonimo,
      id_flujo: opciones.idFlujo,
      vence: new Date(opciones.ahora.getTime() + opciones.duracionMs),
      anon_id: null,
      ticket: null,
    });
    return tomado ? 'libre' : 'ocupado';
  });
}

/** Liberación (P-0025): suelta la reserva del flujo. No toca un registro pendiente. */
export async function liberar(base: Kysely<TablasAplicacion>, idFlujo: string): Promise<void> {
  await base.deleteFrom('reservas').where('id_flujo', '=', idFlujo).where('anon_id', 'is', null).execute();
}

export interface OpcionesDeEntrega {
  idFlujo: string;
  pseudonimo: string;
  /** El `anon_id`, en hexadecimal. */
  anonId: string;
  ahora: Date;
  /** Plazo del registro pendiente. */
  plazoMs: number;
}

export type ResultadoDeEntrega = { resultado: 'entregado'; ticket: string } | { resultado: 'colision' };

/**
 * Entrega (P-0026): convierte la reserva del flujo en un registro pendiente, con su plazo, y
 * devuelve el ticket de un solo uso que el navegador lleva a la aplicación. La unicidad del
 * pseudónimo se vuelve a verificar acá, de forma atómica: si la reserva venció y otra emisión
 * tomó el pseudónimo, responde `colision` (P-0025). Si el emisor repite la entrega porque no
 * recibió la respuesta, recibe un ticket nuevo y el anterior deja de valer.
 */
export function entregar(base: Kysely<TablasAplicacion>, opciones: OpcionesDeEntrega): Promise<ResultadoDeEntrega> {
  const normalizado = normalizarPseudonimo(opciones.pseudonimo);
  const anonId = Buffer.from(opciones.anonId, 'hex');
  const vence = new Date(opciones.ahora.getTime() + opciones.plazoMs);
  return base.transaction().execute(async (transaccion): Promise<ResultadoDeEntrega> => {
    const { ticket, hash } = nuevoTicket();
    const delFlujo = await transaccion
      .selectFrom('reservas')
      .selectAll()
      .where('id_flujo', '=', opciones.idFlujo)
      .forUpdate()
      .executeTakeFirst();

    if (delFlujo) {
      if (delFlujo.pseudonimo_normalizado !== normalizado) throw new FlujoInconsistente();
      if (delFlujo.anon_id) {
        // Entrega repetida: vale solo si es la misma y el ticket anterior no se canjeó.
        if (!delFlujo.anon_id.equals(anonId) || !delFlujo.ticket) throw new FlujoInconsistente();
        await transaccion.updateTable('reservas').set({ ticket: hash }).where('id_flujo', '=', opciones.idFlujo).execute();
        return { resultado: 'entregado', ticket };
      }
      // La fila del flujo sigue ocupando el pseudónimo, aunque la reserva haya vencido: nadie
      // más pudo tomarlo.
      await transaccion
        .updateTable('reservas')
        .set({ pseudonimo: opciones.pseudonimo, anon_id: anonId, ticket: hash, vence })
        .where('id_flujo', '=', opciones.idFlujo)
        .execute();
      return { resultado: 'entregado', ticket };
    }

    // La reserva venció y se quitó. Si nadie tomó el pseudónimo, la entrega lo toma ahora.
    await quitarVencida(transaccion, normalizado, opciones.ahora);
    const tomado = await tomar(transaccion, {
      pseudonimo_normalizado: normalizado,
      pseudonimo: opciones.pseudonimo,
      id_flujo: opciones.idFlujo,
      vence,
      anon_id: anonId,
      ticket: hash,
    });
    return tomado ? { resultado: 'entregado', ticket } : { resultado: 'colision' };
  });
}

/** Quita las reservas y los registros pendientes vencidos: sus pseudónimos quedan libres. */
export async function purgarReservasVencidas(base: Kysely<TablasAplicacion>, ahora: Date): Promise<number> {
  const resultado = await base.deleteFrom('reservas').where('vence', '<=', ahora).executeTakeFirst();
  return Number(resultado.numDeletedRows);
}
