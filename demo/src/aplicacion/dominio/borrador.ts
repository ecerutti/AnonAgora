// Borrador de una propuesta (F-AP-08, paso 3): lo que el ciudadano escribió en el editor. El
// borrador vive en el navegador y viaja en cada pedido; el servidor no lo guarda (H-10,
// P-0022 Decisión 4). Estos controles juntan todos los errores para mostrarlos de una vez;
// la publicación los vuelve a hacer dentro de su transacción.
import { leerIdentificador, mostrarIdentificador } from './identificadores';
import type { LimitesDePropuesta } from './parametros';

export interface Borrador {
  titulo: string;
  cuerpo: string;
  /** Los números de las propuestas que menciona, como los escribió. */
  vinculos: string;
  /** La propuesta desde la que se empezó a escribir (F-AP-06), para volver a ella. */
  desde: string | null;
}

export const BORRADOR_VACIO: Borrador = { titulo: '', cuerpo: '', vinculos: '', desde: null };

/** Lee el borrador de un formulario. Los campos se recortan a un largo que ningún borrador válido supera. */
export function leerBorrador(campos: Record<string, unknown>, limites: LimitesDePropuesta): Borrador {
  const texto = (nombre: string, largo: number) => {
    const valor = campos[nombre];
    return typeof valor === 'string' ? valor.slice(0, largo) : '';
  };
  // El título es una sola línea; el cuerpo usa los saltos de línea del navegador sin `\r`.
  const titulo = texto('titulo', limites.titulo * 4).replace(/\s+/g, ' ');
  const cuerpo = texto('cuerpo', limites.cuerpo * 4).replace(/\r\n?/g, '\n');
  return {
    titulo,
    cuerpo,
    vinculos: texto('vinculos', 64 * limites.vinculos),
    desde: leerIdentificador(texto('desde', 8)),
  };
}

/** Los números escritos en el campo de vínculos, sin repetir, y lo que no es un número. */
export function leerVinculos(texto: string): { ids: string[]; invalidos: string[] } {
  const ids: string[] = [];
  const invalidos: string[] = [];
  for (const parte of texto.split(/[\s,;]+/).filter(Boolean)) {
    const id = leerIdentificador(parte);
    if (id === null) invalidos.push(parte);
    else if (!ids.includes(id)) ids.push(id);
  }
  return { ids, invalidos };
}

export interface ErroresDelBorrador {
  titulo?: string;
  cuerpo?: string;
  vinculos?: string[];
}

export const hayErrores = (errores: ErroresDelBorrador): boolean =>
  errores.titulo !== undefined || errores.cuerpo !== undefined || (errores.vinculos?.length ?? 0) > 0;

const miles = (n: number) => n.toLocaleString('es-AR');
const largo = (texto: string) => [...texto].length;
const numeros = (ids: readonly string[]) => ids.map(mostrarIdentificador).join(', ');

/**
 * Controla el borrador. `vinculables` tiene, para cada número escrito que existe, si la
 * propuesta fue retirada (P-0033). Devuelve los errores y los números a vincular.
 */
export function revisarBorrador(
  borrador: Borrador,
  limites: LimitesDePropuesta,
  vinculables: ReadonlyMap<string, { retirada: boolean }>,
): { errores: ErroresDelBorrador; ids: string[] } {
  const errores: ErroresDelBorrador = {};
  const titulo = borrador.titulo.trim();
  const cuerpo = borrador.cuerpo.trim();
  if (!titulo) errores.titulo = 'Escribí un título.';
  else if (largo(titulo) > limites.titulo) {
    errores.titulo = `El título puede tener hasta ${miles(limites.titulo)} caracteres y tiene ${miles(largo(titulo))}.`;
  }
  if (!cuerpo) errores.cuerpo = 'Escribí el texto de la propuesta.';
  else if (largo(cuerpo) > limites.cuerpo) {
    errores.cuerpo = `El texto puede tener hasta ${miles(limites.cuerpo)} caracteres y tiene ${miles(largo(cuerpo))}.`;
  }

  const { ids, invalidos } = leerVinculos(borrador.vinculos);
  const vinculos: string[] = [];
  for (const parte of invalidos) {
    vinculos.push(`“${parte}” no es un número de propuesta. Los números tienen cuatro caracteres, como #8KF2.`);
  }
  if (ids.length > limites.vinculos) vinculos.push(`Podés mencionar hasta ${limites.vinculos} propuestas.`);
  const inexistentes = ids.filter((id) => !vinculables.has(id));
  if (inexistentes.length === 1) vinculos.push(`No existe ninguna propuesta con el número ${numeros(inexistentes)}.`);
  if (inexistentes.length > 1) vinculos.push(`No existen propuestas con los números ${numeros(inexistentes)}.`);
  const retiradas = ids.filter((id) => vinculables.get(id)?.retirada === true);
  if (retiradas.length === 1) vinculos.push(`La propuesta ${numeros(retiradas)} fue retirada y no se puede mencionar.`);
  if (retiradas.length > 1) vinculos.push(`Las propuestas ${numeros(retiradas)} fueron retiradas y no se pueden mencionar.`);
  if (vinculos.length) errores.vinculos = vinculos;
  return { errores, ids };
}
