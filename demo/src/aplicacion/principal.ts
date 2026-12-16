// Punto de entrada de la aplicación destino: migra su esquema, carga los datos iniciales si
// está configurado y la base no tiene propuestas, y atiende pedidos.
import { serve } from '@hono/node-server';
import { conReintentos } from '../comun/arranque';
import { crearClienteDelCanal } from '../comun/canal/cliente';
import { NOMBRE_DEL_EMISOR } from '../comun/canal/material';
import { aLoSumoUnaVezPorMinuto, atenderElProtocolo, crearAppDelCanal } from '../comun/canal/servidor';
import { crearBase } from '../comun/base_de_datos';
import { migrar } from '../comun/migraciones';
import { describirError } from '../comun/registro';
import { diaEn } from '../comun/dias';
import { MS_POR_HORA, relojDelSistema } from '../comun/reloj';
import { leerConfiguracionAplicacion } from './configuracion';
import { reintentosDeConfirmacion } from './dominio/confirmacion';
import { purgarCupoVencido } from './datos/cupo';
import { Credenciales } from './dominio/credencial';
import { CUPO_ANUAL, LIMITES_DE_PROPUESTA, PARAMETROS_DEL_RANKING, UMBRALES_DEL_REVISOR } from './dominio/parametros';
import { crearRevisorOpenAI } from './dominio/revisor';
import { ESQUEMA_APLICACION, type TablasAplicacion } from './esquema';
import { migracionesAplicacion } from './migraciones';
import { purgarReservasVencidas } from './dominio/reservas';
import { Sesiones } from './dominio/sesiones';
import { montarProtocoloAplicacion } from './protocolo';
import { crearRegistroAplicacion } from './registro';
import { sembrar } from './semilla/sembrar';
import { crearServidorAplicacion } from './servidor';
import { TEXTOS_DEL_DESPLIEGUE } from './textos_del_despliegue';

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

// Las sesiones viven solo en la memoria de la aplicación (DI-0002): un reinicio las cierra.
const sesiones = new Sesiones(relojDelSistema, configuracion.expiracionSesionMinutos * 60_000);
setInterval(() => sesiones.purgar(), 60_000).unref();
const emisor = crearClienteDelCanal({
  material: configuracion.canal.material,
  url: configuracion.canal.urlDelOtro,
  nombreEsperado: NOMBRE_DEL_EMISOR,
});

const app = crearServidorAplicacion({
  base,
  reloj: relojDelSistema,
  registro,
  urlEmisor: configuracion.urlPublicaEmisor,
  debug: configuracion.debug,
  sesiones,
  credenciales: new Credenciales(configuracion.argon2, configuracion.argon2CalculosALaVez),
  emisor,
  reintentosDeConfirmacion: reintentosDeConfirmacion(configuracion.ventanaDeConfirmacionMinutos * 60_000),
  minimosDeLaFrase: { palabras: configuracion.fraseMinPalabras, caracteres: configuracion.fraseMinCaracteres },
  tcVersion: String(TEXTOS_DEL_DESPLIEGUE.tcVersion),
  notificacionDeActividadMs: configuracion.notificacionDeActividadMinutos * 60_000,
  revisor: crearRevisorOpenAI({ clave: configuracion.revisorClaveApi, umbrales: UMBRALES_DEL_REVISOR }),
  cupoAnual: CUPO_ANUAL,
  zonaHoraria: configuracion.zonaHoraria,
});

// Las etiquetas de cupo de más de 365 días se eliminan (P-0030, Decisión 1).
const purgarCupo = () =>
  purgarCupoVencido(base, diaEn(configuracion.zonaHoraria, relojDelSistema.ahora())).catch((error) =>
    registro.registrar('error_interno', { origen: 'cupo', ...describirError(error) }),
  );
void purgarCupo();
setInterval(purgarCupo, MS_POR_HORA).unref();

const servidor = serve({ fetch: app.fetch, port: configuracion.puerto }, (info) => {
  // La salida estándar solo lleva el arranque y la detención (DI-0002).
  console.log(`Aplicación escuchando en el puerto ${info.port}`);
});

// Puerto del protocolo de emisión (DI-0006): aparte del público, con mTLS. Las operaciones
// del protocolo se agregan a esta aplicación, nunca a la del puerto público.
const appDelProtocolo = crearAppDelCanal({
  material: configuracion.canal.material,
  alFallar: (error) => registro.registrar('error_interno', { origen: 'protocolo', ...describirError(error) }),
});
montarProtocoloAplicacion(appDelProtocolo, {
  base,
  reloj: relojDelSistema,
  reservaMs: configuracion.reservaMinutos * 60_000,
  plazoRegistroPendienteMs: configuracion.plazoRegistroPendienteMinutos * 60_000,
});
// Las reservas y los registros pendientes vencidos se quitan: sus pseudónimos quedan libres.
setInterval(() => {
  purgarReservasVencidas(base, relojDelSistema.ahora()).catch((error) =>
    registro.registrar('error_interno', { origen: 'reservas', ...describirError(error) }),
  );
}, 60_000).unref();
const servidorDelProtocolo = atenderElProtocolo(
  {
    app: appDelProtocolo,
    material: configuracion.canal.material,
    puerto: configuracion.canal.puerto,
    alRechazarConexion: aLoSumoUnaVezPorMinuto(relojDelSistema, () =>
      registro.registrar('error_interno', { origen: 'canal', error: 'conexion_rechazada' }),
    ),
  },
  (info) => console.log(`Aplicación: protocolo de emisión escuchando en el puerto ${info.port}`),
);

async function detener() {
  console.log('Aplicación deteniéndose');
  servidor.close();
  servidorDelProtocolo.close();
  await base.destroy();
  process.exit(0);
}
process.on('SIGTERM', detener);
process.on('SIGINT', detener);
