// Vista de retiros (P-0033): los avisos de retiro, del más reciente al más antiguo, paginados
// como el listado.
import type { FilaDeRetiro } from '../datos/propuestas';

export interface VistaDeRetiros {
  total: number;
  paginas: number;
  pagina: number;
  filas: FilaDeRetiro[];
}

export function armarVistaDeRetiros(filas: readonly FilaDeRetiro[], pagina: number, porPagina: number): VistaDeRetiros {
  return {
    total: filas.length,
    paginas: Math.max(1, Math.ceil(filas.length / porPagina)),
    pagina,
    filas: filas.slice((pagina - 1) * porPagina, pagina * porPagina),
  };
}
