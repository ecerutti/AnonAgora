// Punto de entrada del emisor: migra su esquema y atiende pedidos.
import { serve } from '@hono/node-server';
import { conReintentos } from '../comun/arranque';
import { crearBase } from '../comun/base_de_datos';
import { migrar } from '../comun/migraciones';
import { describirError } from '../comun/registro';
import { MS_POR_HORA, relojDelSistema } from '../comun/reloj';
import { leerConfiguracionEmisor } from './configuracion';
import { ESQUEMA_EMISOR, type TablasEmisor } from './esquema';
import { migracionesEmisor } from './migraciones';
import { crearRegistroEmisor } from './registro';
import { crearServidorEmisor } from './servidor';

const configuracion = leerConfiguracionEmisor();
const registro = crearRegistroEmisor(
  configuracion.directorioRegistros,
  configuracion.retencionRegistrosDias,
  relojDelSistema,
);
registro.purgar();
setInterval(() => registro.purgar(), MS_POR_HORA).unref();
const base = crearBase<TablasEmisor>(configuracion.urlBaseDeDatos, ESQUEMA_EMISOR, (error) =>
  registro.registrar('error_interno', { origen: 'base_de_datos', ...describirError(error) }),
);
await conReintentos(() => migrar(base, ESQUEMA_EMISOR, migracionesEmisor));

const app = crearServidorEmisor({
  registro,
  urlAplicacion: configuracion.urlPublicaAplicacion,
  debug: configuracion.debug,
});

const servidor = serve({ fetch: app.fetch, port: configuracion.puerto }, (info) => {
  // La salida estándar solo lleva el arranque y la detención (DI-0002).
  console.log(`Emisor escuchando en el puerto ${info.port}`);
});

// Apagado ordenado. Cuando exista el lote abierto de emisiones (P-0031), se guarda acá.
async function detener() {
  console.log('Emisor deteniéndose');
  servidor.close();
  await base.destroy();
  process.exit(0);
}
process.on('SIGTERM', detener);
process.on('SIGINT', detener);
