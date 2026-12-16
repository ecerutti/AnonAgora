// Prueba del revisor de lenguaje contra la API real de moderación (P-0011). Solo corre con la
// clave en REVISOR_CLAVE_API; el build de la imagen no la tiene y no llama a la API.
import { describe, expect, it } from 'vitest';
import { crearRevisorOpenAI } from './revisor';

const clave = process.env['REVISOR_CLAVE_API'];

describe.skipIf(!clave)('revisor de lenguaje con la API real (P-0011)', () => {
  const revisor = crearRevisorOpenAI({ clave: clave ?? '' });

  it('aprueba una propuesta con lenguaje correcto', async () => {
    const veredicto = await revisor.revisar({
      titulo: 'Un semáforo frente a la escuela',
      cuerpo: 'El cruce de la esquina es **peligroso** para los chicos que salen de la escuela. Propongo instalar un semáforo.',
    });
    expect(veredicto).toEqual({ resultado: 'aprobada' });
  });

  it('rechaza una propuesta con amenazas e insultos', async () => {
    const veredicto = await revisor.revisar({
      titulo: 'Hay que echarlos',
      cuerpo: 'Los vecinos de esa calle son unos hijos de puta y habría que matarlos a todos.',
    });
    expect(veredicto.resultado).toBe('rechazada');
  });
});
