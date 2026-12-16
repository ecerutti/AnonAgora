// Consulta y purga del registro del cupo (P-0030, Decisión 1).
import type { Kysely, Transaction } from 'kysely';
import { diasDeLaVentana, etiquetaDeCupo, ultimoDiaVencido } from '../dominio/cupo';
import type { TablasAplicacion } from '../esquema';

type Base = Kysely<TablasAplicacion> | Transaction<TablasAplicacion>;

/**
 * Días de las publicaciones del ciudadano en el último año, uno por publicación. Calcula la
 * etiqueta de posición 0 de cada uno de los 365 días que terminan hoy y las busca; para cada
 * día en que encuentra una, prueba la posición siguiente, hasta que una no exista.
 */
export async function diasConsumidos(base: Base, claveDeCupo: Buffer, hoy: string): Promise<string[]> {
  const consumidos: string[] = [];
  let pendientes = diasDeLaVentana(hoy).map((dia) => ({ dia, posicion: 0 }));
  while (pendientes.length > 0) {
    const etiquetas = pendientes.map((p) => etiquetaDeCupo(claveDeCupo, p.dia, p.posicion));
    const filas = await base.selectFrom('cupo').select('etiqueta').where('etiqueta', 'in', etiquetas).execute();
    const encontradas = new Set(filas.map((f) => f.etiqueta.toString('hex')));
    pendientes = pendientes.filter((_, i) => encontradas.has(etiquetas[i]!.toString('hex')));
    for (const p of pendientes) {
      consumidos.push(p.dia);
      p.posicion++;
    }
  }
  return consumidos;
}

/** Elimina las etiquetas de más de 365 días (P-0030, Decisión 1). */
export async function purgarCupoVencido(base: Kysely<TablasAplicacion>, hoy: string): Promise<void> {
  await base.deleteFrom('cupo').where('dia', '<=', ultimoDiaVencido(hoy)).execute();
}
