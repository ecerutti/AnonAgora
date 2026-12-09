import { sql, type Kysely } from 'kysely';
import type { Migration } from 'kysely/migration';

export const migracionesAplicacion: Record<string, Migration> = {
  '0001_propuestas_vinculos_y_apoyos': {
    async up(base: Kysely<any>) {
      await base.schema
        .createTable('propuestas')
        .addColumn('id', 'text', (c) => c.primaryKey().check(sql`id ~ '^[0-9A-HJKMNP-TV-Z]{4}$'`))
        .addColumn('titulo', 'text', (c) => c.notNull())
        .addColumn('cuerpo', 'text', (c) => c.notNull())
        .addColumn('fecha_publicacion', 'timestamptz', (c) => c.notNull())
        .addColumn('retirada_por', 'text')
        .execute();

      await base.schema
        .createTable('vinculos')
        .addColumn('origen', 'text', (c) => c.notNull().references('propuestas.id'))
        .addColumn('destino', 'text', (c) => c.notNull().references('propuestas.id'))
        .addPrimaryKeyConstraint('vinculos_pk', ['origen', 'destino'])
        .addCheckConstraint('vinculos_sin_autorreferencia', sql`origen <> destino`)
        .execute();
      await base.schema.createIndex('vinculos_destino').on('vinculos').column('destino').execute();

      await base.schema
        .createTable('apoyos')
        .addColumn('etiqueta', 'bytea', (c) => c.primaryKey())
        .addColumn('propuesta_id', 'text', (c) => c.notNull().references('propuestas.id'))
        .addColumn('hora', 'timestamptz', (c) => c.notNull())
        .execute();
      await base.schema.createIndex('apoyos_propuesta_hora').on('apoyos').columns(['propuesta_id', 'hora']).execute();
    },
  },
};
