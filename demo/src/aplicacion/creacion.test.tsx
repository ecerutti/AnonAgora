// Pruebas de la creación de propuestas por HTTP (F-AP-08, P-0011, P-0017, P-0022, P-0030,
// P-0033). Usan PostgreSQL.
import type { Kysely } from 'kysely';
import { describe, expect, it } from 'vitest';
import { conBaseDePrueba, hayBaseDePrueba } from '../comun/prueba_base';
import { diasConsumidos, purgarCupoVencido } from './datos/cupo';
import { publicar, publicarComoCiudadano, RechazoDePropuesta, retirar } from './datos/propuestas';
import { LIMITES_DE_PROPUESTA } from './dominio/parametros';
import { RevisorNoDisponible, type Revisor } from './dominio/revisor';
import type { TablasAplicacion } from './esquema';
import { migracionesAplicacion } from './migraciones';
import { armarAplicacion, emitir, HASH, MINUTO, navegador, revisorDePrueba } from './prueba_servidor';

const conBase = (prueba: (base: Kysely<TablasAplicacion>) => Promise<void>) =>
  conBaseDePrueba<TablasAplicacion>(migracionesAplicacion, prueba);

type Entorno = ReturnType<typeof armarAplicacion>;
type Pestana = ReturnType<typeof navegador>;

const DIA = 24 * 60 * MINUTO;

/** Registro completo (frase, tutorial y términos): deja la sesión abierta en `pestana`. */
async function registrarse(base: Kysely<TablasAplicacion>, entorno: Entorno, pestana: Pestana, pseudonimo: string) {
  const { ticket } = await emitir(base, pseudonimo, entorno.reloj.ahora());
  await pestana.pedir('/registro/continuar', { ticket }, { sitio: 'same-site' });
  await pestana.pedir('/registro/frase', { hash: HASH });
  await pestana.pedir('/tutorial', {});
  await pestana.pedir('/terminos/aceptar', { decision: 'acepto' });
}

/** Dos propuestas, una de ellas retirada por causal legal. */
async function sembrar(base: Kysely<TablasAplicacion>, entorno: Entorno) {
  for (const id of ['7QX4', '3MRT']) {
    await publicar(base, entorno.reloj, LIMITES_DE_PROPUESTA, { id, titulo: `Propuesta ${id}`, cuerpo: 'Cuerpo de prueba.', vinculos: [] });
  }
  await retirar(base, entorno.reloj, '3MRT', 'orden_judicial');
}

const BORRADOR = {
  titulo: 'Un semáforo frente a la escuela',
  cuerpo: '## Problema\n\nEl cruce es **peligroso**.\n\n- Muchos chicos\n- Poca visibilidad',
  vinculos: '#7qx4',
};

/** Las propuestas nuevas: las que no son del seed de la prueba. */
const nuevas = async (base: Kysely<TablasAplicacion>) =>
  base.selectFrom('propuestas').selectAll().where('id', 'not in', ['7QX4', '3MRT']).execute();

const ciudadanos = (base: Kysely<TablasAplicacion>) => base.selectFrom('ciudadanos').selectAll().execute();

const apoyosEnLaFicha = (texto: string) => /<dt>Apoyos<\/dt><dd class="dato-fuerte">(\d+)<\/dd>/.exec(texto)?.[1];

describe.skipIf(!hayBaseDePrueba)('creación de propuestas (F-AP-08)', () => {
  it('desde el listado: recordatorio, editor, vista previa, revisor y publicación', () =>
    conBase(async (base) => {
      const { revisor, recibidos } = revisorDePrueba();
      const entorno = armarAplicacion(base, { revisor });
      await sembrar(base, entorno);
      const pestana = navegador(entorno.app);
      await registrarse(base, entorno, pestana, 'Zorro Verde 381');
      const registroAntes = await ciudadanos(base);

      const recordatorio = await pestana.pedir('/propuestas/nueva');
      expect(recordatorio.texto).toContain('Antes de crear una propuesta');
      expect(recordatorio.texto).toContain('Podés publicar hasta 2 propuestas cada 365 días.');
      expect(recordatorio.texto).not.toContain('Te quedan');
      expect(recordatorio.texto).toContain('href="/propuestas/nueva/redactar"');

      const editor = await pestana.pedir('/propuestas/nueva/redactar');
      expect(editor.texto).toContain('<h1 id="t-paso">Nueva propuesta</h1>');
      expect(editor.texto).toContain('data-barra-de="cuerpo"');
      expect(editor.texto).toContain('data-editor');
      expect(editor.texto).toContain('Esta propuesta va a ocupar uno de los 2 lugares que te quedan para publicar, durante 365 días.');
      expect(editor.texto).toContain('aria-label="Negrita"');
      expect(editor.encabezados.get('Cache-Control')).toBe('no-store');

      // Revisar envía el texto al revisor y, aprobado, muestra la vista previa.
      const vista = await pestana.pedir('/propuestas/nueva', { ...BORRADOR, accion: 'revisar' });
      expect(vista.estado).toBe(200);
      expect(vista.texto).toContain('Revisá tu propuesta antes de publicarla');
      expect(vista.texto).toContain('El revisor de lenguaje no encontró problemas.');
      expect(vista.texto).toContain('<strong>peligroso</strong>');
      expect(vista.texto).toContain('<span class="pid">#7QX4</span> Propuesta 7QX4');
      expect(recibidos).toHaveLength(1);
      expect(await nuevas(base)).toHaveLength(0);

      const publicada = await pestana.pedir('/propuestas/nueva', { ...BORRADOR, accion: 'publicar' });
      const [propuesta] = await nuevas(base);
      expect(propuesta).toMatchObject({ titulo: BORRADOR.titulo, cuerpo: BORRADOR.cuerpo, retirada_por: null });
      expect(publicada.ruta).toBe(`/propuestas/${propuesta!.id}`);
      expect(publicada.texto).toContain('Tu propuesta quedó publicada.');
      expect(publicada.texto).toContain('Apoyás esta propuesta.');
      expect(apoyosEnLaFicha(publicada.texto)).toBe('1');
      // Publicar el texto aprobado no vuelve a llamar al revisor, que recibió solo el título y el cuerpo.
      expect(recibidos).toEqual([{ titulo: BORRADOR.titulo, cuerpo: BORRADOR.cuerpo }]);

      // La confirmación se muestra una sola vez.
      expect((await pestana.pedir(`/propuestas/${propuesta!.id}`)).texto).not.toContain('Tu propuesta quedó publicada.');

      // Vínculo, apoyo del autor y cupo, sin el anon_id (P-0030); el registro del ciudadano no cambió.
      expect(await base.selectFrom('vinculos').selectAll().where('origen', '=', propuesta!.id).execute()).toEqual([
        { origen: propuesta!.id, destino: '7QX4' },
      ]);
      expect(await base.selectFrom('apoyos').select('propuesta_id').where('propuesta_id', '=', propuesta!.id).execute()).toHaveLength(1);
      const cupo = await base.selectFrom('cupo').selectAll().execute();
      expect(cupo).toHaveLength(1);
      expect(Object.keys(cupo[0]!).sort()).toEqual(['dia', 'etiqueta']);
      expect(cupo[0]!.dia).toBe('2026-12-10');
      expect(await ciudadanos(base)).toEqual(registroAntes);

      // El registro de eventos anota la publicación, sin el texto ni el número.
      const registrado = entorno.registrado();
      expect(registrado).toContain('"evento":"publicacion"');
      expect(registrado).not.toContain('semáforo');
      expect(registrado).not.toContain(propuesta!.id);

      // Con un lugar ocupado, el editor lo informa.
      expect((await pestana.pedir('/propuestas/nueva/redactar')).texto).toContain(
        'Esta propuesta va a ocupar el último lugar que te queda para publicar, durante 365 días.',
      );
    }));

  it('desde el detalle: el editor se abre con la propuesta vinculada, sin recordatorio', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base);
      await sembrar(base, entorno);
      const pestana = navegador(entorno.app);
      await registrarse(base, entorno, pestana, 'Zorro Verde 381');

      const editor = await pestana.pedir('/propuestas/nueva?vinculo=7qx4');
      expect(editor.texto).toContain('<h1 id="t-paso">Nueva propuesta</h1>');
      expect(editor.texto).toContain('value="#7QX4"');
      expect(editor.texto).toContain('<input type="hidden" name="desde" value="7QX4"/>');
      expect(editor.texto).toContain('<a href="/propuestas/7QX4">Cancelar</a>');
      expect(editor.texto).not.toContain('Antes de crear una propuesta');
    }));

  it('sin sesión lleva al ingreso', () =>
    conBase(async (base) => {
      const pestana = navegador(armarAplicacion(base).app);
      expect((await pestana.pedir('/propuestas/nueva')).ruta).toBe('/ingresar');
      expect((await pestana.pedir('/propuestas/nueva', { ...BORRADOR, accion: 'publicar' })).ruta).toBe('/ingresar');
    }));

  it('rechaza vínculos a propuestas inexistentes o retiradas, y conserva el texto (P-0033)', () =>
    conBase(async (base) => {
      const { revisor, recibidos } = revisorDePrueba();
      const entorno = armarAplicacion(base, { revisor });
      await sembrar(base, entorno);
      const pestana = navegador(entorno.app);
      await registrarse(base, entorno, pestana, 'Zorro Verde 381');

      for (const accion of ['revisar', 'publicar']) {
        const editor = await pestana.pedir('/propuestas/nueva', { ...BORRADOR, vinculos: '7QX4 3MRT 9ZZZ', accion });
        expect(editor.estado).toBe(400);
        expect(editor.texto).toContain('No existe ninguna propuesta con el número #9ZZZ.');
        expect(editor.texto).toContain('La propuesta #3MRT fue retirada y no se puede mencionar.');
        expect(editor.texto).toContain(`value="${BORRADOR.titulo}"`);
        expect(editor.texto).toContain('El cruce es **peligroso**.');
      }
      expect(recibidos).toHaveLength(0);
      expect(await nuevas(base)).toHaveLength(0);

      // La operación de publicación también lo rechaza.
      await expect(
        publicar(base, entorno.reloj, LIMITES_DE_PROPUESTA, { id: '8KF2', titulo: 'T', cuerpo: 'C', vinculos: ['3MRT'] }),
      ).rejects.toMatchObject({ motivo: 'vinculo_retirado', ids: ['3MRT'] });
    }));

  it('ante un rechazo del revisor, vuelve al editor con el texto y el aspecto a revisar (P-0011)', () =>
    conBase(async (base) => {
      const { revisor } = revisorDePrueba(async () => ({ resultado: 'rechazada', aspectos: ['agresivo', 'discriminatorio'] }));
      const entorno = armarAplicacion(base, { revisor });
      await sembrar(base, entorno);
      const pestana = navegador(entorno.app);
      await registrarse(base, entorno, pestana, 'Zorro Verde 381');

      const editor = await pestana.pedir('/propuestas/nueva', { ...BORRADOR, accion: 'revisar' });
      expect(editor.texto).toContain('Tu propuesta es importante.');
      expect(editor.texto).toContain('Aspectos a revisar: Lenguaje agresivo o amenazante; Lenguaje discriminatorio');
      expect(editor.texto).toContain('El cruce es **peligroso**.');
      expect(await nuevas(base)).toHaveLength(0);
      expect(await base.selectFrom('cupo').selectAll().execute()).toHaveLength(0);
      const registrado = entorno.registrado();
      expect(registrado).toContain('"evento":"rechazo_del_revisor"');
      expect(registrado).not.toContain('agresivo');
    }));

  it('si el texto cambió después de la revisión, publicar lo vuelve a revisar', () =>
    conBase(async (base) => {
      const { revisor, recibidos } = revisorDePrueba(async ({ cuerpo }) =>
        cuerpo.includes('insulto') ? { resultado: 'rechazada', aspectos: ['agresivo'] } : { resultado: 'aprobada' },
      );
      const entorno = armarAplicacion(base, { revisor });
      await sembrar(base, entorno);
      const pestana = navegador(entorno.app);
      await registrarse(base, entorno, pestana, 'Zorro Verde 381');

      await pestana.pedir('/propuestas/nueva', { ...BORRADOR, accion: 'revisar' });
      const cambiado = await pestana.pedir('/propuestas/nueva', { ...BORRADOR, cuerpo: 'Ahora con un insulto.', accion: 'publicar' });
      expect(recibidos).toHaveLength(2);
      expect(cambiado.texto).toContain('Aspecto a revisar: Lenguaje agresivo o amenazante');
      expect(await nuevas(base)).toHaveLength(0);
    }));

  it('si el revisor no está disponible, no publica ni guarda nada (P-0022, fail-closed)', () =>
    conBase(async (base) => {
      const caido: Revisor = {
        revisar: async () => {
          throw new RevisorNoDisponible(503);
        },
      };
      const entorno = armarAplicacion(base, { revisor: caido });
      await sembrar(base, entorno);
      const pestana = navegador(entorno.app);
      await registrarse(base, entorno, pestana, 'Zorro Verde 381');

      const editor = await pestana.pedir('/propuestas/nueva', { ...BORRADOR, accion: 'revisar' });
      expect(editor.texto).toContain('El servicio que revisa el lenguaje de las propuestas no está disponible en este momento.');
      expect(editor.texto).toContain('El cruce es **peligroso**.');
      expect(await nuevas(base)).toHaveLength(0);
      expect(await base.selectFrom('cupo').selectAll().execute()).toHaveLength(0);
      expect(entorno.registrado()).toContain('"evento":"error_del_revisor","estado":503');
    }));

  it('con el cupo agotado no abre el editor ni publica, e informa cuándo se libera (P-0017)', () =>
    conBase(async (base) => {
      const entorno = armarAplicacion(base, { cupoAnual: 1 });
      await sembrar(base, entorno);
      const pestana = navegador(entorno.app);
      await registrarse(base, entorno, pestana, 'Zorro Verde 381');
      await pestana.pedir('/propuestas/nueva', { ...BORRADOR, accion: 'publicar' });
      expect(await nuevas(base)).toHaveLength(1);

      for (const ruta of ['/propuestas/nueva', '/propuestas/nueva/redactar', '/propuestas/nueva?vinculo=7QX4']) {
        const aviso = await pestana.pedir(ruta);
        expect(aviso.texto).toContain('Ya usaste tu lugar para publicar');
        expect(aviso.texto).toContain('Un lugar se libera el 10 de diciembre de 2027.');
        expect(aviso.texto).not.toContain('<textarea');
      }
      const otra = await pestana.pedir('/propuestas/nueva', { ...BORRADOR, titulo: 'Otra', accion: 'publicar' });
      expect(otra.texto).toContain('Ya usaste tu lugar para publicar');
      expect(await nuevas(base)).toHaveLength(1);

      // 365 días después, el lugar se libera.
      entorno.reloj.fijar(new Date(entorno.reloj.ahora().getTime() + 365 * DIA));
      await registrarse(base, entorno, navegador(entorno.app), 'Zorro Verde 382');
      await pestana.pedir('/ingresar', { identidad: 'Zorro Verde 381', hash: HASH });
      expect((await pestana.pedir('/propuestas/nueva/redactar')).texto).toContain('<textarea');
    }));
});

describe.skipIf(!hayBaseDePrueba)('publicación de un ciudadano (P-0030)', () => {
  const claves = () => ({ claveDeApoyos: Buffer.alloc(32, 1), claveDeCupo: Buffer.alloc(32, 2) });
  const borrador = (titulo: string) => ({ titulo, cuerpo: 'Cuerpo.', vinculos: [] as string[] });

  it('dos publicaciones simultáneas toman posiciones distintas del día, y el cupo las limita', () =>
    conBase(async (base) => {
      const { reloj } = armarAplicacion(base);
      const cupo = { limite: 2, zonaHoraria: 'America/Argentina/Buenos_Aires' };
      const k = claves();
      const ids = await Promise.all([
        publicarComoCiudadano(base, reloj, LIMITES_DE_PROPUESTA, cupo, k, borrador('Una')),
        publicarComoCiudadano(base, reloj, LIMITES_DE_PROPUESTA, cupo, k, borrador('Otra')),
      ]);
      expect(new Set(ids).size).toBe(2);
      expect(await diasConsumidos(base, k.claveDeCupo, '2026-12-10')).toEqual(['2026-12-10', '2026-12-10']);

      const tercera = publicarComoCiudadano(base, reloj, LIMITES_DE_PROPUESTA, cupo, k, borrador('Tercera'));
      await expect(tercera).rejects.toMatchObject({ motivo: 'cupo_agotado' });
      // Otra identidad tiene su propio cupo.
      await publicarComoCiudadano(base, reloj, LIMITES_DE_PROPUESTA, cupo, { ...k, claveDeCupo: Buffer.alloc(32, 3) }, borrador('Ajena'));
    }));

  it('con el límite en 0 publica sin límite y registra igual cada publicación', () =>
    conBase(async (base) => {
      const { reloj } = armarAplicacion(base);
      const cupo = { limite: 0, zonaHoraria: 'America/Argentina/Buenos_Aires' };
      const k = claves();
      for (const titulo of ['Una', 'Dos', 'Tres']) await publicarComoCiudadano(base, reloj, LIMITES_DE_PROPUESTA, cupo, k, borrador(titulo));
      expect(await diasConsumidos(base, k.claveDeCupo, '2026-12-10')).toHaveLength(3);
    }));

  it('es atómica: si un vínculo no vale, no guarda la propuesta, el cupo ni el apoyo', () =>
    conBase(async (base) => {
      const { reloj } = armarAplicacion(base);
      const cupo = { limite: 2, zonaHoraria: 'America/Argentina/Buenos_Aires' };
      const error = await publicarComoCiudadano(base, reloj, LIMITES_DE_PROPUESTA, cupo, claves(), {
        ...borrador('Una'),
        vinculos: ['9ZZZ'],
      }).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(RechazoDePropuesta);
      expect((error as RechazoDePropuesta).motivo).toBe('vinculo_inexistente');
      for (const tabla of ['propuestas', 'cupo', 'apoyos'] as const) {
        expect(await base.selectFrom(tabla).selectAll().execute()).toHaveLength(0);
      }
    }));

  it('la purga quita las etiquetas de más de 365 días', () =>
    conBase(async (base) => {
      await base
        .insertInto('cupo')
        .values([
          { etiqueta: Buffer.alloc(32, 1), dia: '2025-12-10' },
          { etiqueta: Buffer.alloc(32, 2), dia: '2025-12-11' },
        ])
        .execute();
      await purgarCupoVencido(base, '2026-12-10');
      expect((await base.selectFrom('cupo').select('dia').execute()).map((f) => f.dia)).toEqual(['2025-12-11']);
    }));
});
