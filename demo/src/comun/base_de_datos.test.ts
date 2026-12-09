import { sql } from 'kysely';
import { setTimeout as esperar } from 'node:timers/promises';
import { describe, expect, it } from 'vitest';
import { crearBase } from './base_de_datos';
import { hayBaseDePrueba } from './prueba_base';

describe.skipIf(!hayBaseDePrueba)('conexión a la base', () => {
  it('una conexión ociosa que se corta no tira el proceso: el error va al manejador', async () => {
    const errores: unknown[] = [];
    const base = crearBase(process.env.DATABASE_URL!, 'public', (error) => errores.push(error));
    const otra = crearBase(process.env.DATABASE_URL!, 'public');
    try {
      const { rows } = await sql<{ pid: number }>`select pg_backend_pid() as pid`.execute(base);
      await sql`select pg_terminate_backend(${rows[0]!.pid})`.execute(otra);
      for (let i = 0; i < 20 && errores.length === 0; i++) await esperar(50);
      expect(errores).toHaveLength(1);
      // El pool descarta la conexión cortada y la próxima consulta abre otra.
      const { rows: despues } = await sql<{ uno: number }>`select 1 as uno`.execute(base);
      expect(despues[0]!.uno).toBe(1);
    } finally {
      await base.destroy();
      await otra.destroy();
    }
  });
});
