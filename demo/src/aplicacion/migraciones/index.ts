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
  '0002_reservas_de_pseudonimos': {
    async up(base: Kysely<any>) {
      // Reservas de pseudónimos y registros pendientes del protocolo de emisión (P-0025,
      // P-0026). La clave primaria es la forma normalizada del pseudónimo: una fila lo toma
      // hasta que vence. Mientras `anon_id` es nulo es una reserva; la entrega la convierte
      // en un registro pendiente. Es la única tabla que guarda el identificador del flujo.
      await base.schema
        .createTable('reservas')
        .addColumn('pseudonimo_normalizado', 'text', (c) => c.primaryKey())
        .addColumn('pseudonimo', 'text', (c) => c.notNull())
        .addColumn('id_flujo', 'text', (c) => c.notNull().unique())
        .addColumn('vence', 'timestamptz', (c) => c.notNull())
        .addColumn('anon_id', 'bytea', (c) => c.unique())
        .addColumn('ticket', 'bytea', (c) => c.unique())
        .addCheckConstraint('reservas_ticket_solo_en_pendientes', sql`ticket is null or anon_id is not null`)
        .execute();
      await base.schema.createIndex('reservas_vence').on('reservas').column('vence').execute();
    },
  },
  '0003_registro_de_ciudadanos': {
    async up(base: Kysely<any>) {
      // Registro del ciudadano (P-0029, P-0030, P-0031). No tiene identificadores secuenciales,
      // fecha de alta ni ninguna otra marca de tiempo, y solo se escribe en el alta, en los
      // hitos del onboarding, en una nueva aceptación de los términos y en el re-hasheo.
      await base.schema
        .createTable('ciudadanos')
        .addColumn('pseudonimo_normalizado', 'text', (c) => c.primaryKey())
        .addColumn('pseudonimo', 'text', (c) => c.notNull())
        .addColumn('anon_id', 'bytea', (c) => c.notNull().unique())
        .addColumn('verificador', 'bytea', (c) => c.notNull())
        .addColumn('salt', 'bytea', (c) => c.notNull())
        .addColumn('argon2_memoria_kib', 'integer', (c) => c.notNull())
        .addColumn('argon2_iteraciones', 'integer', (c) => c.notNull())
        .addColumn('argon2_paralelismo', 'integer', (c) => c.notNull())
        .addColumn('clave_envuelta', 'bytea', (c) => c.notNull())
        .addColumn('tutorial_completado', 'boolean', (c) => c.notNull())
        .addColumn('tc_version_aceptada', 'text')
        .execute();
    },
  },
  '0004_cupo': {
    async up(base: Kysely<any>) {
      // Consumo del cupo de propuestas (P-0030, Decisión 1): `{etiqueta, día}`, sin
      // identificadores secuenciales, marcas de tiempo ni ningún otro campo. La etiqueta es
      // única: dos publicaciones simultáneas de la misma identidad no pueden tomar la misma
      // posición del día.
      await base.schema
        .createTable('cupo')
        .addColumn('etiqueta', 'bytea', (c) => c.primaryKey())
        .addColumn('dia', 'date', (c) => c.notNull())
        .execute();
      await base.schema.createIndex('cupo_dia').on('cupo').column('dia').execute();
    },
  },
  '0005_busqueda': {
    async up(base: Kysely<any>) {
      // Búsqueda por texto (P-0019): full-text en español sobre título y cuerpo, con el título
      // ponderado por encima del cuerpo. El texto se normaliza antes de pasar por el
      // diccionario, igual en las propuestas que en lo que escribe quien busca: minúsculas,
      // sin tildes y con la ñ como n, para que la búsqueda no dependa de cómo se escribió.
      // El lematizador del español sí depende de la tilde de -ción y -sión ("jubilación" y
      // "jubilaciones" comparten raíz, "jubilacion" no), así que se repone en el singular.
      await sql`
        create function texto_de_busqueda(texto text) returns text
        language sql immutable parallel safe
        return regexp_replace(
          translate(lower(texto), 'áéíóúàèìòùäëïöüâêîôûñ', 'aeiouaeiouaeiouaeioun'),
          '([cs])ion\\M', '\\1ión', 'g'
        )
      `.execute(base);
      // La columna se calcula sola: un retiro, que reescribe título y cuerpo con los textos de
      // la causal (P-0023), también reescribe lo que se encuentra al buscar.
      await sql`
        alter table propuestas add column busqueda tsvector generated always as (
          setweight(to_tsvector('spanish'::regconfig, texto_de_busqueda(titulo)), 'A') ||
          setweight(to_tsvector('spanish'::regconfig, texto_de_busqueda(cuerpo)), 'B')
        ) stored
      `.execute(base);
      await sql`create index propuestas_busqueda on propuestas using gin (busqueda)`.execute(base);
    },
  },
};
