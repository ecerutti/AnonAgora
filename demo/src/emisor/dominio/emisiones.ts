// Registro del emisor guardado en lotes mezclados (P-0031). Las emisiones confirmadas esperan
// en memoria, en el lote abierto, y se guardan juntas: en una única transacción, en orden
// aleatorio y todas con la misma fecha, que es el día en que se abrió el lote. Así, lo que el
// almacenamiento revela coincide con lo que las columnas declaran. Ninguna otra operación
// escribe la tabla.
import { randomInt } from 'node:crypto';
import type { Kysely } from 'kysely';
import type { Reloj } from '../../comun/reloj';
import type { TablasEmisor } from '../esquema';
import { diaEn, diasEntre } from '../../comun/dias';

export interface OpcionesDelRegistroDeEmisiones {
  base: Kysely<TablasEmisor>;
  reloj: Reloj;
  /** Zona horaria del despliegue: define cuándo cambia el día. */
  zonaHoraria: string;
  /** Tamaño mínimo del lote (P-0031, Decisión 3). */
  tamanoMinimo: number;
  /** Plazo máximo del lote, en días (P-0031, Decisión 3). */
  plazoMaximoDias: number;
  /** Entero al azar en `[0, tope)`, de un generador criptográfico. */
  azar?: (tope: number) => number;
}

const FILAS_POR_SENTENCIA = 5000;

/** Mezcla de Fisher-Yates. */
function mezclar<T>(elementos: T[], azar: (tope: number) => number): T[] {
  for (let i = elementos.length - 1; i > 0; i--) {
    const j = azar(i + 1);
    [elementos[i], elementos[j]] = [elementos[j]!, elementos[i]!];
  }
  return elementos;
}

export class RegistroDeEmisiones {
  readonly #opciones: OpcionesDelRegistroDeEmisiones;
  /** Lote abierto: los `anon_seed` confirmados y todavía no guardados. Solo en memoria. */
  readonly #lote = new Map<string, Buffer>();
  /** Día en que se abrió el lote; es la `fecha_emision` de todas sus filas. */
  #apertura: string | undefined;
  /** Las operaciones corren de a una: ninguna ve un guardado a medio hacer. */
  #cola: Promise<unknown> = Promise.resolve();

  constructor(opciones: OpcionesDelRegistroDeEmisiones) {
    this.#opciones = opciones;
  }

  #enSerie<T>(tarea: () => T | Promise<T>): Promise<T> {
    const resultado = this.#cola.then(tarea);
    this.#cola = resultado.catch(() => undefined);
    return resultado;
  }

  /** Cantidad de emisiones del lote abierto. */
  get pendientesDeGuardar(): number {
    return this.#lote.size;
  }

  /**
   * Fecha de la emisión vigente de un `anon_seed`, o `undefined` si no tiene ninguna. Consulta
   * el lote abierto y la tabla; para un `anon_seed` del lote es el día de apertura, el mismo
   * que tendrá su fila, así que la fecha no cambia cuando el lote se guarda.
   */
  fechaDeEmision(anonSeed: Buffer): Promise<string | undefined> {
    return this.#enSerie(async () => {
      if (this.#lote.has(anonSeed.toString('hex'))) return this.#apertura;
      const fila = await this.#opciones.base
        .selectFrom('emisiones')
        .select('fecha_emision')
        .where('anon_seed', '=', anonSeed)
        .executeTakeFirst();
      return fila?.fecha_emision;
    });
  }

  /** Agrega una emisión confirmada al lote abierto: desde acá el cool-down está consumido. */
  confirmar(anonSeed: Buffer): Promise<void> {
    return this.#enSerie(() => {
      if (this.#lote.size === 0) this.#apertura = diaEn(this.#opciones.zonaHoraria, this.#opciones.reloj.ahora());
      this.#lote.set(anonSeed.toString('hex'), Buffer.from(anonSeed));
    });
  }

  /**
   * Evaluación diaria (P-0031, Decisión 3): guarda el lote si reúne el tamaño mínimo o si el
   * día actual es posterior al de apertura en el plazo máximo o más. Devuelve si lo guardó.
   */
  evaluar(): Promise<boolean> {
    return this.#enSerie(async () => {
      if (this.#lote.size === 0) return false;
      const hoy = diaEn(this.#opciones.zonaHoraria, this.#opciones.reloj.ahora());
      const vencido = diasEntre(this.#apertura!, hoy) >= this.#opciones.plazoMaximoDias;
      if (this.#lote.size < this.#opciones.tamanoMinimo && !vencido) return false;
      await this.#guardarLote();
      return true;
    });
  }

  /** Guarda el lote abierto, cualquiera sea su tamaño: es lo que hace un apagado ordenado. */
  guardar(): Promise<number> {
    return this.#enSerie(() => this.#guardarLote());
  }

  async #guardarLote(): Promise<number> {
    if (this.#lote.size === 0) return 0;
    const fecha_emision = this.#apertura!;
    const filas = mezclar([...this.#lote.values()], this.#opciones.azar ?? randomInt).map((anon_seed) => ({
      anon_seed,
      fecha_emision,
    }));
    await this.#opciones.base.transaction().execute(async (transaccion) => {
      for (let i = 0; i < filas.length; i += FILAS_POR_SENTENCIA) {
        await transaccion
          .insertInto('emisiones')
          .values(filas.slice(i, i + FILAS_POR_SENTENCIA))
          // Un `anon_seed` que ya existía, por una renovación, reemplaza su fecha.
          .onConflict((conflicto) =>
            conflicto.column('anon_seed').doUpdateSet((eb) => ({ fecha_emision: eb.ref('excluded.fecha_emision') })),
          )
          .execute();
      }
    });
    // Si la transacción falla, el lote sigue en memoria y el guardado se reintenta.
    this.#lote.clear();
    this.#apertura = undefined;
    return filas.length;
  }
}

/**
 * Corre la evaluación diaria al cambiar el día en la zona horaria del despliegue. Revisa el
 * día una vez por minuto, de modo que un cambio de hora o del reloj no la saltea; si el
 * guardado falla, lo reintenta al minuto siguiente.
 */
export function programarEvaluacionDiaria(opciones: {
  emisiones: RegistroDeEmisiones;
  reloj: Reloj;
  zonaHoraria: string;
  alGuardar: () => void;
  alFallar: (error: unknown) => void;
}): { revisar(): Promise<void>; detener(): void } {
  let evaluado = diaEn(opciones.zonaHoraria, opciones.reloj.ahora());
  let enCurso = false;
  async function revisar() {
    const hoy = diaEn(opciones.zonaHoraria, opciones.reloj.ahora());
    if (hoy === evaluado || enCurso) return;
    enCurso = true;
    try {
      if (await opciones.emisiones.evaluar()) opciones.alGuardar();
      evaluado = hoy;
    } catch (error) {
      opciones.alFallar(error);
    } finally {
      enCurso = false;
    }
  }
  const temporizador = setInterval(revisar, 60_000);
  temporizador.unref();
  return { revisar, detener: () => clearInterval(temporizador) };
}
