// Piezas HTTP comunes a los dos servicios.
import { serveStatic } from '@hono/node-server/serve-static';
import type { MiddlewareHandler } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Encabezados de seguridad. Todo se sirve desde el propio servidor (DI-0004): la política
 * de contenido no admite ningún origen externo, y ningún pedido lleva la página de origen.
 * Los atributos `style` se admiten porque la barra de relevancia toma su largo de uno.
 */
export function encabezadosDeSeguridad(): MiddlewareHandler {
  return secureHeaders({
    contentSecurityPolicy: {
      defaultSrc: ["'self'"],
      baseUri: ["'none'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      formAction: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'"],
      styleSrcAttr: ["'unsafe-inline'"],
      fontSrc: ["'self'"],
      imgSrc: ["'self'"],
    },
    referrerPolicy: 'no-referrer',
    crossOriginResourcePolicy: 'same-origin',
  });
}

/** Directorio de dist/ desde el que corre el servicio compilado. */
export const DIRECTORIO_DIST = dirname(fileURLToPath(import.meta.url));

/** Sirve los archivos de dist/estaticos/<carpeta>/ en /estaticos/<carpeta>/. */
export function estaticos(): MiddlewareHandler {
  return serveStatic({
    root: DIRECTORIO_DIST,
    onFound: (_ruta, c) => {
      c.header('Cache-Control', 'public, max-age=86400');
    },
  });
}
