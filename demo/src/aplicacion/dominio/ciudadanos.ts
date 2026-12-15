// Registro del ciudadano (F-AP-01, F-AP-02; P-0026, P-0029, P-0030, P-0031). El alta consume
// el registro pendiente que dejó la entrega del emisor y crea el registro definitivo en la
// misma transacción, de modo que el pseudónimo nunca queda libre entre los dos.
import type { Kysely } from 'kysely';
import { normalizarPseudonimo } from '../../comun/pseudonimo';
import type { TablasAplicacion } from '../esquema';
import type { CredencialAlmacenada } from './credencial';
import { hashDelTicket } from './reservas';

/** Registro pendiente: la identidad que entregó el emisor y que todavía no tiene frase secreta. */
export interface RegistroPendiente {
  idFlujo: string;
  pseudonimo: string;
  anonId: Buffer;
}

/**
 * Canjea el ticket que trajo el navegador (P-0026, paso 4). El ticket vale una sola vez:
 * canjearlo lo invalida. Devuelve el registro pendiente, o `undefined` si el ticket no existe,
 * ya se usó o venció.
 */
export async function canjearTicket(
  base: Kysely<TablasAplicacion>,
  ticket: string,
  ahora: Date,
): Promise<RegistroPendiente | undefined> {
  const fila = await base
    .updateTable('reservas')
    .set({ ticket: null })
    .where('ticket', '=', hashDelTicket(ticket))
    .where('vence', '>', ahora)
    .returning(['id_flujo', 'pseudonimo', 'anon_id'])
    .executeTakeFirst();
  return fila?.anon_id ? { idFlujo: fila.id_flujo, pseudonimo: fila.pseudonimo, anonId: fila.anon_id } : undefined;
}

/** El registro pendiente de un flujo, si sigue vigente. */
export async function registroPendiente(
  base: Kysely<TablasAplicacion>,
  idFlujo: string,
  ahora: Date,
): Promise<RegistroPendiente | undefined> {
  const fila = await base
    .selectFrom('reservas')
    .select(['id_flujo', 'pseudonimo', 'anon_id'])
    .where('id_flujo', '=', idFlujo)
    .where('vence', '>', ahora)
    .executeTakeFirst();
  return fila?.anon_id ? { idFlujo: fila.id_flujo, pseudonimo: fila.pseudonimo, anonId: fila.anon_id } : undefined;
}

/**
 * Alta del ciudadano (F-AP-01, paso 3): quita el registro pendiente y guarda el definitivo en
 * una única transacción. El identificador del flujo no pasa al registro del ciudadano (P-0026).
 * Devuelve `false` si el registro pendiente venció o ya se usó: no se guarda nada.
 */
export function darDeAlta(
  base: Kysely<TablasAplicacion>,
  pendiente: RegistroPendiente,
  credencial: CredencialAlmacenada,
  ahora: Date,
): Promise<boolean> {
  return base.transaction().execute(async (transaccion) => {
    const quitada = await transaccion
      .deleteFrom('reservas')
      .where('id_flujo', '=', pendiente.idFlujo)
      .where('anon_id', '=', pendiente.anonId)
      .where('vence', '>', ahora)
      .returning(['pseudonimo_normalizado', 'pseudonimo'])
      .executeTakeFirst();
    if (!quitada) return false;
    await transaccion
      .insertInto('ciudadanos')
      .values({
        pseudonimo_normalizado: quitada.pseudonimo_normalizado,
        pseudonimo: quitada.pseudonimo,
        anon_id: pendiente.anonId,
        verificador: credencial.verificador,
        salt: credencial.salt,
        argon2_memoria_kib: credencial.parametros.memoriaKib,
        argon2_iteraciones: credencial.parametros.iteraciones,
        argon2_paralelismo: credencial.parametros.paralelismo,
        clave_envuelta: credencial.claveEnvuelta,
        tutorial_completado: false,
        tc_version_aceptada: null,
      })
      .execute();
    return true;
  });
}

/** Lo que el ingreso necesita del registro de un ciudadano. */
export interface Ciudadano {
  pseudonimo: string;
  anonId: Buffer;
  credencial: CredencialAlmacenada;
  tutorialCompletado: boolean;
  tcVersionAceptada: string | null;
}

/** Busca al ciudadano por el pseudónimo tal como lo escribió, normalizado (P-0004). */
export async function buscarCiudadano(
  base: Kysely<TablasAplicacion>,
  pseudonimoIngresado: string,
): Promise<Ciudadano | undefined> {
  const fila = await base
    .selectFrom('ciudadanos')
    .selectAll()
    .where('pseudonimo_normalizado', '=', normalizarPseudonimo(pseudonimoIngresado))
    .executeTakeFirst();
  if (!fila) return undefined;
  return {
    pseudonimo: fila.pseudonimo,
    anonId: fila.anon_id,
    credencial: {
      verificador: fila.verificador,
      salt: fila.salt,
      parametros: {
        memoriaKib: fila.argon2_memoria_kib,
        iteraciones: fila.argon2_iteraciones,
        paralelismo: fila.argon2_paralelismo,
      },
      claveEnvuelta: fila.clave_envuelta,
    },
    tutorialCompletado: fila.tutorial_completado,
    tcVersionAceptada: fila.tc_version_aceptada,
  };
}

/** Re-hasheo (P-0030, Decisión 2): reemplaza la credencial. Solo toca el registro del ciudadano. */
export async function guardarCredencialRenovada(
  base: Kysely<TablasAplicacion>,
  anonId: Buffer,
  credencial: CredencialAlmacenada,
): Promise<void> {
  await base
    .updateTable('ciudadanos')
    .set({
      verificador: credencial.verificador,
      salt: credencial.salt,
      argon2_memoria_kib: credencial.parametros.memoriaKib,
      argon2_iteraciones: credencial.parametros.iteraciones,
      argon2_paralelismo: credencial.parametros.paralelismo,
      clave_envuelta: credencial.claveEnvuelta,
    })
    .where('anon_id', '=', anonId)
    .execute();
}

/** Hito del onboarding: el ciudadano terminó el tutorial. */
export async function marcarTutorialCompletado(base: Kysely<TablasAplicacion>, anonId: Buffer): Promise<void> {
  await base.updateTable('ciudadanos').set({ tutorial_completado: true }).where('anon_id', '=', anonId).execute();
}

/** Hito del onboarding, o nueva aceptación: el ciudadano aceptó la versión vigente de los términos. */
export async function aceptarTerminos(base: Kysely<TablasAplicacion>, anonId: Buffer, version: string): Promise<void> {
  await base.updateTable('ciudadanos').set({ tc_version_aceptada: version }).where('anon_id', '=', anonId).execute();
}
