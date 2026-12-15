// Pantallas del onboarding (F-AP-01): frase secreta, tutorial y mensajes. Los textos son los de
// `design/aplicaciones/participacion_ciudadana/textos_para_el_ciudadano.md`.
import type { Child } from 'hono/jsx';
import type { MinimosDeLaFrase } from '../dominio/frase';
import { TEXTOS_DEL_DESPLIEGUE as T } from '../textos_del_despliegue';
import { Icono } from './Iconos';
import { Pagina, type ContextoDeVista } from './Pagina';

export const SCRIPT_DE_LA_FRASE = '/estaticos/aplicacion/js/frase.js';
/** El navegador ofrece guardar lo que se escribe en un campo de contraseña, y no hay forma de impedirlo. */
export const AVISO_DEL_NAVEGADOR =
  'Si tu navegador ofrece guardar tu identidad anónima o tu frase secreta, no aceptes: cualquiera que use este dispositivo podría ingresar con ellas.';
export const AVISO_SIN_JAVASCRIPT =
  'Para registrarte o ingresar necesitás activar JavaScript en tu navegador. Tu frase secreta se transforma en tu dispositivo antes de enviarse, y así la plataforma nunca la recibe.';

/** Campo de frase secreta con su botón para mostrarla. No lleva `name`: la frase nunca se envía. */
export function CampoDeFrase(props: { id: string; etiqueta: string }) {
  return (
    <div class="campo">
      <label for={props.id}>{props.etiqueta}</label>
      <div class="campo-con-boton">
        <input id={props.id} type="password" autocomplete="off" autocapitalize="none" spellcheck={false} required data-frase-campo />
        <button type="button" class="boton" data-mostrar={props.id} aria-pressed="false">
          Mostrar
        </button>
      </div>
    </div>
  );
}

/** F-AP-01, paso 2: definición de la frase secreta. */
export function PaginaFrase(props: { contexto: ContextoDeVista; pseudonimo: string; minimos: MinimosDeLaFrase; sinHash: boolean }) {
  const { minimos } = props;
  return (
    <Pagina {...props.contexto} titulo="Elegí tu frase secreta" seccion={null} scripts={[SCRIPT_DE_LA_FRASE]}>
      <section class="panel paso" aria-labelledby="t-paso">
        <p class="nota">
          Tu identidad anónima: <strong>{props.pseudonimo}</strong>
        </p>
        <h1 id="t-paso">Elegí tu frase secreta</h1>
        <p>
          Tu frase secreta es como una contraseña, pero más larga y más fácil de recordar: una oración de al menos{' '}
          {minimos.palabras} palabras y {minimos.caracteres} caracteres que tenga sentido para vos. Por ejemplo, “mi
          perro come pizza los jueves” (no uses este ejemplo).
        </p>
        <ul class="puntos">
          <li>
            <strong>Elegí una frase que puedas recordar sin anotarla.</strong> Si la anotás, quien encuentre la nota
            puede usar tu identidad.
          </li>
          <li>
            Intentá no usar frases conocidas, como refranes, letras de canciones o citas, ni datos tuyos que otras
            personas que te conozcan puedan adivinar.
          </li>
          <li>No uses una frase que ya uses en otros sitios.</li>
          <li>{AVISO_DEL_NAVEGADOR}</li>
        </ul>
        <noscript>
          <p class="nota">{AVISO_SIN_JAVASCRIPT}</p>
        </noscript>
        {props.sinHash ? (
          <p class="campo-error" role="alert">
            {AVISO_SIN_JAVASCRIPT}
          </p>
        ) : null}
        <form
          class="campos"
          action="/registro/frase"
          method="post"
          data-frase="registro"
          data-min-palabras={String(minimos.palabras)}
          data-min-caracteres={String(minimos.caracteres)}
        >
          <CampoDeFrase id="frase" etiqueta="Frase secreta" />
          <CampoDeFrase id="frase-repetida" etiqueta="Repetí tu frase secreta" />
          <p class="campo-error" role="alert" hidden data-frase-error></p>
          <input type="hidden" name="hash" value="" />
          <p>
            <strong>Si la perdés, no hay forma de recuperarla.</strong> Nadie puede restablecerla. Vas a poder obtener
            una identidad nueva recién {T.cooldown} después de haber obtenido esta, y no vas a poder volver a usar
            esta.
          </p>
          <div class="paso-acciones">
            <button type="submit" class="boton boton-primario">
              Crear mi identidad
            </button>
          </div>
        </form>
      </section>
    </Pagina>
  );
}

/** El registro pendiente venció, o el ticket ya no vale (P-0026). */
export function PaginaRegistroVencido({ contexto }: { contexto: ContextoDeVista }) {
  return (
    <Pagina {...contexto} titulo="El registro venció" seccion={null}>
      <section class="panel paso" aria-labelledby="t-paso">
        <h1 id="t-paso">El registro venció</h1>
        <p>Pasó demasiado tiempo y el registro venció. No se creó ninguna identidad. Podés empezar de nuevo.</p>
        <p class="paso-acciones">
          <a href={contexto.urlEmisor}>Empezar de nuevo</a>
        </p>
      </section>
    </Pagina>
  );
}

const PANTALLAS_DEL_TUTORIAL: { titulo: string; cuerpo: () => Child }[] = [
  {
    titulo: 'Un termómetro social',
    cuerpo: () => (
      <p>
        Esta plataforma es un espacio para que la ciudadanía proponga ideas, acompañe las de otras personas y vea qué
        propuestas reúnen más apoyo.
      </p>
    ),
  },
  {
    titulo: 'Apoyar',
    cuerpo: () => (
      <>
        <p>La forma más simple de participar es apoyar propuestas que ya existen.</p>
        <ul class="puntos">
          <li>Cada propuesta se apoya con un solo botón. No hay votos negativos ni puntajes (estrellitas).</li>
          <li>Podés retirar tu apoyo cuando quieras.</li>
          <li>La cantidad de apoyos de cada propuesta es pública, pero no se puede ver quienes dieron su apoyo.</li>
        </ul>
      </>
    ),
  },
  {
    titulo: 'Crear una propuesta',
    cuerpo: () => (
      <>
        <p>
          Antes de crear una propuesta, buscá si alguien ya planteó algo parecido. Muchas veces la mejor forma de
          participar es sumar tu apoyo a una idea que ya existe.
        </p>
        <ul class="puntos">
          <li>
            Podés publicar hasta {T.cupoAnual} propuestas cada 365 días. Cada propuesta ocupa un lugar durante 365 días
            desde que la publicás.
          </li>
          <li>Una propuesta publicada no se puede editar ni borrar. Revisala bien antes de publicar.</li>
          <li>
            Si querés mejorar o continuar una idea existente, podés crear una propuesta nueva vinculada a la original.
          </li>
          <li>
            Un revisor automático controla el lenguaje (insultos, agresiones), no las ideas. Si encuentra un problema,
            te lo indica antes de publicar.
          </li>
        </ul>
      </>
    ),
  },
  {
    titulo: 'Cómo leer el ranking',
    cuerpo: () => (
      <>
        <p>
          Las propuestas se ordenan por <strong>relevancia</strong>. La propuesta más relevante se muestra primero.
          Junto a la relevancia siempre ves la cantidad real de apoyos.
        </p>
        <ul class="puntos puntos-senales">
          <li>
            <Icono senal="tendencia" />
            <span>
              <strong>Tendencia:</strong> está reuniendo muchos apoyos en las últimas 48 horas.
            </span>
          </li>
          <li>
            <Icono senal="emergente" />
            <span>
              <strong>Emergente:</strong> se publicó hace menos de 7 días y suma apoyos más rápido que el promedio.
            </span>
          </li>
        </ul>
        <p>Cuando hay poca actividad en la plataforma, estas dos señales no se muestran.</p>
      </>
    ),
  },
  {
    titulo: 'Tu identidad',
    cuerpo: () => (
      <ul class="puntos">
        <li>
          Tus propuestas se publican <strong>sin autor</strong>: no muestran tu identidad anónima ni ningún dato tuyo.
        </li>
        <li>
          Para ingresar necesitás tu identidad anónima y tu frase secreta. Solo vos ves tu identidad anónima; no la
          compartas.
        </li>
        <li>
          <strong>Tu frase secreta no se puede recuperar.</strong> Nadie puede restablecerla. Si la perdés, vas a poder
          obtener una identidad nueva recién {T.cooldown} después de haber obtenido esta.
        </li>
        <li>
          La sesión se cierra sola después de {T.expiracionSesion} sin actividad, sin aviso previo. Lo que estabas
          escribiendo y no publicaste se pierde.
        </li>
        <li>Cuando escribas una propuesta, evitá detalles personales que te hagan reconocible.</li>
      </ul>
    ),
  },
  {
    titulo: 'Antes de empezar',
    cuerpo: () => (
      <p>
        Para terminar, te vamos a pedir que leas y aceptes los términos y condiciones. Ahí se explica con más detalle
        qué datos se guardan, qué límites tiene la protección de tu identidad y en qué casos una propuesta puede
        retirarse.
      </p>
    ),
  },
];

export const PASOS_DEL_TUTORIAL = PANTALLAS_DEL_TUTORIAL.length;

/** F-AP-01, paso 5: tutorial. Se avanza con "Siguiente" y se puede volver; no se puede saltear. */
export function PaginaTutorial(props: { contexto: ContextoDeVista; paso: number }) {
  const pantalla = PANTALLAS_DEL_TUTORIAL[props.paso - 1]!;
  const ultimo = props.paso === PASOS_DEL_TUTORIAL;
  return (
    <Pagina {...props.contexto} titulo={pantalla.titulo} seccion={null} senales={props.paso === 4}>
      <section class="panel paso" aria-labelledby="t-paso">
        <p class="bajada">
          Paso {props.paso} de {PASOS_DEL_TUTORIAL}
        </p>
        <h1 id="t-paso">{pantalla.titulo}</h1>
        {pantalla.cuerpo()}
        <div class="paso-acciones">
          {ultimo ? (
            <form action="/tutorial" method="post">
              <button type="submit" class="boton boton-primario">
                Siguiente
              </button>
            </form>
          ) : (
            <a class="boton boton-primario" href={`/tutorial?paso=${props.paso + 1}`}>
              Siguiente
            </a>
          )}
          {props.paso > 1 ? (
            <a class="boton" href={`/tutorial?paso=${props.paso - 1}`}>
              Anterior
            </a>
          ) : null}
        </div>
      </section>
    </Pagina>
  );
}

/** El ciudadano no aceptó los términos: la sesión ya se cerró (F-AP-01, F-AP-03). */
export function PaginaTerminosRechazados({ contexto }: { contexto: ContextoDeVista }) {
  return (
    <Pagina {...contexto} titulo="Términos y condiciones" seccion={null}>
      <section class="panel paso" aria-labelledby="t-paso">
        <h1 id="t-paso">No aceptaste los términos y condiciones</h1>
        <p>
          Para participar es necesario aceptar los términos y condiciones. Tu identidad anónima ya está creada: cuando
          quieras, volvé a ingresar con tu identidad anónima y tu frase secreta y te los vamos a mostrar de nuevo.
        </p>
        <p class="paso-acciones">
          <a href="/ingresar">Ir a ingresar</a>
        </p>
      </section>
    </Pagina>
  );
}
