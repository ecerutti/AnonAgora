// Tablas del esquema de la aplicación destino. La aplicación no conoce ninguna tabla del
// emisor. El registro del ciudadano y el del cupo (P-0030) llegan con sus flujos.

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

export interface TablasAplicacion {
  propuestas: TablaPropuestas;
  vinculos: TablaVinculos;
  apoyos: TablaApoyos;
}

