// Pruebas del registro de ciudadanos, del registro inicial y del ingreso (F-AP-01, F-AP-02).
// Usan PostgreSQL.
import { randomBytes } from 'node:crypto';
import { sql, type Kysely } from 'kysely';
import { describe, expect, it } from 'vitest';
import { conBaseDePrueba, hayBaseDePrueba } from '../../comun/prueba_base';
import type { TablasAplicacion } from '../esquema';
import { migracionesAplicacion } from '../migraciones';
import { aceptarTerminos, buscarCiudadano, canjearTicket, marcarTutorialCompletado, registroPendiente } from './ciudadanos';
import { Credenciales, type ParametrosDeArgon2 } from './credencial';
import { ingresar, registrar } from './ingreso';
import { entregar, reservar } from './reservas';

const MINUTO = 60_000;
const AHORA = new Date('2026-12-10T15:00:00Z');
const mas = (minutos: number) => new Date(AHORA.getTime() + minutos * MINUTO);
const HASH = 'aa22c4566651186e83a1bce4f54b76cdf844ce8d766cd38eb81893e0cab9ead3';
const OTRO_HASH = '8c823a8bb07954d9e75110f144f1dac8071e0478dfa8132954cfd434934b7210';
const LIVIANOS: ParametrosDeArgon2 = { memoriaKib: 8 * 1024, iteraciones: 1, paralelismo: 1 };
const credenciales = new Credenciales(LIVIANOS, 2);

const conBase = (prueba: (base: Kysely<TablasAplicacion>) => Promise<void>) =>
  conBaseDePrueba<TablasAplicacion>(migracionesAplicacion, prueba);

/** Lo que hace el emisor antes del onboarding: reserva y entrega. Devuelve el ticket. */
async function emitir(base: Kysely<TablasAplicacion>, pseudonimo: string, ahora = AHORA) {
  const idFlujo = randomBytes(16).toString('hex');
  const anonId = randomBytes(32);
  await reservar(base, { idFlujo, pseudonimo, ahora, duracionMs: 10 * MINUTO });
  const entrega = await entregar(base, { idFlujo, pseudonimo, anonId: anonId.toString('hex'), ahora, plazoMs: 30 * MINUTO });
  if (entrega.resultado !== 'entregado') throw new Error('se esperaba la entrega');
  return { idFlujo, anonId, ticket: entrega.ticket };
}

/** Emisión y registro completos de un ciudadano. */
async function registrarCiudadano(base: Kysely<TablasAplicacion>, pseudonimo: string, hash = HASH) {
  const { ticket, anonId } = await emitir(base, pseudonimo);
  const pendiente = (await canjearTicket(base, ticket, AHORA))!;
  const claves = (await registrar(base, credenciales, pendiente, hash, () => AHORA))!;
  return { anonId, claves };
}

/** Transacción que escribió cada fila de la tabla: sirve para ver qué filas se tocaron. */
async function transacciones(base: Kysely<TablasAplicacion>, tabla: 'ciudadanos' | 'reservas' | 'propuestas' | 'apoyos') {
  const { rows } = await sql<{ transaccion: string }>`select xmin::text as transaccion from ${sql.table(tabla)} order by ctid`.execute(base);
  return rows.map((fila) => fila.transaccion);
}

describe.skipIf(!hayBaseDePrueba)('ticket del registro pendiente (P-0026)', () => {
  it('se canjea una sola vez y devuelve el registro pendiente', () =>
    conBase(async (base) => {
      const { ticket, idFlujo, anonId } = await emitir(base, 'Lobo Azul 714');
      const pendiente = await canjearTicket(base, ticket, mas(1));
      expect(pendiente).toEqual({ idFlujo, pseudonimo: 'Lobo Azul 714', anonId });
      expect(await canjearTicket(base, ticket, mas(1))).toBeUndefined();
      // El registro pendiente sigue vigente después del canje, hasta que vence su plazo.
      expect(await registroPendiente(base, idFlujo, mas(29))).toEqual(pendiente);
      expect(await registroPendiente(base, idFlujo, mas(30))).toBeUndefined();
    }));

  it('no se canjea un ticket vencido, desconocido o vacío', () =>
    conBase(async (base) => {
      const { ticket } = await emitir(base, 'Lobo Azul 714');
      expect(await canjearTicket(base, ticket, mas(30))).toBeUndefined();
      expect(await canjearTicket(base, randomBytes(32).toString('base64url'), AHORA)).toBeUndefined();
      expect(await canjearTicket(base, '', AHORA)).toBeUndefined();
      // Una reserva sin entrega no tiene ticket: no hay nada que canjear.
      const idFlujo = randomBytes(16).toString('hex');
      await reservar(base, { idFlujo, pseudonimo: 'Puma Leal 84', ahora: AHORA, duracionMs: 10 * MINUTO });
      expect(await registroPendiente(base, idFlujo, AHORA)).toBeUndefined();
    }));
});

describe.skipIf(!hayBaseDePrueba)('registro del ciudadano (F-AP-01)', () => {
  it('la tabla no tiene secuencias, fecha de alta ni ninguna marca de tiempo', () =>
    conBase(async (base) => {
      const { rows } = await sql<{ column_name: string; data_type: string; column_default: string | null }>`
        select column_name, data_type, column_default from information_schema.columns
        where table_schema = current_schema() and table_name = 'ciudadanos' order by column_name`.execute(base);
      expect(rows.map((columna) => `${columna.column_name}:${columna.data_type}`)).toEqual([
        'anon_id:bytea',
        'argon2_iteraciones:integer',
        'argon2_memoria_kib:integer',
        'argon2_paralelismo:integer',
        'clave_envuelta:bytea',
        'pseudonimo:text',
        'pseudonimo_normalizado:text',
        'salt:bytea',
        'tc_version_aceptada:text',
        'tutorial_completado:boolean',
        'verificador:bytea',
      ]);
      expect(rows.every((columna) => columna.column_default === null)).toBe(true);
    }));

  it('el alta consume el registro pendiente y guarda el definitivo, sin el identificador del flujo', () =>
    conBase(async (base) => {
      const { ticket, idFlujo, anonId } = await emitir(base, 'Lobo Azul 714');
      const pendiente = (await canjearTicket(base, ticket, AHORA))!;
      const claves = await registrar(base, credenciales, pendiente, HASH, () => mas(5));
      expect(claves!.claveDeApoyos).toHaveLength(32);

      expect(await base.selectFrom('reservas').selectAll().execute()).toEqual([]);
      const [fila] = await base.selectFrom('ciudadanos').selectAll().execute();
      expect(fila).toMatchObject({
        pseudonimo_normalizado: 'loboazul714',
        pseudonimo: 'Lobo Azul 714',
        argon2_memoria_kib: LIVIANOS.memoriaKib,
        tutorial_completado: false,
        tc_version_aceptada: null,
      });
      expect(fila!.anon_id.equals(anonId)).toBe(true);
      expect(fila!.verificador).toHaveLength(32);
      const guardado = JSON.stringify(fila);
      expect(guardado).not.toContain(idFlujo);
      expect(guardado).not.toContain(HASH);
    }));

  it('con el plazo del registro pendiente vencido no guarda nada', () =>
    conBase(async (base) => {
      const { ticket } = await emitir(base, 'Lobo Azul 714');
      const pendiente = (await canjearTicket(base, ticket, mas(29)))!;
      expect(await registrar(base, credenciales, pendiente, HASH, () => mas(30))).toBeUndefined();
      expect(await base.selectFrom('ciudadanos').selectAll().execute()).toEqual([]);
    }));

  it('el mismo registro pendiente no da de alta dos veces', () =>
    conBase(async (base) => {
      const { ticket } = await emitir(base, 'Lobo Azul 714');
      const pendiente = (await canjearTicket(base, ticket, AHORA))!;
      const resultados = await Promise.all([
        registrar(base, credenciales, pendiente, HASH, () => AHORA),
        registrar(base, credenciales, pendiente, OTRO_HASH, () => AHORA),
      ]);
      expect(resultados.filter(Boolean)).toHaveLength(1);
      expect(await base.selectFrom('ciudadanos').selectAll().execute()).toHaveLength(1);
    }));

  it('el pseudónimo de un ciudadano registrado no vuelve a estar disponible', () =>
    conBase(async (base) => {
      await registrarCiudadano(base, 'Lobo Azul 714');
      const idFlujo = randomBytes(16).toString('hex');
      const pedido = { idFlujo, ahora: mas(120), duracionMs: 10 * MINUTO };
      expect(await reservar(base, { ...pedido, pseudonimo: 'lobo azul 714' })).toBe('ocupado');
      expect(await base.selectFrom('reservas').selectAll().execute()).toEqual([]);
      expect(await reservar(base, { ...pedido, pseudonimo: 'Lobo Azul 715' })).toBe('libre');
      // Tampoco por una entrega cuya reserva venció.
      expect(
        await entregar(base, {
          idFlujo: randomBytes(16).toString('hex'),
          pseudonimo: 'Lobo Azul 714',
          anonId: randomBytes(32).toString('hex'),
          ahora: mas(120),
          plazoMs: 30 * MINUTO,
        }),
      ).toEqual({ resultado: 'colision' });
    }));

  it('los hitos del onboarding se guardan en el registro', () =>
    conBase(async (base) => {
      const { anonId } = await registrarCiudadano(base, 'Lobo Azul 714');
      await marcarTutorialCompletado(base, anonId);
      expect(await buscarCiudadano(base, 'Lobo Azul 714')).toMatchObject({ tutorialCompletado: true, tcVersionAceptada: null });
      await aceptarTerminos(base, anonId, '2026-12-01');
      expect(await buscarCiudadano(base, 'Lobo Azul 714')).toMatchObject({ tutorialCompletado: true, tcVersionAceptada: '2026-12-01' });
    }));
});

describe.skipIf(!hayBaseDePrueba)('ingreso (F-AP-02)', () => {
  it('con la identidad y la frase correctas, devuelve las mismas claves que el registro', () =>
    conBase(async (base) => {
      const { anonId, claves } = await registrarCiudadano(base, 'Águila Carmesí 23A');
      for (const escrito of ['Águila Carmesí 23A', 'aguila carmesi 23a', 'aguilacarmesi23a', ' AGUILA_carmesi-23A ']) {
        const ingreso = await ingresar(base, credenciales, escrito, HASH);
        expect(ingreso, escrito).toBeDefined();
        expect(ingreso!.ciudadano).toEqual({
          pseudonimo: 'Águila Carmesí 23A',
          anonId,
          tutorialCompletado: false,
          tcVersionAceptada: null,
        });
        expect(ingreso!.claves.claveDeApoyos.equals(claves.claveDeApoyos)).toBe(true);
        expect(ingreso!.claves.claveDeCupo.equals(claves.claveDeCupo)).toBe(true);
      }
    }));

  it('no distingue una identidad que no existe de una frase incorrecta', () =>
    conBase(async (base) => {
      await registrarCiudadano(base, 'Lobo Azul 714');
      expect(await ingresar(base, credenciales, 'Lobo Azul 714', OTRO_HASH)).toBeUndefined();
      expect(await ingresar(base, credenciales, 'Lobo Azul 715', HASH)).toBeUndefined();
      expect(await ingresar(base, credenciales, '', HASH)).toBeUndefined();
    }));

  it('dos ciudadanos con la misma frase tienen claves distintas', () =>
    conBase(async (base) => {
      const uno = await registrarCiudadano(base, 'Lobo Azul 714');
      const otro = await registrarCiudadano(base, 'Puma Leal 84');
      expect(uno.claves.claveDeApoyos.equals(otro.claves.claveDeApoyos)).toBe(false);
    }));

  it('el ingreso no escribe el registro del ciudadano (P-0030)', () =>
    conBase(async (base) => {
      await registrarCiudadano(base, 'Lobo Azul 714');
      const antes = await transacciones(base, 'ciudadanos');
      await ingresar(base, credenciales, 'Lobo Azul 714', HASH);
      await ingresar(base, credenciales, 'Lobo Azul 714', OTRO_HASH);
      expect(await transacciones(base, 'ciudadanos')).toEqual(antes);
    }));

  it('el re-hasheo actualiza solo el registro del ciudadano y conserva sus claves', () =>
    conBase(async (base) => {
      const { claves } = await registrarCiudadano(base, 'Lobo Azul 714');
      await registrarCiudadano(base, 'Puma Leal 84');
      const antes = await base.selectFrom('ciudadanos').selectAll().orderBy('pseudonimo').execute();
      const escriturasAntes = await transacciones(base, 'ciudadanos');
      const propuestasAntes = await transacciones(base, 'propuestas');

      const nuevos: ParametrosDeArgon2 = { memoriaKib: 16 * 1024, iteraciones: 2, paralelismo: 1 };
      const vigentes = new Credenciales(nuevos, 2);
      const ingreso = await ingresar(base, vigentes, 'Lobo Azul 714', HASH);
      expect(ingreso!.claves.claveDeApoyos.equals(claves.claveDeApoyos)).toBe(true);

      const despues = await base.selectFrom('ciudadanos').selectAll().orderBy('pseudonimo').execute();
      // El registro re-hasheado cambió de parámetros, salt, verificador y envoltura...
      expect(despues[0]).toMatchObject({ argon2_memoria_kib: nuevos.memoriaKib, argon2_iteraciones: 2 });
      expect(despues[0]!.salt.equals(antes[0]!.salt)).toBe(false);
      expect(despues[0]!.verificador.equals(antes[0]!.verificador)).toBe(false);
      expect(despues[0]!.clave_envuelta.equals(antes[0]!.clave_envuelta)).toBe(false);
      // ...y nada más: ni el otro ciudadano ni ninguna tabla de actividad.
      expect(despues[1]).toEqual(antes[1]);
      expect((await transacciones(base, 'ciudadanos')).filter((t) => !escriturasAntes.includes(t))).toHaveLength(1);
      expect(await transacciones(base, 'propuestas')).toEqual(propuestasAntes);

      // El ingreso siguiente ya no re-hashea, y la frase sigue siendo la misma.
      const estable = await transacciones(base, 'ciudadanos');
      expect((await ingresar(base, vigentes, 'Lobo Azul 714', HASH))!.claves.claveDeCupo.equals(claves.claveDeCupo)).toBe(true);
      expect(await transacciones(base, 'ciudadanos')).toEqual(estable);
      expect(await ingresar(base, vigentes, 'Lobo Azul 714', OTRO_HASH)).toBeUndefined();
    }));
});
