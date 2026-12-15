// Registro inicial e ingreso del ciudadano (F-AP-01, F-AP-02): unen la credencial con el
// registro de ciudadanos. Los dos devuelven las claves que viven solo en la sesión.
import type { Kysely } from 'kysely';
import type { TablasAplicacion } from '../esquema';
import {
  buscarCiudadano,
  darDeAlta,
  guardarCredencialRenovada,
  type Ciudadano,
  type RegistroPendiente,
} from './ciudadanos';
import type { ClavesDeSesion, Credenciales } from './credencial';

/**
 * Registro (F-AP-01, paso 3): con el hash de la frase que envió el navegador, crea la
 * credencial y da de alta al ciudadano. El cálculo de Argon2id ocurre antes de la transacción.
 * Devuelve `undefined` si el registro pendiente venció mientras tanto.
 */
export async function registrar(
  base: Kysely<TablasAplicacion>,
  credenciales: Credenciales,
  pendiente: RegistroPendiente,
  hashDelNavegador: string,
  ahora: () => Date,
): Promise<ClavesDeSesion | undefined> {
  const { credencial, claves } = await credenciales.crear(hashDelNavegador, pendiente.anonId);
  return (await darDeAlta(base, pendiente, credencial, ahora())) ? claves : undefined;
}

export interface Ingreso {
  ciudadano: Pick<Ciudadano, 'pseudonimo' | 'anonId' | 'tutorialCompletado' | 'tcVersionAceptada'>;
  claves: ClavesDeSesion;
}

/**
 * Ingreso (F-AP-02, pasos 2 y 3). Devuelve `undefined` tanto si la identidad no existe como si
 * la frase no coincide, y en los dos casos hace un cálculo de Argon2id, para que la respuesta
 * no permita distinguirlos. Si los parámetros guardados ya no son los vigentes, re-hashea:
 * esa escritura toca solo el registro del ciudadano (P-0030).
 */
export async function ingresar(
  base: Kysely<TablasAplicacion>,
  credenciales: Credenciales,
  pseudonimoIngresado: string,
  hashDelNavegador: string,
): Promise<Ingreso | undefined> {
  const ciudadano = await buscarCiudadano(base, pseudonimoIngresado);
  if (!ciudadano) {
    await credenciales.simular(hashDelNavegador);
    return undefined;
  }
  const verificado = await credenciales.verificar(hashDelNavegador, ciudadano.anonId, ciudadano.credencial);
  if (!verificado) return undefined;
  if (verificado.renovada) await guardarCredencialRenovada(base, ciudadano.anonId, verificado.renovada);
  return {
    ciudadano: {
      pseudonimo: ciudadano.pseudonimo,
      anonId: ciudadano.anonId,
      tutorialCompletado: ciudadano.tutorialCompletado,
      tcVersionAceptada: ciudadano.tcVersionAceptada,
    },
    claves: verificado.claves,
  };
}
