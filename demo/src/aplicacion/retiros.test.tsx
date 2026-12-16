// Pruebas de las propuestas retiradas por HTTP (P-0033): el aviso de retiro no se mezcla con
// las propuestas, no admite acciones y el listado muestra siempre el total de retiros. Usan
// PostgreSQL.
import type { Kysely } from 'kysely';
import { describe, expect, it } from 'vitest';
import { conBaseDePrueba, hayBaseDePrueba } from '../comun/prueba_base';
import { publicar, RechazoDePropuesta, retirar } from './datos/propuestas';
import { LIMITES_DE_PROPUESTA } from './dominio/parametros';
import type { TablasAplicacion } from './esquema';
import { migracionesAplicacion } from './migraciones';
import { armarAplicacion, emitir, HASH, navegador } from './prueba_servidor';

const conBase = (prueba: (base: Kysely<TablasAplicacion>) => Promise<void>) =>
  conBaseDePrueba<TablasAplicacion>(migracionesAplicacion, prueba);

type Entorno = ReturnType<typeof armarAplicacion>;

/** Tres propuestas: T8HC vincula a 3MRT, que después se retira por orden judicial. */
async function sembrar(base: Kysely<TablasAplicacion>, entorno: Entorno, conRetiro = true) {
  const nueva = (id: string, vinculos: string[] = []) =>
    publicar(base, entorno.reloj, LIMITES_DE_PROPUESTA, { id, titulo: `Propuesta ${id}`, cuerpo: 'Cuerpo de prueba.', vinculos });
  await nueva('7QX4');
  await nueva('3MRT');
  await nueva('T8HC', ['3MRT']);
  if (conRetiro) await retirar(base, entorno.reloj, '3MRT', 'orden_judicial');
}

describe.skipIf(!hayBaseDePrueba)('propuestas retiradas (P-0033)', () => {
  it('el listado no muestra los avisos con ningún orden y muestra siempre el total de retiros', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      await sembrar(base, entorno);
      const pestana = navegador(entorno.app);
      for (const orden of ['relevancia', 'menos-apoyos', 'recientes', 'menor-relevancia']) {
        const listado = await pestana.pedir(`/?orden=${orden}`);
        expect(listado.texto, orden).not.toContain('/propuestas/3MRT');
        expect(listado.texto, orden).toContain('2 propuestas');
        expect(listado.texto, orden).toContain('<a href="/retiros">1 propuesta retirada por causal legal</a>');
      }
    }));

  it('sin retiros, el listado lo dice', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      await sembrar(base, entorno, false);
      const listado = await navegador(entorno.app).pedir('/');
      expect(listado.texto).toContain('Ninguna propuesta retirada');
      expect(listado.texto).not.toContain('href="/retiros"');
      expect((await navegador(entorno.app).pedir('/retiros')).texto).toContain('Ninguna propuesta fue retirada');
    }));

  it('la vista de retiros muestra cada aviso con su número, su causal y la fecha del retiro', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      await sembrar(base, entorno);
      const vista = await navegador(entorno.app).pedir('/retiros');
      expect(vista.estado).toBe(200);
      expect(vista.texto).toContain('1 propuesta retirada');
      expect(vista.texto).toContain('<a href="/propuestas/3MRT">Propuesta removida por orden judicial</a>');
      expect(vista.texto).toContain('Retirada el <time datetime="2026-12-10">');
      expect(vista.texto).not.toContain('/propuestas/7QX4');
    }));

  it('el aviso no muestra datos ni acciones de participación, con sesión o sin ella', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      await sembrar(base, entorno);
      const pestana = navegador(entorno.app);
      const revisar = (texto: string) => {
        expect(texto).toContain('Propuesta removida por orden judicial');
        expect(texto).toContain('<dt>Retirada</dt>');
        // Quien lo menciona sigue llegando (P-0023, Decisión 9).
        expect(texto).toContain('<a href="/propuestas/T8HC">Propuesta T8HC</a>');
        for (const ausente of ['<dt>Apoyos</dt>', '<dt>Relevancia</dt>', '<dt>Señales</dt>', 'Crear una propuesta vinculada', 'crear una vinculada', '/apoyo"', 'nota-accion']) {
          expect(texto, ausente).not.toContain(ausente);
        }
      };
      revisar((await pestana.pedir('/propuestas/3MRT')).texto);

      const { ticket } = await emitir(base, 'Zorro Verde 381', entorno.reloj.ahora());
      await pestana.pedir('/registro/continuar', { ticket }, { sitio: 'same-site' });
      await pestana.pedir('/registro/frase', { hash: HASH });
      await pestana.pedir('/tutorial', {});
      await pestana.pedir('/terminos/aceptar', { decision: 'acepto' });
      revisar((await pestana.pedir('/propuestas/3MRT')).texto);
    }));

  it('una propuesta que vincula a un aviso lo lista como retirado, sin apoyos', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      await sembrar(base, entorno);
      const detalle = await navegador(entorno.app).pedir('/propuestas/T8HC');
      expect(detalle.texto).toMatch(
        /<a href="\/propuestas\/3MRT">Propuesta removida por orden judicial<\/a><\/span><span class="vinc-dato">Retirada<\/span>/,
      );
    }));

  it('un retiro es irreversible y no se repite', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      await sembrar(base, entorno);
      await expect(retirar(base, entorno.reloj, '3MRT', 'contenido_manifiestamente_ilegal')).rejects.toThrow(RechazoDePropuesta);
      const fila = await base.selectFrom('propuestas').select(['titulo', 'retirada_por']).where('id', '=', '3MRT').executeTakeFirstOrThrow();
      expect(fila).toEqual({ titulo: 'Propuesta removida por orden judicial', retirada_por: 'orden_judicial' });
    }));
});
