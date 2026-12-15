import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { normalizarPseudonimo } from '../../comun/pseudonimo';
import { ADJETIVOS, ANIMALES, COLORES } from './listas_de_palabras';
import { buscarPseudonimoLibre, generarPseudonimo, LETRAS_DE_SUFIJO, SinPseudonimosLibres } from './pseudonimos';

const DISENO = fileURLToPath(new URL('../../../../design/capa_de_identidad/wordlists/', import.meta.url));
const leerLista = (nombre: string) =>
  readFileSync(`${DISENO}${nombre}.txt`, 'utf8').split('\n').map((linea) => linea.trim()).filter(Boolean);

describe('listas de palabras', () => {
  // El build de la imagen no incluye los documentos de diseño: ahí esta prueba se omite.
  it.skipIf(!existsSync(DISENO))('son una copia fiel de las del documento de diseño', () => {
    expect(ANIMALES).toEqual(leerLista('animales'));
    expect(COLORES).toEqual(leerLista('colores'));
    expect(ADJETIVOS).toEqual(leerLista('adjetivos'));
  });

  it('no tienen palabras que coincidan al normalizar (P-0025)', () => {
    for (const lista of [ANIMALES, [...COLORES, ...ADJETIVOS]]) {
      const normalizadas = lista.map(normalizarPseudonimo);
      expect(new Set(normalizadas).size).toBe(lista.length);
      for (const palabra of normalizadas) expect(palabra).toMatch(/^[a-z]+$/);
    }
  });
});

describe('pseudónimo', () => {
  it('es animal + color o adjetivo + número de 1 a 999, sin ceros a la izquierda', () => {
    for (let i = 0; i < 500; i++) {
      const [animal, segunda, numero, ...resto] = generarPseudonimo(false).split(' ');
      expect(resto).toEqual([]);
      expect(ANIMALES).toContain(animal);
      expect([...COLORES, ...ADJETIVOS]).toContain(segunda);
      expect(numero).toMatch(/^[1-9]\d{0,2}$/);
    }
  });

  it('cubre los extremos del rango de números', () => {
    expect(generarPseudonimo(false, () => 0)).toBe('Abeja Ámbar 1');
    expect(generarPseudonimo(false, (tope) => tope - 1)).toBe('Zorro Vivaz 999');
  });

  it('con sufijo, termina en una de las letras admitidas', () => {
    expect(LETRAS_DE_SUFIJO).toHaveLength(21);
    expect(LETRAS_DE_SUFIJO).not.toMatch(/[OISZBÑ]/);
    for (let i = 0; i < 200; i++) {
      const numero = generarPseudonimo(true).split(' ')[2]!;
      expect(numero).toMatch(/^[1-9]\d{0,2}[A-Z]$/);
      expect(LETRAS_DE_SUFIJO).toContain(numero.at(-1));
    }
  });

  it('la forma normalizada no depende de mayúsculas, acentos, espacios ni guiones (P-0004)', () => {
    for (const variante of ['Águila Carmesí 23A', 'aguila carmesi 23a', 'aguilacarmesi23a', 'AGUILA_carmesí-23A', '  Águila   Carmesí 23 A ']) {
      expect(normalizarPseudonimo(variante)).toBe('aguilacarmesi23a');
    }
    expect(normalizarPseudonimo('Lobo Azul 714')).not.toBe(normalizarPseudonimo('Lobo Azul 71'));
  });
});

describe('búsqueda de un pseudónimo libre (P-0025)', () => {
  it('devuelve el primer candidato que la aplicación destino reserva', async () => {
    const consultados: string[] = [];
    const elegido = await buscarPseudonimoLibre({
      umbralDeSufijo: 10,
      reservar: async (candidato) => {
        consultados.push(candidato);
        return consultados.length < 3 ? 'ocupado' : 'libre';
      },
    });
    expect(consultados).toHaveLength(3);
    expect(elegido).toBe(consultados[2]);
    expect(elegido).toMatch(/ \d+$/);
  });

  it('agrega el sufijo de letra recién cuando el umbral de candidatos sin letra está ocupado', async () => {
    const consultados: string[] = [];
    const elegido = await buscarPseudonimoLibre({
      umbralDeSufijo: 10,
      reservar: async (candidato) => {
        consultados.push(candidato);
        return /[A-Z]$/.test(candidato) ? 'libre' : 'ocupado';
      },
    });
    expect(consultados).toHaveLength(11);
    expect(consultados.slice(0, 10).every((candidato) => /\d$/.test(candidato))).toBe(true);
    expect(elegido).toMatch(/\d[A-Z]$/);
  });

  it('desiste si tampoco hay candidatos libres con sufijo', async () => {
    let consultas = 0;
    await expect(
      buscarPseudonimoLibre({ umbralDeSufijo: 2, intentosConSufijo: 3, reservar: async () => (consultas++, 'ocupado') }),
    ).rejects.toBeInstanceOf(SinPseudonimosLibres);
    expect(consultas).toBe(5);
  });

  it('un fallo de la reserva corta la búsqueda', async () => {
    await expect(
      buscarPseudonimoLibre({ umbralDeSufijo: 10, reservar: async () => Promise.reject(new Error('sin canal')) }),
    ).rejects.toThrow('sin canal');
  });
});
