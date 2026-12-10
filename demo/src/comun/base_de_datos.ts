// Conexión a PostgreSQL (DI-0001, DI-0002, DI-0005). Cada servicio tiene su propia base y
// trabaja en su propio esquema dentro de ella: la conexión fija el search_path a ese esquema
// y nada más, y los tipos de Kysely de cada servicio describen solo sus tablas. Ningún
// módulo común conoce las tablas de un servicio.
import { Kysely, PostgresDialect } from 'kysely';
import pg from 'pg';

// Las columnas `date` se leen como texto (AAAA-MM-DD), sin convertirlas a la zona horaria local.
pg.types.setTypeParser(pg.types.builtins.DATE, (valor) => valor);
// Los conteos (`count(*)`) llegan como bigint; en la demo caben en un número.
pg.types.setTypeParser(pg.types.builtins.INT8, (valor) => Number(valor));

const NOMBRE_DE_ESQUEMA = /^[a-z][a-z_]*$/;

/**
 * Crea la conexión del servicio a su esquema. `alFallarConexion` recibe los errores de las
 * conexiones ociosas (por ejemplo, si la base se reinicia): sin ese manejo, el proceso se
 * caería y volcaría el detalle de la conexión en la salida estándar. El pool descarta la
 * conexión fallida y abre otra en el próximo pedido.
 */
export function crearBase<Tablas>(
  url: string,
  esquema: string,
  alFallarConexion: (error: unknown) => void = () => {},
): Kysely<Tablas> {
  if (!NOMBRE_DE_ESQUEMA.test(esquema)) {
    throw new Error(`Nombre de esquema inválido: ${esquema}`);
  }
  const pool = new pg.Pool({
    connectionString: url,
    options: `-c search_path=${esquema}`,
    max: 5,
  });
  pool.on('error', alFallarConexion);
  return new Kysely<Tablas>({ dialect: new PostgresDialect({ pool }) });
}
