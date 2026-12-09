// Eventos que registra el emisor y su granularidad temporal (P-0020).
import { crearRegistro } from '../comun/registro';
import type { Reloj } from '../comun/reloj';

export const EVENTOS_EMISOR = {
  /** No figura en la tabla de P-0020 para el emisor; se usa la granularidad del error interno de la plataforma. */
  error_interno: 'minuto',
  error_autenticar: 'minuto',
  emision_rechazada: 'hora',
  emision_exitosa: 'hora',
} as const;

export type EventoEmisor = keyof typeof EVENTOS_EMISOR;

export function crearRegistroEmisor(directorio: string, retencionDias: number, reloj: Reloj) {
  return crearRegistro<EventoEmisor>({
    componente: 'emisor',
    directorio,
    retencionDias,
    reloj,
    eventos: EVENTOS_EMISOR,
    // P-0020 y P-0031: el emisor nunca registra el anon_id, el nonce ni el anon_seed.
    prohibidos: ['anon_id', 'nonce', 'anon_seed'],
  });
}
