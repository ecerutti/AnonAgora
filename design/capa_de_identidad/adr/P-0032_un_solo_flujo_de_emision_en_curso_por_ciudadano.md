# P-0032 — Un solo flujo de emisión en curso por ciudadano

**Estado:** Activo

## Contexto

La capa de identidad garantiza una identidad anónima activa por ciudadano real, sujeta al cool-down entre emisiones sucesivas (P-0015 Decisión 1). El emisor sostiene esa garantía con una verificación: después de autenticar al ciudadano, busca su `anon_seed` en su tabla y en su lote abierto, y rechaza la emisión si el cool-down sigue vigente (F-CI-01, paso 6; P-0031).

Esa verificación mira solo las emisiones **confirmadas**. El cool-down se consume recién cuando la aplicación destino confirma que guardó el registro del ciudadano (P-0022 Decisión 3, P-0026), y entre la verificación y la confirmación pueden pasar varios minutos: el ciudadano elige su pseudónimo, pasa a la aplicación destino y define su frase secreta, con un plazo de 30 minutos por defecto solo para este último paso.

Durante ese intervalo, nada impide que la misma persona inicie otro flujo de emisión, por ejemplo en otra pestaña o en otro dispositivo. Los dos flujos pasan la verificación del cool-down, porque ninguno está confirmado todavía. Cada uno recibe su propio `anon_id` (el nonce es aleatorio), su propio pseudónimo y su propia entrega. Si la persona completa los dos, la aplicación destino registra dos ciudadanos y el emisor recibe dos confirmaciones para el mismo `anon_seed`, que en su tabla ocupan una sola fila. El resultado son dos identidades anónimas activas de una misma persona, sin que ningún componente lo detecte. Repitiendo el procedimiento con más pestañas, la persona obtiene tantas identidades como quiera.

P-0026 acepta un caso residual de segunda identidad, pero con una condición explícita: el ciudadano no puede provocarlo, porque depende de un fallo entre servidores. El caso que trata este ADR es distinto: lo provoca el ciudadano, a voluntad y sin que falle nada. Rompe la garantía de unicidad, de la que dependen los apoyos (un apoyo por ciudadano y por propuesta) y el cupo de propuestas.

Las preguntas que este ADR responde son:

- ¿Cómo impide el emisor que una misma persona complete dos emisiones iniciadas en paralelo?
- ¿Qué pasa con cada flujo cuando la misma persona inicia un segundo?

Dos restricciones ya decididas condicionan la respuesta. La tabla del emisor contiene solo `{anon_seed, fecha_emision}` y ninguna operación la escribe fuera del guardado de un lote (P-0031). Y el estado que el emisor sostiene durante una emisión vive solo en memoria (P-0026 Decisión 3).

## Opciones consideradas

### Decisión 1 — Mecanismo

#### Opción A — No regularlo

Se acepta que una persona pueda obtener más de una identidad iniciando flujos en paralelo.

Ventajas

- Sin cambios.

Desventajas

- La garantía de una identidad por ciudadano deja de valer frente a cualquier persona que abra dos pestañas. No hace falta ningún conocimiento técnico.
- Las reglas de la aplicación destino que se apoyan en esa garantía (apoyos, cupo) quedan sin sustento.

#### Opción B — Registro en memoria de los flujos en curso, por ciudadano

El emisor mantiene en memoria, para cada `anon_seed` que tiene un flujo de emisión en curso, cuál es ese flujo y en qué estado está. Admite un solo flujo en curso por ciudadano.

Ventajas

- Cierra el caso sin escribir nada en la base: no agrega datos persistentes ni marcas de tiempo, y respeta P-0031 y P-0026 Decisión 3.
- El emisor ya tiene en memoria el `anon_seed` de cada flujo en curso; el registro no le hace conocer nada nuevo.
- La aplicación destino no interviene y el protocolo entre componentes no cambia.

Desventajas

- Un reinicio del emisor pierde el registro. Mientras duren los flujos que estaban en curso al reiniciar, el caso vuelve a ser posible.
- Supone una sola instancia del emisor, o memoria compartida no persistente entre instancias. P-0026 ya impone esa condición al estado pendiente.

#### Opción C — Bloqueo persistente en la base del emisor

El emisor guarda en su base una marca por `anon_seed` mientras hay un flujo en curso.

Ventajas

- Sobrevive a reinicios y funciona con varias instancias del emisor.

Desventajas

- Escribe en la base del emisor en el momento de cada emisión, fuera del guardado de un lote. El momento de esa escritura queda en la base y en sus backups, que es lo que P-0031 eliminó para que no pueda correlacionarse con la actividad de la aplicación destino.
- Requiere limpiar las marcas de los flujos abandonados.

### Decisión 2 — Qué pasa cuando la misma persona inicia un segundo flujo

#### Opción A — Se rechaza siempre el flujo nuevo

Mientras haya un flujo en curso, cualquier otro de la misma persona se rechaza.

Ventajas

- La regla más simple.

Desventajas

- Quien cerró la pestaña por error, o cambió de dispositivo, no puede volver a empezar hasta que el flujo abandonado venza, aunque ese flujo no haya llegado a nada.

#### Opción B — El flujo nuevo reemplaza siempre al anterior

El flujo más reciente gana. Si el anterior ya fue entregado a la aplicación destino, el emisor le pide que anule el registro pendiente.

Ventajas

- El ciudadano nunca espera: siempre puede volver a empezar.

Desventajas

- Requiere una operación nueva en el contrato (anular un registro pendiente) y resolver la carrera entre esa anulación y el alta del ciudadano, que ocurre en la aplicación destino sin que el emisor la vea.
- Si la anulación llega tarde, el ciudadano ya está registrado y el flujo nuevo debe rechazarse igual: la opción no elimina el rechazo, solo lo hace menos frecuente.

#### Opción C — Reemplaza mientras el anterior no fue entregado; después, se rechaza

Si el flujo anterior todavía no fue entregado a la aplicación destino, el nuevo lo reemplaza. Si ya fue entregado, el nuevo se rechaza hasta que el anterior se confirme o venza.

Ventajas

- Antes de la entrega no existe nada fuera del emisor, salvo una reserva de pseudónimo: descartar el flujo anterior es seguro y lo decide el emisor solo.
- Después de la entrega, la decisión de completar el registro está en la aplicación destino; el emisor no puede revertirla y por eso no admite otro flujo.
- No cambia el contrato entre componentes.
- Cubre el caso frecuente de abandono (pestaña cerrada antes de aceptar el pseudónimo) sin espera.

Desventajas

- Quien abandona después de la entrega y antes de definir su frase secreta debe esperar a que el flujo venza (60 minutos por defecto) para volver a empezar.

## Decisión

**Decisión 1:** Opción B. El emisor mantiene, solo en memoria, un registro de los flujos de emisión en curso por ciudadano, y admite uno solo a la vez.

**Decisión 2:** Opción C. Un flujo nuevo reemplaza al anterior mientras este no haya sido entregado; después de la entrega, el flujo nuevo se rechaza.

### Reglas resultantes

Un flujo de emisión está **en curso** para un ciudadano desde que el emisor deriva su `anon_seed` (F-CI-01, paso 5) hasta que el flujo termina. Tiene dos estados:

- **Abierto**: todavía no fue entregado a la aplicación destino.
- **Entregado**: el emisor inició la operación Entregar (P-0026) y no recibió un rechazo.

Reglas:

1. **Al derivar el `anon_seed`**, junto con la verificación de unicidad y cool-down (F-CI-01, paso 6), el emisor consulta el registro:
   - Si el ciudadano no tiene un flujo en curso, el flujo nuevo queda registrado como abierto.
   - Si tiene uno abierto, el flujo nuevo lo reemplaza. El emisor descarta el flujo anterior y libera su reserva de pseudónimo (P-0025).
   - Si tiene uno entregado, el flujo nuevo se rechaza con un mensaje informativo. No es un error ni consume el cool-down.
2. **Antes de invocar Entregar**, el emisor comprueba que el flujo sigue siendo el que está en curso para ese ciudadano y lo pasa a entregado. La comprobación y el cambio de estado ocurren en un solo paso, sin que pueda intercalarse otro flujo del mismo ciudadano. Si Entregar responde con una colisión o falla tras agotar los reintentos, el flujo vuelve a abierto.
3. **Un flujo descartado no puede continuar.** Si el ciudadano intenta seguirlo, el emisor le informa que quedó sin efecto.
4. **Un flujo deja de estar en curso** cuando:
   - se confirma (P-0026, paso 7): desde ese momento rige el cool-down;
   - es reemplazado por otro (regla 1);
   - vence: un flujo abierto, con la sesión del ciudadano en el emisor; uno entregado, con el estado pendiente del emisor (60 minutos por defecto, P-0026).
5. **El registro vive solo en memoria**, igual que el estado pendiente de P-0026, y no se registra en logs con ningún identificador. El emisor puede registrar como evento el rechazo o el reemplazo, sin identificadores (P-0020).

Ejemplo. Una persona abre el registro en dos pestañas y se autentica en las dos. La segunda autenticación reemplaza al flujo de la primera pestaña: cuando la persona vuelve a la primera y acepta el pseudónimo, el emisor le informa que ese registro quedó sin efecto. Si en cambio aceptó el pseudónimo en la primera pestaña antes de autenticarse en la segunda, la segunda recibe el aviso de que ya tiene un registro en curso y debe completarlo.

## Justificación

No regular el caso dejaría la garantía central de la capa al alcance de cualquiera que abra dos pestañas. La asimetría de costos de P-0022 (preferir una segunda identidad residual a un ciudadano bloqueado sin identidad) se aplicó a un fallo que el ciudadano no puede provocar; no justifica aceptar un procedimiento que cualquiera puede repetir a voluntad.

El registro en memoria es la única de las opciones que cierra el caso sin debilitar otra propiedad. Un bloqueo persistente escribiría en la base del emisor en el momento de cada emisión, y esa es la señal que P-0031 quitó de los datos almacenados. El costo de la memoria, perder el registro en un reinicio, cae dentro de lo que P-0026 ya aceptó para el estado pendiente: requiere un reinicio del emisor en una ventana de minutos, y el ciudadano no puede provocarlo.

La entrega es el punto natural para cambiar de regla. Antes de ella, el flujo existe solo en el emisor, y dejar que el más reciente gane le evita al ciudadano una espera por un flujo que no produjo nada. Después de ella, la aplicación destino puede registrar al ciudadano en cualquier momento sin avisar antes al emisor; la única forma de asegurar que no haya dos registros es no iniciar otro flujo hasta saber cómo terminó ese. Anular desde el emisor un registro pendiente evitaría la espera, pero agrega una operación al contrato y una carrera que no puede ganarse siempre, para mejorar un caso poco frecuente.

## Consecuencias

- La verificación de unicidad del emisor pasa a cubrir tres fuentes: su tabla, su lote abierto (P-0031) y el registro de flujos en curso.
- Una persona que abandona un flujo después de la entrega y antes de definir su frase secreta no puede iniciar otro hasta que venza el estado pendiente del emisor (60 minutos por defecto). El mensaje de rechazo se lo informa.
- El emisor muestra dos mensajes nuevos, especificados en `design/aplicaciones/participacion_ciudadana/textos_para_el_ciudadano.md`: el rechazo por un registro en curso y el aviso de que un registro quedó sin efecto.
- Se mantiene la condición de P-0026 sobre las instancias: el registro de flujos en curso exige una sola instancia del emisor o memoria compartida no persistente.
- Caso residual: si el emisor se reinicia con flujos en curso, pierde el registro, y una persona con un flujo entregado puede iniciar otro. Si completa los dos, obtiene dos identidades; la confirmación del primero llega a un emisor que no lo reconoce, que es el caso residual de P-0026. El ciudadano no puede provocar el reinicio.
- El contrato entre la capa y la aplicación destino no cambia. Este ADR no modifica P-0015, P-0025, P-0026 ni P-0031.
- Se actualizan `design/capa_de_identidad/README.md` y `notas/inventario_de_flujos_ui_ux.md` (F-CI-01).

## Referencias

- P-0015 — Modelo de datos del emisor y ciclo de vida de identidades anónimas
- P-0020 — Política de logs y retención de metadatos
- P-0022 — Comportamiento ante fallos de servicios externos y componentes críticos
- P-0025 — Unicidad y desambiguación de pseudónimos
- P-0026 — Contrato de entrega entre emisor y aplicación destino
- P-0031 — Registro del emisor en lotes mezclados
- `design/capa_de_identidad/README.md` — Contrato capa↔aplicación destino
- `notas/inventario_de_flujos_ui_ux.md` — F-CI-01
