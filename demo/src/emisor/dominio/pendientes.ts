// Estado pendiente del emisor entre la entrega y la confirmación (P-0026, Decisión 3):
// `{anon_seed, id_flujo, vencimiento}`, solo en memoria. Es el único momento en que el emisor
// conoce a la vez el `anon_seed` y un identificador que también existe en la aplicación
// destino, y por eso nunca se guarda: un reinicio lo pierde, que es el caso residual aceptado.
import type { Reloj } from '../../comun/reloj';

export class EmisionesPendientes {
  readonly #reloj: Reloj;
  readonly #vigenciaMs: number;
  readonly #pendientes = new Map<string, { anonSeed: Buffer; vence: number }>();
  /** Flujos ya confirmados, sin su `anon_seed`: para responder igual si la confirmación se repite. */
  readonly #confirmados = new Map<string, number>();

  constructor(reloj: Reloj, vigenciaMs: number) {
    this.#reloj = reloj;
    this.#vigenciaMs = vigenciaMs;
  }

  get cantidad(): number {
    return this.#pendientes.size;
  }

  /** Registra una emisión entregada, a la espera de su confirmación. */
  agregar(idFlujo: string, anonSeed: Buffer): void {
    this.#pendientes.set(idFlujo, {
      anonSeed: Buffer.from(anonSeed),
      vence: this.#reloj.ahora().getTime() + this.#vigenciaMs,
    });
  }

  /** La emisión de ese flujo fue entregada y todavía espera su confirmación. */
  estaPendiente(idFlujo: string): boolean {
    const pendiente = this.#pendientes.get(idFlujo);
    return pendiente !== undefined && pendiente.vence > this.#reloj.ahora().getTime();
  }

  /**
   * Resuelve una confirmación. Devuelve el `anon_seed` si el flujo estaba pendiente (y deja de
   * estarlo), `'repetida'` si ya se había confirmado, o `undefined` si el flujo es desconocido
   * o venció.
   */
  confirmar(idFlujo: string): Buffer | 'repetida' | undefined {
    const ahora = this.#reloj.ahora().getTime();
    const pendiente = this.#pendientes.get(idFlujo);
    if (pendiente) {
      this.#pendientes.delete(idFlujo);
      if (pendiente.vence <= ahora) return undefined;
      this.#confirmados.set(idFlujo, pendiente.vence);
      return pendiente.anonSeed;
    }
    const venceLaMemoria = this.#confirmados.get(idFlujo);
    return venceLaMemoria !== undefined && venceLaMemoria > ahora ? 'repetida' : undefined;
  }

  /** Descarta lo vencido. */
  purgar(): void {
    const ahora = this.#reloj.ahora().getTime();
    for (const [idFlujo, pendiente] of this.#pendientes) {
      if (pendiente.vence <= ahora) this.#pendientes.delete(idFlujo);
    }
    for (const [idFlujo, vence] of this.#confirmados) {
      if (vence <= ahora) this.#confirmados.delete(idFlujo);
    }
  }
}
