// Identificadores de la capa de identidad (P-0015). La demo omite la prueba ZK (DP-0001), de
// modo que el hash no tiene que ser apto para un circuito: usa SHA-256.
import { createHash, createHmac, randomBytes } from 'node:crypto';

const BYTES_MINIMOS_DEL_SALT = 32;

/** Lee el salt del sistema: al menos 32 bytes al azar, en base64 (`openssl rand -base64 32`). */
export function leerSaltDelSistema(valor: string): Buffer {
  const compacto = valor.trim();
  const salt = /^[A-Za-z0-9+/]+={0,2}$/.test(compacto) ? Buffer.from(compacto, 'base64') : Buffer.alloc(0);
  if (salt.length < BYTES_MINIMOS_DEL_SALT) {
    throw new Error('SALT_DEL_SISTEMA debe ser un valor en base64 de al menos 32 bytes');
  }
  return salt;
}

/**
 * `anon_seed = HASH(salt + CUIT/CUIL)`: determinista, para que el cool-down reconozca a la
 * misma persona sin guardar su CUIL. Es un HMAC-SHA-256 con el salt del sistema como clave.
 * `cuil` son los once dígitos, sin guiones.
 */
export function derivarAnonSeed(salt: Buffer, cuil: string): Buffer {
  return createHmac('sha256', salt).update(`anon-seed-v1:${cuil}`, 'utf8').digest();
}

/**
 * `anon_id = HASH(anon_seed + nonce)`. El nonce es aleatorio y se descarta acá mismo: no sale
 * de esta función, así que el vínculo entre los dos identificadores no puede reconstruirse.
 * Devuelve el `anon_id` en hexadecimal.
 */
export function derivarAnonId(anonSeed: Buffer): string {
  const nonce = randomBytes(32);
  const anonId = createHash('sha256').update('anon-id-v1:', 'utf8').update(anonSeed).update(nonce).digest('hex');
  nonce.fill(0);
  return anonId;
}

/** Identificador efímero del flujo de emisión (P-0025): 128 bits al azar, en hexadecimal. */
export function nuevoIdDeFlujo(): string {
  return randomBytes(16).toString('hex');
}
