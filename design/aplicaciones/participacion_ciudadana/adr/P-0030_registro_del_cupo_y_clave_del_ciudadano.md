# P-0030 — Registro del cupo desvinculado de la identidad y clave del ciudadano envuelta

**Estado:** Activo

## Contexto

P-0018 (Decisión 1) desasocia la propuesta de su autor: la propuesta no guarda ninguna referencia a quien la escribió y, para aplicar el cupo anual de P-0017, la aplicación registra en una tabla separada un evento `{anon_id, día}` por cada publicación. P-0018 confía en que la granularidad de día impida reasociar el evento con una propuesta concreta. P-0029 dejó registrado que esa protección falla cuando en un día se publica una sola propuesta, y difirió el análisis.

El análisis muestra que el problema es más amplio. Quien tenga una copia de la base puede reasociar cada evento con su propuesta por tres caminos, y dos de ellos no dependen del volumen de publicaciones:

- **Por conteo.** Cada día hay exactamente tantos eventos como propuestas publicadas. Si ese día se publicó una sola propuesta, su autor es el `anon_id` del único evento; si se publicaron pocas, los candidatos son pocos. Es el caso que P-0029 dejó registrado.
- **Por orden de inserción.** La tabla de propuestas y la de eventos solo crecen, y cada publicación agrega una fila a cada una. El evento número *n* corresponde a la propuesta número *n*. Los motores de base de datos conservan en la práctica el orden de inserción de las filas, y los volcados de la base lo reproducen.
- **Por la transacción.** La propuesta y su evento se guardan juntos, porque el cupo debe consumirse si y solo si la propuesta se publica. Una copia física de la base (un snapshot, una copia de los archivos de datos) conserva en cada fila el identificador de la transacción que la insertó: la propuesta y el evento comparten ese identificador. Si además el despliegue archiva el registro de transacciones para poder restaurar a un instante dado, ese archivo conserva el momento exacto de cada inserción.

Lo que el atacante obtiene es el `anon_id` y el pseudónimo del autor de cada propuesta, no su identidad real. Con eso puede agrupar las propuestas de un mismo autor, y quien conozca el pseudónimo de una persona puede encontrar lo que escribió. Es lo que P-0001 y P-0018 buscan impedir, y lo que `design/modelo_operativo.md` enumera como el primer límite del operador imposible de sortear por diseño.

La revisión del diseño criptográfico de P-0029, hecha en el mismo análisis, encontró un problema de la misma naturaleza en el re-hasheo (P-0029, Decisión 2). Cuando cambian los parámetros de Argon2id, el login siguiente de cada ciudadano reescribe su registro y reemplaza todas sus etiquetas de apoyo en una única transacción. Comparar dos backups sucesivos muestra qué registro cambió su hash y qué etiquetas fueron reemplazadas: las filas reemplazadas se reconocen porque son nuevas pero conservan una hora anterior al primer backup. Si en el intervalo se re-hasheó un solo registro, la lista completa de apoyos de esa identidad queda expuesta; una copia física la expone siempre, por el identificador de transacción compartido. El cambio de parámetros es además una capacidad legítima del operador (P-0009), de modo que un operador malicioso puede provocarlo. Esto contradice la consecuencia central de P-0029: que nadie, ni quien obtenga los backups ni el operador, puede saber qué apoya una identidad.

Los dos problemas tienen la misma raíz: **una fila que contiene el `anon_id` se escribe junto con filas de actividad** (una propuesta en un caso, las etiquetas de apoyo en el otro). Recortar la fecha no alcanza, porque la coincidencia queda registrada en el almacenamiento y en la diferencia entre backups, no solo en las columnas de fecha.

Los atacantes considerados son los de P-0029, dentro del modelo intermedio de P-0006: quien obtiene una copia de la base o una serie de backups; el operador, o quien obtenga además la configuración del despliegue; y el observador del servidor en vivo, que queda fuera del alcance del modelo de amenazas.

Las preguntas de diseño que motivaron este ADR son:

- ¿Cómo se registra el consumo del cupo sin dejar en la base un vínculo entre la identidad y la propuesta que publicó?
- ¿De dónde salen las claves con las que se calculan las etiquetas, de modo que el re-hasheo no obligue a reescribirlas?
- ¿Qué regla impide que una decisión futura de diseño o de implementación reintroduzca la coincidencia entre una fila con `anon_id` y una fila de actividad?

## Opciones consideradas

### Decisión 1 — Registro del consumo del cupo

#### Opción A — Mantener el evento `{anon_id, día}` y documentar la limitación

Se conserva el modelo de P-0018 y se registra que el operador, o quien obtenga la base, puede determinar el pseudónimo del autor de una propuesta.

Ventajas

- No cambia el modelo de datos.

Desventajas

- La desasociación entre propuesta y autor deja de ser un límite imposible por diseño y pasa a no ser un límite en absoluto frente a quien tenga la base.
- Obliga a corregir lo que el sistema le dice al ciudadano: "la plataforma no guarda quién escribió cada propuesta" dejaría de ser cierto en la práctica.

#### Opción B — Granularidad más gruesa

El evento se registra con granularidad de semana o de mes.

Ventajas

- Aumenta la cantidad de candidatos en la correlación por conteo.

Desventajas

- No afecta a la correlación por orden de inserción ni por transacción, que identifican al autor con cualquier granularidad.
- La interfaz ya no puede mostrar la fecha exacta en que se libera cada lugar del cupo, como decide P-0017.

#### Opción C — Mantener el `anon_id` y diferir o desordenar la inserción del evento

El evento se guarda en un momento distinto al de la propuesta, por ejemplo en lotes periódicos y en orden aleatorio.

Ventajas

- Rompe la coincidencia de transacción y de orden.

Desventajas

- El cupo debe aplicarse de inmediato, así que hasta el lote el consumo tendría que vivir en memoria (se pierde ante un reinicio) o en otra tabla (que reproduce el problema).
- La correlación por conteo se mantiene a la granularidad del lote.
- La comparación de backups sigue acotando qué `anon_id` publicó en cada intervalo.

#### Opción D — Etiqueta de cupo calculada sobre la propuesta

El evento se guarda como `{etiqueta, día}`, sin `anon_id`, con la etiqueta calculada como un HMAC del identificador de la propuesta publicada, con una clave propia del ciudadano (el mismo mecanismo de las etiquetas de apoyo de P-0029).

Ventajas

- Ninguna fila vincula la publicación con una identidad.

Desventajas

- Con la frase del ciudadano se puede determinar exactamente qué propuestas escribió. Hoy esa información no existe en el sistema (P-0018), ni siquiera para el propio ciudadano; esta opción la crea.
- Conocer el cupo exige calcular una etiqueta por cada propuesta publicada en la plataforma en el último año.

#### Opción E — Etiqueta de cupo por número de publicación

El evento se guarda como `{etiqueta, día}`, con la etiqueta calculada sobre un contador: la primera publicación del ciudadano usa el 0, la segunda el 1, y así sucesivamente. Para conocer su cupo, la sesión prueba las etiquetas en orden hasta encontrar una que no existe.

Ventajas

- Ninguna fila vincula la publicación con una identidad, y la etiqueta no depende de la propuesta: nadie puede determinar qué propuesta escribió un ciudadano, ni con su frase.
- Muy simple de calcular.

Desventajas

- Las filas no pueden eliminarse nunca: borrar las antiguas rompería la secuencia.
- Quien obtenga la frase de un ciudadano conoce los días de todas sus publicaciones desde que se registró.

#### Opción F — Etiqueta de cupo por día y posición

El evento se guarda como `{etiqueta, día}`, con la etiqueta calculada sobre el día de la publicación y la posición de esa publicación entre las del ciudadano en ese día (0 para la primera). Para conocer su cupo, la sesión calcula las etiquetas de cada día del último año y las busca.

Ventajas

- Las mismas propiedades de la Opción E: ninguna fila vincula la publicación con una identidad, y nadie puede determinar qué propuesta escribió un ciudadano.
- No requiere historia: las filas de más de 365 días ya no cuentan para el cupo y pueden eliminarse.
- La restricción de unicidad sobre la etiqueta impide exceder el cupo con publicaciones simultáneas, sin bloquear ninguna fila del ciudadano.

Desventajas

- Conocer el cupo requiere calcular unas 365 etiquetas y una consulta. El costo es despreciable.

### Decisión 2 — Origen de las claves frente al re-hasheo

P-0029 (Decisión 2) deriva la clave de apoyos directamente de la frase, a través del Argon2id del login, y por eso la clave cambia cuando cambian los parámetros o el salt de un registro.

#### Opción A — Mantener la derivación directa y el recálculo de etiquetas

Se conserva lo decidido en P-0029.

Ventajas

- No agrega datos almacenados.

Desventajas

- El recálculo revela los apoyos de cada identidad re-hasheada a quien compare backups o tenga una copia física, como describe el Contexto. El operador puede provocarlo cambiando los parámetros.
- La etiqueta de cupo de la Decisión 1 quedaría expuesta al mismo problema.

#### Opción B — Derivación directa sin re-hasheo

Cada registro conserva para siempre los parámetros de Argon2id con los que se creó. Los parámetros nuevos se aplican solo a registros nuevos.

Ventajas

- Las etiquetas no cambian nunca.

Desventajas

- Las identidades antiguas quedan indefinidamente con parámetros débiles, justamente las que acumulan más actividad. Abandona la migración gradual que recomienda la práctica y que P-0009 presupone al pedir que los parámetros se revisen periódicamente.

#### Opción C — Segundo Argon2id con parámetros fijos

La clave se deriva con un Argon2id independiente del que verifica el login, con salt propio y parámetros que no cambian.

Ventajas

- La clave no cambia cuando se re-hashea el verificador.

Desventajas

- Duplica el costo de cada login.
- Los parámetros de ese segundo cálculo no pueden fortalecerse nunca, y un atacante que quiera probar frases elige el más barato de los dos cálculos. Con el tiempo, anula el beneficio de fortalecer el primero.

#### Opción D — Clave del ciudadano aleatoria, envuelta con una clave derivada de la frase

En el registro se genera al azar una **clave del ciudadano** y se guarda cifrada ("envuelta") con una clave derivada de la frase. De la clave del ciudadano se derivan la clave de apoyos y la clave de cupo. El re-hasheo solo vuelve a cifrar la clave del ciudadano; las etiquetas no se tocan. Es la Opción F que P-0029 (Decisión 1) consideró y descartó.

Ventajas

- Las etiquetas son estables durante toda la vida de la identidad. El re-hasheo modifica únicamente el registro del ciudadano y no deja ningún rastro en las tablas de actividad.
- Conserva las propiedades de P-0029: sin la frase, nadie puede obtener las claves ni vincular etiquetas con identidades.
- Un solo cálculo de Argon2id por login, como hoy.

Desventajas

- Agrega un dato almacenado por identidad y una operación de cifrado.
- Si el dato almacenado se corrompe, los apoyos y el cupo de esa identidad quedan inaccesibles, igual que si se perdiera la frase.

### Decisión 3 — Escrituras sobre filas que contienen el `anon_id`

#### Opción A — Sin regla explícita

Las Decisiones 1 y 2 eliminan los dos casos conocidos. El resto se deja al criterio de la implementación.

Desventajas

- Nada impide que una decisión posterior reintroduzca el problema sin advertirlo: por ejemplo, un campo de "última actividad" en el registro del ciudadano, o un bloqueo de su fila durante la publicación para serializar el cupo (los bloqueos de fila también dejan rastro en el almacenamiento).

#### Opción B — Regla de diseño verificable

Se establece como invariante que ninguna operación de actividad escribe ni bloquea filas que contengan el `anon_id`, y se enumeran las únicas operaciones que pueden escribir el registro del ciudadano.

Ventajas

- Convierte la causa raíz en una regla que se puede verificar con tests y revisar en cada cambio del modelo de datos.

Desventajas

- Restringe el diseño futuro: cualquier dato por ciudadano que deba actualizarse durante la actividad tiene que resolverse sin `anon_id`, con el mecanismo de etiquetas.

## Decisión

**Decisión 1.** Se adopta la Opción F: cada publicación consume cupo mediante una fila `{etiqueta, día}`, sin `anon_id`. Esta decisión reemplaza el evento `{anon_id, fecha_publicacion}` de P-0018 (Decisión 1) y el registro "por `anon_id`" de P-0017.

- `etiqueta = HMAC-SHA-256(clave_de_cupo, "cupo-v1:" + día + ":" + posición)`. El `día` es la fecha de la publicación en formato `AAAA-MM-DD`, en la zona horaria del despliegue. La `posición` es un entero decimal que empieza en 0 e indica cuántas publicaciones del mismo ciudadano la preceden en ese día.
- La tabla no tiene identificadores secuenciales, marcas de tiempo ni ningún otro campo. La etiqueta tiene restricción de unicidad.
- **Consulta del cupo.** Con la clave de cupo de la sesión, la aplicación calcula la etiqueta de posición 0 de cada uno de los 365 días que terminan hoy y las busca. Para cada día en que encuentra una, prueba la posición siguiente, hasta que una no exista. Las filas encontradas son los lugares consumidos, y cada uno vuelve a estar disponible 365 días después de su `día` (P-0017).
- **Publicación.** En una única transacción, la aplicación guarda la propuesta, la etiqueta de cupo con la primera posición libre del día y el apoyo automático del autor (P-0012, P-0029). Si la restricción de unicidad rechaza la etiqueta, porque otra sesión del mismo ciudadano publicó a la vez, la transacción se anula y el cupo se vuelve a evaluar.
- Las publicaciones se registran también cuando el cupo está configurado en 0 (sin límite), para que el historial exista si el operador establece un límite más adelante.
- La aplicación elimina periódicamente las filas cuyo `día` tiene más de 365 días.
- El retiro de una propuesta por causal legal (P-0023) no modifica las etiquetas de cupo: el lugar sigue consumido, como hasta ahora.

**Decisión 2.** Se adopta la Opción D. Esta decisión reemplaza la derivación de la clave de apoyos y el recálculo de etiquetas de P-0029 (Decisión 2). El cálculo de Argon2id con salida de 64 bytes, el valor almacenado y el invariante de P-0029 se mantienen.

- **Registro (F-AP-01).** Al definir la frase, la aplicación genera con un generador criptográfico la **clave del ciudadano**, de 32 bytes aleatorios. Calcula el Argon2id de P-0009 con salida de 64 bytes: los primeros 32 son el valor que se almacena y se compara en el login, como decide P-0029. Los 32 restantes se pasan por `HKDF-SHA-256` con la etiqueta de propósito `"clave-de-envoltura-v1"` y el resultado es la **clave de envoltura**. La clave del ciudadano se cifra con `AES-256-GCM` bajo la clave de envoltura, con un nonce aleatorio de 96 bits y `"clave-envuelta-v1:" + anon_id` como datos asociados. El resultado (nonce, texto cifrado y código de autenticación) es la **clave envuelta**, que se guarda en el registro del ciudadano.
- **Login (F-AP-02).** Verificada la frase, la aplicación deriva la clave de envoltura, descifra la clave envuelta y obtiene la clave del ciudadano. De ella deriva, con `HKDF-SHA-256`, la clave de apoyos (etiqueta de propósito `"clave-de-apoyos-v1"`) y la clave de cupo (`"clave-de-cupo-v1"`). En todas las derivaciones con HKDF el salt es vacío y la salida es de 32 bytes.
- La clave del ciudadano, la clave de envoltura, la clave de apoyos y la clave de cupo viven solo en la sesión del lado del servidor y se descartan cuando la sesión termina (P-0005, P-0027). Ninguna se almacena, salvo la clave del ciudadano en su forma envuelta.
- **Re-hasheo.** Cuando un registro se re-hashea con parámetros nuevos, la aplicación genera un salt nuevo, calcula el valor almacenado y la clave de envoltura nuevos, y vuelve a cifrar la misma clave del ciudadano con un nonce nuevo. La transacción modifica únicamente el registro del ciudadano. Las etiquetas de apoyo y de cupo no se recalculan.
- La fórmula de la etiqueta de apoyo de P-0029 (Decisión 1) no cambia: `HMAC-SHA-256(clave_de_apoyos, "apoyo-v1:" + propuesta_id)`.
- Se mantiene el invariante de P-0029: ningún dato almacenado permite verificar una conjetura sobre la frase con un costo menor que un cálculo de Argon2id. La clave envuelta lo respeta, porque comprobar su código de autenticación exige la clave de envoltura.
- La clave del ciudadano, la clave envuelta, las claves derivadas y las etiquetas de apoyo y de cupo se agregan a los campos prohibidos en los logs de la aplicación, en todos los modos de operación. P-0020 ya prohíbe los derivados de la frase; con la clave aleatoria, estos valores dejan de ser derivados de la frase en sentido estricto y la prohibición debe ser explícita.

**Decisión 3.** Se adopta la Opción B. Se establecen dos invariantes para la aplicación de participación ciudadana:

- Ninguna transacción que escriba propuestas, vínculos, apoyos o etiquetas de cupo escribe ni bloquea una fila que contenga el `anon_id` o el pseudónimo.
- El registro del ciudadano solo se escribe en cuatro operaciones: su creación durante el registro, los hitos del onboarding (tutorial y aceptación de términos y condiciones), la nueva aceptación cuando cambian los términos y condiciones, y el re-hasheo. Ninguna otra operación lo modifica; en particular, la aplicación no guarda en él ningún dato de última actividad o de último ingreso.

## Justificación

La protección de P-0018 se apoyaba en recortar la fecha del evento, pero el vínculo entre el evento y la propuesta no está solo en la fecha: está en el hecho de que ambas filas se crean juntas, y ese hecho queda registrado en el orden de las filas, en los identificadores de transacción y en la diferencia entre backups. Mientras exista una fila con `anon_id` que nace con cada propuesta, quien tenga la base puede unirlas. Por eso las opciones que conservan el `anon_id` en el registro del cupo (A, B y C de la Decisión 1) no resuelven el problema: lo aceptan, lo atenúan en uno solo de sus tres caminos o lo trasladan.

La solución es la que P-0029 ya aplicó a los apoyos: que la fila exista pero no pueda atribuirse a nadie sin la frase del ciudadano. Con una etiqueta en lugar del `anon_id`, el orden de inserción y la comparación de backups siguen revelando cuándo hubo una publicación, pero eso ya es público, porque la fecha de publicación de cada propuesta es visible para cualquiera. Entre las tres formas de calcular la etiqueta, la Opción D se descarta porque crea una información que hoy no existe: con la frase de un ciudadano se podría probar qué propuestas escribió. P-0018 eligió deliberadamente que el sistema no pueda responder esa pregunta, y las Opciones E y F lo preservan. Entre estas dos, la F permite eliminar las filas que ya no cuentan y limita al último año lo que revela una frase comprometida, a cambio de un costo de cálculo despreciable.

En la Decisión 2, el problema del re-hasheo es consecuencia de que las etiquetas dependan de un valor que cambia. P-0029 descartó la clave envuelta porque solo le veía utilidad ante un cambio de frase que la plataforma no contempla (P-0008). El análisis del re-hasheo le da otra justificación: es la única opción en la que fortalecer los parámetros de Argon2id no toca las tablas de actividad. Renunciar al re-hasheo (Opción B) o fijar para siempre los parámetros de un segundo cálculo (Opción C) protegen las etiquetas a costa de debilitar con el tiempo la protección de la frase, que es de lo que depende todo lo demás. La clave envuelta es además un patrón habitual, y no altera lo que P-0009 decide almacenar como verificador.

Derivar la clave de apoyos y la clave de cupo por separado, con etiquetas de propósito distintas, evita que un mismo valor se use para dos fines y deja lugar para otros usos futuros de la clave del ciudadano. Los datos asociados del cifrado atan cada clave envuelta a su registro.

La Decisión 3 existe porque los dos problemas que este ADR corrige no fueron errores de implementación sino de diseño, y pasaron inadvertidos en decisiones cuidadosas. La causa raíz es simple de enunciar y de verificar, y dejarla escrita como invariante es la forma de que no reaparezca. El ejemplo del bloqueo de fila muestra por qué la regla incluye bloquear y no solo escribir: la forma más natural de serializar el cupo de un ciudadano sería bloquear su registro, y eso dejaría la misma marca que se busca eliminar. La unicidad de la etiqueta de cupo resuelve la serialización sin tocar el registro.

## Consecuencias

- Ningún actor puede determinar qué identidad publicó una propuesta a partir de los datos almacenados: ni quien obtenga la base o sus backups, ni quien obtenga además la configuración del despliegue, ni el operador. El primer límite del operador en `design/modelo_operativo.md` vuelve a sostenerse como imposible por diseño, y debe actualizarse para citar este ADR.
- Tampoco el propio ciudadano puede obtener del sistema la lista de propuestas que escribió, como ya ocurría con P-0018. Quien obtenga su frase conoce los días en que publicó durante el último año y qué propuestas apoya; como el autor apoya automáticamente su propuesta al publicarla (P-0012), un apoyo con la misma hora que la publicación sugiere la autoría, salvo que el autor lo haya retirado.
- El re-hasheo deja de revelar los apoyos de la identidad re-hasheada. La consecuencia de P-0029 sobre los backups queda efectivamente cumplida.
- Comparar backups o leer el orden físico de las filas revela cuándo hubo publicaciones y apoyos, pero no de quién: la misma información que es pública.
- **Riesgo residual por proximidad.** Las cuatro escrituras permitidas sobre el registro del ciudadano marcan momentos en que esa identidad estuvo presente. Con muy poca actividad en la plataforma, los apoyos y publicaciones inmediatamente posteriores pueden atribuírsele por cercanía. La atribución es probabilística, depende del volumen y se limita a esos momentos puntuales; el riesgo de la nueva aceptación de términos y condiciones ya estaba aceptado en el inventario de flujos (H-2). Un operador puede provocar esas escrituras cambiando los parámetros de Argon2id o la versión de los términos, pero ya no obtiene con ello ninguna lista de apoyos.
- El mismo canal de orden de inserción existe entre el registro del emisor (`{anon_seed, fecha_emision}`, P-0015) y el registro de ciudadanos de la aplicación destino. Excede este ADR, porque corresponde a la capa de identidad y al contrato de entrega (P-0026), y se analiza por separado.
- El registro del ciudadano incorpora la clave envuelta. Si un ciudadano pierde su frase, sus apoyos siguen contando y nadie puede retirarlos, y sus lugares de cupo vencen solos a los 365 días.
- Un eventual cambio de frase, que hoy no existe (P-0008), solo requeriría volver a cifrar la clave del ciudadano. Seguiría necesitando su propio ADR.
- Todas las operaciones sobre el cupo requieren una sesión activa, lo que ya ocurría: el cupo se consulta al iniciar la creación de una propuesta y desde "Mi identidad" (P-0028).
- Los datos iniciales de la demo (DI-0003) no se ven afectados: el seed no crea identidades, usa claves de apoyos efímeras y no registra consumo de cupo.
- La implementación debe obtener la salida cruda de Argon2id y almacenar solo los primeros 32 bytes. No puede usar el formato de hash codificado ni la función de verificación de la biblioteca, porque guardarían los 64 bytes, incluidos los que originan la clave de envoltura. La comparación del valor almacenado debe hacerse en tiempo constante.
- La implementación debe fijar la forma canónica del `propuesta_id` que entra en la etiqueta de apoyo (el identificador tal como se almacena, sin prefijos de presentación) y usar un único instante para determinar el `día` dentro de cada transacción de publicación.
- La implementación debe verificar con tests los invariantes de la Decisión 3 y la ausencia en los logs de los valores que la Decisión 2 prohíbe.
- La guía de instalación y operación debe advertir que las copias físicas de la base y el archivado del registro de transacciones conservan el orden y el momento de cada escritura, y relacionarlo con el riesgo residual por proximidad.
- Deben actualizarse: el campo "Estado" de P-0017, P-0018 y P-0029 (parcialmente supersedidos por este ADR); el glosario (clave del ciudadano, clave de envoltura, clave envuelta, clave de cupo, etiqueta de cupo, y la entrada de clave de apoyos); el inventario de flujos (F-AP-01, F-AP-02 y F-AP-08); `design/modelo_operativo.md`; y la sección "Qué datos se guardan" de los términos y condiciones en `textos_para_el_ciudadano.md`, que hoy describe el registro del cupo como asociado a la identidad.

## Referencias

- P-0001 — Visibilidad pública de la identidad anónima
- P-0005 — Gestión de sesiones de usuario
- P-0006 — Modelo de amenazas y supuestos de confianza
- P-0008 — Mecanismo de credencial de acceso: passphrase vs password
- P-0009 — Recepción y almacenamiento de la frase secreta en la plataforma
- P-0012 — Mecanismo de apoyo a propuestas
- P-0015 — Modelo de datos del emisor y ciclo de vida de identidades anónimas
- P-0017 — Límite anual de propuestas por ciudadano
- P-0018 — Modelo de datos de propuestas
- P-0020 — Política de logs y retención de metadatos
- P-0023 — Moderación de contenido y retiro de propuestas
- P-0026 — Contrato de entrega entre emisor y aplicación destino
- P-0027 — Actividad y expiración de la sesión
- P-0028 — Visibilidad del pseudónimo durante la sesión
- P-0029 — Registro de apoyos desvinculado de la identidad y señales temporales del ranking
- DI-0003 — Datos iniciales de la demo
- `design/modelo_operativo.md`
- `design/threat_model.md`
- `design/aplicaciones/participacion_ciudadana/textos_para_el_ciudadano.md`
- `notas/inventario_de_flujos_ui_ux.md` — F-AP-01, F-AP-02, F-AP-08, H-2
- `notas/propuesta_guia_de_instalacion.md` — semántica del cambio de parámetros de Argon2id
