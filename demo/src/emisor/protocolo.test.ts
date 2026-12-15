// Prueba de la operación Confirmar (P-0026, P-0031) por el canal real, con mTLS.
import type { ServerType } from '@hono/node-server';
import { randomBytes } from 'node:crypto';
import type { Kysely } from 'kysely';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearClienteDelCanal, RechazoDelCanal, type ClienteDelCanal } from '../comun/canal/cliente';
import { NOMBRE_DEL_EMISOR } from '../comun/canal/material';
import { generarIdentidad, levantarPuerto, materialDePrueba } from '../comun/canal/prueba_canal';
import { OPERACIONES, type RespuestaDeConfirmacion } from '../comun/canal/protocolo';
import { crearAppDelCanal } from '../comun/canal/servidor';
import { MS_POR_HORA, RelojManual } from '../comun/reloj';
import { RegistroDeEmisiones } from './dominio/emisiones';
import { nuevoIdDeFlujo } from './dominio/identificadores';
import { EmisionesPendientes } from './dominio/pendientes';
import type { TablasEmisor } from './esquema';
import { montarProtocoloEmisor } from './protocolo';

describe('estado pendiente del emisor (P-0026)', () => {
  it('entrega el anon_seed una sola vez y recuerda que el flujo se confirmó', () => {
    const reloj = new RelojManual(new Date('2026-12-10T15:00:00Z'));
    const pendientes = new EmisionesPendientes(reloj, MS_POR_HORA);
    const anonSeed = randomBytes(32);
    const idFlujo = nuevoIdDeFlujo();
    pendientes.agregar(idFlujo, anonSeed);
    expect((pendientes.confirmar(idFlujo) as Buffer).equals(anonSeed)).toBe(true);
    expect(pendientes.cantidad).toBe(0);
    expect(pendientes.confirmar(idFlujo)).toBe('repetida');
    expect(pendientes.confirmar(nuevoIdDeFlujo())).toBeUndefined();
  });

  it('descarta lo que venció', () => {
    const reloj = new RelojManual(new Date('2026-12-10T15:00:00Z'));
    const pendientes = new EmisionesPendientes(reloj, MS_POR_HORA);
    const [vencido, confirmado, olvidado] = [nuevoIdDeFlujo(), nuevoIdDeFlujo(), nuevoIdDeFlujo()];
    pendientes.agregar(vencido, randomBytes(32));
    pendientes.agregar(confirmado, randomBytes(32));
    pendientes.agregar(olvidado, randomBytes(32));
    pendientes.confirmar(confirmado);
    reloj.fijar(new Date('2026-12-10T16:00:00Z'));
    expect(pendientes.confirmar(vencido)).toBeUndefined();
    expect(pendientes.confirmar(confirmado)).toBeUndefined();
    pendientes.purgar();
    expect(pendientes.cantidad).toBe(0);
  });
});

describe('operación Confirmar del emisor', () => {
  const reloj = new RelojManual(new Date('2026-12-10T15:00:00Z'));
  const pendientes = new EmisionesPendientes(reloj, MS_POR_HORA);
  // El lote abierto vive en memoria: estas pruebas no llegan a la base.
  const emisiones = new RegistroDeEmisiones({
    base: undefined as unknown as Kysely<TablasEmisor>,
    reloj,
    zonaHoraria: 'America/Argentina/Buenos_Aires',
    tamanoMinimo: 10,
    plazoMaximoDias: 7,
  });
  let confirmadas = 0;
  let servidor: ServerType;
  let aplicacion: ClienteDelCanal;

  beforeAll(async () => {
    const [emisor, app] = [generarIdentidad('emisor'), generarIdentidad('aplicacion')];
    const material = materialDePrueba(emisor, [app]);
    const appDelProtocolo = crearAppDelCanal({ material });
    montarProtocoloEmisor(appDelProtocolo, { pendientes, emisiones, alConfirmar: () => confirmadas++ });
    const puerto = await levantarPuerto(appDelProtocolo, material);
    servidor = puerto.servidor;
    aplicacion = crearClienteDelCanal({
      material: materialDePrueba(app, [emisor]),
      url: puerto.url,
      nombreEsperado: NOMBRE_DEL_EMISOR,
    });
  });
  afterAll(() => {
    aplicacion.cerrar();
    servidor.close();
  });

  const confirmar = (id_flujo: unknown) =>
    aplicacion.invocar<RespuestaDeConfirmacion>(OPERACIONES.confirmar, { id_flujo });

  it('con un flujo pendiente, agrega el anon_seed al lote abierto y descarta el estado pendiente', async () => {
    const anonSeed = randomBytes(32);
    const idFlujo = nuevoIdDeFlujo();
    pendientes.agregar(idFlujo, anonSeed);
    expect(await confirmar(idFlujo)).toEqual({ resultado: 'ok' });
    expect(pendientes.cantidad).toBe(0);
    expect(emisiones.pendientesDeGuardar).toBe(1);
    expect(await emisiones.fechaDeEmision(anonSeed)).toBe('2026-12-10');
    expect(confirmadas).toBe(1);
  });

  it('una confirmación repetida responde ok sin contar otra emisión', async () => {
    const idFlujo = nuevoIdDeFlujo();
    pendientes.agregar(idFlujo, randomBytes(32));
    const antes = { lote: emisiones.pendientesDeGuardar, confirmadas };
    expect(await confirmar(idFlujo)).toEqual({ resultado: 'ok' });
    expect(await confirmar(idFlujo)).toEqual({ resultado: 'ok' });
    expect(emisiones.pendientesDeGuardar).toBe(antes.lote + 1);
    expect(confirmadas).toBe(antes.confirmadas + 1);
  });

  it('con un flujo desconocido responde desconocido y no consume nada', async () => {
    const antes = emisiones.pendientesDeGuardar;
    expect(await confirmar(nuevoIdDeFlujo())).toEqual({ resultado: 'desconocido' });
    expect(emisiones.pendientesDeGuardar).toBe(antes);
  });

  it('rechaza un pedido mal formado', async () => {
    for (const idFlujo of [undefined, 'no-es-un-id', 42, 'A'.repeat(32)]) {
      await expect(confirmar(idFlujo)).rejects.toMatchObject({ estado: 400 });
    }
    await expect(aplicacion.invocar(OPERACIONES.confirmar, [])).rejects.toBeInstanceOf(RechazoDelCanal);
  });
});
