// Plantilla de las pantallas de la aplicación: base común con el acento azul tinta, aviso
// de contenido ficticio (DI-0003) y navegación. La barra nunca muestra el pseudónimo (P-0028).
import type { Child } from 'hono/jsx';
import { Avisos } from '../../comun/vistas/Avisos';
import { BarraSuperior } from '../../comun/vistas/BarraSuperior';
import { Documento } from '../../comun/vistas/Documento';
import { Pie } from '../../comun/vistas/Pie';
import { SimbolosDeSenales } from './Iconos';

export const HOJA_APLICACION = '/estaticos/aplicacion/estilos/aplicacion.css';
export const SOBRE_LA_DEMOSTRACION = '/terminos#sobre-esta-demostracion';
const DESCRIPCION =
  'Propuestas ciudadanas no vinculantes, publicadas sin autor y apoyadas con una identidad anónima verificada.';

export type Seccion = 'propuestas' | 'nueva' | 'identidad' | 'ingresar' | null;

export interface ContextoDeVista {
  debug: boolean;
  /** Dirección pública del emisor, donde empieza el registro (F-CI-01). */
  urlEmisor: string;
  /** Hay una sesión iniciada, con el onboarding completo. */
  sesion: boolean;
  /** Hay una sesión con el tutorial o los términos pendientes (F-AP-01): la navegación solo ofrece salir. */
  enOnboarding?: boolean;
}

interface PropsPagina extends ContextoDeVista {
  titulo: string;
  descripcion?: string;
  seccion: Seccion;
  /** La página usa los íconos de las señales. */
  senales?: boolean;
  scripts?: string[];
  children?: Child;
}

function Enlace({ destino, actual, children }: { destino: string; actual: boolean; children: Child }) {
  return (
    <li>
      <a href={destino} aria-current={actual ? 'page' : undefined}>
        {children}
      </a>
    </li>
  );
}

const SCRIPT_DE_LA_SESION = '/estaticos/aplicacion/js/sesion.js';

function Navegacion(props: { sesion: boolean; enOnboarding: boolean; seccion: Seccion; urlEmisor: string }) {
  const { sesion, seccion, urlEmisor } = props;
  if (props.enOnboarding) {
    return (
      <nav aria-label="Principal">
        <ul>
          <li>
            <form action="/salir" method="post">
              <button type="submit" class="enlace">
                Salir
              </button>
            </form>
          </li>
        </ul>
      </nav>
    );
  }
  return (
    <nav aria-label="Principal">
      <ul>
        <Enlace destino="/" actual={seccion === 'propuestas'}>
          Propuestas
        </Enlace>
        {sesion ? (
          <>
            <Enlace destino="/propuestas/nueva" actual={seccion === 'nueva'}>
              Nueva propuesta
            </Enlace>
            <Enlace destino="/mi-identidad" actual={seccion === 'identidad'}>
              Mi identidad
            </Enlace>
            <li>
              <form action="/salir" method="post">
                <button type="submit" class="enlace">
                  Salir
                </button>
              </form>
            </li>
          </>
        ) : (
          // Visitantes sin sesión (H-1): ingresar o registrarse.
          <>
            <Enlace destino="/ingresar" actual={seccion === 'ingresar'}>
              Ingresar
            </Enlace>
            <Enlace destino={urlEmisor} actual={false}>
              Registrarme
            </Enlace>
          </>
        )}
      </ul>
    </nav>
  );
}

export function Pagina(props: PropsPagina) {
  return (
    <Documento
      titulo={`${props.titulo} | Participación ciudadana con identidad anónima (demostración)`}
      descripcion={props.descripcion ?? DESCRIPCION}
      icono="/estaticos/aplicacion/icono.svg"
      hojas={[HOJA_APLICACION]}
      // Con sesión, toda pantalla controla la expiración por inactividad (P-0027).
      scripts={[...(props.sesion || props.enOnboarding ? [SCRIPT_DE_LA_SESION] : []), ...(props.scripts ?? [])]}
      simbolos={props.senales ? <SimbolosDeSenales /> : undefined}
      avisos={<Avisos debug={props.debug} sobreLaDemostracion={SOBRE_LA_DEMOSTRACION} />}
      barra={
        <BarraSuperior
          nombre="Participación ciudadana"
          descriptor="con identidad anónima"
          inicio="/"
          navegacion={
            <Navegacion
              sesion={props.sesion}
              enOnboarding={props.enOnboarding ?? false}
              seccion={props.seccion}
              urlEmisor={props.urlEmisor}
            />
          }
        />
      }
      pie={
        <Pie
          texto="Plataforma de participación no vinculante. Las propuestas se publican sin autor."
          enlaces={[
            { texto: 'Términos y condiciones', destino: '/terminos' },
            { texto: 'Sobre esta demostración', destino: SOBRE_LA_DEMOSTRACION },
          ]}
        />
      }
    >
      {props.children}
    </Documento>
  );
}
