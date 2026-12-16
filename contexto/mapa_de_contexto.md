# Mapa de contexto

Este mapa permite que una conversación nueva cargue solo lo que su tarea necesita. Los índices resumen cada documento en una línea para decidir qué abrir **sin abrirlo**. Ante contradicciones entre este mapa y un documento, prevalece el documento; entre documentos, prevalecen los ADRs (regla en `AGENTS.md`).

## El proyecto en pocas líneas

El sistema se compone de una **capa de identidad anónima verificada** reutilizable y una **aplicación destino** construida sobre ella, una por despliegue (P-0021). La primera aplicación diseñada es una **plataforma de participación ciudadana**: un termómetro social no vinculante donde ciudadanos reales proponen y apoyan ideas sin exponer su identidad. La capa verifica que cada participante es una persona real (AUTENTICAR, solo ARCA/ANSES) y emite una identidad anónima persistente; la separación entre identidad real y actividad es criptográficamente forzada (`anon_seed` solo en el emisor, `anon_id` solo en la aplicación, nonce descartado, prueba ZK de legitimidad). El repositorio es principalmente documental; el código de la demo vive en `demo/src/`. Las decisiones de diseño de plataforma están **cerradas** (P-0001 a P-0031); la etapa actual es el desarrollo de la demo.

## Ruteo por tipo de tarea

| Tipo de tarea | Leer primero | Profundizar solo si hace falta |
|---|---|---|
| Cualquier modificación del repo | `AGENTS.md` + `notas/estado_del_trabajo.md` | — |
| Diseño/desarrollo de la **demo** (etapa actual) | `notas/estado_del_trabajo.md`, `notas/recordatorios.md`, `demo/README.md`, DP-0001, DP-0002 | `contexto/sintesis_del_proyecto.md`, `demo/design/capa_de_identidad/simulacion_autenticar.md`, `demo/design/guia_visual.md` (interfaz), notas sueltas en `demo/` |
| **Código de la demo** (`demo/src/`) | `demo/src/README.md` (estructura, comandos, variables) + DI-0001, DI-0002, DI-0005, DI-0006 + el flujo a construir en `notas/inventario_de_flujos_ui_ux.md` | `demo/design/guia_visual.md` y `demo/design/maqueta/` (pantallas), DI-0003 (datos iniciales), DI-0004 (verificación con hallmark) |
| Crear o modificar un **ADR** | `design/adr/README.md` (convención y criterios) + índice de ADRs de abajo → abrir solo los ADRs relacionados | `design/glosario.md` |
| **Capa de identidad** / criptografía / AUTENTICAR | Síntesis §3 → P-0013, P-0014, P-0015, P-0025, P-0026, P-0031, P-0032 + `design/capa_de_identidad/README.md` (contrato) | `identity_model.md`, `docs/autenticar.md` (referencia OIDC completa), `docs/zk_jwt_investigacion.md` (solo para ZK profundo) |
| **Plataforma participativa** (reglas funcionales) | Síntesis §4 → los ADRs del tema según índice de abajo | `vinculacion_de_propuestas.md`, `docs/propuesta/02` |
| **UX / flujos / interfaces** | `notas/inventario_de_flujos_ui_ux.md` (10 flujos + huecos H-1..H-12) + DP-0002 (alcance del MVP) + `demo/design/guia_visual.md` (aspecto visual) | P-0005, P-0010, P-0020 (modo debug), DP-0003, DI-0004 |
| **Textos que ve el ciudadano** (pantallas, tutorial, T&C, mensajes) | `design/glosario.md` (vocabulario: "identidad anónima", no "pseudónimo") + `AGENTS.md`, "Promesas de anonimato" + `design/aplicaciones/participacion_ciudadana/textos_para_el_ciudadano.md` | Los ADRs que sostienen cada afirmación |
| **Seguridad / amenazas / operador** | `design/threat_model.md` + `design/modelo_operativo.md` | P-0006, P-0020, P-0024, P-0031 |
| **Portal público / GitHub Pages** | `docs/index.md` + `docs/_config.yml` (tema jekyll-theme-slate; Pages sirve `docs/` y el sitio público es solo `index.md` + `propuesta/`). **Regla:** todo nuevo `.md` técnico en `docs/` (fuera de `propuesta/`) debe agregarse al `exclude:` del `_config.yml` — la exclusión es explícita por archivo, no genérica (el `include`/`exclude` con globs del Jekyll de Pages resultó no confiable). | `docs/propuesta/README.md` |
| Pregunta **conceptual** sobre la propuesta | `contexto/sintesis_del_proyecto.md` | `docs/propuesta/00` y `01` (narrativos, para público no técnico) |
| Duda de **vocabulario** | `design/glosario.md` | — |

## Índice de ADRs (una línea por decisión)

Estados: todos **Activos** salvo donde se indica. La carpeta indica el ámbito; el número nunca se reutiliza.

### Transversales — `design/adr/`

- **P-0006** — Modelo de amenazas intermedio con separación de funciones; no-objetivos declarados: colusión total, compromiso completo de infraestructura.
- **P-0020** — *(parcialmente supersedido por P-0029: `anon_id` y pseudónimo también prohibidos en logs de la aplicación; y por P-0031: `anon_seed` prohibido en logs del emisor)* Logs: granularidad temporal mínima por tipo de evento, campos prohibidos por componente (`anon_id` nunca en emisor, `anon_seed` nunca en plataforma, IP en ninguno), modo debug visible con autodestrucción, retención 7 días gestionada por cada componente.
- **P-0021** — Arquitectura modular: capa de identidad + exactamente una aplicación destino por despliegue; aplicaciones futuras = despliegues independientes.
- **P-0022** — *(parcialmente supersedido por P-0031: el emisor guarda su fila más tarde, con el lote)* Fallos de servicios externos: reintentos server-to-server con backoff, mensajes al ciudadano por categoría, **emisión atómica respecto del cool-down** (se consume solo tras confirmación de entrega), fail-closed del revisor de lenguaje.
- **P-0024** — Sin perfil administrativo: el operador actúa solo por archivos de configuración y CLI sobre la infraestructura.
- **P-0025** — Unicidad de pseudónimos: consulta-con-reserva (TTL 10 min) del emisor a la aplicación destino + verificación atómica en el commit, ambas sobre la **forma normalizada** del pseudónimo; sufijo de letra se activa empíricamente al saturarse el espacio sin sufijo.
- **P-0026** — *(parcialmente supersedido por P-0031: al confirmarse, la emisión pasa al lote abierto en memoria)* Contrato de entrega: tupla servidor a servidor + ticket opaco para el navegador; la aplicación persiste y confirma con reintentos (caso residual aceptado: posible segunda identidad); estado pendiente del emisor `{anon_seed, id_flujo}` solo en memoria; mTLS entre componentes; registro pendiente 30 min.
- **P-0031** — Reunir los datos almacenados por emisor y aplicación (bases, backups, configuración) no es colusión total y el diseño debe resistirlo; fuera de alcance: observar o modificar el sistema en funcionamiento. El emisor guarda sus filas por **lotes de emisión**: emisiones confirmadas en memoria (lote abierto), guardadas en una transacción, en orden aleatorio y con fecha común = día de apertura; evaluación diaria, tamaño mínimo 10 o plazo máximo 7 días, y en apagado ordenado; `anon_seed` prohibido en logs del emisor; el registro del ciudadano deja de guardar la fecha de alta. Residuales: caída abrupta pierde el lote abierto; lotes chicos con pocos registros.
- **P-0032** — Un solo flujo de emisión en curso por persona, controlado en memoria por el emisor: uno nuevo reemplaza al anterior si este no se entregó; después de la entrega, se rechaza hasta que el anterior se confirme o venza. Evita dos identidades con dos pestañas.

### Capa de identidad — `design/capa_de_identidad/adr/`

- **P-0002** — Pseudónimos amigables `Animal + Color/Adjetivo + Número [+ Letra]`, representación visible de la identidad anónima.
- **P-0003** — Pseudónimo generado por el sistema, regenerable antes de aceptar, permanente después; nunca de escritura libre.
- **P-0007** — Capa agnóstica del proveedor de verificación; el nivel de garantía de unicidad depende del proveedor disponible.
- **P-0013** — *(parcialmente supersedido por P-0014)* AUTENTICAR restringido a ARCA+ANSES (comparten espacio CUIT/CUIL); `anon_seed = HASH(salt_del_sistema + CUIT/CUIL)`; sin retención de token ni metadatos.
- **P-0014** — *(parcialmente supersedido por P-0015)* Auditoría ZK de legitimidad del emisor: Groth16/circom/snarkjs sobre el circuito RSA de zk-email-verify, proving en servidor; requiere JWKS histórico, trusted setup Phase 2 y auditoría del circuito.
- **P-0015** — *(parcialmente supersedido por P-0031: `fecha_emision` = día de apertura del lote)* El emisor almacena solo `{anon_seed, fecha_emision}` (fecha a granularidad de día); `anon_id = HASH(anon_seed + nonce)` con nonce descartado (separación criptográficamente irreversible); cool-down 6 meses configurable; ZK cubre solo el `anon_id`. Incluye la limitación aceptada de doble identidad post cool-down.

### Aplicación de participación ciudadana — `design/aplicaciones/participacion_ciudadana/adr/`

- **P-0001** — El pseudónimo es visible solo para el propio ciudadano; las propuestas no muestran autor (sin reputación pública).
- **P-0004** — Login = identidad anónima + frase secreta, con normalización del pseudónimo (mayúsculas, acentos, espacios, guiones).
- **P-0005** — Sesiones temporales con expiración total por inactividad (1 h); la interfaz nunca sugiere memoria entre sesiones.
- **P-0008** — Credencial = passphrase (mín. 4 palabras / 20 caracteres, configurable), sin recuperación alternativa.
- **P-0009** — El cliente normaliza la frase y envía `HASH(frase)` (nunca la frase); el servidor almacena Argon2id con salt único y parámetros configurables.
- **P-0010** — Ranking: `score = apoyos / (edad_días+1)^G` × multiplicadores 🔥 tendencia (MT=2.0) y 🌱 emergente (ME=1.5); "relevancia" normalizada 0-100; conteo real siempre visible.
- **P-0011** — Revisor de lenguaje con API de moderación de OpenAI (`omni-moderation-latest`): modera la forma, nunca el contenido ideológico; categorías sexual/self-harm desactivadas; normalización anti-ofuscación.
- **P-0012** — Apoyo binario retractable, sin voto negativo ni escalas; el autor nace como primer apoyo; conteo público.
- **P-0016** — Sin mecanismo de invalidación de identidades (ni a pedido ni administrativo): un mecanismo de invalidación sería un vector de DoS inauditables.
- **P-0017** — *(parcialmente supersedido por P-0030: el consumo del cupo ya no se registra por `anon_id`)* Cupo anual de propuestas configurable (default 2, 0 = sin límite), conteo por año móvil de 365 días; las derivadas consumen cupo.
- **P-0018** — *(parcialmente supersedido por P-0030: el evento `{anon_id, fecha}` del cupo se reemplaza por etiquetas de cupo; y por P-0033: suma la causal de retiro)* Modelo de datos de propuestas: **sin autoría almacenada**, cuerpo Markdown (20.000 caracteres), sin imágenes, links como texto plano no clickeable.
- **P-0019** — Búsqueda full-text en español (morfología + stopwords) sobre título y cuerpo, más filtros estructurados combinables.
- **P-0023** — *(parcialmente supersedido por P-0033: el tombstone deja de ser "una propuesta más")* Sin moderación editorial humana; contenido inmutable tras publicar; retiro excepcional solo por causales legales (catálogo configurable) → tombstone que conserva solo el `id`; sin retiro a pedido del autor.
- **P-0027** — Actividad = interacción real (teclado, clic, desplazamiento) en toda pantalla con sesión, con notificaciones acotadas sin contenido ni logs; al expirar, el navegador limpia la pantalla de inmediato; sin aviso previo ni preservación del borrador.
- **P-0028** — Pseudónimo: bienvenida al ingresar y consulta a pedido ("Mi identidad"); no permanece en pantalla (es la mitad de la credencial).
- **P-0029** — *(parcialmente supersedido por P-0030: origen de la clave de apoyos y re-hasheo; y por P-0033: las retiradas no entran en las señales)* Apoyo guardado como `{etiqueta, propuesta_id, hora}` sin `anon_id`; etiqueta = HMAC de la propuesta con la clave de apoyos, que vive solo en la sesión; 🔥 = percentil 90 de apoyos nuevos en 48 h, 🌱 = ritmo sobre el promedio, ambas apagadas bajo 20 apoyos nuevos en la plataforma; `anon_id` y pseudónimo prohibidos en logs de la aplicación.
- **P-0030** — Consumo del cupo guardado como `{etiqueta, día}` sin `anon_id` (etiqueta = HMAC del día y la posición, no de la propuesta; purga a 365 días); clave del ciudadano aleatoria guardada cifrada con una clave derivada de la frase, de la que salen la clave de apoyos y la de cupo (el re-hasheo solo vuelve a cifrarla, las etiquetas no cambian); invariante: ninguna transacción de actividad escribe ni bloquea filas con `anon_id`, y el registro del ciudadano solo se escribe en alta, onboarding, nueva aceptación de T&C y re-hasheo; claves y etiquetas prohibidas en logs; riesgo residual por proximidad con poca actividad.
- **P-0033** — Propuesta retirada = aviso de retiro, fuera de la participación: no admite apoyos, vínculos nuevos ni acciones futuras; no aparece en listado, ranking, señales ni mezclada en la búsqueda; el listado muestra siempre el total de retiros, que lleva a una vista de retiros. La marca es la causal registrada (no hay estado "vigente" que apagar): solo existen propuesta o aviso, el retiro es la única salida del listado, publicar es atómico. El contenido original no se conserva.

### Demo — `demo/design/adr/` (transversales) y `demo/design/capa_de_identidad/adr/`

- **DP-0001** — La demo simula AUTENTICAR (pantallas con banner "SIMULACIÓN") y omite ZK; ambas omisiones son del entorno demo, no del diseño.
- **DP-0002** — *(transversal)* Alcance del MVP = diseño completo de plataforma salvo DP-0001 (incluye los 7 filtros, revisor real, modo debug completo, retiro legal por CLI, parámetros de producción); visitantes sin sesión en solo lectura; CUIL ficticio con prefijo `99-`; sin mecanismos anti-abuso propios (limitación aceptada).
- **DP-0003** — *(transversal; parcialmente supersedido por P-0033: el aviso de retiro no muestra apoyos, relevancia, señales ni acciones)* Dirección visual: paneles con acento azul tinta y Atkinson Hyperlegible (rediseño completo con hallmark de la maqueta de paneles); emisor y aplicación con la misma base y cabecera y acento propios; título visible "Participación ciudadana con identidad anónima"; señales del ranking como íconos propios con color y texto, no emojis.

### Demo (implementación) — `demo/implementation/adr/`

- **DI-0001** — Stack: TypeScript/Node 22, HTML en servidor + JS mínimo (Hono JSX), PostgreSQL + Kysely, `@node-rs/argon2`, esbuild, Vitest.
- **DI-0002** — *(parcialmente supersedido por DI-0005: cada servicio con su instancia de base, no un esquema en una base compartida)* Emisor y aplicación como dos servicios (Compose, esquemas separados); logs en archivos del contenedor con purga propia (no en la base: backups de 30 días); sesiones en memoria; secretos por env.
- **DI-0003** — Seed: apoyantes ficticios efímeros (clave al azar descartada, sin identidades), fechas relativas a la carga + comando de oleada solo sobre propuestas del seed, carga con las reglas de la app y reloj inyectable, tombstone por retiro real, aviso global de contenido ficticio.
- **DI-0004** — hallmark (commit `04977e1`) para diseñar y verificar la interfaz, como herramienta del agente y no dependencia de la demo; fuentes e íconos alojados en el servidor de la demo (un CDN solo para recursos no sensibles, con `no-referrer` y SRI, en otros despliegues).
- **DI-0005** — Emisor y aplicación desplegados como servidores separados: una imagen por servicio (etapas del `Dockerfile`), un Compose por servicio, instancia de PostgreSQL y backups propios, y solo sus variables; reemplaza el esquema por servicio en una base compartida de DI-0002 (el entorno entregaba todas las variables a todos los contenedores; P-0031 recomienda instancias separadas).
- **DI-0006** — Canal entre emisor y aplicación: puerto propio del protocolo con mTLS (TLS 1.3, certificado de cliente obligatorio), certificados autofirmados ECDSA P-256 fijados (pinning) y pasados en variables, nombres `emisor.internal`/`aplicacion.internal`, dos certificados aceptados durante la renovación, fail-closed.

## Índice de documentos no-ADR

### `docs/` — técnico y propuesta pública

- `docs/index.md` — portada del sitio GitHub Pages (único lugar, junto a `AGENTS.md`, donde aparece el nombre provisorio del repo).
- `docs/propuesta/00..06_*.md` — propuesta conceptual narrativa para no técnicos (00 resumen ejecutivo, 01 idea, 02 fundamentos, 03 historia de uso "María", 04 objeciones, 05 viabilidad, 06 arquitectura y desafíos). Licencia narrativa: ante conflicto prevalece `design/`, y las divergencias (p. ej. qué proveedores de verificación se mencionan) son deliberadas y **no deben reportarse como inconsistencias** (ver `docs/propuesta/README.md`).
- `docs/architecture_overview.md` — overview técnico del sistema: componentes, contrato, principios.
- `docs/autenticar.md` — referencia técnica completa de AUTENTICAR: realms, endpoints, JWT, claims, JWKS, flujos OIDC, errores.
- `docs/zk_jwt_investigacion.md` — investigación de ZK sobre JWT RS256: proyectos, librerías, trusted setup, riesgos, alternativas no-ZK descartadas.

### `design/` — diseño del sistema general

- `design/glosario.md` — vocabulario congelado del proyecto, por categorías, con referencias a ADRs.
- `design/threat_model.md` — actores, capacidades asumidas, objetivos y no-objetivos de seguridad.
- `design/modelo_operativo.md` — el rol del operador consolidado: capacidades, límites (imposibles por diseño vs. restricciones auditables), modelo de confianza.
- `design/capa_de_identidad/README.md` — **contrato capa↔aplicación destino**: qué se entrega, qué se garantiza, qué se prohíbe.
- `design/capa_de_identidad/identity_model.md` — modelo de identidad: real vs. anónima, unicidad, identificadores derivados, no-memoria entre sesiones.
- `design/capa_de_identidad/identity_wordlists.md` + `wordlists/*.txt` — generación de pseudónimos: curación, normalización, espacio de ≈1,5M → ≈33,7M con sufijo.
- `design/aplicaciones/participacion_ciudadana/protocolo_frase_secreta.md` — algoritmo exacto de normalización (ñ se conserva, puntuación se ignora) y hash `SHA-256("frase-v1:"+…)` de la frase, con vectores de prueba (P-0008, P-0009).
- `design/aplicaciones/participacion_ciudadana/vinculacion_de_propuestas.md` — vínculos genéricos sin tipo, inmutables, grafo dirigido; derivadas = propuestas comunes con vínculos.
- `design/aplicaciones/participacion_ciudadana/textos_para_el_ciudadano.md` — textos de plataforma para el ciudadano: registro (3 pantallas), tutorial (6), T&C (10 secciones, parametrizados por despliegue), mensajes del onboarding, ingreso, apoyos, creación de propuestas, avisos de retiro y causales de retiro por defecto; convenciones de vocabulario.

### `notas/` — material de trabajo (mantenido por el humano)

- `notas/estado_del_trabajo.md` — **leer antes de modificar el repo**: etapa actual, pendientes, últimas decisiones cerradas.
- `notas/recordatorios.md` — tareas diferidas por momento de activación (pre-demo, post-plataforma, siempre).
- `notas/anotaciones_e_ideas_de_trabajo.md` — ideas sin decisión asociada (ej.: exigir apoyo previo a crear propuesta; apoyo desde el listado).
- `notas/inventario_de_flujos_ui_ux.md` — 10 flujos UI/UX con bifurcaciones y errores + huecos H-1..H-12 (abiertos: H-7, H-12).
- `notas/propuesta_guia_de_instalacion.md` — material en gestación para la futura guía de instalación/operación; incluye semántica de cambio de parámetros en caliente.

### `demo/` e `implementation/`

- `demo/README.md` — regla de herencia: la demo hereda todo el diseño general; solo registra sus simplificaciones.
- `demo/design/guia_visual.md` — guía visual de la demo (DP-0003, DI-0004): tokens de color y tipografía, estructura de pantalla, los tres avisos obligatorios, componentes (ranking, señales, ficha, diálogo de confirmación), estados, celular, accesibilidad y verificación con hallmark.
- `demo/design/maqueta/` — maqueta estática de referencia (listado y detalle) de la dirección visual, con CSS y fuentes; prevalece la guía visual.
- `demo/design/capa_de_identidad/simulacion_autenticar.md` — pantallas simuladas de ANSES/ARCA con banner de simulación obligatorio (ícono SVG y texto fijo); sin campo de clave, solo CUIL ficticio `99-`.
- `demo/design/aplicaciones/participacion_ciudadana/i18n_y_a11y.md` — demo monolingüe es-AR, accesibilidad WCAG nivel A.
- `demo/design/aplicaciones/participacion_ciudadana/textos_de_la_demo.md` — valores de los parámetros de los textos en la demo, recuadro "esto es un ejemplo" en los T&C, sección "Sobre esta demostración" y aviso global de contenido ficticio (DI-0003).
- `demo/design/aplicaciones/participacion_ciudadana/telemetria.md` — la demo no tiene analytics ni telemetría.
- `demo/implementation/aplicaciones/participacion_ciudadana/identificador_propuestas.md` — IDs de propuesta: Crockford Base32, 4 caracteres, prefijo `#` (ej. `#8KF2`).
- `demo/implementation/aplicaciones/participacion_ciudadana/datos_iniciales.md` — composición del seed (DI-0003): 40 propuestas con edad, apoyos, vínculos y señales esperadas, tombstone, cobertura de filtros y reserva para oleadas.
- `demo/src/` — código de la demo: emisor y aplicación destino en TypeScript, con su build, imagen y Compose; `demo/src/README.md` resume estructura, comandos y variables de entorno.
- `implementation/` — vacía de contenido por ahora (solo READMEs de estructura; ADRs futuros `I-XXXX`).

## Mantenimiento de este mapa

Ver reglas completas en `contexto/README.md`. En corto: cada ADR nuevo o supersedido actualiza su línea acá; cada documento agregado/movido actualiza el índice; la tabla de ruteo se ajusta cuando aparece un tipo de tarea nuevo.
