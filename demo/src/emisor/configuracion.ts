// Configuración del emisor. Recibe solo sus variables (DI-0002). Los parámetros llevan los
// valores por defecto de producción, que la demo usa sin cambios (DP-0002); el operador los
// ajusta por configuración (P-0024).
import { leerConfiguracionDelCanal, type ConfiguracionDelCanal } from '../comun/canal/configuracion';
import { entero, enteroPositivo, opcional, requerida, zonaHoraria } from '../comun/entorno';
import { leerSaltDelSistema } from './dominio/identificadores';

/** Puerto en el que el emisor atiende el protocolo de emisión, si no se configura otro. */
export const PUERTO_DEL_PROTOCOLO_EMISOR = 3444;

export interface ConfiguracionEmisor {
  puerto: number;
  urlBaseDeDatos: string;
  /** Dirección pública de la aplicación destino, para los enlaces del pie. */
  urlPublicaAplicacion: string;
  /** Canal del protocolo de emisión con la aplicación destino (P-0026, DI-0006). */
  canal: ConfiguracionDelCanal;
  /** Salt del sistema, con el que se deriva el `anon_seed` (P-0015). Es un secreto. */
  saltDelSistema: Buffer;
  /** Período de cool-down entre emisiones sucesivas, en meses (P-0015). */
  coolDownMeses: number;
  /** Tamaño mínimo del lote de emisión (P-0031). */
  loteTamanoMinimo: number;
  /** Plazo máximo del lote de emisión, en días (P-0031). */
  lotePlazoMaximoDias: number;
  /** Zona horaria del despliegue: define cuándo cambia el día (P-0031). */
  zonaHoraria: string;
  /** Vencimiento del estado pendiente entre la entrega y la confirmación, en minutos (P-0026). */
  vigenciaEmisionPendienteMinutos: number;
  /** Inactividad tras la cual vence un registro todavía no entregado, en minutos. */
  vencimientoFlujoMinutos: number;
  /** Plazo del registro pendiente en la aplicación destino, en minutos (P-0026). El emisor solo lo informa. */
  plazoRegistroPendienteMinutos: number;
  /** Candidatos ocupados consecutivos tras los cuales el pseudónimo lleva letra (P-0025). */
  umbralSufijoDeLetra: number;
  directorioRegistros: string;
  retencionRegistrosDias: number;
  /** El modo debug (P-0020) todavía no está implementado: siempre apagado. */
  debug: false;
}

export function leerConfiguracionEmisor(): ConfiguracionEmisor {
  return {
    puerto: entero('PORT', 3001),
    urlBaseDeDatos: requerida('DATABASE_URL'),
    urlPublicaAplicacion: opcional('URL_PUBLICA_APLICACION', 'http://localhost:3000').replace(/\/$/, ''),
    canal: leerConfiguracionDelCanal('APLICACION', PUERTO_DEL_PROTOCOLO_EMISOR),
    saltDelSistema: leerSaltDelSistema(requerida('SALT_DEL_SISTEMA')),
    coolDownMeses: enteroPositivo('COOL_DOWN_MESES', 6),
    loteTamanoMinimo: enteroPositivo('LOTE_TAMANO_MINIMO', 10),
    lotePlazoMaximoDias: enteroPositivo('LOTE_PLAZO_MAXIMO_DIAS', 7),
    zonaHoraria: zonaHoraria('ZONA_HORARIA', 'America/Argentina/Buenos_Aires'),
    vigenciaEmisionPendienteMinutos: enteroPositivo('VIGENCIA_EMISION_PENDIENTE_MINUTOS', 60),
    vencimientoFlujoMinutos: enteroPositivo('VENCIMIENTO_FLUJO_MINUTOS', 10),
    plazoRegistroPendienteMinutos: enteroPositivo('PLAZO_REGISTRO_PENDIENTE_MINUTOS', 30),
    umbralSufijoDeLetra: enteroPositivo('UMBRAL_SUFIJO_DE_LETRA', 10),
    directorioRegistros: opcional('DIRECTORIO_REGISTROS', 'registros'),
    retencionRegistrosDias: entero('RETENCION_REGISTROS_DIAS', 7),
    debug: false,
  };
}
