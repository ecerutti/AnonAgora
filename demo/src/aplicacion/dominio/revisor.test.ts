// Revisor de lenguaje (P-0011) con reintentos y fail-closed (P-0022, Decisión 4), contra una
// API de moderación falsa.
import { describe, expect, it } from 'vitest';
import { crearRevisorOpenAI, RevisorNoDisponible, textoParaElRevisor, type OpcionesDelRevisor } from './revisor';

type Respuesta = { estado: number; cuerpo?: unknown } | 'sin_respuesta';

/** Una API falsa que responde en orden y guarda los pedidos que recibió. */
function apiFalsa(respuestas: Respuesta[]) {
  const pedidos: { url: string; encabezados: Record<string, string>; cuerpo: { model: string; input: string[] } & Record<string, unknown> }[] = [];
  const pausas: number[] = [];
  const fetch = (async (url: string, init: RequestInit) => {
    pedidos.push({ url, encabezados: init.headers as Record<string, string>, cuerpo: JSON.parse(String(init.body)) });
    const respuesta = respuestas.shift() ?? 'sin_respuesta';
    if (respuesta === 'sin_respuesta') throw new TypeError('fetch failed');
    return new Response(JSON.stringify(respuesta.cuerpo ?? {}), { status: respuesta.estado });
  }) as unknown as typeof globalThis.fetch;
  const opciones: OpcionesDelRevisor = {
    clave: 'clave-de-prueba',
    fetch,
    esperar: async (ms) => void pausas.push(ms),
  };
  return { opciones, pedidos, pausas };
}

const resultado = (categorias: Record<string, boolean> = {}, puntajes: Record<string, number> = {}) => ({
  categories: categorias,
  category_scores: puntajes,
});
const moderacion = (...resultados: ReturnType<typeof resultado>[]) => ({ estado: 200, cuerpo: { results: resultados } });

const PROPUESTA = { titulo: 'Semáforo en la escuela', cuerpo: 'Propongo **un semáforo** en la esquina.' };

describe('revisor de lenguaje (P-0011)', () => {
  it('envía solo el modelo y el texto, original y normalizado, sin datos de quien escribe', async () => {
    const { opciones, pedidos } = apiFalsa([moderacion(resultado(), resultado())]);
    const veredicto = await crearRevisorOpenAI(opciones).revisar(PROPUESTA);
    expect(veredicto).toEqual({ resultado: 'aprobada' });
    expect(pedidos).toHaveLength(1);
    const [pedido] = pedidos;
    expect(pedido!.url).toBe('https://api.openai.com/v1/moderations');
    expect(pedido!.encabezados['Authorization']).toBe('Bearer clave-de-prueba');
    expect(Object.keys(pedido!.cuerpo).sort()).toEqual(['input', 'model']);
    expect(pedido!.cuerpo.model).toBe('omni-moderation-latest');
    expect(pedido!.cuerpo.input).toEqual([
      'Semáforo en la escuela\n\nPropongo un semáforo en la esquina.',
      'semaforo en la escuela\n\npropongo un semaforo en la esquina.',
    ]);
  });

  it('con un texto que no cambia al normalizarlo, lo envía una sola vez', async () => {
    const { opciones, pedidos } = apiFalsa([moderacion(resultado())]);
    await crearRevisorOpenAI(opciones).revisar({ titulo: 'hola', cuerpo: 'que tal' });
    expect(pedidos[0]!.cuerpo.input).toEqual(['hola\n\nque tal']);
  });

  it('rechaza por las categorías activadas, sin repetir aspectos, e ignora las desactivadas', async () => {
    const { opciones } = apiFalsa([
      moderacion(
        resultado({ harassment: true, sexual: true, 'self-harm': true }),
        resultado({ 'harassment/threatening': true, 'illicit/violent': true }),
      ),
    ]);
    expect(await crearRevisorOpenAI(opciones).revisar(PROPUESTA)).toEqual({ resultado: 'rechazada', aspectos: ['agresivo', 'ilegal'] });

    const desactivadas = apiFalsa([moderacion(resultado({ sexual: true, 'sexual/minors': true, 'self-harm/intent': true }))]);
    expect(await crearRevisorOpenAI(desactivadas.opciones).revisar(PROPUESTA)).toEqual({ resultado: 'aprobada' });
  });

  it('con un umbral propio, decide por el puntaje de esa categoría', async () => {
    const { opciones } = apiFalsa([moderacion(resultado({ hate: false }, { hate: 0.4 })), moderacion(resultado({ hate: true }, { hate: 0.6 }))]);
    const revisor = crearRevisorOpenAI({ ...opciones, umbrales: { hate: 0.3 } });
    expect(await revisor.revisar(PROPUESTA)).toEqual({ resultado: 'rechazada', aspectos: ['discriminatorio'] });
    const estricto = crearRevisorOpenAI({ ...opciones, umbrales: { hate: 0.9 } });
    expect(await estricto.revisar(PROPUESTA)).toEqual({ resultado: 'aprobada' });
  });

  it('reintenta los errores transitorios con las pausas de P-0022', async () => {
    const { opciones, pedidos, pausas } = apiFalsa([{ estado: 503 }, 'sin_respuesta', { estado: 429 }, moderacion(resultado())]);
    expect(await crearRevisorOpenAI(opciones).revisar(PROPUESTA)).toEqual({ resultado: 'aprobada' });
    expect(pedidos).toHaveLength(4);
    expect(pausas).toEqual([500, 1000, 2000]);
  });

  it('agotados los reintentos, no está disponible (fail-closed)', async () => {
    const { opciones, pedidos } = apiFalsa([{ estado: 500 }, { estado: 502 }, { estado: 503 }, { estado: 504 }, moderacion(resultado())]);
    const error = await crearRevisorOpenAI(opciones).revisar(PROPUESTA).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(RevisorNoDisponible);
    expect((error as RevisorNoDisponible).estado).toBe(504);
    expect(pedidos).toHaveLength(4);
  });

  it('no reintenta un rechazo que reintentar no resuelve, como una clave inválida', async () => {
    const { opciones, pedidos } = apiFalsa([{ estado: 401 }, moderacion(resultado())]);
    const error = await crearRevisorOpenAI(opciones).revisar(PROPUESTA).catch((e: unknown) => e);
    expect((error as RevisorNoDisponible).estado).toBe(401);
    expect(pedidos).toHaveLength(1);
  });

  it('una respuesta sin resultados no aprueba la propuesta', async () => {
    const { opciones } = apiFalsa([{ estado: 200, cuerpo: { results: [] } }]);
    await expect(crearRevisorOpenAI(opciones).revisar(PROPUESTA)).rejects.toBeInstanceOf(RevisorNoDisponible);
  });

  it('el revisor lee el título y el cuerpo sin marcas de Markdown', () => {
    expect(textoParaElRevisor({ titulo: 'Título', cuerpo: '## Sub\n\n- **uno**' })).toBe('Título\n\nSub\nuno');
  });
});
