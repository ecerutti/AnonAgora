// Fechas que ve el ciudadano, siempre en la hora de la Argentina.
const ZONA = 'America/Argentina/Buenos_Aires';

const LARGA = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: ZONA });
const ISO = new Intl.DateTimeFormat('en-CA', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: ZONA });

/** "6 de diciembre de 2026". */
export const fechaLarga = (momento: Date): string => LARGA.format(momento);
/** "2026-12-06", para el atributo datetime de <time>. */
export const fechaISO = (momento: Date): string => ISO.format(momento);

/** Un día `AAAA-MM-DD` del calendario, como "16 de diciembre de 2027". */
export const fechaLargaDeDia = (dia: string): string => LARGA.format(new Date(`${dia}T15:00:00Z`));
