// Estructura común de toda pantalla (guía visual, "Estructura de pantalla"): enlace para
// saltar al contenido, avisos, barra superior, contenido y pie.
import type { Child } from 'hono/jsx';

export const HOJA_COMUN = '/estaticos/comun/estilos/comun.css';

// El build define la versión de los estáticos (build.mjs); en los tests no existe.
declare const VERSION_DE_ESTATICOS: string | undefined;
const VERSION = typeof VERSION_DE_ESTATICOS === 'string' ? VERSION_DE_ESTATICOS : 'desarrollo';
/** Dirección de un archivo estático con la versión del despliegue. */
export const conVersion = (ruta: string) => `${ruta}?v=${VERSION}`;

export interface PropsDocumento {
  titulo: string;
  descripcion?: string;
  /** Ícono de la pestaña: el cuadrado del acento del servicio. */
  icono: string;
  /** Hojas de estilo propias del servicio, después de la común. */
  hojas: string[];
  /** Módulos de JavaScript de la página (solo los que la página necesita). */
  scripts?: string[];
  /** Símbolos SVG que la página usa con <use>; se definen una sola vez por página. */
  simbolos?: Child;
  avisos: Child;
  barra: Child;
  pie: Child;
  children?: Child;
}

export function Documento(props: PropsDocumento) {
  return (
    <html lang="es-AR">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="referrer" content="no-referrer" />
        <title>{props.titulo}</title>
        {props.descripcion ? <meta name="description" content={props.descripcion} /> : null}
        <link rel="icon" type="image/svg+xml" href={conVersion(props.icono)} />
        <link rel="stylesheet" href={conVersion(HOJA_COMUN)} />
        {props.hojas.map((hoja) => (
          <link rel="stylesheet" href={conVersion(hoja)} />
        ))}
        {(props.scripts ?? []).map((script) => (
          <script type="module" src={conVersion(script)}></script>
        ))}
      </head>
      <body>
        {props.simbolos ?? null}
        <a class="saltar" href="#contenido">
          Saltar al contenido
        </a>
        {props.avisos}
        {props.barra}
        <main id="contenido" class="principal">
          {props.children}
        </main>
        {props.pie}
      </body>
    </html>
  );
}

/** Convierte una página en el texto HTML que se envía, con su declaración de tipo. */
export function html(nodo: Child): string {
  return '<!DOCTYPE html>' + String(nodo);
}
