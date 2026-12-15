// Puerto del protocolo de emisión (DI-0006, Decisión 1): HTTPS con TLS 1.3 que exige el
// certificado del otro componente. Es un puerto aparte del público, que el proxy inverso
// no publica: las operaciones del protocolo no existen fuera de él.
import { serve, type HttpBindings, type ServerType } from '@hono/node-server';
import { Hono } from 'hono';
import { createServer } from 'node:https';
import type { AddressInfo } from 'node:net';
import type { TLSSocket } from 'node:tls';
import type { Reloj } from '../reloj';
import { esAceptado, type MaterialDelCanal } from './material';
import { FlujoInconsistente, PedidoInvalido } from './pedidos';

export type AppDelCanal = Hono<{ Bindings: HttpBindings }>;

/** Comprobación del canal de punta a punta, sin invocar ninguna operación del protocolo. */
export const RUTA_DE_COMPROBACION = '/canal';

export interface OpcionesDeLaAppDelCanal {
  material: MaterialDelCanal;
  /** Recibe los errores de las operaciones, sin datos del pedido. */
  alFallar?: (error: unknown) => void;
}

/**
 * Aplicación del puerto del protocolo. Antes de cualquier operación comprueba que el
 * certificado presentado sea exactamente uno de los aceptados: la capa TLS ya rechazó a
 * quien no presentó uno que encadene con ellos, y esta comparación fija el certificado.
 * Cada servicio agrega acá las operaciones que atiende.
 */
export function crearAppDelCanal(opciones: OpcionesDeLaAppDelCanal): AppDelCanal {
  const app: AppDelCanal = new Hono();

  app.use(async (c, next) => {
    const conexion = c.env.incoming.socket as TLSSocket;
    const presentado = conexion.authorized ? conexion.getPeerX509Certificate() : undefined;
    if (!esAceptado(opciones.material, presentado?.raw)) {
      return c.json({ error: 'certificado_no_aceptado' }, 403);
    }
    c.header('Cache-Control', 'no-store');
    await next();
  });

  app.get(RUTA_DE_COMPROBACION, (c) => c.json({ canal: 'ok' }));

  app.notFound((c) => c.json({ error: 'operacion_desconocida' }, 404));
  app.onError((error, c) => {
    if (error instanceof PedidoInvalido) return c.json({ error: 'pedido_invalido' }, 400);
    if (error instanceof FlujoInconsistente) return c.json({ error: 'flujo_inconsistente' }, 409);
    opciones.alFallar?.(error);
    return c.json({ error: 'error_interno' }, 500);
  });

  return app;
}

/**
 * Limita un aviso a uno por minuto. Otros contenedores de la red interna pueden conectarse al
 * puerto del protocolo: cada conexión rechazada no debe sumar una línea al registro.
 */
export function aLoSumoUnaVezPorMinuto(reloj: Reloj, aviso: () => void): () => void {
  let ultimoMinuto = -1;
  return () => {
    const minuto = Math.floor(reloj.ahora().getTime() / 60_000);
    if (minuto === ultimoMinuto) return;
    ultimoMinuto = minuto;
    aviso();
  };
}

export interface OpcionesDelPuertoDelProtocolo {
  app: AppDelCanal;
  material: MaterialDelCanal;
  puerto: number;
  /** Recibe cada conexión que la capa TLS rechaza (sin certificado, o con uno ajeno). */
  alRechazarConexion?: () => void;
}

export function atenderElProtocolo(
  opciones: OpcionesDelPuertoDelProtocolo,
  alEscuchar?: (info: AddressInfo) => void,
): ServerType {
  const servidor = serve(
    {
      fetch: opciones.app.fetch,
      port: opciones.puerto,
      createServer,
      serverOptions: {
        key: opciones.material.clavePrivada,
        cert: opciones.material.certificado,
        // Los certificados aceptados son los únicos anclajes de confianza.
        ca: opciones.material.aceptados,
        requestCert: true,
        rejectUnauthorized: true,
        minVersion: 'TLSv1.3',
      },
    },
    alEscuchar,
  );
  servidor.on('tlsClientError', () => opciones.alRechazarConexion?.());
  return servidor;
}
