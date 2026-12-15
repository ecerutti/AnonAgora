// Apagado ordenado del emisor (P-0031, Decisión 3): antes de detenerse guarda el lote abierto,
// cualquiera sea su tamaño. Lo que no llegue a guardarse se pierde con el proceso, que es el
// caso residual aceptado: esos ciudadanos conservan su identidad y su cool-down no se consume.
import type { RegistroDeEmisiones } from './dominio/emisiones';

export interface OpcionesDeApagado {
  emisiones: RegistroDeEmisiones;
  /** Deja de recibir pedidos. */
  dejarDeAtender: () => void;
  /** Se llama una vez por cada lote guardado. */
  alGuardar: () => void;
  alFallar: (error: unknown) => void;
  intentos?: number;
  pausaMs?: number;
}

export async function apagarEmisor(opciones: OpcionesDeApagado): Promise<void> {
  opciones.dejarDeAtender();
  const intentos = opciones.intentos ?? 3;
  for (let intento = 1; intento <= intentos; intento++) {
    try {
      // Una confirmación que estaba en curso puede sumarse mientras se guarda: se repite
      // hasta que el lote queda vacío.
      while ((await opciones.emisiones.guardar()) > 0) opciones.alGuardar();
      return;
    } catch (error) {
      opciones.alFallar(error);
      if (intento < intentos) await new Promise((resolver) => setTimeout(resolver, opciones.pausaMs ?? 1000));
    }
  }
}
