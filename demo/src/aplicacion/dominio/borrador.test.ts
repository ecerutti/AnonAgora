// Borrador del editor (F-AP-08, paso 3): lectura del formulario y controles.
import { describe, expect, it } from 'vitest';
import { leerBorrador, leerVinculos, revisarBorrador, type Borrador } from './borrador';
import { LIMITES_DE_PROPUESTA } from './parametros';

const borrador = (cambios: Partial<Borrador>): Borrador => ({ titulo: 'Título', cuerpo: 'Cuerpo.', vinculos: '', desde: null, ...cambios });

describe('borrador de una propuesta (F-AP-08)', () => {
  it('lee el formulario: el título en una línea, el cuerpo sin \\r y el origen solo si es un número', () => {
    const leido = leerBorrador({ titulo: ' Un\n título\t largo ', cuerpo: 'a\r\nb', vinculos: '#8kf2', desde: 'x' }, LIMITES_DE_PROPUESTA);
    expect(leido).toEqual({ titulo: ' Un título largo ', cuerpo: 'a\nb', vinculos: '#8kf2', desde: null });
    expect(leerBorrador({ desde: '8kf2' }, LIMITES_DE_PROPUESTA).desde).toBe('8KF2');
  });

  it('lee los números de los vínculos como los escribe una persona, sin repetir', () => {
    expect(leerVinculos('#8kf2, 7qx4;8KF2  #3mrt')).toEqual({ ids: ['8KF2', '7QX4', '3MRT'], invalidos: [] });
    expect(leerVinculos('8KF2 hola, #12 #8KF2X')).toEqual({ ids: ['8KF2', 'H01A'], invalidos: ['#12', '#8KF2X'] });
  });

  it('junta todos los errores', () => {
    const vinculables = new Map([
      ['7QX4', { retirada: false }],
      ['3MRT', { retirada: true }],
    ]);
    const { errores, ids } = revisarBorrador(
      borrador({ titulo: ' ', cuerpo: 'x'.repeat(20_001), vinculos: '7QX4 3MRT 9ZZZ ninguna' }),
      LIMITES_DE_PROPUESTA,
      vinculables,
    );
    expect(ids).toEqual(['7QX4', '3MRT', '9ZZZ']);
    expect(errores.titulo).toBe('Escribí un título.');
    expect(errores.cuerpo).toBe('El texto puede tener hasta 20.000 caracteres y tiene 20.001.');
    expect(errores.vinculos).toEqual([
      '“ninguna” no es un número de propuesta. Los números tienen cuatro caracteres, como #8KF2.',
      'No existe ninguna propuesta con el número #9ZZZ.',
      'La propuesta #3MRT fue retirada y no se puede mencionar.',
    ]);
  });

  it('acepta un borrador correcto y limita la cantidad de vínculos', () => {
    expect(revisarBorrador(borrador({}), LIMITES_DE_PROPUESTA, new Map()).errores).toEqual({});
    const muchos = Array.from({ length: 11 }, (_, i) => `00${String(i).padStart(2, '0')}`);
    const { errores } = revisarBorrador(
      borrador({ vinculos: muchos.join(' ') }),
      LIMITES_DE_PROPUESTA,
      new Map(muchos.map((id) => [id, { retirada: false }])),
    );
    expect(errores.vinculos).toEqual(['Podés mencionar hasta 10 propuestas.']);
  });
});
