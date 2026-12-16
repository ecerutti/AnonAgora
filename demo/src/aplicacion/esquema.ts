// Tablas del esquema de la aplicación destino. La aplicación no conoce ninguna tabla del
// emisor.

export const ESQUEMA_APLICACION = 'participacion';

/** Propuesta (P-0018): sin ninguna referencia a su autor. */
export interface TablaPropuestas {
  id: string;
  titulo: string;
  cuerpo: string;
  fecha_publicacion: Date;
  /** Causal del retiro (P-0023), o null si la propuesta no fue retirada. */
  retirada_por: string | null;
}

/** Vínculo declarado por `origen` hacia `destino` (`vinculacion_de_propuestas.md`). */
export interface TablaVinculos {
  origen: string;
  destino: string;
}

/** Apoyo (P-0029): `{etiqueta, propuesta_id, hora}` y ningún otro campo. */
export interface TablaApoyos {
  etiqueta: Buffer;
  propuesta_id: string;
  hora: Date;
}

/**
 * Consumo del cupo de propuestas (P-0030, Decisión 1): `{etiqueta, día}` y ningún otro campo.
 * La etiqueta se calcula con la clave de cupo del ciudadano sobre el día y la posición de la
 * publicación, no sobre la propuesta: sin la clave no se sabe de quién es, y ni con la clave
 * se sabe qué propuesta publicó.
 */
export interface TablaCupo {
  etiqueta: Buffer;
  /** Día de la publicación en la zona horaria del despliegue, `AAAA-MM-DD`. */
  dia: string;
}

/**
 * Reserva de un pseudónimo (P-0025) o registro pendiente de un ciudadano (P-0026). La fila
 * toma el pseudónimo, en su forma normalizada, hasta que vence. Es una reserva mientras
 * `anon_id` es nulo; la entrega del emisor la convierte en registro pendiente. El
 * identificador del flujo de emisión solo se guarda acá, nunca en el registro del ciudadano.
 */
export interface TablaReservas {
  pseudonimo_normalizado: string;
  /** El pseudónimo como lo ve el ciudadano. */
  pseudonimo: string;
  id_flujo: string;
  /** Fin de la reserva o del plazo del registro pendiente. */
  vence: Date;
  anon_id: Buffer | null;
  /** SHA-256 del ticket de un solo uso; nulo en una reserva y cuando el ticket ya se canjeó. */
  ticket: Buffer | null;
}

/**
 * Registro del ciudadano (P-0029, P-0030, P-0031): sin fecha de alta ni ninguna otra marca de
 * tiempo. Solo lo escriben el alta, los hitos del onboarding, una nueva aceptación de los
 * términos y el re-hasheo. Ninguna transacción de propuestas, vínculos, apoyos o cupo lo
 * escribe ni lo bloquea.
 */
export interface TablaCiudadanos {
  pseudonimo_normalizado: string;
  pseudonimo: string;
  anon_id: Buffer;
  /** Primeros 32 bytes del Argon2id de la frase (P-0029). */
  verificador: Buffer;
  salt: Buffer;
  argon2_memoria_kib: number;
  argon2_iteraciones: number;
  argon2_paralelismo: number;
  /** Clave del ciudadano cifrada con la clave de envoltura (P-0030). */
  clave_envuelta: Buffer;
  tutorial_completado: boolean;
  /** Versión de los términos y condiciones que aceptó, o null si todavía no aceptó ninguna. */
  tc_version_aceptada: string | null;
}

export interface TablasAplicacion {
  propuestas: TablaPropuestas;
  vinculos: TablaVinculos;
  apoyos: TablaApoyos;
  cupo: TablaCupo;
  reservas: TablaReservas;
  ciudadanos: TablaCiudadanos;
}

