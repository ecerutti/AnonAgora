// Ayudas para el arranque de los servicios.
import { setTimeout as esperar } from 'node:timers/promises';

/**
 * Reintenta una operación de arranque (la base puede tardar en aceptar conexiones al
 * levantar el despliegue). La salida estándar solo informa el intento, sin datos.
 */
export async function conReintentos<T>(operacion: () => Promise<T>, intentos = 10, pausaMs = 3000): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await operacion();
    } catch (error) {
      if (i >= intentos) throw error;
      console.log(`La base no está disponible todavía (intento ${i} de ${intentos})`);
      await esperar(pausaMs);
    }
  }
}
