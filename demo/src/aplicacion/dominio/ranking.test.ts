import { describe, expect, it } from 'vitest';
import { MS_POR_DIA } from '../../comun/reloj';
import { PROPUESTAS_DE_LA_SEMILLA } from '../semilla/composicion';
import { PARAMETROS_DEL_RANKING } from './parametros';
import { clasificar, percentil, type DatosDeRanking } from './ranking';

const CARGA = new Date('2026-12-09T12:00:00Z');

/**
 * Propuestas vigentes de la semilla recién cargada, según `datos_iniciales.md`. El aviso de
 * retiro (S17) no participa del ranking ni de las señales (P-0033).
 */
function semillaRecienCargada(): DatosDeRanking[] {
  return PROPUESTAS_DE_LA_SEMILLA.filter((s) => !s.retiro).map((s) => ({
    id: s.ref,
    fechaPublicacion: new Date(CARGA.getTime() - s.edadDias * MS_POR_DIA),
    apoyos: s.apoyos,
    apoyosEnVentana: s.enVentana,
  }));
}

describe('percentil', () => {
  it('usa el rango más cercano', () => {
    expect(percentil([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 90)).toBe(9);
    expect(percentil([5], 90)).toBe(5);
    expect(percentil([], 90)).toBe(0);
  });
});

describe('ranking de la semilla recién cargada (datos_iniciales.md, "Resultado esperado")', () => {
  const datos = semillaRecienCargada();
  const clasificacion = clasificar(datos, CARGA, PARAMETROS_DEL_RANKING);
  const con = (filtro: (c: { tendencia: boolean; emergente: boolean }) => boolean) =>
    [...clasificacion].filter(([, c]) => filtro(c)).map(([ref]) => ref).sort();

  it('tiene 39 propuestas vigentes, 3.294 apoyos y 205 en la ventana de tendencia', () => {
    expect(datos).toHaveLength(39);
    expect(datos.reduce((s, x) => s + x.apoyos, 0)).toBe(3294);
    expect(datos.reduce((s, x) => s + x.apoyosEnVentana, 0)).toBe(205);
  });

  it('el percentil 90 de apoyos nuevos es 20', () => {
    expect(percentil(datos.map((x) => x.apoyosEnVentana), 90)).toBe(20);
  });

  it('muestra tendencia en S36, S37, S34, S04 y S06', () => {
    expect(con((c) => c.tendencia)).toEqual(['S04', 'S06', 'S34', 'S36', 'S37']);
  });

  it('muestra emergente en S36, S37, S34, S38 y S35', () => {
    expect(con((c) => c.emergente)).toEqual(['S34', 'S35', 'S36', 'S37', 'S38']);
  });

  it('el ritmo promedio de la plataforma es 2,01 apoyos por día', () => {
    const promedio = [...clasificacion.values()].reduce((s, c) => s + c.ritmo, 0) / clasificacion.size;
    expect(promedio).toBeCloseTo(2.01, 2);
  });

  it('las primeras por relevancia son S36 (100), S37 (52), S34 (40), S38 (9) y S35 (7)', () => {
    const primeras = [...clasificacion]
      .sort(([, a], [, b]) => b.score - a.score)
      .slice(0, 5)
      .map(([ref, c]) => [ref, c.relevancia]);
    expect(primeras).toEqual([
      ['S36', 100],
      ['S37', 52],
      ['S34', 40],
      ['S38', 9],
      ['S35', 7],
    ]);
  });

  it('S39, con 3 apoyos, queda por encima de S01, que tiene 380', () => {
    expect(clasificacion.get('S39')!.score).toBeGreaterThan(clasificacion.get('S01')!.score);
  });

  it('las propuestas antiguas quedan con relevancia entre 1 y 5', () => {
    for (const ref of ['S01', 'S02', 'S03', 'S04', 'S05', 'S06']) {
      const r = clasificacion.get(ref)!.relevancia;
      expect(r).toBeGreaterThanOrEqual(1);
      expect(r).toBeLessThanOrEqual(5);
    }
  });
});

describe('señales apagadas con poca actividad (P-0029)', () => {
  it('con menos de 20 apoyos nuevos en la plataforma no hay tendencia ni emergente', () => {
    const datos: DatosDeRanking[] = [
      { id: 'A', fechaPublicacion: new Date(CARGA.getTime() - MS_POR_DIA), apoyos: 19, apoyosEnVentana: 19 },
      { id: 'B', fechaPublicacion: new Date(CARGA.getTime() - 30 * MS_POR_DIA), apoyos: 5, apoyosEnVentana: 0 },
    ];
    const c = clasificar(datos, CARGA, PARAMETROS_DEL_RANKING);
    expect([...c.values()].some((x) => x.tendencia || x.emergente)).toBe(false);
    expect(c.get('A')!.relevancia).toBe(100);
  });

  it('sin apoyos, todas las relevancias son 0', () => {
    const datos: DatosDeRanking[] = [{ id: 'A', fechaPublicacion: CARGA, apoyos: 0, apoyosEnVentana: 0 }];
    expect(clasificar(datos, CARGA, PARAMETROS_DEL_RANKING).get('A')!.relevancia).toBe(0);
  });
});
