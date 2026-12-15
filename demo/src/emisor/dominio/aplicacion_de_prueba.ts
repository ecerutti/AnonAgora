// Aplicación destino en memoria, para probar el emisor sin el canal ni la base.
import { CanalNoDisponible } from '../../comun/canal/cliente';
import { OPERACIONES } from '../../comun/canal/protocolo';
import { normalizarPseudonimo } from '../../comun/pseudonimo';

/** Aplicación destino en memoria: reservas por flujo y registros pendientes. */
export class AplicacionDePrueba {
  reservas = new Map<string, string>();
  entregas: { idFlujo: string; pseudonimo: string; anonId: string }[] = [];
  ocupados = new Set<string>();
  caida = false;
  colisionEnLaProximaEntrega = false;
  /** Si se define, las operaciones esperan a que se resuelva. */
  compuerta: Promise<void> | undefined;

  async invocar<Respuesta>(ruta: string, cuerpo: unknown): Promise<Respuesta> {
    if (this.compuerta) await this.compuerta;
    if (this.caida) throw new CanalNoDisponible();
    const pedido = cuerpo as { id_flujo: string; pseudonimo: string; anon_id: string };
    const tomado = (pseudonimo: string) =>
      this.ocupados.has(normalizarPseudonimo(pseudonimo)) ||
      [...this.reservas].some(([flujo, p]) => flujo !== pedido.id_flujo && normalizarPseudonimo(p) === normalizarPseudonimo(pseudonimo));
    switch (ruta) {
      case OPERACIONES.reservar:
        if (tomado(pedido.pseudonimo)) return { resultado: 'ocupado' } as Respuesta;
        this.reservas.set(pedido.id_flujo, pedido.pseudonimo);
        return { resultado: 'libre' } as Respuesta;
      case OPERACIONES.liberar:
        this.reservas.delete(pedido.id_flujo);
        return { resultado: 'ok' } as Respuesta;
      case OPERACIONES.entregar:
        if (this.colisionEnLaProximaEntrega) {
          this.colisionEnLaProximaEntrega = false;
          this.reservas.delete(pedido.id_flujo);
          this.ocupados.add(normalizarPseudonimo(pedido.pseudonimo));
          return { resultado: 'colision' } as Respuesta;
        }
        this.reservas.delete(pedido.id_flujo);
        this.ocupados.add(normalizarPseudonimo(pedido.pseudonimo));
        this.entregas.push({ idFlujo: pedido.id_flujo, pseudonimo: pedido.pseudonimo, anonId: pedido.anon_id });
        return { resultado: 'entregado', ticket: `ticket-${this.entregas.length}` } as Respuesta;
      default:
        throw new Error(`operación inesperada: ${ruta}`);
    }
  }
}
