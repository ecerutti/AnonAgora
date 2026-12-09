// Carga de los datos iniciales (DI-0003). Usa las mismas operaciones que el uso real, con un
// reloj manual que fecha cada acción en el pasado. Cada apoyo lo da un apoyante ficticio
// efímero: una clave de apoyos al azar que se usa una sola vez y se descarta.
import { randomBytes } from 'node:crypto';
import type { Kysely } from 'kysely';
import { MS_POR_DIA, MS_POR_HORA, RelojManual, type Reloj } from '../../comun/reloj';
import { apoyar, cantidadDePropuestas, publicar, retirar } from '../datos/propuestas';
import type { LimitesDePropuesta, ParametrosDelRanking } from '../dominio/parametros';
import type { TablasAplicacion } from '../esquema';
import { PROPUESTAS_DE_LA_SEMILLA, type PropuestaDeLaSemilla } from './composicion';
import { TEXTOS_DE_LA_SEMILLA } from './textos';

export interface ResultadoDeLaSiembra {
  sembrada: boolean;
  propuestas: number;
  apoyos: number;
}

/** Genera números al azar en [0, 1). Se inyecta para que los tests sean reproducibles. */
export type Aleatorio = () => number;

/**
 * Horas de los apoyos de una propuesta (`datos_iniciales.md`, "Distribución de los apoyos"):
 * el del autor a la hora de publicación; los de fuera de la ventana de tendencia, con un perfil
 * decreciente desde la publicación; los de la ventana, al azar dentro de ella.
 */
export function horasDeLosApoyos(
  s: PropuestaDeLaSemilla,
  carga: Date,
  ventanaHoras: number,
  aleatorio: Aleatorio,
): Date[] {
  const publicacion = carga.getTime() - s.edadDias * MS_POR_DIA;
  const inicioVentana = carga.getTime() - ventanaHoras * MS_POR_HORA;
  // Una hora de margen: al truncar la hora del apoyo (P-0029), sigue dentro de la ventana.
  const desdeEnVentana = Math.max(publicacion, inicioVentana + MS_POR_HORA);
  // Los apoyos de una propuesta que se retira caen antes del retiro.
  const hastaFuera = s.retiro ? carga.getTime() - s.retiro.edadDias * MS_POR_DIA : inicioVentana;
  const horas: number[] = [];

  let fuera = s.apoyos - s.enVentana;
  let dentro = s.enVentana;
  if (!s.sinApoyoDelAutor && s.apoyos > 0) {
    horas.push(publicacion);
    if (publicacion >= inicioVentana) dentro--;
    else fuera--;
  }
  for (let i = 0; i < fuera; i++) {
    horas.push(publicacion + (hastaFuera - publicacion) * Math.pow(aleatorio(), 3));
  }
  for (let i = 0; i < dentro; i++) {
    horas.push(desdeEnVentana + (carga.getTime() - desdeEnVentana) * aleatorio());
  }
  return horas.sort((a, b) => a - b).map((ms) => new Date(ms));
}

export async function sembrar(
  base: Kysely<TablasAplicacion>,
  relojReal: Reloj,
  limites: LimitesDePropuesta,
  parametros: ParametrosDelRanking,
  aleatorio: Aleatorio = Math.random,
): Promise<ResultadoDeLaSiembra> {
  // Solo sobre una base sin propuestas (DI-0003, Decisión 3).
  if ((await cantidadDePropuestas(base)) > 0) return { sembrada: false, propuestas: 0, apoyos: 0 };

  const carga = relojReal.ahora();
  const reloj = new RelojManual(carga);
  const porRef = new Map(PROPUESTAS_DE_LA_SEMILLA.map((s) => [s.ref, s]));
  const id = (ref: string) => porRef.get(ref)!.id;

  // Acciones en orden cronológico: publicaciones, apoyos y el retiro de S17.
  type Accion = { momento: number; hacer: () => Promise<void> };
  const acciones: Accion[] = [];
  let apoyos = 0;

  for (const s of PROPUESTAS_DE_LA_SEMILLA) {
    const texto = TEXTOS_DE_LA_SEMILLA[s.ref];
    if (!texto) throw new Error(`Falta el texto de ${s.ref}`);
    const publicacion = carga.getTime() - s.edadDias * MS_POR_DIA;
    acciones.push({
      momento: publicacion,
      hacer: () => publicar(base, reloj, limites, { id: s.id, ...texto, vinculos: s.vinculos.map(id) }),
    });
    for (const hora of horasDeLosApoyos(s, carga, parametros.ventanaTendenciaHoras, aleatorio)) {
      apoyos++;
      acciones.push({
        momento: hora.getTime(),
        hacer: () =>
          base.transaction().execute((t) => apoyar(t, reloj, randomBytes(32), s.id)),
      });
    }
    if (s.retiro) {
      const retiro = s.retiro;
      acciones.push({
        momento: carga.getTime() - retiro.edadDias * MS_POR_DIA,
        hacer: async () => {
          await retirar(base, reloj, s.id, retiro.causal);
          apoyos -= s.apoyos;
        },
      });
    }
  }

  // A igual momento, la publicación va antes que sus apoyos (el orden de inserción lo respeta).
  acciones.sort((a, b) => a.momento - b.momento);
  for (const accion of acciones) {
    reloj.fijar(new Date(accion.momento));
    await accion.hacer();
  }
  return { sembrada: true, propuestas: PROPUESTAS_DE_LA_SEMILLA.length, apoyos };
}
