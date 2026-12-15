import { afterAll, describe, expect, it } from 'vitest';
import { crearBase } from '../comun/base_de_datos';
import { OPERACIONES } from '../comun/canal/protocolo';
import { RUTA_DE_COMPROBACION } from '../comun/canal/servidor';
import { ESQUEMA_APLICACION, type TablasAplicacion } from './esquema';
import { armarAplicacion } from './prueba_servidor';

describe('puerto público de la aplicación', () => {
  // Estas rutas no llegan a la base: la conexión no se abre nunca.
  const base = crearBase<TablasAplicacion>('postgres://nadie@127.0.0.1:1/ninguna', ESQUEMA_APLICACION);
  const { app } = armarAplicacion(base);
  afterAll(() => base.destroy());

  // DI-0006: las operaciones del protocolo solo existen en el puerto del protocolo.
  it('no atiende las operaciones del protocolo de emisión', async () => {
    for (const ruta of [...Object.values(OPERACIONES), RUTA_DE_COMPROBACION]) {
      expect((await app.request(ruta)).status, `GET ${ruta}`).toBe(404);
      expect((await app.request(ruta, { method: 'POST' })).status, `POST ${ruta}`).toBe(403);
      const propio = await app.request(ruta, { method: 'POST', headers: { 'Sec-Fetch-Site': 'same-origin' } });
      expect(propio.status, `POST ${ruta} desde el propio sitio`).toBe(404);
    }
  });
});
