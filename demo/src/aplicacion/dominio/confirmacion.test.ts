// Prueba de la confirmación al emisor (P-0026) por el canal real, contra la operación
// Confirmar del emisor.
import type { ServerType } from '@hono/node-server';
import { randomBytes } from 'node:crypto';
import type { Kysely } from 'kysely';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearClienteDelCanal, type ClienteDelCanal, type PoliticaDeReintentos } from '../../comun/canal/cliente';
import { NOMBRE_DEL_EMISOR } from '../../comun/canal/material';
import { generarIdentidad, levantarPuerto, materialDePrueba, type Identidad } from '../../comun/canal/prueba_canal';
import { crearAppDelCanal } from '../../comun/canal/servidor';
import { MS_POR_HORA, RelojManual } from '../../comun/reloj';
import { RegistroDeEmisiones } from '../../emisor/dominio/emisiones';
import { EmisionesPendientes } from '../../emisor/dominio/pendientes';
import type { TablasEmisor } from '../../emisor/esquema';
import { montarProtocoloEmisor } from '../../emisor/protocolo';
import { confirmarAlEmisor, reintentosDeConfirmacion, type FallaDeConfirmacion } from './confirmacion';

const RAPIDA: PoliticaDeReintentos = { pausasMs: [10, 20], repetirUltima: true, plazoTotalMs: 400, tiempoPorIntentoMs: 200 };
const flujo = () => randomBytes(16).toString('hex');

describe('confirmación al emisor (P-0026)', () => {
  const reloj = new RelojManual(new Date('2026-12-10T15:00:00Z'));
  const pendientes = new EmisionesPendientes(reloj, MS_POR_HORA);
  const emisiones = new RegistroDeEmisiones({
    base: undefined as unknown as Kysely<TablasEmisor>,
    reloj,
    zonaHoraria: 'America/Argentina/Buenos_Aires',
    tamanoMinimo: 10,
    plazoMaximoDias: 7,
  });
  let emisor: Identidad;
  let aplicacion: Identidad;
  let servidor: ServerType;
  let cliente: ClienteDelCanal;

  beforeAll(async () => {
    [emisor, aplicacion] = [generarIdentidad('emisor'), generarIdentidad('aplicacion')];
    const material = materialDePrueba(emisor, [aplicacion]);
    const app = crearAppDelCanal({ material });
    montarProtocoloEmisor(app, { pendientes, emisiones, alConfirmar: () => {} });
    const puerto = await levantarPuerto(app, material);
    servidor = puerto.servidor;
    cliente = crearClienteDelCanal({
      material: materialDePrueba(aplicacion, [emisor]),
      url: puerto.url,
      nombreEsperado: NOMBRE_DEL_EMISOR,
    });
  });
  afterAll(() => {
    cliente.cerrar();
    servidor.close();
  });

  it('con un flujo pendiente, el emisor consume el cool-down y no se informa ninguna falla', async () => {
    const [idFlujo, anonSeed] = [flujo(), randomBytes(32)];
    pendientes.agregar(idFlujo, anonSeed);
    const fallas: FallaDeConfirmacion[] = [];
    await confirmarAlEmisor(cliente, idFlujo, RAPIDA, (falla) => fallas.push(falla));
    expect(fallas).toEqual([]);
    expect(await emisiones.fechaDeEmision(anonSeed)).toBe('2026-12-10');
  });

  it('si el emisor no conoce el flujo, informa la falla y deja de reintentar', async () => {
    const fallas: FallaDeConfirmacion[] = [];
    await confirmarAlEmisor(cliente, flujo(), RAPIDA, (falla) => fallas.push(falla));
    expect(fallas).toEqual(['desconocido']);
  });

  it('si el emisor no responde dentro de la ventana, informa la falla', async () => {
    const sinNadie = crearClienteDelCanal({
      material: materialDePrueba(aplicacion, [emisor]),
      url: 'https://127.0.0.1:9',
      nombreEsperado: NOMBRE_DEL_EMISOR,
    });
    const fallas: FallaDeConfirmacion[] = [];
    const inicio = Date.now();
    await confirmarAlEmisor(sinNadie, flujo(), RAPIDA, (falla) => fallas.push(falla));
    sinNadie.cerrar();
    expect(fallas).toEqual(['sin_respuesta']);
    expect(Date.now() - inicio).toBeLessThan(1500);
  });

  it('la ventana por defecto reintenta con pausas crecientes y repite la última', () => {
    const politica = reintentosDeConfirmacion(10 * 60_000);
    expect(politica.plazoTotalMs).toBe(600_000);
    expect(politica.repetirUltima).toBe(true);
    expect([...politica.pausasMs]).toEqual([...politica.pausasMs].sort((a, b) => a - b));
  });
});
