// Punto de entrada de la aplicación destino: migra su esquema, carga los datos iniciales si
// está configurado y la base no tiene propuestas, y atiende pedidos.
import { serve } from '@hono/node-server';
import { conReintentos } from '../comun/arranque';
import { crearBase } from '../comun/base_de_datos';
import { migrar } from '../comun/migraciones';
import { describirError } from '../comun/registro';
import { MS_POR_HORA, relojDelSistema } from '../comun/reloj';
import { leerConfiguracionAplicacion } from './configuracion';
import { LIMITES_DE_PROPUESTA, PARAMETROS_DEL_RANKING } from './dominio/parametros';
import { ESQUEMA_APLICACION, type TablasAplicacion } from './esquema';
import { migracionesAplicacion } from './migraciones';
import { crearRegistroAplicacion } from './registro';
import { sembrar } from './semilla/sembrar';
import { crearServidorAplicacion } from './servidor';

const configuracion = leerConfiguracionAplicacion();
const registro = crearRegistroAplicacion(
  configuracion.directorioRegistros,
  configuracion.retencionRegistrosDias,
  relojDelSistema,
);
registro.purgar();
setInterval(() => registro.purgar(), MS_POR_HORA).unref();
const base = crearBase<TablasAplicacion>(configuracion.urlBaseDeDatos, ESQUEMA_APLICACION, (error) =>
  registro.registrar('error_interno', { origen: 'base_de_datos', ...describirError(error) }),
);
await conReintentos(() => migrar(base, ESQUEMA_APLICACION, migracionesAplicacion));

if (configuracion.sembrarAlArrancar) {
  const resultado = await sembrar(base, relojDelSistema, LIMITES_DE_PROPUESTA, PARAMETROS_DEL_RANKING);
  console.log(
    resultado.sembrada
      ? `Datos iniciales cargados: ${resultado.propuestas} propuestas y ${resultado.apoyos} apoyos`
      : 'La base ya tiene propuestas: no se cargan los datos iniciales',
  );
}

const app = crearServidorAplicacion({
  base,
  reloj: relojDelSistema,
  registro,
  urlEmisor: configuracion.urlPublicaEmisor,
  debug: configuracion.debug,
});

const servidor = serve({ fetch: app.fetch, port: configuracion.puerto }, (info) => {
  // La salida estándar solo lleva el arranque y la detención (DI-0002).
  console.log(`Aplicación escuchando en el puerto ${info.port}`);
});

async function detener() {
  console.log('Aplicación deteniéndose');
  servidor.close();
  await base.destroy();
  process.exit(0);
}
process.on('SIGTERM', detener);
process.on('SIGINT', detener);
