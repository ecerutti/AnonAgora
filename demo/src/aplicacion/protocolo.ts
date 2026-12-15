// Operaciones del protocolo de emisión que atiende la aplicación destino (P-0025, P-0026):
// Reservar, Liberar y Entregar. Solo existen en el puerto del protocolo (DI-0006).
import type { Kysely } from 'kysely';
import { anonId, idDeFlujo, leerPedido, pseudonimo } from '../comun/canal/pedidos';
import {
  OPERACIONES,
  type RespuestaDeEntrega,
  type RespuestaDeLiberacion,
  type RespuestaDeReserva,
} from '../comun/canal/protocolo';
import type { AppDelCanal } from '../comun/canal/servidor';
import type { Reloj } from '../comun/reloj';
import { entregar, liberar, reservar } from './dominio/reservas';
import type { TablasAplicacion } from './esquema';

export interface DependenciasDelProtocoloAplicacion {
  base: Kysely<TablasAplicacion>;
  reloj: Reloj;
  /** Duración de la reserva de un pseudónimo, en milisegundos (P-0025). */
  reservaMs: number;
  /** Plazo del registro pendiente, en milisegundos (P-0026). */
  plazoRegistroPendienteMs: number;
}

export function montarProtocoloAplicacion(app: AppDelCanal, dependencias: DependenciasDelProtocoloAplicacion): void {
  const { base, reloj } = dependencias;

  app.post(OPERACIONES.reservar, async (c) => {
    const pedido = await leerPedido(c);
    const resultado = await reservar(base, {
      idFlujo: idDeFlujo(pedido),
      pseudonimo: pseudonimo(pedido),
      ahora: reloj.ahora(),
      duracionMs: dependencias.reservaMs,
    });
    return c.json<RespuestaDeReserva>({ resultado });
  });

  app.post(OPERACIONES.liberar, async (c) => {
    await liberar(base, idDeFlujo(await leerPedido(c)));
    return c.json<RespuestaDeLiberacion>({ resultado: 'ok' });
  });

  // La demo omite la prueba ZK (DP-0001): la entrega no trae ninguna que verificar.
  app.post(OPERACIONES.entregar, async (c) => {
    const pedido = await leerPedido(c);
    const resultado = await entregar(base, {
      idFlujo: idDeFlujo(pedido),
      pseudonimo: pseudonimo(pedido),
      anonId: anonId(pedido),
      ahora: reloj.ahora(),
      plazoMs: dependencias.plazoRegistroPendienteMs,
    });
    // El ticket viaja solo en el cuerpo de la respuesta: nunca en una URL ni en los registros.
    return c.json<RespuestaDeEntrega>(resultado);
  });
}
