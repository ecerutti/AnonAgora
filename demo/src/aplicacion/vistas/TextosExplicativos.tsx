// Textos explicativos de la relevancia y de las señales (P-0010, sin cambios), en popovers
// nativos que se abren con los botones "?" del listado y del detalle.
import { Icono } from './Iconos';

export function TextosExplicativos() {
  return (
    <>
      <div id="tip-rel" popover="auto" class="tip">
        <p>
          La relevancia refleja el interés ciudadano actual de cada propuesta. Combina la cantidad de apoyos
          recibidos con qué tan reciente es esa actividad. Una propuesta con menos apoyos puede tener mayor
          relevancia si está generando interés ahora, porque la plataforma busca mostrar lo que le importa a la
          ciudadanía hoy.
        </p>
      </div>
      <div id="tip-sen" popover="auto" class="tip">
        <p>
          <Icono senal="tendencia" /> <strong>Tendencia.</strong> Esta propuesta está en tendencia: está recibiendo un crecimiento de apoyos
          inusualmente alto en las últimas 48 horas.
        </p>
        <p>
          <Icono senal="emergente" /> <strong>Emergente.</strong> Esta propuesta es emergente: fue publicada recientemente y ya está
          generando un interés por encima del promedio.
        </p>
      </div>
    </>
  );
}
