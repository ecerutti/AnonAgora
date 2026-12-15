// Valores de los parámetros de los textos del registro en el emisor
// (`design/aplicaciones/participacion_ciudadana/textos_para_el_ciudadano.md`, "Parámetros").

const cantidad = (numero: number, singular: string, plural: string) => `${numero} ${numero === 1 ? singular : plural}`;

export interface TextosDelEmisor {
  verificadores: string;
  /** "6 meses". */
  cooldown: string;
  /** "30 minutos". */
  plazoRegistroPendiente: string;
  /** "60 minutos". */
  vencimientoEmisionPendiente: string;
}

export function textosDelEmisor(valores: {
  coolDownMeses: number;
  plazoRegistroPendienteMinutos: number;
  vigenciaEmisionPendienteMinutos: number;
}): TextosDelEmisor {
  return {
    verificadores: 'ARCA o ANSES, a través de AUTENTICAR (en la demo, simulados)',
    cooldown: cantidad(valores.coolDownMeses, 'mes', 'meses'),
    plazoRegistroPendiente: cantidad(valores.plazoRegistroPendienteMinutos, 'minuto', 'minutos'),
    vencimientoEmisionPendiente: cantidad(valores.vigenciaEmisionPendienteMinutos, 'minuto', 'minutos'),
  };
}

const LARGA = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
/** "10 de junio de 2027", a partir de un día `AAAA-MM-DD`. */
export const diaLargo = (dia: string): string => LARGA.format(new Date(`${dia}T00:00:00Z`));
