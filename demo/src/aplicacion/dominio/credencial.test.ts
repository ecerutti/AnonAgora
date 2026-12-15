import { createCipheriv, createHmac, hkdfSync, randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { Credenciales, type CredencialAlmacenada, type ParametrosDeArgon2 } from './credencial';

const HASH = 'aa22c4566651186e83a1bce4f54b76cdf844ce8d766cd38eb81893e0cab9ead3';
const OTRO_HASH = '8c823a8bb07954d9e75110f144f1dac8071e0478dfa8132954cfd434934b7210';
/** Parámetros livianos, para que las pruebas sean rápidas. */
const LIVIANOS: ParametrosDeArgon2 = { memoriaKib: 8 * 1024, iteraciones: 1, paralelismo: 1 };
/** Parámetros por defecto del despliegue. */
const POR_DEFECTO: ParametrosDeArgon2 = { memoriaKib: 64 * 1024, iteraciones: 3, paralelismo: 1 };

/**
 * Argon2id del hash de arriba con salt 00..0f y los parámetros por defecto, salida de 64 bytes.
 * El valor se contrastó con una implementación independiente (`openssl kdf ... ARGON2ID`).
 */
const SALT_FIJO = Buffer.from('000102030405060708090a0b0c0d0e0f', 'hex');
const SALIDA_FIJA = Buffer.from(
  '6ed1e2b5c7afefb2207bf111706dc2da636d03a4af849ea2f15fd7444a232d16' +
    '2dd95f932ad1076f1b58599ccdeae7327bf8a80584b1a0165d2841924a0e76b5',
  'hex',
);

const hkdf = (clave: Buffer, proposito: string) => Buffer.from(hkdfSync('sha256', clave, Buffer.alloc(0), proposito, 32));

describe('credencial del ciudadano (P-0009, P-0029, P-0030)', () => {
  it('verifica una credencial armada a mano según el diseño', async () => {
    // Construcción independiente del módulo: verificador, clave de envoltura y clave envuelta.
    const anonId = randomBytes(32);
    const claveDelCiudadano = randomBytes(32);
    const nonce = randomBytes(12);
    const cifrador = createCipheriv('aes-256-gcm', hkdf(SALIDA_FIJA.subarray(32), 'clave-de-envoltura-v1'), nonce);
    cifrador.setAAD(Buffer.from(`clave-envuelta-v1:${anonId.toString('hex')}`, 'utf8'));
    const guardada: CredencialAlmacenada = {
      verificador: SALIDA_FIJA.subarray(0, 32),
      salt: SALT_FIJO,
      parametros: POR_DEFECTO,
      claveEnvuelta: Buffer.concat([nonce, cifrador.update(claveDelCiudadano), cifrador.final(), cifrador.getAuthTag()]),
    };

    const verificado = await new Credenciales(POR_DEFECTO, 2).verificar(HASH, anonId, guardada);
    expect(verificado).toBeDefined();
    expect(verificado!.renovada).toBeUndefined();
    expect(verificado!.claves.claveDeApoyos.equals(hkdf(claveDelCiudadano, 'clave-de-apoyos-v1'))).toBe(true);
    expect(verificado!.claves.claveDeCupo.equals(hkdf(claveDelCiudadano, 'clave-de-cupo-v1'))).toBe(true);
    // Las dos claves de la sesión son distintas entre sí y sirven para sus etiquetas.
    expect(verificado!.claves.claveDeApoyos.equals(verificado!.claves.claveDeCupo)).toBe(false);
    expect(createHmac('sha256', verificado!.claves.claveDeApoyos).update('apoyo-v1:7QX4').digest()).toHaveLength(32);
  });

  it('guarda solo los primeros 32 bytes del Argon2id y la clave envuelta', async () => {
    const credenciales = new Credenciales(LIVIANOS, 2);
    const { credencial, claves } = await credenciales.crear(HASH, randomBytes(32));
    expect(credencial.verificador).toHaveLength(32);
    expect(credencial.salt).toHaveLength(16);
    expect(credencial.parametros).toEqual(LIVIANOS);
    // Nonce de 96 bits, clave de 32 bytes cifrada y código de autenticación de 128 bits.
    expect(credencial.claveEnvuelta).toHaveLength(12 + 32 + 16);
    expect(claves.claveDeApoyos).toHaveLength(32);
    expect(claves.claveDeCupo).toHaveLength(32);
  });

  it('el ingreso con la misma frase recupera las mismas claves', async () => {
    const credenciales = new Credenciales(LIVIANOS, 2);
    const anonId = randomBytes(32);
    const { credencial, claves } = await credenciales.crear(HASH, anonId);
    const verificado = await credenciales.verificar(HASH, anonId, credencial);
    expect(verificado!.claves.claveDeApoyos.equals(claves.claveDeApoyos)).toBe(true);
    expect(verificado!.claves.claveDeCupo.equals(claves.claveDeCupo)).toBe(true);
  });

  it('con otra frase no verifica', async () => {
    const credenciales = new Credenciales(LIVIANOS, 2);
    const anonId = randomBytes(32);
    const { credencial } = await credenciales.crear(HASH, anonId);
    expect(await credenciales.verificar(OTRO_HASH, anonId, credencial)).toBeUndefined();
  });

  it('dos registros con la misma frase no comparten salt, verificador ni claves', async () => {
    const credenciales = new Credenciales(LIVIANOS, 2);
    const [uno, otro] = await Promise.all([credenciales.crear(HASH, randomBytes(32)), credenciales.crear(HASH, randomBytes(32))]);
    expect(uno.credencial.salt.equals(otro.credencial.salt)).toBe(false);
    expect(uno.credencial.verificador.equals(otro.credencial.verificador)).toBe(false);
    expect(uno.claves.claveDeApoyos.equals(otro.claves.claveDeApoyos)).toBe(false);
  });

  it('la clave envuelta está atada a su registro: no se abre con otro anon_id', async () => {
    const credenciales = new Credenciales(LIVIANOS, 2);
    const { credencial } = await credenciales.crear(HASH, randomBytes(32));
    await expect(credenciales.verificar(HASH, randomBytes(32), credencial)).rejects.toThrow();
  });

  it('el re-hasheo cambia salt, verificador y envoltura, y conserva las claves', async () => {
    const anonId = randomBytes(32);
    const { credencial: vieja, claves } = await new Credenciales(LIVIANOS, 2).crear(HASH, anonId);
    const nuevos: ParametrosDeArgon2 = { memoriaKib: 16 * 1024, iteraciones: 2, paralelismo: 1 };
    const vigentes = new Credenciales(nuevos, 2);

    const verificado = await vigentes.verificar(HASH, anonId, vieja);
    expect(verificado!.claves.claveDeApoyos.equals(claves.claveDeApoyos)).toBe(true);
    const renovada = verificado!.renovada!;
    expect(renovada.parametros).toEqual(nuevos);
    expect(renovada.salt.equals(vieja.salt)).toBe(false);
    expect(renovada.verificador.equals(vieja.verificador)).toBe(false);
    expect(renovada.claveEnvuelta.equals(vieja.claveEnvuelta)).toBe(false);

    // La credencial renovada ya no se re-hashea y abre las mismas claves.
    const otraVez = await vigentes.verificar(HASH, anonId, renovada);
    expect(otraVez!.renovada).toBeUndefined();
    expect(otraVez!.claves.claveDeCupo.equals(claves.claveDeCupo)).toBe(true);
    // Una frase incorrecta no re-hashea nada.
    expect(await vigentes.verificar(OTRO_HASH, anonId, vieja)).toBeUndefined();
  });

  it('limita los cálculos simultáneos sin perder ninguno', async () => {
    const credenciales = new Credenciales(LIVIANOS, 1);
    const anonId = randomBytes(32);
    const creadas = await Promise.all(Array.from({ length: 5 }, () => credenciales.crear(HASH, anonId)));
    expect(creadas).toHaveLength(5);
    await Promise.all([credenciales.simular(HASH), credenciales.simular(OTRO_HASH)]);
    expect(await credenciales.verificar(HASH, anonId, creadas[4]!.credencial)).toBeDefined();
  });
});
