import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { MS_POR_HORA, RelojManual } from '../../comun/reloj';
import { horaDeApoyo } from '../dominio/apoyos';
import { LIMITES_DE_PROPUESTA, PARAMETROS_DEL_RANKING } from '../dominio/parametros';
import { clasificar, inicioDeVentanaDeTendencia } from '../dominio/ranking';
import { cantidadDePropuestas, cantidadDeRetiros, datosDePropuesta, propuestasConConteos, propuestasRetiradas } from '../datos/propuestas';
import { conBaseDePrueba, hayBaseDePrueba } from '../../comun/prueba_base';
import { migracionesAplicacion } from '../migraciones';
import type { TablasAplicacion } from '../esquema';
import { PROPUESTAS_DE_LA_SEMILLA } from './composicion';
import { horasDeLosApoyos, sembrar } from './sembrar';
import { TEXTOS_DE_LA_SEMILLA } from './textos';

const CARGA = new Date('2026-12-09T15:37:00Z');

/** Generador determinista para que las pruebas sean reproducibles. */
function aleatorioFijo(semilla = 42) {
  let x = semilla;
  return () => {
    x = (x * 1103515245 + 12345) % 2 ** 31;
    return x / 2 ** 31;
  };
}

describe('distribución de los apoyos de la semilla', () => {
  const inicio = CARGA.getTime() - 48 * MS_POR_HORA;
  const aleatorio = aleatorioFijo();

  for (const s of PROPUESTAS_DE_LA_SEMILLA) {
    it(`${s.ref}: ${s.apoyos} apoyos, ${s.enVentana} en la ventana una vez truncada la hora`, () => {
      const horas = horasDeLosApoyos(s, CARGA, 48, aleatorio).map(horaDeApoyo);
      expect(horas).toHaveLength(s.apoyos);
      expect(horas.filter((h) => h.getTime() >= inicio)).toHaveLength(s.enVentana);
      expect(horas.every((h) => h.getTime() <= CARGA.getTime())).toBe(true);
    });
  }
});

describe('textos de la semilla', () => {
  it('cada propuesta tiene título y cuerpo dentro de los límites de P-0018', () => {
    for (const s of PROPUESTAS_DE_LA_SEMILLA) {
      const t = TEXTOS_DE_LA_SEMILLA[s.ref]!;
      expect([...t.titulo].length, s.ref).toBeLessThanOrEqual(LIMITES_DE_PROPUESTA.titulo);
      expect([...t.cuerpo].length, s.ref).toBeLessThanOrEqual(LIMITES_DE_PROPUESTA.cuerpo);
    }
  });

  it('S29 tiene un título cercano al máximo y S28 un texto extenso', () => {
    expect([...TEXTOS_DE_LA_SEMILLA.S29!.titulo].length).toBeGreaterThan(170);
    expect(TEXTOS_DE_LA_SEMILLA.S28!.cuerpo.length).toBeGreaterThan(7000);
  });

  it('las direcciones web usan solo dominios reservados para ejemplos', () => {
    for (const { cuerpo } of Object.values(TEXTOS_DE_LA_SEMILLA)) {
      for (const url of cuerpo.match(/https?:\/\/\S+/g) ?? []) {
        expect(new URL(url).hostname).toMatch(/\.example\.org$/);
      }
    }
  });
});

describe.skipIf(!hayBaseDePrueba)('siembra completa sobre PostgreSQL', () => {
  it('carga la semilla con las reglas de la aplicación y produce el ranking esperado', async () => {
    await conBaseDePrueba<TablasAplicacion>(migracionesAplicacion, async (base) => {
      const reloj = new RelojManual(CARGA);
      const resultado = await sembrar(base, reloj, LIMITES_DE_PROPUESTA, PARAMETROS_DEL_RANKING, aleatorioFijo(7));
      expect(resultado).toEqual({ sembrada: true, propuestas: 40, apoyos: 3294 });

      const filas = await propuestasConConteos(base, inicioDeVentanaDeTendencia(CARGA, PARAMETROS_DEL_RANKING));
      expect(filas.reduce((s, f) => s + f.apoyos, 0)).toBe(3294);
      expect(filas.reduce((s, f) => s + f.apoyos_en_ventana, 0)).toBe(205);

      // El aviso de retiro de S17 (P-0023): título y cuerpo de la causal, sin apoyos, con la
      // fecha del retiro, y fuera de las propuestas vigentes (P-0033).
      expect(filas).toHaveLength(39);
      expect(filas.find((f) => f.id === '3MRT')).toBeUndefined();
      expect(await cantidadDeRetiros(base)).toBe(1);
      const [s17] = await propuestasRetiradas(base);
      expect(s17!.id).toBe('3MRT');
      expect(s17!.titulo).toBe('Propuesta removida por orden judicial');
      expect((CARGA.getTime() - s17!.fechaRetiro.getTime()) / 86_400_000).toBe(20);
      expect((await datosDePropuesta(base, '3MRT'))!.retirada).toBe(true);
      expect(await base.selectFrom('apoyos').select('etiqueta').where('propuesta_id', '=', '3MRT').execute()).toEqual([]);
      // El vínculo entrante de S21 se mantiene.
      const entrantes = await base.selectFrom('vinculos').selectAll().where('destino', '=', '3MRT').execute();
      expect(entrantes).toEqual([{ origen: 'T8HC', destino: '3MRT' }]);

      const c = clasificar(
        filas.map((f) => ({
          id: f.id,
          fechaPublicacion: f.fecha_publicacion,
          apoyos: f.apoyos,
          apoyosEnVentana: f.apoyos_en_ventana,
        })),
        CARGA,
        PARAMETROS_DEL_RANKING,
      );
      expect(c.get('7QX4')!.relevancia).toBe(100);
      expect([...c].filter(([, x]) => x.tendencia).map(([id]) => id).sort()).toEqual(
        ['7QX4', 'K2M9', 'B8RW', 'N6FA', '9VCE'].sort(),
      );

      // Una segunda ejecución no cambia nada (DI-0003, Decisión 3).
      expect(await sembrar(base, reloj, LIMITES_DE_PROPUESTA, PARAMETROS_DEL_RANKING)).toEqual({
        sembrada: false,
        propuestas: 0,
        apoyos: 0,
      });
      expect(await cantidadDePropuestas(base)).toBe(40);
    });
  }, 60_000);

  it('rechaza vínculos a propuestas posteriores y apoyos a propuestas retiradas', async () => {
    const { publicar, retirar, apoyar, RechazoDePropuesta } = await import('../datos/propuestas');
    await conBaseDePrueba<TablasAplicacion>(migracionesAplicacion, async (base) => {
      const reloj = new RelojManual(CARGA);
      await publicar(base, reloj, LIMITES_DE_PROPUESTA, { id: 'AAAA', titulo: 'Una', cuerpo: 'Texto', vinculos: [] });
      await expect(
        publicar(base, reloj, LIMITES_DE_PROPUESTA, { id: 'BBBB', titulo: 'Dos', cuerpo: 'Texto', vinculos: ['CCCC'] }),
      ).rejects.toThrow(RechazoDePropuesta);
      await retirar(base, reloj, 'AAAA', 'contenido_manifiestamente_ilegal');
      await expect(base.transaction().execute((t) => apoyar(t, reloj, randomBytes(32), 'AAAA'))).rejects.toThrow(
        'propuesta_retirada',
      );
    });
  });
});
