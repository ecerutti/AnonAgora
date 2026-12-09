// Logs de cada componente (P-0020, DI-0002).
//
// - Se escriben en archivos diarios dentro del contenedor, nunca en la base (sus backups
//   duran 30 días) ni en la salida estándar (su rotación no garantiza ningún plazo).
// - El momento de cada evento se recorta a la granularidad que fija P-0020 para su tipo.
// - Los campos prohibidos se descartan antes de escribir, en cualquier modo.
// - Cada componente purga sus propios archivos vencidos.
//
// El modo debug (P-0020, H-3) todavía no está implementado.
import { appendFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { Reloj } from './reloj';
import { MS_POR_DIA, MS_POR_HORA } from './reloj';

export type Granularidad = 'minuto' | 'hora' | 'dia';

/** Campos prohibidos en los logs de todos los componentes (P-0020). */
export const PROHIBIDOS_EN_TODOS = [
  'cuil',
  'cuit',
  'frase',
  'hash_frase',
  'token',
  'ip',
  // Derivados de la frase (P-0020, P-0029, P-0030).
  'clave',
  'clave_de_apoyos',
  'clave_de_cupo',
  'clave_del_ciudadano',
  'etiqueta',
] as const;

export interface OpcionesDeRegistro<Evento extends string> {
  componente: string;
  directorio: string;
  retencionDias: number;
  reloj: Reloj;
  /** Granularidad temporal de cada tipo de evento del componente. */
  eventos: Record<Evento, Granularidad>;
  /** Campos prohibidos propios del componente, además de los comunes. */
  prohibidos: readonly string[];
}

export interface Registro<Evento extends string> {
  registrar(evento: Evento, campos?: Record<string, string | number | boolean>): void;
  purgar(): void;
}

export function recortar(momento: Date, granularidad: Granularidad): string {
  const ms = momento.getTime();
  switch (granularidad) {
    case 'minuto':
      return new Date(ms - (ms % 60_000)).toISOString().slice(0, 16) + 'Z';
    case 'hora':
      return new Date(ms - (ms % MS_POR_HORA)).toISOString().slice(0, 13) + 'Z';
    case 'dia':
      return momento.toISOString().slice(0, 10);
  }
}

export function crearRegistro<Evento extends string>(
  opciones: OpcionesDeRegistro<Evento>,
): Registro<Evento> {
  const prohibidos = new Set<string>([...PROHIBIDOS_EN_TODOS, ...opciones.prohibidos]);
  const prefijo = `${opciones.componente}-`;
  mkdirSync(opciones.directorio, { recursive: true });

  return {
    registrar(evento, campos = {}) {
      const momento = opciones.reloj.ahora();
      const linea: Record<string, string | number | boolean> = {
        momento: recortar(momento, opciones.eventos[evento]),
        evento,
      };
      for (const [nombre, valor] of Object.entries(campos)) {
        // Un campo prohibido es un error de programación: se descarta y queda constancia
        // de que se intentó registrar, sin su valor.
        linea[nombre] = prohibidos.has(nombre.toLowerCase()) ? '[campo prohibido omitido]' : valor;
      }
      const dia = momento.toISOString().slice(0, 10);
      appendFileSync(join(opciones.directorio, `${prefijo}${dia}.log`), JSON.stringify(linea) + '\n');
    },

    // Un archivo se borra en cuanto su primer evento posible (las 0 h de su día) supera la
    // retención. Así ningún evento queda más tiempo que el fijado; los últimos del día se
    // borran antes de tiempo, lo que P-0020 admite (la retención es un máximo).
    purgar() {
      const limite = new Date(opciones.reloj.ahora().getTime() - opciones.retencionDias * MS_POR_DIA)
        .toISOString()
        .slice(0, 10);
      for (const archivo of readdirSync(opciones.directorio)) {
        const dia = archivo.startsWith(prefijo) ? archivo.slice(prefijo.length, prefijo.length + 10) : '';
        if (/^\d{4}-\d{2}-\d{2}$/.test(dia) && dia <= limite) {
          rmSync(join(opciones.directorio, archivo), { force: true });
        }
      }
    },
  };
}

/**
 * Campos que se pueden registrar de un error interno sin arriesgar datos: el nombre y el
 * código. El mensaje no se registra, porque los errores de la base pueden citar valores.
 */
export function describirError(error: unknown): Record<string, string> {
  if (error instanceof Error) {
    const codigo = (error as { code?: unknown }).code;
    return typeof codigo === 'string' ? { error: error.name, codigo } : { error: error.name };
  }
  return { error: 'desconocido' };
}
