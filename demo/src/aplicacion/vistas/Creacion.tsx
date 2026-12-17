// Creación de una propuesta (F-AP-08; guía visual, "Creación de una propuesta"): cupo
// agotado, recordatorio de buscar antes de crear, editor y vista previa. Los textos son los de
// `textos_para_el_ciudadano.md`, sección "Creación de propuestas".
import octicons from '@primer/octicons';
import { raw } from 'hono/html';
import type { PropuestaVinculable } from '../datos/busqueda';
import { leerVinculos, type Borrador, type ErroresDelBorrador } from '../dominio/borrador';
import type { EstadoDelCupo } from '../dominio/cupo';
import { mostrarIdentificador } from '../dominio/identificadores';
import type { LimitesDePropuesta } from '../dominio/parametros';
import { TEXTOS_DEL_DESPLIEGUE as T } from '../textos_del_despliegue';
import type { Aspecto } from '../dominio/revisor';
import { renderizarCuerpo } from './cuerpo';
import { fechaLargaDeDia } from './fechas';
import { Pagina, type ContextoDeVista } from './Pagina';

export const SCRIPT_DEL_EDITOR = '/estaticos/aplicacion/js/editor.js';
export const SCRIPT_DE_LA_ESPERA = '/estaticos/aplicacion/js/espera.js';
export const SCRIPT_DE_VINCULOS = '/estaticos/aplicacion/js/vincular.js';

const miles = (n: number) => n.toLocaleString('es-AR');
const propuestas = (n: number) => `${n} ${n === 1 ? 'propuesta' : 'propuestas'}`;

/** Adónde vuelve quien cancela: la propuesta desde la que empezó, o el listado. */
const destinoDeVuelta = (desde: string | null) => (desde ? `/propuestas/${desde}` : '/');

/** Texto de cada aspecto del revisor (P-0011, "Comunicación al ciudadano"). */
export const TEXTO_DEL_ASPECTO: Record<Aspecto, string> = {
  agresivo: 'Lenguaje agresivo o amenazante',
  discriminatorio: 'Lenguaje discriminatorio',
  violencia: 'Contenido que promueve o describe violencia',
  ilegal: 'Instrucciones para actividades ilegales',
};

/** Resultado del último intento de publicar, que el editor muestra arriba del formulario. */
export type ResultadoDelRevisor = { tipo: 'rechazo'; aspectos: Aspecto[] } | { tipo: 'no_disponible' };

/** El estado del cupo antes de publicar (P-0017). Sin límite, no se menciona. */
function NotaDelCupo({ cupo }: { cupo: EstadoDelCupo }) {
  if (cupo.disponibles === null) return null;
  return (
    <p class="nota">
      {cupo.limite === 1
        ? 'Esta propuesta va a ocupar tu lugar para publicar durante 365 días.'
        : cupo.disponibles === 1
          ? 'Esta propuesta va a ocupar el último lugar que te queda para publicar, durante 365 días.'
          : `Esta propuesta va a ocupar uno de los ${cupo.disponibles} lugares que te quedan para publicar, durante 365 días.`}
    </p>
  );
}

/** F-AP-08, paso 1: sin lugares disponibles, el editor no se abre. */
export function PaginaCupoAgotado(props: { contexto: ContextoDeVista; cupo: EstadoDelCupo; desde: string | null }) {
  const { cupo } = props;
  return (
    <Pagina {...props.contexto} titulo="No te quedan lugares para publicar" seccion="nueva">
      <section class="panel paso" aria-labelledby="t-paso">
        <h1 id="t-paso">{cupo.limite === 1 ? 'Ya usaste tu lugar para publicar' : `Ya usaste tus ${cupo.limite} lugares para publicar`}</h1>
        <p>
          Podés publicar hasta {propuestas(cupo.limite)} cada 365 días. Cada propuesta ocupa un lugar durante 365 días desde
          que la publicaste.
        </p>
        <ul class="puntos">
          {cupo.liberaciones.map((dia) => (
            <li>Un lugar se libera el {fechaLargaDeDia(dia)}.</li>
          ))}
        </ul>
        <p>Mientras tanto, podés apoyar las propuestas que ya existen.</p>
        <p class="paso-acciones">
          <a href={destinoDeVuelta(props.desde)}>{props.desde ? 'Volver a la propuesta' : 'Volver a las propuestas'}</a>
        </p>
      </section>
    </Pagina>
  );
}

/** F-AP-08, paso 2: recordatorio de buscar antes de crear, solo al entrar desde el listado. */
export function PaginaRecordatorio(props: { contexto: ContextoDeVista; cupo: EstadoDelCupo }) {
  const { cupo } = props;
  return (
    <Pagina {...props.contexto} titulo="Antes de crear una propuesta" seccion="nueva">
      <section class="panel paso" aria-labelledby="t-paso">
        <h1 id="t-paso">Antes de crear una propuesta</h1>
        <p>
          Buscá si alguien ya planteó algo parecido. Muchas veces la mejor forma de participar es sumar tu apoyo a una
          propuesta que ya existe.
        </p>
        {cupo.disponibles === null ? null : (
          <p>
            Podés publicar hasta {propuestas(cupo.limite)} cada 365 días.
            {cupo.disponibles < cupo.limite ? ` Te ${cupo.disponibles === 1 ? 'queda 1 lugar' : `quedan ${cupo.disponibles} lugares`}.` : null}
          </p>
        )}
        <div class="paso-acciones">
          <a class="boton boton-primario" href="/propuestas/nueva/redactar">
            Escribir mi propuesta
          </a>
          <a href="/">Buscar entre las propuestas</a>
        </div>
      </section>
    </Pagina>
  );
}

/** Los campos ocultos que llevan el borrador de una pantalla a la otra. */
function BorradorOculto({ borrador }: { borrador: Borrador }) {
  return (
    <>
      <input type="hidden" name="titulo" value={borrador.titulo} />
      <input type="hidden" name="cuerpo" value={borrador.cuerpo} />
      <input type="hidden" name="vinculos" value={borrador.vinculos} />
      {borrador.desde ? <input type="hidden" name="desde" value={borrador.desde} /> : null}
    </>
  );
}

/** Mensaje del revisor: rechazo (P-0011) o servicio no disponible (P-0022, Decisión 4). */
function MensajeDelRevisor({ resultado }: { resultado: ResultadoDelRevisor }) {
  if (resultado.tipo === 'no_disponible') {
    return (
      <div class="panel mensaje-revisor" role="alert">
        <h2>No se pudo revisar tu propuesta</h2>
        <p>
          El servicio que revisa el lenguaje de las propuestas no está disponible en este momento. Para no perder tu
          propuesta, copiala y guardala por tu cuenta, y volvé a intentar publicarla en unos minutos.
        </p>
      </div>
    );
  }
  const aspectos = resultado.aspectos.map((a) => TEXTO_DEL_ASPECTO[a]);
  return (
    <div class="panel mensaje-revisor" role="alert">
      <h2>Revisá el lenguaje de tu propuesta</h2>
      <p>
        Tu propuesta es importante. Para que pueda ser publicada y leída correctamente por otros ciudadanos y
        autoridades, por favor revisá y corregí el uso de lenguaje ofensivo o inapropiado detectado.
      </p>
      <p>
        <em>
          {aspectos.length === 1 ? 'Aspecto a revisar' : 'Aspectos a revisar'}: {aspectos.join('; ')}
        </em>
      </p>
    </div>
  );
}

/**
 * Botones de la barra del editor visual (TipTap, en `cliente/editor.ts`), con los íconos de
 * Octicons. Cada botón tiene su nombre para los lectores de pantalla y como texto emergente, e
 * indica con `aria-pressed` si su formato está aplicado donde está el cursor.
 */
const BOTONES_DE_FORMATO = [
  { estilo: 'header-2', texto: 'Subtítulo', ayuda: 'Subtítulo: convierte la línea entera', icono: 'heading' },
  { estilo: 'bold', texto: 'Negrita', ayuda: 'Negrita', icono: 'bold' },
  { estilo: 'italic', texto: 'Cursiva', ayuda: 'Cursiva', icono: 'italic' },
  { estilo: 'unordered-list', texto: 'Lista', ayuda: 'Lista', icono: 'list-unordered' },
  { estilo: 'ordered-list', texto: 'Lista numerada', ayuda: 'Lista numerada', icono: 'list-ordered' },
  { estilo: 'quote', texto: 'Cita', ayuda: 'Cita', icono: 'quote' },
] as const;

const iconoDeFormato = (nombre: string) => raw(octicons[nombre]!.toSVG({ class: 'ico-formato', focusable: 'false' }));

/** Lo que se buscó para mencionar y sus resultados; null si todavía no se buscó nada (H-12). */
export interface BusquedaDeVinculos {
  texto: string;
  resultados: PropuestaVinculable[] | null;
}

const apoyosDe = (n: number) => `${n} ${n === 1 ? 'apoyo' : 'apoyos'}`;

/**
 * Buscador de propuestas para mencionar (H-12), dentro del campo de vínculos. Sin JavaScript,
 * Buscar y Mencionar envían el formulario con el borrador y vuelven al editor; con JavaScript
 * (`cliente/vincular.ts`), buscan y agregan el número sin salir de la página.
 */
function BuscadorDeVinculos({ busqueda, mencionadas }: { busqueda: BusquedaDeVinculos | undefined; mencionadas: string[] }) {
  const resultados = busqueda?.resultados ?? null;
  return (
    <div class="buscador-vinculos" data-buscador-vinculos>
      <label for="buscar-vinculo">Buscar una propuesta para mencionar</label>
      <div class="fila-busqueda">
        <input
          id="buscar-vinculo"
          name="buscar_vinculo"
          type="search"
          value={busqueda?.texto ?? ''}
          maxlength={200}
          autocomplete="off"
          placeholder="Palabras del título o del texto, o un número"
        />
        <button type="submit" name="accion" value="buscar" class="boton" formnovalidate>
          Buscar
        </button>
      </div>
      <div class="resultados-vinculos" aria-live="polite" data-resultados-vinculos>
        {resultados === null ? null : resultados.length === 0 ? (
          <p class="ayuda-filtro">Ninguna propuesta coincide con la búsqueda.</p>
        ) : (
          <ul class="lista-vinculables">
            {resultados.map((r) => {
              const ya = mencionadas.includes(r.id);
              return (
                <li>
                  <span class="vinc-tit">
                    <span class="pid">{mostrarIdentificador(r.id)}</span> {r.titulo}
                  </span>
                  <span class="vinc-dato">{apoyosDe(r.apoyos)}</span>
                  <button
                    type="submit"
                    name="agregar"
                    value={r.id}
                    class="boton"
                    formnovalidate
                    disabled={ya}
                    aria-label={`${ya ? 'Mencionada' : 'Mencionar'}: ${mostrarIdentificador(r.id)}`}
                  >
                    {ya ? 'Mencionada' : 'Mencionar'}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

/** F-AP-08, paso 3: el editor. */
export function PaginaEditor(props: {
  contexto: ContextoDeVista;
  borrador: Borrador;
  limites: LimitesDePropuesta;
  cupo: EstadoDelCupo;
  errores?: ErroresDelBorrador;
  revisor?: ResultadoDelRevisor;
  vinculables?: BusquedaDeVinculos;
}) {
  const { borrador, limites, cupo } = props;
  const errores = props.errores ?? {};
  return (
    <Pagina
      {...props.contexto}
      titulo="Nueva propuesta"
      seccion="nueva"
      scripts={[SCRIPT_DEL_EDITOR, SCRIPT_DE_LA_ESPERA, SCRIPT_DE_VINCULOS]}
    >
      <section class="panel paso" aria-labelledby="t-paso">
        <h1 id="t-paso">Nueva propuesta</h1>
        <p>
          Tu propuesta se publica <strong>sin autor</strong>: no muestra tu identidad anónima ni ningún dato tuyo. Una
          vez publicada no se puede editar ni borrar.
        </p>
        <NotaDelCupo cupo={cupo} />
        {props.revisor ? <MensajeDelRevisor resultado={props.revisor} /> : null}
        <form class="campos" action="/propuestas/nueva" method="post" data-espera>
          {/* Enter en un campo revisa la propuesta, como antes de existir el buscador de vínculos:
              el envío implícito usa el primer botón del formulario. */}
          <button type="submit" name="accion" value="revisar" class="visually-hidden" tabindex={-1} aria-hidden="true" data-espera="Revisando el lenguaje…">
            Revisar la propuesta
          </button>
          {borrador.desde ? <input type="hidden" name="desde" value={borrador.desde} /> : null}
          <div class="campo campo-ancho">
            <label for="titulo">Título</label>
            <p class="bajada" id="ayuda-titulo">
              Hasta {miles(limites.titulo)} caracteres. Que se entienda de qué trata.
            </p>
            <input
              id="titulo"
              name="titulo"
              type="text"
              value={borrador.titulo}
              maxlength={limites.titulo}
              required
              aria-describedby={errores.titulo ? 'ayuda-titulo error-titulo' : 'ayuda-titulo'}
              aria-invalid={errores.titulo ? 'true' : undefined}
            />
            {errores.titulo ? (
              <p class="campo-error" id="error-titulo">
                {errores.titulo}
              </p>
            ) : null}
          </div>
          <div class="campo campo-ancho">
            <label for="cuerpo" id="etiqueta-cuerpo">
              Texto de la propuesta
            </label>
            <p class="bajada" id="ayuda-cuerpo">
              Hasta {miles(limites.cuerpo)} caracteres. Las direcciones web se muestran como texto, sin enlace.
              <noscript>
                {' '}
                Para dar formato, escribí ## al comienzo de un subtítulo, **negrita**, _cursiva_, un guion al comienzo de
                cada elemento de una lista y &gt; al comienzo de una cita.
              </noscript>
            </p>
            <div class="editor-texto">
            {/* La barra solo funciona con el editor visual: el script la muestra. */}
            <div class="barra-formato" role="toolbar" aria-label="Formato del texto" aria-controls="cuerpo" data-barra-de="cuerpo" hidden>
              {BOTONES_DE_FORMATO.map((b) => (
                <button type="button" class="boton-formato" data-formato={b.estilo} aria-label={b.texto} title={b.ayuda} aria-pressed="false">
                  {iconoDeFormato(b.icono)}
                </button>
              ))}
            </div>
            <textarea
              id="cuerpo"
              name="cuerpo"
              rows={16}
              maxlength={limites.cuerpo}
              required
              data-editor
              aria-describedby={errores.cuerpo ? 'ayuda-cuerpo error-cuerpo' : 'ayuda-cuerpo'}
              aria-invalid={errores.cuerpo ? 'true' : undefined}
            >
              {borrador.cuerpo}
            </textarea>
            </div>
            {errores.cuerpo ? (
              <p class="campo-error" id="error-cuerpo">
                {errores.cuerpo}
              </p>
            ) : null}
          </div>
          <div class="campo campo-ancho">
            <label for="vinculos">Propuestas que mencionás (opcional)</label>
            <p class="bajada" id="ayuda-vinculos">
              Números de otras propuestas, separados por espacios o comas, como #8KF2. Hasta {limites.vinculos}.
            </p>
            <input
              id="vinculos"
              name="vinculos"
              type="text"
              value={borrador.vinculos}
              autocapitalize="characters"
              spellcheck={false}
              aria-describedby={errores.vinculos ? 'ayuda-vinculos error-vinculos' : 'ayuda-vinculos'}
              aria-invalid={errores.vinculos ? 'true' : undefined}
            />
            {errores.vinculos ? (
              <ul class="campo-error" id="error-vinculos">
                {errores.vinculos.map((e) => (
                  <li>{e}</li>
                ))}
              </ul>
            ) : null}
            <BuscadorDeVinculos busqueda={props.vinculables} mencionadas={leerVinculos(borrador.vinculos).ids} />
          </div>
          <p>
            Al revisarla, un revisor automático controla el lenguaje, no las ideas. Para eso, el texto se envía a{' '}
            {T.proveedorRevisor}, sin ningún dato de tu identidad. Si está bien, vas a ver cómo queda antes de publicarla.
          </p>
          <div class="paso-acciones">
            <button type="submit" name="accion" value="revisar" class="boton boton-primario" data-espera="Revisando el lenguaje…">
              Revisar la propuesta
            </button>
            <a href={destinoDeVuelta(borrador.desde)}>Cancelar</a>
          </div>
        </form>
      </section>
    </Pagina>
  );
}

/** Una propuesta mencionada, con su título, para comprobar que el número es el correcto. */
export interface PropuestaMencionada {
  id: string;
  titulo: string;
}

/** Vista previa: la propuesta aprobada por el revisor, como va a quedar publicada. */
export function PaginaVistaPrevia(props: {
  contexto: ContextoDeVista;
  borrador: Borrador;
  mencionadas: PropuestaMencionada[];
  cupo: EstadoDelCupo;
}) {
  const { borrador, cupo } = props;
  return (
    <Pagina {...props.contexto} titulo="Revisá tu propuesta" seccion="nueva" scripts={[SCRIPT_DE_LA_ESPERA]}>
      <section class="paso paso-vista-previa" aria-labelledby="t-paso">
        <h1 id="t-paso">Revisá tu propuesta antes de publicarla</h1>
        <p>El revisor de lenguaje no encontró problemas. Así se va a ver; una vez publicada no se puede editar ni borrar.</p>
        <article class="panel propuesta vista-previa" aria-label="Vista previa de la propuesta">
          <h2 class="prop-titulo">{borrador.titulo.trim()}</h2>
          <div class="cuerpo">{raw(renderizarCuerpo(borrador.cuerpo.trim()))}</div>
          <section class="vinculos" aria-labelledby="t-menciona">
            <h3 id="t-menciona">Propuestas que menciona</h3>
            {props.mencionadas.length === 0 ? (
              <p class="vacio">Ninguna.</p>
            ) : (
              <ul class="lista-vinculos">
                {props.mencionadas.map((m) => (
                  <li>
                    <span class="vinc-tit">
                      <span class="pid">{mostrarIdentificador(m.id)}</span> {m.titulo}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </article>
        <NotaDelCupo cupo={cupo} />
        <form class="paso-acciones" action="/propuestas/nueva" method="post" data-espera>
          <BorradorOculto borrador={borrador} />
          <button type="submit" name="accion" value="publicar" class="boton boton-primario" data-espera="Publicando…">
            Publicar la propuesta
          </button>
          <button type="submit" name="accion" value="editar" class="boton">
            Seguir editando
          </button>
        </form>
      </section>
    </Pagina>
  );
}
