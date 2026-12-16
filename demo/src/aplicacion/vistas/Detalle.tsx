// Detalle de una propuesta (F-AP-06; guía visual, "Detalle de una propuesta") y aviso de
// retiro. El aviso usa la misma plantilla, sin estilo propio, pero no es una propuesta: no
// muestra apoyos, relevancia ni señales, ni ofrece ninguna acción (P-0033).
import { raw } from 'hono/html';
import { mostrarIdentificador } from '../dominio/identificadores';
import type { AvisoDeRetiro, DetalleDePropuesta, PropuestaVinculada } from '../dominio/detalle';
import type { FilaDelRanking } from '../dominio/listado';
import { renderizarCuerpo } from './cuerpo';
import { fechaISO, fechaLarga } from './fechas';
import { Senal } from './Iconos';
import type { ResultadoDeApoyo } from '../dominio/sesiones';
import { Pagina, type ContextoDeVista } from './Pagina';
import { TextosExplicativos } from './TextosExplicativos';

const apoyos = (n: number) => `${n} ${n === 1 ? 'apoyo' : 'apoyos'}`;

function Ficha({ p }: { p: FilaDelRanking }) {
  return (
    <dl class="datos">
      <div>
        <dt>Número</dt>
        <dd class="pid-dato">{mostrarIdentificador(p.id)}</dd>
      </div>
      <div>
        <dt>Publicada</dt>
        <dd>
          <time datetime={fechaISO(p.fechaPublicacion)}>{fechaLarga(p.fechaPublicacion)}</time>
        </dd>
      </div>
      <div>
        <dt>Apoyos</dt>
        <dd class="dato-fuerte">{p.apoyos}</dd>
      </div>
      <div>
        <dt>Relevancia</dt>
        <dd>
          {p.relevancia}{' '}
          <button class="info" type="button" popovertarget="tip-rel" aria-label="Qué es la relevancia">
            ?
          </button>
        </dd>
      </div>
      <div>
        <dt>Señales</dt>
        <dd class="dato-senales">
          {p.tendencia ? <Senal senal="tendencia" /> : null}
          {p.emergente ? <Senal senal="emergente" /> : null}
          {p.tendencia || p.emergente ? null : 'Ninguna'}{' '}
          <button class="info" type="button" popovertarget="tip-sen" aria-label="Qué significan las señales">
            ?
          </button>
        </dd>
      </div>
    </dl>
  );
}

/**
 * Estado del apoyo del ciudadano a la propuesta (F-AP-07): si la apoya y, si acaba de dar o
 * retirar su apoyo, el resultado, que se muestra una sola vez.
 */
export interface EstadoDelApoyo {
  apoya: boolean;
  aviso?: ResultadoDeApoyo;
}

export const SCRIPT_DE_LA_CONFIRMACION = '/estaticos/aplicacion/js/confirmacion.js';
const DIALOGO_DE_RETIRO_DE_APOYO = 'dlg-retiro';

/** Textos de la confirmación del retiro (H-8), en el diálogo y en su página sin JavaScript. */
export const CONFIRMACION_DEL_RETIRO_DE_APOYO = {
  titulo: '¿Retirar tu apoyo?',
  texto: 'La propuesta va a tener un apoyo menos en el conteo público. Podés volver a apoyarla cuando quieras.',
  confirmar: 'Retirar mi apoyo',
  cancelar: 'Cancelar',
};

/** Formulario que confirma el retiro: lo envían el diálogo y la página de confirmación. */
export function FormularioDeRetiroDeApoyoConfirmado({ id }: { id: string }) {
  return (
    <form action={`/propuestas/${id}/apoyo/retiro`} method="post">
      <input type="hidden" name="confirmado" value="si" />
      <button class="boton boton-primario" type="submit">
        {CONFIRMACION_DEL_RETIRO_DE_APOYO.confirmar}
      </button>
    </form>
  );
}

/** Diálogo modal de la confirmación del retiro (guía visual, "Diálogo de confirmación"). */
function DialogoDeRetiroDeApoyo({ id }: { id: string }) {
  return (
    <dialog id={DIALOGO_DE_RETIRO_DE_APOYO} class="dialogo" aria-labelledby="t-dlg-retiro" aria-describedby="d-dlg-retiro">
      <h2 id="t-dlg-retiro">{CONFIRMACION_DEL_RETIRO_DE_APOYO.titulo}</h2>
      <p id="d-dlg-retiro">{CONFIRMACION_DEL_RETIRO_DE_APOYO.texto}</p>
      <div class="dialogo-acciones">
        <FormularioDeRetiroDeApoyoConfirmado id={id} />
        <form method="dialog">
          <button class="boton" type="submit">
            {CONFIRMACION_DEL_RETIRO_DE_APOYO.cancelar}
          </button>
        </form>
      </div>
    </dialog>
  );
}

const AVISOS_DEL_APOYO: Record<ResultadoDeApoyo, string> = {
  registrado: 'Tu apoyo quedó registrado.',
  retirado: 'Retiraste tu apoyo.',
};

/** Control del apoyo (F-AP-07): apoyar, o retirar el apoyo con confirmación (H-8). */
function ControlDelApoyo({ id, apoyo }: { id: string; apoyo: EstadoDelApoyo }) {
  const aviso = apoyo.aviso ? (
    <p class={`aviso-apoyo aviso-apoyo-${apoyo.aviso}`} role="status">
      {AVISOS_DEL_APOYO[apoyo.aviso]}
    </p>
  ) : null;
  if (!apoyo.apoya) {
    return (
      <>
        {aviso}
        <form action={`/propuestas/${id}/apoyo`} method="post">
          <button class="boton boton-primario" type="submit">
            Apoyar esta propuesta
          </button>
        </form>
      </>
    );
  }
  return (
    <>
      {aviso ?? <p class="aviso-apoyo">Apoyás esta propuesta.</p>}
      {/* Sin JavaScript, el servidor pide la confirmación en una página propia. */}
      <form action={`/propuestas/${id}/apoyo/retiro`} method="post" data-confirmar={DIALOGO_DE_RETIRO_DE_APOYO}>
        <button class="boton" type="submit">
          Retirar mi apoyo
        </button>
      </form>
    </>
  );
}

/** Con sesión, apoyar y crear una vinculada; sin sesión, la invitación a ingresar o registrarse (H-1). */
function Acciones({ id, contexto, apoyo }: { id: string; contexto: ContextoDeVista; apoyo?: EstadoDelApoyo }) {
  if (!contexto.sesion) {
    return (
      <div class="acciones">
        <p class="nota-accion">
          Para apoyar esta propuesta o crear una vinculada,{' '}
          <a href="/ingresar">ingresá con tu identidad anónima</a> o <a href={contexto.urlEmisor}>registrate</a>.
        </p>
      </div>
    );
  }
  return (
    <div class="acciones">
      {apoyo ? <ControlDelApoyo id={id} apoyo={apoyo} /> : null}
      <a class="boton" href={`/propuestas/nueva?vinculo=${id}`}>
        Crear una propuesta vinculada
      </a>
      {apoyo ? (
        <p class="nota-accion">
          {apoyo.apoya
            ? 'Podés retirar tu apoyo cuando quieras. Nadie puede ver quiénes apoyaron.'
            : 'Tu apoyo se suma al conteo público. Nadie puede ver quiénes apoyaron.'}
        </p>
      ) : null}
    </div>
  );
}

function ListaDeVinculos({ filas, vacia }: { filas: PropuestaVinculada[]; vacia: string }) {
  if (filas.length === 0) return <p class="vacio">{vacia}</p>;
  return (
    <ul class="lista-vinculos">
      {filas.map((f) => (
        <li>
          <span class="vinc-tit">
            <span class="pid">{mostrarIdentificador(f.id)}</span> <a href={`/propuestas/${f.id}`}>{f.titulo}</a>
          </span>
          <span class="vinc-dato">{f.apoyos === null ? 'Retirada' : apoyos(f.apoyos)}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Detalle de una propuesta vigente. `apoyo` es el estado del apoyo del ciudadano, cuando hay
 * sesión; `publicada`, si el ciudadano acaba de publicarla (F-AP-08, paso 7).
 */
export function PaginaDetalle(props: {
  contexto: ContextoDeVista;
  detalle: DetalleDePropuesta;
  apoyo?: EstadoDelApoyo;
  publicada?: boolean;
}) {
  const { contexto, detalle, apoyo } = props;
  const p = detalle.propuesta;
  const conDialogo = contexto.sesion && apoyo?.apoya === true;
  return (
    <Pagina
      {...contexto}
      titulo={p.titulo}
      seccion="propuestas"
      senales
      scripts={conDialogo ? [SCRIPT_DE_LA_CONFIRMACION] : undefined}
    >
      <p class="volver">
        <a href="/">Volver a las propuestas</a>
      </p>
      {props.publicada ? (
        <div class="aviso-publicacion" role="status">
          <p>
            <strong>Tu propuesta quedó publicada.</strong> Se muestra sin autor y ya cuenta con tu apoyo. No se puede
            editar ni borrar.
          </p>
        </div>
      ) : null}
      <article class="propuesta" aria-labelledby="t-prop">
        <header class="prop-cab">
          <h1 id="t-prop" class="prop-titulo">
            {p.titulo}
          </h1>
          <Ficha p={p} />
        </header>
        <Acciones id={p.id} contexto={contexto} apoyo={apoyo} />
        <div class="cuerpo">{raw(renderizarCuerpo(detalle.cuerpo))}</div>
        <section class="vinculos" aria-label="Propuestas vinculadas">
          <h2>Propuestas que menciona</h2>
          <ListaDeVinculos filas={detalle.menciona} vacia="Ninguna." />
          <h2>Propuestas que la mencionan</h2>
          <ListaDeVinculos filas={detalle.laMencionan} vacia="Todavía ninguna." />
        </section>
      </article>
      <TextosExplicativos />
      {conDialogo ? <DialogoDeRetiroDeApoyo id={p.id} /> : null}
    </Pagina>
  );
}

/**
 * Aviso de retiro (P-0023, P-0033): número, textos de la causal, fecha del retiro y las
 * propuestas que lo mencionan. Lo mismo con sesión o sin ella: no hay acciones ni invitación.
 */
export function PaginaAvisoDeRetiro({ contexto, aviso }: { contexto: ContextoDeVista; aviso: AvisoDeRetiro }) {
  return (
    <Pagina {...contexto} titulo={aviso.titulo} seccion="propuestas">
      <p class="volver">
        <a href="/">Volver a las propuestas</a>
      </p>
      <article class="propuesta" aria-labelledby="t-prop">
        <header class="prop-cab">
          <h1 id="t-prop" class="prop-titulo">
            {aviso.titulo}
          </h1>
          <dl class="datos">
            <div>
              <dt>Número</dt>
              <dd class="pid-dato">{mostrarIdentificador(aviso.id)}</dd>
            </div>
            <div>
              <dt>Retirada</dt>
              <dd>
                <time datetime={fechaISO(aviso.fechaRetiro)}>{fechaLarga(aviso.fechaRetiro)}</time>
              </dd>
            </div>
          </dl>
        </header>
        <div class="cuerpo">{raw(renderizarCuerpo(aviso.cuerpo))}</div>
        <section class="vinculos" aria-label="Propuestas vinculadas">
          <h2>Propuestas que la mencionan</h2>
          <ListaDeVinculos filas={aviso.laMencionan} vacia="Ninguna." />
        </section>
      </article>
    </Pagina>
  );
}

/** Confirmación del retiro sin JavaScript (H-8): el servidor la pide si el retiro no llega confirmado. */
export function PaginaConfirmarRetiroDeApoyo({ contexto, id, titulo }: { contexto: ContextoDeVista; id: string; titulo: string }) {
  return (
    <Pagina {...contexto} titulo={CONFIRMACION_DEL_RETIRO_DE_APOYO.titulo} seccion="propuestas">
      <section class="panel paso" aria-labelledby="t-paso">
        <h1 id="t-paso">{CONFIRMACION_DEL_RETIRO_DE_APOYO.titulo}</h1>
        <p>
          <span class="pid">{mostrarIdentificador(id)}</span> {titulo}
        </p>
        <p>{CONFIRMACION_DEL_RETIRO_DE_APOYO.texto}</p>
        <div class="paso-acciones">
          <FormularioDeRetiroDeApoyoConfirmado id={id} />
          <a href={`/propuestas/${id}`}>{CONFIRMACION_DEL_RETIRO_DE_APOYO.cancelar}</a>
        </div>
      </section>
    </Pagina>
  );
}
