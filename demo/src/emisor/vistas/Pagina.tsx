// Plantilla de las pantallas del emisor: base común, acento grafito, sin navegación (el
// registro es lineal) y sin el aviso de contenido ficticio, que es propio de la aplicación.
import type { Child } from 'hono/jsx';
import { Avisos } from '../../comun/vistas/Avisos';
import { BarraSuperior } from '../../comun/vistas/BarraSuperior';
import { Documento } from '../../comun/vistas/Documento';
import { Pie } from '../../comun/vistas/Pie';

export const HOJA_EMISOR = '/estaticos/emisor/estilos/emisor.css';

export interface PropsPaginaEmisor {
  titulo: string;
  urlAplicacion: string;
  debug: boolean;
  /** Solo en las pantallas simuladas de AUTENTICAR (DP-0001). */
  simulacion?: boolean;
  children?: Child;
}

export function PaginaEmisor(props: PropsPaginaEmisor) {
  return (
    <Documento
      titulo={`${props.titulo} | Emisión de identidad anónima (demostración)`}
      descripcion="Obtené la identidad anónima con la que vas a participar en la plataforma, sin mostrar tu identidad real."
      icono="/estaticos/emisor/icono.svg"
      hojas={[HOJA_EMISOR]}
      avisos={<Avisos debug={props.debug} simulacion={props.simulacion} />}
      barra={<BarraSuperior nombre="Emisión de identidad anónima" inicio="/" />}
      pie={
        <Pie
          texto="Plataforma de participación no vinculante. Las propuestas se publican sin autor."
          enlaces={[
            { texto: 'Términos y condiciones', destino: `${props.urlAplicacion}/terminos` },
            { texto: 'Sobre esta demostración', destino: `${props.urlAplicacion}/terminos#sobre-esta-demostracion` },
          ]}
        />
      }
    >
      {props.children}
    </Documento>
  );
}
