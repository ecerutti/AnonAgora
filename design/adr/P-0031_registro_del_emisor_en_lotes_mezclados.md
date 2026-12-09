# P-0031 — Registro del emisor guardado en lotes mezclados

**Estado:** Activo

## Contexto

P-0015 separa los dos identificadores del sistema: el emisor guarda `{anon_seed, fecha_emision}` y la aplicación destino guarda el registro del ciudadano con su `anon_id`. El `anon_id` se deriva con un nonce que se descarta, de modo que el vínculo entre ambos no puede recalcularse. P-0026 extendió ese cuidado al estado provisional de la emisión: el emisor mantiene el identificador de flujo solo en memoria, para que ninguna copia de las bases de ambos componentes vincule los identificadores a través de él.

El análisis que terminó en P-0030 encontró que el vínculo puede reconstruirse igual, sin el nonce y sin el identificador de flujo. Las dos filas nacen en el mismo flujo: la aplicación destino guarda el registro del ciudadano y, segundos después, el emisor recibe la confirmación y guarda su fila (P-0026, pasos 5 a 7). Quien tenga los datos almacenados por ambos componentes puede emparejarlas por varios caminos:

- **Por conteo.** La `fecha_emision` del emisor y la fecha de registro de la aplicación destino coinciden. Un día con un solo registro vincula un `anon_seed` con un `anon_id`; un día con pocos deja pocos candidatos. Las dos fechas quedan guardadas indefinidamente.
- **Por orden de inserción.** Las dos tablas crecen juntas: la fila número *n* del emisor corresponde, con desajustes menores, al registro número *n* de la aplicación destino. Los motores de base de datos conservan en la práctica el orden de inserción y los volcados lo reproducen.
- **Por los metadatos del almacenamiento.** Las dos filas se guardan en transacciones distintas, pero cuando ambos componentes usan la misma instancia del motor de base de datos, el contador de transacciones es común: una copia física muestra que la fila del emisor se insertó inmediatamente después que la del ciudadano. Con instancias separadas, el archivo del registro de transacciones conserva el momento exacto de cada inserción en cada lado.
- **Por comparación de backups.** Dos copias sucesivas de ambas bases muestran qué `anon_seed` y qué `anon_id` aparecieron en el intervalo. Este camino no depende de las fechas ni del orden: existe mientras cada registro produzca una escritura inmediata en los dos componentes.
- **Por los logs del emisor.** P-0020 no prohíbe el `anon_seed` en los logs del emisor, que registran cada emisión exitosa con granularidad de hora, o de segundos en modo debug. Del otro lado, las reservas y los registros pendientes de la aplicación destino (P-0025, P-0026) guardan un vencimiento preciso junto al pseudónimo y al `anon_id`. Mientras duren los logs, ambos datos permiten emparejar sin recurrir al orden.

Lo que el atacante obtiene es el par `anon_seed`–`anon_id`. Para llegar a la persona necesita además el salt del sistema, que está en la configuración del emisor: con él, un ataque de diccionario sobre el espacio de CUIT/CUIL, finito y semi-público, resuelve cada `anon_seed`. El resultado es el CUIT/CUIL de una persona junto con su `anon_id` y su pseudónimo. No obtiene su actividad, porque los apoyos y el cupo no se guardan con el `anon_id` (P-0029, P-0030). Obtiene tres cosas: la mitad de la credencial de una persona concreta y un objetivo para atacar su frase secreta; la posibilidad de atribuir a personas reales los riesgos residuales que P-0030 documenta para identidades anónimas; y la capacidad de responder a la pregunta "qué identidad anónima tiene esta persona", que el diseño afirma que el operador no puede responder (`design/modelo_operativo.md`, cuarto límite). Sin el salt, el vínculo une dos valores opacos.

Queda por determinar si este caso está dentro de lo que el diseño pretende resistir. P-0006 declara fuera de alcance la colusión total entre operadores, y `design/modelo_operativo.md` reconoce que el despliegue más probable al principio es el de una sola entidad que opera ambos componentes. Al mismo tiempo, varias decisiones posteriores se tomaron contra un atacante que tiene datos de ambos componentes: el nonce descartado y la fecha recortada al día (P-0015), el descarte de la tabla de pseudónimos en el emisor (P-0025) y el estado pendiente solo en memoria (P-0026). P-0029 y P-0030 consideran dentro del alcance a quien obtiene la base, sus backups y la configuración del despliegue, y fuera del alcance a quien observa el servidor en funcionamiento. Ningún documento enuncia esa frontera para el vínculo entre los dos identificadores.

La solución de P-0030 no se aplica acá: el emisor necesita el `anon_seed` para verificar la unicidad y el cool-down, y la aplicación destino necesita el `anon_id` para el login. Hay además un límite que ninguna solución elimina. Las dos bases cambian a causa del mismo registro, y comparar copias sucesivas siempre acota cada identidad al grupo de quienes se registraron en el mismo intervalo. Lo que el diseño puede decidir es el tamaño de ese grupo y que dentro de él no quede ningún dato que distinga a sus miembros.

Las preguntas de diseño que motivaron este ADR son:

- ¿Tener los datos almacenados por ambos componentes es la colusión total que P-0006 deja fuera de alcance?
- Si no lo es, ¿cómo se evita que esos datos vinculen el `anon_seed` con el `anon_id`?
- ¿Cuándo se guarda un grupo de emisiones y con qué fecha?

## Opciones consideradas

### Decisión 1 — Alcance frente a quien tiene los datos de ambos componentes

#### Opción A — Fuera de alcance

Se considera que quien reúne los datos del emisor y de la aplicación destino está en el caso de colusión total de P-0006. El vínculo se documenta como reconstruible en ese caso.

Ventajas

- No cambia el diseño.

Desventajas

- En el despliegue más probable, el de un solo operador, reunir los datos no requiere colusión alguna. La separación entre los identificadores quedaría sin efecto justamente ahí.
- Deja sin sentido decisiones ya tomadas. El nonce descartado no protege de nada frente a quien tiene un solo componente, y P-0026 aceptó la posibilidad de una segunda identidad para que una copia de ambas bases no vinculara los identificadores.
- Un requerimiento legal dirigido al operador único podría cumplirse, cuando el diseño afirma que la información no existe.

#### Opción B — Dentro del alcance para los datos almacenados, fuera para el sistema en funcionamiento

El diseño debe resistir a quien obtenga los datos almacenados por ambos componentes: sus bases, los backups de estas y la configuración del despliegue. Queda fuera de alcance quien observe o modifique el sistema en funcionamiento, porque durante la emisión el emisor conoce los dos identificadores a la vez y ningún diseño puede impedir que quien controla ese proceso los registre.

Ventajas

- Es la frontera que P-0015, P-0025, P-0026, P-0029 y P-0030 ya aplican, enunciada una sola vez.
- Da un contenido preciso al no-objetivo de colusión total: cooperación activa durante la operación, no posesión de datos.

Desventajas

- Obliga a resolver los caminos descritos en el Contexto.
- La resistencia no puede ser completa, por el límite señalado al final del Contexto.

### Decisión 2 — Mecanismo

#### Opción A — Mantener el diseño y documentar la limitación

Se reconoce el caso como dentro del alcance pero no se lo resuelve.

Ventajas

- Sin costo de diseño ni de implementación.

Desventajas

- Las mismas de la Opción A de la Decisión 1, con una promesa incumplida a sabiendas.

#### Opción B — Recortar lo almacenado

Se guarda la `fecha_emision` con granularidad de semana o de mes, se elimina la fecha de registro de la aplicación destino y se prohíben los identificadores secuenciales.

Ventajas

- Cambio mínimo.

Desventajas

- Solo afecta al conteo por fechas. El orden de inserción, los metadatos del almacenamiento y la comparación de backups vinculan igual. Es la razón por la que P-0030 descartó la granularidad más gruesa para el cupo.
- Una fecha más gruesa impide informar al ciudadano la fecha en que termina su cool-down.

#### Opción C — Exigir almacenamiento separado

El diseño exige que emisor y aplicación destino usen instancias de base de datos y backups distintos.

Ventajas

- Elimina el contador de transacciones común y la copia única que contiene ambas bases.

Desventajas

- No protege frente al operador único, que tiene las dos.
- Impone una forma de despliegue, algo que `design/modelo_operativo.md` evita deliberadamente.
- El orden de inserción y la comparación de backups subsisten.

#### Opción D — Filas de relleno en el emisor

Cada emisión guarda, junto al `anon_seed` real, varios valores falsos indistinguibles.

Ventajas

- Quien no tiene el salt no distingue los reales.

Desventajas

- Quien tiene el salt los distingue recorriendo el espacio de CUIT/CUIL, y sin el salt el vínculo ya carecía de valor. No protege en el único caso que importa.

#### Opción E — Emisión ciega

El navegador del ciudadano genera su identificador y el emisor lo firma sin verlo. El ciudadano canjea esa credencial en la aplicación destino en otro momento.

Ventajas

- Es la única opción que resiste también a quien observa el sistema en funcionamiento.

Desventajas

- Reemplaza la derivación del `anon_id` (P-0015), la prueba ZK generada en el servidor (P-0014), la atomicidad de la emisión (P-0022), la reserva de pseudónimos (P-0025) y el contrato de entrega (P-0026).
- Traslada criptografía al navegador y obliga al ciudadano a completar el registro en dos momentos.
- Corresponde al modelo de amenazas fuerte que P-0006 descartó.

#### Opción F — Persistencia diferida en lotes mezclados

El emisor no guarda la fila de cada emisión al confirmarse. Mantiene en memoria los `anon_seed` confirmados y los guarda por grupos, en orden aleatorio, en una única transacción y con una fecha común.

Ventajas

- Elimina los caminos que vinculan de forma exacta: dentro de un grupo no hay orden, las filas comparten la transacción y el momento de escritura, y la fecha es la misma.
- La comparación de backups solo distingue grupos enteros.
- Cambia únicamente el emisor. La protección no depende de lo que guarde la aplicación destino, y vale para cualquiera que se construya sobre la capa.
- No agrega un tipo nuevo de estado: el emisor ya mantiene estado de emisión en memoria y el diseño ya acepta su pérdida (P-0026).

Desventajas

- Una detención abrupta del emisor pierde las emisiones confirmadas que todavía no se guardaron. Esos ciudadanos quedan registrados sin cool-down consumido.
- Agrega parámetros de configuración.
- Con pocos registros los grupos son chicos, y un grupo de una sola emisión vincula de forma exacta.

Una variante que guarda las emisiones confirmadas en un almacenamiento intermedio persistente, para no perderlas, reproduce el problema: ese almacenamiento se escribe con cada emisión y aparece en las copias.

### Decisión 3 — Cierre del lote

Esta decisión solo aplica si la Decisión 2 adopta la Opción F.

#### Opción A — Solo por cantidad

El lote se guarda cuando reúne una cantidad mínima de emisiones, sin plazo.

Ventajas

- El tamaño del grupo está garantizado siempre.

Desventajas

- Con pocos registros, las emisiones permanecen en memoria por tiempo indefinido y cualquier detención abrupta las pierde.
- El apagado ordenado obliga a guardar igual, así que la garantía tampoco es absoluta.

#### Opción B — Solo periódico

El lote se guarda una vez por día, cualquiera sea su tamaño.

Ventajas

- Simple. La pérdida ante una detención abrupta nunca supera un día.

Desventajas

- El grupo es el de quienes se registraron ese día. En un día con un solo registro, el vínculo es exacto.

#### Opción C — Al alcanzar la cantidad mínima, con plazo máximo

El lote se guarda en el momento en que reúne la cantidad mínima, o al vencer un plazo.

Ventajas

- Reduce el tiempo que las emisiones pasan en memoria.

Desventajas

- Con muchos registros, los grupos nunca superan la cantidad mínima: un día de mil registros se parte en cien grupos de diez, cuando hoy la fecha por día los mezcla a todos.

#### Opción D — Evaluación diaria con cantidad mínima y plazo máximo

El lote se evalúa una vez por día. Se guarda si reúne la cantidad mínima o si venció el plazo máximo; si no, sigue abierto.

Ventajas

- Con muchos registros, el grupo es el día completo. Con pocos, el lote espera hasta reunir la cantidad mínima.
- La pérdida ante una detención abrupta está acotada por el plazo máximo.

Desventajas

- Si el plazo vence antes de reunir la cantidad mínima, el grupo es más chico que ella.

### Decisión 4 — Fecha de emisión de las filas de un lote

Esta decisión solo aplica si un lote puede abarcar más de un día.

#### Opción A — El día real de cada emisión

Ventajas

- No altera el cool-down.

Desventajas

- Parte el lote por día y devuelve el conteo por fechas que el lote debía eliminar.

#### Opción B — El día en que se guarda el lote

Ventajas

- Una sola fecha por lote.

Desventajas

- Alarga el cool-down de quienes se registraron primero más allá del plazo que se le informó al ciudadano.
- La fecha no se conoce hasta el cierre, y el emisor no puede informar el fin del cool-down mientras el lote está abierto.

#### Opción C — El día en que se abrió el lote

Ventajas

- Una sola fecha por lote, conocida desde la primera emisión.
- La diferencia favorece al ciudadano: su cool-down nunca dura más que el plazo informado.

Desventajas

- Acorta el cool-down de quienes se registraron después, en menos que el plazo máximo del lote.

## Decisión

**Decisión 1.** Se adopta la Opción B. Para el vínculo entre `anon_seed` y `anon_id`, el diseño debe resistir a quien obtenga los datos almacenados por el emisor y por la aplicación destino: sus bases, los backups de estas y la configuración del despliegue, incluido el salt del sistema. Reunir esos datos no es la colusión total de P-0006. Quedan fuera de alcance, como colusión total o compromiso de la infraestructura, la observación y la modificación del sistema en funcionamiento. Los logs de infraestructura ajenos a los componentes siguen bajo las limitaciones que P-0020 ya declara.

**Decisión 2.** Se adopta la Opción F.

- **Lote abierto.** El emisor mantiene en memoria un lote abierto: el conjunto de `anon_seed` cuya emisión fue confirmada y todavía no se guardó, y el día en que se abrió. El lote se abre con la primera confirmación que recibe estando vacío.
- **Confirmación.** Al recibir **Confirmar** con un identificador de flujo pendiente (P-0026, paso 7), el emisor agrega el `anon_seed` al lote abierto, descarta el estado pendiente y responde `ok`. Desde ese momento el cool-down está consumido. La aplicación destino no percibe ningún cambio en el protocolo.
- **Unicidad y cool-down.** El emisor los verifica contra la tabla y contra el lote abierto. Para un `anon_seed` del lote abierto, la `fecha_emision` es el día de apertura del lote.
- **Guardado.** El lote se guarda en una única transacción, con las filas en un orden aleatorio obtenido de un generador criptográfico y todas con la misma `fecha_emision`. Un `anon_seed` nuevo agrega una fila; uno que ya existía, por una renovación, reemplaza su fecha. Confirmada la transacción, el lote queda vacío. Si la transacción falla, el lote permanece en memoria y el guardado se reintenta.
- **Tabla.** La tabla del emisor contiene solo `{anon_seed, fecha_emision}`: sin identificadores secuenciales, sin marcas de tiempo y sin ningún otro campo. Ninguna operación la escribe fuera del guardado de un lote.
- **Logs.** El `anon_seed` se agrega a los campos prohibidos en los logs del emisor, en todos los modos de operación. El guardado de un lote puede registrarse como evento, con granularidad de día y sin identificadores.

**Decisión 3.** Se adopta la Opción D.

- El emisor evalúa el lote abierto una vez por día, al cambiar el día en la zona horaria del despliegue. Lo guarda si reúne al menos el **tamaño mínimo del lote**, o si el día que comienza es posterior al de apertura en el **plazo máximo del lote** o más. Si no, el lote sigue abierto.
- Ambos parámetros son configurables por el operador. Valores por defecto: tamaño mínimo de 10 emisiones y plazo máximo de 7 días. Un tamaño mínimo de 1 equivale a guardar un lote por día.
- En un apagado ordenado, el emisor guarda el lote abierto antes de detenerse, cualquiera sea su tamaño.

**Decisión 4.** Se adopta la Opción C. La `fecha_emision` de todas las filas de un lote es el día en que el lote se abrió.

## Justificación

La Decisión 1 no amplía el modelo de amenazas: enuncia la frontera con la que el diseño ya venía trabajando. El nonce de P-0015 solo tiene sentido frente a quien reúne datos de ambos componentes, y P-0026 pagó un costo concreto para sostener la separación frente a una copia de ambas bases. Tratar ahora ese mismo caso como colusión total habría vuelto inútiles esas decisiones en el despliegue de un solo operador, que es el más probable. La frontera entre datos almacenados y sistema en funcionamiento es además la única que puede sostenerse: lo almacenado puede diseñarse para que no contenga el vínculo, mientras que el emisor en funcionamiento lo conoce por necesidad durante cada emisión.

En la Decisión 2, el problema tiene la misma forma que el que P-0030 resolvió para el cupo: dos filas que nacen juntas quedan unidas por el orden, por los metadatos del almacenamiento y por la diferencia entre copias, aunque sus columnas no las relacionen. Recortar columnas (Opción B) o separar el almacenamiento (Opción C) atenúan un camino y dejan los demás. P-0030 descartó diferir la escritura porque el cupo debe aplicarse de inmediato y el consumo no puede vivir en memoria. En el emisor esa objeción no vale. El cool-down se aplica igual consultando el lote abierto, y la pérdida de ese estado ante una detención abrupta conduce al caso que P-0026 ya aceptó, con el mismo criterio de asimetría de P-0022: es preferible que un ciudadano pueda, en un caso infrecuente que no puede provocar, obtener una segunda identidad, a que el sistema conserve un vínculo con su identidad real. La emisión ciega (Opción E) es la única opción más fuerte, pero rehace la capa de identidad para cubrir un atacante que el modelo de amenazas deja fuera.

El lote no elimina la correlación: fija su resolución. P-0015 recortó la fecha al día para que los datos del emisor no revelaran más que eso, pero el almacenamiento conservaba una resolución mucho más fina. Con el lote, lo que el almacenamiento revela coincide con lo que las columnas declaran, y el diseño puede además exigir un mínimo.

En la Decisión 3, la evaluación diaria conserva el día como unidad mínima, de modo que el lote nunca protege menos que la fecha por día de P-0015, y agrega la espera cuando el día no alcanza. El plazo máximo acota cuánto puede perderse en una detención abrupta y cuánto se desvía el cool-down. Los valores por defecto buscan que un despliegue chico reúna grupos de tamaño útil sin retener emisiones en memoria más de una semana.

En la Decisión 4, una fecha distinta por fila partiría el lote, y entre las dos fechas comunes posibles se elige la que nunca perjudica al ciudadano. El acortamiento del cool-down es menor que el plazo máximo del lote, una fracción pequeña de un período que se mide en meses.

## Consecuencias

- Quien obtenga los datos almacenados por ambos componentes y el salt del sistema puede determinar qué personas y qué identidades anónimas pertenecen a un mismo lote, pero no cuál corresponde a cuál. El cuarto límite del operador en `design/modelo_operativo.md` pasa a sostenerse también frente a quien tiene ambas bases, con el riesgo residual que sigue.
- **Riesgo residual con pocos registros.** Un lote que se cierra por plazo o por apagado ordenado puede tener menos emisiones que el tamaño mínimo, y un lote de una sola emisión vincula de forma exacta. En un despliegue con pocos registros, la protección es la del grupo de quienes se registraron dentro del mismo plazo máximo. Es un riesgo de la misma naturaleza que el riesgo por proximidad de P-0030.
- Una renovación muestra, a nivel de grupo, que alguien de un lote anterior obtuvo una identidad nueva en el lote actual.
- Una detención abrupta del emisor pierde las emisiones del lote abierto: como máximo las del plazo máximo del lote, y las de un día cuando los registros superan el tamaño mínimo diario. Esos ciudadanos conservan su identidad y su cool-down no queda consumido. Es el caso residual de P-0026 (Decisión 2), con una ventana más larga. La pérdida es silenciosa: la aplicación destino ya recibió la confirmación y el emisor no puede saber cuántas emisiones perdió.
- El cool-down de un ciudadano puede terminar antes de lo que indicaría el día real de su emisión, en menos que el plazo máximo del lote. La fecha que el emisor informa como fin del cool-down se calcula con la `fecha_emision` del lote y es la misma antes y después del guardado.
- El lote abierto se suma al estado que el emisor mantiene solo en memoria. La restricción de P-0026 se extiende a él: una sola instancia del emisor, o un mecanismo de memoria compartida no persistente.
- Un operador que reinicia el emisor con frecuencia produce lotes más chicos. La guía de instalación y operación debe recomendar que los reinicios planificados se hagan después del guardado diario, y documentar el tamaño mínimo y el plazo máximo del lote con sus criterios de ajuste. Debe mantener además la advertencia de P-0030 sobre las copias físicas y el archivado del registro de transacciones, y recomendar instancias y backups separados para cada componente cuando el despliegue lo permita.
- El contrato capa↔aplicación destino no cambia en sus operaciones. Cambia lo que el emisor hace al recibir **Confirmar**: consume el cool-down en memoria y guarda la fila más tarde. Debe actualizarse `design/capa_de_identidad/README.md`.
- La protección no depende de los datos de la aplicación destino. La fecha de registro que guardaba la aplicación de participación ciudadana (F-AP-01, paso 3) no debilita el lote, pero se elimina por minimización de datos (P-0006): ningún flujo la usa, y dejaba escrito de forma permanente qué día estuvo presente cada identidad, lo que agrava el riesgo por proximidad de P-0030. El registro del ciudadano no guarda fecha de alta ni ninguna otra marca de tiempo.
- La demo hereda esta decisión sin simplificaciones. En ella los dos componentes comparten instancia de base de datos (DI-0002), que es el caso en que el contador de transacciones común vinculaba de forma exacta.
- La implementación debe verificar con tests que la tabla del emisor no tiene otros campos, que el guardado es una única transacción con orden aleatorio, que el apagado ordenado guarda el lote, que la unicidad y el cool-down consultan el lote abierto y que el `anon_seed` no aparece en los logs.
- Este ADR precisa el alcance del no-objetivo de colusión total de P-0006 para el vínculo entre los dos identificadores, sin modificarlo. `design/threat_model.md` debe incorporar la frontera entre datos almacenados y sistema en funcionamiento.
- Deben actualizarse: el campo "Estado" de P-0015 (la `fecha_emision` pasa a ser el día de apertura del lote), de P-0022 y P-0026 (el momento en que el emisor guarda su fila) y de P-0020 (campos prohibidos en los logs del emisor), todos parcialmente supersedidos por este ADR; el glosario (lote abierto, tamaño mínimo y plazo máximo del lote, y las entradas de emisor y cool-down); el inventario de flujos (F-CI-01 y F-AP-01, pasos 3 y 4); `design/modelo_operativo.md` (cuarto límite del operador y capacidades de configuración); las secciones "Qué datos se guardan" y "Límites de la protección de tu identidad" de los términos y condiciones en `textos_para_el_ciudadano.md`; y `notas/propuesta_guia_de_instalacion.md`.

## Referencias

- P-0006 — Modelo de amenazas y supuestos de confianza
- P-0013 — Integración con AUTENTICAR como proveedor de verificación de identidad
- P-0014 — Auditoría criptográfica de legitimidad del emisor mediante pruebas de conocimiento cero
- P-0015 — Modelo de datos del emisor y ciclo de vida de identidades anónimas (parcialmente supersedido por este ADR en la semántica de la `fecha_emision`)
- P-0020 — Política de logs y retención de metadatos (parcialmente supersedido por este ADR en los campos prohibidos del emisor)
- P-0022 — Comportamiento ante fallos de servicios externos y componentes críticos (parcialmente supersedido por este ADR en el momento de persistencia de la Decisión 3)
- P-0025 — Unicidad y desambiguación de pseudónimos
- P-0026 — Contrato de entrega entre emisor y aplicación destino (parcialmente supersedido por este ADR en el paso 7 del protocolo)
- P-0029 — Registro de apoyos desvinculado de la identidad y señales temporales del ranking
- P-0030 — Registro del cupo desvinculado de la identidad y clave del ciudadano envuelta
- DI-0002 — Persistencia y despliegue de la demo
- `design/threat_model.md` — Modelo de amenazas
- `design/modelo_operativo.md` — Modelo operativo
- `design/capa_de_identidad/README.md` — Contrato capa↔aplicación destino
- `design/aplicaciones/participacion_ciudadana/textos_para_el_ciudadano.md`
- `notas/inventario_de_flujos_ui_ux.md` — F-CI-01 y F-AP-01
- `notas/propuesta_guia_de_instalacion.md`
