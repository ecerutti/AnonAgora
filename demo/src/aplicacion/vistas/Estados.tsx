// Páginas de estado de la aplicación: página inexistente y error interno.
import { Pagina, type ContextoDeVista } from './Pagina';

export function NoEncontrada({ contexto }: { contexto: ContextoDeVista }) {
  return (
    <Pagina {...contexto} titulo="Página no encontrada" seccion={null}>
      <section class="panel estado" aria-labelledby="t-estado">
        <h1 id="t-estado">No encontramos esta página</h1>
        <p class="bajada">La dirección puede estar mal escrita o la página no existe.</p>
        <p>
          <a href="/">Ir a las propuestas</a>
        </p>
      </section>
    </Pagina>
  );
}

export function ErrorInterno({ contexto }: { contexto: ContextoDeVista }) {
  return (
    <Pagina {...contexto} titulo="Error" seccion={null}>
      <section class="panel estado estado-error" role="alert" aria-labelledby="t-estado">
        <h1 id="t-estado">No pudimos completar el pedido</h1>
        <p class="bajada">Ocurrió un error en el sistema. Probá de nuevo en unos minutos.</p>
      </section>
    </Pagina>
  );
}
