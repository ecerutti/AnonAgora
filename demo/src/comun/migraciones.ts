// Migraciones por servicio: cada esquema lleva su propia tabla de migraciones dentro de
// sí mismo, así que ningún servicio registra ni consulta las migraciones del otro.
import type { Kysely } from 'kysely';
import { Migrator, type Migration } from 'kysely/migration';

export async function migrar(
  base: Kysely<any>,
  esquema: string,
  migraciones: Record<string, Migration>,
): Promise<void> {
  const migrador = new Migrator({
    db: base,
    provider: { getMigrations: async () => migraciones },
    migrationTableSchema: esquema,
  });
  const { error, results } = await migrador.migrateToLatest();
  const fallida = results?.find((r) => r.status === 'Error');
  if (error || fallida) {
    throw new Error(`Falló la migración ${fallida?.migrationName ?? ''} del esquema ${esquema}`, {
      cause: error,
    });
  }
}
