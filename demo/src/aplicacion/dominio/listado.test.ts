import { describe, expect, it } from 'vitest';
import { MS_POR_DIA } from '../../comun/reloj';
import type { FilaDelListado } from '../datos/propuestas';
import { armarListado, leerOrden, leerPagina } from './listado';
import { PARAMETROS_DEL_RANKING } from './parametros';

const AHORA = new Date('2026-12-09T12:00:00Z');
const fila = (id: string, dias: number, apoyos: number, enVentana = 0): FilaDelListado => ({
  id,
  titulo: `Propuesta ${id}`,
  fecha_publicacion: new Date(AHORA.getTime() - dias * MS_POR_DIA),
  retirada_por: null,
  apoyos,
  apoyos_en_ventana: enVentana,
});
const FILAS = [fila('AAAA', 100, 300), fila('BBBB', 1, 10), fila('CCCC', 10, 50), fila('DDDD', 10, 50)];

describe('listado', () => {
  it('lee el orden y la página con valores por defecto seguros', () => {
    expect(leerOrden('apoyos')).toBe('apoyos');
    expect(leerOrden('menos-apoyos')).toBe('menos-apoyos');
    expect(leerOrden('toString')).toBe('relevancia');
    expect(leerOrden('constructor')).toBe('relevancia');
    expect(leerOrden(undefined)).toBe('relevancia');
    expect(leerPagina('3')).toBe(3);
    expect(leerPagina('0')).toBe(1);
    expect(leerPagina('2.5')).toBe(1);
    expect(leerPagina('x')).toBe(1);
  });

  it('ordena por relevancia, apoyos y fecha', () => {
    const ids = (orden: Parameters<typeof armarListado>[3]) =>
      armarListado(FILAS, AHORA, PARAMETROS_DEL_RANKING, orden, 1, 10).filas.map((f) => f.id);
    expect(ids('relevancia')).toEqual(['BBBB', 'CCCC', 'DDDD', 'AAAA']);
    expect(ids('apoyos')).toEqual(['AAAA', 'CCCC', 'DDDD', 'BBBB']);
    expect(ids('recientes')).toEqual(['BBBB', 'CCCC', 'DDDD', 'AAAA']);
    expect(ids('antiguas')).toEqual(['AAAA', 'DDDD', 'CCCC', 'BBBB']);
  });

  it('cada orden inverso es el mismo listado dado vuelta, desempates incluidos', () => {
    const ids = (orden: Parameters<typeof armarListado>[3]) =>
      armarListado(FILAS, AHORA, PARAMETROS_DEL_RANKING, orden, 1, 10).filas.map((f) => f.id);
    expect(ids('menor-relevancia')).toEqual(ids('relevancia').reverse());
    expect(ids('menos-apoyos')).toEqual(ids('apoyos').reverse());
    expect(ids('antiguas')).toEqual(ids('recientes').reverse());
  });

  it('pagina los resultados', () => {
    const l = armarListado(FILAS, AHORA, PARAMETROS_DEL_RANKING, 'relevancia', 2, 3);
    expect(l).toMatchObject({ total: 4, paginas: 2, pagina: 2 });
    expect(l.filas.map((f) => f.id)).toEqual(['AAAA']);
    expect(armarListado([], AHORA, PARAMETROS_DEL_RANKING, 'relevancia', 1, 3)).toMatchObject({ total: 0, paginas: 1, filas: [] });
  });
});
