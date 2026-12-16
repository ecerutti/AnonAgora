import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { coolDownVigente, finDelCoolDown } from './cool_down';
import { formatearCuil, generarCuilFicticio, leerCuilFicticio } from './cuil';
import { diaEn, diasEntre, sumarMeses } from '../../comun/dias';
import { derivarAnonId, derivarAnonSeed, leerSaltDelSistema, nuevoIdDeFlujo } from './identificadores';

describe('identificadores', () => {
  const salt = randomBytes(32);

  it('el anon_seed es determinista: el mismo CUIL da siempre el mismo', () => {
    const uno = derivarAnonSeed(salt, '99123456783');
    expect(uno).toHaveLength(32);
    expect(derivarAnonSeed(salt, '99123456783').equals(uno)).toBe(true);
    expect(derivarAnonSeed(salt, '99123456784').equals(uno)).toBe(false);
  });

  it('el anon_seed depende del salt del sistema', () => {
    expect(derivarAnonSeed(randomBytes(32), '99123456783').equals(derivarAnonSeed(salt, '99123456783'))).toBe(false);
  });

  it('el anon_id cambia en cada emisión: el nonce no se conserva', () => {
    const anonSeed = derivarAnonSeed(salt, '99123456783');
    const uno = derivarAnonId(anonSeed);
    expect(uno).toMatch(/^[0-9a-f]{64}$/);
    expect(derivarAnonId(anonSeed)).not.toBe(uno);
    expect(uno).not.toContain(anonSeed.toString('hex'));
  });

  it('el identificador del flujo tiene 128 bits al azar', () => {
    expect(nuevoIdDeFlujo()).toMatch(/^[0-9a-f]{32}$/);
    expect(nuevoIdDeFlujo()).not.toBe(nuevoIdDeFlujo());
  });

  it('el salt del sistema debe tener al menos 32 bytes, en base64', () => {
    expect(leerSaltDelSistema(randomBytes(32).toString('base64'))).toHaveLength(32);
    expect(() => leerSaltDelSistema(randomBytes(16).toString('base64'))).toThrow('SALT_DEL_SISTEMA');
    expect(() => leerSaltDelSistema('una frase cualquiera, larga pero que no es base64')).toThrow('SALT_DEL_SISTEMA');
    // El error no repite el valor.
    const corto = randomBytes(8).toString('base64');
    expect(() => leerSaltDelSistema(corto)).toThrow(expect.not.objectContaining({ message: expect.stringContaining(corto) }));
  });
});

describe('CUIL ficticio', () => {
  it('se genera con el prefijo 99 y el formato de un CUIL', () => {
    for (let i = 0; i < 200; i++) {
      const cuil = generarCuilFicticio();
      expect(cuil).toMatch(/^99-\d{8}-\d$/);
      expect(leerCuilFicticio(cuil)).toBe(cuil.replaceAll('-', ''));
    }
  });

  it('se acepta con o sin guiones', () => {
    expect(leerCuilFicticio('99-12345678-3')).toBe('99123456783');
    expect(leerCuilFicticio(' 99123456783 ')).toBe('99123456783');
    expect(formatearCuil('99123456783')).toBe('99-12345678-3');
  });

  it('se rechaza cualquier CUIL sin el prefijo 99 o mal formado', () => {
    for (const texto of ['20-12345678-3', '27123456783', '99-1234567-3', '99-123456789-3', '99-1234567a-3', '', '99']) {
      expect(leerCuilFicticio(texto), texto).toBeUndefined();
    }
  });
});

describe('días y cool-down', () => {
  it('el día se toma en la zona horaria del despliegue', () => {
    const zona = 'America/Argentina/Buenos_Aires';
    expect(diaEn(zona, new Date('2026-12-10T02:59:59Z'))).toBe('2026-12-09');
    expect(diaEn(zona, new Date('2026-12-10T03:00:00Z'))).toBe('2026-12-10');
    expect(diaEn('UTC', new Date('2026-12-10T02:59:59Z'))).toBe('2026-12-10');
  });

  it('cuenta días y suma meses del calendario', () => {
    expect(diasEntre('2026-12-10', '2026-12-17')).toBe(7);
    expect(diasEntre('2026-12-31', '2027-01-01')).toBe(1);
    expect(sumarMeses('2026-12-10', 6)).toBe('2027-06-10');
    expect(sumarMeses('2026-08-31', 6)).toBe('2027-02-28');
    expect(sumarMeses('2027-08-31', 6)).toBe('2028-02-29');
  });

  it('el cool-down está vigente hasta el día anterior a su fin', () => {
    expect(finDelCoolDown('2026-12-10', 6)).toBe('2027-06-10');
    expect(coolDownVigente('2026-12-10', 6, '2026-12-10')).toBe(true);
    expect(coolDownVigente('2026-12-10', 6, '2027-06-09')).toBe(true);
    expect(coolDownVigente('2026-12-10', 6, '2027-06-10')).toBe(false);
  });
});
