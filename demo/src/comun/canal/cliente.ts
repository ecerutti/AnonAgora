// Cliente del canal del protocolo de emisión (DI-0006): llama al otro componente por HTTPS
// con TLS 1.3, presenta el certificado propio y acepta del otro extremo solo un certificado
// de la lista, con el nombre esperado. Reintenta con pausas crecientes (P-0022, P-0025).
import { Agent, request } from 'node:https';
import { setTimeout as esperar } from 'node:timers/promises';
import { checkServerIdentity, type PeerCertificate } from 'node:tls';
import { esAceptado, type MaterialDelCanal } from './material';
import { RUTA_DE_COMPROBACION } from './servidor';

export interface PoliticaDeReintentos {
  /** Pausa antes de cada reintento. */
  pausasMs: readonly number[];
  /** Si es verdadero, al agotarse las pausas se sigue reintentando con la última. */
  repetirUltima?: boolean;
  /** Plazo total, contando el primer intento. */
  plazoTotalMs: number;
  /** Tiempo máximo de cada intento. */
  tiempoPorIntentoMs: number;
}

/** Valores por defecto de P-0022 (Decisión 1): 3 reintentos, 500 ms / 1 s / 2 s, 10 s en total. */
export const REINTENTOS_POR_DEFECTO: PoliticaDeReintentos = {
  pausasMs: [500, 1000, 2000],
  plazoTotalMs: 10_000,
  tiempoPorIntentoMs: 3000,
};

/** El otro componente respondió con un error que reintentar no resuelve. */
export class RechazoDelCanal extends Error {
  constructor(readonly estado: number) {
    super(`El otro componente respondió ${estado}`);
    this.name = 'RechazoDelCanal';
  }
}

/** No se obtuvo respuesta del otro componente dentro del plazo. */
export class CanalNoDisponible extends Error {
  constructor(opciones?: ErrorOptions) {
    super('El otro componente no respondió por el canal del protocolo', opciones);
    this.name = 'CanalNoDisponible';
  }
}

export interface OpcionesDelClienteDelCanal {
  material: MaterialDelCanal;
  /** Dirección interna del otro componente, por ejemplo `https://aplicacion:3443`. */
  url: string;
  /** Nombre que debe llevar el certificado del otro componente. */
  nombreEsperado: string;
  reintentos?: PoliticaDeReintentos;
}

export interface ClienteDelCanal {
  /** Invoca una operación del protocolo y devuelve su respuesta. */
  invocar<Respuesta>(ruta: string, cuerpo: unknown, reintentos?: PoliticaDeReintentos): Promise<Respuesta>;
  /** Comprueba el canal de punta a punta, sin invocar ninguna operación. No reintenta. */
  comprobar(): Promise<void>;
  cerrar(): void;
}

const MAXIMO_DE_RESPUESTA = 64 * 1024;

export function crearClienteDelCanal(opciones: OpcionesDelClienteDelCanal): ClienteDelCanal {
  const base = new URL(opciones.url);
  if (base.protocol !== 'https:') {
    throw new Error('La dirección interna del otro componente debe empezar con https://');
  }
  const { material, nombreEsperado } = opciones;
  const agente = new Agent({
    key: material.clavePrivada,
    cert: material.certificado,
    ca: material.aceptados,
    minVersion: 'TLSv1.3',
    // El nombre que se verifica es el del certificado, no el de la red (DI-0006).
    servername: nombreEsperado,
    checkServerIdentity: (_nombre: string, certificado: PeerCertificate) =>
      checkServerIdentity(nombreEsperado, certificado) ??
      (esAceptado(material, certificado.raw) ? undefined : new Error('Certificado no aceptado')),
  });

  function intentar(metodo: 'GET' | 'POST', ruta: string, cuerpo: unknown, tiempoMs: number) {
    return new Promise<{ estado: number; texto: string }>((resolver, rechazar) => {
      const datos = cuerpo === undefined ? undefined : Buffer.from(JSON.stringify(cuerpo), 'utf8');
      const pedido = request(
        new URL(ruta, base),
        {
          method: metodo,
          agent: agente,
          timeout: tiempoMs,
          headers: datos
            ? { 'Content-Type': 'application/json', 'Content-Length': datos.length, Accept: 'application/json' }
            : { Accept: 'application/json' },
        },
        (respuesta) => {
          const partes: Buffer[] = [];
          let largo = 0;
          respuesta.on('data', (parte: Buffer) => {
            largo += parte.length;
            if (largo > MAXIMO_DE_RESPUESTA) pedido.destroy(new Error('Respuesta demasiado larga'));
            else partes.push(parte);
          });
          respuesta.on('end', () =>
            resolver({ estado: respuesta.statusCode ?? 0, texto: Buffer.concat(partes).toString('utf8') }),
          );
          respuesta.on('error', rechazar);
        },
      );
      pedido.on('timeout', () => pedido.destroy(new Error('Tiempo agotado')));
      pedido.on('error', rechazar);
      pedido.end(datos);
    });
  }

  function interpretar<Respuesta>(resultado: { estado: number; texto: string }): Respuesta {
    if (resultado.estado < 200 || resultado.estado >= 300) throw new RechazoDelCanal(resultado.estado);
    return JSON.parse(resultado.texto) as Respuesta;
  }

  return {
    async invocar<Respuesta>(ruta: string, cuerpo: unknown, reintentos?: PoliticaDeReintentos) {
      const politica = reintentos ?? opciones.reintentos ?? REINTENTOS_POR_DEFECTO;
      const limite = Date.now() + politica.plazoTotalMs;
      let ultimoError: unknown;
      for (let intento = 0; ; intento++) {
        const restante = limite - Date.now();
        if (restante <= 0) break;
        try {
          const resultado = await intentar('POST', ruta, cuerpo, Math.min(politica.tiempoPorIntentoMs, restante));
          // Un 5xx puede ser transitorio; cualquier otro rechazo es definitivo.
          if (resultado.estado < 500) return interpretar<Respuesta>(resultado);
          ultimoError = new RechazoDelCanal(resultado.estado);
        } catch (error) {
          if (error instanceof RechazoDelCanal) throw error;
          ultimoError = error;
        }
        const pausa = politica.pausasMs[intento] ?? (politica.repetirUltima ? politica.pausasMs.at(-1) : undefined);
        if (pausa === undefined || Date.now() + pausa >= limite) break;
        await esperar(pausa);
      }
      throw new CanalNoDisponible({ cause: ultimoError });
    },

    async comprobar() {
      interpretar(await intentar('GET', RUTA_DE_COMPROBACION, undefined, REINTENTOS_POR_DEFECTO.tiempoPorIntentoMs));
    },

    cerrar() {
      agente.destroy();
    },
  };
}
