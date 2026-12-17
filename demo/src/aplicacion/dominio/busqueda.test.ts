import { describe, expect, it } from 'vitest';
import {
  direccionDelListado,
  filtrarYOrdenar,
  filtrosActivos,
  leerCriterios,
  leerOrdenDeBusqueda,
  numeroBuscado,
  SIN_CRITERIOS,
  type Criterios,
} from './busqueda';
import type { FilaDelRanking } from './listado';

const leer = (consulta: Record<string, string>) => leerCriterios((campo) => consulta[campo]);
const ZONA = 'America/Argentina/Buenos_Aires';

function fila(id: string, datos: Partial<FilaDelRanking> = {}): FilaDelRanking {
  return {
    id,
    titulo: `Propuesta ${id}`,
    apoyos: 0,
    fechaPublicacion: new Date('2026-12-10T15:00:00Z'),
    score: 0,
    relevancia: 0,
    edadDias: 0,
    ritmo: 0,
    tendencia: false,
    emergente: false,
    ...datos,
  } as FilaDelRanking;
}

describe('leerCriterios', () => {
  it('sin campos no filtra nada', () => {
    const { criterios, errores } = leer({});
    expect(criterios).toEqual(SIN_CRITERIOS);
    expect(errores).toEqual({});
  });

  it('lee todos los filtros de P-0019 y el de retiradas', () => {
    const { criterios, errores } = leer({
      q: '  jubilación ',
      tendencia: 'si',
      emergente: 'si',
      mis: 'no',
      apoyos_desde: '3',
      apoyos_hasta: '10',
      fecha_desde: '2026-12-01',
      fecha_hasta: '2026-12-15',
      menciona: '#7qx4, 3mrt 7QX4',
      vinculos_desde: '1',
      vinculos_hasta: '',
      retiradas: 'si',
    });
    expect(errores).toEqual({});
    expect(criterios).toEqual({
      texto: 'jubilación',
      tendencia: true,
      emergente: true,
      misApoyos: 'no',
      apoyos: { desde: 3, hasta: 10 },
      fechas: { desde: '2026-12-01', hasta: '2026-12-15' },
      menciona: ['7QX4', '3MRT'],
      vinculos: { desde: 1, hasta: null },
      retiradas: true,
    });
    expect(filtrosActivos(criterios)).toBe(8);
  });

  it('un valor que no se entiende no filtra y devuelve su error con lo que se escribió', () => {
    const { criterios, errores, textos } = leer({
      apoyos_desde: '1.000',
      fecha_desde: '2026-02-30',
      menciona: '#7QX4 casa1',
      vinculos_desde: '5',
      vinculos_hasta: '2',
      mis: 'cualquiera',
    });
    expect(criterios.apoyos).toEqual({ desde: null, hasta: null });
    expect(criterios.fechas).toEqual({ desde: null, hasta: null });
    expect(criterios.menciona).toEqual([]);
    expect(criterios.vinculos).toEqual({ desde: null, hasta: null });
    expect(criterios.misApoyos).toBe('todas');
    expect(Object.keys(errores).sort()).toEqual(['apoyos', 'fechas', 'menciona', 'vinculos']);
    expect(errores.menciona).toBe('“casa1” no es un número de propuesta. Los números tienen cuatro caracteres, como #8KF2.');
    expect(textos).toMatchObject({ apoyos_desde: '1.000', fecha_desde: '2026-02-30', menciona: '#7QX4 casa1', vinculos_desde: '5' });
  });

  it('rechaza fechas invertidas', () => {
    const { criterios, errores } = leer({ fecha_desde: '2026-12-15', fecha_hasta: '2026-12-01' });
    expect(criterios.fechas).toEqual({ desde: null, hasta: null });
    expect(errores.fechas).toBeDefined();
  });
});

describe('numeroBuscado', () => {
  const con = (texto: string): Criterios => ({ ...SIN_CRITERIOS, texto });
  it('reconoce un número con o sin # y como lo escriba la persona', () => {
    expect(numeroBuscado(con('#7qx4'))).toBe('7QX4');
    expect(numeroBuscado(con('3mrt'))).toBe('3MRT');
    expect(numeroBuscado(con('7QX0'))).toBe('7QX0');
  });
  it('no confunde un texto con un número', () => {
    expect(numeroBuscado(con('jubilación'))).toBeNull();
    expect(numeroBuscado(con('7QX4 plazas'))).toBeNull();
    expect(numeroBuscado(con(''))).toBeNull();
  });
});

describe('orden y dirección de la búsqueda', () => {
  it('con texto, el orden por defecto es la coincidencia; sin texto, la relevancia', () => {
    const conTexto = { ...SIN_CRITERIOS, texto: 'plazas' };
    expect(leerOrdenDeBusqueda(undefined, conTexto)).toBe('coincidencia');
    expect(leerOrdenDeBusqueda('apoyos', conTexto)).toBe('apoyos');
    expect(leerOrdenDeBusqueda('coincidencia', SIN_CRITERIOS)).toBe('relevancia');
    expect(leerOrdenDeBusqueda('cualquiera', SIN_CRITERIOS)).toBe('relevancia');
    expect(leerOrdenDeBusqueda(undefined, { ...conTexto, retiradas: true })).toBe('relevancia');
  });

  it('la dirección canónica lleva solo los criterios activos y omite el orden por defecto', () => {
    expect(direccionDelListado(SIN_CRITERIOS, 'relevancia')).toBe('/');
    expect(direccionDelListado(SIN_CRITERIOS, 'recientes', 2)).toBe('/?orden=recientes&pagina=2');
    const { criterios } = leer({ q: 'plazas verdes', tendencia: 'si', menciona: '#7qx4', apoyos_hasta: '5' });
    expect(direccionDelListado(criterios, 'coincidencia')).toBe('/?q=plazas+verdes&tendencia=si&apoyos_hasta=5&menciona=7QX4');
    expect(direccionDelListado(criterios, 'relevancia')).toBe(
      '/?q=plazas+verdes&tendencia=si&apoyos_hasta=5&menciona=7QX4&orden=relevancia',
    );
  });
});

describe('filtrarYOrdenar', () => {
  const filas = [
    fila('AAAA', { apoyos: 10, score: 3, tendencia: true }),
    fila('BBBB', { apoyos: 2, score: 5, emergente: true, fechaPublicacion: new Date('2026-12-01T12:00:00Z') }),
    fila('CCCC', { apoyos: 5, score: 1, tendencia: true, emergente: true }),
  ];
  const ids = (resultado: FilaDelRanking[]) => resultado.map((f) => f.id);

  it('combina los filtros con AND', () => {
    const c = { ...SIN_CRITERIOS, tendencia: true, apoyos: { desde: 6, hasta: null } };
    expect(ids(filtrarYOrdenar(filas, c, {}, 'relevancia', ZONA))).toEqual(['AAAA']);
  });

  it('filtra por día de publicación en la zona horaria del despliegue, con los extremos incluidos', () => {
    // 2026-12-01T12:00Z es el 1 de diciembre en Buenos Aires; el resto, el 10.
    const c = { ...SIN_CRITERIOS, fechas: { desde: '2026-12-01', hasta: '2026-12-01' } };
    expect(ids(filtrarYOrdenar(filas, c, {}, 'relevancia', ZONA))).toEqual(['BBBB']);
  });

  it('usa los datos de la base: texto, menciones, vínculos y apoyos propios', () => {
    const coincidencias = new Map([
      ['AAAA', 0.1],
      ['CCCC', 0.5],
    ]);
    const conTexto = { ...SIN_CRITERIOS, texto: 'x' };
    expect(ids(filtrarYOrdenar(filas, conTexto, { coincidencias }, 'coincidencia', ZONA))).toEqual(['CCCC', 'AAAA']);
    expect(ids(filtrarYOrdenar(filas, conTexto, { coincidencias }, 'relevancia', ZONA))).toEqual(['AAAA', 'CCCC']);

    const menciona = { ...SIN_CRITERIOS, menciona: ['ZZZZ'] };
    expect(ids(filtrarYOrdenar(filas, menciona, { mencionan: new Set(['BBBB']) }, 'relevancia', ZONA))).toEqual(['BBBB']);

    const sinVinculos = { ...SIN_CRITERIOS, vinculos: { desde: null, hasta: 0 } };
    expect(ids(filtrarYOrdenar(filas, sinVinculos, { vinculos: new Map([['AAAA', 2]]) }, 'relevancia', ZONA))).toEqual([
      'BBBB',
      'CCCC',
    ]);

    const apoyadas = new Set(['CCCC']);
    expect(ids(filtrarYOrdenar(filas, { ...SIN_CRITERIOS, misApoyos: 'si' }, { apoyadas }, 'relevancia', ZONA))).toEqual(['CCCC']);
    expect(ids(filtrarYOrdenar(filas, { ...SIN_CRITERIOS, misApoyos: 'no' }, { apoyadas }, 'relevancia', ZONA))).toEqual([
      'BBBB',
      'AAAA',
    ]);
    // Sin las apoyadas (sin sesión), el filtro de apoyos propios no se aplica.
    expect(filtrarYOrdenar(filas, { ...SIN_CRITERIOS, misApoyos: 'si' }, {}, 'relevancia', ZONA)).toHaveLength(3);
  });
});
