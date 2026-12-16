// Listado de propuestas (F-AP-04; guía visual, "Listado de propuestas" y "Tabla del ranking").
// La búsqueda y los filtros (F-AP-05, P-0019) se agregan después.
import { mostrarIdentificador } from '../dominio/identificadores';
import { ORDENES, type FilaDelRanking, type Listado, type Orden } from '../dominio/listado';
import { Senal } from './Iconos';
import { Pagina, type ContextoDeVista } from './Pagina';
import { TextosExplicativos } from './TextosExplicativos';

interface PropsListado {
  contexto: ContextoDeVista;
  orden: Orden;
  /** null cuando no se pudieron cargar las propuestas. */
  listado: Listado | null;
  /** Pseudónimo para el mensaje de bienvenida, que se muestra una sola vez (P-0028). */
  bienvenida?: string | undefined;
  /** Cantidad de propuestas retiradas, que el listado muestra siempre (P-0033); null si no se pudo cargar. */
  retiradas: number | null;
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

function enlaceDePagina(orden: Orden, pagina: number): string {
  const parametros = new URLSearchParams();
  if (orden !== 'relevancia') parametros.set('orden', orden);
  if (pagina > 1) parametros.set('pagina', String(pagina));
  const consulta = parametros.toString();
  return consulta ? `/?${consulta}` : '/';
}

/** Acción del encabezado: crear, con sesión; invitación a ingresar o registrarse, sin ella (H-1). */
function AccionDelEncabezado({ contexto }: { contexto: ContextoDeVista }) {
  if (contexto.sesion) {
    return (
      <a class="boton boton-primario accion" href="/propuestas/nueva">
        Crear una propuesta
      </a>
    );
  }
  return (
    <p class="accion invitacion">
      Para crear y apoyar propuestas, <a href="/ingresar">ingresá con tu identidad anónima</a> o{' '}
      <a href={contexto.urlEmisor}>registrate</a>.
    </p>
  );
}

/**
 * Total de retiros (P-0033): los avisos de retiro no se mezclan con las propuestas, pero su
 * cantidad queda siempre a la vista y lleva a la vista de retiros.
 */
function TotalDeRetiros({ retiradas }: { retiradas: number }) {
  if (retiradas === 0) return <p class="retiros">Ninguna propuesta retirada</p>;
  return (
    <p class="retiros">
      <a href="/retiros">{plural(retiradas, 'propuesta retirada', 'propuestas retiradas')} por causal legal</a>
    </p>
  );
}

function Fila({ f }: { f: FilaDelRanking }) {
  return (
    <tr>
      <td class="c-rel">
        <span class="rel-num">{f.relevancia}</span>
        <span class="rel-barra" style={`--v:${f.relevancia}`} aria-hidden="true"></span>
      </td>
      <th scope="row" class="c-tit">
        <a href={`/propuestas/${f.id}`}>
          <span class="pid">{mostrarIdentificador(f.id)}</span> <span class="tit">{f.titulo}</span>
        </a>
      </th>
      <td class="c-apo">
        <span class="apo-num">{f.apoyos}</span>
        <span class="apo-lbl">{f.apoyos === 1 ? ' apoyo' : ' apoyos'}</span>
      </td>
      <td class="c-sen">
        {f.tendencia ? <Senal senal="tendencia" /> : null}
        {f.emergente ? <Senal senal="emergente" /> : null}
      </td>
    </tr>
  );
}

function SelectorDeOrden({ orden }: { orden: Orden }) {
  return (
    <form action="/" method="get" class="orden">
      <label for="orden">Ordenar por</label>
      <select id="orden" name="orden">
        {(Object.keys(ORDENES) as Orden[]).map((o) => (
          <option value={o} selected={o === orden}>
            {ORDENES[o].etiqueta}
          </option>
        ))}
      </select>
      {/* Respaldo sin JavaScript: con JavaScript, elegir un criterio ya reordena (cliente/orden.ts). */}
      <button class="boton" type="submit">
        Ordenar
      </button>
    </form>
  );
}

function Resultados(props: { orden: Orden; listado: Listado | null; retiradas: number | null; contexto: ContextoDeVista }) {
  const { orden, listado, retiradas, contexto } = props;
  if (listado === null || retiradas === null) {
    // H-7 (abierto): los textos de los fallos de P-0022 no están redactados; este es provisorio.
    return (
      <section class="resultados" aria-labelledby="t-res">
        <div class="estado estado-error" role="alert">
          <h2 id="t-res">No pudimos cargar las propuestas</h2>
          <p>Ocurrió un error en el sistema. Probá de nuevo en unos minutos.</p>
        </div>
      </section>
    );
  }

  if (listado.total === 0) {
    return (
      <section class="resultados" aria-labelledby="t-res">
        <div class="estado">
          <h2 id="t-res">Todavía no hay propuestas</h2>
          <p>Cuando alguien publique una propuesta, va a aparecer en este listado.</p>
          {retiradas > 0 ? <TotalDeRetiros retiradas={retiradas} /> : null}
          {contexto.sesion ? (
            <p>
              <a href="/propuestas/nueva">Crear la primera propuesta</a>
            </p>
          ) : null}
        </div>
      </section>
    );
  }

  if (listado.filas.length === 0) {
    return (
      <section class="resultados" aria-labelledby="t-res">
        <div class="estado">
          <h2 id="t-res">Esta página no tiene propuestas</h2>
          <p>
            El listado tiene {plural(listado.paginas, 'página', 'páginas')}.{' '}
            <a href={enlaceDePagina(orden, 1)}>Ir a la primera página</a>
          </p>
        </div>
      </section>
    );
  }

  const { pagina, paginas } = listado;
  return (
    <section class="resultados" aria-labelledby="t-res">
      <div class="barra-resultados">
        <div class="barra-total">
          <h2 id="t-res">{plural(listado.total, 'propuesta', 'propuestas')}</h2>
          <TotalDeRetiros retiradas={retiradas} />
        </div>
        <SelectorDeOrden orden={orden} />
      </div>
      <div id="ranking">
      <table class="ranking">
        <caption class="visually-hidden">{ORDENES[orden].descripcion}</caption>
        <thead>
          <tr>
            <th scope="col" class="c-rel">
              Relevancia{' '}
              <button class="info" type="button" popovertarget="tip-rel" aria-label="Qué es la relevancia">
                ?
              </button>
            </th>
            <th scope="col" class="c-tit">
              Propuesta
            </th>
            <th scope="col" class="c-apo">
              Apoyos
            </th>
            <th scope="col" class="c-sen">
              Señales{' '}
              <button class="info" type="button" popovertarget="tip-sen" aria-label="Qué significan las señales">
                ?
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          {listado.filas.map((f) => (
            <Fila f={f} />
          ))}
        </tbody>
      </table>
      {paginas > 1 ? (
        <nav class="paginas" aria-label="Páginas de resultados">
          <p>
            Página {pagina} de {paginas}
          </p>
          <div class="paginas-acciones">
            {pagina > 1 ? (
              <a class="boton" href={enlaceDePagina(orden, pagina - 1)}>
                Página anterior
              </a>
            ) : null}
            {pagina < paginas ? (
              <a class="boton" href={enlaceDePagina(orden, pagina + 1)}>
                Página siguiente
              </a>
            ) : null}
          </div>
        </nav>
      ) : null}
      </div>
      <TextosExplicativos />
    </section>
  );
}

export function PaginaListado({ contexto, orden, listado, bienvenida, retiradas }: PropsListado) {
  return (
    <Pagina
      {...contexto}
      titulo="Propuestas"
      seccion="propuestas"
      senales
      scripts={['/estaticos/aplicacion/js/orden.js']}
    >
      {bienvenida !== undefined ? (
        <div class="bienvenida" role="status">
          <p>
            Ingresaste como <strong>{bienvenida}</strong>. Solo vos ves tu identidad anónima.
          </p>
          <a class="boton" href="/">
            Cerrar
          </a>
        </div>
      ) : null}
      <div class="encabezado-pagina">
        <h1>Propuestas</h1>
        <p class="bajada" aria-live="polite">
          {ORDENES[orden].bajada}
        </p>
        <AccionDelEncabezado contexto={contexto} />
      </div>
      <Resultados orden={orden} listado={listado} retiradas={retiradas} contexto={contexto} />
    </Pagina>
  );
}
