// Detalle de una propuesta (F-AP-06; guía visual, "Detalle de una propuesta"). Una propuesta
// retirada usa la misma plantilla: solo cambia su contenido (P-0023).
import { raw } from 'hono/html';
import { mostrarIdentificador } from '../dominio/identificadores';
import type { DetalleDePropuesta } from '../dominio/detalle';
import type { FilaDelRanking } from '../dominio/listado';
import { renderizarCuerpo } from './cuerpo';
import { fechaISO, fechaLarga } from './fechas';
import { Senal } from './Iconos';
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

/** Con sesión, apoyar y crear una vinculada; sin sesión, la invitación a ingresar o registrarse (H-1). */
function Acciones({ id, contexto }: { id: string; contexto: ContextoDeVista }) {
  if (!contexto.sesion) {
    return (
      <div class="acciones">
        <p class="nota-accion">
          Para apoyar esta propuesta o crear una vinculada, <a href="/ingresar">ingresá con tu identidad anónima</a> o{' '}
          <a href={contexto.urlEmisor}>registrate</a>.
        </p>
      </div>
    );
  }
  return (
    <div class="acciones">
      <form action={`/propuestas/${id}/apoyo`} method="post">
        <button class="boton boton-primario" type="submit">
          Apoyar esta propuesta
        </button>
      </form>
      <a class="boton" href={`/propuestas/nueva?vinculo=${id}`}>
        Crear una propuesta vinculada
      </a>
      <p class="nota-accion">Tu apoyo se suma al conteo público. Nadie puede ver quiénes apoyaron.</p>
    </div>
  );
}

function ListaDeVinculos({ filas, vacia }: { filas: FilaDelRanking[]; vacia: string }) {
  if (filas.length === 0) return <p class="vacio">{vacia}</p>;
  return (
    <ul class="lista-vinculos">
      {filas.map((f) => (
        <li>
          <span class="vinc-tit">
            <span class="pid">{mostrarIdentificador(f.id)}</span> <a href={`/propuestas/${f.id}`}>{f.titulo}</a>
          </span>
          <span class="vinc-dato">{apoyos(f.apoyos)}</span>
        </li>
      ))}
    </ul>
  );
}

export function PaginaDetalle({ contexto, detalle }: { contexto: ContextoDeVista; detalle: DetalleDePropuesta }) {
  const p = detalle.propuesta;
  return (
    <Pagina {...contexto} titulo={p.titulo} seccion="propuestas" senales>
      <p class="volver">
        <a href="/">Volver a las propuestas</a>
      </p>
      <article class="propuesta" aria-labelledby="t-prop">
        <header class="prop-cab">
          <h1 id="t-prop" class="prop-titulo">
            {p.titulo}
          </h1>
          <Ficha p={p} />
        </header>
        <Acciones id={p.id} contexto={contexto} />
        <div class="cuerpo">{raw(renderizarCuerpo(detalle.cuerpo))}</div>
        <section class="vinculos" aria-label="Propuestas vinculadas">
          <h2>Propuestas que menciona</h2>
          <ListaDeVinculos filas={detalle.menciona} vacia="Ninguna." />
          <h2>Propuestas que la mencionan</h2>
          <ListaDeVinculos filas={detalle.laMencionan} vacia="Todavía ninguna." />
        </section>
      </article>
      <TextosExplicativos />
    </Pagina>
  );
}
