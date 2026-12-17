# Guía visual de la demo

Especificación visual de las pantallas del emisor de identidades y de la aplicación de participación ciudadana de la demo. Las decisiones con alternativas están en DP-0003 (dirección visual, relación entre servicios, título y señales del ranking) y DI-0004 (herramienta de diseño y alojamiento de recursos). Este documento las concreta en valores, componentes y reglas de uso. La maqueta de referencia del listado y del detalle está en `demo/design/maqueta/`; ante cualquier diferencia, prevalece esta guía.

La guía no cubre las pantallas simuladas de AUTENTICAR: reproducen la interfaz del proveedor (`demo/design/capa_de_identidad/simulacion_autenticar.md`). De ellas solo define el banner de simulación.

## Principios

- **Pantallas de trabajo, no de presentación.** El listado y la ficha de una propuesta son las pantallas centrales: densidad pareja, tablas antes que tarjetas, sin cabeceras promocionales ni imágenes decorativas.
- **Un solo acento.** El color de acento marca la acción principal, la sección actual y los estados seleccionados. Nada más usa el acento: ni los títulos, ni los números de propuesta, ni los bordes.
- **Una sola acción principal por pantalla**, con botón relleno. Las demás acciones son botones con borde o enlaces.
- **El color nunca es el único medio.** Toda señal, aviso o estado tiene texto.
- **Contraste AA** en texto y controles, aunque la demo solo exige nivel A (`i18n_y_a11y.md`).
- **Todo mediante tokens.** Colores, tipografías y espaciados se toman de los tokens de esta guía; ninguna regla usa valores sueltos.

## Tokens

Los valores están en OKLCH. Los nombres son los de la hoja de estilos de la maqueta, generada con hallmark (DI-0004).

### Color

| Token | Valor | Uso |
|---|---|---|
| `--color-paper` | `oklch(95.4% 0.005 262)` | Fondo de la página |
| `--color-paper-2` | `oklch(97.9% 0.003 262)` | Cabecera de tabla, fila al pasar el cursor, ficha de datos |
| `--color-paper-3` | `oklch(99.5% 0.002 262)` | Paneles, barra superior, campos, pie |
| `--color-ink` | `oklch(20.8% 0.015 262)` | Texto principal; fondo del aviso de contenido ficticio |
| `--color-ink-2` | `oklch(30% 0.02 262)` | Texto de navegación |
| `--color-muted` | `oklch(44.6% 0.026 262)` | Texto secundario, etiquetas, números de propuesta |
| `--color-rule` | `oklch(88.1% 0.009 262)` | Filetes y bordes de paneles |
| `--color-field` | `oklch(55.1% 0.023 264)` | Borde de campos y botones secundarios (3:1 sobre los paneles) |
| `--color-accent` | `oklch(45% 0.15 262)` | Acento de la aplicación: azul tinta |
| `--color-accent-deep` | `oklch(35% 0.12 262)` | Acento al pasar el cursor; texto sobre `--color-accent-soft` |
| `--color-accent-soft` | `oklch(94.5% 0.025 262)` | Sección actual, mensaje de bienvenida, filtros abiertos |
| `--color-accent-edge` | `oklch(82% 0.07 262)` | Borde de elementos con fondo `--color-accent-soft` |
| `--color-accent-ink` | `oklch(99.5% 0.002 262)` | Texto sobre el acento |
| `--color-focus` | `oklch(49.5% 0.199 261)` | Anillo de foco |
| `--color-focus-on-dark` | `oklch(78% 0.1 255)` | Anillo de foco sobre las franjas oscuras |
| `--color-debug` | `oklch(37.3% 0.141 26)` | Fondo del banner del modo debug |
| `--color-on-dark` | `oklch(99.5% 0.002 258)` | Texto sobre fondos oscuros |
| `--color-on-dark-2` | `oklch(92% 0.006 258)` | Texto secundario sobre fondos oscuros |
| `--color-simulacion` | `oklch(86% 0.13 85)` | Fondo del banner de simulación de AUTENTICAR (texto en `--color-ink`) |
| `--color-error` | `oklch(52% 0.19 27)` | Mensajes de error de campos y formularios |
| `--color-success` | `oklch(50% 0.12 150)` | Confirmación de una acción completada |

Señales del ranking (P-0010):

| Token | Valor | Uso |
|---|---|---|
| `--color-tendencia` | `oklch(60% 0.2 38)` | Llama |
| `--color-tendencia-luz` | `oklch(85% 0.15 75)` | Interior de la llama |
| `--color-tendencia-suave` | `oklch(94% 0.04 60)` | Fondo de la pastilla "Tendencia" |
| `--color-tendencia-tinta` | `oklch(40% 0.1 50)` | Texto de la pastilla "Tendencia" |
| `--color-emergente` | `oklch(52% 0.15 148)` | Hoja y tallo del brote |
| `--color-emergente-luz` | `oklch(78% 0.16 135)` | Hoja clara del brote |
| `--color-emergente-suave` | `oklch(94.5% 0.045 140)` | Fondo de la pastilla "Emergente" |
| `--color-emergente-tinta` | `oklch(38% 0.09 145)` | Texto de la pastilla "Emergente" |

Acento del emisor (DP-0003, Decisión 2): grafito. Reemplaza los cuatro tokens de acento en las pantallas del emisor; el resto de los tokens es común.

| Token | Valor |
|---|---|
| `--color-accent` | `oklch(33% 0.035 250)` |
| `--color-accent-deep` | `oklch(22% 0.02 250)` |
| `--color-accent-soft` | `oklch(92.5% 0.014 250)` |
| `--color-accent-edge` | `oklch(80% 0.02 250)` |

### Tipografía

- **Texto:** Atkinson Hyperlegible Next, pesos 400 (texto), 600 (botones, etiquetas, datos) y 700 (títulos y nombre del sitio). No se usan otros pesos. La cursiva (400 y 700) se usa solo para el énfasis dentro del cuerpo de una propuesta y del editor.
- **Números e identificadores:** Atkinson Hyperlegible Mono, pesos 400 y 600. Se usa solo para la relevancia, los apoyos, el número de propuesta (`#7QX4`), el conteo de resultados y los URLs del cuerpo de una propuesta. Las palabras que acompañan a un número ("55 apoyos") van en la tipografía del texto.
- Ambas se alojan en el servidor de la demo (DI-0004), con `font-display: swap` y sin negritas ni itálicas sintetizadas (`font-synthesis: none`): por eso la cursiva tiene sus propios archivos.
- **Escala** (razón 1,2): `--text-xs` 0,75rem, `--text-sm` 0,875rem, `--text-md` 1rem, `--text-lg` 1,2rem, `--text-xl` 1,44rem, `--text-2xl` 1,728rem y `--text-3xl` 2,074rem.
- **Usos:** el título de una propuesta va en `--text-3xl`, el título de una pantalla en `--text-2xl` y los títulos de sección en `--text-lg`. El texto corriente va en `--text-md`, con interlineado 1,5. El cuerpo de una propuesta va en 1,125rem, con interlineado 1,65 y un ancho máximo de 40rem. Las etiquetas y textos secundarios van en `--text-sm`.
- Los títulos usan `text-wrap: balance`. No hay textos en mayúsculas con espaciado ancho ni etiquetas anunciadoras sobre los títulos.

### Espaciado, forma y movimiento

- **Espaciado:** `--space-3xs` 2px, `--space-2xs` 4px, `--space-xs` 8px, `--space-sm` 12px, `--space-md` 16px, `--space-lg` 24px, `--space-xl` 40px, `--space-2xl` 64px y `--space-3xl` 96px.
- **Radios:** paneles 8px (`--radius-card`), controles 6px (`--radius-control`) y pastillas completamente redondeadas (`--radius-pill`).
- **Medidas:** controles de 40px de alto (`--control`) con área táctil de al menos 44px. El contenido tiene un ancho máximo de 76rem (`--ancho`) y la ficha lateral del detalle mide 19rem (`--ficha`).
- **Sombras:** solo `--shadow-pop` (`0 12px 32px` en tinta al 18%), para los textos explicativos y los diálogos. Los paneles no tienen sombra, solo borde.
- **Movimiento:** solo transiciones de color de 120ms (`--dur-micro`) en controles. Con `prefers-reduced-motion` no hay transiciones.

## Estructura de pantalla

De arriba hacia abajo:

1. **Enlace para saltar al contenido**, visible solo con el foco del teclado.
2. **Avisos**, en este orden: banner del modo debug (si está activo), banner de simulación (solo en las pantallas simuladas) y aviso de contenido ficticio (solo en la aplicación).
3. **Barra superior** en `--color-paper-3` con filete inferior. Contiene el nombre del sitio, precedido por un cuadrado de 14px en el color de acento, y la navegación a la derecha.
4. **Contenido** (`<main>`), con un ancho máximo de 76rem.
5. **Pie** en `--color-paper-3`, en `--text-sm`, con los enlaces a los términos y condiciones y a la sección "Sobre esta demostración".

### Barra superior de la aplicación

- **Nombre del sitio** (DP-0003, Decisión 3): "Participación ciudadana" en peso 700 y "con identidad anónima" en peso 400 y `--color-muted`. En pantallas angostas el descriptor pasa a la línea siguiente.
- **Navegación:** Propuestas, Nueva propuesta, Mi identidad y Salir. Salir es un botón de un formulario que se envía por POST.
- **Sección actual:** fondo `--color-accent-soft`, texto `--color-accent-deep` en peso 600 y `aria-current="page"`.
- La barra no muestra el pseudónimo (P-0028).

### Barra superior del emisor

- Misma estructura, con el acento grafito.
- El nombre del sitio es "Emisión de identidad anónima".
- No tiene navegación: el recorrido del registro es lineal.
- No muestra el aviso de contenido ficticio, que es propio de la aplicación (DI-0003).

## Avisos obligatorios

Los tres son franjas de ancho completo, fijas en la parte superior y sin botón para cerrarlas. Se distinguen por color y por texto, de modo que nunca se confunden entre sí ni con un mensaje de la pantalla.

| Aviso | Fondo | Texto | Contenido |
|---|---|---|---|
| Modo debug (H-3) | `--color-debug` (rojo oscuro) | `--color-on-dark` | "**Modo debug activo**: el sistema está registrando información adicional de diagnóstico. Antes de cada acción te vamos a pedir confirmación." "Modo debug activo" va en una etiqueta invertida (fondo claro, texto rojo). |
| Simulación de AUTENTICAR | `--color-simulacion` (ámbar) | `--color-ink` | El texto fijo de `simulacion_autenticar.md`, tal cual, precedido por el ícono de advertencia: un SVG decorativo (`aria-hidden`) en `--color-ink`. |
| Contenido ficticio (DI-0003) | `--color-ink` (casi negro) | `--color-on-dark-2` | "**Demostración**: las propuestas iniciales y su actividad son ficticias." y un enlace "Sobre esta demostración". |

El texto de los avisos va en `--text-sm`. Los enlaces dentro de las franjas oscuras usan `--color-on-dark`, y el foco sobre ellas usa `--color-focus-on-dark`.

## Componentes

### Botones

- **Primario:** fondo `--color-accent`, texto `--color-accent-ink` en peso 600. Al pasar el cursor, `--color-accent-deep`; al presionar, `--color-ink`.
- **Secundario:** fondo `--color-paper-3`, borde de 1px en `--color-field`, texto `--color-ink`. Al pasar el cursor, `--color-paper`; al presionar, `--color-rule`.
- **Deshabilitado:** opacidad 0,55 y cursor no permitido.
- **Foco:** anillo de 2px en `--color-focus` con separación de 2px, visible de inmediato.
- Los textos de los botones no se cortan en dos líneas.

### Campos

- 40px de alto, fondo `--color-paper-3`, borde de 1px en `--color-field` y radio de 6px. Al pasar el cursor, el borde pasa a `--color-ink-2`.
- Cada campo tiene su etiqueta visible. Los grupos de filtros usan `<fieldset>` con `<legend>`.
- **Error:** borde y mensaje en `--color-error`, con el mensaje debajo del campo, asociado por `aria-describedby`.

### Mensaje de bienvenida (P-0028)

Panel con fondo `--color-accent-soft` y radio de 8px, al principio del contenido del listado, con `role="status"`. Es el único lugar donde el pseudónimo aparece sin que el ciudadano lo pida, en peso 700.

### Listado de propuestas

- **Encabezado:** título "Propuestas", la bajada en `--color-muted` y, a la derecha, el botón primario "Crear una propuesta".
- **Búsqueda:** va en la barra de resultados, a la derecha del conteo y antes de "Ordenar por", para no empujar el listado. Es un campo corto (15rem, el ancho disponible en el celular) con el texto de ejemplo "Buscar propuestas", el botón de la lupa pegado a su derecha y, pegado a la lupa, el botón de la búsqueda avanzada: solo el ícono `sliders` de Octicons, con "Búsqueda avanzada" como nombre accesible y texto emergente. Los tres forman un solo control, con el radio solo en los extremos. Con filtros activos, el ícono lleva su cantidad en una pastilla de `--color-accent`. La búsqueda avanzada es un `<details>`: el panel se despliega solo al tocar el ícono (que toma `--color-accent-soft` mientras está abierto), salvo que un filtro tenga un error, y ocupa una fila entera debajo de la barra, sobre `--color-paper-2` con filete y radio de control. Tiene los siete filtros de P-0019 en una grilla, más el de retiradas (P-0033) y el botón "Aplicar filtros". Los rangos son dos campos, "Desde" y "Hasta", lado a lado. Las casillas y los botones de opción miden 1,125rem, en `--color-accent`. Sin sesión, el grupo "Mis apoyos" está deshabilitado y lleva su explicación en `--text-sm` y `--color-muted`, como las ayudas de los demás filtros. Los errores van debajo de su grupo, en `--color-error`, con el borde de los campos en el mismo color. En el celular, el conteo ocupa la primera fila, el buscador con sus dos botones la segunda y el orden la tercera.
- **Acceso por número (P-0033):** cuando lo buscado es el número de una propuesta o de un aviso, entre el panel de búsqueda y los resultados va una nota en `--color-accent-soft` ("Propuesta con el número que buscaste:" o "Aviso de retiro con el número que buscaste:") con el número y el título como enlace.
- **Resultados de una búsqueda:** la misma barra y la misma tabla del listado. Junto al total de retiros, el enlace "Quitar la búsqueda y los filtros" en `--text-sm`. Sin resultados, la barra se mantiene y el mensaje va debajo. Con el filtro de retiradas, en lugar de la tabla va la lista de avisos de la vista de retiros, sin selector de orden.
- **Resultados:** un panel con una barra superior que contiene el conteo ("39 propuestas", en la tipografía de números, sin cortes de línea), a su lado el total de retiros en `--text-sm` y `--color-muted` ("1 propuesta retirada por causal legal", enlace a la vista de retiros; "Ninguna propuesta retirada", sin enlace, si no hay), y el selector de orden, seguida de la tabla del ranking a todo el ancho y la paginación (P-0033).
- **Vista de retiros (P-0033):** la misma estructura de página, con "Volver a las propuestas", el encabezado "Propuestas retiradas" con su bajada y un panel de resultados con el conteo y una lista de avisos: número, título con la causal y "Retirada el <fecha>" en `--text-sm`, separados por filetes como la lista de vínculos. Sin estilo propio.

### Tabla del ranking (P-0010)

Las columnas siguen el orden de P-0010: Relevancia, Propuesta, Apoyos y Señales. La cabecera va en `--color-paper-2`, `--text-sm`, peso 600 y `--color-muted`, sin mayúsculas.

- **Relevancia:** el número en la tipografía de números, `--text-lg` y peso 600. Debajo lleva una barra de 4,5rem × 4px: la pista en `--color-rule` y el relleno proporcional en `--color-accent`. La barra es decorativa (`aria-hidden`), porque el número ya da el valor.
- **Propuesta:** el número de propuesta (`#7QX4`) en la tipografía de números, `--text-sm` y `--color-muted`, seguido del título en 1,0625rem y peso 400. Toda la celda es el enlace a la propuesta. El título nunca se recorta.
- **Apoyos:** número alineado a la derecha, en la tipografía de números, `--text-lg` y peso 600.
- **Señales:** pastillas "Tendencia" y "Emergente" (ver más abajo).
- Las filas se separan con filetes en `--color-rule` y toman `--color-paper-2` al pasar el cursor.
- Las cabeceras Relevancia y Señales llevan el botón de texto explicativo.

### Señales (DP-0003, Decisión 4)

Pastilla completamente redondeada, en `--text-sm` y peso 600, con el ícono a la izquierda y el texto. Tendencia usa `--color-tendencia-suave` de fondo y `--color-tendencia-tinta` de texto; Emergente, los equivalentes de emergente. El ícono mide 1,4em y es decorativo (`aria-hidden`): el texto de la pastilla es lo que se anuncia.

Los íconos se definen una sola vez por página, como símbolos SVG, y se usan con `<use>`. El color principal es `currentColor` y el secundario, la variable `--ico-luz`:

```html
<symbol id="i-tend" viewBox="0 0 24 24"><g transform="translate(0 2)"><path d="M12 0.8C13.2 4 17.6 7 17.6 13a5.6 5.6 0 0 1-11.2 0c0-3 1.5-5 2.8-6.2 0 1.8.7 3 1.9 3.4C10.5 6.8 11 3.4 12 0.8z" fill="currentColor"/><path d="M12 11.2c1.3 1.3 2.4 2.6 2.4 4.4a2.4 2.4 0 0 1-4.8 0c0-1.6 1.1-3.1 2.4-4.4z" style="fill: var(--ico-luz)"/></g></symbol>
<symbol id="i-emer" viewBox="0 0 24 24"><path d="M12 21.5V11.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M12 13.2C12 8.9 9.1 6.4 4.2 6.4c0 4.5 3 6.8 7.8 6.8z" style="fill: var(--ico-luz)"/><path d="M12 11.4C12 7 14.7 3.6 19.8 3.6c0 4.9-3 7.8-7.8 7.8z" fill="currentColor"/></symbol>
```

Los mismos íconos acompañan a los filtros de señales.

### Textos explicativos (P-0010)

- Se abren con un botón circular "?" de 32px, con borde en `--color-field` y `aria-label` descriptivo ("Qué es la relevancia", "Qué significan las señales").
- Se muestran en un `popover` nativo, que se abre con clic, toque o teclado y se cierra con Escape o tocando fuera. No dependen de pasar el cursor.
- El panel es `--color-paper-3`, con radio de 8px, `--shadow-pop`, sin borde y un ancho máximo de 26rem.
- Los textos son los de P-0010, sin cambios.

### Detalle de una propuesta

Un panel de radio 8px con el título de la propuesta a todo el ancho. Debajo:

- **A la derecha, la ficha** (19rem de ancho). Es una lista de definiciones sobre `--color-paper-2`, con borde y radio de 8px:
  - una fila por dato (Número, Publicada, Apoyos, Relevancia y Señales), con la etiqueta a la izquierda en `--color-muted` y el valor a la derecha en peso 600;
  - los apoyos en `--text-2xl`, en la tipografía de números;
  - las señales debajo de su etiqueta, alineadas a la izquierda.

  Debajo de la ficha van, apilados y a todo su ancho, el botón primario "Apoyar esta propuesta", el secundario "Crear una propuesta vinculada" y la nota "Tu apoyo se suma al conteo público. Nadie puede ver quiénes apoyaron.".
- **A la izquierda, el cuerpo de la propuesta.** Debajo, separadas por un filete, las listas "Propuestas que menciona" y "Propuestas que la mencionan". Cada vínculo lleva el número de propuesta, el título como enlace y la cantidad de apoyos a la derecha. Una lista vacía muestra "Ninguna." o "Todavía ninguna." en `--color-muted`.
- La ficha flota a la derecha, de modo que el cuerpo y los vínculos siguen al texto sin esperar la altura de la ficha.
- **Volver:** el enlace "Volver a las propuestas" va sobre el panel, en `--text-md`, sin flecha.
- **URLs:** van como texto plano, no clickeable, en la tipografía de números, sobre `--color-paper`.

**Propuesta retirada (P-0023, P-0033):** usa la misma plantilla, sin color, ícono ni estilo propio. Cambia el contenido que define P-0023: el título "Propuesta removida por <causal>", el texto de la causal como cuerpo, la fecha del retiro y los vínculos entrantes. Como un aviso de retiro no participa (P-0033), la ficha no muestra apoyos, relevancia ni señales, y no hay acciones: ni apoyar ni crear una vinculada.

### Creación de una propuesta (F-AP-08)

- **Recordatorio, cupo agotado y editor** usan el panel de las pantallas de un solo paso (44rem). El recordatorio lleva el botón primario "Escribir mi propuesta" y el enlace "Buscar entre las propuestas"; la página de cupo agotado, la lista de fechas en que se libera cada lugar y el enlace para volver.
- **Nota del cupo:** en el editor y en la vista previa, en `--color-accent-soft` con radio de control, como las demás notas.
- **Editor:** los tres campos ocupan todo el ancho del panel, con la ayuda debajo de la etiqueta (`--text-sm`, `--color-muted`, hasta 65ch). El título usa la tipografía del texto; el campo de vínculos, la de números. El texto es un `<textarea>` de 16 líneas, redimensionable en alto. Los errores van debajo de cada campo en `--color-error`, con el borde del campo en el mismo color; los de vínculos, como lista.
- **Editor visual** (TipTap): con JavaScript, el campo del texto se reemplaza por un área editable que muestra el formato como va a quedar (subtítulos, negrita, cursiva, listas y citas con los mismos estilos que el cuerpo publicado), con el borde, el fondo y el foco de los campos. Sin JavaScript queda el `<textarea>` y la ayuda explica cómo escribir las marcas.
- **Barra de formato:** una franja en `--color-paper-2` pegada al borde superior del editor, con botones de 44px que llevan solo el ícono de Octicons (título, negrita, cursiva, lista, lista numerada, cita) y su nombre como `aria-label` y texto emergente. El botón del formato aplicado donde está el cursor se marca en `--color-accent-soft` (`aria-pressed`). Sin JavaScript está oculta.
- **Citas:** en el editor y en el cuerpo publicado, un recuadro en `--color-paper` con filete `--color-rule` en todo el borde, radio de control y texto en `--color-ink-2`.
- El editor no agrega un renglón vacío al final: un clic debajo del texto deja el cursor en el último renglón, y la barra aplica el formato ahí. Subtítulo, listas y cita son formatos de línea: se aplican a todo el renglón donde está el cursor o la selección, como en cualquier procesador de textos; el texto emergente del botón de subtítulo lo aclara. Cada renglón es un párrafo o un elemento de la lista: Enter, Shift+Enter y los saltos de línea que inserte el navegador o que lleguen al pegar crean un renglón nuevo, nunca un salto dentro del mismo párrafo.
- **Buscador de vínculos (H-12):** debajo del campo de vínculos, un recuadro en `--color-paper-2` con filete `--color-rule` y radio de control, con la etiqueta "Buscar una propuesta para mencionar", el campo de búsqueda y el botón secundario Buscar. Los resultados son una lista separada por filetes: número y título a la izquierda, los apoyos en `--text-sm` y `--color-muted`, y el botón secundario "Mencionar", que pasa a "Mencionada" y se deshabilita cuando el número ya está en el campo. En el celular, el título ocupa su propio renglón.
- **Mensajes del revisor:** un panel con borde `--color-error` sobre el formulario, con el título en `--text-lg` y `--color-error` y el texto de P-0011 o de P-0022. Lleva `role="alert"`.
- **Vista previa** (después de que el revisor aprobó el texto): el título de la pantalla y su bajada sobre un panel más ancho (52rem) con la propuesta como se va a publicar: título, cuerpo y "Propuestas que menciona" con número y título, sin la ficha ni las acciones. Debajo, la nota del cupo y los botones "Publicar la propuesta" (primario) y "Seguir editando" (secundario).
- **Espera:** mientras el servidor revisa o publica, el botón pulsado dice "Revisando el lenguaje…" o "Publicando…" y los botones del formulario quedan deshabilitados.
- **Propuesta publicada:** en el detalle, sobre el panel de la propuesta, un recuadro en `--color-accent-soft` con borde `--color-accent-edge`, como la bienvenida, con `role="status"`.

### Mi identidad (P-0028)

La pantalla muestra la identidad anónima cuando el ciudadano la pide, en un panel. Va en `--text-2xl`, peso 700 y la tipografía del texto, no la de números, porque es un nombre y no un código.

### Diálogo de confirmación (H-3 y H-8)

- Es un `<dialog>` modal, que sirve tanto para la confirmación genérica del modo debug como para la del retiro de apoyo.
- El panel es `--color-paper-3`, con radio de 8px, `--shadow-pop` y un ancho máximo de 28rem, sobre un fondo de tinta al 40%.
- Lleva un título en `--text-lg`, el texto y dos botones: el primario confirma y el secundario cancela. Escape cancela.
- El foco entra al diálogo y vuelve al control que lo abrió.

### Fin de la sesión (P-0027)

- Al vencer el plazo, el JavaScript reemplaza todo el contenido de la página antes de llevar a la pantalla de ingreso. No queda a la vista ningún dato de la sesión anterior, ni siquiera por un instante.
- La pantalla de ingreso puede mostrar el aviso genérico de cierre por inactividad en un panel de estado con `--color-accent-soft`, sin mencionar la identidad anónima.

## Estados

Toda región que muestra datos contempla sus estados. Como el HTML se genera en el servidor, no hay estados de carga visibles, salvo en las acciones que esperan al servidor; ahí el botón queda deshabilitado hasta la respuesta.

- **Vacío:** dentro del mismo panel, una frase que dice qué iría ahí y, si existe, la acción que lo llena.
- **Error:** dentro del mismo panel, qué falló y qué puede hacer el ciudadano, con `role="alert"`. Los textos de los fallos de servicios externos son los de P-0022 cuando estén redactados (H-7).
- **Completo:** como en las maquetas.

## Pantallas angostas

El punto de quiebre es 60rem.

- **Barra superior:** el nombre del sitio y la navegación pasan a dos líneas. Los enlaces conservan 44px de alto.
- **Listado:**
  - el botón "Crear una propuesta" pasa debajo del título;
  - el campo de búsqueda ocupa todo el ancho, con Buscar y Filtros juntos en la fila siguiente;
  - la barra de resultados pone el selector de orden debajo del conteo.
- **Tabla del ranking:** cada fila se vuelve un bloque. Arriba va el número y el título; debajo, la relevancia a la izquierda y los apoyos a la derecha ("70 apoyos"); al final, las señales. La cabecera de la tabla se oculta, pero se conserva el orden del HTML.
- **Detalle:** una sola columna. Van en orden el título, la ficha, las acciones, el cuerpo y los vínculos.

## Accesibilidad

- `lang="es-AR"` en el documento y estructura de títulos sin saltos.
- Regiones semánticas: `header`, `nav` con nombre, `main`, `search` y `footer`.
- Enlace para saltar al contenido.
- Foco visible en todos los controles, con `:focus-visible`, sin animación.
- Contraste AA en texto y 3:1 en bordes de campos y controles.
- Áreas táctiles de al menos 44px.
- El orden visual coincide con el orden del HTML; ninguna columna se reordena solo con CSS.
- Los textos explicativos se abren con teclado y toque.
- Las señales y los avisos tienen texto; los íconos y la barra de relevancia son decorativos.
- `html` y `body` llevan `overflow-x: clip`, y nada se desborda a 320px de ancho.
- Se respeta `prefers-reduced-motion`.

## Verificación con hallmark

Toda hoja de estilos de la demo empieza con la marca de hallmark (DI-0004). La marca declara `shape: app screen`, la profundidad de rediseño, el acento y sus excepciones. Antes de dar por terminado un cambio visual se corre:

```
node <hallmark>/skills/hallmark/scripts/sloplint.mjs <páginas> <hojas de estilo> --genre modern-minimal --scope app --render
```

con 0 fallas. Las excepciones vigentes, con su motivo en la marca, son:

- **49b:** el enlace de cada fila es el título de la propuesta, de hasta 200 caracteres, que no se recorta.
- **72:** el cuerpo plegado de los filtros dentro de `<details>`.
- **F4:** los botones "?" no son acciones.
- **23:** la barra de relevancia ocupa menos del 1% de la pantalla.
- **Falso positivo de formularios** descrito en DI-0004.

El banner de simulación no tiene excepciones: usa un ícono SVG en lugar del emoji y dos puntos en lugar de la raya, porque hallmark no admite excepciones a las reglas 30a (texto que empieza con un emoji) y 19 (rayas en el texto).

## Referencias

- DP-0003 — Dirección visual de la demo
- DI-0004 — Herramienta de diseño y recursos visuales de la demo
- DI-0003 — Datos iniciales de la demo (aviso de contenido ficticio)
- P-0010 — Ranking y visualización de propuestas
- P-0019 — Búsqueda y filtrado de propuestas
- P-0022 — Comportamiento ante fallos de servicios externos y componentes críticos
- P-0023 — Moderación de contenido y retiro de propuestas
- P-0027 — Actividad y expiración de la sesión
- P-0028 — Visibilidad del pseudónimo durante la sesión
- `notas/inventario_de_flujos_ui_ux.md` — resolución de H-3 y H-8
- `demo/design/maqueta/` — maqueta de referencia
- `demo/design/aplicaciones/participacion_ciudadana/i18n_y_a11y.md`
- `demo/design/aplicaciones/participacion_ciudadana/textos_de_la_demo.md`
- `demo/design/capa_de_identidad/simulacion_autenticar.md`
