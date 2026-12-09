// Comando de operador (P-0024, DI-0003): carga los datos iniciales si la base no tiene
// propuestas. Uso: `node dist/sembrar.js`, con DATABASE_URL en el entorno.
import { crearBase } from '../../comun/base_de_datos';
import { requerida } from '../../comun/entorno';
import { migrar } from '../../comun/migraciones';
import { relojDelSistema } from '../../comun/reloj';
import { LIMITES_DE_PROPUESTA, PARAMETROS_DEL_RANKING } from '../dominio/parametros';
import { ESQUEMA_APLICACION, type TablasAplicacion } from '../esquema';
import { migracionesAplicacion } from '../migraciones';
import { sembrar } from '../semilla/sembrar';

const base = crearBase<TablasAplicacion>(requerida('DATABASE_URL'), ESQUEMA_APLICACION);
try {
  await migrar(base, ESQUEMA_APLICACION, migracionesAplicacion);
  const resultado = await sembrar(base, relojDelSistema, LIMITES_DE_PROPUESTA, PARAMETROS_DEL_RANKING);
  console.log(
    resultado.sembrada
      ? `Datos iniciales cargados: ${resultado.propuestas} propuestas y ${resultado.apoyos} apoyos`
      : 'La base ya tiene propuestas: no se hizo ningún cambio',
  );
} finally {
  await base.destroy();
}
