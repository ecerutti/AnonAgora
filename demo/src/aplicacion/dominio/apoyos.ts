// Etiqueta de apoyo (P-0029): HMAC-SHA-256 de la propuesta con la clave de apoyos del
// ciudadano. Sin la clave, nadie puede saber qué apoyó una identidad.
import { createHmac } from 'node:crypto';
import { MS_POR_HORA } from '../../comun/reloj';

export function etiquetaDeApoyo(claveDeApoyos: Buffer, propuestaId: string): Buffer {
  return createHmac('sha256', claveDeApoyos).update(`apoyo-v1:${propuestaId}`, 'utf8').digest();
}

/** La hora de un apoyo se guarda truncada a la hora (P-0029). */
export function horaDeApoyo(momento: Date): Date {
  const ms = momento.getTime();
  return new Date(ms - (ms % MS_POR_HORA));
}
