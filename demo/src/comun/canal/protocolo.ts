// Contrato del protocolo de emisión entre el emisor y la aplicación destino (P-0025, P-0026).
// Las operaciones viajan como JSON por el canal con mTLS (DI-0006) y solo existen en el puerto
// del protocolo de cada servicio.

export const OPERACIONES = {
  /** El emisor reserva en la aplicación destino un pseudónimo candidato (P-0025). */
  reservar: '/protocolo/reservar',
  /** El emisor libera la reserva del flujo, cuando el ciudadano pide otro pseudónimo (P-0025). */
  liberar: '/protocolo/liberar',
  /** El emisor entrega la identidad y recibe el ticket que lleva el navegador (P-0026). */
  entregar: '/protocolo/entregar',
  /** La aplicación destino confirma al emisor que guardó el registro del ciudadano (P-0026). */
  confirmar: '/protocolo/confirmar',
} as const;

export interface PedidoDeReserva {
  id_flujo: string;
  pseudonimo: string;
}
export interface RespuestaDeReserva {
  resultado: 'libre' | 'ocupado';
}

export interface PedidoDeLiberacion {
  id_flujo: string;
}
export interface RespuestaDeLiberacion {
  resultado: 'ok';
}

/** La demo omite la prueba ZK (DP-0001): la entrega lleva el pseudónimo y el `anon_id`. */
export interface PedidoDeEntrega {
  id_flujo: string;
  pseudonimo: string;
  anon_id: string;
}
export type RespuestaDeEntrega = { resultado: 'entregado'; ticket: string } | { resultado: 'colision' };

export interface PedidoDeConfirmacion {
  id_flujo: string;
}
export interface RespuestaDeConfirmacion {
  resultado: 'ok' | 'desconocido';
}
