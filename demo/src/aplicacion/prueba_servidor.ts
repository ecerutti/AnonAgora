// Ayuda para probar el servidor de la aplicación: lo arma con un reloj manual, credenciales
// livianas, un emisor en memoria y un revisor de lenguaje falso, y ofrece un navegador mínimo.
import type { Hono } from 'hono';
import type { Kysely } from 'kysely';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { OPERACIONES } from '../comun/canal/protocolo';
import { RelojManual } from '../comun/reloj';
import type { Entorno } from './cuenta';
import { Credenciales } from './dominio/credencial';
import { entregar, reservar } from './dominio/reservas';
import type { Revisor } from './dominio/revisor';
import { Sesiones } from './dominio/sesiones';
import type { TablasAplicacion } from './esquema';
import { crearRegistroAplicacion } from './registro';
import { crearServidorAplicacion } from './servidor';

export const MINUTO = 60_000;
export const INICIO = new Date('2026-12-10T15:00:00Z');
export const HASH = 'aa22c4566651186e83a1bce4f54b76cdf844ce8d766cd38eb81893e0cab9ead3';
export const OTRO_HASH = '8c823a8bb07954d9e75110f144f1dac8071e0478dfa8132954cfd434934b7210';
export const EMISOR = 'https://emisor.example';

/** Revisor falso: aprueba todo, salvo lo que diga `revisar`. Guarda los textos que recibió. */
export function revisorDePrueba(revisar?: Revisor['revisar']) {
  const recibidos: { titulo: string; cuerpo: string }[] = [];
  const revisor: Revisor = {
    async revisar(propuesta) {
      recibidos.push(propuesta);
      return revisar ? revisar(propuesta) : { resultado: 'aprobada' };
    },
  };
  return { revisor, recibidos };
}

export function armarAplicacion(
  base: Kysely<TablasAplicacion>,
  opciones: { tcVersion?: string; revisor?: Revisor; cupoAnual?: number } = {},
) {
  const reloj = new RelojManual(INICIO);
  const directorio = mkdtempSync(join(tmpdir(), 'aplicacion-'));
  /** Identificadores de flujo que la aplicación le confirmó al emisor. */
  const confirmaciones: string[] = [];
  const sesiones = new Sesiones(reloj, 60 * MINUTO);
  const app = crearServidorAplicacion({
    base,
    reloj,
    registro: crearRegistroAplicacion(directorio, 7, reloj),
    urlEmisor: EMISOR,
    debug: false,
    sesiones,
    credenciales: new Credenciales({ memoriaKib: 8 * 1024, iteraciones: 1, paralelismo: 1 }, 2),
    emisor: {
      invocar: async <Respuesta>(ruta: string, cuerpo: unknown) => {
        if (ruta === OPERACIONES.confirmar) confirmaciones.push((cuerpo as { id_flujo: string }).id_flujo);
        return { resultado: 'ok' } as Respuesta;
      },
    },
    reintentosDeConfirmacion: { pausasMs: [10], repetirUltima: false, plazoTotalMs: 100, tiempoPorIntentoMs: 100 },
    minimosDeLaFrase: { palabras: 4, caracteres: 20 },
    tcVersion: opciones.tcVersion ?? '1',
    notificacionDeActividadMs: 5 * MINUTO,
    revisor: opciones.revisor ?? revisorDePrueba().revisor,
    cupoAnual: opciones.cupoAnual ?? 2,
    zonaHoraria: 'America/Argentina/Buenos_Aires',
  });
  const mas = (minutos: number) => reloj.fijar(new Date(reloj.ahora().getTime() + minutos * MINUTO));
  /** Todo lo que la aplicación escribió en sus registros. */
  const registrado = () => readdirSync(directorio).map((archivo) => readFileSync(join(directorio, archivo), 'utf8')).join('\n');
  return { app, reloj, sesiones, confirmaciones, mas, registrado };
}

/** Lo que hace el emisor antes del onboarding: reserva y entrega. Devuelve el ticket. */
export async function emitir(base: Kysely<TablasAplicacion>, pseudonimo: string, ahora: Date) {
  const idFlujo = randomBytes(16).toString('hex');
  const anonId = randomBytes(32);
  await reservar(base, { idFlujo, pseudonimo, ahora, duracionMs: 10 * MINUTO });
  const entrega = await entregar(base, { idFlujo, pseudonimo, anonId: anonId.toString('hex'), ahora, plazoMs: 30 * MINUTO });
  if (entrega.resultado !== 'entregado') throw new Error('se esperaba la entrega');
  return { idFlujo, anonId, ticket: entrega.ticket };
}

export interface Pantalla {
  estado: number;
  ruta: string;
  texto: string;
  encabezados: Headers;
}

/** Un navegador mínimo: conserva la cookie y sigue las redirecciones. */
export function navegador(app: Hono<Entorno>) {
  let cookie = '';
  const pedir = async (
    ruta: string,
    cuerpo?: Record<string, string>,
    opciones: { sitio?: string } = {},
  ): Promise<Pantalla> => {
    const respuesta = await app.request(ruta, {
      method: cuerpo ? 'POST' : 'GET',
      headers: {
        Host: 'aplicacion.example',
        ...(cookie ? { Cookie: cookie } : {}),
        ...(cuerpo
          ? { 'Sec-Fetch-Site': opciones.sitio ?? 'same-origin', 'Content-Type': 'application/x-www-form-urlencoded' }
          : {}),
      },
      ...(cuerpo ? { body: new URLSearchParams(cuerpo).toString() } : {}),
    });
    const nueva = respuesta.headers.get('Set-Cookie');
    if (nueva) cookie = nueva.includes('Max-Age=0') ? '' : nueva.split(';')[0]!;
    const destino = respuesta.headers.get('Location');
    if (destino) return pedir(destino);
    return { estado: respuesta.status, ruta, texto: await respuesta.text(), encabezados: respuesta.headers };
  };
  return { pedir, cookie: () => cookie, olvidarCookie: () => (cookie = '') };
}
