// Punto de entrada del emisor: migra su esquema y atiende pedidos.
import { serve } from '@hono/node-server';
import { conReintentos } from '../comun/arranque';
import { crearClienteDelCanal } from '../comun/canal/cliente';
import { NOMBRE_DE_LA_APLICACION } from '../comun/canal/material';
import { aLoSumoUnaVezPorMinuto, atenderElProtocolo, crearAppDelCanal } from '../comun/canal/servidor';
import { crearBase } from '../comun/base_de_datos';
import { migrar } from '../comun/migraciones';
import { describirError } from '../comun/registro';
import { MS_POR_HORA, relojDelSistema } from '../comun/reloj';
import { apagarEmisor } from './apagado';
import { leerConfiguracionEmisor } from './configuracion';
import { programarEvaluacionDiaria, RegistroDeEmisiones } from './dominio/emisiones';
import { FlujosDeEmision } from './dominio/flujos';
import { EmisionesPendientes } from './dominio/pendientes';
import { ESQUEMA_EMISOR, type TablasEmisor } from './esquema';
import { migracionesEmisor } from './migraciones';
import { montarProtocoloEmisor } from './protocolo';
import { crearRegistroEmisor } from './registro';
import { crearServidorEmisor } from './servidor';
import { textosDelEmisor } from './textos_del_despliegue';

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

// Estado que el emisor mantiene solo en memoria: las emisiones entregadas que esperan su
// confirmación (P-0026) y el lote abierto de emisiones confirmadas (P-0031). Por eso el
// emisor corre en una sola instancia.
const pendientes = new EmisionesPendientes(relojDelSistema, configuracion.vigenciaEmisionPendienteMinutos * 60_000);
setInterval(() => pendientes.purgar(), 60_000).unref();
const emisiones = new RegistroDeEmisiones({
  base,
  reloj: relojDelSistema,
  zonaHoraria: configuracion.zonaHoraria,
  tamanoMinimo: configuracion.loteTamanoMinimo,
  plazoMaximoDias: configuracion.lotePlazoMaximoDias,
});
const alGuardarUnLote = () => registro.registrar('lote_guardado', {});
const alFallarElGuardado = (error: unknown) =>
  registro.registrar('error_interno', { origen: 'lote', ...describirError(error) });
const evaluacionDiaria = programarEvaluacionDiaria({
  emisiones,
  reloj: relojDelSistema,
  zonaHoraria: configuracion.zonaHoraria,
  alGuardar: alGuardarUnLote,
  alFallar: alFallarElGuardado,
});

// Flujos de registro en curso, uno por ciudadano (P-0032), también solo en memoria.
const aplicacionDestino = crearClienteDelCanal({
  material: configuracion.canal.material,
  url: configuracion.canal.urlDelOtro,
  nombreEsperado: NOMBRE_DE_LA_APLICACION,
});
const flujos = new FlujosDeEmision({
  reloj: relojDelSistema,
  saltDelSistema: configuracion.saltDelSistema,
  coolDownMeses: configuracion.coolDownMeses,
  zonaHoraria: configuracion.zonaHoraria,
  umbralSufijoDeLetra: configuracion.umbralSufijoDeLetra,
  inactividadMs: configuracion.vencimientoFlujoMinutos * 60_000,
  emisiones,
  pendientes,
  aplicacion: aplicacionDestino,
  alRechazar: (motivo) => registro.registrar('emision_rechazada', { motivo }),
});
setInterval(() => void flujos.purgar(), 60_000).unref();

const app = crearServidorEmisor({
  registro,
  flujos,
  textos: textosDelEmisor(configuracion),
  urlAplicacion: configuracion.urlPublicaAplicacion,
  debug: configuracion.debug,
});

const servidor = serve({ fetch: app.fetch, port: configuracion.puerto }, (info) => {
  // La salida estándar solo lleva el arranque y la detención (DI-0002).
  console.log(`Emisor escuchando en el puerto ${info.port}`);
});

// Puerto del protocolo de emisión (DI-0006): aparte del público, con mTLS. Las operaciones
// del protocolo se agregan a esta aplicación, nunca a la del puerto público.
const appDelProtocolo = crearAppDelCanal({
  material: configuracion.canal.material,
  alFallar: (error) => registro.registrar('error_interno', { origen: 'protocolo', ...describirError(error) }),
});
montarProtocoloEmisor(appDelProtocolo, {
  pendientes,
  emisiones,
  alConfirmar: () => registro.registrar('emision_exitosa', {}),
});
const servidorDelProtocolo = atenderElProtocolo(
  {
    app: appDelProtocolo,
    material: configuracion.canal.material,
    puerto: configuracion.canal.puerto,
    alRechazarConexion: aLoSumoUnaVezPorMinuto(relojDelSistema, () =>
      registro.registrar('error_interno', { origen: 'canal', error: 'conexion_rechazada' }),
    ),
  },
  (info) => console.log(`Emisor: protocolo de emisión escuchando en el puerto ${info.port}`),
);

// Apagado ordenado: el emisor guarda el lote abierto antes de detenerse (P-0031).
let deteniendose = false;
async function detener() {
  if (deteniendose) return;
  deteniendose = true;
  console.log('Emisor deteniéndose');
  evaluacionDiaria.detener();
  await apagarEmisor({
    emisiones,
    dejarDeAtender: () => {
      servidor.close();
      servidorDelProtocolo.close();
    },
    alGuardar: alGuardarUnLote,
    alFallar: alFallarElGuardado,
  });
  await base.destroy();
  process.exit(0);
}
process.on('SIGTERM', detener);
process.on('SIGINT', detener);
