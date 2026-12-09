// Páginas de estado del emisor: página inexistente y error interno.
import { PaginaEmisor } from './Pagina';

interface Props {
  urlAplicacion: string;
  debug: boolean;
}

export function NoEncontradaEmisor(props: Props) {
  return (
    <PaginaEmisor titulo="Página no encontrada" {...props}>
      <section class="panel estado" aria-labelledby="t-estado">
        <h1 id="t-estado">No encontramos esta página</h1>
        <p class="bajada">La dirección puede estar mal escrita o la página no existe.</p>
        <p>
          <a href={props.urlAplicacion}>Ir a las propuestas</a>
        </p>
      </section>
    </PaginaEmisor>
  );
}

export function ErrorInternoEmisor(props: Props) {
  return (
    <PaginaEmisor titulo="Error" {...props}>
      <section class="panel estado estado-error" role="alert" aria-labelledby="t-estado">
        <h1 id="t-estado">No pudimos completar el pedido</h1>
        <p class="bajada">Ocurrió un error en el sistema. Probá de nuevo en unos minutos.</p>
      </section>
    </PaginaEmisor>
  );
}
