import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { encabezadosDeSeguridad, soloDesdeElPropioSitio } from './http';

describe('pedidos que cambian algo', () => {
  const app = new Hono();
  app.use(soloDesdeElPropioSitio(['/registro/continuar']));
  app.get('/', (c) => c.text('listado'));
  app.post('/salir', (c) => c.text('sesión cerrada'));
  app.post('/registro/continuar', (c) => c.text('ticket recibido'));
  const pedir = (ruta: string, method: string, headers: Record<string, string> = {}) =>
    app.request(ruta, { method, headers: { Host: 'aplicacion.example', ...headers } });

  it('se aceptan desde una página del propio servicio', async () => {
    expect((await pedir('/salir', 'POST', { 'Sec-Fetch-Site': 'same-origin' })).status).toBe(200);
    // Navegadores que no envían Sec-Fetch-Site: vale el origen, si es el del propio host.
    expect((await pedir('/salir', 'POST', { Origin: 'https://aplicacion.example' })).status).toBe(200);
  });

  it('se rechazan desde otro sitio, también si es del mismo dominio', async () => {
    const casos: Record<string, string>[] = [
      { 'Sec-Fetch-Site': 'cross-site' },
      { 'Sec-Fetch-Site': 'same-site' },
      { 'Sec-Fetch-Site': 'none' },
      { 'Sec-Fetch-Site': 'same-site', Origin: 'https://aplicacion.example' },
      { Origin: 'https://otra.example' },
      { Origin: 'https://emisor.aplicacion.example' },
      { Origin: 'null' },
      {},
    ];
    for (const headers of casos) {
      const respuesta = await pedir('/salir', 'POST', headers);
      expect(respuesta.status, JSON.stringify(headers)).toBe(403);
    }
  });

  it('las lecturas no se controlan', async () => {
    expect((await pedir('/', 'GET', { 'Sec-Fetch-Site': 'cross-site' })).status).toBe(200);
    expect((await pedir('/', 'HEAD')).status).toBe(200);
  });

  it('una ruta exceptuada recibe pedidos de otro origen', async () => {
    expect((await pedir('/registro/continuar', 'POST', { 'Sec-Fetch-Site': 'cross-site' })).status).toBe(200);
    expect((await pedir('/registro/continuar', 'POST', { 'Sec-Fetch-Site': 'same-site' })).status).toBe(200);
  });
});

describe('política de contenido', () => {
  const politica = async (destinos?: string[]) => {
    const app = new Hono();
    app.use(encabezadosDeSeguridad(destinos));
    app.get('/', (c) => c.text('ok'));
    return (await app.request('/')).headers.get('Content-Security-Policy')!;
  };

  it('por defecto los formularios solo se envían al propio servicio', async () => {
    expect(await politica()).toContain("form-action 'self';");
  });

  it('el emisor puede enviar un formulario a la aplicación destino, y a ningún otro origen', async () => {
    expect(await politica(['https://aplicacion.example'])).toContain("form-action 'self' https://aplicacion.example;");
  });
});
