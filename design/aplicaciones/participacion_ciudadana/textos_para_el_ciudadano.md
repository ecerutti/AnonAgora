# Textos para el ciudadano

Este documento especifica los textos que la aplicación de participación ciudadana muestra al ciudadano en el registro (F-CI-01 y F-AP-01), en el onboarding (tutorial y términos y condiciones, `notas/inventario_de_flujos_ui_ux.md`, F-AP-01 y H-2), en el ingreso y el cierre de sesión (F-AP-02 y F-AP-03), al dar y retirar apoyos (F-AP-07) y en las propuestas retiradas (avisos y vista de retiros, P-0033, y catálogo de causales, P-0023). Son textos de plataforma: valen para cualquier despliegue.

## Convenciones

- Los textos usan español rioplatense con voseo, como la demo (`demo/design/aplicaciones/participacion_ciudadana/i18n_y_a11y.md`). Un despliegue en otra variante del español los adapta sin cambiar su contenido.
- Lo que va entre llaves, como `{cupo_anual}`, es un **parámetro del despliegue**: cada despliegue lo completa con sus valores. La lista está en la sección "Parámetros".
- `{bloque_del_despliegue_*}` marca un lugar donde el despliegue puede insertar texto propio. Si no lo usa, el lugar queda vacío.
- El vocabulario sigue `design/glosario.md`. En particular, al ciudadano se le habla de su **identidad anónima**, no de su "pseudónimo", salvo cuando hay que distinguir el nombre de la frase secreta (glosario, entrada "pseudónimo").
- Los textos no prometen anonimato absoluto (`AGENTS.md`, "Promesas de anonimato"). Cada afirmación sobre privacidad tiene que poder sostenerse con un ADR.

## Parámetros

| Parámetro | Qué es | Origen |
|---|---|---|
| `{verificadores}` | Servicios con los que se verifica la identidad real | P-0007, P-0013 |
| `{cupo_anual}` | Propuestas por ciudadano cada 365 días (default 2) | P-0017 |
| `{cooldown}` | Plazo mínimo entre identidades de una misma persona (default 6 meses) | P-0015 |
| `{expiracion_sesion}` | Inactividad que cierra la sesión (default 1 hora) | P-0005 |
| `{largo_titulo}`, `{largo_cuerpo}` | Largo máximo del título y del cuerpo de una propuesta (default 200 y 20.000 caracteres) | P-0018 |
| `{maximo_vinculos}` | Propuestas que puede mencionar una propuesta (default 10) | `vinculacion_de_propuestas.md` |
| `{proveedor_revisor}` | Servicio externo del revisor de lenguaje | P-0011 |
| `{retencion_proveedor_revisor}` | Cuánto conserva ese servicio los textos recibidos | P-0011 |
| `{retencion_logs}` | Retención de los registros técnicos (default 7 días) | P-0020 |
| `{retencion_backups}` | Retención de las copias de seguridad de la base | Despliegue |
| `{catalogo_de_causales}` | Lista de causales de retiro vigentes, con su texto corto | P-0023 |
| `{tc_version}`, `{tc_vigencia}` | Número y fecha de vigencia de los T&C | F-AP-01 |
| `{frase_min_palabras}`, `{frase_min_caracteres}` | Mínimos de la frase secreta (default 4 palabras y 20 caracteres) | P-0008 |
| `{plazo_registro_pendiente}` | Tiempo para elegir la frase secreta después de aceptar la identidad (default 30 minutos) | P-0026 |
| `{vencimiento_emision_pendiente}` | Tiempo máximo que el emisor espera a que se complete un registro ya entregado a la plataforma (default 60 minutos) | P-0026, P-0032 |
| `{pseudonimo}` | El pseudónimo generado para el ciudadano (no es un parámetro del despliegue) | P-0002, P-0003 |
| `{fecha_fin_cooldown}` | Día a partir del cual el ciudadano puede obtener otra identidad (no es un parámetro del despliegue: el emisor lo calcula) | P-0015, P-0031 |

Si `{cupo_anual}` es 0 (sin límite), se omiten las frases que mencionan el límite.

## Registro

Tres pantallas del registro explican la identidad anónima en el momento en que el ciudadano la necesita. Las dos primeras las muestra el emisor de identidades (F-CI-01, pasos 1 y 8) y la tercera, la aplicación (F-AP-01, paso 2). El tutorial vuelve sobre estos temas solo como repaso.

El emisor muestra además tres pantallas que no explican nada nuevo: el paso que lleva a la plataforma después de aceptar la identidad (F-CI-01, paso 9), el aviso a quien ya tiene una identidad y el aviso a quien ya tiene un registro en curso (F-CI-01, paso 6).

### Inicio del registro — Cómo vas a participar

Para participar necesitás una **identidad anónima**. Se crea en tres pasos:

1. **Verificás que sos una persona real** con {verificadores}. Así cada persona tiene una sola identidad.
2. **Recibís un nombre**, como "Lobo Azul 714". Es tu identidad anónima: tu nombre dentro de la plataforma, sin vínculo con tu nombre real.
3. **Elegís una frase secreta**, que funciona como tu contraseña.

Funciona como la entrada a un edificio: en la puerta, un guardia controla tu documento y te da una pulsera con un número que no lleva tu nombre. Adentro participás con esa pulsera, y el guardia se queda afuera.

Para ingresar a la plataforma vas a usar tu identidad anónima y tu frase secreta. La plataforma no guarda tu nombre ni tu número de CUIT o CUIL.

Una vez creada tu identidad anónima, vas a poder obtener otra recién después de {cooldown}.

### Identidad anónima — Esta es tu identidad anónima

**{pseudonimo}**

Si no te gusta, podés generar otra. Cuando la aceptes, ya no se puede cambiar.

- **Recordala.** La vas a necesitar, junto con tu frase secreta, cada vez que ingreses.
- Solo vos la vas a ver: no aparece en tus propuestas ni en tus apoyos.
- No la compartas ni la anotes. Es la mitad de lo que te permite ingresar.

### Frase secreta — Elegí tu frase secreta

Tu frase secreta es como una contraseña, pero más larga y más fácil de recordar: una oración de al menos {frase_min_palabras} palabras y {frase_min_caracteres} caracteres que tenga sentido para vos. Por ejemplo, "mi perro come pizza los jueves" (no uses este ejemplo).

- **Elegí una frase que puedas recordar sin anotarla.** Si la anotás, quien encuentre la nota puede usar tu identidad.
- Intentá no usar frases conocidas, como refranes, letras de canciones o citas, ni datos tuyos que otras personas que te conozcan puedan adivinar.
- No uses una frase que ya uses en otros sitios.
- Si tu navegador ofrece guardar tu identidad anónima o tu frase secreta, no aceptes: cualquiera que use este dispositivo podría ingresar con ellas.

**Campos:** "Frase secreta" y "Repetí tu frase secreta". Cada campo tiene un botón **Mostrar** / **Ocultar** para ver lo que escribiste.

**Si las dos no coinciden:** "Las frases no coinciden. Revisalas con el botón Mostrar."

**Si la perdés, no hay forma de recuperarla.** Nadie puede restablecerla. Vas a poder obtener una identidad nueva recién {cooldown} después de haber obtenido esta, y no vas a poder volver a usar esta.

Arriba del título, la pantalla muestra la identidad anónima recién aceptada, para que el ciudadano la tenga a la vista mientras elige la frase (P-0028): "Tu identidad anónima: **{pseudonimo}**".

**Si la frase no alcanza los mínimos:** "Tu frase tiene que tener al menos {frase_min_palabras} palabras." o "Tu frase tiene que tener al menos {frase_min_caracteres} caracteres.", según cuál falte.

### Continuación — Falta elegir tu frase secreta

La muestra el emisor cuando el ciudadano acepta su identidad anónima. El botón lo lleva a la plataforma (P-0026).

Tu identidad anónima es **{pseudonimo}**. Recordala: la vas a necesitar cada vez que ingreses.

Falta el último paso: elegir tu frase secreta. Tu identidad queda creada recién cuando la elijas.

Tenés {plazo_registro_pendiente} para hacerlo. Si pasa ese tiempo, vas a tener que empezar el registro de nuevo.

**Botón:** Continuar

### Identidad ya emitida — Ya tenés una identidad anónima

La muestra el emisor, después de la verificación, a quien obtuvo una identidad hace menos de {cooldown} (resolución de H-5). No es un error.

Con tu verificación ya se creó una identidad anónima. Vas a poder obtener otra a partir del **{fecha_fin_cooldown}**.

- Si conservás tu identidad anónima y tu frase secreta, ingresá con ellas.
- Si las perdiste, no hay forma de recuperarlas. El sistema no guarda qué identidad anónima corresponde a cada persona, así que no puede mostrártela ni restablecerla.

**Enlace:** Ir a ingresar

### Registro en curso — Ya tenés un registro en curso

La muestra el emisor, después de la verificación, a quien ya aceptó una identidad anónima en otro registro y todavía no eligió su frase secreta (P-0032). No es un error.

Con tu verificación ya se empezó otro registro, que está esperando que elijas tu frase secreta. Volvé a la pestaña o al dispositivo donde lo empezaste y completalo ahí.

Si ya no podés volver a ese registro, esperá a que venza: tarda {vencimiento_emision_pendiente} como máximo. Después vas a poder empezar de nuevo.

**Enlace:** Volver al inicio

### Mensajes del registro

| Momento | Texto |
|---|---|
| Otra emisión tomó la identidad propuesta mientras el ciudadano decidía (P-0025) | Otra persona recibió esa identidad anónima mientras decidías. Te proponemos esta otra. |
| No se pudo reservar o entregar la identidad (P-0022, Decisión 3) | No pudimos registrar tu identidad anónima. Probá de nuevo en unos minutos. No se creó ninguna identidad, así que podés volver a empezar cuando quieras. |
| El registro venció antes de completarse (P-0025, P-0026) | Pasó demasiado tiempo y el registro venció. No se creó ninguna identidad. Podés empezar de nuevo. |
| El ciudadano intenta seguir un registro después de haber empezado otro (P-0032) | Este registro quedó sin efecto porque empezaste otro después. Seguí en el más reciente, o empezá de nuevo. |
| El navegador no tiene JavaScript, en la frase secreta y en el ingreso (P-0009) | Para registrarte o ingresar necesitás activar JavaScript en tu navegador. Tu frase secreta se transforma en tu dispositivo antes de enviarse, y así la plataforma nunca la recibe. |

## Tutorial

Seis pantallas cortas. Cada una tiene un título y un texto. El ciudadano avanza con "Siguiente" y puede volver a la anterior. No hay botón para saltear (F-AP-01).

### Pantalla 1 — Un termómetro social

Esta plataforma es un espacio para que la ciudadanía proponga ideas, acompañe las de otras personas y vea qué propuestas reúnen más apoyo.

### Pantalla 2 — Apoyar

La forma más simple de participar es apoyar propuestas que ya existen.

- Cada propuesta se apoya con un solo botón. No hay votos negativos ni puntajes (estrellitas).
- Podés retirar tu apoyo cuando quieras.
- La cantidad de apoyos de cada propuesta es pública, pero no se puede ver quienes dieron su apoyo.

### Pantalla 3 — Crear una propuesta

Antes de crear una propuesta, buscá si alguien ya planteó algo parecido. Muchas veces la mejor forma de participar es sumar tu apoyo a una idea que ya existe.

- Podés publicar hasta {cupo_anual} propuestas cada 365 días. Cada propuesta ocupa un lugar durante 365 días desde que la publicás.
- Una propuesta publicada no se puede editar ni borrar. Revisala bien antes de publicar.
- Si querés mejorar o continuar una idea existente, podés crear una propuesta nueva vinculada a la original.
- Un revisor automático controla el lenguaje (insultos, agresiones), no las ideas. Si encuentra un problema, te lo indica antes de publicar.

### Pantalla 4 — Cómo leer el ranking

Las propuestas se ordenan por **relevancia**. La propuesta más relevante se muestra primero. Junto a la relevancia siempre ves la cantidad real de apoyos.

- 🔥 **Tendencia:** está reuniendo muchos apoyos en las últimas 48 horas.
- 🌱 **Emergente:** se publicó hace menos de 7 días y suma apoyos más rápido que el promedio.

Cuando hay poca actividad en la plataforma, estas dos señales no se muestran.

### Pantalla 5 — Tu identidad

- Tus propuestas se publican **sin autor**: no muestran tu identidad anónima ni ningún dato tuyo.
- Para ingresar necesitás tu identidad anónima y tu frase secreta. Solo vos ves tu identidad anónima; no la compartas.
- **Tu frase secreta no se puede recuperar.** Nadie puede restablecerla. Si la perdés, vas a poder obtener una identidad nueva recién {cooldown} después de haber obtenido esta.
- La sesión se cierra sola después de {expiracion_sesion} sin actividad, sin aviso previo. Lo que estabas escribiendo y no publicaste se pierde.
- Cuando escribas una propuesta, evitá detalles personales que te hagan reconocible.

### Pantalla 6 — Antes de empezar

Para terminar, te vamos a pedir que leas y aceptes los términos y condiciones. Ahí se explica con más detalle qué datos se guardan, qué límites tiene la protección de tu identidad y en qué casos una propuesta puede retirarse.

{bloque_del_despliegue_tutorial}

## Términos y condiciones

### Encabezado

**Términos y condiciones** — versión {tc_version}, vigente desde {tc_vigencia}.

{bloque_del_despliegue_tc_inicio}

### 1. El servicio

Esta plataforma permite a las personas publicar propuestas y apoyar las de otras personas sin mostrar su identidad real. Es un termómetro social: sus resultados no son vinculantes ni obligan a ninguna autoridad.

### 2. Quién puede participar

Participan personas que verificaron su identidad real con {verificadores}. Con esa verificación obtienen una **identidad anónima**, un nombre como "Lobo Azul 714" sin vínculo con su nombre real, y eligen una frase secreta para ingresar con ella.

### 3. Tu identidad anónima y tu frase secreta

- Tu identidad anónima y tu frase secreta son tu credencial. Quien las conozca puede participar en tu nombre.
- La frase secreta no se guarda en la plataforma y **no se puede recuperar ni restablecer** por ningún medio.
- Una identidad anónima no se puede dar de baja, ni a tu pedido ni por decisión de quien administra la plataforma. Si obtenés una identidad nueva después de {cooldown}, la anterior no se anula.
- Cuidar tu credencial es tu responsabilidad.

### 4. Reglas de participación

- Cada identidad puede apoyar una vez cada propuesta y retirar su apoyo cuando quiera.
- Cada identidad puede publicar hasta {cupo_anual} propuestas cada 365 días.
- **Las propuestas publicadas no se pueden editar ni borrar**, tampoco a pedido de quien las escribió. Para continuar o mejorar una idea se crea una propuesta nueva vinculada.
- Antes de publicar, un revisor automático evalúa el lenguaje de la propuesta. No evalúa las ideas. Si el revisor no está disponible, la publicación no es posible hasta que vuelva a estarlo.
- **El texto de cada propuesta se envía, antes de publicarse, a un servicio externo de moderación ({proveedor_revisor})**, que lo conserva hasta {retencion_proveedor_revisor}. Solo se envía el texto de la propuesta, sin datos de tu identidad.

### 5. Contenido que no está permitido

Sos responsable de lo que publicás. No publiques:

- contenido ilegal según la ley aplicable;
- amenazas contra personas concretas;
- datos personales de otras personas;
- contenido que infrinja derechos de terceros, como derechos de autor.

El revisor automático controla la forma del lenguaje. Que una propuesta lo supere no significa que su contenido sea lícito.

### 6. Retiro de propuestas

No hay moderación editorial: nadie revisa ni aprueba las propuestas. Una propuesta publicada solo puede retirarse por estas causales legales:

{catalogo_de_causales}

El retiro lo ejecuta quien administra la plataforma ante una orden judicial, o por iniciativa propia ante contenido manifiestamente ilegal. Cuando se retira una propuesta, se eliminan su contenido, sus apoyos y los vínculos que declaraba. En su lugar queda un aviso con la causal, que conserva su número para que los vínculos de otras propuestas sigan funcionando.

### 7. Qué datos se guardan

**Al verificar tu identidad**, el componente que emite las identidades anónimas guarda un valor derivado de tu CUIT o CUIL, que no permite recuperar el número. Los usa solo para que cada persona tenga una sola identidad por vez. Ese componente no guarda nada que permita vincular la identidad anónima con vos. Guarda esos datos por grupos, mezclados con los de otras personas que se registraron en los mismos días, para que el momento de tu registro no te distinga.

**En la plataforma** se guarda:

- tu identidad anónima y un valor derivado de tu frase secreta que permite verificarla, pero no la frase;
- una clave generada al azar y cifrada con tu frase secreta, que la plataforma solo puede usar mientras tenés la sesión abierta, para reconocer tus apoyos y tu límite de propuestas;
- si completaste el tutorial y qué versión de estos términos aceptaste;
- tus propuestas, **sin indicar quién las escribió**;
- para controlar el límite de propuestas, el día de cada publicación del último año, **sin tu identidad** y sin indicar cuál publicaste;
- tus apoyos, **sin tu identidad**;
- registros técnicos de funcionamiento, sin tu dirección IP ni tu identidad anónima, que se borran a los {retencion_logs}.

Las copias de seguridad de la base de datos se conservan {retencion_backups}.

### 8. Límites de la protección de tu identidad

La plataforma está diseñada para separar tu identidad real de lo que hacés en ella. Esa protección tiene límites que tenés que conocer:

- **El servicio de verificación** ({verificadores}) puede saber que te verificaste para usar esta plataforma. No recibe información sobre lo que hacés en ella.
- **Lo que escribís podría identificarte** si dejas detalles personales o información que le permita a alguien reconocerte.
- **Cuando hay poca actividad**, tu participación queda menos mezclada con la de los demás. Las protecciones que dependen de mezclar tu actividad con la de otras personas son más débiles en esos momentos. Lo mismo pasa con tu registro: los datos de tu verificación se guardan mezclados con los de quienes se registraron en los mismos días, y si fueron pocas personas, esa mezcla protege menos.
- **Tu dispositivo y tu conexión** quedan fuera del alcance de la plataforma. Quien tenga acceso a tu dispositivo o a tu navegador, o tu proveedor de internet, puede saber que usás este sitio.
- **El diseño no protege frente a que todos los responsables del sistema se pongan de acuerdo** para identificarte, ni frente a alguien que controle por completo su infraestructura.
- **Modo de diagnóstico.** Si quien administra la plataforma activa este modo para resolver un problema técnico, todas las pantallas muestran un aviso visible, los registros técnicos son más detallados y la plataforma te pide confirmación antes de cada acción.
- **Frente a un requerimiento legal**, quien administra la plataforma puede retirar una propuesta según la sección 6. La plataforma no guarda quién escribió cada propuesta.

### 9. Disponibilidad

El servicio puede no estar disponible en algunos momentos. La sesión se cierra sola después de {expiracion_sesion} sin actividad, sin aviso previo, y se pierde lo que no hayas publicado.

### 10. Cambios en estos términos

Si estos términos cambian, la próxima vez que ingreses te vamos a mostrar el texto nuevo. Para seguir participando vas a tener que aceptarlos. Si no los aceptás, no vas a poder participar, pero tus propuestas y tus apoyos anteriores se mantienen.

{bloque_del_despliegue_tc_fin}

### Botones

**Acepto** · **No acepto**

## Mensajes del onboarding

| Momento | Texto |
|---|---|
| Rechazo de los T&C | Para participar es necesario aceptar los términos y condiciones. Tu identidad anónima ya está creada: cuando quieras, volvé a ingresar con tu identidad anónima y tu frase secreta y te los vamos a mostrar de nuevo. |
| Encabezado ante una versión nueva | Actualizamos los términos y condiciones. Para seguir participando, leelos y aceptalos. |

## Ingreso

Textos de la pantalla de ingreso (F-AP-02), de la bienvenida y de "Mi identidad" (P-0028) y del cierre de sesión (F-AP-03, P-0027).

### Pantalla de ingreso — Ingresar

Ingresá con tu identidad anónima y tu frase secreta.

**Campos:** "Identidad anónima", con la ayuda "Por ejemplo, Lobo Azul 714. Podés escribirla sin mayúsculas, sin acentos y sin espacios.", y "Frase secreta", con un botón **Mostrar** / **Ocultar**. Ningún campo viene cargado (P-0005).

**Debajo de los campos:** "Si tu navegador ofrece guardar tu identidad anónima o tu frase secreta, no aceptes: cualquiera que use este dispositivo podría ingresar con ellas." Los navegadores ofrecen guardar lo que se escribe en un campo de contraseña, y la plataforma no puede impedirlo sin exponer la frase de otras formas (por ejemplo, ante un lector de pantalla).

**Botón:** Ingresar

**Enlaces:** "¿Olvidaste tus credenciales?" y "Todavía no tengo una identidad anónima", que lleva al registro.

**Si la identidad o la frase no son correctas:** "La identidad anónima o la frase secreta no son correctas. Revisalas y probá de nuevo." El mensaje es el mismo cuando la identidad no existe y cuando la frase no coincide (P-0020).

### Credenciales olvidadas — Si olvidaste tu identidad anónima o tu frase secreta

Pantalla informativa a la que lleva "¿Olvidaste tus credenciales?" (resolución de H-4). No tiene formularios.

No hay forma de recuperarlas. La plataforma no guarda tu frase secreta ni qué identidad anónima corresponde a cada persona, así que nadie puede restablecerlas ni decirte cuáles son.

Antes de darlas por perdidas, tené en cuenta:

- **La identidad anónima** se forma con un animal, un color o una cualidad y un número, como "Lobo Azul 714". No importan las mayúsculas, los acentos ni los espacios.
- **La frase secreta** tampoco distingue mayúsculas, acentos ni signos de puntuación. Sí importan las palabras y su orden.

Si no las recordás:

- Vas a poder obtener una identidad nueva cuando pasen {cooldown} desde que obtuviste la anterior. Al verificar tu identidad, el registro te indica la fecha.
- La identidad anterior no se anula: sus propuestas y sus apoyos se mantienen, pero no vas a poder volver a usarla.

**Enlaces:** "Volver a ingresar" y "Obtener una identidad nueva", que lleva al registro.

### Bienvenida

La muestra el listado de propuestas una sola vez, al ingresar y al terminar el registro (P-0028). Desaparece al cerrarla o al pasar a otra pantalla.

Ingresaste como **{pseudonimo}**. Solo vos ves tu identidad anónima.

**Botón:** Cerrar

### Mi identidad

Pantalla donde el ciudadano consulta su identidad anónima cuando quiere (P-0028). La identidad aparece recién al pedirla.

Tu identidad anónima no queda a la vista mientras usás la plataforma, porque es la mitad de lo que te permite ingresar.

**Botón:** Mostrar mi identidad anónima / Ocultar

### Cierre de sesión

| Momento | Texto |
|---|---|
| La sesión se cerró por inactividad (P-0027). Se muestra en la pantalla de ingreso, sin mencionar la identidad. | La sesión se cerró por inactividad. Para seguir, volvé a ingresar. |
| El ciudadano eligió salir | Sin mensaje. |

## Apoyos

Textos del control de apoyo en el detalle de una propuesta (F-AP-07). Una propuesta retirada no admite apoyos ni vínculos nuevos (P-0033): no muestra el control de apoyo ni el de crear una vinculada, ni la invitación a ingresar para hacerlo.

### Control de apoyo

| Estado | Texto sobre el control | Botón | Nota debajo de las acciones |
|---|---|---|---|
| No la apoya | Sin texto. | **Apoyar esta propuesta** | Tu apoyo se suma al conteo público. Nadie puede ver quiénes apoyaron. |
| La apoya | Apoyás esta propuesta. | **Retirar mi apoyo** | Podés retirar tu apoyo cuando quieras. Nadie puede ver quiénes apoyaron. |
| Acaba de apoyarla (una sola vez) | Tu apoyo quedó registrado. | **Retirar mi apoyo** | Igual que "La apoya". |
| Acaba de retirar su apoyo (una sola vez) | Retiraste tu apoyo. | **Apoyar esta propuesta** | Igual que "No la apoya". |

**Sin sesión:** "Para apoyar esta propuesta o crear una vinculada, ingresá con tu identidad anónima o registrate." (H-1)

### Confirmación del retiro — ¿Retirar tu apoyo?

Confirmación de H-8. Dar apoyo no pide confirmación.

La propuesta va a tener un apoyo menos en el conteo público. Podés volver a apoyarla cuando quieras.

**Botones:** Retirar mi apoyo / Cancelar

## Búsqueda y filtros

Textos de la búsqueda y los filtros del listado (F-AP-05, P-0019).

**Campo de búsqueda:** el ejemplo "Buscar propuestas"; para lectores de pantalla, "Buscar en títulos y textos, o por número de propuesta", y como texto emergente, "Palabras del título o del texto, o un número de propuesta". El botón de la lupa se llama "Buscar". **Búsqueda avanzada:** un botón con ícono llamado "Búsqueda avanzada" ("Búsqueda avanzada ({n} filtros activos)" con filtros activos, que además muestra el número sobre el ícono), y el botón "Aplicar filtros".

| Grupo | Opciones y ayudas |
|---|---|
| Señales | Tendencia / Emergente |
| Mis apoyos | Todas / Apoyadas por mí / No apoyadas por mí. Sin sesión: "Para filtrar por tus apoyos, ingresá con tu identidad anónima." |
| Apoyos | Desde / Hasta |
| Fecha de publicación | Desde / Hasta |
| Menciona a | Números de propuesta |
| Cantidad de vínculos | Desde / Hasta. "Las propuestas que menciona y las que la mencionan." |
| Retiradas | Ver solo las propuestas retiradas |

**Orden con texto:** "Mejor coincidencia", con la bajada "Ordenadas por coincidencia con lo que buscaste."

**Acceso por número (P-0033):** "Propuesta con el número que buscaste:" o "Aviso de retiro con el número que buscaste:", seguido del número y el título.

**Resultados:** el conteo del listado y el enlace "Quitar la búsqueda y los filtros". Sin resultados: "Ninguna propuesta coincide con la búsqueda" y "Probá con otras palabras o con menos filtros."; si el número buscado existe: "Ninguna otra propuesta coincide con la búsqueda". Con el filtro de retiradas, la bajada es "Las propuestas retiradas por causal legal, de la más reciente a la más antigua." y, sin resultados, "Ninguna propuesta retirada coincide con la búsqueda". Si además hay filtros de participación activos: "Las propuestas retiradas no participan: los filtros de señales, apoyos y vínculos no se les aplican."

**Errores de los filtros:**

| Caso | Texto |
|---|---|
| Algo que no es un número de propuesta | “{texto}” no es un número de propuesta. Los números tienen cuatro caracteres, como #8KF2. *(con varios: "“{a}” y “{b}” no son números de propuesta. …")* |
| Más de 10 propuestas en "Menciona a" | Indicá hasta 10 propuestas. |
| Cantidad con puntos o comas | Escribí cantidades de apoyos sin puntos ni comas. *(o "de vínculos")* |
| Rango invertido | El valor de “desde” no puede ser mayor que el de “hasta”. |
| Fecha inválida | Elegí fechas válidas. |
| Fechas invertidas | La fecha “desde” no puede ser posterior a la fecha “hasta”. |

## Creación de propuestas

Textos del flujo de creación (F-AP-08). Si `{cupo_anual}` es 0 (sin límite), se omiten las frases que mencionan los lugares. Con `{cupo_anual}` en 1, las frases pasan al singular ("tu lugar").

### Cupo agotado — Ya usaste tus {cupo_anual} lugares para publicar

Se muestra en lugar del editor cuando no quedan lugares (F-AP-08, paso 1; P-0017).

Podés publicar hasta {cupo_anual} propuestas cada 365 días. Cada propuesta ocupa un lugar durante 365 días desde que la publicaste.

- Un lugar se libera el {fecha}. *(una línea por lugar ocupado)*

Mientras tanto, podés apoyar las propuestas que ya existen.

**Enlace:** Volver a las propuestas (o "Volver a la propuesta", si se entró desde una)

### Recordatorio — Antes de crear una propuesta

Solo al entrar desde el listado o la barra superior, no desde una propuesta (F-AP-08, paso 2).

Buscá si alguien ya planteó algo parecido. Muchas veces la mejor forma de participar es sumar tu apoyo a una propuesta que ya existe.

Podés publicar hasta {cupo_anual} propuestas cada 365 días. *(Si ya usó alguno: "Te quedan {n} lugares." o "Te queda 1 lugar.")*

**Botón y enlace:** Escribir mi propuesta / Buscar entre las propuestas

### Editor — Nueva propuesta

Tu propuesta se publica **sin autor**: no muestra tu identidad anónima ni ningún dato tuyo. Una vez publicada no se puede editar ni borrar.

**Nota del cupo:** "Esta propuesta va a ocupar uno de los {n} lugares que te quedan para publicar, durante 365 días." Con un solo lugar disponible: "Esta propuesta va a ocupar el último lugar que te queda para publicar, durante 365 días."

| Campo | Ayuda |
|---|---|
| Título | Hasta {largo_titulo} caracteres. Que se entienda de qué trata. |
| Texto de la propuesta | Hasta {largo_cuerpo} caracteres. Las direcciones web se muestran como texto, sin enlace. *(Solo sin JavaScript, cuando no hay editor visual:)* Para dar formato, escribí ## al comienzo de un subtítulo, \*\*negrita\*\*, \_cursiva\_, un guion al comienzo de cada elemento de una lista y > al comienzo de una cita. |
| Propuestas que mencionás (opcional) | Números de otras propuestas, separados por espacios o comas, como #8KF2. Hasta {maximo_vinculos}. |

**Buscador de propuestas para mencionar (H-12)**, debajo del campo de vínculos: "Buscar una propuesta para mencionar", con el ejemplo "Palabras del título o del texto, o un número" y el botón Buscar. Cada resultado tiene el botón "Mencionar", que pasa a "Mencionada" cuando el número ya está en el campo. Sin resultados: "Ninguna propuesta coincide con la búsqueda."

**Barra de formato:** botones con ícono, cuyo nombre (para lectores de pantalla y como texto emergente) es Subtítulo, Negrita, Cursiva, Lista, Lista numerada y Cita. El texto emergente del primero es "Subtítulo: convierte la línea entera".

Al revisarla, un revisor automático controla el lenguaje, no las ideas. Para eso, el texto se envía a {proveedor_revisor}, sin ningún dato de tu identidad. Si está bien, vas a ver cómo queda antes de publicarla.

**Botón y enlace:** Revisar la propuesta / Cancelar. Mientras el servidor revisa, el botón dice "Revisando el lenguaje…".

**Errores de los campos:**

| Caso | Texto |
|---|---|
| Título vacío | Escribí un título. |
| Título largo | El título puede tener hasta {largo_titulo} caracteres y tiene {n}. |
| Texto vacío | Escribí el texto de la propuesta. |
| Texto largo | El texto puede tener hasta {largo_cuerpo} caracteres y tiene {n}. |
| Algo que no es un número | “{texto}” no es un número de propuesta. Los números tienen cuatro caracteres, como #8KF2. |
| Demasiados vínculos | Podés mencionar hasta {maximo_vinculos} propuestas. |
| Número inexistente | No existe ninguna propuesta con el número #{id}. *(con varios: "No existen propuestas con los números …")* |
| Propuesta retirada (P-0033) | La propuesta #{id} fue retirada y no se puede mencionar. *(con varias: "Las propuestas … fueron retiradas y no se pueden mencionar.")* |

### Vista previa — Revisá tu propuesta antes de publicarla

Se muestra cuando el revisor aprobó el texto.

El revisor de lenguaje no encontró problemas. Así se va a ver; una vez publicada no se puede editar ni borrar.

*(la propuesta como va a quedar, con "Propuestas que menciona" y el título de cada una, y la nota del cupo)*

**Botones:** Publicar la propuesta / Seguir editando. Mientras el servidor publica, el primero dice "Publicando…".

### Rechazo del revisor — Revisá el lenguaje de tu propuesta

Texto de P-0011. Vuelve al editor con el texto como estaba.

Tu propuesta es importante. Para que pueda ser publicada y leída correctamente por otros ciudadanos y autoridades, por favor revisá y corregí el uso de lenguaje ofensivo o inapropiado detectado.

*Aspecto a revisar: {aspecto}* (con varios: "Aspectos a revisar: {aspecto}; {aspecto}"). Los aspectos son los de P-0011: "Lenguaje agresivo o amenazante", "Lenguaje discriminatorio", "Contenido que promueve o describe violencia" e "Instrucciones para actividades ilegales".

### Revisor no disponible — No se pudo revisar tu propuesta

Fallo del revisor agotados los reintentos (P-0022, Decisión 4; H-7). Vuelve al editor con el texto como estaba; el servidor no lo guarda.

El servicio que revisa el lenguaje de las propuestas no está disponible en este momento. Para no perder tu propuesta, copiala y guardala por tu cuenta, y volvé a intentar publicarla en unos minutos.

### Propuesta publicada

En el detalle de la propuesta recién publicada, una sola vez:

**Tu propuesta quedó publicada.** Se muestra sin autor y ya cuenta con tu apoyo. No se puede editar ni borrar.

## Propuestas retiradas

Textos de los avisos de retiro, que no se mezclan con las propuestas (P-0033). El texto del aviso mismo es el de su causal (sección siguiente).

**Total en el listado**, junto al conteo de propuestas: "1 propuesta retirada por causal legal" o "{n} propuestas retiradas por causal legal", que lleva a la vista de retiros. Si no hay ninguna: "Ninguna propuesta retirada".

### Vista de retiros — Propuestas retiradas

Una propuesta solo puede retirarse por las causales legales de los términos y condiciones. En su lugar queda un aviso con la causal.

**Conteo:** "1 propuesta retirada" o "{n} propuestas retiradas". Cada aviso se lista con su número, su título y "Retirada el {fecha}".

**Si no hay ninguna:** "Ninguna propuesta fue retirada".

### Aviso de retiro

**Ficha:** "Número" y "Retirada", con la fecha del retiro. No muestra apoyos, relevancia ni señales, ni ninguna acción o invitación a ingresar.

**Vínculos:** "Propuestas que la mencionan". En la lista de vínculos de una propuesta, un aviso de retiro lleva "Retirada" en lugar de su cantidad de apoyos.

## Catálogo de causales de retiro por defecto

P-0023 define dos causales por defecto. El título del aviso que reemplaza a la propuesta se arma como "Propuesta removida por" seguido del texto corto. El texto largo es el cuerpo del aviso. La fecha que muestra la propuesta retirada pasa a ser la del retiro.

### Orden judicial

- **Identificador:** `orden_judicial`
- **Texto corto:** orden judicial
- **Texto largo:** Esta propuesta fue retirada para cumplir una orden judicial recibida por quien administra la plataforma. Su contenido, sus apoyos y los vínculos que declaraba fueron eliminados y no se conservan en el sistema. El retiro no es una evaluación de las ideas que planteaba. Las propuestas que la mencionaban siguen publicadas. La fecha que se muestra es la del retiro.

### Contenido manifiestamente ilegal

- **Identificador:** `contenido_manifiestamente_ilegal`
- **Texto corto:** contenido manifiestamente ilegal
- **Texto largo:** Esta propuesta fue retirada por quien administra la plataforma porque su contenido era manifiestamente ilegal según la ley aplicable; por ejemplo, amenazas contra personas concretas, datos personales de terceros o infracciones a derechos de autor. Su contenido, sus apoyos y los vínculos que declaraba fueron eliminados y no se conservan en el sistema. El retiro no es una evaluación de las ideas que planteaba. Las propuestas que la mencionaban siguen publicadas. La fecha que se muestra es la del retiro.

## Referencias

- P-0001 — Visibilidad pública de la identidad anónima
- P-0002 — Representación de identidades anónimas mediante pseudónimos amigables
- P-0003 — Selección del pseudónimo de identidad anónima
- P-0004 — Autenticación de identidad anónima
- P-0005 — Gestión de sesiones de usuario
- P-0006 — Modelo de amenazas y supuestos de confianza
- P-0008 — Mecanismo de credencial de acceso: passphrase vs password
- P-0009 — Recepción y almacenamiento de la frase secreta en la plataforma
- P-0010 — Ranking y visualización de propuestas
- P-0011 — Revisor automático de lenguaje en propuestas
- P-0012 — Mecanismo de apoyo a propuestas
- P-0015 — Modelo de datos del emisor y ciclo de vida de identidades anónimas
- P-0016 — Invalidación de identidades anónimas en la plataforma participativa
- P-0017 — Límite anual de propuestas por ciudadano
- P-0018 — Modelo de datos de propuestas
- P-0020 — Política de logs y retención de metadatos
- P-0022 — Comportamiento ante fallos de servicios externos y componentes críticos
- P-0023 — Moderación de contenido y retiro de propuestas
- P-0025 — Unicidad y desambiguación de pseudónimos
- P-0026 — Contrato de entrega entre emisor y aplicación destino
- P-0027 — Actividad y expiración de la sesión
- P-0028 — Visibilidad del pseudónimo durante la sesión
- P-0029 — Registro de apoyos desvinculado de la identidad y señales temporales del ranking
- P-0030 — Registro del cupo desvinculado de la identidad y clave del ciudadano envuelta
- P-0031 — Registro del emisor guardado en lotes mezclados
- `design/aplicaciones/participacion_ciudadana/vinculacion_de_propuestas.md` — Vinculación entre propuestas
- `notas/inventario_de_flujos_ui_ux.md` — F-CI-01, F-AP-01 (onboarding), F-AP-02, F-AP-03, H-2, H-4 y H-5