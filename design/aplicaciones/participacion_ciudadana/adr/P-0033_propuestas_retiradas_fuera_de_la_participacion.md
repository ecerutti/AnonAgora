# P-0033 — Propuestas retiradas fuera de la participación

**Estado:** Activo

## Contexto

P-0023 creó el retiro de propuestas por causales legales y decidió cómo queda una propuesta retirada: conserva su `id`, su título y su cuerpo se reemplazan por los textos de la causal (el tombstone), su fecha pasa a ser la del retiro, y se eliminan sus apoyos y sus vínculos salientes (Decisiones 6 a 9). Los vínculos entrantes se mantienen, para que quien los siga llegue al tombstone y entienda qué pasó.

P-0023 presentó como ventaja de esa opción que el tombstone "no requiere tratamiento especial" en ranking, búsqueda ni filtros: "es una propuesta más con apoyos en cero que se ordena naturalmente al fondo del ranking" (Decisión 6, Opción C). P-0029 repitió la idea para las señales: "las propuestas retiradas participan de estos cálculos como cualquier otra" (Decisión 3). El inventario de flujos derivó de ahí que "la aplicación no tiene un flag dedicado para distinguir tombstones; el ciudadano los identifica por contenido" (F-AP-06).

Ningún documento decidió, en cambio, qué puede hacer un ciudadano con un tombstone después del retiro. Al construir el apoyo a propuestas en la demo (F-AP-07) apareció la consecuencia de tratarlo como una propuesta más:

- **Puede recibir apoyos.** El retiro deja el tombstone con cero apoyos y con la fecha del retiro como fecha de publicación. Para el ranking (P-0010) es una propuesta recién publicada, así que unos pocos apoyos lo suben y pueden darle señales. El conteo público pasaría a medir apoyos a algo sin contenido: P-0023 descartó conservar ese conteo justamente porque "un conteo agregado sin contenido al cual referirse no aporta señal interpretable" (Decisión 8).
- **Puede ser destino de propuestas vinculadas nuevas**, como si todavía hubiera algo que derivar.
- **No se ordena siempre al fondo.** Con el orden por relevancia queda al final, pero con "más recientes" encabeza el listado el día del retiro, y con "menos apoyos" aparece entre las primeras: estorba a quien busca, por ejemplo, propuestas que todavía nadie apoyó.
- **Aparece en la búsqueda** por las palabras del texto de la causal, ruido que P-0023 había aceptado.

La demo, por su parte, ya distinguía las propuestas retiradas sin que ningún documento lo previera: su modelo de datos guarda la causal aplicada y el servidor rechaza apoyar una propuesta retirada y retirarla dos veces. El resultado era un tratamiento mixto, que este ADR resuelve.

La pregunta tiene además una dimensión de confianza. La plataforma declara que no hay moderación editorial (P-0023, Decisión 1), pero la existencia misma del retiro puede leerse como una posibilidad de censura. La forma en que el sistema presenta los retiros es parte de cómo sostiene esa declaración ante el ciudadano.

Las preguntas de este ADR son:

- ¿El sistema distingue una propuesta retirada de una vigente? Si la distingue, ¿con qué dato, y cómo evita que ese dato sirva para ocultar propuestas?
- ¿Qué acciones admite una propuesta retirada?
- ¿Aparece en el listado, el ranking, las señales y la búsqueda? ¿Cómo se hacen visibles los retiros?
- Si el sistema distingue las retiradas, ¿conviene conservar su contenido original, como proponía la opción descartada por P-0023?

## Opciones consideradas

### Decisión 1 — Distinción entre propuestas vigentes y retiradas

#### Opción A — Sin distinción

El tombstone es una propuesta más, como describe P-0023. Ningún flujo sabe que existe el retiro.

Ventajas

- Ningún flujo necesita reglas propias para las propuestas retiradas.
- No agrega datos al modelo de propuestas.

Desventajas

- El tombstone admite apoyos y vínculos nuevos, con los problemas descritos en el contexto.
- Contradice la experiencia del ciudadano: los términos y condiciones ya llaman "aviso" a lo que queda en lugar de la propuesta retirada, y el sistema lo trataría como una propuesta.

#### Opción B — Marca de retiro

La propuesta retirada lleva registrada la causal aplicada; una propuesta sin causal registrada es vigente. El retiro es la única operación que registra una causal, y la registra en la misma transacción en que reescribe el contenido con los textos de esa causal. Es lo que hacía la demo.

Ventajas

- Una propuesta solo puede mostrarse de dos formas: como propuesta o como aviso de retiro. No existe un estado en el que una propuesta exista y no se muestre.
- La única manera de sacar una propuesta del listado es un retiro, que deja un aviso público con su causal. El dato que distingue los avisos no sirve para ocultar propuestas en silencio.
- Si una función olvida la regla, el error deja a la vista un aviso tratado como propuesta: se nota y se corrige, y no esconde nada.

Desventajas

- Agrega un dato al modelo de propuestas (P-0018).
- Cada función nueva tiene que respetar la regla. El costo relevante no es la cantidad de código, sino esa regla que el diseño de cada función debe tener presente.

#### Opción C — Marca de vigencia explícita, con exclusión por defecto

Cada propuesta lleva un estado explícito, sin valor por defecto: vigente o retirada. Las funciones de participación consideran solo las propuestas marcadas como vigentes, de modo que una propuesta sin la marca queda afuera.

Ventajas

- Si un error deja un aviso sin marcar como retirado, el aviso no se muestra como propuesta.
- Las funciones nuevas heredan la exclusión si parten del mismo acceso a las propuestas vigentes.

Desventajas

- Crea un tercer estado: una propuesta que existe y no se muestra, sin aviso ni causal. Ante un error, una propuesta legítima desaparece del listado, y el ciudadano puede entenderlo como que la plataforma no quiere publicarla o que espera que alguien la apruebe. Sugiere un mecanismo de revisión que no existe y ataca la declaración de que no hay moderación editorial.
- Ofrece un camino previsto para ocultar propuestas sin dejar rastro público: basta con quitarles la marca de vigencia. Un mecanismo con nombre propio invita a usarlo, aunque no se lo haya diseñado para eso.
- Agrega un dato al modelo de propuestas (P-0018) y la misma regla para cada función nueva que la Opción B.

### Decisión 2 — Acciones que admite una propuesta retirada

#### Opción A — Todas, como cualquier propuesta

Ventajas

- Sin reglas propias.

Desventajas

- Apoyos sin contenido al cual referirse, que además suben el tombstone en el ranking.
- Vínculos nuevos hacia algo que ya no es una propuesta.

#### Opción B — Solo se bloquean los apoyos

Ventajas

- Cierra el problema más visible, el de los apoyos.

Desventajas

- No responde a ninguna regla: el ciudadano no podría apoyar el tombstone, pero sí derivar propuestas de él. Cada acción futura reabriría la discusión.

#### Opción C — Ninguna acción de participación

El tombstone no admite apoyos, ni vínculos nuevos hacia él, ni ninguna otra acción de participación que se agregue en el futuro.

Ventajas

- Una sola regla, que se desprende de qué es un tombstone: la constancia de un retiro, no una propuesta.

Desventajas

- Bloquear los vínculos nuevos protege poco: quien quiera mantener viva la discusión sobre el contenido retirado puede publicar una propuesta sin vincularla. El bloqueo se justifica por coherencia, no por protección.

### Decisión 3 — Presencia en el listado, el ranking y la búsqueda

#### Opción A — Siguen apareciendo, sin acciones

Ventajas

- Los retiros quedan a la vista en el listado.

Desventajas

- Mezclan avisos con propuestas en el listado, el ranking y la búsqueda, con los problemas de orden descritos en el contexto.
- Es una distinción a medias: el tombstone compite en el listado con las propuestas, pero no se puede apoyar, y ninguna regla lo explica.
- La visibilidad de los retiros depende del orden que elija cada ciudadano: con relevancia quedan en las últimas páginas y con "más recientes" encabezan el listado. No es una señal legible.

#### Opción B — Excluidas, sin otra indicación

Ventajas

- Listado, ranking y búsqueda contienen solo propuestas.

Desventajas

- Los retiros solo se ven si se llega a un tombstone por su dirección o por un vínculo. La plataforma ocultaría de hecho cuántas propuestas se retiraron, que es parte de lo que el termómetro social tiene que mostrar.

#### Opción C — Registro público de retiros en una página aparte

Las retiradas salen del listado y una página aparte lista todos los retiros.

Ventajas

- Hace auditables los retiros.

Desventajas

- La página es una lista de avisos casi idénticos: su único contenido útil es cuántos hay, cuándo ocurrieron y por qué causal.
- Separa ese dato del lugar donde el ciudadano mira el termómetro: quien no vaya a buscarlo no lo ve.

#### Opción D — Excluidas del listado, con el total de retiros siempre a la vista

Las retiradas salen del listado, el ranking y las señales, y no se mezclan con las propuestas en los resultados de la búsqueda. El listado muestra siempre el total de propuestas retiradas, y ese total lleva al mismo listado reducido a las retiradas, con su número, su causal y la fecha del retiro.

Ventajas

- El listado, el ranking y la búsqueda contienen solo propuestas: ordenar por menos apoyos muestra las propuestas que nadie apoyó todavía, sin avisos.
- El dato que tienen los retiros (cuántos son, cuándo y por qué causal) queda en la página principal, a la vista de cualquiera y sin que tenga que buscarlo. Si la cantidad crece, se nota.
- No crea un registro aparte: es una vista del listado.

Desventajas

- Quien no mire el total no ve los retiros en el listado.
- Agrega el total y la vista de retiradas al listado.

### Decisión 4 — Contenido original de la propuesta retirada

P-0023 descartó conservar la fila original con un flag de retirada (Decisión 7, Opción A). Con una marca de retiro, esa opción parece más cercana: bastaría con guardar también el contenido. Se reconsidera aquí.

#### Opción A — Conservar el contenido original, oculto

Ventajas

- Permitiría saber después qué decía la propuesta retirada.

Desventajas

- No cumple el retiro: una orden judicial que manda retirar un contenido no se cumple guardándolo oculto en la base.
- Una de las causales por defecto es el contenido manifiestamente ilegal, por ejemplo datos personales de terceros o amenazas. Conservarlo es retener justamente lo que obligó a retirarlo, también en los backups durante su retención.
- No hay quién lo consulte por una vía prevista: el sistema no tiene perfil administrativo (P-0024). Solo el operador podría leerlo, entrando a la base, sin ningún control.
- El motivo del retiro ya queda registrado: es la causal, y es pública. La evidencia del retiro (la orden judicial, la denuncia) vive fuera del sistema.

#### Opción B — No conservarlo, como decidió P-0023

Ventajas

- El retiro elimina el contenido, como debe.
- Mantiene la minimización de datos de todo el diseño.

Desventajas

- Si una orden exige además conservar el contenido como prueba, el sistema no lo hace por sí mismo.

## Decisión

**Decisión 1.** Se adopta la Opción B: una propuesta está retirada si y solo si tiene registrada una causal de retiro. En este ADR, **propuesta vigente** designa una propuesta sin causal registrada; no es un dato almacenado. Se fijan estas reglas:

- **Solo hay dos formas de mostrarse.** Toda propuesta se muestra como propuesta, si está vigente, o como aviso de retiro, si está retirada. No existe ningún otro estado: ninguna propuesta existe sin mostrarse.
- **El retiro es la única salida del listado.** El retiro es la única operación que registra una causal. La registra en la misma transacción en que reescribe el contenido con los textos de esa causal (P-0023, Decisión 7), y es irreversible.
- **Publicar es atómico.** Una propuesta se crea publicada y vigente, o no se crea, y en ese caso el ciudadano recibe un error. Nunca queda pendiente ni a la espera de nada.
- **Toda exclusión es verificable.** Toda propuesta que no está en el listado figura en el total de retiros como aviso con su causal: el total de propuestas del listado más el total de retiros es el total de propuestas.

Toda función de participación parte de las propuestas vigentes. El sistema ofrece ese conjunto como un único acceso, del que parten el listado, el ranking, las señales, la búsqueda, los filtros, los apoyos y la creación de vínculos.

**Decisión 2.** Se adopta la Opción C: una propuesta retirada es un **aviso de retiro** y no admite ninguna acción de participación. En particular, no se puede apoyar ni ser destino de vínculos nuevos, y la interfaz no ofrece esas acciones sobre ella. Cada función de participación que se agregue en el futuro debe excluir las propuestas retiradas.

**Decisión 3.** Se adopta la Opción D:

- Las propuestas retiradas no aparecen en el listado con ningún orden, no participan del cálculo de la relevancia (P-0010) ni de las señales (P-0029), y no aparecen mezcladas con las propuestas en los resultados de la búsqueda por texto ni de los filtros (P-0019). Los totales y promedios que usan esos cálculos se toman sobre las propuestas vigentes.
- El filtro de vínculos a propuestas específicas (P-0019) admite indicar una propuesta retirada: devuelve las propuestas vigentes que la vinculan, porque esos vínculos entrantes se mantienen (P-0023, Decisión 9).
- El listado muestra siempre el total de propuestas retiradas. Ese total lleva a la vista de retiros: el listado reducido a las propuestas retiradas, ordenadas por fecha de retiro de la más reciente a la más antigua, cada una con su número, su causal y la fecha del retiro. La vista está disponible sin sesión, como el resto de la lectura (H-1). La forma de presentar el total, incluido si se muestra cuando es cero, es decisión de la interfaz.
- La búsqueda puede dar acceso a los avisos sin mezclarlos con las propuestas: por ejemplo, con un filtro de retiradas equivalente a la vista de retiros, o con una búsqueda por número que devuelva también avisos. La forma concreta se decide al diseñar la búsqueda (F-AP-05).
- Se llega a un aviso de retiro por su dirección, por los vínculos entrantes, por la vista de retiros y por los accesos que ofrezca la búsqueda. El aviso muestra su número, el título y el cuerpo de la causal y la fecha del retiro, y las propuestas que lo mencionan. No muestra apoyos, relevancia ni señales, porque no participa de ellos.

**Decisión 4.** Se adopta la Opción B: el contenido original no se conserva. El retiro se ejecuta como decidió P-0023 (Decisión 7), con una sola diferencia: además del `id` y los textos de la causal, la propuesta retirada conserva el identificador de la causal aplicada, que la marca como retirada. Un retiro solo se aplica a una propuesta vigente.

## Justificación

**Un aviso de retiro no es una propuesta.** P-0023 decidió que lo que queda después de un retiro informa qué pasó y por qué, y los términos y condiciones lo llaman "aviso". Tratarlo como una propuesta lo hace comportarse como lo que no es: se lo puede apoyar, derivar y ordenar entre las propuestas, y el ciudadano no puede saber si está ante una propuesta que habla de un retiro o ante el retiro mismo. La simplicidad de la Opción A era interna al sistema; para el ciudadano era confusa. Las Decisiones 1 a 3 derivan de esa idea: el sistema reconoce los avisos, no les permite participar y no los mezcla con las propuestas.

**La transparencia se sostiene mostrando los retiros, no confundiéndolos con propuestas.** La plataforma no puede prometer que nunca se retira nada, porque P-0023 lo permite por causales legales. Lo que puede prometer y cumplir es más acotado: no hay moderación editorial, solo se retira lo que la ley obliga, y todo retiro se ve. El total de retiros en el listado convierte esa promesa en algo verificable por el ciudadano en la página principal: si un día pasa de uno a treinta, se nota sin buscarlo. Si son muchos, puede indicar un problema con el contenido publicado o un uso abusivo de la vía judicial; a la plataforma no le corresponde juzgarlo, sino mostrarlo. La causal en la vista de retiros distingue además los retiros por orden judicial de los que el operador decide por iniciativa propia, que son los que más conviene que puedan auditarse.

**Ningún estado oculto.** La marca de vigencia de la Opción C parecía más segura porque, ante un error, deja la propuesta afuera en lugar de mostrar un aviso como propuesta. Para esta plataforma ese es el lado equivocado. Un aviso que se muestra como propuesta es un error visible y molesto que se corrige; una propuesta legítima que desaparece parece censura, y ataca la promesa central de que no hay moderación editorial. La marca de vigencia, además, crea un interruptor para ocultar propuestas en silencio: la propuesta seguiría existiendo, sin aviso ni causal, y nadie podría saber que falta. Con la marca de retiro, la única forma de sacar una propuesta del listado es un retiro, que deja un aviso público con su causal; quien quisiera quitar una propuesta "inconveniente" tendría que retirarla a la vista de todos, con la responsabilidad que fija P-0023. Esto no impide que un operador con acceso a la base borre una fila directamente, una capacidad que este diseño no crea ni elimina; impide que el sistema ofrezca un camino previsto y silencioso para hacerlo.

**El costo es una regla, no código.** La regla nueva es que cada función de participación tiene que excluir los avisos. El acceso único a las propuestas vigentes la concentra en un lugar, de modo que una función nueva la respeta si parte de él; si una función la olvida, el error deja un aviso a la vista, no una propuesta escondida. Es el precio de la decisión y se acepta.

**El contenido original no se recupera por tener una marca.** La marca de retiro no cambia los motivos por los que P-0023 descartó conservar la fila original: guardar el contenido oculto no cumple el retiro, retiene lo ilegal y crea un depósito de contenido retirado al que solo accede el operador por fuera de cualquier vía prevista. La causal registrada no revela nada sobre el contenido: la causal ya es pública en el título del aviso, y lo único que vincula el aviso con la propuesta original es su `id`, que P-0023 conserva a propósito para los vínculos entrantes. Si una orden exige conservar el contenido como prueba, el operador puede exportarlo antes del retiro, como un procedimiento externo, sin dejar en el sistema una capacidad permanente.

**Argumentos considerados y descartados.** Dos ventajas de distinguir los avisos se evaluaron y no pesaron en la decisión. Que una propuesta pueda imitar un aviso de retiro no tiene un efecto real: quien quiera denunciar una censura falsa puede hacerlo sin publicar nada, y evitarlo obligaría además a filtrar títulos al publicar. Que el sistema rechace un segundo retiro de la misma propuesta es una consecuencia, no un motivo: el retiro lo ejecuta el operador por línea de comandos (P-0024) y un retiro duplicado por error es improbable.

## Consecuencias

- **P-0018** queda parcialmente supersedido: la estructura de la propuesta suma la causal de retiro, vacía en las propuestas vigentes.
- **P-0023** queda parcialmente supersedido. En la Decisión 6 dejan de valer la ventaja de que el tombstone no requiere tratamiento especial y el ruido aceptado en la búsqueda, porque los avisos no se mezclan con las propuestas en los resultados. En la Decisión 7, la propuesta retirada conserva, además de su `id` y los textos de la causal, el identificador de la causal aplicada. El resto de P-0023 sigue vigente, incluidos la ausencia de moderación editorial, el catálogo de causales, quién puede retirar, el borrado del contenido, los apoyos y los vínculos salientes, y la conservación de los vínculos entrantes.
- **P-0029** queda parcialmente supersedido: las propuestas retiradas dejan de participar de los cálculos de las señales (Decisión 3).
- **DP-0003** queda parcialmente supersedido: la propuesta retirada sigue sin estilo propio, pero ya no cambia solo su contenido, porque el aviso no muestra apoyos, relevancia, señales ni acciones. `demo/design/guia_visual.md` se actualiza en consecuencia.
- **P-0019** sigue activo: sus filtros operan sobre las propuestas vigentes. Si la vista de retiros se ofrece además como un filtro de la búsqueda, y si se agrega una búsqueda por número, se decide al diseñar F-AP-05; la búsqueda por número revisaría lo que P-0019 dice sobre no mezclar identificadores con el texto libre.
- Cada función de participación nueva debe excluir los avisos de retiro, partiendo del acceso único a las propuestas vigentes. El inventario de flujos lo registra en F-AP-04, F-AP-05, F-AP-06, F-AP-07 y F-AP-08.
- El listado incorpora el total de retiros y la vista de retiros, con textos para el ciudadano propios.
- Los términos y condiciones no cambian: ya describen el retiro como un aviso con la causal, que conserva su número para los vínculos de otras propuestas.
- Quien no mire el total de retiros no ve los avisos en el listado. Es la contrapartida aceptada de no mezclarlos con las propuestas.
- Las propuestas retiradas antes de este ADR deben tener registrada su causal. La demo ya la registraba, así que sus datos no cambian.

## Referencias

- P-0010 — Ranking y visualización de propuestas
- P-0012 — Mecanismo de apoyo a propuestas
- P-0018 — Modelo de datos de propuestas
- P-0019 — Búsqueda y filtrado de propuestas
- P-0023 — Moderación de contenido y retiro de propuestas
- P-0024 — Ausencia de perfil administrativo
- P-0029 — Registro de apoyos desvinculado de la identidad y señales temporales del ranking
- DP-0003 — Dirección visual de la demo
- `design/aplicaciones/participacion_ciudadana/vinculacion_de_propuestas.md` — Vinculación entre propuestas
- `design/aplicaciones/participacion_ciudadana/textos_para_el_ciudadano.md` — Textos para el ciudadano (términos y condiciones, sección 6)
- `notas/inventario_de_flujos_ui_ux.md` — F-AP-04 a F-AP-08 y H-1
