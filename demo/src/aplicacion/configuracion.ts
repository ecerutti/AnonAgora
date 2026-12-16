// Configuración de la aplicación destino. Recibe solo sus variables (DI-0002).
import { leerConfiguracionDelCanal, type ConfiguracionDelCanal } from '../comun/canal/configuracion';
import { booleano, entero, enteroPositivo, opcional, requerida, zonaHoraria } from '../comun/entorno';

/** Puerto en el que la aplicación atiende el protocolo de emisión, si no se configura otro. */
export const PUERTO_DEL_PROTOCOLO_APLICACION = 3443;

export interface ConfiguracionAplicacion {
  puerto: number;
  urlBaseDeDatos: string;
  /** Dirección pública del emisor, donde empieza el registro. */
  urlPublicaEmisor: string;
  /** Canal del protocolo de emisión con el emisor (P-0026, DI-0006). */
  canal: ConfiguracionDelCanal;
  /** Duración de la reserva de un pseudónimo, en minutos (P-0025). */
  reservaMinutos: number;
  /** Plazo del registro pendiente, entre la entrega y el alta del ciudadano, en minutos (P-0026). */
  plazoRegistroPendienteMinutos: number;
  /** Parámetros de Argon2id para las credenciales nuevas y los re-hasheos (P-0009). */
  argon2: { memoriaKib: number; iteraciones: number; paralelismo: number };
  /** Cálculos de Argon2id simultáneos: cada uno ocupa la memoria configurada. */
  argon2CalculosALaVez: number;
  /** Mínimos de la frase secreta (P-0008). Los controla el navegador, que es el único que la ve. */
  fraseMinPalabras: number;
  fraseMinCaracteres: number;
  /** Inactividad que cierra la sesión, en minutos (P-0005). */
  expiracionSesionMinutos: number;
  /** Intervalo mínimo entre notificaciones de actividad del navegador, en minutos (P-0027). */
  notificacionDeActividadMinutos: number;
  /** Ventana de reintentos de la confirmación al emisor, en minutos (P-0026). */
  ventanaDeConfirmacionMinutos: number;
  /** Clave de la API de moderación del revisor de lenguaje (P-0011), secreta. */
  revisorClaveApi: string;
  /** Zona horaria del despliegue: define cuándo cambia el día del cupo (P-0030). */
  zonaHoraria: string;
  directorioRegistros: string;
  retencionRegistrosDias: number;
  /** Cargar los datos iniciales al arrancar si la base no tiene propuestas (DI-0003). */
  sembrarAlArrancar: boolean;
  /** El modo debug (P-0020) todavía no está implementado: siempre apagado. */
  debug: false;
}

export function leerConfiguracionAplicacion(): ConfiguracionAplicacion {
  return {
    puerto: entero('PORT', 3000),
    urlBaseDeDatos: requerida('DATABASE_URL'),
    urlPublicaEmisor: opcional('URL_PUBLICA_EMISOR', 'http://localhost:3001').replace(/\/$/, ''),
    canal: leerConfiguracionDelCanal('EMISOR', PUERTO_DEL_PROTOCOLO_APLICACION),
    reservaMinutos: enteroPositivo('RESERVA_MINUTOS', 10),
    plazoRegistroPendienteMinutos: enteroPositivo('PLAZO_REGISTRO_PENDIENTE_MINUTOS', 30),
    argon2: {
      memoriaKib: enteroPositivo('ARGON2_MEMORIA_MIB', 64) * 1024,
      iteraciones: enteroPositivo('ARGON2_ITERACIONES', 3),
      paralelismo: enteroPositivo('ARGON2_PARALELISMO', 1),
    },
    argon2CalculosALaVez: enteroPositivo('ARGON2_CALCULOS_A_LA_VEZ', 2),
    fraseMinPalabras: enteroPositivo('FRASE_MIN_PALABRAS', 4),
    fraseMinCaracteres: enteroPositivo('FRASE_MIN_CARACTERES', 20),
    expiracionSesionMinutos: enteroPositivo('EXPIRACION_SESION_MINUTOS', 60),
    notificacionDeActividadMinutos: enteroPositivo('NOTIFICACION_DE_ACTIVIDAD_MINUTOS', 5),
    ventanaDeConfirmacionMinutos: enteroPositivo('VENTANA_DE_CONFIRMACION_MINUTOS', 10),
    revisorClaveApi: requerida('REVISOR_CLAVE_API'),
    zonaHoraria: zonaHoraria('ZONA_HORARIA', 'America/Argentina/Buenos_Aires'),
    directorioRegistros: opcional('DIRECTORIO_REGISTROS', 'registros'),
    retencionRegistrosDias: entero('RETENCION_REGISTROS_DIAS', 7),
    sembrarAlArrancar: booleano('SEMBRAR_AL_ARRANCAR', false),
    debug: false,
  };
}
