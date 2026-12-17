// Pruebas de la búsqueda y los filtros por HTTP (F-AP-05, P-0019, P-0033) y del buscador de
// propuestas para mencionar en el editor (H-12). Usan PostgreSQL.
import type { Kysely } from 'kysely';
import { describe, expect, it } from 'vitest';
import { conBaseDePrueba, hayBaseDePrueba } from '../comun/prueba_base';
import { publicar, retirar } from './datos/propuestas';
import { LIMITES_DE_PROPUESTA } from './dominio/parametros';
import type { TablasAplicacion } from './esquema';
import { migracionesAplicacion } from './migraciones';
import { armarAplicacion, emitir, HASH, navegador } from './prueba_servidor';

const conBase = (prueba: (base: Kysely<TablasAplicacion>) => Promise<void>) =>
  conBaseDePrueba<TablasAplicacion>(migracionesAplicacion, prueba);

type Entorno = ReturnType<typeof armarAplicacion>;
type Pestana = ReturnType<typeof navegador>;

async function registrarse(base: Kysely<TablasAplicacion>, entorno: Entorno, pestana: Pestana, pseudonimo: string) {
  const { ticket } = await emitir(base, pseudonimo, entorno.reloj.ahora());
  await pestana.pedir('/registro/continuar', { ticket }, { sitio: 'same-site' });
  await pestana.pedir('/registro/frase', { hash: HASH });
  await pestana.pedir('/tutorial', {});
  await pestana.pedir('/terminos/aceptar', { decision: 'acepto' });
}

/**
 * Cuatro propuestas: dos hablan de jubilaciones (una en el título y otra solo en el cuerpo),
 * una de plazas que menciona a las dos, y una que después se retira por orden judicial.
 */
async function sembrar(base: Kysely<TablasAplicacion>, entorno: Entorno) {
  const nueva = (id: string, titulo: string, cuerpo: string, vinculos: string[] = []) =>
    publicar(base, entorno.reloj, LIMITES_DE_PROPUESTA, { id, titulo, cuerpo, vinculos });
  await nueva('7QX4', 'Jubilación anticipada para trabajos insalubres', 'Que los años en tareas riesgosas cuenten doble.');
  await nueva('K2M9', 'Consulta unificada de trámites', 'Un solo sitio para los jubilados y sus pensiones.');
  await nueva('B8RW', 'Más árboles en las plazas', 'Plantar especies nativas.', ['7QX4', 'K2M9']);
  await nueva('3MRT', 'Propuesta que se va a retirar sobre jubilaciones', 'Texto original.');
  await retirar(base, entorno.reloj, '3MRT', 'orden_judicial');
}

/** Los números de las propuestas de la tabla del ranking, en orden. */
const filasDelRanking = (texto: string) => [...texto.matchAll(/<th scope="row" class="c-tit"><a href="\/propuestas\/(\w{4})">/g)].map((m) => m[1]);

describe.skipIf(!hayBaseDePrueba)('búsqueda y filtros (F-AP-05)', () => {
  it('busca en título y cuerpo, sin depender de tildes ni de la forma de la palabra, y el título pesa más', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      await sembrar(base, entorno);
      const pestana = navegador(entorno.app);
      for (const q of ['jubilacion', 'JUBILACIONES', 'jubilado']) {
        const pantalla = await pestana.pedir(`/?q=${q}`);
        expect(filasDelRanking(pantalla.texto), q).toEqual(['7QX4', 'K2M9']);
        expect(pantalla.texto).toContain('2 propuestas');
        expect(pantalla.texto).toContain('Mejor coincidencia');
        // El total de retiros sigue a la vista, y el aviso no se mezcla (P-0033).
        expect(pantalla.texto).toContain('1 propuesta retirada por causal legal');
        expect(pantalla.texto).not.toContain('/propuestas/3MRT');
      }
      const ninguna = await pestana.pedir('/?q=bicicletas');
      expect(ninguna.texto).toContain('Ninguna propuesta coincide con la búsqueda');
      expect(ninguna.texto).toContain('Quitar la búsqueda y los filtros');
    }));

  it('combina el texto con los filtros y conserva los criterios al ordenar y paginar', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      await sembrar(base, entorno);
      const pestana = navegador(entorno.app);
      const menciona = await pestana.pedir('/?menciona=%237qx4+k2m9');
      expect(filasDelRanking(menciona.texto)).toEqual(['B8RW']);
      expect(menciona.texto).toContain('Búsqueda avanzada (1 filtro activo)');
      // Con filtros activos el panel no se abre solo: se abre al tocar el ícono.
      expect(menciona.texto).toContain('<details class="filtros">');

      const conTexto = await pestana.pedir('/?q=jubilacion&vinculos_desde=1&vinculos_hasta=1');
      expect(filasDelRanking(conTexto.texto)).toEqual(['7QX4', 'K2M9']);
      const sinVinculos = await pestana.pedir('/?vinculos_hasta=0');
      expect(filasDelRanking(sinVinculos.texto)).toEqual([]);
      // El selector de orden lleva los criterios como campos ocultos.
      expect(conTexto.texto).toContain('<input type="hidden" name="q" value="jubilacion"/>');
    }));

  it('el filtro de vínculos admite un aviso de retiro y devuelve las vigentes que lo mencionan', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      await publicar(base, entorno.reloj, LIMITES_DE_PROPUESTA, { id: '3MRT', titulo: 'Original', cuerpo: 'Texto.', vinculos: [] });
      await publicar(base, entorno.reloj, LIMITES_DE_PROPUESTA, { id: 'T8HC', titulo: 'La menciona', cuerpo: 'Texto.', vinculos: ['3MRT'] });
      await retirar(base, entorno.reloj, '3MRT', 'orden_judicial');
      const pantalla = await navegador(entorno.app).pedir('/?menciona=3MRT');
      expect(filasDelRanking(pantalla.texto)).toEqual(['T8HC']);
    }));

  it('lleva la dirección a su forma canónica y muestra los errores sin perder lo escrito', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      await sembrar(base, entorno);
      const respuesta = await entorno.app.request('/?q=plazas&tendencia=&mis=&apoyos_desde=&menciona=&retiradas=', {
        headers: { Host: 'aplicacion.example' },
      });
      expect(respuesta.status).toBe(302);
      expect(respuesta.headers.get('Location')).toBe('/?q=plazas');
      // El orden de los campos no importa: no redirige.
      const reordenada = await entorno.app.request('/?pagina=2&orden=menos-apoyos', { headers: { Host: 'aplicacion.example' } });
      expect(reordenada.status).toBe(200);

      const conError = await navegador(entorno.app).pedir('/?menciona=casa1&apoyos_desde=');
      expect(conError.estado).toBe(200);
      expect(conError.texto).toContain('“casa1” no es un número de propuesta.');
      expect(conError.texto).toContain('value="casa1"');
      expect(conError.texto).toContain('<details class="filtros" open="">');
    }));

  it('la búsqueda por número lleva a la propuesta o al aviso de retiro, sin mezclarlo en los resultados', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      await sembrar(base, entorno);
      const pestana = navegador(entorno.app);
      const vigente = await pestana.pedir('/?q=%23b8rw');
      expect(vigente.texto).toContain('Propuesta con el número que buscaste:');
      expect(vigente.texto).toContain('<span class="pid">#B8RW</span> <a href="/propuestas/B8RW">Más árboles en las plazas</a>');

      const aviso = await pestana.pedir('/?q=3MRT');
      expect(aviso.texto).toContain('Aviso de retiro con el número que buscaste:');
      expect(aviso.texto).toContain('Propuesta removida por orden judicial');
      expect(filasDelRanking(aviso.texto)).toEqual([]);
      expect(aviso.texto).toContain('Ninguna otra propuesta coincide con la búsqueda');

      const inexistente = await pestana.pedir('/?q=ZZZZ');
      expect(inexistente.texto).not.toContain('con el número que buscaste');
    }));

  it('el filtro de retiradas muestra solo los avisos, con el texto y las fechas del retiro', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      await sembrar(base, entorno);
      const pestana = navegador(entorno.app);
      const retiradas = await pestana.pedir('/?retiradas=si');
      expect(retiradas.texto).toContain('1 propuesta retirada');
      expect(retiradas.texto).toContain('<a href="/propuestas/3MRT">Propuesta removida por orden judicial</a>');
      expect(filasDelRanking(retiradas.texto)).toEqual([]);

      // El texto busca en el del aviso (la causal), no en el contenido retirado, que no se conserva.
      expect((await pestana.pedir('/?retiradas=si&q=judicial')).texto).toContain('/propuestas/3MRT');
      expect((await pestana.pedir('/?retiradas=si&q=jubilaciones')).texto).toContain(
        'Ninguna propuesta retirada coincide con la búsqueda',
      );
      expect((await pestana.pedir('/?retiradas=si&fecha_hasta=2026-12-09')).texto).toContain('Ninguna propuesta retirada coincide');

      const conParticipacion = await pestana.pedir('/?retiradas=si&tendencia=si');
      expect(conParticipacion.texto).toContain('no se les aplican');
      expect(conParticipacion.texto).toContain('/propuestas/3MRT');
    }));

  it('el filtro de apoyos propios solo funciona con sesión, con la clave de apoyos de la sesión', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      await sembrar(base, entorno);
      const visitante = await navegador(entorno.app).pedir('/?mis=si');
      expect(visitante.texto).toContain('Para filtrar por tus apoyos, ingresá con tu identidad anónima.');
      expect(filasDelRanking(visitante.texto)).toHaveLength(3);

      const pestana = navegador(entorno.app);
      await registrarse(base, entorno, pestana, 'Zorro Verde 381');
      await pestana.pedir('/propuestas/K2M9/apoyo', {});
      expect(filasDelRanking((await pestana.pedir('/?mis=si')).texto)).toEqual(['K2M9']);
      expect(filasDelRanking((await pestana.pedir('/?mis=no')).texto).sort()).toEqual(['7QX4', 'B8RW']);
    }));
});

describe.skipIf(!hayBaseDePrueba)('buscador de propuestas para mencionar (H-12)', () => {
  it('con JavaScript: busca vigentes por texto o número, y nunca un aviso de retiro', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      await sembrar(base, entorno);
      const visitante = await entorno.app.request('/propuestas/vinculables?q=plazas', { headers: { Host: 'aplicacion.example' } });
      expect(visitante.status).toBe(401);

      const pestana = navegador(entorno.app);
      await registrarse(base, entorno, pestana, 'Zorro Verde 381');
      const buscar = async (q: string) =>
        JSON.parse((await pestana.pedir(`/propuestas/vinculables?q=${encodeURIComponent(q)}`)).texto) as {
          resultados: { id: string; titulo: string; apoyos: number }[];
        };
      expect((await buscar('jubilaciones')).resultados.map((r) => r.id)).toEqual(['7QX4', 'K2M9']);
      expect((await buscar('#b8rw')).resultados).toEqual([{ id: 'B8RW', titulo: 'Más árboles en las plazas', apoyos: 0 }]);
      expect((await buscar('3MRT')).resultados).toEqual([]);
      expect((await buscar('judicial')).resultados).toEqual([]);
    }));

  it('sin JavaScript: buscar y mencionar vuelven al editor con el borrador intacto', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      await sembrar(base, entorno);
      const pestana = navegador(entorno.app);
      await registrarse(base, entorno, pestana, 'Zorro Verde 381');
      const borrador = { titulo: 'Bancos en las plazas', cuerpo: 'Más **bancos**.', vinculos: '#B8RW', buscar_vinculo: 'jubilación' };

      const buscada = await pestana.pedir('/propuestas/nueva', { ...borrador, accion: 'buscar' });
      expect(buscada.estado).toBe(200);
      expect(buscada.texto).toContain('value="Bancos en las plazas"');
      expect(buscada.texto).toContain('Más **bancos**.');
      expect(buscada.texto).toContain('name="agregar" value="7QX4"');
      expect(buscada.texto).toContain('name="agregar" value="K2M9"');

      const mencionada = await pestana.pedir('/propuestas/nueva', { ...borrador, agregar: '7QX4' });
      expect(mencionada.texto).toContain('name="vinculos" type="text" value="#B8RW #7QX4"');
      expect(mencionada.texto).toMatch(/name="agregar" value="7QX4"[^>]*disabled/);
      // Mencionar no publica ni revisa nada.
      expect(await base.selectFrom('propuestas').select('id').where('titulo', '=', 'Bancos en las plazas').execute()).toEqual([]);
    }));
});
