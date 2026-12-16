// Cupo anual de propuestas sin identidad (P-0017, P-0030 Decisión 1).
import { describe, expect, it } from 'vitest';
import { diasDeLaVentana, estadoDelCupo, etiquetaDeCupo, ultimoDiaVencido } from './cupo';

const CLAVE = Buffer.alloc(32, 7);

describe('cupo (P-0030)', () => {
  it('calcula la etiqueta con el día y la posición, no con la propuesta', () => {
    const etiqueta = etiquetaDeCupo(CLAVE, '2026-12-16', 0);
    expect(etiqueta).toHaveLength(32);
    expect(etiquetaDeCupo(CLAVE, '2026-12-16', 0).equals(etiqueta)).toBe(true);
    expect(etiquetaDeCupo(CLAVE, '2026-12-16', 1).equals(etiqueta)).toBe(false);
    expect(etiquetaDeCupo(CLAVE, '2026-12-17', 0).equals(etiqueta)).toBe(false);
    expect(etiquetaDeCupo(Buffer.alloc(32, 8), '2026-12-16', 0).equals(etiqueta)).toBe(false);
  });

  it('recorre los 365 días que terminan hoy', () => {
    const dias = diasDeLaVentana('2026-12-16');
    expect(dias).toHaveLength(365);
    expect(dias[0]).toBe('2025-12-17');
    expect(dias.at(-1)).toBe('2026-12-16');
    expect(ultimoDiaVencido('2026-12-16')).toBe('2025-12-16');
  });

  it('informa los lugares disponibles, cuándo se libera cada uno y la posición de hoy', () => {
    const estado = estadoDelCupo(['2026-12-16', '2026-03-01'], '2026-12-16', 2);
    expect(estado.disponibles).toBe(0);
    expect(estado.liberaciones).toEqual(['2027-03-01', '2027-12-16']);
    expect(estado.posicionDeHoy).toBe(1);
    expect(estadoDelCupo([], '2026-12-16', 2)).toMatchObject({ disponibles: 2, liberaciones: [], posicionDeHoy: 0 });
  });

  it('con el límite en 0 no hay límite, pero la posición sigue contando', () => {
    const estado = estadoDelCupo(['2026-12-16', '2026-12-16', '2026-12-16'], '2026-12-16', 0);
    expect(estado.disponibles).toBeNull();
    expect(estado.posicionDeHoy).toBe(3);
  });
});
