// Credencial del ciudadano (P-0009, P-0029, P-0030). Sobre el hash que envía el navegador se
// calcula Argon2id con salida de 64 bytes: los primeros 32 son el verificador, lo único que se
// guarda y se compara; de los otros 32 sale la clave de envoltura, con la que se cifra la
// clave del ciudadano. Ningún dato guardado permite probar una frase por menos de un cálculo
// de Argon2id.
import { hashRaw } from '@node-rs/argon2';
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes, timingSafeEqual } from 'node:crypto';

// Valores de los enumerados de la biblioteca (no pueden importarse con módulos aislados).
const ARGON2ID = 2;
const VERSION_0X13 = 1;

const BYTES_DEL_SALT = 16;
const BYTES_DEL_NONCE = 12;
const BYTES_DEL_CODIGO = 16;

export interface ParametrosDeArgon2 {
  /** Memoria, en KiB. */
  memoriaKib: number;
  iteraciones: number;
  paralelismo: number;
}

/** Lo que el registro del ciudadano guarda de su credencial. */
export interface CredencialAlmacenada {
  /** Primeros 32 bytes del Argon2id. */
  verificador: Buffer;
  salt: Buffer;
  parametros: ParametrosDeArgon2;
  /** Clave del ciudadano cifrada: nonce, texto cifrado y código de autenticación. */
  claveEnvuelta: Buffer;
}

/** Claves que viven solo en la sesión, del lado del servidor (P-0030, Decisión 2). */
export interface ClavesDeSesion {
  claveDeApoyos: Buffer;
  claveDeCupo: Buffer;
}

const derivar = (clave: Buffer, proposito: string) =>
  Buffer.from(hkdfSync('sha256', clave, Buffer.alloc(0), proposito, 32));

const datosAsociados = (anonId: Buffer) => Buffer.from(`clave-envuelta-v1:${anonId.toString('hex')}`, 'utf8');

function envolver(claveDelCiudadano: Buffer, claveDeEnvoltura: Buffer, anonId: Buffer): Buffer {
  const nonce = randomBytes(BYTES_DEL_NONCE);
  const cifrador = createCipheriv('aes-256-gcm', claveDeEnvoltura, nonce).setAAD(datosAsociados(anonId));
  return Buffer.concat([nonce, cifrador.update(claveDelCiudadano), cifrador.final(), cifrador.getAuthTag()]);
}

function desenvolver(claveEnvuelta: Buffer, claveDeEnvoltura: Buffer, anonId: Buffer): Buffer {
  const nonce = claveEnvuelta.subarray(0, BYTES_DEL_NONCE);
  const codigo = claveEnvuelta.subarray(claveEnvuelta.length - BYTES_DEL_CODIGO);
  const cifrado = claveEnvuelta.subarray(BYTES_DEL_NONCE, claveEnvuelta.length - BYTES_DEL_CODIGO);
  const descifrador = createDecipheriv('aes-256-gcm', claveDeEnvoltura, nonce)
    .setAAD(datosAsociados(anonId))
    .setAuthTag(codigo);
  return Buffer.concat([descifrador.update(cifrado), descifrador.final()]);
}

function clavesDeSesion(claveDelCiudadano: Buffer): ClavesDeSesion {
  return {
    claveDeApoyos: derivar(claveDelCiudadano, 'clave-de-apoyos-v1'),
    claveDeCupo: derivar(claveDelCiudadano, 'clave-de-cupo-v1'),
  };
}

const mismosParametros = (a: ParametrosDeArgon2, b: ParametrosDeArgon2) =>
  a.memoriaKib === b.memoriaKib && a.iteraciones === b.iteraciones && a.paralelismo === b.paralelismo;

export class Credenciales {
  readonly #vigentes: ParametrosDeArgon2;
  readonly #lugares: number;
  #enCurso = 0;
  readonly #espera: Array<() => void> = [];

  /**
   * @param vigentes Parámetros de Argon2id para las credenciales nuevas y los re-hasheos.
   * @param calculosALaVez Cálculos de Argon2id simultáneos: cada uno ocupa `memoriaKib`.
   */
  constructor(vigentes: ParametrosDeArgon2, calculosALaVez: number) {
    this.#vigentes = vigentes;
    this.#lugares = calculosALaVez;
  }

  /** Argon2id del hash del navegador: 64 bytes crudos. Espera su turno si no hay lugar. */
  async #argon2id(hashDelNavegador: string, salt: Buffer, parametros: ParametrosDeArgon2): Promise<Buffer> {
    if (this.#enCurso >= this.#lugares) await new Promise<void>((seguir) => this.#espera.push(seguir));
    else this.#enCurso++;
    try {
      return await hashRaw(Buffer.from(hashDelNavegador, 'hex'), {
        algorithm: ARGON2ID,
        version: VERSION_0X13,
        memoryCost: parametros.memoriaKib,
        timeCost: parametros.iteraciones,
        parallelism: parametros.paralelismo,
        outputLen: 64,
        salt,
      });
    } finally {
      // El lugar pasa directo al siguiente que espera, si hay.
      const siguiente = this.#espera.shift();
      if (siguiente) siguiente();
      else this.#enCurso--;
    }
  }

  async #nueva(hashDelNavegador: string, anonId: Buffer, claveDelCiudadano: Buffer): Promise<CredencialAlmacenada> {
    const salt = randomBytes(BYTES_DEL_SALT);
    const salida = await this.#argon2id(hashDelNavegador, salt, this.#vigentes);
    const claveDeEnvoltura = derivar(salida.subarray(32), 'clave-de-envoltura-v1');
    const credencial: CredencialAlmacenada = {
      verificador: Buffer.from(salida.subarray(0, 32)),
      salt,
      parametros: { ...this.#vigentes },
      claveEnvuelta: envolver(claveDelCiudadano, claveDeEnvoltura, anonId),
    };
    salida.fill(0);
    claveDeEnvoltura.fill(0);
    return credencial;
  }

  /** Registro (F-AP-01): genera la clave del ciudadano y la credencial que se guarda. */
  async crear(
    hashDelNavegador: string,
    anonId: Buffer,
  ): Promise<{ credencial: CredencialAlmacenada; claves: ClavesDeSesion }> {
    const claveDelCiudadano = randomBytes(32);
    const credencial = await this.#nueva(hashDelNavegador, anonId, claveDelCiudadano);
    const claves = clavesDeSesion(claveDelCiudadano);
    claveDelCiudadano.fill(0);
    return { credencial, claves };
  }

  /**
   * Ingreso (F-AP-02): verifica la frase contra la credencial guardada. Si coincide, devuelve
   * las claves de la sesión y, cuando los parámetros guardados ya no son los vigentes, la
   * credencial renovada: mismo contenido, con salt, verificador y envoltura nuevos.
   */
  async verificar(
    hashDelNavegador: string,
    anonId: Buffer,
    guardada: CredencialAlmacenada,
  ): Promise<{ claves: ClavesDeSesion; renovada?: CredencialAlmacenada } | undefined> {
    const salida = await this.#argon2id(hashDelNavegador, guardada.salt, guardada.parametros);
    try {
      if (!timingSafeEqual(salida.subarray(0, 32), guardada.verificador)) return undefined;
      const claveDeEnvoltura = derivar(salida.subarray(32), 'clave-de-envoltura-v1');
      const claveDelCiudadano = desenvolver(guardada.claveEnvuelta, claveDeEnvoltura, anonId);
      claveDeEnvoltura.fill(0);
      const claves = clavesDeSesion(claveDelCiudadano);
      const renovada = mismosParametros(guardada.parametros, this.#vigentes)
        ? undefined
        : await this.#nueva(hashDelNavegador, anonId, claveDelCiudadano);
      claveDelCiudadano.fill(0);
      return { claves, renovada };
    } finally {
      salida.fill(0);
    }
  }

  /**
   * Hace el mismo cálculo que una verificación, sin credencial: lo usa el ingreso cuando la
   * identidad no existe, para que la respuesta tarde lo mismo que con una frase incorrecta.
   */
  async simular(hashDelNavegador: string): Promise<void> {
    (await this.#argon2id(hashDelNavegador, randomBytes(BYTES_DEL_SALT), this.#vigentes)).fill(0);
  }
}
