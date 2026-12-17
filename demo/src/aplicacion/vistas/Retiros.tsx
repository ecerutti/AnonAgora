// Vista de retiros (P-0033): a ella lleva el total de retiros del listado. Muestra cada aviso
// con su número, el título con la causal y la fecha del retiro.
import type { FilaDeRetiro } from '../datos/propuestas';
import { mostrarIdentificador } from '../dominio/identificadores';
import type { VistaDeRetiros } from '../dominio/retiros';
import { fechaISO, fechaLarga } from './fechas';
import { Pagina, type ContextoDeVista } from './Pagina';

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
/** Los avisos de retiro: número, título con la causal y fecha del retiro. También la usa la búsqueda. */
export function ListaDeRetiros({ filas }: { filas: readonly FilaDeRetiro[] }) {
  return (
    <ul class="lista-retiros">
      {filas.map((f) => (
        <li>
          <span class="vinc-tit">
            <span class="pid">{mostrarIdentificador(f.id)}</span> <a href={`/propuestas/${f.id}`}>{f.titulo}</a>
          </span>
          <span class="vinc-dato">
            Retirada el <time datetime={fechaISO(f.fechaRetiro)}>{fechaLarga(f.fechaRetiro)}</time>
          </span>
        </li>
      ))}
    </ul>
  );
}

const enlaceDePagina = (pagina: number) => (pagina > 1 ? `/retiros?pagina=${pagina}` : '/retiros');

function Resultados({ vista }: { vista: VistaDeRetiros | null }) {
  if (vista === null) {
    return (
      <section class="resultados" aria-labelledby="t-res">
        <div class="estado estado-error" role="alert">
          <h2 id="t-res">No pudimos cargar las propuestas retiradas</h2>
          <p>Ocurrió un error en el sistema. Probá de nuevo en unos minutos.</p>
        </div>
      </section>
    );
  }
  if (vista.total === 0) {
    return (
      <section class="resultados" aria-labelledby="t-res">
        <div class="estado">
          <h2 id="t-res">Ninguna propuesta fue retirada</h2>
        </div>
      </section>
    );
  }
  if (vista.filas.length === 0) {
    return (
      <section class="resultados" aria-labelledby="t-res">
        <div class="estado">
          <h2 id="t-res">Esta página no tiene propuestas retiradas</h2>
          <p>
            <a href={enlaceDePagina(1)}>Ir a la primera página</a>
          </p>
        </div>
      </section>
    );
  }
  const { pagina, paginas } = vista;
  return (
    <section class="resultados" aria-labelledby="t-res">
      <div class="barra-resultados">
        <h2 id="t-res">{plural(vista.total, 'propuesta retirada', 'propuestas retiradas')}</h2>
      </div>
      <ListaDeRetiros filas={vista.filas} />
      {paginas > 1 ? (
        <nav class="paginas" aria-label="Páginas de resultados">
          <p>
            Página {pagina} de {paginas}
          </p>
          <div class="paginas-acciones">
            {pagina > 1 ? (
              <a class="boton" href={enlaceDePagina(pagina - 1)}>
                Página anterior
              </a>
            ) : null}
            {pagina < paginas ? (
              <a class="boton" href={enlaceDePagina(pagina + 1)}>
                Página siguiente
              </a>
            ) : null}
          </div>
        </nav>
      ) : null}
    </section>
  );
}

export function PaginaRetiros({ contexto, vista }: { contexto: ContextoDeVista; vista: VistaDeRetiros | null }) {
  return (
    <Pagina {...contexto} titulo="Propuestas retiradas" seccion="propuestas">
      <p class="volver">
        <a href="/">Volver a las propuestas</a>
      </p>
      <div class="encabezado-pagina">
        <h1>Propuestas retiradas</h1>
        <p class="bajada">
          Una propuesta solo puede retirarse por las causales legales de los{' '}
          <a href="/terminos">términos y condiciones</a>. En su lugar queda un aviso con la causal.
        </p>
      </div>
      <Resultados vista={vista} />
    </Pagina>
  );
}
