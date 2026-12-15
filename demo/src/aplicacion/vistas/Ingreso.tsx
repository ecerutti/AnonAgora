// Pantallas del ingreso (F-AP-02), de "Mi identidad" (P-0028) y de las funciones que todavía
// no están disponibles. Los textos son los de `textos_para_el_ciudadano.md`, sección "Ingreso".
import { TEXTOS_DEL_DESPLIEGUE as T } from '../textos_del_despliegue';
import { AVISO_DEL_NAVEGADOR, AVISO_SIN_JAVASCRIPT, CampoDeFrase, SCRIPT_DE_LA_FRASE } from './Onboarding';
import { Pagina, type ContextoDeVista } from './Pagina';

export type AvisoDelIngreso = 'credenciales' | 'inactividad' | 'sin_hash';

/** F-AP-02, paso 1. Ningún campo viene cargado (P-0005). */
export function PaginaIngreso({ contexto, aviso }: { contexto: ContextoDeVista; aviso?: AvisoDelIngreso | undefined }) {
  return (
    <Pagina {...contexto} titulo="Ingresar" seccion="ingresar" scripts={[SCRIPT_DE_LA_FRASE]}>
      <section class="panel paso" aria-labelledby="t-paso">
        <h1 id="t-paso">Ingresar</h1>
        {aviso === 'inactividad' ? (
          <p class="nota" role="status">
            La sesión se cerró por inactividad. Para seguir, volvé a ingresar.
          </p>
        ) : null}
        <p>Ingresá con tu identidad anónima y tu frase secreta.</p>
        <noscript>
          <p class="nota">{AVISO_SIN_JAVASCRIPT}</p>
        </noscript>
        {aviso === 'credenciales' ? (
          <p class="campo-error" role="alert">
            La identidad anónima o la frase secreta no son correctas. Revisalas y probá de nuevo.
          </p>
        ) : null}
        {aviso === 'sin_hash' ? (
          <p class="campo-error" role="alert">
            {AVISO_SIN_JAVASCRIPT}
          </p>
        ) : null}
        <form class="campos" action="/ingresar" method="post" data-frase="ingreso">
          <div class="campo">
            <label for="identidad">Identidad anónima</label>
            <input
              id="identidad"
              name="identidad"
              type="text"
              autocomplete="off"
              autocapitalize="none"
              spellcheck={false}
              maxlength={64}
              required
              aria-describedby="identidad-ayuda"
            />
            <p id="identidad-ayuda" class="bajada">
              Por ejemplo, Lobo Azul 714. Podés escribirla sin mayúsculas, sin acentos y sin espacios.
            </p>
          </div>
          <CampoDeFrase id="frase" etiqueta="Frase secreta" />
          <p class="campo-error" role="alert" hidden data-frase-error></p>
          <p class="bajada">{AVISO_DEL_NAVEGADOR}</p>
          <input type="hidden" name="hash" value="" />
          <div class="paso-acciones">
            <button type="submit" class="boton boton-primario">
              Ingresar
            </button>
          </div>
        </form>
        <ul class="enlaces">
          <li>
            <a href="/ingresar/credenciales-olvidadas">¿Olvidaste tus credenciales?</a>
          </li>
          <li>
            <a href={contexto.urlEmisor}>Todavía no tengo una identidad anónima</a>
          </li>
        </ul>
      </section>
    </Pagina>
  );
}

/** Pantalla informativa (H-4): no hay recuperación de credenciales. */
export function PaginaCredencialesOlvidadas({ contexto }: { contexto: ContextoDeVista }) {
  return (
    <Pagina {...contexto} titulo="Si olvidaste tu identidad anónima o tu frase secreta" seccion={null}>
      <section class="panel paso" aria-labelledby="t-paso">
        <h1 id="t-paso">Si olvidaste tu identidad anónima o tu frase secreta</h1>
        <p>
          No hay forma de recuperarlas. La plataforma no guarda tu frase secreta ni qué identidad anónima corresponde a
          cada persona, así que nadie puede restablecerlas ni decirte cuáles son.
        </p>
        <h2>Antes de darlas por perdidas, tené en cuenta</h2>
        <ul class="puntos">
          <li>
            <strong>La identidad anónima</strong> se forma con un animal, un color o una cualidad y un número, como
            “Lobo Azul 714”. No importan las mayúsculas, los acentos ni los espacios.
          </li>
          <li>
            <strong>La frase secreta</strong> tampoco distingue mayúsculas, acentos ni signos de puntuación. Sí importan
            las palabras y su orden.
          </li>
        </ul>
        <h2>Si no las recordás</h2>
        <ul class="puntos">
          <li>
            Vas a poder obtener una identidad nueva cuando pasen {T.cooldown} desde que obtuviste la anterior. Al
            verificar tu identidad, el registro te indica la fecha.
          </li>
          <li>
            La identidad anterior no se anula: sus propuestas y sus apoyos se mantienen, pero no vas a poder volver a
            usarla.
          </li>
        </ul>
        <ul class="enlaces">
          <li>
            <a href="/ingresar">Volver a ingresar</a>
          </li>
          <li>
            <a href={contexto.urlEmisor}>Obtener una identidad nueva</a>
          </li>
        </ul>
      </section>
    </Pagina>
  );
}

/** "Mi identidad" (P-0028): el pseudónimo aparece recién cuando el ciudadano lo pide. */
export function PaginaMiIdentidad({ contexto, pseudonimo }: { contexto: ContextoDeVista; pseudonimo?: string | undefined }) {
  return (
    <Pagina {...contexto} titulo="Mi identidad" seccion="identidad">
      <section class="panel paso" aria-labelledby="t-paso">
        <h1 id="t-paso">Mi identidad</h1>
        <p>
          Tu identidad anónima no queda a la vista mientras usás la plataforma, porque es la mitad de lo que te permite
          ingresar.
        </p>
        {pseudonimo !== undefined ? (
          <>
            <p class="identidad" role="status">
              {pseudonimo}
            </p>
            <p class="paso-acciones">
              <a class="boton" href="/mi-identidad">
                Ocultar
              </a>
            </p>
          </>
        ) : (
          <form class="paso-acciones" action="/mi-identidad" method="post">
            <button type="submit" class="boton boton-primario">
              Mostrar mi identidad anónima
            </button>
          </form>
        )}
      </section>
    </Pagina>
  );
}

/** Funciones con sesión que la demo todavía no tiene: crear propuestas y apoyar. */
export function PaginaNoDisponible({ contexto, funcion }: { contexto: ContextoDeVista; funcion: 'crear' | 'apoyar' }) {
  const titulo = funcion === 'crear' ? 'Crear propuestas todavía no está disponible' : 'Apoyar propuestas todavía no está disponible';
  return (
    <Pagina {...contexto} titulo="Todavía no disponible" seccion={funcion === 'crear' ? 'nueva' : null}>
      <section class="panel paso" aria-labelledby="t-paso">
        <h1 id="t-paso">{titulo}</h1>
        <p>Esta parte de la demostración se está construyendo. Por ahora podés recorrer las propuestas publicadas.</p>
        <p class="paso-acciones">
          <a href="/">Ir a las propuestas</a>
        </p>
      </section>
    </Pagina>
  );
}
