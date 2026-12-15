// Pantallas del registro en el emisor (F-CI-01). Los textos son los de
// `design/aplicaciones/participacion_ciudadana/textos_para_el_ciudadano.md`, sección "Registro".
import type { Child } from 'hono/jsx';
import { diaLargo, type TextosDelEmisor } from '../textos_del_despliegue';
import { PaginaEmisor } from './Pagina';

export interface ContextoEmisor {
  urlAplicacion: string;
  debug: boolean;
  textos: TextosDelEmisor;
}

function Pantalla(props: { contexto: ContextoEmisor; titulo: string; children?: Child }) {
  return (
    <PaginaEmisor titulo={props.titulo} urlAplicacion={props.contexto.urlAplicacion} debug={props.contexto.debug}>
      {props.children}
    </PaginaEmisor>
  );
}

/** Paso 1: explicación de lo que va a pasar y botón para empezar. */
export function PaginaInicio({ contexto }: { contexto: ContextoEmisor }) {
  const { textos } = contexto;
  return (
    <Pantalla contexto={contexto} titulo="Cómo vas a participar">
      <section class="panel paso" aria-labelledby="t-paso">
        <h1 id="t-paso">Cómo vas a participar</h1>
        <p>
          Para participar necesitás una <strong>identidad anónima</strong>. Se crea en tres pasos:
        </p>
        <ol class="pasos">
          <li>
            <strong>Verificás que sos una persona real</strong> con {textos.verificadores}. Así cada persona tiene una
            sola identidad.
          </li>
          <li>
            <strong>Recibís un nombre</strong>, como “Lobo Azul 714”. Es tu identidad anónima: tu nombre dentro de la
            plataforma, sin vínculo con tu nombre real.
          </li>
          <li>
            <strong>Elegís una frase secreta</strong>, que funciona como tu contraseña.
          </li>
        </ol>
        <p>
          Funciona como la entrada a un edificio: en la puerta, un guardia controla tu documento y te da una pulsera con
          un número que no lleva tu nombre. Adentro participás con esa pulsera, y el guardia se queda afuera.
        </p>
        <p>
          Para ingresar a la plataforma vas a usar tu identidad anónima y tu frase secreta. La plataforma no guarda tu
          nombre ni tu número de CUIT o CUIL.
        </p>
        <p>Una vez creada tu identidad anónima, vas a poder obtener otra recién después de {textos.cooldown}.</p>
        <form class="paso-acciones" action="/registro/iniciar" method="post">
          <button type="submit" class="boton boton-primario">
            Empezar
          </button>
          <a href={`${contexto.urlAplicacion}/ingresar`}>Ya tengo una identidad anónima</a>
        </form>
      </section>
    </Pantalla>
  );
}

/** Paso 8: el pseudónimo propuesto, con la opción de generar otro. */
export function PaginaIdentidad(props: { contexto: ContextoEmisor; pseudonimo: string; colision: boolean }) {
  return (
    <Pantalla contexto={props.contexto} titulo="Esta es tu identidad anónima">
      <section class="panel paso" aria-labelledby="t-paso">
        <h1 id="t-paso">Esta es tu identidad anónima</h1>
        {props.colision ? (
          <p class="nota" role="status">
            Otra persona recibió esa identidad anónima mientras decidías. Te proponemos esta otra.
          </p>
        ) : null}
        <p class="identidad">{props.pseudonimo}</p>
        <p>Si no te gusta, podés generar otra. Cuando la aceptes, ya no se puede cambiar.</p>
        <ul class="puntos">
          <li>
            <strong>Recordala.</strong> La vas a necesitar, junto con tu frase secreta, cada vez que ingreses.
          </li>
          <li>Solo vos la vas a ver: no aparece en tus propuestas ni en tus apoyos.</li>
          <li>No la compartas ni la anotes. Es la mitad de lo que te permite ingresar.</li>
        </ul>
        <div class="paso-acciones">
          <form action="/registro/aceptar" method="post">
            <button type="submit" class="boton boton-primario">
              Aceptar esta identidad
            </button>
          </form>
          <form action="/registro/otra" method="post">
            <button type="submit" class="boton">
              Generar otra
            </button>
          </form>
        </div>
      </section>
    </Pantalla>
  );
}

/** Paso 9: la identidad se entregó; el botón lleva el ticket a la plataforma (P-0026). */
export function PaginaContinuacion(props: { contexto: ContextoEmisor; pseudonimo: string; ticket: string }) {
  const { contexto } = props;
  return (
    <Pantalla contexto={contexto} titulo="Falta elegir tu frase secreta">
      <section class="panel paso" aria-labelledby="t-paso">
        <h1 id="t-paso">Falta elegir tu frase secreta</h1>
        <p>
          Tu identidad anónima es <strong>{props.pseudonimo}</strong>. Recordala: la vas a necesitar cada vez que
          ingreses.
        </p>
        <p>
          Falta el último paso, que se hace en la plataforma: elegir tu frase secreta. Tu identidad queda creada recién
          cuando la elijas.
        </p>
        <p>
          Tenés {contexto.textos.plazoRegistroPendiente} para hacerlo. Si pasa ese tiempo, vas a tener que empezar el
          registro de nuevo.
        </p>
        {/* El ticket viaja en el cuerpo del pedido, nunca en la dirección (P-0026). */}
        <form class="paso-acciones" action={`${contexto.urlAplicacion}/registro/continuar`} method="post">
          <input type="hidden" name="ticket" value={props.ticket} />
          <button type="submit" class="boton boton-primario">
            Continuar
          </button>
        </form>
      </section>
    </Pantalla>
  );
}

/** Paso 6: la persona ya obtuvo una identidad y su cool-down sigue vigente (H-5). */
export function PaginaIdentidadYaEmitida(props: { contexto: ContextoEmisor; finDelCoolDown: string }) {
  return (
    <Pantalla contexto={props.contexto} titulo="Ya tenés una identidad anónima">
      <section class="panel paso" aria-labelledby="t-paso">
        <h1 id="t-paso">Ya tenés una identidad anónima</h1>
        <p>
          Con tu verificación ya se creó una identidad anónima. Vas a poder obtener otra a partir del{' '}
          <strong>{diaLargo(props.finDelCoolDown)}</strong>.
        </p>
        <ul class="puntos">
          <li>Si conservás tu identidad anónima y tu frase secreta, ingresá con ellas.</li>
          <li>
            Si las perdiste, no hay forma de recuperarlas. El sistema no guarda qué identidad anónima corresponde a cada
            persona, así que no puede mostrártela ni restablecerla.
          </li>
        </ul>
        <p class="paso-acciones">
          <a href={`${props.contexto.urlAplicacion}/ingresar`}>Ir a ingresar</a>
        </p>
      </section>
    </Pantalla>
  );
}

/** Paso 6: la persona tiene otro registro ya entregado, a la espera de su frase secreta (P-0032). */
export function PaginaRegistroEnCurso({ contexto }: { contexto: ContextoEmisor }) {
  return (
    <Pantalla contexto={contexto} titulo="Ya tenés un registro en curso">
      <section class="panel paso" aria-labelledby="t-paso">
        <h1 id="t-paso">Ya tenés un registro en curso</h1>
        <p>
          Con tu verificación ya se empezó otro registro, que está esperando que elijas tu frase secreta. Volvé a la
          pestaña o al dispositivo donde lo empezaste y completalo ahí.
        </p>
        <p>
          Si ya no podés volver a ese registro, esperá a que venza: tarda {contexto.textos.vencimientoEmisionPendiente}{' '}
          como máximo. Después vas a poder empezar de nuevo.
        </p>
        <p class="paso-acciones">
          <a href="/">Volver al inicio</a>
        </p>
      </section>
    </Pantalla>
  );
}

export type AvisoDelRegistro = 'vencido' | 'reemplazado' | 'falla';

const AVISOS: Record<AvisoDelRegistro, { titulo: string; texto: string; error: boolean }> = {
  vencido: {
    titulo: 'El registro venció',
    texto: 'Pasó demasiado tiempo y el registro venció. No se creó ninguna identidad. Podés empezar de nuevo.',
    error: false,
  },
  reemplazado: {
    titulo: 'Este registro quedó sin efecto',
    texto: 'Este registro quedó sin efecto porque empezaste otro después. Seguí en el más reciente, o empezá de nuevo.',
    error: false,
  },
  falla: {
    titulo: 'No pudimos registrar tu identidad anónima',
    texto:
      'No pudimos registrar tu identidad anónima. Probá de nuevo en unos minutos. No se creó ninguna identidad, así que podés volver a empezar cuando quieras.',
    error: true,
  },
};

/** Mensajes del registro: vencimiento, reemplazo por otro registro (P-0032) y fallas (P-0022). */
export function PaginaAviso(props: { contexto: ContextoEmisor; aviso: AvisoDelRegistro; reintento?: string }) {
  const aviso = AVISOS[props.aviso];
  return (
    <Pantalla contexto={props.contexto} titulo={aviso.titulo}>
      <section
        class={`panel paso${aviso.error ? ' estado-error' : ''}`}
        role={aviso.error ? 'alert' : undefined}
        aria-labelledby="t-paso"
      >
        <h1 id="t-paso">{aviso.titulo}</h1>
        <p>{aviso.texto}</p>
        <p class="paso-acciones">
          {props.reintento ? <a href={props.reintento}>Volver a intentar</a> : null}
          <a href="/">Empezar de nuevo</a>
        </p>
      </section>
    </Pantalla>
  );
}
