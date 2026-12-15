// Pruebas del canal del protocolo de emisión (DI-0006) con conexiones TLS reales. Las claves
// y los certificados se generan en cada corrida con la misma herramienta que usa el operador.
import type { ServerType } from '@hono/node-server';
import { request } from 'node:https';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RelojManual } from '../reloj';
import {
  CanalNoDisponible,
  crearClienteDelCanal,
  RechazoDelCanal,
  type ClienteDelCanal,
  type PoliticaDeReintentos,
} from './cliente';
import {
  esAceptado,
  leerMaterialDelCanal,
  NOMBRE_DE_LA_APLICACION,
  NOMBRE_DEL_EMISOR,
  type MaterialDelCanal,
} from './material';
import {
  generarIdentidad,
  levantarPuerto,
  materialDePrueba,
  type Identidad,
  type PuertoDePrueba,
} from './prueba_canal';
import { aLoSumoUnaVezPorMinuto, crearAppDelCanal } from './servidor';

const enBase64 = (texto: string) => Buffer.from(texto, 'utf8').toString('base64');
const RAPIDA: PoliticaDeReintentos = { pausasMs: [10, 20, 30], plazoTotalMs: 2000, tiempoPorIntentoMs: 500 };
const generar = generarIdentidad;
const material = materialDePrueba;

/** Levanta un puerto del protocolo con una operación de eco y otra que falla las veces que se le indique. */
function levantar(mat: MaterialDelCanal): Promise<PuertoDePrueba> {
  let fallasPendientes = 0;
  const app = crearAppDelCanal({ material: mat });
  app.post('/eco', async (c) => c.json(await c.req.json()));
  app.post('/armar', async (c) => {
    fallasPendientes = ((await c.req.json()) as { fallas: number }).fallas;
    return c.json({ resultado: 'ok' });
  });
  app.post('/inestable', (c) => {
    if (fallasPendientes > 0) {
      fallasPendientes--;
      return c.json({ error: 'no_disponible' }, 503);
    }
    return c.json({ resultado: 'ok' });
  });
  app.post('/invalido', (c) => c.json({ error: 'pedido_invalido' }, 400));
  return levantarPuerto(app, mat);
}

/** Un pedido directo, sin el cliente del canal, para probar lo que el puerto rechaza. */
function pedidoDirecto(url: string, opciones: Record<string, unknown>): Promise<number> {
  return new Promise((resolver, rechazar) => {
    const pedido = request(new URL('/canal', url), { method: 'GET', timeout: 2000, ...opciones }, (respuesta) => {
      respuesta.resume();
      respuesta.on('end', () => resolver(respuesta.statusCode ?? 0));
    });
    pedido.on('timeout', () => pedido.destroy(new Error('Tiempo agotado')));
    pedido.on('error', rechazar);
    pedido.end();
  });
}

describe('canal del protocolo de emisión', () => {
  let emisor: Identidad;
  let aplicacion: Identidad;
  /** Otra clave que se presenta con el mismo nombre que el emisor. */
  let intruso: Identidad;
  let puertoDeLaAplicacion: PuertoDePrueba;
  let clienteDelEmisor: ClienteDelCanal;
  const abiertos: { servidores: ServerType[]; clientes: ClienteDelCanal[] } = { servidores: [], clientes: [] };

  beforeAll(async () => {
    emisor = generar('emisor');
    aplicacion = generar('aplicacion');
    intruso = generar('emisor');
    puertoDeLaAplicacion = await levantar(material(aplicacion, [emisor]));
    abiertos.servidores.push(puertoDeLaAplicacion.servidor);
    clienteDelEmisor = crearClienteDelCanal({
      material: material(emisor, [aplicacion]),
      url: puertoDeLaAplicacion.url,
      nombreEsperado: NOMBRE_DE_LA_APLICACION,
      reintentos: RAPIDA,
    });
    abiertos.clientes.push(clienteDelEmisor);
  });

  afterAll(() => {
    for (const cliente of abiertos.clientes) cliente.cerrar();
    for (const servidor of abiertos.servidores) servidor.close();
  });

  it('con los certificados de cada lado, la operación llega y responde', async () => {
    await expect(clienteDelEmisor.comprobar()).resolves.toBeUndefined();
    await expect(clienteDelEmisor.invocar('/eco', { id_flujo: 'abc' })).resolves.toEqual({ id_flujo: 'abc' });
  });

  it('el puerto rechaza una conexión sin certificado de cliente', async () => {
    const antes = puertoDeLaAplicacion.rechazos();
    await expect(
      pedidoDirecto(puertoDeLaAplicacion.url, { ca: aplicacion.certificado, servername: NOMBRE_DE_LA_APLICACION }),
    ).rejects.toThrow();
    expect(puertoDeLaAplicacion.rechazos()).toBeGreaterThan(antes);
  });

  it('el puerto rechaza un certificado que no está en la lista, aunque lleve el nombre del emisor', async () => {
    const cliente = crearClienteDelCanal({
      material: material(intruso, [aplicacion]),
      url: puertoDeLaAplicacion.url,
      nombreEsperado: NOMBRE_DE_LA_APLICACION,
      reintentos: RAPIDA,
    });
    abiertos.clientes.push(cliente);
    await expect(cliente.comprobar()).rejects.toThrow();
    await expect(cliente.invocar('/eco', {})).rejects.toBeInstanceOf(CanalNoDisponible);
  });

  it('el puerto no acepta versiones de TLS anteriores a la 1.3', async () => {
    await expect(
      pedidoDirecto(puertoDeLaAplicacion.url, {
        key: emisor.clave,
        cert: emisor.certificado,
        ca: aplicacion.certificado,
        servername: NOMBRE_DE_LA_APLICACION,
        maxVersion: 'TLSv1.2',
      }),
    ).rejects.toThrow();
  });

  it('quien llama rechaza a un servidor con un certificado que no está en su lista', async () => {
    // Un servidor con otra clave, que se presenta con el nombre de la aplicación.
    const impostora = generar('aplicacion');
    const puerto = await levantar(material(impostora, [emisor]));
    abiertos.servidores.push(puerto.servidor);
    const cliente = crearClienteDelCanal({
      material: material(emisor, [aplicacion]),
      url: puerto.url,
      nombreEsperado: NOMBRE_DE_LA_APLICACION,
      reintentos: RAPIDA,
    });
    abiertos.clientes.push(cliente);
    await expect(cliente.comprobar()).rejects.toThrow();
  });

  it('quien llama rechaza un certificado de la lista si no lleva el nombre esperado', async () => {
    // La aplicación espera al emisor, pero del otro lado atiende otra aplicación con un
    // certificado que, por error de configuración, está en su lista.
    const otra = generar('aplicacion');
    const puerto = await levantar(material(otra, [aplicacion]));
    abiertos.servidores.push(puerto.servidor);
    const cliente = crearClienteDelCanal({
      material: material(aplicacion, [otra]),
      url: puerto.url,
      nombreEsperado: NOMBRE_DEL_EMISOR,
      reintentos: RAPIDA,
    });
    abiertos.clientes.push(cliente);
    await expect(cliente.comprobar()).rejects.toThrow(/emisor\.internal|altname|Hostname/i);
  });

  it('durante una renovación se aceptan el certificado vigente y el nuevo', async () => {
    const nuevo = generar('emisor');
    const puerto = await levantar(material(aplicacion, [emisor, nuevo]));
    abiertos.servidores.push(puerto.servidor);
    for (const identidad of [emisor, nuevo]) {
      const cliente = crearClienteDelCanal({
        material: material(identidad, [aplicacion]),
        url: puerto.url,
        nombreEsperado: NOMBRE_DE_LA_APLICACION,
        reintentos: RAPIDA,
      });
      abiertos.clientes.push(cliente);
      await expect(cliente.comprobar()).resolves.toBeUndefined();
    }
  });

  it('reintenta una operación que falla de forma transitoria', async () => {
    await clienteDelEmisor.invocar('/armar', { fallas: 2 });
    await expect(clienteDelEmisor.invocar('/inestable', {})).resolves.toEqual({ resultado: 'ok' });
  });

  it('deja de reintentar cuando se agotan las pausas o el plazo', async () => {
    await clienteDelEmisor.invocar('/armar', { fallas: 50 });
    await expect(clienteDelEmisor.invocar('/inestable', {})).rejects.toBeInstanceOf(CanalNoDisponible);
    const sinNadie = crearClienteDelCanal({
      material: material(emisor, [aplicacion]),
      url: 'https://127.0.0.1:9',
      nombreEsperado: NOMBRE_DE_LA_APLICACION,
      reintentos: { pausasMs: [10], repetirUltima: true, plazoTotalMs: 200, tiempoPorIntentoMs: 100 },
    });
    abiertos.clientes.push(sinNadie);
    const inicio = Date.now();
    await expect(sinNadie.invocar('/eco', {})).rejects.toBeInstanceOf(CanalNoDisponible);
    expect(Date.now() - inicio).toBeLessThan(1500);
  });

  it('no reintenta un rechazo definitivo', async () => {
    await expect(clienteDelEmisor.invocar('/invalido', {})).rejects.toBeInstanceOf(RechazoDelCanal);
    await expect(clienteDelEmisor.invocar('/no-existe', {})).rejects.toMatchObject({ estado: 404 });
  });

  it('la dirección interna debe ser https', () => {
    expect(() =>
      crearClienteDelCanal({
        material: material(emisor, [aplicacion]),
        url: 'http://aplicacion:3443',
        nombreEsperado: NOMBRE_DE_LA_APLICACION,
      }),
    ).toThrow(/https/);
  });
});

describe('clave y certificados del canal', () => {
  const emisor = generar('emisor');
  const aplicacion = generar('aplicacion');
  const valores = {
    clavePrivada: enBase64(emisor.clave),
    certificado: enBase64(emisor.certificado),
    aceptados: enBase64(aplicacion.certificado),
    variableDeAceptados: 'CANAL_CERTIFICADOS_APLICACION',
  };

  it('lee la clave, el certificado propio y los aceptados', () => {
    const mat = leerMaterialDelCanal(valores);
    expect(mat.aceptados).toHaveLength(1);
    expect(mat.vence.getTime()).toBeGreaterThan(Date.now() + 300 * 86_400_000);
  });

  it('no arranca si la clave no corresponde al certificado', () => {
    expect(() => leerMaterialDelCanal({ ...valores, clavePrivada: enBase64(aplicacion.clave) })).toThrow(
      'CANAL_CLAVE_PRIVADA no corresponde a CANAL_CERTIFICADO',
    );
  });

  it('no arranca si falta la lista de aceptados o tiene más de dos', () => {
    expect(() => leerMaterialDelCanal({ ...valores, aceptados: '' })).toThrow('CANAL_CERTIFICADOS_APLICACION');
    const tres = enBase64([aplicacion, aplicacion, aplicacion].map((a) => a.certificado).join('\n'));
    expect(() => leerMaterialDelCanal({ ...valores, aceptados: tres })).toThrow('uno o dos certificados');
  });

  it('no arranca con un valor que no es un PEM en base64, y no lo repite en el error', () => {
    for (const clavePrivada of [emisor.clave, 'no es base64 !!', enBase64('texto cualquiera')]) {
      let mensaje = '';
      try {
        leerMaterialDelCanal({ ...valores, clavePrivada });
      } catch (error) {
        mensaje = (error as Error).message;
      }
      expect(mensaje).toContain('CANAL_CLAVE_PRIVADA');
      expect(mensaje).not.toContain(clavePrivada.slice(0, 20));
    }
  });

  it('acepta solo el certificado exacto de la lista', () => {
    const mat = leerMaterialDelCanal(valores);
    expect(esAceptado(mat, mat.aceptadosDer[0])).toBe(true);
    expect(esAceptado(mat, leerMaterialDelCanal({ ...valores, aceptados: enBase64(emisor.certificado) }).aceptadosDer[0])).toBe(false);
    expect(esAceptado(mat, undefined)).toBe(false);
    expect(esAceptado(mat, Buffer.alloc(0))).toBe(false);
  });
});

describe('aviso de conexiones rechazadas', () => {
  it('se registra a lo sumo una vez por minuto', () => {
    const reloj = new RelojManual(new Date('2026-12-10T10:00:05Z'));
    let avisos = 0;
    const avisar = aLoSumoUnaVezPorMinuto(reloj, () => avisos++);
    for (let i = 0; i < 100; i++) avisar();
    expect(avisos).toBe(1);
    reloj.fijar(new Date('2026-12-10T10:00:59Z'));
    avisar();
    expect(avisos).toBe(1);
    reloj.fijar(new Date('2026-12-10T10:01:00Z'));
    avisar();
    avisar();
    expect(avisos).toBe(2);
  });
});
