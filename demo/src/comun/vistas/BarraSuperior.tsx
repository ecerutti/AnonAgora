// Barra superior (guía visual): nombre del sitio precedido por el cuadrado del acento y,
// si el servicio la tiene, la navegación a la derecha.
import type { Child } from 'hono/jsx';

export interface PropsBarraSuperior {
  nombre: string;
  /** Descriptor en peso 400 y color secundario, que pasa a otra línea en pantallas angostas. */
  descriptor?: string;
  inicio: string;
  navegacion?: Child;
}

export function BarraSuperior({ nombre, descriptor, inicio, navegacion }: PropsBarraSuperior) {
  return (
    <header class="cab">
      <div class="cab-in">
        <a class="marca" href={inicio}>
          <span class="marca-nombre">{nombre}</span>
          {descriptor ? <span class="marca-desc">{descriptor}</span> : null}
        </a>
        {navegacion ?? null}
      </div>
    </header>
  );
}
