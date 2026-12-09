// Reloj inyectable (DI-0003): el sistema nunca llama a `new Date()` directamente para
// fechar datos, de modo que el seed y los tests pueden fijar el momento.

export interface Reloj {
  ahora(): Date;
}

export const relojDelSistema: Reloj = { ahora: () => new Date() };

/** Reloj que devuelve siempre el momento que se le fija. Lo usan el seed y los tests. */
export class RelojManual implements Reloj {
  #momento: Date;
  constructor(momento: Date) {
    this.#momento = new Date(momento);
  }
  ahora(): Date {
    return new Date(this.#momento);
  }
  fijar(momento: Date): void {
    this.#momento = new Date(momento);
  }
}

export const MS_POR_HORA = 3_600_000;
export const MS_POR_DIA = 86_400_000;
