import type { Kysely } from 'kysely';
import type { Migration } from 'kysely/migration';

export const migracionesEmisor: Record<string, Migration> = {
  '0001_registro_del_emisor': {
    async up(base: Kysely<any>) {
      await base.schema
        .createTable('emisiones')
        .addColumn('anon_seed', 'bytea', (c) => c.primaryKey())
        .addColumn('fecha_emision', 'date', (c) => c.notNull())
        .execute();
    },
  },
};
