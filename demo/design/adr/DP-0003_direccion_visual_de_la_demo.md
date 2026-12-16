# DP-0003 — Dirección visual de la demo

**Estado:** Parcialmente supersedido por P-0033

## Contexto

La demo tiene dos servicios con pantallas propias, el emisor de identidades y la aplicación de participación ciudadana (DI-0002), y hasta ahora no tenía ninguna decisión sobre su aspecto. Era la última decisión de diseño pendiente antes de empezar el desarrollo (`notas/estado_del_trabajo.md`, ítem 5).

Varias restricciones ya estaban fijadas por otros documentos y condicionan cualquier dirección visual:

- **Stack** (DI-0001): HTML renderizado en el servidor y JavaScript mínimo, reservado para el hash de la frase secreta, las confirmaciones del modo debug y del retiro de apoyo, las notificaciones de actividad y la limpieza de pantalla al expirar la sesión (P-0027).
- **Accesibilidad** (`demo/design/aplicaciones/participacion_ciudadana/i18n_y_a11y.md`): WCAG nivel A, español rioplatense. El color nunca puede ser el único medio para comunicar algo, y los textos explicativos del ranking (P-0010) tienen que poder abrirse con teclado y con toque, no solo con el cursor.
- **Avisos obligatorios** que deben distinguirse entre sí: el banner del modo debug, fijo y no cerrable (resolución de H-3 en el inventario de flujos); el aviso global de contenido ficticio (DI-0003, Decisión 4); y el banner de las pantallas simuladas de AUTENTICAR (`demo/design/capa_de_identidad/simulacion_autenticar.md`).
- **Contenidos con forma fija**: las columnas del ranking con sus señales y textos explicativos (P-0010), la propuesta retirada en la misma plantilla que cualquier otra (P-0023), el pseudónimo visible solo en la bienvenida y a pedido (P-0028) y los URLs del cuerpo de una propuesta como texto plano.
- **Sin nombre de producto** (`AGENTS.md`): el proyecto no tiene nombre y el nombre provisorio del repositorio no debe presentarse como marca.

Además, una interfaz diseñada con ayuda de modelos de lenguaje tiende a converger en un aspecto genérico y reconocible. Para evitarlo, el diseño se hizo con hallmark, una herramienta de diseño y verificación (DI-0004).

Este ADR registra cuatro decisiones: la dirección visual, la relación visual entre el emisor y la aplicación, el título que muestran las pantallas y la forma de dibujar las señales del ranking. Las especificaciones concretas (colores, tipografía, componentes, estados) viven en `demo/design/guia_visual.md`.

## Opciones consideradas

### Decisión 1 — Dirección visual

Cada opción se evaluó con maquetas estáticas de dos pantallas, el listado de propuestas y el detalle de una propuesta, armadas fuera del repositorio con el contenido de los datos iniciales (DI-0003).

#### Opción A — Utilitario cívico

Aspecto de formulario de trámite público: tipografía de sistema, bloques apilados, mucho texto de ayuda visible.

Ventajas

- Resulta familiar para quien hace trámites en línea.
- Es el más simple de construir.

Desventajas

- Se parece a un sitio de gobierno, una asociación que la demo debe evitar: la plataforma no es un servicio estatal.
- El ranking pierde densidad y se lee peor.

#### Opción B — Editorial

Aspecto de publicación: tipografía con serifa, columnas de lectura, propuestas presentadas como artículos.

Ventajas

- Muy cómoda para leer el texto de una propuesta.
- Transmite que el contenido es lo importante (P-0001).

Desventajas

- El ranking, los filtros y los controles quedan forzados en un formato de lectura.
- Una publicación sugiere una línea editorial, justo lo que la plataforma no tiene (P-0023).

#### Opción C — Herramienta de paneles

Paneles blancos con borde fino sobre un fondo gris azulado, un único color de acento, ranking en tabla con la relevancia como número y barra, y cifras en tipografía de ancho fijo.

Ventajas

- Es la que mejor resuelve el ranking, los filtros y la ficha de datos de cada propuesta.
- El acento único deja que las señales y los avisos se lean como lo que son.

Desventajas

- Las primeras maquetas usaban las fuentes del sistema operativo, con aspecto distinto según el dispositivo, y emojis como íconos.
- Sin un trabajo de terminación, un panel con un acento puede leerse como una herramienta genérica.

#### Opción D — Temas del catálogo de hallmark

hallmark asigna un tema de su catálogo a partir de una descripción neutral del producto. Se evaluaron tres: Wayfind (cartelería de transporte, todo en tipografía de ancho fijo), Coral (papelería sobre un escritorio) y Dose (papel cálido y un solo verde).

Ventajas

- Cada tema tiene una identidad propia y ya pasa las verificaciones de hallmark.

Desventajas

- Ninguno resultó adecuado para la plataforma: el ancho fijo de Wayfind cansa en textos largos, Coral es poco característico y Dose se confunde con cualquier servicio.

### Decisión 2 — Relación visual entre el emisor y la aplicación

#### Opción A — Iguales

Ventajas

- Un solo diseño; el ciudadano no percibe el cambio de servicio.

Desventajas

- Oculta un cambio real de servicio, y el diseño se apoya en que sean distintos: el emisor verifica y la aplicación no conoce la identidad real (P-0021). La analogía del registro ("el guardia se queda afuera") pierde su correlato visual.
- Cuando el modo debug está activo en uno de los dos, no queda claro en cuál.

#### Opción B — Diseños distintos

Ventajas

- La separación de funciones se ve.

Desventajas

- Duplica el trabajo de diseño y verificación.
- El recorrido del registro se siente como dos sitios no relacionados.

#### Opción C — Misma base, cabecera y acento propios

Comparten tipografía, grises, componentes y avisos; cada servicio tiene su cabecera y su color de acento.

Ventajas

- El cambio de servicio se percibe sin romper la continuidad del recorrido.
- Un solo sistema de componentes para construir y verificar.

Desventajas

- Hay que mantener dos juegos de colores de acento.

### Decisión 3 — Título que muestran las pantallas

#### Opción A — El nombre provisorio del repositorio

Ventajas

- Coincide con el dominio de la demo.

Desventajas

- Lo presenta como nombre de producto, lo que `AGENTS.md` pide evitar.

#### Opción B — "Plataforma Anónima de Participación Ciudadana"

Ventajas

- Describe la plataforma.

Desventajas

- La plataforma no es anónima; lo es la identidad. Aplicado a todo el sitio, "anónima" se acerca a la promesa de anonimato absoluto que `AGENTS.md` prohíbe.

#### Opción C — "Participación ciudadana con identidad anónima"

Ventajas

- Usa el término del glosario ("identidad anónima") y no promete más de lo que el diseño sostiene.
- Es descriptivo, no un nombre de producto.

Desventajas

- Es largo para la barra superior.

### Decisión 4 — Forma de dibujar las señales del ranking

P-0010 nombra las señales con los emojis 🔥 (tendencia) y 🌱 (emergente).

#### Opción A — Los emojis del sistema

Ventajas

- Es literalmente lo que escribe P-0010; no requiere diseño.

Desventajas

- Cada sistema operativo los dibuja distinto, y algunos lectores de pantalla los anuncian con nombres que no son "tendencia" ni "emergente".
- hallmark los rechaza como íconos, porque se reconocen como recurso de interfaz generada.

#### Opción B — Íconos propios de un solo color

Ventajas

- Aspecto uniforme en todos los dispositivos.

Desventajas

- Sin color, la llama y el brote pierden la lectura inmediata que tienen los emojis.

#### Opción C — Íconos propios con color, siempre junto a su texto

Una llama naranja y un brote verde, dibujados en dos tonos, dentro de una pastilla teñida con el texto "Tendencia" o "Emergente".

Ventajas

- Conserva la lectura inmediata de los emojis con un aspecto uniforme.
- El texto hace que el color no sea el único medio.

Desventajas

- Hay que dibujar y mantener los dos íconos.

## Decisiones

**Decisión 1:** se adopta la herramienta de paneles (Opción C), en su versión recompuesta con hallmark y con acento azul tinta. A partir de la maqueta original de la Opción C se probaron las tres profundidades de rediseño de hallmark: corregir solo lo que sus reglas señalan, renovar el sistema visual manteniendo la disposición, y reorganizar las pantallas. Se eligió la última. Después se compararon cuatro colores de acento: el verde azulado original, azul tinta, borravino y grafito. Se eligió el azul tinta. En concreto:

- **Listado:** la búsqueda es una barra horizontal sobre la tabla, y la tabla ocupa todo el ancho, con la relevancia como número y barra.
- **Detalle:** dos columnas. El texto de la propuesta y sus vínculos van a la izquierda. A la derecha va una ficha con número, fecha, apoyos, relevancia y señales, y debajo los botones Apoyar y Crear una propuesta vinculada.
- **Tipografía:** Atkinson Hyperlegible Next para el texto y Atkinson Hyperlegible Mono para números e identificadores.
- **Color:** acento azul tinta sobre grises fríos, reservado para la acción principal, la selección y el estado.

**Decisión 2:** el emisor y la aplicación comparten la base visual y se distinguen por su cabecera y su color de acento (Opción C).

**Decisión 3:** las pantallas de la aplicación muestran el título "Participación ciudadana con identidad anónima" (Opción C), compuesto como "Participación ciudadana" en negrita seguido de "con identidad anónima" en tono secundario. El nombre provisorio del repositorio no aparece en las pantallas.

**Decisión 4:** las señales se dibujan como íconos propios con color, siempre acompañados por su texto (Opción C). Su significado, sus criterios y sus textos explicativos siguen siendo los de P-0010 y P-0029.

## Justificación

La herramienta de paneles es la única dirección en la que el ranking, los filtros y la ficha de una propuesta se leen sin esfuerzo, y es la que el responsable del proyecto prefirió entre todas las maquetas. Las versiones con hallmark resolvieron sus debilidades: fuentes del sistema que cambiaban según el dispositivo, emojis como íconos, foco del teclado invisible sobre las franjas oscuras, bordes de campos con contraste insuficiente y etiquetas anunciadoras sobre los títulos.

La versión recompuesta mejora el uso: en el detalle, la acción de apoyar queda junto a los datos que la motivan, y la tabla gana ancho para los títulos largos. La familia Atkinson Hyperlegible fue diseñada para lectores con baja visión y distingue los caracteres que se confunden (I, l, 1; O, 0), lo que importa en identificadores como `#7QX4`. El verde azulado original se descartó por preferencia del responsable del proyecto. Entre las alternativas, el borravino quedaba cerca del rojo del banner de debug, y un naranja óxido evaluado en el camino se confundía con la señal de tendencia.

La misma base con cabecera y acento propios hace visible la separación de funciones sin duplicar el sistema. El título descriptivo cumple la regla de `AGENTS.md` y usa el vocabulario del glosario. Los íconos con color conservan lo que P-0010 buscaba con los emojis y evitan sus problemas.

## Consecuencias

- `demo/design/guia_visual.md` especifica la dirección: tokens de color y tipografía, estructura de pantalla, avisos, componentes, estados, comportamiento en celular y verificación.
- Las fuentes se alojan en el servidor de la demo (DI-0004).
- El emisor tiene un color de acento propio, definido en la guía.
- Las pantallas simuladas de AUTENTICAR no siguen esta dirección: reproducen la interfaz del proveedor (`simulacion_autenticar.md`). Solo su banner de simulación se ajusta a la guía.
- La propuesta retirada no tiene estilo propio: usa la plantilla de cualquier propuesta y solo cambia su contenido (P-0023).
- El texto del banner de simulación incluye el emoji ⚠️, fijado en `simulacion_autenticar.md`. Se reproduce tal cual, aunque la Decisión 4 no use emojis como íconos.
- `AGENTS.md` se actualiza para reflejar que la demo no usa el nombre provisorio en sus pantallas.

## Referencias

- DP-0001 — Omisión de ZK y simulación de AUTENTICAR en la demo
- DP-0002 — Alcance funcional del MVP de la demo
- DI-0001 — Stack tecnológico de la demo
- DI-0003 — Datos iniciales de la demo
- DI-0004 — Herramienta de diseño y recursos visuales de la demo
- P-0001 — Visibilidad pública de la identidad anónima
- P-0010 — Ranking y visualización de propuestas
- P-0021 — Arquitectura modular: capa de identidad y aplicaciones destino
- P-0023 — Moderación de contenido y retiro de propuestas
- P-0027 — Actividad y expiración de la sesión
- P-0028 — Visibilidad del pseudónimo durante la sesión
- P-0029 — Registro de apoyos desvinculado de la identidad y señales temporales del ranking
- `demo/design/guia_visual.md` — Guía visual de la demo
- `demo/design/aplicaciones/participacion_ciudadana/i18n_y_a11y.md`
- `demo/design/capa_de_identidad/simulacion_autenticar.md`
- `notas/inventario_de_flujos_ui_ux.md` — resolución de H-3
