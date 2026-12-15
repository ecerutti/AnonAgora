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
 * `destinosDeFormularios` son los otros orígenes a los que una página puede enviar un
 * formulario: el emisor envía a la aplicación destino el ticket del registro (P-0026).
 */
export function encabezadosDeSeguridad(destinosDeFormularios: readonly string[] = []): MiddlewareHandler {
  return secureHeaders({
    contentSecurityPolicy: {
      defaultSrc: ["'self'"],
      baseUri: ["'none'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      formAction: ["'self'", ...destinosDeFormularios],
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

const SIN_EFECTOS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Rechaza los pedidos que cambian algo si no salen de una página del propio servicio. Las
 * cookies de sesión son de cada host, pero el navegador también las envía en los pedidos que
 * origina otro sitio del mismo dominio: este control los corta. Se apoya en lo que declara el
 * navegador: `Sec-Fetch-Site`, o el encabezado `Origin` en los navegadores que no lo envían.
 * `exceptuadas` son las rutas que reciben pedidos de otro origen por diseño.
 */
export function soloDesdeElPropioSitio(exceptuadas: readonly string[] = []): MiddlewareHandler {
  return async (c, next) => {
    if (SIN_EFECTOS.has(c.req.method) || exceptuadas.includes(c.req.path)) return next();
    const sitio = c.req.header('Sec-Fetch-Site');
    const origen = c.req.header('Origin');
    const propio =
      sitio !== undefined
        ? sitio === 'same-origin'
        : origen !== undefined && URL.canParse(origen) && new URL(origen).host === c.req.header('Host');
    if (!propio) return c.text('Pedido rechazado: no proviene de este sitio.', 403);
    return next();
  };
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
