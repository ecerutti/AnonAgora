// Operación del protocolo de emisión que atiende el emisor (P-0026): Confirmar. Solo existe en
// el puerto del protocolo (DI-0006).
import { idDeFlujo, leerPedido } from '../comun/canal/pedidos';
import { OPERACIONES, type RespuestaDeConfirmacion } from '../comun/canal/protocolo';
import type { AppDelCanal } from '../comun/canal/servidor';
import type { RegistroDeEmisiones } from './dominio/emisiones';
import type { EmisionesPendientes } from './dominio/pendientes';

export interface DependenciasDelProtocoloEmisor {
  pendientes: EmisionesPendientes;
  emisiones: RegistroDeEmisiones;
  /** Se llama cuando una emisión queda confirmada, sin ningún dato de ella. */
  alConfirmar: () => void;
}

export function montarProtocoloEmisor(app: AppDelCanal, dependencias: DependenciasDelProtocoloEmisor): void {
  // La aplicación destino guardó el registro del ciudadano (P-0026, paso 7). El emisor agrega
  // el `anon_seed` a su lote abierto, con lo que el cool-down queda consumido, y descarta el
  // estado pendiente. La fila se guarda más tarde, con su lote (P-0031).
  app.post(OPERACIONES.confirmar, async (c) => {
    const resultado = dependencias.pendientes.confirmar(idDeFlujo(await leerPedido(c)));
    if (resultado === undefined) return c.json<RespuestaDeConfirmacion>({ resultado: 'desconocido' });
    if (resultado !== 'repetida') {
      await dependencias.emisiones.confirmar(resultado);
      dependencias.alConfirmar();
    }
    return c.json<RespuestaDeConfirmacion>({ resultado: 'ok' });
  });
}
