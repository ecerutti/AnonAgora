import { describe, expect, it } from 'vitest';
import { MS_POR_DIA } from '../../comun/reloj';
import type { FilaDeRetiro, FilaDelListado } from '../datos/propuestas';
import { armarAviso, armarDetalle } from './detalle';
import { armarListado } from './listado';
import { PARAMETROS_DEL_RANKING } from './parametros';

const AHORA = new Date('2026-12-09T12:00:00Z');
const fila = (id: string, dias: number, apoyos: number): FilaDelListado => ({
  id,
  titulo: `Propuesta ${id}`,
  fecha_publicacion: new Date(AHORA.getTime() - dias * MS_POR_DIA),
  apoyos,
  apoyos_en_ventana: 0,
});
const FILAS = [fila('AAAA', 100, 300), fila('BBBB', 1, 10), fila('CCCC', 10, 50)];
const RETIRADAS: FilaDeRetiro[] = [
  { id: 'RRRR', titulo: 'Propuesta removida por orden judicial', fechaRetiro: new Date(AHORA.getTime() - 5 * MS_POR_DIA) },
];

describe('detalle de una propuesta', () => {
  it('muestra la misma relevancia que el listado y ordena los vínculos por relevancia', () => {
    const d = armarDetalle(FILAS, [], AHORA, PARAMETROS_DEL_RANKING, 'AAAA', 'cuerpo', {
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
    expect(armarDetalle(FILAS, [], AHORA, PARAMETROS_DEL_RANKING, 'ZZZZ', '', { menciona: [], laMencionan: [] })).toBeNull();
    const d = armarDetalle(FILAS, [], AHORA, PARAMETROS_DEL_RANKING, 'BBBB', '', { menciona: ['ZZZZ'], laMencionan: ['AAAA'] })!;
    expect(d.menciona).toEqual([]);
    expect(d.laMencionan.map((f) => f.id)).toEqual(['AAAA']);
  });

  it('lista los vínculos a avisos de retiro después de las propuestas, sin apoyos (P-0033)', () => {
    const d = armarDetalle(FILAS, RETIRADAS, AHORA, PARAMETROS_DEL_RANKING, 'AAAA', '', {
      menciona: ['RRRR', 'CCCC'],
      laMencionan: [],
    })!;
    expect(d.menciona).toEqual([
      { id: 'CCCC', titulo: 'Propuesta CCCC', apoyos: 50 },
      { id: 'RRRR', titulo: 'Propuesta removida por orden judicial', apoyos: null },
    ]);
  });

  it('un aviso de retiro no está entre las propuestas vigentes', () => {
    expect(armarDetalle(FILAS, RETIRADAS, AHORA, PARAMETROS_DEL_RANKING, 'RRRR', '', { menciona: [], laMencionan: [] })).toBeNull();
    const aviso = armarAviso(
      { id: 'RRRR', titulo: 'Propuesta removida por orden judicial', cuerpo: 'Texto de la causal.', fechaRetiro: AHORA },
      FILAS,
      RETIRADAS,
      AHORA,
      PARAMETROS_DEL_RANKING,
      ['BBBB', 'AAAA'],
    );
    expect(aviso.laMencionan.map((f) => f.id)).toEqual(['BBBB', 'AAAA']);
    expect(aviso).not.toHaveProperty('apoyos');
  });
});
