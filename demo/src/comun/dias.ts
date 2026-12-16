// Días del calendario en la zona horaria del despliegue. El emisor trabaja con días, nunca
// con horas (P-0015, P-0031), y la aplicación registra el cupo por día (P-0030).

const formatos = new Map<string, Intl.DateTimeFormat>();

/** El día de `momento` en la zona horaria, como `AAAA-MM-DD`. */
export function diaEn(zonaHoraria: string, momento: Date): string {
  let formato = formatos.get(zonaHoraria);
  if (!formato) {
    formato = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: zonaHoraria });
    formatos.set(zonaHoraria, formato);
  }
  return formato.format(momento);
}

const aUtc = (dia: string) => Date.parse(`${dia}T00:00:00Z`);

/** Días completos que van de `desde` a `hasta` (negativo si `hasta` es anterior). */
export function diasEntre(desde: string, hasta: string): number {
  return Math.round((aUtc(hasta) - aUtc(desde)) / 86_400_000);
}

/** El mismo día `meses` más tarde; si ese mes es más corto, su último día. */
export function sumarMeses(dia: string, meses: number): string {
  const [anio, mes, numero] = dia.split('-').map(Number) as [number, number, number];
  const destino = new Date(Date.UTC(anio, mes - 1 + meses, 1));
  const ultimo = new Date(Date.UTC(destino.getUTCFullYear(), destino.getUTCMonth() + 1, 0)).getUTCDate();
  destino.setUTCDate(Math.min(numero, ultimo));
  return destino.toISOString().slice(0, 10);
}

/** El día que está `dias` días después de `dia` (antes, si es negativo). */
export function sumarDias(dia: string, dias: number): string {
  return new Date(aUtc(dia) + dias * 86_400_000).toISOString().slice(0, 10);
}
