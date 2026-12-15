// Pruebas del registro del emisor en lotes mezclados (P-0031). Usan PostgreSQL.
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { sql, type Kysely } from 'kysely';
import { describe, expect, it } from 'vitest';
import { conBaseDePrueba, conFallaSimulada, hayBaseDePrueba } from '../../comun/prueba_base';
import { RelojManual } from '../../comun/reloj';
import type { TablasEmisor } from '../esquema';
import { migracionesEmisor } from '../migraciones';
import { crearRegistroEmisor } from '../registro';
import { apagarEmisor } from '../apagado';
import { coolDownVigente } from './cool_down';
import { programarEvaluacionDiaria, RegistroDeEmisiones } from './emisiones';

const ZONA = 'America/Argentina/Buenos_Aires';
const semillas = (cantidad: number) => Array.from({ length: cantidad }, () => randomBytes(32));

function nuevoRegistro(base: Kysely<TablasEmisor>, reloj: RelojManual, azar?: (tope: number) => number) {
  return new RegistroDeEmisiones({ base, reloj, zonaHoraria: ZONA, tamanoMinimo: 10, plazoMaximoDias: 7, azar });
}

/** Filas de la tabla en el orden en que quedaron almacenadas, con la transacción que las escribió. */
async function filasAlmacenadas(base: Kysely<TablasEmisor>) {
  const { rows } = await sql<{ anon_seed: Buffer; fecha_emision: string; transaccion: string }>`
    select anon_seed, fecha_emision, xmin::text as transaccion from emisiones order by ctid`.execute(base);
  return rows;
}

describe.skipIf(!hayBaseDePrueba)('registro del emisor en lotes mezclados (P-0031)', () => {
  const conBase = (prueba: (base: Kysely<TablasEmisor>) => Promise<void>) =>
    conBaseDePrueba<TablasEmisor>(migracionesEmisor, prueba);

  it('la tabla tiene solo anon_seed y fecha_emision, sin secuencias ni marcas de tiempo', () =>
    conBase(async (base) => {
      const { rows } = await sql<{ column_name: string; data_type: string; column_default: string | null }>`
        select column_name, data_type, column_default from information_schema.columns
        where table_schema = current_schema() and table_name = 'emisiones' order by column_name`.execute(base);
      expect(rows).toEqual([
        { column_name: 'anon_seed', data_type: 'bytea', column_default: null },
        { column_name: 'fecha_emision', data_type: 'date', column_default: null },
      ]);
    }));

  it('una emisión confirmada queda en el lote abierto, en memoria, y no en la tabla', () =>
    conBase(async (base) => {
      const emisiones = nuevoRegistro(base, new RelojManual(new Date('2026-12-10T15:00:00Z')));
      const [anonSeed] = semillas(1);
      await emisiones.confirmar(anonSeed!);
      expect(emisiones.pendientesDeGuardar).toBe(1);
      expect(await filasAlmacenadas(base)).toEqual([]);
    }));

  it('la unicidad y el cool-down consultan el lote abierto además de la tabla', () =>
    conBase(async (base) => {
      const reloj = new RelojManual(new Date('2026-12-10T15:00:00Z'));
      const emisiones = nuevoRegistro(base, reloj);
      const [enElLote, enLaTabla, desconocido] = semillas(3);
      await emisiones.confirmar(enLaTabla!);
      await emisiones.guardar();
      reloj.fijar(new Date('2026-12-12T15:00:00Z'));
      await emisiones.confirmar(enElLote!);

      expect(await emisiones.fechaDeEmision(enLaTabla!)).toBe('2026-12-10');
      expect(await emisiones.fechaDeEmision(enElLote!)).toBe('2026-12-12');
      expect(await emisiones.fechaDeEmision(desconocido!)).toBeUndefined();
      expect(coolDownVigente((await emisiones.fechaDeEmision(enElLote!))!, 6, '2026-12-12')).toBe(true);
    }));

  it('la fecha de una emisión es el día de apertura del lote, antes y después de guardarlo', () =>
    conBase(async (base) => {
      const reloj = new RelojManual(new Date('2026-12-10T15:00:00Z'));
      const emisiones = nuevoRegistro(base, reloj);
      const [primera, segunda] = semillas(2);
      await emisiones.confirmar(primera!);
      reloj.fijar(new Date('2026-12-13T15:00:00Z'));
      await emisiones.confirmar(segunda!);
      expect(await emisiones.fechaDeEmision(segunda!)).toBe('2026-12-10');

      reloj.fijar(new Date('2026-12-15T15:00:00Z'));
      await emisiones.guardar();
      expect(await emisiones.fechaDeEmision(segunda!)).toBe('2026-12-10');
      expect((await filasAlmacenadas(base)).map((fila) => fila.fecha_emision)).toEqual(['2026-12-10', '2026-12-10']);
    }));

  it('el día de apertura se toma en la zona horaria del despliegue', () =>
    conBase(async (base) => {
      // Las 02:30 UTC del 10 son todavía el 9 en Buenos Aires.
      const emisiones = nuevoRegistro(base, new RelojManual(new Date('2026-12-10T02:30:00Z')));
      const [anonSeed] = semillas(1);
      await emisiones.confirmar(anonSeed!);
      expect(await emisiones.fechaDeEmision(anonSeed!)).toBe('2026-12-09');
    }));

  it('el guardado es una única transacción y deja el lote vacío', () =>
    conBase(async (base) => {
      const emisiones = nuevoRegistro(base, new RelojManual(new Date('2026-12-10T15:00:00Z')));
      for (const anonSeed of semillas(25)) await emisiones.confirmar(anonSeed);
      expect(await emisiones.guardar()).toBe(25);
      const filas = await filasAlmacenadas(base);
      expect(filas).toHaveLength(25);
      expect(new Set(filas.map((fila) => fila.transaccion)).size).toBe(1);
      expect(emisiones.pendientesDeGuardar).toBe(0);
      expect(await emisiones.guardar()).toBe(0);
    }));

  it('las filas se guardan en un orden aleatorio, no en el de las confirmaciones', () =>
    conBase(async (base) => {
      const confirmadas = semillas(30);
      const emisiones = nuevoRegistro(base, new RelojManual(new Date('2026-12-10T15:00:00Z')));
      for (const anonSeed of confirmadas) await emisiones.confirmar(anonSeed);
      await emisiones.guardar();
      const guardadas = (await filasAlmacenadas(base)).map((fila) => fila.anon_seed.toString('hex'));
      const enOrdenDeLlegada = confirmadas.map((anonSeed) => anonSeed.toString('hex'));
      expect([...guardadas].sort()).toEqual([...enOrdenDeLlegada].sort());
      // Con 30 filas, coincidir por azar con el orden de llegada es prácticamente imposible.
      expect(guardadas).not.toEqual(enOrdenDeLlegada);
    }));

  it('el orden de guardado es el que dicta el generador de azar', () =>
    conBase(async (base) => {
      const confirmadas = semillas(4);
      // Con un azar que devuelve siempre 0, la mezcla deja [b, c, d, a].
      const emisiones = nuevoRegistro(base, new RelojManual(new Date('2026-12-10T15:00:00Z')), () => 0);
      for (const anonSeed of confirmadas) await emisiones.confirmar(anonSeed);
      await emisiones.guardar();
      const guardadas = (await filasAlmacenadas(base)).map((fila) => fila.anon_seed.toString('hex'));
      const [a, b, c, d] = confirmadas.map((anonSeed) => anonSeed.toString('hex'));
      expect(guardadas).toEqual([b, c, d, a]);
    }));

  it('si el guardado falla, el lote sigue en memoria y se guarda al reintentar', () =>
    conBase(async (base) => {
      const inestable = conFallaSimulada(base);
      const emisiones = nuevoRegistro(inestable.base, new RelojManual(new Date('2026-12-10T15:00:00Z')));
      const confirmadas = semillas(3);
      for (const anonSeed of confirmadas) await emisiones.confirmar(anonSeed);
      inestable.falla.activa = true;
      await expect(emisiones.guardar()).rejects.toThrow('Falla simulada');
      expect(emisiones.pendientesDeGuardar).toBe(3);
      expect(await emisiones.fechaDeEmision(confirmadas[0]!)).toBe('2026-12-10');
      inestable.falla.activa = false;
      expect(await filasAlmacenadas(base)).toHaveLength(0);
      expect(await emisiones.guardar()).toBe(3);
      expect(await filasAlmacenadas(base)).toHaveLength(3);
    }));

  it('una renovación reemplaza la fecha de la fila, sin agregar otra', () =>
    conBase(async (base) => {
      const reloj = new RelojManual(new Date('2026-01-10T15:00:00Z'));
      const emisiones = nuevoRegistro(base, reloj);
      const [anonSeed] = semillas(1);
      await emisiones.confirmar(anonSeed!);
      await emisiones.guardar();
      reloj.fijar(new Date('2026-12-10T15:00:00Z'));
      await emisiones.confirmar(anonSeed!);
      expect(await emisiones.fechaDeEmision(anonSeed!)).toBe('2026-12-10');
      await emisiones.guardar();
      expect((await filasAlmacenadas(base)).map((fila) => fila.fecha_emision)).toEqual(['2026-12-10']);
    }));

  it('la evaluación diaria guarda el lote si reúne el tamaño mínimo', () =>
    conBase(async (base) => {
      const emisiones = nuevoRegistro(base, new RelojManual(new Date('2026-12-10T15:00:00Z')));
      for (const anonSeed of semillas(9)) await emisiones.confirmar(anonSeed);
      expect(await emisiones.evaluar()).toBe(false);
      expect(await filasAlmacenadas(base)).toHaveLength(0);
      for (const anonSeed of semillas(1)) await emisiones.confirmar(anonSeed);
      expect(await emisiones.evaluar()).toBe(true);
      expect(await filasAlmacenadas(base)).toHaveLength(10);
    }));

  it('la evaluación diaria guarda un lote chico cuando vence su plazo máximo', () =>
    conBase(async (base) => {
      const reloj = new RelojManual(new Date('2026-12-10T15:00:00Z'));
      const emisiones = nuevoRegistro(base, reloj);
      for (const anonSeed of semillas(2)) await emisiones.confirmar(anonSeed);
      reloj.fijar(new Date('2026-12-16T15:00:00Z'));
      expect(await emisiones.evaluar()).toBe(false);
      reloj.fijar(new Date('2026-12-17T03:00:00Z'));
      expect(await emisiones.evaluar()).toBe(true);
      expect(await filasAlmacenadas(base)).toHaveLength(2);
      expect(await emisiones.evaluar()).toBe(false);
    }));

  it('la evaluación corre una vez, al cambiar el día en la zona horaria del despliegue', () =>
    conBase(async (base) => {
      const reloj = new RelojManual(new Date('2026-12-10T15:00:00Z'));
      const inestable = conFallaSimulada(base);
      const emisiones = nuevoRegistro(inestable.base, reloj);
      let guardados = 0;
      const errores: unknown[] = [];
      const evaluacion = programarEvaluacionDiaria({
        emisiones,
        reloj,
        zonaHoraria: ZONA,
        alGuardar: () => guardados++,
        alFallar: (error) => errores.push(error),
      });
      try {
        for (const anonSeed of semillas(12)) await emisiones.confirmar(anonSeed);
        await evaluacion.revisar();
        // Las 02:59 UTC del 11 son todavía el 10 en Buenos Aires: no cambió el día.
        reloj.fijar(new Date('2026-12-11T02:59:00Z'));
        await evaluacion.revisar();
        expect(guardados).toBe(0);

        // Si el guardado falla, se reintenta en la revisión siguiente.
        reloj.fijar(new Date('2026-12-11T03:00:00Z'));
        inestable.falla.activa = true;
        await evaluacion.revisar();
        expect(errores).toHaveLength(1);
        expect(guardados).toBe(0);
        inestable.falla.activa = false;
        await evaluacion.revisar();
        expect(guardados).toBe(1);
        expect(await filasAlmacenadas(base)).toHaveLength(12);

        // Ya evaluado ese día: una emisión posterior espera a la evaluación del día siguiente.
        for (const anonSeed of semillas(11)) await emisiones.confirmar(anonSeed);
        await evaluacion.revisar();
        expect(guardados).toBe(1);
        reloj.fijar(new Date('2026-12-12T03:00:00Z'));
        await evaluacion.revisar();
        expect(guardados).toBe(2);
      } finally {
        evaluacion.detener();
      }
    }));
});

describe('registro de eventos del emisor', () => {
  it('nunca escribe el anon_seed (P-0031)', () => {
    const directorio = mkdtempSync(join(tmpdir(), 'emisor-'));
    const registro = crearRegistroEmisor(directorio, 7, new RelojManual(new Date('2026-12-10T15:00:00Z')));
    const anonSeed = randomBytes(32);
    registro.registrar('emision_exitosa', { anon_seed: anonSeed.toString('hex') });
    registro.registrar('error_interno', { anon_seed: anonSeed.toString('base64'), origen: 'prueba' });
    const escrito = readdirSync(directorio).map((archivo) => readFileSync(join(directorio, archivo), 'utf8')).join('');
    expect(escrito).toContain('emision_exitosa');
    expect(escrito).not.toContain(anonSeed.toString('hex'));
    expect(escrito).not.toContain(anonSeed.toString('base64'));
  });
});

describe.skipIf(!hayBaseDePrueba)('apagado ordenado del emisor (P-0031)', () => {
  it('guarda el lote abierto antes de detenerse, cualquiera sea su tamaño', () =>
    conBaseDePrueba<TablasEmisor>(migracionesEmisor, async (base) => {
      const emisiones = nuevoRegistro(base, new RelojManual(new Date('2026-12-10T15:00:00Z')));
      for (const anonSeed of semillas(2)) await emisiones.confirmar(anonSeed);
      const pasos: string[] = [];
      await apagarEmisor({
        emisiones,
        dejarDeAtender: () => pasos.push('deja de atender'),
        alGuardar: () => pasos.push('lote guardado'),
        alFallar: () => pasos.push('falla'),
      });
      expect(pasos).toEqual(['deja de atender', 'lote guardado']);
      expect(await filasAlmacenadas(base)).toHaveLength(2);
      expect(emisiones.pendientesDeGuardar).toBe(0);
    }));

  it('reintenta el guardado si falla y no registra nada si el lote está vacío', () =>
    conBaseDePrueba<TablasEmisor>(migracionesEmisor, async (base) => {
      const inestable = conFallaSimulada(base);
      const emisiones = nuevoRegistro(inestable.base, new RelojManual(new Date('2026-12-10T15:00:00Z')));
      const pasos: string[] = [];
      const apagar = () =>
        apagarEmisor({
          emisiones,
          dejarDeAtender: () => {},
          alGuardar: () => pasos.push('lote guardado'),
          alFallar: () => {
            pasos.push('falla');
            // La base vuelve a estar disponible antes del reintento.
            inestable.falla.activa = false;
          },
          pausaMs: 20,
        });
      await apagar();
      expect(pasos).toEqual([]);

      for (const anonSeed of semillas(3)) await emisiones.confirmar(anonSeed);
      inestable.falla.activa = true;
      await apagar();
      expect(pasos).toEqual(['falla', 'lote guardado']);
      expect(await filasAlmacenadas(base)).toHaveLength(3);
    }));
});
