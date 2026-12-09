import { describe, expect, it } from 'vitest';
import { IDENTIFICADORES_DE_LA_RESERVA, PROPUESTAS_DE_LA_SEMILLA } from '../semilla/composicion';
import { esIdentificadorValido, leerIdentificador, nuevoIdentificador } from './identificadores';

describe('identificadores de propuesta', () => {
  it('genera 4 caracteres de Crockford Base32', () => {
    for (let i = 0; i < 200; i++) expect(esIdentificadorValido(nuevoIdentificador())).toBe(true);
  });

  it('rechaza caracteres ambiguos y largos distintos de 4', () => {
    for (const id of ['8KFI', '8KFL', '8KFO', '8KFU', '8KF', '8KF22', '8kf2']) {
      expect(esIdentificadorValido(id)).toBe(false);
    }
  });

  it('lee lo que escribe una persona', () => {
    expect(leerIdentificador('#8kf2')).toBe('8KF2');
    expect(leerIdentificador(' m0sk ')).toBe('M0SK');
    expect(leerIdentificador('MOSK')).toBe('M0SK');
    expect(leerIdentificador('8KFU')).toBeNull();
  });

  it('los identificadores de la semilla y la reserva son válidos y únicos', () => {
    const todos = [...PROPUESTAS_DE_LA_SEMILLA.map((s) => s.id), ...IDENTIFICADORES_DE_LA_RESERVA];
    expect(todos.every(esIdentificadorValido)).toBe(true);
    expect(new Set(todos).size).toBe(todos.length);
  });
});
