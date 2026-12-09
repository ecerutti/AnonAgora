// Ayuda para las pruebas que usan PostgreSQL: cada prueba corre en un esquema propio y
// temporal, que se borra al terminar. Si no hay DATABASE_URL, esas pruebas se omiten.
import { randomBytes } from 'node:crypto';
import { sql, type Kysely } from 'kysely';
import type { Migration } from 'kysely/migration';
import { crearBase } from './base_de_datos';
import { migrar } from './migraciones';

export const hayBaseDePrueba = Boolean(process.env.DATABASE_URL);

export async function conBaseDePrueba<Tablas>(
  migraciones: Record<string, Migration>,
  prueba: (base: Kysely<Tablas>) => Promise<void>,
): Promise<void> {
  const esquema = `prueba_${randomBytes(4).toString('hex').replace(/\d/g, (d) => 'abcdefghij'[Number(d)]!)}`;
  const base = crearBase<Tablas>(process.env.DATABASE_URL!, esquema);
  try {
    await migrar(base, esquema, migraciones);
    await prueba(base);
  } finally {
    await sql`drop schema if exists ${sql.id(esquema)} cascade`.execute(base);
    await base.destroy();
  }
}
