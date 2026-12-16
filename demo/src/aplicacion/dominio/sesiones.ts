// Sesiones de la aplicación (P-0005, P-0027, DI-0002): viven solo en la memoria del servidor,
// vencen por inactividad y al cerrarse se eliminan por completo, con sus claves. Un reinicio
// de la aplicación cierra todas las sesiones.
import { randomBytes } from 'node:crypto';
import type { Reloj } from '../../comun/reloj';
import type { RegistroPendiente } from './ciudadanos';
import type { ClavesDeSesion } from './credencial';

/** Quien canjeó el ticket del emisor y todavía no eligió su frase secreta (F-AP-01, paso 2). */
export interface SesionDeRegistro {
  tipo: 'registro';
  pendiente: RegistroPendiente;
}

/** Un ciudadano que se registró o ingresó. */
export interface SesionDeCiudadano {
  tipo: 'ciudadano';
  /** Se muestra solo en la bienvenida y en "Mi identidad" (P-0028). */
  pseudonimo: string;
  anonId: Buffer;
  /** Claves de apoyos y de cupo: nunca se guardan (P-0030). */
  claves: ClavesDeSesion;
  tutorialCompletado: boolean;
  tcVersionAceptada: string | null;
  /** La bienvenida con el pseudónimo todavía no se mostró. */
  bienvenidaPendiente: boolean;
  /**
   * Resultado de la última acción sobre un apoyo (F-AP-07), que el detalle de esa propuesta
   * muestra una sola vez. Viaja en la sesión y no en la dirección, para que el historial del
   * navegador no guarde qué propuestas apoyó el ciudadano.
   */
  avisoDeApoyo?: { propuestaId: string; resultado: ResultadoDeApoyo };
  /**
   * Número de la propuesta que el ciudadano acaba de publicar (F-AP-08, paso 7): el detalle
   * de esa propuesta lo confirma una sola vez. Viaja en la sesión y no en la dirección, para
   * que el historial del navegador no guarde qué propuesta escribió.
   */
  avisoDePublicacion?: string;
  /**
   * Huella (SHA-256) del título y el cuerpo que el revisor de lenguaje acaba de aprobar
   * (F-AP-08): publicar ese mismo texto no vuelve a llamar al revisor, y publicar otro sí. No
   * es el borrador, que el servidor no guarda (H-10).
   */
  revisionAprobada?: Buffer;
}

export type ResultadoDeApoyo = 'registrado' | 'retirado';

export type Sesion = SesionDeRegistro | SesionDeCiudadano;

function borrarClaves(sesion: Sesion): void {
  if (sesion.tipo !== 'ciudadano') return;
  sesion.claves.claveDeApoyos.fill(0);
  sesion.claves.claveDeCupo.fill(0);
  sesion.revisionAprobada?.fill(0);
}

export class Sesiones {
  readonly #reloj: Reloj;
  readonly #inactividadMs: number;
  readonly #abiertas = new Map<string, { sesion: Sesion; ultimaActividad: number }>();

  constructor(reloj: Reloj, inactividadMs: number) {
    this.#reloj = reloj;
    this.#inactividadMs = inactividadMs;
  }

  get cantidad(): number {
    return this.#abiertas.size;
  }

  /** Abre una sesión y devuelve su identificador: 256 bits al azar, que viajan en la cookie. */
  abrir(sesion: Sesion): string {
    const identificador = randomBytes(32).toString('base64url');
    this.#abiertas.set(identificador, { sesion, ultimaActividad: this.#reloj.ahora().getTime() });
    return identificador;
  }

  #vigente(identificador: string | undefined) {
    if (!identificador) return undefined;
    const abierta = this.#abiertas.get(identificador);
    if (!abierta) return undefined;
    if (this.#reloj.ahora().getTime() - abierta.ultimaActividad >= this.#inactividadMs) {
      this.cerrar(identificador);
      return undefined;
    }
    return abierta;
  }

  /** La sesión, si sigue vigente. Cuenta como actividad: renueva el plazo (P-0027). */
  usar(identificador: string | undefined): Sesion | undefined {
    const abierta = this.#vigente(identificador);
    if (abierta) abierta.ultimaActividad = this.#reloj.ahora().getTime();
    return abierta?.sesion;
  }

  /** Milisegundos que le quedan a la sesión, sin renovarla; `undefined` si ya no existe. */
  restante(identificador: string | undefined): number | undefined {
    const abierta = this.#vigente(identificador);
    return abierta && abierta.ultimaActividad + this.#inactividadMs - this.#reloj.ahora().getTime();
  }

  /** Cierra la sesión y borra sus claves. */
  cerrar(identificador: string | undefined): void {
    if (!identificador) return;
    const abierta = this.#abiertas.get(identificador);
    if (!abierta) return;
    borrarClaves(abierta.sesion);
    this.#abiertas.delete(identificador);
  }

  /** Elimina las sesiones vencidas. */
  purgar(): void {
    const ahora = this.#reloj.ahora().getTime();
    for (const [identificador, abierta] of this.#abiertas) {
      if (ahora - abierta.ultimaActividad >= this.#inactividadMs) this.cerrar(identificador);
    }
  }
}
