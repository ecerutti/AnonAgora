// Configuración del canal del protocolo de emisión (DI-0006). Las variables son obligatorias:
// un servicio no arranca sin su clave, su certificado, los certificados aceptados del otro
// componente y la dirección interna del otro.
import { entero, requerida } from '../entorno';
import { leerMaterialDelCanal, type MaterialDelCanal } from './material';

export interface ConfiguracionDelCanal {
  material: MaterialDelCanal;
  /** Puerto en el que el servicio atiende el protocolo. */
  puerto: number;
  /** Dirección interna del otro componente, por ejemplo `https://aplicacion:3443`. */
  urlDelOtro: string;
}

export function leerConfiguracionDelCanal(
  otro: 'EMISOR' | 'APLICACION',
  puertoPorDefecto: number,
): ConfiguracionDelCanal {
  const variableDeLaUrl = `URL_INTERNA_${otro}`;
  const urlDelOtro = requerida(variableDeLaUrl).replace(/\/$/, '');
  if (!URL.canParse(urlDelOtro) || new URL(urlDelOtro).protocol !== 'https:') {
    throw new Error(`La variable de entorno ${variableDeLaUrl} debe ser una dirección https://`);
  }
  return {
    material: leerMaterialDelCanal({
      clavePrivada: requerida('CANAL_CLAVE_PRIVADA'),
      certificado: requerida('CANAL_CERTIFICADO'),
      aceptados: requerida(`CANAL_CERTIFICADOS_${otro}`),
      variableDeAceptados: `CANAL_CERTIFICADOS_${otro}`,
    }),
    puerto: entero('PUERTO_DEL_PROTOCOLO', puertoPorDefecto),
    urlDelOtro,
  };
}
