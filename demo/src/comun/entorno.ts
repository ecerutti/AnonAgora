// Lectura de la configuración que llega por variables de entorno (DI-0002).
// Cada servicio recibe solo las variables que usa.

export function requerida(nombre: string): string {
  const valor = process.env[nombre];
  if (valor === undefined || valor === '') {
    throw new Error(`Falta la variable de entorno ${nombre}`);
  }
  return valor;
}

export function opcional(nombre: string, porDefecto: string): string {
  const valor = process.env[nombre];
  return valor === undefined || valor === '' ? porDefecto : valor;
}

export function entero(nombre: string, porDefecto: number): number {
  const texto = opcional(nombre, String(porDefecto));
  const valor = Number(texto);
  if (!Number.isInteger(valor)) {
    throw new Error(`La variable de entorno ${nombre} debe ser un número entero`);
  }
  return valor;
}

export function booleano(nombre: string, porDefecto: boolean): boolean {
  const texto = opcional(nombre, porDefecto ? 'si' : 'no').toLowerCase();
  if (['si', 'sí', 'true', '1'].includes(texto)) return true;
  if (['no', 'false', '0'].includes(texto)) return false;
  throw new Error(`La variable de entorno ${nombre} debe ser "si" o "no"`);
}

export function enteroPositivo(nombre: string, porDefecto: number): number {
  const valor = entero(nombre, porDefecto);
  if (valor < 1) {
    throw new Error(`La variable de entorno ${nombre} debe ser un número entero mayor que cero`);
  }
  return valor;
}

/** Zona horaria del despliegue, por nombre de la base de datos IANA. */
export function zonaHoraria(nombre: string, porDefecto: string): string {
  const valor = opcional(nombre, porDefecto);
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: valor });
  } catch {
    throw new Error(`La variable de entorno ${nombre} debe ser una zona horaria, como America/Argentina/Buenos_Aires`);
  }
  return valor;
}
