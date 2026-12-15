// Eventos que registra la aplicación destino y su granularidad temporal (P-0020).
import { crearRegistro } from '../comun/registro';
import type { Reloj } from '../comun/reloj';

export const EVENTOS_APLICACION = {
  error_interno: 'minuto',
  fallo_de_login: 'hora',
  sesion: 'hora',
  publicacion: 'dia',
  rechazo_del_revisor: 'hora',
  error_del_revisor: 'minuto',
} as const;

export type EventoAplicacion = keyof typeof EVENTOS_APLICACION;

export function crearRegistroAplicacion(directorio: string, retencionDias: number, reloj: Reloj) {
  return crearRegistro<EventoAplicacion>({
    componente: 'aplicacion',
    directorio,
    retencionDias,
    reloj,
    eventos: EVENTOS_APLICACION,
    // P-0020, P-0029 y P-0030: ni el anon_seed, ni el anon_id, ni el pseudónimo, ni la frase o
    // sus derivados, ni las claves del ciudadano o las etiquetas. P-0025 y P-0026: tampoco el
    // identificador del flujo de emisión ni el ticket.
    prohibidos: [
      'anon_seed',
      'anon_id',
      'pseudonimo',
      'verificador',
      'clave_del_ciudadano',
      'clave_envuelta',
      'clave_de_envoltura',
      'clave_de_apoyos',
      'clave_de_cupo',
      'etiqueta',
      'id_flujo',
      'ticket',
    ],
  });
}
