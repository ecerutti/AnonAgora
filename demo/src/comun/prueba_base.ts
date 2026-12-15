// Ayuda para las pruebas que usan PostgreSQL: cada prueba corre en un esquema propio y
// temporal, que se borra al terminar. Si no hay DATABASE_URL, esas pruebas se omiten.
import { randomBytes } from 'node:crypto';
import { sql, type Kysely } from 'kysely';
import type { Migration } from 'kysely/migration';
import { crearBase } from './base_de_datos';
import { migrar } from './migraciones';

export const hayBaseDePrueba = Boolean(process.env.DATABASE_URL);

/**
 * Los archivos de prueba corren en paralelo contra la misma base. Al migrar, Kysely recorre
 * el catálogo de todos los esquemas, y esa consulta falla si otra prueba borra el suyo en ese
 * momento. Por eso las migraciones y los borrados de esquemas de prueba se hacen de a uno,
 * con un candado de PostgreSQL que dura lo que la transacción que lo toma.
 */
function deAUno<Tablas>(base: Kysely<Tablas>, tarea: () => Promise<void>): Promise<void> {
  return base.transaction().execute(async (transaccion) => {
    await sql`select pg_advisory_xact_lock(742600100)`.execute(transaccion);
    await tarea();
  });
}

/**
 * Devuelve la misma base con un interruptor que hace fallar todas sus consultas, para probar
 * qué pasa cuando la base no responde sin tocar las tablas.
 */
export function conFallaSimulada<Tablas>(base: Kysely<Tablas>): { base: Kysely<Tablas>; falla: { activa: boolean } } {
  const falla = { activa: false };
  return {
    falla,
    base: base.withPlugin({
      transformQuery(argumentos) {
        if (falla.activa) throw new Error('Falla simulada de la base');
        return argumentos.node;
      },
      transformResult: async (argumentos) => argumentos.result,
    }),
  };
}

export async function conBaseDePrueba<Tablas>(
  migraciones: Record<string, Migration>,
  prueba: (base: Kysely<Tablas>) => Promise<void>,
): Promise<void> {
  const esquema = `prueba_${randomBytes(4).toString('hex').replace(/\d/g, (d) => 'abcdefghij'[Number(d)]!)}`;
  const base = crearBase<Tablas>(process.env.DATABASE_URL!, esquema);
  try {
    await deAUno(base, () => migrar(base, esquema, migraciones));
    await prueba(base);
  } finally {
    await deAUno(base, async () => void (await sql`drop schema if exists ${sql.id(esquema)} cascade`.execute(base)));
    await base.destroy();
  }
}
