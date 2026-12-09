# DI-0004 — Herramienta de diseño y recursos visuales de la demo

**Estado:** Activo

## Contexto

La interfaz de la demo la diseñan y la construyen agentes (DI-0001). Una interfaz generada por modelos de lenguaje tiende a converger en un aspecto genérico y reconocible: tipografías por defecto, degradados violetas, etiquetas en mayúsculas sobre cada título, emojis como íconos, tarjetas dentro de tarjetas, contrastes insuficientes. Para la dirección visual de DP-0003 hacía falta una herramienta que guiara el diseño y verificara el resultado con reglas explícitas, en lugar de depender del criterio del agente en cada pantalla.

Además, la dirección visual usa fuentes que no vienen con el sistema operativo e íconos propios. Esos recursos tienen que servirse desde algún lugar, y cada pedido a un servidor externo revela algo del visitante: el servidor externo ve la IP, la hora y, sin precauciones, la página desde la que se pidió el recurso. Eso incluye las pantallas del registro. El diseño minimiza correlaciones y metadatos (principio de minimización de correlaciones, `AGENTS.md`).

Este ADR registra dos decisiones: qué herramienta se usa para diseñar y verificar la interfaz, y dónde se alojan los recursos visuales.

## Opciones consideradas

### Decisión 1 — Herramienta de diseño y verificación

#### Opción A — Sin herramienta

El agente diseña con su propio criterio y la revisión es solo visual.

Ventajas

- Sin dependencias ni reglas ajenas al proyecto.

Desventajas

- Es justamente el escenario que produce el aspecto genérico.
- No hay verificación repetible: cada revisión depende de quién mire.

#### Opción B — taste-skill

Un conjunto de instrucciones de diseño para agentes (`github.com/Leonxlnx/taste-skill`).

Ventajas

- Instrucciones detalladas de estilo.

Desventajas

- Está orientada a páginas de marketing: exige animaciones en todas las páginas, sin posibilidad de desactivarlas, cabeceras grandes y fotos tomadas de internet.
- Impone su propia voz para los textos, que chocaría con la de los textos ya escritos para el ciudadano.
- Agrega un script que corre al final de cada sesión del agente.
- No verifica el resultado.

#### Opción C — hallmark

Una herramienta de diseño para agentes (`github.com/Nutlope/hallmark`). Combina un procedimiento de diseño, un catálogo de temas, un modo de rediseño para partir de una pantalla existente y un verificador (`sloplint`). El verificador revisa el HTML y el CSS y, opcionalmente, renderiza las pantallas en varios anchos.

Ventajas

- Genera HTML y CSS planos, compatibles con el stack.
- Tiene un modo específico para pantallas de aplicación: tablas antes que tarjetas, controles de 32 a 40 px con área táctil de 44 px, acento restringido a la acción principal, la selección y el estado, y cuatro estados por región que carga datos.
- Sus reglas incluyen contraste, foco visible, movimiento reducido, contenido visible sin JavaScript, colores y espaciados solo mediante tokens, y la prohibición de cifras o testimonios inventados.
- La verificación es repetible y deja constancia en el propio CSS: cada hoja de estilos empieza con una marca que declara las decisiones y las excepciones justificadas.

Desventajas

- Corre scripts de Node.js y, para renderizar, un navegador sin interfaz.
- Algunas de sus reglas están pensadas para páginas de marketing; el modo de pantallas de aplicación las desactiva, pero no todas.
- Su verificador tiene falsos positivos que hay que registrar como excepciones justificadas.

### Decisión 2 — Alojamiento de los recursos visuales

#### Opción A — Servicio externo (CDN o servicio de fuentes)

Ventajas

- Sin archivos que mantener en la demo.

Desventajas

- El servicio externo recibe un pedido de cada visitante, también en las pantallas del registro.
- Agrega una dependencia externa a cada carga de página.

#### Opción B — Alojados en el servidor de la demo

Ventajas

- Ningún tercero se entera de las visitas.
- La demo funciona sin depender de servicios externos para su aspecto.

Desventajas

- Hay que incluir los archivos de fuentes y sus licencias en la demo y actualizarlos a mano.

## Decisiones

**Decisión 1:** se adopta hallmark (Opción C) para diseñar y verificar la interfaz de la demo, en su modo de pantallas de aplicación. En concreto:

- **Versión:** el commit `04977e1` del repositorio de hallmark (11 de noviembre de 2026), versión 2.0.0 del procedimiento.
- **Uso:** es una herramienta de trabajo del agente, no una dependencia de la demo. No se instala en el repositorio ni de forma global: se usa desde una copia local. El navegador sin interfaz que necesita el verificador también se instala fuera del repositorio.
- **Sin servicios externos:** no se configura ninguna clave de servicios externos. La generación de imágenes de hallmark envía datos a un tercero y la demo no la usa.
- **Marca en el CSS:** cada hoja de estilos de la demo conserva la marca de hallmark en sus primeras líneas, con las excepciones justificadas.
- **Verificación:** todo cambio visual se verifica con `sloplint` en el modo de pantallas de aplicación y con renderizado, según `demo/design/guia_visual.md`.

**Decisión 2:** las fuentes y los íconos se alojan en el servidor de la demo (Opción B). En concreto:

- **Fuentes:** Atkinson Hyperlegible Next (pesos 400, 600 y 700) y Atkinson Hyperlegible Mono (400 y 600), en formato WOFF2 y subconjunto latino, tomadas de los paquetes de Fontsource 5.3.1. Las dos tienen licencia SIL Open Font License 1.1, y el archivo de licencia se incluye junto a las fuentes.
- **Íconos:** dibujos SVG propios dentro del HTML, sin bibliotecas de íconos.
- **Otros despliegues:** podrían usar un servicio externo para recursos no sensibles, siempre que cada etiqueta que cargue un recurso externo lleve `referrerpolicy="no-referrer"` y verifique la integridad del archivo (SRI). La demo no usa ninguno.

## Justificación

hallmark es la única de las opciones que, además de orientar el diseño, verifica el resultado con reglas explícitas y repetibles. Su modo de pantallas de aplicación encaja con lo que es la demo: un ranking, filtros, fichas y formularios, no una página de presentación. Usarlo para diseñar, y no solo para auditar al final, produjo las maquetas de las que salió DP-0003. taste-skill se descartó por estar orientada a marketing y por imponer animaciones y una voz propia.

Alojar los recursos en el servidor es coherente con la minimización de metadatos y cuesta poco: son cinco archivos de fuentes y dos íconos. Las condiciones para un servicio externo quedan registradas porque un despliegue podría preferirlo, y sin ellas el servicio vería desde qué página se pide cada recurso.

## Consecuencias

- El agente que construya la interfaz necesita una copia local de hallmark en el commit indicado y, para el renderizado, `puppeteer-core` y un navegador Chromium fuera del repositorio.
- Las excepciones a reglas de hallmark se registran en la marca del CSS, con su motivo en castellano: el verificador exige que la justificación use palabras de la página.
- El verificador compara cada formulario con el primero que comparte su misma dirección de envío y puede dar por perdidos campos que siguen en la página. Ese falso positivo se registra como excepción.
- Actualizar hallmark a otra versión es una decisión de implementación que se registra en un nuevo DI, porque cambia las reglas con que se verifica la interfaz.
- Las fuentes alojadas no reciben actualizaciones automáticas; en la demo no hace falta.

## Referencias

- DI-0001 — Stack tecnológico de la demo
- DP-0003 — Dirección visual de la demo
- `demo/design/guia_visual.md` — Guía visual de la demo
- `AGENTS.md` — Principios fundamentales: minimización de correlaciones
