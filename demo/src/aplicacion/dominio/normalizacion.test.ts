// Normalización contra la ofuscación antes del revisor de lenguaje (P-0011).
import { describe, expect, it } from 'vitest';
import { normalizarParaElRevisor } from './normalizacion';

describe('normalización para el revisor (P-0011)', () => {
  it('resuelve el leetspeak, las mayúsculas y los caracteres que imitan letras', () => {
    expect(normalizarParaElRevisor('M1erd4')).toBe('mierda');
    expect(normalizarParaElRevisor('h1j0 d3 put@')).toBe('hijo de puta');
    expect(normalizarParaElRevisor('ｍｉｅｒｄａ')).toBe('mierda');
  });

  it('quita los separadores intercalados entre caracteres sueltos', () => {
    expect(normalizarParaElRevisor('m.i.e.r.d.a')).toBe('mierda');
    expect(normalizarParaElRevisor('C-O-V-I-D')).toBe('covid');
    expect(normalizarParaElRevisor('m_1_e_r_d_4')).toBe('mierda');
  });

  it('no convierte números sueltos, la puntuación ni las abreviaturas cortas', () => {
    expect(normalizarParaElRevisor('¡Basta! En 2026.')).toBe('¡basta! en 2026.');
    expect(normalizarParaElRevisor('a.m. y p.m.')).toBe('a.m. y p.m.');
    expect(normalizarParaElRevisor('e-mail')).toBe('e-mail');
  });
});
