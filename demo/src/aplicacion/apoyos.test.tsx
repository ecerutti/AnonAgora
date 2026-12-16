// Pruebas de dar y retirar apoyos por HTTP (F-AP-07, P-0012, P-0029, P-0030, H-8). Usan
// PostgreSQL.
import { sql, type Kysely } from 'kysely';
import { describe, expect, it } from 'vitest';
import { conBaseDePrueba, hayBaseDePrueba } from '../comun/prueba_base';
import { publicar, retirar } from './datos/propuestas';
import { LIMITES_DE_PROPUESTA } from './dominio/parametros';
import type { TablasAplicacion } from './esquema';
import { migracionesAplicacion } from './migraciones';
import { armarAplicacion, emitir, HASH, navegador, OTRO_HASH } from './prueba_servidor';

const conBase = (prueba: (base: Kysely<TablasAplicacion>) => Promise<void>) =>
  conBaseDePrueba<TablasAplicacion>(migracionesAplicacion, prueba);

type Entorno = ReturnType<typeof armarAplicacion>;
type Pestana = ReturnType<typeof navegador>;

/** Registro completo (frase, tutorial y términos): deja la sesión abierta en `pestana`. */
async function registrarse(base: Kysely<TablasAplicacion>, entorno: Entorno, pestana: Pestana, pseudonimo: string, hash = HASH) {
  const { ticket } = await emitir(base, pseudonimo, entorno.reloj.ahora());
  await pestana.pedir('/registro/continuar', { ticket }, { sitio: 'same-site' });
  await pestana.pedir('/registro/frase', { hash });
  await pestana.pedir('/tutorial', {});
  await pestana.pedir('/terminos/aceptar', { decision: 'acepto' });
}

/** Dos propuestas, una de ellas retirada por causal legal. */
async function sembrar(base: Kysely<TablasAplicacion>, entorno: Entorno) {
  for (const id of ['7QX4', '3MRT']) {
    await publicar(base, entorno.reloj, LIMITES_DE_PROPUESTA, {
      id,
      titulo: `Propuesta ${id}`,
      cuerpo: 'Cuerpo de prueba.',
      vinculos: [],
    });
  }
  await retirar(base, entorno.reloj, '3MRT', 'orden_judicial');
}

const conteo = async (base: Kysely<TablasAplicacion>, id: string) =>
  (await base.selectFrom('apoyos').select('etiqueta').where('propuesta_id', '=', id).execute()).length;

/** El dato de apoyos de la ficha del detalle. */
const apoyosEnLaFicha = (texto: string) => /<dt>Apoyos<\/dt><dd class="dato-fuerte">(\d+)<\/dd>/.exec(texto)?.[1];

describe.skipIf(!hayBaseDePrueba)('apoyos (F-AP-07)', () => {
  it('da el apoyo sin confirmación y lo retira con confirmación', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      await sembrar(base, entorno);
      const pestana = navegador(entorno.app);
      await registrarse(base, entorno, pestana, 'Zorro Verde 381');

      const antes = await pestana.pedir('/propuestas/7QX4');
      expect(antes.texto).toContain('action="/propuestas/7QX4/apoyo"');
      expect(antes.texto).toContain('Apoyar esta propuesta');
      expect(antes.texto).not.toContain('Retirar mi apoyo');
      expect(apoyosEnLaFicha(antes.texto)).toBe('0');

      // Rama A: un solo pedido, sin confirmación.
      const apoyada = await pestana.pedir('/propuestas/7QX4/apoyo', {});
      expect(apoyada.ruta).toBe('/propuestas/7QX4');
      expect(apoyada.texto).toContain('Tu apoyo quedó registrado.');
      expect(apoyada.texto).toContain('Retirar mi apoyo');
      expect(apoyada.texto).toContain('data-confirmar="dlg-retiro"');
      expect(apoyada.texto).toContain('<dialog id="dlg-retiro"');
      expect(apoyada.texto).toContain('/estaticos/aplicacion/js/confirmacion.js');
      expect(apoyosEnLaFicha(apoyada.texto)).toBe('1');
      expect(apoyada.encabezados.get('Cache-Control')).toBe('no-store');

      // El aviso se muestra una sola vez; el estado queda.
      const otraVez = await pestana.pedir('/propuestas/7QX4');
      expect(otraVez.texto).not.toContain('Tu apoyo quedó registrado.');
      expect(otraVez.texto).toContain('Apoyás esta propuesta.');

      // Un segundo envío (doble clic, otra pestaña) no suma otro apoyo.
      await pestana.pedir('/propuestas/7QX4/apoyo', {});
      expect(await conteo(base, '7QX4')).toBe(1);

      // Rama B sin confirmar (sin JavaScript): la página de confirmación, sin cambios.
      const confirmacion = await pestana.pedir('/propuestas/7QX4/apoyo/retiro', {});
      expect(confirmacion.ruta).toBe('/propuestas/7QX4/apoyo/retiro');
      expect(confirmacion.texto).toContain('¿Retirar tu apoyo?');
      expect(confirmacion.texto).toContain('name="confirmado" value="si"');
      expect(confirmacion.texto).toContain('href="/propuestas/7QX4"');
      expect(confirmacion.encabezados.get('Cache-Control')).toBe('no-store');
      expect(await conteo(base, '7QX4')).toBe(1);

      // Confirmado: el apoyo se elimina sin dejar rastro.
      const retirada = await pestana.pedir('/propuestas/7QX4/apoyo/retiro', { confirmado: 'si' });
      expect(retirada.ruta).toBe('/propuestas/7QX4');
      expect(retirada.texto).toContain('Retiraste tu apoyo.');
      expect(retirada.texto).toContain('Apoyar esta propuesta');
      expect(retirada.texto).not.toContain('<dialog');
      expect(apoyosEnLaFicha(retirada.texto)).toBe('0');
      expect(await base.selectFrom('apoyos').selectAll().execute()).toEqual([]);

      // Sin apoyo, retirar no pide confirmación ni cambia nada.
      expect((await pestana.pedir('/propuestas/7QX4/apoyo/retiro', {})).ruta).toBe('/propuestas/7QX4');
    }));

  it('guarda el apoyo sin la identidad, lo reconoce en otra sesión y no lo muestra a otro ciudadano', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      await sembrar(base, entorno);
      const pestana = navegador(entorno.app);
      await registrarse(base, entorno, pestana, 'Zorro Verde 381');
      // xmin cambia con cada escritura de la fila: el registro del ciudadano no se toca (P-0030, Decisión 3).
      const registroAntes = await sql<{ xmin: string }>`select xmin::text from ciudadanos`.execute(base);

      entorno.mas(37);
      await pestana.pedir('/propuestas/7QX4/apoyo', {});
      const filas = await base.selectFrom('apoyos').selectAll().execute();
      expect(filas).toHaveLength(1);
      // {etiqueta, propuesta_id, hora}, con la hora truncada (P-0029).
      expect(Object.keys(filas[0]!).sort()).toEqual(['etiqueta', 'hora', 'propuesta_id']);
      expect(filas[0]!.etiqueta).toHaveLength(32);
      expect(filas[0]!.hora.getUTCMinutes()).toBe(0);
      const { anon_id } = await base.selectFrom('ciudadanos').select('anon_id').executeTakeFirstOrThrow();
      expect(filas[0]!.etiqueta.equals(anon_id)).toBe(false);
      expect((await sql<{ xmin: string }>`select xmin::text from ciudadanos`.execute(base)).rows).toEqual(registroAntes.rows);

      // En una sesión nueva, la clave de apoyos sale de la misma clave del ciudadano (P-0030).
      await pestana.pedir('/salir', {});
      await pestana.pedir('/ingresar', { identidad: 'zorro verde 381', hash: HASH });
      expect((await pestana.pedir('/propuestas/7QX4')).texto).toContain('Apoyás esta propuesta.');

      // Otro ciudadano no ve ese apoyo como propio, y el suyo suma otro.
      const otra = navegador(entorno.app);
      await registrarse(base, entorno, otra, 'Puma Azul 12', OTRO_HASH);
      const ajena = await otra.pedir('/propuestas/7QX4');
      expect(ajena.texto).toContain('Apoyar esta propuesta');
      expect(apoyosEnLaFicha(ajena.texto)).toBe('1');
      await otra.pedir('/propuestas/7QX4/apoyo', {});
      expect(await conteo(base, '7QX4')).toBe(2);

      // El retiro de uno no toca el apoyo del otro.
      await otra.pedir('/propuestas/7QX4/apoyo/retiro', { confirmado: 'si' });
      expect((await pestana.pedir('/propuestas/7QX4')).texto).toContain('Apoyás esta propuesta.');
      expect(await conteo(base, '7QX4')).toBe(1);

      // Nada de esto queda en los archivos de eventos.
      expect(entorno.registrado()).not.toMatch(/apoyo|7QX4/i);
    }));

  it('no admite apoyos en una propuesta retirada ni en una inexistente', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      await sembrar(base, entorno);
      const pestana = navegador(entorno.app);

      // Un aviso de retiro no ofrece apoyar, ni con sesión ni sin ella (P-0033).
      expect((await pestana.pedir('/propuestas/3MRT')).texto).not.toContain('/apoyo"');
      expect((await pestana.pedir('/propuestas/7QX4')).texto).toContain('Para apoyar esta propuesta o crear una vinculada');

      await registrarse(base, entorno, pestana, 'Zorro Verde 381');
      expect((await pestana.pedir('/propuestas/3MRT')).texto).not.toContain('Apoyar esta propuesta');

      expect((await pestana.pedir('/propuestas/3MRT/apoyo', {})).ruta).toBe('/propuestas/3MRT');
      expect(await conteo(base, '3MRT')).toBe(0);
      expect((await pestana.pedir('/propuestas/9ZZZ/apoyo', {})).estado).toBe(404);
      expect((await pestana.pedir('/propuestas/9ZZZ/apoyo/retiro', {})).estado).toBe(404);
      // Solo la forma canónica del número.
      expect((await pestana.pedir('/propuestas/7qx4/apoyo', {})).estado).toBe(404);
      expect(await conteo(base, '7QX4')).toBe(0);
    }));

  it('pide sesión y rechaza los pedidos de otros sitios', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      await sembrar(base, entorno);
      const pestana = navegador(entorno.app);

      expect((await pestana.pedir('/propuestas/7QX4/apoyo', {})).ruta).toBe('/ingresar');

      await registrarse(base, entorno, pestana, 'Zorro Verde 381');
      const ajeno = await pestana.pedir('/propuestas/7QX4/apoyo', {}, { sitio: 'same-site' });
      expect(ajeno.estado).toBe(403);
      expect(await conteo(base, '7QX4')).toBe(0);

      // Con la sesión vencida, lleva al ingreso con el aviso de inactividad (P-0027).
      entorno.mas(61);
      const vencida = await pestana.pedir('/propuestas/7QX4/apoyo', {});
      expect(vencida.ruta).toBe('/ingresar?motivo=inactividad');
      expect(await conteo(base, '7QX4')).toBe(0);
    }));
});
