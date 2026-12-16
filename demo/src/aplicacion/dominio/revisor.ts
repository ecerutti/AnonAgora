// Revisor automático de lenguaje (P-0011) con la API de moderación de OpenAI, fail-closed
// (P-0022, Decisión 4). Modera la forma, no las ideas: solo cuentan las categorías que activa
// P-0011. A la API se envía únicamente el texto de la propuesta, sin ningún dato de quien la
// escribe ni de su sesión.
import { setTimeout as esperarPausa } from 'node:timers/promises';
import { REINTENTOS_POR_DEFECTO, type PoliticaDeReintentos } from '../../comun/reintentos';
import { textoPlanoDelCuerpo } from '../vistas/cuerpo';
import { normalizarParaElRevisor } from './normalizacion';

/** Aspecto a revisar, como se lo nombra al ciudadano (P-0011, "Comunicación al ciudadano"). */
export type Aspecto = 'agresivo' | 'discriminatorio' | 'violencia' | 'ilegal';

/** Categorías activadas de P-0011 y el aspecto con que se informa cada una. */
export const CATEGORIAS_ACTIVADAS = {
  harassment: 'agresivo',
  'harassment/threatening': 'agresivo',
  hate: 'discriminatorio',
  'hate/threatening': 'discriminatorio',
  violence: 'violencia',
  'violence/graphic': 'violencia',
  illicit: 'ilegal',
  'illicit/violent': 'ilegal',
} as const satisfies Record<string, Aspecto>;

export type Categoria = keyof typeof CATEGORIAS_ACTIVADAS;

/** Orden en que se muestran los aspectos. */
const ORDEN_DE_ASPECTOS: readonly Aspecto[] = ['agresivo', 'discriminatorio', 'violencia', 'ilegal'];

export type Veredicto = { resultado: 'aprobada' } | { resultado: 'rechazada'; aspectos: Aspecto[] };

/** El revisor no respondió o respondió con un error, agotados los reintentos (P-0022). */
export class RevisorNoDisponible extends Error {
  /** Estado HTTP de la última respuesta, o null si no hubo respuesta. */
  readonly estado: number | null;
  constructor(estado: number | null, opciones?: ErrorOptions) {
    super(estado === null ? 'El revisor de lenguaje no respondió' : `El revisor de lenguaje respondió ${estado}`, opciones);
    this.name = 'RevisorNoDisponible';
    this.estado = estado;
  }
}

export interface Revisor {
  /** Revisa título y cuerpo. Si no puede revisarlos, lanza `RevisorNoDisponible`. */
  revisar(propuesta: { titulo: string; cuerpo: string }): Promise<Veredicto>;
}

/** El texto que lee el revisor: el título y el cuerpo sin marcas de Markdown (P-0018). */
export function textoParaElRevisor(propuesta: { titulo: string; cuerpo: string }): string {
  return `${propuesta.titulo}\n\n${textoPlanoDelCuerpo(propuesta.cuerpo)}`;
}

interface ResultadoDeModeracion {
  categories?: Record<string, boolean>;
  category_scores?: Record<string, number>;
}

/**
 * Aspectos detectados en los resultados de la API: una categoría activada cuenta si la API la
 * marca o, si el operador fijó un umbral para ella, si su puntaje lo alcanza.
 */
export function aspectosDetectados(
  resultados: readonly ResultadoDeModeracion[],
  umbrales: Partial<Record<Categoria, number>>,
): Aspecto[] {
  const detectados = new Set<Aspecto>();
  for (const resultado of resultados) {
    for (const [categoria, aspecto] of Object.entries(CATEGORIAS_ACTIVADAS) as [Categoria, Aspecto][]) {
      const umbral = umbrales[categoria];
      const marcada =
        umbral === undefined
          ? resultado.categories?.[categoria] === true
          : (resultado.category_scores?.[categoria] ?? 0) >= umbral;
      if (marcada) detectados.add(aspecto);
    }
  }
  return ORDEN_DE_ASPECTOS.filter((a) => detectados.has(a));
}

export interface OpcionesDelRevisor {
  clave: string;
  /** Por defecto, la API de moderación de OpenAI. */
  url?: string;
  /** Por defecto, `omni-moderation-latest` (P-0011). */
  modelo?: string;
  /** Umbrales propios por categoría; sin umbral, cuenta la marca de la API. */
  umbrales?: Partial<Record<Categoria, number>>;
  reintentos?: PoliticaDeReintentos;
  /** Se reemplazan en las pruebas. */
  fetch?: typeof fetch;
  esperar?: (ms: number) => Promise<unknown>;
}

export const URL_DE_MODERACION = 'https://api.openai.com/v1/moderations';
export const MODELO_DE_MODERACION = 'omni-moderation-latest';

/** Un estado que puede resolverse reintentando: demasiados pedidos o un error del servicio. */
const esTransitorio = (estado: number) => estado === 429 || estado >= 500;

export function crearRevisorOpenAI(opciones: OpcionesDelRevisor): Revisor {
  const url = opciones.url ?? URL_DE_MODERACION;
  const modelo = opciones.modelo ?? MODELO_DE_MODERACION;
  const umbrales = opciones.umbrales ?? {};
  const politica = opciones.reintentos ?? REINTENTOS_POR_DEFECTO;
  const pedir = opciones.fetch ?? fetch;
  const esperar = opciones.esperar ?? esperarPausa;

  return {
    async revisar(propuesta) {
      const original = textoParaElRevisor(propuesta);
      const normalizado = normalizarParaElRevisor(original);
      const cuerpo = JSON.stringify({ model: modelo, input: normalizado === original ? [original] : [original, normalizado] });
      const limite = Date.now() + politica.plazoTotalMs;
      let ultimoEstado: number | null = null;
      let ultimoError: unknown;
      for (let intento = 0; ; intento++) {
        const restante = limite - Date.now();
        if (restante <= 0) break;
        try {
          const respuesta = await pedir(url, {
            method: 'POST',
            headers: { Authorization: `Bearer ${opciones.clave}`, 'Content-Type': 'application/json' },
            body: cuerpo,
            signal: AbortSignal.timeout(Math.min(politica.tiempoPorIntentoMs, restante)),
          });
          ultimoEstado = respuesta.status;
          if (respuesta.ok) {
            const datos = (await respuesta.json()) as { results?: ResultadoDeModeracion[] };
            if (!Array.isArray(datos.results) || datos.results.length === 0) throw new RevisorNoDisponible(respuesta.status);
            const aspectos = aspectosDetectados(datos.results, umbrales);
            return aspectos.length ? { resultado: 'rechazada', aspectos } : { resultado: 'aprobada' };
          }
          // Una clave inválida o un pedido mal formado no se resuelven reintentando.
          if (!esTransitorio(respuesta.status)) throw new RevisorNoDisponible(respuesta.status);
        } catch (error) {
          if (error instanceof RevisorNoDisponible) throw error;
          ultimoEstado = null;
          ultimoError = error;
        }
        const pausa = politica.pausasMs[intento] ?? (politica.repetirUltima ? politica.pausasMs.at(-1) : undefined);
        if (pausa === undefined || Date.now() + pausa >= limite) break;
        await esperar(pausa);
      }
      throw new RevisorNoDisponible(ultimoEstado, { cause: ultimoError });
    },
  };
}
