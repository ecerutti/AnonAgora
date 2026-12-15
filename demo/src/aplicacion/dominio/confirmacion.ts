// Confirmación al emisor (P-0026, pasos 5 a 7): guardado el registro del ciudadano, la
// aplicación le avisa al emisor, que recién entonces consume el cool-down. El identificador
// del flujo ya no está guardado en ningún lado: vive solo en este pedido, mientras se reintenta.
import { CanalNoDisponible, type ClienteDelCanal, type PoliticaDeReintentos } from '../../comun/canal/cliente';
import { OPERACIONES, type RespuestaDeConfirmacion } from '../../comun/canal/protocolo';

/** Reintentos con pausas crecientes dentro de una ventana, por defecto de 10 minutos. */
export function reintentosDeConfirmacion(ventanaMs: number): PoliticaDeReintentos {
  return {
    pausasMs: [500, 1000, 2000, 4000, 8000, 16_000, 30_000],
    repetirUltima: true,
    plazoTotalMs: ventanaMs,
    tiempoPorIntentoMs: 5000,
  };
}

export type FallaDeConfirmacion = 'desconocido' | 'sin_respuesta' | 'rechazada';

/**
 * Confirma una emisión al emisor. No se espera desde el pedido del ciudadano: corre en segundo
 * plano. Si el emisor no conoce el flujo o no responde dentro de la ventana, el registro del
 * ciudadano se conserva y el caso se informa como error de integración, sin identificadores.
 */
export async function confirmarAlEmisor(
  emisor: Pick<ClienteDelCanal, 'invocar'>,
  idFlujo: string,
  reintentos: PoliticaDeReintentos,
  alFallar: (falla: FallaDeConfirmacion) => void,
): Promise<void> {
  try {
    const respuesta = await emisor.invocar<RespuestaDeConfirmacion>(OPERACIONES.confirmar, { id_flujo: idFlujo }, reintentos);
    if (respuesta.resultado !== 'ok') alFallar('desconocido');
  } catch (error) {
    alFallar(error instanceof CanalNoDisponible ? 'sin_respuesta' : 'rechazada');
  }
}
