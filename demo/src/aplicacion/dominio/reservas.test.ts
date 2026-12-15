// Pruebas de las reservas de pseudónimos y de la entrega (P-0025, P-0026). Usan PostgreSQL.
import { createHash, randomBytes } from 'node:crypto';
import type { ServerType } from '@hono/node-server';
import type { Kysely } from 'kysely';
import { describe, expect, it } from 'vitest';
import { crearClienteDelCanal } from '../../comun/canal/cliente';
import { NOMBRE_DE_LA_APLICACION } from '../../comun/canal/material';
import { FlujoInconsistente } from '../../comun/canal/pedidos';
import { generarIdentidad, levantarPuerto, materialDePrueba } from '../../comun/canal/prueba_canal';
import {
  OPERACIONES,
  type RespuestaDeEntrega,
  type RespuestaDeLiberacion,
  type RespuestaDeReserva,
} from '../../comun/canal/protocolo';
import { crearAppDelCanal } from '../../comun/canal/servidor';
import { conBaseDePrueba, hayBaseDePrueba } from '../../comun/prueba_base';
import { RelojManual } from '../../comun/reloj';
import type { TablasAplicacion } from '../esquema';
import { migracionesAplicacion } from '../migraciones';
import { montarProtocoloAplicacion } from '../protocolo';
import { entregar, liberar, purgarReservasVencidas, reservar } from './reservas';

const MINUTO = 60_000;
const AHORA = new Date('2026-12-10T15:00:00Z');
const mas = (minutos: number) => new Date(AHORA.getTime() + minutos * MINUTO);
const flujo = () => randomBytes(16).toString('hex');
const anonId = () => randomBytes(32).toString('hex');

const conBase = (prueba: (base: Kysely<TablasAplicacion>) => Promise<void>) =>
  conBaseDePrueba<TablasAplicacion>(migracionesAplicacion, prueba);
const filas = (base: Kysely<TablasAplicacion>) => base.selectFrom('reservas').selectAll().orderBy('pseudonimo').execute();
const pedirReserva = (base: Kysely<TablasAplicacion>, idFlujo: string, pseudonimo: string, ahora = AHORA) =>
  reservar(base, { idFlujo, pseudonimo, ahora, duracionMs: 10 * MINUTO });
const pedirEntrega = (base: Kysely<TablasAplicacion>, idFlujo: string, pseudonimo: string, anon: string, ahora = AHORA) =>
  entregar(base, { idFlujo, pseudonimo, anonId: anon, ahora, plazoMs: 30 * MINUTO });

describe.skipIf(!hayBaseDePrueba)('reserva de pseudónimos (P-0025)', () => {
  it('un pseudónimo libre queda reservado para el flujo, con su vencimiento', () =>
    conBase(async (base) => {
      const idFlujo = flujo();
      expect(await pedirReserva(base, idFlujo, 'Lobo Azul 714')).toBe('libre');
      expect(await filas(base)).toEqual([
        {
          pseudonimo_normalizado: 'loboazul714',
          pseudonimo: 'Lobo Azul 714',
          id_flujo: idFlujo,
          vence: mas(10),
          anon_id: null,
          ticket: null,
        },
      ]);
    }));

  it('la unicidad vale sobre la forma normalizada', () =>
    conBase(async (base) => {
      expect(await pedirReserva(base, flujo(), 'Águila Carmesí 23A')).toBe('libre');
      for (const variante of ['Águila Carmesí 23A', 'aguila carmesi 23a', 'AGUILA_carmesi-23A']) {
        expect(await pedirReserva(base, flujo(), variante), variante).toBe('ocupado');
      }
      expect(await pedirReserva(base, flujo(), 'Águila Carmesí 23')).toBe('libre');
    }));

  it('una reserva vencida deja libre el pseudónimo', () =>
    conBase(async (base) => {
      const otro = flujo();
      await pedirReserva(base, flujo(), 'Lobo Azul 714');
      expect(await pedirReserva(base, otro, 'Lobo Azul 714', mas(9))).toBe('ocupado');
      expect(await pedirReserva(base, otro, 'Lobo Azul 714', mas(10))).toBe('libre');
      expect((await filas(base)).map((fila) => fila.id_flujo)).toEqual([otro]);
    }));

  it('un flujo tiene una sola reserva: la nueva reemplaza a la anterior', () =>
    conBase(async (base) => {
      const idFlujo = flujo();
      await pedirReserva(base, idFlujo, 'Lobo Azul 714');
      expect(await pedirReserva(base, idFlujo, 'Puma Leal 84')).toBe('libre');
      expect((await filas(base)).map((fila) => fila.pseudonimo)).toEqual(['Puma Leal 84']);
      expect(await pedirReserva(base, flujo(), 'Lobo Azul 714')).toBe('libre');
    }));

  it('repetir la misma reserva responde libre', () =>
    conBase(async (base) => {
      const idFlujo = flujo();
      await pedirReserva(base, idFlujo, 'Lobo Azul 714');
      expect(await pedirReserva(base, idFlujo, 'Lobo Azul 714', mas(3))).toBe('libre');
      expect((await filas(base))[0]!.vence).toEqual(mas(13));
    }));

  it('si el candidato está ocupado, no queda ninguna reserva a nombre del flujo', () =>
    conBase(async (base) => {
      const idFlujo = flujo();
      await pedirReserva(base, flujo(), 'Lobo Azul 714');
      expect(await pedirReserva(base, idFlujo, 'Lobo Azul 714')).toBe('ocupado');
      expect(await filas(base)).toHaveLength(1);
    }));

  it('dos emisiones simultáneas no pueden reservar el mismo pseudónimo', () =>
    conBase(async (base) => {
      const resultados = await Promise.all(
        Array.from({ length: 8 }, () => pedirReserva(base, flujo(), 'Lobo Azul 714')),
      );
      expect(resultados.filter((resultado) => resultado === 'libre')).toHaveLength(1);
      expect(await filas(base)).toHaveLength(1);
    }));

  it('liberar suelta la reserva del flujo y es inofensivo si no hay ninguna', () =>
    conBase(async (base) => {
      const idFlujo = flujo();
      await pedirReserva(base, idFlujo, 'Lobo Azul 714');
      await liberar(base, idFlujo);
      await liberar(base, idFlujo);
      expect(await filas(base)).toEqual([]);
      expect(await pedirReserva(base, flujo(), 'Lobo Azul 714')).toBe('libre');
    }));

  it('la purga quita solo lo vencido', () =>
    conBase(async (base) => {
      await pedirReserva(base, flujo(), 'Lobo Azul 714');
      await pedirReserva(base, flujo(), 'Puma Leal 84', mas(5));
      expect(await purgarReservasVencidas(base, mas(10))).toBe(1);
      expect((await filas(base)).map((fila) => fila.pseudonimo)).toEqual(['Puma Leal 84']);
    }));
});

describe.skipIf(!hayBaseDePrueba)('entrega (P-0026)', () => {
  it('convierte la reserva en un registro pendiente y devuelve un ticket del que solo se guarda el hash', () =>
    conBase(async (base) => {
      const [idFlujo, anon] = [flujo(), anonId()];
      await pedirReserva(base, idFlujo, 'Lobo Azul 714');
      const resultado = await pedirEntrega(base, idFlujo, 'Lobo Azul 714', anon, mas(4));
      if (resultado.resultado !== 'entregado') throw new Error('se esperaba la entrega');
      // Al menos 128 bits al azar (P-0026): son 256, en base64 para URL.
      expect(resultado.ticket).toMatch(/^[A-Za-z0-9_-]{43}$/);
      const [fila] = await filas(base);
      expect(fila).toMatchObject({ pseudonimo: 'Lobo Azul 714', id_flujo: idFlujo, vence: mas(34) });
      expect(fila!.anon_id!.toString('hex')).toBe(anon);
      expect(fila!.ticket!.equals(createHash('sha256').update(resultado.ticket).digest())).toBe(true);
      expect(JSON.stringify(await filas(base))).not.toContain(resultado.ticket);
    }));

  it('el pseudónimo de un registro pendiente sigue ocupado hasta que vence su plazo', () =>
    conBase(async (base) => {
      const idFlujo = flujo();
      await pedirReserva(base, idFlujo, 'Lobo Azul 714');
      await pedirEntrega(base, idFlujo, 'Lobo Azul 714', anonId());
      expect(await pedirReserva(base, flujo(), 'Lobo Azul 714', mas(29))).toBe('ocupado');
      expect(await pedirReserva(base, flujo(), 'Lobo Azul 714', mas(30))).toBe('libre');
    }));

  it('liberar no toca un registro pendiente', () =>
    conBase(async (base) => {
      const idFlujo = flujo();
      await pedirReserva(base, idFlujo, 'Lobo Azul 714');
      await pedirEntrega(base, idFlujo, 'Lobo Azul 714', anonId());
      await liberar(base, idFlujo);
      expect(await filas(base)).toHaveLength(1);
    }));

  it('con la reserva vencida, entrega igual si nadie tomó el pseudónimo', () =>
    conBase(async (base) => {
      const idFlujo = flujo();
      await pedirReserva(base, idFlujo, 'Lobo Azul 714');
      expect((await pedirEntrega(base, idFlujo, 'Lobo Azul 714', anonId(), mas(15))).resultado).toBe('entregado');
      // También si la purga ya había quitado la reserva vencida.
      const otro = flujo();
      await pedirReserva(base, otro, 'Puma Leal 84');
      await purgarReservasVencidas(base, mas(20));
      expect((await pedirEntrega(base, otro, 'Puma Leal 84', anonId(), mas(20))).resultado).toBe('entregado');
    }));

  it('con la reserva vencida y el pseudónimo tomado por otra emisión, responde colisión', () =>
    conBase(async (base) => {
      const [lento, rapido] = [flujo(), flujo()];
      await pedirReserva(base, lento, 'Lobo Azul 714');
      expect(await pedirReserva(base, rapido, 'Lobo Azul 714', mas(11))).toBe('libre');
      expect(await pedirEntrega(base, lento, 'Lobo Azul 714', anonId(), mas(12))).toEqual({ resultado: 'colision' });
      expect((await filas(base)).map((fila) => fila.id_flujo)).toEqual([rapido]);
      // El flujo que perdió el pseudónimo sigue con uno nuevo.
      expect(await pedirReserva(base, lento, 'Puma Leal 84', mas(12))).toBe('libre');
      expect((await pedirEntrega(base, lento, 'Puma Leal 84', anonId(), mas(13))).resultado).toBe('entregado');
    }));

  it('una entrega repetida da un ticket nuevo e invalida el anterior, sin correr el plazo', () =>
    conBase(async (base) => {
      const [idFlujo, anon] = [flujo(), anonId()];
      await pedirReserva(base, idFlujo, 'Lobo Azul 714');
      const primera = await pedirEntrega(base, idFlujo, 'Lobo Azul 714', anon);
      const segunda = await pedirEntrega(base, idFlujo, 'Lobo Azul 714', anon, mas(1));
      if (primera.resultado !== 'entregado' || segunda.resultado !== 'entregado') throw new Error('se esperaba la entrega');
      expect(segunda.ticket).not.toBe(primera.ticket);
      const [fila] = await filas(base);
      expect(fila!.ticket!.equals(createHash('sha256').update(segunda.ticket).digest())).toBe(true);
      expect(fila!.vence).toEqual(mas(30));
    }));

  it('rechaza una entrega que no corresponde a la reserva del flujo', () =>
    conBase(async (base) => {
      const [idFlujo, anon] = [flujo(), anonId()];
      await pedirReserva(base, idFlujo, 'Lobo Azul 714');
      await expect(pedirEntrega(base, idFlujo, 'Puma Leal 84', anon)).rejects.toBeInstanceOf(FlujoInconsistente);
      await pedirEntrega(base, idFlujo, 'Lobo Azul 714', anon);
      // Ya entregado: ni otro anon_id ni una reserva nueva para el mismo flujo.
      await expect(pedirEntrega(base, idFlujo, 'Lobo Azul 714', anonId())).rejects.toBeInstanceOf(FlujoInconsistente);
      await expect(pedirReserva(base, idFlujo, 'Puma Leal 84')).rejects.toBeInstanceOf(FlujoInconsistente);
      expect((await filas(base)).map((fila) => fila.pseudonimo)).toEqual(['Lobo Azul 714']);
    }));
});

describe.skipIf(!hayBaseDePrueba)('operaciones del protocolo en la aplicación', () => {
  it('Reservar, Liberar y Entregar responden por el canal con mTLS', () =>
    conBase(async (base) => {
      const [aplicacion, emisor] = [generarIdentidad('aplicacion'), generarIdentidad('emisor')];
      const material = materialDePrueba(aplicacion, [emisor]);
      const errores: unknown[] = [];
      const app = crearAppDelCanal({ material, alFallar: (error) => errores.push(error) });
      montarProtocoloAplicacion(app, {
        base,
        reloj: new RelojManual(AHORA),
        reservaMs: 10 * MINUTO,
        plazoRegistroPendienteMs: 30 * MINUTO,
      });
      const puerto = await levantarPuerto(app, material);
      const servidor: ServerType = puerto.servidor;
      const cliente = crearClienteDelCanal({
        material: materialDePrueba(emisor, [aplicacion]),
        url: puerto.url,
        nombreEsperado: NOMBRE_DE_LA_APLICACION,
      });
      try {
        const [id_flujo, otro] = [flujo(), flujo()];
        const reservarPorCanal = (pedido: object) => cliente.invocar<RespuestaDeReserva>(OPERACIONES.reservar, pedido);
        expect(await reservarPorCanal({ id_flujo, pseudonimo: 'Lobo Azul 714' })).toEqual({ resultado: 'libre' });
        expect(await reservarPorCanal({ id_flujo: otro, pseudonimo: 'lobo azul 714' })).toEqual({ resultado: 'ocupado' });
        expect(await cliente.invocar<RespuestaDeLiberacion>(OPERACIONES.liberar, { id_flujo })).toEqual({ resultado: 'ok' });
        expect(await reservarPorCanal({ id_flujo: otro, pseudonimo: 'Lobo Azul 714' })).toEqual({ resultado: 'libre' });

        const entrega = await cliente.invocar<RespuestaDeEntrega>(OPERACIONES.entregar, {
          id_flujo: otro,
          pseudonimo: 'Lobo Azul 714',
          anon_id: anonId(),
        });
        expect(entrega).toMatchObject({ resultado: 'entregado', ticket: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/) });

        // Pedidos mal formados y pedidos que contradicen el estado del flujo.
        for (const pedido of [{}, { id_flujo: 'x', pseudonimo: 'Lobo Azul 714' }, { id_flujo, pseudonimo: '' }, { id_flujo, pseudonimo: 'a'.repeat(65) }]) {
          await expect(reservarPorCanal(pedido)).rejects.toMatchObject({ estado: 400 });
        }
        await expect(
          cliente.invocar(OPERACIONES.entregar, { id_flujo, pseudonimo: 'Lobo Azul 714', anon_id: 'corto' }),
        ).rejects.toMatchObject({ estado: 400 });
        await expect(reservarPorCanal({ id_flujo: otro, pseudonimo: 'Puma Leal 84' })).rejects.toMatchObject({ estado: 409 });
        expect(errores).toEqual([]);
      } finally {
        cliente.cerrar();
        servidor.close();
      }
    }));
});
