// Configuración del emisor. Recibe solo sus variables (DI-0002): el salt del sistema y el
// contrato con la aplicación destino se agregan con el flujo de registro.
import { entero, opcional, requerida } from '../comun/entorno';

export interface ConfiguracionEmisor {
  puerto: number;
  urlBaseDeDatos: string;
  /** Dirección pública de la aplicación destino, para los enlaces del pie. */
  urlPublicaAplicacion: string;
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
    directorioRegistros: opcional('DIRECTORIO_REGISTROS', 'registros'),
    retencionRegistrosDias: entero('RETENCION_REGISTROS_DIAS', 7),
    debug: false,
  };
}
