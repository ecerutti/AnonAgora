// Los tres avisos obligatorios (guía visual, "Avisos obligatorios"), en este orden:
// modo debug, simulación de AUTENTICAR y contenido ficticio. Son franjas sin botón para
// cerrarlas y se distinguen por color y por texto.

export interface PropsAvisos {
  /** Modo debug activo (P-0020, H-3). */
  debug: boolean;
  /** Pantallas simuladas de AUTENTICAR (DP-0001); solo en el emisor. */
  simulacion?: boolean;
  /** Aviso de contenido ficticio (DI-0003); solo en la aplicación. Es el destino de su enlace. */
  sobreLaDemostracion?: string;
}

export function Avisos({ debug, simulacion = false, sobreLaDemostracion }: PropsAvisos) {
  if (!debug && !simulacion && !sobreLaDemostracion) return null;
  return (
    <div class="avisos">
      {debug ? (
        <div class="b-debug">
          <p>
            <strong>Modo debug activo</strong>: el sistema está registrando información adicional de
            diagnóstico. Antes de cada acción te vamos a pedir confirmación.
          </p>
        </div>
      ) : null}
      {simulacion ? (
        <div class="b-simulacion" role="note">
          {/* Texto fijo de simulacion_autenticar.md, precedido por el ícono de advertencia. */}
          <p>
            <svg class="ico-aviso" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M12 2.8 1.8 20.6h20.4L12 2.8z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
              <path d="M12 9.4v5.2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
              <circle cx="12" cy="17.6" r="1.3" fill="currentColor" />
            </svg>
            <strong>SIMULACIÓN</strong>: esta es una reproducción de la interfaz real con fines demostrativos. No
            ingresés datos personales reales.
          </p>
        </div>
      ) : null}
      {sobreLaDemostracion ? (
        <div class="b-ficticio">
          <p>
            <strong>Demostración</strong>: las propuestas iniciales y su actividad son ficticias.{' '}
            <a href={sobreLaDemostracion}>Sobre esta demostración</a>
          </p>
        </div>
      ) : null}
    </div>
  );
}
