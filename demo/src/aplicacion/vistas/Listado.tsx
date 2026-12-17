// Listado de propuestas (F-AP-04) con la búsqueda y los filtros (F-AP-05, P-0019; guía
// visual, "Listado de propuestas" y "Tabla del ranking"). Los avisos de retiro nunca se mezclan
// con las propuestas (P-0033): el filtro de retiradas muestra solo avisos, y la búsqueda por
// número lleva a la propuesta o al aviso con ese número.
import {
  datosDelOrden,
  direccionDelListado,
  filtrosActivos,
  filtrosDeParticipacion,
  hayCriterios,
  ORDEN_POR_COINCIDENCIA,
  type Criterios,
  type ErroresDeCriterios,
  type OrdenDeBusqueda,
  type TextosDeCriterios,
} from '../dominio/busqueda';
import octicons from '@primer/octicons';
import { raw } from 'hono/html';
import { mostrarIdentificador } from '../dominio/identificadores';
import { ORDENES, type FilaDelRanking, type Orden } from '../dominio/listado';
import type { VistaDeRetiros } from '../dominio/retiros';
import { Icono, Senal } from './Iconos';
import { Pagina, type ContextoDeVista } from './Pagina';
import { ListaDeRetiros } from './Retiros';
import { TextosExplicativos } from './TextosExplicativos';

/** Una página de resultados del ranking. */
export interface ResultadosDelRanking {
  total: number;
  paginas: number;
  pagina: number;
  filas: FilaDelRanking[];
}

/** La propuesta o el aviso de retiro con el número que se buscó (P-0033). */
export interface PropuestaDelNumero {
  id: string;
  titulo: string;
  retirada: boolean;
}

/** Las propuestas, o los avisos de retiro con el filtro de retiradas: nunca mezclados (P-0033). */
export type ResultadosDelListado =
  | { tipo: 'propuestas'; listado: ResultadosDelRanking }
  | { tipo: 'retiradas'; vista: VistaDeRetiros };

export interface BusquedaDelListado {
  criterios: Criterios;
  errores: ErroresDeCriterios;
  /** Lo que se escribió en los campos con error. */
  textos: TextosDeCriterios;
  numero: PropuestaDelNumero | null;
}

interface PropsListado {
  contexto: ContextoDeVista;
  orden: OrdenDeBusqueda;
  busqueda: BusquedaDelListado;
  /** Las propuestas, o los avisos de retiro con el filtro de retiradas; null si no se pudieron cargar. */
  resultados: ResultadosDelListado | null;
  /** Cantidad de propuestas retiradas, que el listado muestra siempre (P-0033); null si no se pudo cargar. */
  retiradas: number | null;
  /** Pseudónimo para el mensaje de bienvenida, que se muestra una sola vez (P-0028). */
  bienvenida?: string | undefined;
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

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

/** Los criterios activos como campos ocultos, para que el selector de orden los conserve. */
function CriteriosOcultos({ criterios }: { criterios: Criterios }) {
  const consulta = new URLSearchParams(direccionDelListado(criterios, 'relevancia').replace(/^\/\??/, ''));
  consulta.delete('orden');
  return (
    <>
      {[...consulta].map(([nombre, valor]) => (
        <input type="hidden" name={nombre} value={valor} />
      ))}
    </>
  );
}

function SelectorDeOrden({ orden, criterios }: { orden: OrdenDeBusqueda; criterios: Criterios }) {
  const conTexto = criterios.texto !== '';
  return (
    <form action="/" method="get" class="orden">
      <CriteriosOcultos criterios={criterios} />
      <label for="orden">Ordenar por</label>
      <select id="orden" name="orden">
        {conTexto ? (
          <option value="coincidencia" selected={orden === 'coincidencia'}>
            {ORDEN_POR_COINCIDENCIA.etiqueta}
          </option>
        ) : null}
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

function Paginas(props: { pagina: number; paginas: number; enlace: (pagina: number) => string }) {
  const { pagina, paginas, enlace } = props;
  if (paginas <= 1) return null;
  return (
    <nav class="paginas" aria-label="Páginas de resultados">
      <p>
        Página {pagina} de {paginas}
      </p>
      <div class="paginas-acciones">
        {pagina > 1 ? (
          <a class="boton" href={enlace(pagina - 1)}>
            Página anterior
          </a>
        ) : null}
        {pagina < paginas ? (
          <a class="boton" href={enlace(pagina + 1)}>
            Página siguiente
          </a>
        ) : null}
      </div>
    </nav>
  );
}

const valorDe = (n: number | null) => (n === null ? '' : String(n));

function ErrorDelFiltro({ id, error }: { id: string; error: string | undefined }) {
  return error ? (
    <p class="campo-error" id={id}>
      {error}
    </p>
  ) : null;
}

/** Atributos de un campo de un filtro con su posible error. */
const conError = (id: string, error: string | undefined) =>
  error ? { 'aria-describedby': id, 'aria-invalid': 'true' as const } : {};

const icono = (nombre: 'search' | 'sliders') =>
  raw(octicons[nombre]!.toSVG({ class: 'ico-boton', 'aria-hidden': 'true', focusable: 'false' }));

/**
 * Buscador (F-AP-05; guía visual, "Búsqueda"): un campo corto con la lupa, en la barra de
 * resultados, antes del orden, y pegado a la lupa el ícono de la búsqueda avanzada, que
 * despliega debajo de la barra los siete filtros de P-0019 más el de retiradas. El panel solo
 * se abre al tocar el ícono, salvo que un filtro tenga un error, para que se vea; los filtros
 * activos se cuentan sobre el ícono.
 */
function Buscador({ busqueda, sesion }: { busqueda: BusquedaDelListado; sesion: boolean }) {
  const { criterios: c, errores, textos } = busqueda;
  const activos = filtrosActivos(c);
  const hayErrores = Object.keys(errores).length > 0;
  const texto = (campo: keyof TextosDeCriterios, valor: string) => textos[campo] ?? valor;
  return (
    <search class="buscador" aria-label="Buscar propuestas">
      <form id="buscador" action="/" method="get">
        <div class="campo-lupa">
          <label for="q" class="visually-hidden">
            Buscar en títulos y textos, o por número de propuesta
          </label>
          <input
            id="q"
            name="q"
            type="search"
            value={c.texto}
            maxlength={200}
            autocomplete="off"
            placeholder="Buscar propuestas"
            title="Palabras del título o del texto, o un número de propuesta"
          />
          <button class="boton boton-lupa" type="submit" aria-label="Buscar">
            {icono('search')}
          </button>
        </div>
        <details class="filtros" open={hayErrores}>
          {/* Solo el ícono, pegado a la lupa; el nombre queda para lectores de pantalla y como texto emergente. */}
          <summary title="Búsqueda avanzada">
            {icono('sliders')}
            <span class="visually-hidden">
              {activos > 0 ? `Búsqueda avanzada (${plural(activos, 'filtro activo', 'filtros activos')})` : 'Búsqueda avanzada'}
            </span>
            {activos > 0 ? (
              <span class="contador" aria-hidden="true">
                {activos}
              </span>
            ) : null}
          </summary>
          <div class="filtros-cuerpo">
            <fieldset>
              <legend>Señales</legend>
              <label>
                <input type="checkbox" name="tendencia" value="si" checked={c.tendencia} /> <Icono senal="tendencia" />{' '}
                Tendencia
              </label>
              <label>
                <input type="checkbox" name="emergente" value="si" checked={c.emergente} /> <Icono senal="emergente" />{' '}
                Emergente
              </label>
            </fieldset>
            <fieldset disabled={!sesion} aria-describedby={sesion ? undefined : 'ayuda-mis'}>
              <legend>Mis apoyos</legend>
              <label>
                <input type="radio" name="mis" value="" checked={!sesion || c.misApoyos === 'todas'} /> Todas
              </label>
              <label>
                <input type="radio" name="mis" value="si" checked={sesion && c.misApoyos === 'si'} /> Apoyadas por mí
              </label>
              <label>
                <input type="radio" name="mis" value="no" checked={sesion && c.misApoyos === 'no'} /> No apoyadas por mí
              </label>
              {sesion ? null : (
                <p class="ayuda-filtro" id="ayuda-mis">
                  Para filtrar por tus apoyos, ingresá con tu identidad anónima.
                </p>
              )}
            </fieldset>
            <fieldset>
              <legend>Apoyos</legend>
              <div class="rango">
                <label>
                  Desde{' '}
                  <input
                    type="number"
                    name="apoyos_desde"
                    min="0"
                    inputmode="numeric"
                    value={texto('apoyos_desde', valorDe(c.apoyos.desde))}
                    {...conError('error-apoyos', errores.apoyos)}
                  />
                </label>
                <label>
                  Hasta{' '}
                  <input
                    type="number"
                    name="apoyos_hasta"
                    min="0"
                    inputmode="numeric"
                    value={texto('apoyos_hasta', valorDe(c.apoyos.hasta))}
                    {...conError('error-apoyos', errores.apoyos)}
                  />
                </label>
              </div>
              <ErrorDelFiltro id="error-apoyos" error={errores.apoyos} />
            </fieldset>
            <fieldset>
              <legend>Fecha de publicación</legend>
              <div class="rango">
                <label>
                  Desde{' '}
                  <input
                    type="date"
                    name="fecha_desde"
                    value={texto('fecha_desde', c.fechas.desde ?? '')}
                    {...conError('error-fechas', errores.fechas)}
                  />
                </label>
                <label>
                  Hasta{' '}
                  <input
                    type="date"
                    name="fecha_hasta"
                    value={texto('fecha_hasta', c.fechas.hasta ?? '')}
                    {...conError('error-fechas', errores.fechas)}
                  />
                </label>
              </div>
              <ErrorDelFiltro id="error-fechas" error={errores.fechas} />
            </fieldset>
            <fieldset>
              <legend>Menciona a</legend>
              <label>
                Números de propuesta
                <input
                  type="text"
                  name="menciona"
                  placeholder="#8KF2"
                  autocomplete="off"
                  autocapitalize="characters"
                  spellcheck={false}
                  value={texto('menciona', c.menciona.map(mostrarIdentificador).join(' '))}
                  {...conError('error-menciona', errores.menciona)}
                />
              </label>
              <ErrorDelFiltro id="error-menciona" error={errores.menciona} />
            </fieldset>
            <fieldset>
              <legend>Cantidad de vínculos</legend>
              <div class="rango">
                <label>
                  Desde{' '}
                  <input
                    type="number"
                    name="vinculos_desde"
                    min="0"
                    inputmode="numeric"
                    value={texto('vinculos_desde', valorDe(c.vinculos.desde))}
                    {...conError('error-vinculos', errores.vinculos)}
                  />
                </label>
                <label>
                  Hasta{' '}
                  <input
                    type="number"
                    name="vinculos_hasta"
                    min="0"
                    inputmode="numeric"
                    value={texto('vinculos_hasta', valorDe(c.vinculos.hasta))}
                    {...conError('error-vinculos', errores.vinculos)}
                  />
                </label>
              </div>
              <p class="ayuda-filtro">Las propuestas que menciona y las que la mencionan.</p>
              <ErrorDelFiltro id="error-vinculos" error={errores.vinculos} />
            </fieldset>
            <fieldset>
              <legend>Retiradas</legend>
              <label>
                <input type="checkbox" name="retiradas" value="si" checked={c.retiradas} /> Ver solo las propuestas retiradas
              </label>
            </fieldset>
            <button class="boton" type="submit">
              Aplicar filtros
            </button>
          </div>
        </details>
      </form>
    </search>
  );
}

/** La propuesta o el aviso con el número que se buscó, aparte de los resultados (P-0033). */
function AccesoPorNumero({ numero }: { numero: PropuestaDelNumero }) {
  return (
    <p class="nota acceso-numero">
      {numero.retirada ? 'Aviso de retiro con el número que buscaste: ' : 'Propuesta con el número que buscaste: '}
      <span class="pid">{mostrarIdentificador(numero.id)}</span> <a href={`/propuestas/${numero.id}`}>{numero.titulo}</a>
    </p>
  );
}

const QuitarCriterios = () => (
  <p class="quitar">
    <a href="/">Quitar la búsqueda y los filtros</a>
  </p>
);

function ErrorDeCarga() {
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

/** Un estado sin filas (sin resultados, página vacía), debajo de la barra. */
function Estado({ titulo, children }: { titulo: string; children?: unknown }) {
  return (
    <div class="estado">
      <h3>{titulo}</h3>
      {children}
    </div>
  );
}

/**
 * Barra de resultados: el conteo con el total de retiros (P-0033) a la izquierda; a la
 * derecha, el buscador, la búsqueda avanzada y, con propuestas, el orden.
 */
function Barra(props: {
  conteo: string;
  retiradas: number | null;
  busqueda: BusquedaDelListado;
  sesion: boolean;
  orden: OrdenDeBusqueda | null;
}) {
  const { busqueda, orden } = props;
  return (
    <div class="barra-resultados barra-busqueda">
      <div class="barra-total">
        <h2 id="t-res">{props.conteo}</h2>
        {props.retiradas !== null ? <TotalDeRetiros retiradas={props.retiradas} /> : null}
        {hayCriterios(busqueda.criterios) ? <QuitarCriterios /> : null}
      </div>
      <Buscador busqueda={busqueda} sesion={props.sesion} />
      {orden !== null ? <SelectorDeOrden orden={orden} criterios={busqueda.criterios} /> : null}
    </div>
  );
}

/** Los avisos de retiro, con el filtro de retiradas (P-0033): la vista de retiros dentro de la búsqueda. */
function ResultadosRetiradas(props: { vista: VistaDeRetiros; busqueda: BusquedaDelListado; orden: OrdenDeBusqueda; sesion: boolean }) {
  const { vista, busqueda, orden } = props;
  const { criterios } = busqueda;
  return (
    <section class="resultados" aria-labelledby="t-res">
      <Barra
        conteo={plural(vista.total, 'propuesta retirada', 'propuestas retiradas')}
        retiradas={null}
        busqueda={busqueda}
        sesion={props.sesion}
        orden={null}
      />
      {vista.total === 0 ? (
        <Estado titulo="Ninguna propuesta retirada coincide con la búsqueda" />
      ) : vista.filas.length === 0 ? (
        <Estado titulo="Esta página no tiene propuestas retiradas">
          <p>
            <a href={direccionDelListado(criterios, orden, 1)}>Ir a la primera página</a>
          </p>
        </Estado>
      ) : (
        <>
          <ListaDeRetiros filas={vista.filas} />
          <Paginas pagina={vista.pagina} paginas={vista.paginas} enlace={(p) => direccionDelListado(criterios, orden, p)} />
        </>
      )}
    </section>
  );
}

function ResultadosPropuestas(props: {
  listado: ResultadosDelRanking;
  retiradas: number;
  busqueda: BusquedaDelListado;
  orden: OrdenDeBusqueda;
  contexto: ContextoDeVista;
}) {
  const { listado, retiradas, busqueda, orden, contexto } = props;
  const { criterios } = busqueda;
  const conCriterios = hayCriterios(criterios);

  let cuerpo;
  if (listado.total === 0 && !conCriterios) {
    cuerpo = (
      <Estado titulo="Todavía no hay propuestas">
        <p>Cuando alguien publique una propuesta, va a aparecer en este listado.</p>
        {contexto.sesion ? (
          <p>
            <a href="/propuestas/nueva">Crear la primera propuesta</a>
          </p>
        ) : null}
      </Estado>
    );
  } else if (listado.total === 0) {
    // Si el número buscado existe, ya está arriba: no hace falta sugerir otra búsqueda.
    cuerpo = busqueda.numero ? (
      <Estado titulo="Ninguna otra propuesta coincide con la búsqueda" />
    ) : (
      <Estado titulo="Ninguna propuesta coincide con la búsqueda">
        <p>Probá con otras palabras o con menos filtros.</p>
      </Estado>
    );
  } else if (listado.filas.length === 0) {
    cuerpo = (
      <Estado titulo="Esta página no tiene propuestas">
        <p>
          El listado tiene {plural(listado.paginas, 'página', 'páginas')}.{' '}
          <a href={direccionDelListado(criterios, orden, 1)}>Ir a la primera página</a>
        </p>
      </Estado>
    );
  } else {
    cuerpo = (
      <>
        <div id="ranking">
          <table class="ranking">
            <caption class="visually-hidden">{datosDelOrden(orden).descripcion}</caption>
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
          <Paginas pagina={listado.pagina} paginas={listado.paginas} enlace={(p) => direccionDelListado(criterios, orden, p)} />
        </div>
        <TextosExplicativos />
      </>
    );
  }

  return (
    <section class="resultados" aria-labelledby="t-res">
      <Barra
        conteo={plural(listado.total, 'propuesta', 'propuestas')}
        retiradas={retiradas}
        busqueda={busqueda}
        sesion={contexto.sesion}
        orden={listado.filas.length > 0 ? orden : null}
      />
      {cuerpo}
    </section>
  );
}

export function PaginaListado({ contexto, orden, busqueda, resultados, retiradas, bienvenida }: PropsListado) {
  const { criterios } = busqueda;
  const bajada = criterios.retiradas
    ? 'Las propuestas retiradas por causal legal, de la más reciente a la más antigua.'
    : datosDelOrden(orden).bajada;
  return (
    <Pagina
      {...contexto}
      titulo={hayCriterios(criterios) ? 'Búsqueda de propuestas' : 'Propuestas'}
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
          {bajada}
        </p>
        <AccionDelEncabezado contexto={contexto} />
      </div>
      <div class="disposicion">
        {busqueda.numero ? <AccesoPorNumero numero={busqueda.numero} /> : null}
        {criterios.retiradas && filtrosDeParticipacion(criterios) > 0 ? (
          <p class="nota">Las propuestas retiradas no participan: los filtros de señales, apoyos y vínculos no se les aplican.</p>
        ) : null}
        {resultados === null || retiradas === null ? (
          <ErrorDeCarga />
        ) : resultados.tipo === 'retiradas' ? (
          <ResultadosRetiradas vista={resultados.vista} busqueda={busqueda} orden={orden} sesion={contexto.sesion} />
        ) : (
          <ResultadosPropuestas listado={resultados.listado} retiradas={retiradas} busqueda={busqueda} orden={orden} contexto={contexto} />
        )}
      </div>
    </Pagina>
  );
}
