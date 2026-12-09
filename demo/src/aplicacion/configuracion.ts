// Configuración de la aplicación destino. Recibe solo sus variables (DI-0002): la clave de la
// API de moderación se agrega con el revisor de lenguaje.
import { booleano, entero, opcional, requerida } from '../comun/entorno';

export interface ConfiguracionAplicacion {
  puerto: number;
  urlBaseDeDatos: string;
  /** Dirección pública del emisor, donde empieza el registro. */
  urlPublicaEmisor: string;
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
    directorioRegistros: opcional('DIRECTORIO_REGISTROS', 'registros'),
    retencionRegistrosDias: entero('RETENCION_REGISTROS_DIAS', 7),
    sembrarAlArrancar: booleano('SEMBRAR_AL_ARRANCAR', false),
    debug: false,
  };
}
