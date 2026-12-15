// Pruebas del registro, el onboarding, el ingreso y la sesión por HTTP (F-AP-01, F-AP-02,
// F-AP-03). Usan PostgreSQL.
import type { Kysely } from 'kysely';
import { describe, expect, it } from 'vitest';
import { conBaseDePrueba, hayBaseDePrueba } from '../comun/prueba_base';
import type { TablasAplicacion } from './esquema';
import { migracionesAplicacion } from './migraciones';
import { armarAplicacion, emitir, HASH, INICIO, navegador, OTRO_HASH } from './prueba_servidor';

const conBase = (prueba: (base: Kysely<TablasAplicacion>) => Promise<void>) =>
  conBaseDePrueba<TablasAplicacion>(migracionesAplicacion, prueba);
const PSEUDONIMO = 'Zorro Verde 381';

/** Registro completo: ticket, frase, tutorial y términos. Deja la sesión abierta en `pestana`. */
async function registrarse(
  base: Kysely<TablasAplicacion>,
  entorno: ReturnType<typeof armarAplicacion>,
  pestana: ReturnType<typeof navegador>,
  pseudonimo = PSEUDONIMO,
) {
  const { ticket, idFlujo } = await emitir(base, pseudonimo, entorno.reloj.ahora());
  await pestana.pedir('/registro/continuar', { ticket }, { sitio: 'same-site' });
  await pestana.pedir('/registro/frase', { hash: HASH });
  await pestana.pedir('/tutorial', {});
  return { idFlujo, listado: await pestana.pedir('/terminos/aceptar', { decision: 'acepto' }) };
}

describe.skipIf(!hayBaseDePrueba)('registro y onboarding (F-AP-01)', () => {
  it('recorre la frase secreta, el tutorial y los términos, y termina en el listado con la bienvenida', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      const pestana = navegador(entorno.app);
      const { ticket, idFlujo } = await emitir(base, PSEUDONIMO, INICIO);

      // El ticket llega en un formulario que envía el emisor, desde otro origen.
      const frase = await pestana.pedir('/registro/continuar', { ticket }, { sitio: 'same-site' });
      expect(frase.ruta).toBe('/registro/frase');
      expect(frase.texto).toContain('Elegí tu frase secreta');
      expect(frase.texto).toContain(`Tu identidad anónima: <strong>${PSEUDONIMO}</strong>`);
      expect(frase.texto).toContain('al menos 4 palabras y 20 caracteres');
      expect(frase.texto).toContain('Si tu navegador ofrece guardar tu identidad anónima o tu frase secreta, no aceptes');
      // La frase no tiene cómo viajar: sus campos no llevan nombre.
      expect(frase.texto).not.toMatch(/<input[^>]*type="password"[^>]*name=/);
      expect(frase.encabezados.get('Cache-Control')).toBe('no-store');
      expect(pestana.cookie()).toMatch(/^__Host-sesion=[A-Za-z0-9_-]{43}$/);
      const cookieDeRegistro = pestana.cookie();

      const tutorial = await pestana.pedir('/registro/frase', { hash: HASH });
      expect(tutorial.ruta).toBe('/tutorial');
      expect(tutorial.texto).toContain('Paso 1 de 6');
      expect(tutorial.texto).toContain('Un termómetro social');
      // La sesión cambió de identificador al pasar de registro a ciudadano.
      expect(pestana.cookie()).not.toBe(cookieDeRegistro);
      // El alta se confirmó al emisor y el identificador del flujo no quedó guardado.
      await expect.poll(() => entorno.confirmaciones).toEqual([idFlujo]);
      expect(await base.selectFrom('reservas').selectAll().execute()).toEqual([]);
      expect(await base.selectFrom('ciudadanos').select(['pseudonimo', 'tutorial_completado', 'tc_version_aceptada']).execute()).toEqual([
        { pseudonimo: PSEUDONIMO, tutorial_completado: false, tc_version_aceptada: null },
      ]);

      // Con el tutorial pendiente no se llega a ninguna otra pantalla, y la navegación solo ofrece salir.
      for (const ruta of ['/', '/mi-identidad', '/propuestas/nueva', '/terminos/aceptar', '/ingresar']) {
        expect((await pestana.pedir(ruta)).ruta, ruta).toBe('/tutorial');
      }
      expect(tutorial.texto).not.toContain('href="/mi-identidad"');
      expect(tutorial.texto).toContain('action="/salir"');
      const ultimo = await pestana.pedir('/tutorial?paso=6');
      expect(ultimo.texto).toContain('Antes de empezar');
      expect(ultimo.texto).toContain('href="/tutorial?paso=5"');

      const terminos = await pestana.pedir('/tutorial', {});
      expect(terminos.ruta).toBe('/terminos/aceptar');
      expect(terminos.texto).toContain('value="acepto"');
      expect(terminos.texto).not.toContain('Actualizamos los términos');
      expect((await pestana.pedir('/')).ruta).toBe('/terminos/aceptar');

      const listado = await pestana.pedir('/terminos/aceptar', { decision: 'acepto' });
      expect(listado.ruta).toBe('/');
      expect(listado.texto).toContain(`Ingresaste como <strong>${PSEUDONIMO}</strong>`);
      expect(listado.texto).toContain('href="/mi-identidad"');
      expect(listado.encabezados.get('Cache-Control')).toBe('no-store');
      // La bienvenida se muestra una sola vez; después el pseudónimo no vuelve a aparecer solo (P-0028).
      expect((await pestana.pedir('/')).texto).not.toContain(PSEUDONIMO);
      expect(await base.selectFrom('ciudadanos').select(['tutorial_completado', 'tc_version_aceptada']).execute()).toEqual([
        { tutorial_completado: true, tc_version_aceptada: '1' },
      ]);
      // Nada de esto quedó en los registros.
      const registrado = entorno.registrado();
      for (const secreto of [PSEUDONIMO, HASH, idFlujo, ticket]) expect(registrado).not.toContain(secreto);
    }));

  it('un ticket vale una sola vez, y uno desconocido no abre nada', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      const { ticket } = await emitir(base, PSEUDONIMO, INICIO);
      const primera = navegador(entorno.app);
      expect((await primera.pedir('/registro/continuar', { ticket }, { sitio: 'cross-site' })).ruta).toBe('/registro/frase');
      for (const usado of [ticket, 'no-existe', '']) {
        const otra = navegador(entorno.app);
        const respuesta = await otra.pedir('/registro/continuar', { ticket: usado }, { sitio: 'cross-site' });
        expect(respuesta.texto).toContain('el registro venció');
        expect(otra.cookie()).toBe('');
      }
      // Quien no trae ticket no tiene pantalla de frase.
      expect((await navegador(entorno.app).pedir('/registro/frase')).texto).toContain('el registro venció');
    }));

  it('si el registro pendiente vence antes de elegir la frase, no se crea la identidad', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      const pestana = navegador(entorno.app);
      const { ticket } = await emitir(base, PSEUDONIMO, INICIO);
      await pestana.pedir('/registro/continuar', { ticket }, { sitio: 'same-site' });
      entorno.mas(30);
      const respuesta = await pestana.pedir('/registro/frase', { hash: HASH });
      expect(respuesta.texto).toContain('el registro venció');
      expect(respuesta.texto).toContain('https://emisor.example');
      expect(await base.selectFrom('ciudadanos').selectAll().execute()).toEqual([]);
      expect(entorno.confirmaciones).toEqual([]);
      expect(pestana.cookie()).toBe('');
    }));

  it('sin el hash que calcula el navegador no registra ni ingresa', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      const pestana = navegador(entorno.app);
      const { ticket } = await emitir(base, PSEUDONIMO, INICIO);
      await pestana.pedir('/registro/continuar', { ticket }, { sitio: 'same-site' });
      for (const hash of ['', 'mi perro come pizza los jueves', HASH.toUpperCase()]) {
        const respuesta = await pestana.pedir('/registro/frase', { hash });
        expect(respuesta.estado).toBe(400);
        expect(respuesta.texto).toContain('necesitás activar JavaScript');
      }
      expect(await base.selectFrom('ciudadanos').selectAll().execute()).toEqual([]);
      const ingreso = await navegador(entorno.app).pedir('/ingresar', { identidad: PSEUDONIMO, hash: '' });
      expect(ingreso.estado).toBe(400);
    }));

  it('rechazar los términos cierra la sesión y no guarda la aceptación', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      const pestana = navegador(entorno.app);
      const { ticket } = await emitir(base, PSEUDONIMO, INICIO);
      await pestana.pedir('/registro/continuar', { ticket }, { sitio: 'same-site' });
      await pestana.pedir('/registro/frase', { hash: HASH });
      await pestana.pedir('/tutorial', {});
      const rechazo = await pestana.pedir('/terminos/aceptar', { decision: 'no_acepto' });
      expect(rechazo.texto).toContain('Para participar es necesario aceptar los términos y condiciones');
      expect(pestana.cookie()).toBe('');
      expect(entorno.sesiones.cantidad).toBe(0);

      // Al volver a ingresar, el tutorial ya está hecho y los términos se muestran de nuevo.
      const terminos = await pestana.pedir('/ingresar', { identidad: 'zorro verde 381', hash: HASH });
      expect(terminos.ruta).toBe('/terminos/aceptar');
      expect((await pestana.pedir('/terminos/aceptar', { decision: 'acepto' })).ruta).toBe('/');
    }));
});

describe.skipIf(!hayBaseDePrueba)('ingreso (F-AP-02)', () => {
  it('con la identidad escrita de otra forma y la frase correcta, entra y da la bienvenida', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      await registrarse(base, entorno, navegador(entorno.app));
      const pestana = navegador(entorno.app);
      const pantalla = await pestana.pedir('/ingresar');
      expect(pantalla.texto).toContain('Ingresá con tu identidad anónima y tu frase secreta');
      expect(pantalla.texto).toContain('Si tu navegador ofrece guardar tu identidad anónima o tu frase secreta, no aceptes');
      expect(pantalla.texto).not.toMatch(/name="identidad"[^>]*value=/);

      const listado = await pestana.pedir('/ingresar', { identidad: ' ZORRO_verde-381 ', hash: HASH });
      expect(listado.ruta).toBe('/');
      expect(listado.texto).toContain(`Ingresaste como <strong>${PSEUDONIMO}</strong>`);
      // Con sesión, la pantalla de ingreso lleva al listado.
      expect((await pestana.pedir('/ingresar')).ruta).toBe('/');
    }));

  it('responde igual a una frase incorrecta y a una identidad que no existe', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      await registrarse(base, entorno, navegador(entorno.app));
      const pestana = navegador(entorno.app);
      const fraseIncorrecta = await pestana.pedir('/ingresar', { identidad: PSEUDONIMO, hash: OTRO_HASH });
      const noExiste = await pestana.pedir('/ingresar', { identidad: 'Puma Leal 84', hash: HASH });
      expect(fraseIncorrecta.estado).toBe(401);
      expect(fraseIncorrecta.texto).toContain('La identidad anónima o la frase secreta no son correctas');
      expect(noExiste.estado).toBe(401);
      expect(noExiste.texto).toBe(fraseIncorrecta.texto);
      expect(pestana.cookie()).toBe('');
      // Ningún campo vuelve cargado, y el registro no dice cuál de las dos cosas falló.
      expect(fraseIncorrecta.texto).not.toContain(PSEUDONIMO);
      const registrado = entorno.registrado();
      expect(registrado).toContain('fallo_de_login');
      expect(registrado).not.toContain(PSEUDONIMO);
      expect(registrado).not.toContain('Puma');
    }));

  it('quien dejó el tutorial sin terminar lo retoma desde el principio al ingresar', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      const primera = navegador(entorno.app);
      const { ticket } = await emitir(base, PSEUDONIMO, INICIO);
      await primera.pedir('/registro/continuar', { ticket }, { sitio: 'same-site' });
      await primera.pedir('/registro/frase', { hash: HASH });
      await primera.pedir('/tutorial?paso=4');

      const segunda = navegador(entorno.app);
      const tutorial = await segunda.pedir('/ingresar', { identidad: PSEUDONIMO, hash: HASH });
      expect(tutorial.ruta).toBe('/tutorial');
      expect(tutorial.texto).toContain('Paso 1 de 6');
    }));

  it('ante una versión nueva de los términos, pide aceptarla antes de seguir', () =>
    conBase(async (base) => {
      const anterior = armarAplicacion(base);
      await registrarse(base, anterior, navegador(anterior.app));
      const actual = armarAplicacion(base, { tcVersion: '2' });
      const pestana = navegador(actual.app);
      const terminos = await pestana.pedir('/ingresar', { identidad: PSEUDONIMO, hash: HASH });
      expect(terminos.ruta).toBe('/terminos/aceptar');
      expect(terminos.texto).toContain('Actualizamos los términos y condiciones');
      expect((await pestana.pedir('/mi-identidad')).ruta).toBe('/terminos/aceptar');
      await pestana.pedir('/terminos/aceptar', { decision: 'acepto' });
      expect(await base.selectFrom('ciudadanos').select('tc_version_aceptada').execute()).toEqual([{ tc_version_aceptada: '2' }]);
    }));

  it('la pantalla de credenciales olvidadas es informativa y no tiene formularios de recuperación', () =>
    conBase(async (base) => {
      const { app } = armarAplicacion(base);
      const pantalla = await navegador(app).pedir('/ingresar/credenciales-olvidadas');
      expect(pantalla.texto).toContain('No hay forma de recuperarlas');
      expect(pantalla.texto).not.toMatch(/<form[^>]*action="\/(?!salir)/);
    }));
});

describe.skipIf(!hayBaseDePrueba)('sesión (F-AP-03, P-0027, P-0028)', () => {
  it('Mi identidad muestra el pseudónimo solo cuando se lo piden', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      const pestana = navegador(entorno.app);
      await registrarse(base, entorno, pestana);
      const oculta = await pestana.pedir('/mi-identidad');
      expect(oculta.texto).toContain('Mostrar mi identidad anónima');
      expect(oculta.texto).not.toContain(PSEUDONIMO);
      const visible = await pestana.pedir('/mi-identidad', {});
      expect(visible.texto).toContain(PSEUDONIMO);
      expect(visible.encabezados.get('Cache-Control')).toBe('no-store');
      // Sin sesión, lleva al ingreso.
      expect((await navegador(entorno.app).pedir('/mi-identidad')).ruta).toBe('/ingresar');
    }));

  it('salir cierra la sesión por completo', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      const pestana = navegador(entorno.app);
      await registrarse(base, entorno, pestana);
      const cookie = pestana.cookie();
      const ingreso = await pestana.pedir('/salir', {});
      expect(ingreso.ruta).toBe('/ingresar');
      expect(ingreso.texto).not.toContain('inactividad');
      expect(ingreso.texto).not.toContain(PSEUDONIMO);
      expect(entorno.sesiones.cantidad).toBe(0);
      // La cookie anterior ya no abre nada.
      const respuesta = await entorno.app.request('/mi-identidad', { headers: { Cookie: cookie } });
      expect(respuesta.headers.get('Location')).toBe('/ingresar?motivo=inactividad');
    }));

  it('vence a la hora de inactividad: consultar el estado no la renueva, la actividad sí', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      const pestana = navegador(entorno.app);
      await registrarse(base, entorno, pestana);
      const consultar = async (ruta: string) => {
        const respuesta = await pestana.pedir(ruta, {});
        return { estado: respuesta.estado, cuerpo: JSON.parse(respuesta.texto) as { restanteMs?: number; notificacionMs?: number } };
      };

      entorno.mas(40);
      expect(await consultar('/sesion/estado')).toEqual({ estado: 200, cuerpo: { restanteMs: 20 * 60_000, notificacionMs: 5 * 60_000 } });
      entorno.mas(10);
      expect((await consultar('/sesion/estado')).cuerpo.restanteMs).toBe(10 * 60_000);
      // El navegador avisa que hubo interacción: el plazo vuelve a empezar.
      expect((await consultar('/sesion/actividad')).cuerpo.restanteMs).toBe(60 * 60_000);
      entorno.mas(59);
      expect((await consultar('/sesion/estado')).cuerpo.restanteMs).toBe(60_000);
      entorno.mas(1);
      expect((await consultar('/sesion/estado')).estado).toBe(401);
      expect((await consultar('/sesion/actividad')).estado).toBe(401);

      // La pantalla de ingreso informa el cierre sin mencionar la identidad (P-0005).
      const ingreso = await pestana.pedir('/mi-identidad');
      expect(ingreso.ruta).toBe('/ingresar?motivo=inactividad');
      expect(ingreso.texto).toContain('La sesión se cerró por inactividad');
      expect(ingreso.texto).not.toContain(PSEUDONIMO);
      expect(entorno.sesiones.cantidad).toBe(0);
      expect(pestana.cookie()).toBe('');
    }));

  it('las pantallas con sesión cargan el control de inactividad, y las públicas no', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      const pestana = navegador(entorno.app);
      expect((await pestana.pedir('/')).texto).not.toContain('js/sesion.js');
      await registrarse(base, entorno, pestana);
      expect((await pestana.pedir('/')).texto).toContain('js/sesion.js');
      expect((await pestana.pedir('/terminos')).texto).toContain('js/sesion.js');
    }));

  it('las funciones que todavía no existen lo dicen', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      const pestana = navegador(entorno.app);
      await registrarse(base, entorno, pestana);
      expect((await pestana.pedir('/propuestas/nueva')).texto).toContain('Crear propuestas todavía no está disponible');
      expect((await pestana.pedir('/propuestas/7QX4/apoyo', {})).texto).toContain('Apoyar propuestas todavía no está disponible');
    }));

  it('los pedidos que cambian algo se rechazan si vienen de otro sitio, salvo la llegada del ticket', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      const pestana = navegador(entorno.app);
      await registrarse(base, entorno, pestana);
      for (const ruta of ['/salir', '/ingresar', '/mi-identidad', '/tutorial', '/terminos/aceptar', '/sesion/actividad', '/registro/frase']) {
        const respuesta = await pestana.pedir(ruta, {}, { sitio: 'same-site' });
        expect(respuesta.estado, ruta).toBe(403);
      }
      expect(entorno.sesiones.cantidad).toBe(1);
    }));

  it('la cookie de sesión es solo de este host', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      const { ticket } = await emitir(base, PSEUDONIMO, INICIO);
      const respuesta = await entorno.app.request('/registro/continuar', {
        method: 'POST',
        headers: { 'Sec-Fetch-Site': 'same-site', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ ticket }).toString(),
      });
      const cookie = respuesta.headers.get('Set-Cookie')!;
      expect(cookie).toMatch(/^__Host-sesion=/);
      for (const atributo of ['Path=/', 'HttpOnly', 'Secure', 'SameSite=Lax']) expect(cookie).toContain(atributo);
      expect(cookie).not.toMatch(/Domain=|Max-Age=|Expires=/);
      // El ticket no aparece en ninguna dirección.
      expect(respuesta.headers.get('Location')).toBe('/registro/frase');
    }));
});
