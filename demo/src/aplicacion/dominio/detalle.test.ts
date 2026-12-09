import { describe, expect, it } from 'vitest';
import { MS_POR_DIA } from '../../comun/reloj';
import type { FilaDelListado } from '../datos/propuestas';
import { armarDetalle } from './detalle';
import { armarListado } from './listado';
import { PARAMETROS_DEL_RANKING } from './parametros';

const AHORA = new Date('2026-12-09T12:00:00Z');
const fila = (id: string, dias: number, apoyos: number): FilaDelListado => ({
  id,
  titulo: `Propuesta ${id}`,
  fecha_publicacion: new Date(AHORA.getTime() - dias * MS_POR_DIA),
  retirada_por: null,
  apoyos,
  apoyos_en_ventana: 0,
});
const FILAS = [fila('AAAA', 100, 300), fila('BBBB', 1, 10), fila('CCCC', 10, 50)];

describe('detalle de una propuesta', () => {
  it('muestra la misma relevancia que el listado y ordena los vínculos por relevancia', () => {
    const d = armarDetalle(FILAS, AHORA, PARAMETROS_DEL_RANKING, 'AAAA', 'cuerpo', {
      menciona: ['CCCC', 'BBBB'],
      laMencionan: [],
    })!;
    const enElListado = armarListado(FILAS, AHORA, PARAMETROS_DEL_RANKING, 'relevancia', 1, 10).filas;
    expect(d.propuesta.relevancia).toBe(enElListado.find((f) => f.id === 'AAAA')!.relevancia);
    expect(d.menciona.map((f) => f.id)).toEqual(['BBBB', 'CCCC']);
    expect(d.laMencionan).toEqual([]);
    expect(d.cuerpo).toBe('cuerpo');
  });

  it('devuelve null si la propuesta no existe e ignora vínculos a propuestas que no están', () => {
    expect(armarDetalle(FILAS, AHORA, PARAMETROS_DEL_RANKING, 'ZZZZ', '', { menciona: [], laMencionan: [] })).toBeNull();
    const d = armarDetalle(FILAS, AHORA, PARAMETROS_DEL_RANKING, 'BBBB', '', { menciona: ['ZZZZ'], laMencionan: ['AAAA'] })!;
    expect(d.menciona).toEqual([]);
    expect(d.laMencionan.map((f) => f.id)).toEqual(['AAAA']);
  });
});
