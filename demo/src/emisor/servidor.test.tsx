import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { OPERACIONES } from '../comun/canal/protocolo';
import { RUTA_DE_COMPROBACION } from '../comun/canal/servidor';
import { RelojManual } from '../comun/reloj';
import { AplicacionDePrueba } from './dominio/aplicacion_de_prueba';
import { FlujosDeEmision } from './dominio/flujos';
import { EmisionesPendientes } from './dominio/pendientes';
import { crearRegistroEmisor } from './registro';
import { crearServidorEmisor } from './servidor';
import { textosDelEmisor } from './textos_del_despliegue';

const MINUTO = 60_000;
const APLICACION = 'https://aplicacion.example';

function armar() {
  const reloj = new RelojManual(new Date('2026-12-10T15:00:00Z'));
  const aplicacion = new AplicacionDePrueba();
  const pendientes = new EmisionesPendientes(reloj, 60 * MINUTO);
  const confirmadas = new Map<string, string>();
  const flujos = new FlujosDeEmision({
    reloj,
    saltDelSistema: Buffer.alloc(32, 7),
    coolDownMeses: 6,
    zonaHoraria: 'America/Argentina/Buenos_Aires',
    umbralSufijoDeLetra: 10,
    inactividadMs: 10 * MINUTO,
    emisiones: { fechaDeEmision: async (anonSeed) => confirmadas.get(anonSeed.toString('hex')) },
    pendientes,
    aplicacion,
  });
  const directorio = mkdtempSync(join(tmpdir(), 'emisor-'));
  const app = crearServidorEmisor({
    registro: crearRegistroEmisor(directorio, 7, reloj),
    flujos,
    textos: textosDelEmisor({ coolDownMeses: 6, plazoRegistroPendienteMinutos: 30, vigenciaEmisionPendienteMinutos: 60 }),
    urlAplicacion: APLICACION,
    debug: false,
  });
  const confirmar = () => {
    const anonSeed = pendientes.confirmar(aplicacion.entregas.at(-1)!.idFlujo);
    if (Buffer.isBuffer(anonSeed)) confirmadas.set(anonSeed.toString('hex'), '2026-12-10');
  };
  return { app, aplicacion, reloj, confirmar };
}

/** Un navegador mínimo: conserva la cookie y sigue las redirecciones. */
function navegador(app: ReturnType<typeof armar>['app']) {
  let cookie = '';
  const pedir = async (ruta: string, cuerpo?: Record<string, string>): Promise<{ estado: number; ruta: string; texto: string }> => {
    const respuesta = await app.request(ruta, {
      method: cuerpo ? 'POST' : 'GET',
      headers: {
        Host: 'emisor.example',
        ...(cookie ? { Cookie: cookie } : {}),
        ...(cuerpo ? { 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
      },
      ...(cuerpo ? { body: new URLSearchParams(cuerpo).toString() } : {}),
    });
    const nueva = respuesta.headers.get('Set-Cookie');
    if (nueva) cookie = nueva.includes('Max-Age=0') ? '' : nueva.split(';')[0]!;
    const destino = respuesta.headers.get('Location');
    if (destino) return pedir(destino);
    return { estado: respuesta.status, ruta, texto: await respuesta.text() };
  };
  return { pedir, cookie: () => cookie };
}

const CUIL = '99-12345678-0';

describe('puerto público del emisor', () => {
  // DI-0006: las operaciones del protocolo solo existen en el puerto del protocolo.
  it('no atiende las operaciones del protocolo de emisión', async () => {
    const { app } = armar();
    for (const ruta of [...Object.values(OPERACIONES), RUTA_DE_COMPROBACION]) {
      expect((await app.request(ruta)).status, `GET ${ruta}`).toBe(404);
      expect((await app.request(ruta, { method: 'POST' })).status, `POST ${ruta}`).toBe(403);
      const propio = await app.request(ruta, { method: 'POST', headers: { 'Sec-Fetch-Site': 'same-origin' } });
      expect(propio.status, `POST ${ruta} desde el propio sitio`).toBe(404);
    }
  });

  it('solo permite enviar formularios al propio emisor y a la aplicación destino', async () => {
    const { app } = armar();
    const politica = (await app.request('/')).headers.get('Content-Security-Policy')!;
    expect(politica).toContain(`form-action 'self' ${APLICACION};`);
  });
});

describe('recorrido del registro (F-CI-01)', () => {
  it('lleva de la explicación a la entrega, y el ticket solo viaja en el formulario', async () => {
    const { app, aplicacion } = armar();
    const { pedir, cookie } = navegador(app);
    expect((await pedir('/')).texto).toContain('Cómo vas a participar');

    const selector = await pedir('/registro/iniciar', {});
    expect(selector.ruta).toBe('/verificacion');
    expect(selector.texto).toContain('SIMULACIÓN');
    expect(cookie()).toMatch(/^__Host-registro=[A-Za-z0-9_-]{43}$/);

    const ingreso = await pedir('/verificacion/anses');
    expect(ingreso.texto).toContain('SIMULACIÓN');
    expect(ingreso.texto).toMatch(/name="cuil"[^>]*value="99-\d{8}-\d"/);
    expect(ingreso.texto).not.toMatch(/type="password"/);

    const identidad = await pedir('/verificacion/anses', { cuil: CUIL });
    expect(identidad.ruta).toBe('/registro');
    const [pseudonimo] = [...aplicacion.reservas.values()];
    expect(identidad.texto).toContain(pseudonimo);

    const otra = await pedir('/registro/otra', {});
    const [nuevo] = [...aplicacion.reservas.values()];
    expect(nuevo).not.toBe(pseudonimo);
    expect(otra.texto).toContain(nuevo);

    const continuacion = await pedir('/registro/aceptar', {});
    expect(continuacion.texto).toContain('Falta elegir tu frase secreta');
    expect(continuacion.texto).toContain(`action="${APLICACION}/registro/continuar" method="post"`);
    expect(continuacion.texto).toContain('name="ticket" value="ticket-1"');
    expect(continuacion.ruta).toBe('/registro');
    // Ni el CUIL ni el anon_id llegan a una pantalla.
    for (const pantalla of [identidad, otra, continuacion]) {
      expect(pantalla.texto).not.toContain('12345678');
      expect(pantalla.texto).not.toContain(aplicacion.entregas[0]!.anonId);
    }
  });

  it('las pantallas del registro no se guardan en caché y la cookie es solo de este host', async () => {
    const { app } = armar();
    const respuesta = await app.request('/registro/iniciar', { method: 'POST', headers: { 'Sec-Fetch-Site': 'same-origin' } });
    const cookie = respuesta.headers.get('Set-Cookie')!;
    expect(cookie).toMatch(/^__Host-registro=/);
    for (const atributo of ['Path=/', 'HttpOnly', 'Secure', 'SameSite=Lax']) expect(cookie).toContain(atributo);
    expect(cookie).not.toMatch(/Domain=|Max-Age=|Expires=/);
    const pantalla = await app.request('/verificacion', { headers: { Cookie: cookie.split(';')[0]! } });
    expect(pantalla.headers.get('Cache-Control')).toBe('no-store');
  });

  it('rechaza un CUIL que no es ficticio, sin avanzar', async () => {
    const { app, aplicacion } = armar();
    const { pedir } = navegador(app);
    await pedir('/registro/iniciar', {});
    for (const cuil of ['20-12345678-9', '99-1234', 'hola', '']) {
      const respuesta = await pedir('/verificacion/arca', { cuil });
      expect(respuesta.estado, cuil).toBe(400);
      expect(respuesta.texto).toContain('solo se aceptan CUIL ficticios');
    }
    expect(aplicacion.reservas.size).toBe(0);
  });

  it('con el cool-down vigente muestra desde cuándo puede pedirse otra identidad', async () => {
    const { app, confirmar } = armar();
    const primero = navegador(app);
    await primero.pedir('/registro/iniciar', {});
    await primero.pedir('/verificacion/anses', { cuil: CUIL });
    await primero.pedir('/registro/aceptar', {});
    confirmar();

    const segundo = navegador(app);
    await segundo.pedir('/registro/iniciar', {});
    const respuesta = await segundo.pedir('/verificacion/arca', { cuil: CUIL });
    expect(respuesta.texto).toContain('Ya tenés una identidad anónima');
    expect(respuesta.texto).toContain('10 de junio de 2027');
  });

  it('dos registros de la misma persona en paralelo (P-0032)', async () => {
    const { app, aplicacion } = armar();
    const [uno, dos, tres] = [navegador(app), navegador(app), navegador(app)];
    for (const pestana of [uno, dos]) await pestana.pedir('/registro/iniciar', {});
    await uno.pedir('/verificacion/anses', { cuil: CUIL });
    await dos.pedir('/verificacion/anses', { cuil: CUIL });

    // La primera pestaña quedó sin efecto: no puede aceptar.
    const sinEfecto = await uno.pedir('/registro/aceptar', {});
    expect(sinEfecto.texto).toContain('Este registro quedó sin efecto');
    expect(aplicacion.entregas).toHaveLength(0);

    expect((await dos.pedir('/registro/aceptar', {})).texto).toContain('Falta elegir tu frase secreta');
    // Con el segundo ya entregado, un tercero se rechaza.
    await tres.pedir('/registro/iniciar', {});
    const rechazo = await tres.pedir('/verificacion/arca', { cuil: CUIL });
    expect(rechazo.texto).toContain('Ya tenés un registro en curso');
    expect(rechazo.texto).toContain('60 minutos');
    expect(aplicacion.entregas).toHaveLength(1);
  });

  it('si la aplicación destino no responde, informa la falla sin crear nada', async () => {
    const { app, aplicacion } = armar();
    const { pedir } = navegador(app);
    await pedir('/registro/iniciar', {});
    aplicacion.caida = true;
    const respuesta = await pedir('/verificacion/anses', { cuil: CUIL });
    expect(respuesta.estado).toBe(503);
    expect(respuesta.texto).toContain('No pudimos registrar tu identidad anónima');
    aplicacion.caida = false;
    expect((await pedir('/verificacion/anses', { cuil: CUIL })).texto).toContain('Esta es tu identidad anónima');
  });

  it('un registro vencido lo dice y permite empezar de nuevo', async () => {
    const { app, reloj } = armar();
    const { pedir, cookie } = navegador(app);
    await pedir('/registro/iniciar', {});
    await pedir('/verificacion/anses', { cuil: CUIL });
    reloj.fijar(new Date('2026-12-10T15:10:00Z'));
    const vencido = await pedir('/registro');
    expect(vencido.texto).toContain('el registro venció');
    expect(cookie()).toBe('');
    // Sin registro, las pantallas intermedias llevan al inicio.
    expect((await pedir('/verificacion')).ruta).toBe('/');
    expect((await pedir('/registro/aceptar', {})).ruta).toBe('/');
  });

  it('un pedido que no sale de una página del emisor no cambia nada', async () => {
    const { app } = armar();
    for (const ruta of ['/registro/iniciar', '/registro/aceptar', '/registro/otra', '/verificacion/anses']) {
      const respuesta = await app.request(ruta, { method: 'POST', headers: { 'Sec-Fetch-Site': 'cross-site' } });
      expect(respuesta.status, ruta).toBe(403);
    }
  });
});
