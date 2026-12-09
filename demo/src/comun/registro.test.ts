import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { crearRegistro, describirError, recortar } from './registro';
import { RelojManual } from './reloj';

function nuevoRegistro(reloj: RelojManual) {
  const directorio = mkdtempSync(join(tmpdir(), 'registro-'));
  const registro = crearRegistro({
    componente: 'prueba',
    directorio,
    retencionDias: 7,
    reloj,
    eventos: { error_interno: 'minuto', sesion: 'hora', publicacion: 'dia' },
    prohibidos: ['anon_seed'],
  });
  return { registro, directorio };
}

describe('registro', () => {
  it('recorta el momento a la granularidad del evento', () => {
    const momento = new Date('2026-12-09T18:41:37.123Z');
    expect(recortar(momento, 'minuto')).toBe('2026-12-09T18:41Z');
    expect(recortar(momento, 'hora')).toBe('2026-12-09T18Z');
    expect(recortar(momento, 'dia')).toBe('2026-12-09');
  });

  it('escribe en el archivo del día con el momento recortado', () => {
    const { registro, directorio } = nuevoRegistro(new RelojManual(new Date('2026-12-09T18:41:37Z')));
    registro.registrar('sesion', { resultado: 'iniciada' });
    const contenido = readFileSync(join(directorio, 'prueba-2026-12-09.log'), 'utf8');
    expect(JSON.parse(contenido)).toEqual({ momento: '2026-12-09T18Z', evento: 'sesion', resultado: 'iniciada' });
  });

  it('nunca escribe el valor de un campo prohibido', () => {
    const { registro, directorio } = nuevoRegistro(new RelojManual(new Date('2026-12-09T10:00:00Z')));
    registro.registrar('error_interno', { anon_seed: 'secreto-1', IP: '10.0.0.1', etiqueta: 'secreto-2', ruta: '/' });
    const contenido = readFileSync(join(directorio, 'prueba-2026-12-09.log'), 'utf8');
    expect(contenido).not.toContain('secreto');
    expect(contenido).not.toContain('10.0.0.1');
    expect(JSON.parse(contenido).ruta).toBe('/');
  });

  it('purga los archivos cuyo primer evento supera la retención', () => {
    const reloj = new RelojManual(new Date('2026-12-09T10:00:00Z'));
    const { registro, directorio } = nuevoRegistro(reloj);
    for (const dia of ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-09']) {
      writeFileSync(join(directorio, `prueba-${dia}.log`), '{}\n');
    }
    writeFileSync(join(directorio, 'otro-2026-11-01.log'), '{}\n');
    registro.purgar();
    // A las 10 h del 9, el archivo del 2 tiene eventos de hace más de 7 días: se borra.
    expect(readdirSync(directorio).sort()).toEqual([
      'otro-2026-11-01.log',
      'prueba-2026-12-03.log',
      'prueba-2026-12-09.log',
    ]);
  });

  it('describe un error sin su mensaje', () => {
    const error = Object.assign(new Error('Key (etiqueta)=(abc) already exists'), { code: '23505' });
    expect(describirError(error)).toEqual({ error: 'Error', codigo: '23505' });
  });
});
