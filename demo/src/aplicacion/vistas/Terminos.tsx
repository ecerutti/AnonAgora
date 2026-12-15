// Términos y condiciones (`textos_para_el_ciudadano.md`) con los valores y bloques de la demo
// (`textos_de_la_demo.md`). La misma pantalla sirve para la consulta pública y para la
// aceptación del onboarding (F-AP-01, paso 6), que agrega los botones al final.
import { TEXTOS_DEL_DESPLIEGUE as T } from '../textos_del_despliegue';
import { Pagina, type ContextoDeVista } from './Pagina';

function fechaLarga(iso: string): string {
  const [anio, mes, dia] = iso.split('-').map(Number) as [number, number, number];
  return new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(anio, mes - 1, dia)),
  );
}

export interface AceptacionDeTerminos {
  /** El ciudadano ya había aceptado una versión anterior. */
  versionNueva: boolean;
}

export function PaginaTerminos({ contexto, aceptacion }: { contexto: ContextoDeVista; aceptacion?: AceptacionDeTerminos }) {
  return (
    <Pagina {...contexto} titulo="Términos y condiciones" seccion={null}>
      <article class="panel legal" aria-labelledby="t-tyc">
        <h1 id="t-tyc">Términos y condiciones</h1>
        <p class="bajada">
          Versión {T.tcVersion}, vigente desde el {fechaLarga(T.tcVigencia)}.
        </p>
        {aceptacion?.versionNueva ? (
          <p class="nota" role="status">
            Actualizamos los términos y condiciones. Para seguir participando, leelos y aceptalos.
          </p>
        ) : null}

        <div class="recuadro" role="note">
          <p>
            <strong>Esta es una demostración.</strong> Estos términos son un ejemplo de los que tendría un
            despliegue real de la plataforma y no constituyen un acuerdo legal. Todo el contenido inicial es
            ficticio. No ingreses datos personales reales.
          </p>
        </div>

        <h2>1. El servicio</h2>
        <p>
          Esta plataforma permite a las personas publicar propuestas y apoyar las de otras personas sin mostrar su
          identidad real. Es un termómetro social: sus resultados no son vinculantes ni obligan a ninguna
          autoridad.
        </p>

        <h2>2. Quién puede participar</h2>
        <p>
          Participan personas que verificaron su identidad real con {T.verificadores}. Con esa verificación
          obtienen una <strong>identidad anónima</strong>, un nombre como “Lobo Azul 714” sin vínculo con su nombre
          real, y eligen una frase secreta para ingresar con ella.
        </p>

        <h2>3. Tu identidad anónima y tu frase secreta</h2>
        <ul>
          <li>Tu identidad anónima y tu frase secreta son tu credencial. Quien las conozca puede participar en tu nombre.</li>
          <li>
            La frase secreta no se guarda en la plataforma y <strong>no se puede recuperar ni restablecer</strong>{' '}
            por ningún medio.
          </li>
          <li>
            Una identidad anónima no se puede dar de baja, ni a tu pedido ni por decisión de quien administra la
            plataforma. Si obtenés una identidad nueva después de {T.cooldown}, la anterior no se anula.
          </li>
          <li>Cuidar tu credencial es tu responsabilidad.</li>
        </ul>

        <h2>4. Reglas de participación</h2>
        <ul>
          <li>Cada identidad puede apoyar una vez cada propuesta y retirar su apoyo cuando quiera.</li>
          <li>Cada identidad puede publicar hasta {T.cupoAnual} propuestas cada 365 días.</li>
          <li>
            <strong>Las propuestas publicadas no se pueden editar ni borrar</strong>, tampoco a pedido de quien las
            escribió. Para continuar o mejorar una idea se crea una propuesta nueva vinculada.
          </li>
          <li>
            Antes de publicar, un revisor automático evalúa el lenguaje de la propuesta. No evalúa las ideas. Si
            el revisor no está disponible, la publicación no es posible hasta que vuelva a estarlo.
          </li>
          <li>
            <strong>
              El texto de cada propuesta se envía, antes de publicarse, a un servicio externo de moderación (
              {T.proveedorRevisor})
            </strong>
            , que lo conserva hasta {T.retencionProveedorRevisor}. Solo se envía el texto de la propuesta, sin datos
            de tu identidad.
          </li>
        </ul>

        <h2>5. Contenido que no está permitido</h2>
        <p>Sos responsable de lo que publicás. No publiques:</p>
        <ul>
          <li>contenido ilegal según la ley aplicable;</li>
          <li>amenazas contra personas concretas;</li>
          <li>datos personales de otras personas;</li>
          <li>contenido que infrinja derechos de terceros, como derechos de autor.</li>
        </ul>
        <p>
          El revisor automático controla la forma del lenguaje. Que una propuesta lo supere no significa que su
          contenido sea lícito.
        </p>

        <h2>6. Retiro de propuestas</h2>
        <p>
          No hay moderación editorial: nadie revisa ni aprueba las propuestas. Una propuesta publicada solo puede
          retirarse por estas causales legales:
        </p>
        <ul>
          {T.catalogoDeCausales.map((c) => (
            <li>{c}</li>
          ))}
        </ul>
        <p>
          El retiro lo ejecuta quien administra la plataforma ante una orden judicial, o por iniciativa propia ante
          contenido manifiestamente ilegal. Cuando se retira una propuesta, se eliminan su contenido, sus apoyos y
          los vínculos que declaraba. En su lugar queda un aviso con la causal, que conserva su número para que los
          vínculos de otras propuestas sigan funcionando.
        </p>

        <h2>7. Qué datos se guardan</h2>
        <p>
          <strong>Al verificar tu identidad</strong>, el componente que emite las identidades anónimas guarda un
          valor derivado de tu CUIT o CUIL, que no permite recuperar el número. Los usa solo para que cada persona
          tenga una sola identidad por vez. Ese componente no guarda nada que permita vincular la identidad anónima
          con vos. Guarda esos datos por grupos, mezclados con los de otras personas que se registraron en los
          mismos días, para que el momento de tu registro no te distinga.
        </p>
        <p>
          <strong>En la plataforma</strong> se guarda:
        </p>
        <ul>
          <li>
            tu identidad anónima y un valor derivado de tu frase secreta que permite verificarla, pero no la frase;
          </li>
          <li>
            una clave generada al azar y cifrada con tu frase secreta, que la plataforma solo puede usar mientras
            tenés la sesión abierta, para reconocer tus apoyos y tu límite de propuestas;
          </li>
          <li>si completaste el tutorial y qué versión de estos términos aceptaste;</li>
          <li>
            tus propuestas, <strong>sin indicar quién las escribió</strong>;
          </li>
          <li>
            para controlar el límite de propuestas, el día de cada publicación del último año,{' '}
            <strong>sin tu identidad</strong> y sin indicar cuál publicaste;
          </li>
          <li>
            tus apoyos, <strong>sin tu identidad</strong>;
          </li>
          <li>
            registros técnicos de funcionamiento, sin tu dirección IP ni tu identidad anónima, que se borran a los{' '}
            {T.retencionLogs}.
          </li>
        </ul>
        <p>Las copias de seguridad de la base de datos se conservan {T.retencionBackups}.</p>

        <h2>8. Límites de la protección de tu identidad</h2>
        <p>
          La plataforma está diseñada para separar tu identidad real de lo que hacés en ella. Esa protección tiene
          límites que tenés que conocer:
        </p>
        <ul>
          <li>
            <strong>El servicio de verificación</strong> ({T.verificadores}) puede saber que te verificaste para
            usar esta plataforma. No recibe información sobre lo que hacés en ella.
          </li>
          <li>
            <strong>Lo que escribís podría identificarte</strong> si dejas detalles personales o información que le
            permita a alguien reconocerte.
          </li>
          <li>
            <strong>Cuando hay poca actividad</strong>, tu participación queda menos mezclada con la de los demás.
            Las protecciones que dependen de mezclar tu actividad con la de otras personas son más débiles en esos
            momentos. Lo mismo pasa con tu registro: los datos de tu verificación se guardan mezclados con los de
            quienes se registraron en los mismos días, y si fueron pocas personas, esa mezcla protege menos.
          </li>
          <li>
            <strong>Tu dispositivo y tu conexión</strong> quedan fuera del alcance de la plataforma. Quien tenga
            acceso a tu dispositivo o a tu navegador, o tu proveedor de internet, puede saber que usás este sitio.
          </li>
          <li>
            <strong>El diseño no protege frente a que todos los responsables del sistema se pongan de acuerdo</strong>{' '}
            para identificarte, ni frente a alguien que controle por completo su infraestructura.
          </li>
          <li>
            <strong>Modo de diagnóstico.</strong> Si quien administra la plataforma activa este modo para resolver
            un problema técnico, todas las pantallas muestran un aviso visible, los registros técnicos son más
            detallados y la plataforma te pide confirmación antes de cada acción.
          </li>
          <li>
            <strong>Frente a un requerimiento legal</strong>, quien administra la plataforma puede retirar una
            propuesta según la sección 6. La plataforma no guarda quién escribió cada propuesta.
          </li>
        </ul>

        <h2>9. Disponibilidad</h2>
        <p>
          El servicio puede no estar disponible en algunos momentos. La sesión se cierra sola después de{' '}
          {T.expiracionSesion} sin actividad, sin aviso previo, y se pierde lo que no hayas publicado.
        </p>

        <h2>10. Cambios en estos términos</h2>
        <p>
          Si estos términos cambian, la próxima vez que ingreses te vamos a mostrar el texto nuevo. Para seguir
          participando vas a tener que aceptarlos. Si no los aceptás, no vas a poder participar, pero tus propuestas
          y tus apoyos anteriores se mantienen.
        </p>

        <h2 id="sobre-esta-demostracion">11. Sobre esta demostración</h2>
        <ul>
          <li>
            <strong>La verificación de identidad es simulada.</strong> Las pantallas de ARCA y ANSES son una
            reproducción y aceptan CUIL ficticios que empiezan con 99. Por eso una misma persona puede obtener varias
            identidades, y los conteos de apoyos no representan personas reales.
          </li>
          <li>
            <strong>Las propuestas iniciales y sus apoyos son ficticios</strong>, y se agregan periódicamente apoyos
            ficticios para mostrar cómo se mueve el ranking.
          </li>
          <li>
            <strong>No escribas datos personales reales.</strong> Las copias de seguridad de la base de datos se
            conservan {T.retencionBackups}.
          </li>
          <li>
            <strong>El revisor de lenguaje es real:</strong> el texto de tus propuestas se envía a{' '}
            {T.proveedorRevisor} como se describe en la sección 4.
          </li>
          <li>
            <strong>La demo puede reiniciarse sin aviso</strong>, y en ese caso se pierden las identidades,
            propuestas y apoyos creados.
          </li>
          <li>La demo se ofrece como está, sin garantías de disponibilidad ni de funcionamiento.</li>
        </ul>
        {aceptacion ? (
          <form class="paso-acciones" action="/terminos/aceptar" method="post">
            <button type="submit" class="boton boton-primario" name="decision" value="acepto">
              Acepto
            </button>
            <button type="submit" class="boton" name="decision" value="no_acepto">
              No acepto
            </button>
          </form>
        ) : null}
      </article>
    </Pagina>
  );
}
