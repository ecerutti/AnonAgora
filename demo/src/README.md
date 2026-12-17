# Código de la demo

Dos servicios en TypeScript que se despliegan como servidores separados, cada uno con su
imagen, su base PostgreSQL y solo sus variables (DI-0001, DI-0002, DI-0005), y que se hablan
por un canal con mTLS (DI-0006):

- **Emisor** (`emisor/`, esquema `emisor`): emite las identidades anónimas. Tiene el recorrido
  del registro (F-CI-01): explicación, verificación de identidad simulada (ANSES o ARCA, con
  CUIL ficticios), identidad anónima propuesta y entrega a la aplicación.
- **Aplicación destino** (`aplicacion/`, esquema `participacion`): la plataforma de
  participación. Muestra el listado de propuestas, el detalle de cada una y los términos y
  condiciones, y tiene el registro (frase secreta, tutorial y aceptación de los términos), el
  ingreso, "Mi identidad", el cierre de sesión, dar y retirar apoyos (F-AP-07) y crear
  propuestas (F-AP-08) con el cupo anual sin identidad (P-0030) y el revisor de lenguaje real
  (P-0011). Las propuestas retiradas se muestran como avisos de retiro, fuera del listado, con
  el total de retiros a la vista y una vista de retiros (P-0033). El listado tiene la búsqueda y
  los filtros (F-AP-05, P-0019): full-text en español con PostgreSQL, sobre una columna que la
  base calcula con el texto normalizado (sin tildes ni ñ, con la tilde de -ción y -sión
  repuesta para el lematizador; migración `0005_busqueda`), y la búsqueda por número y el
  filtro de retiradas para llegar a los avisos (P-0033).

El JavaScript del navegador (`aplicacion/cliente/`) es mínimo, salvo el editor, y tiene siete módulos:

- `frase.ts` transforma la frase secreta en un hash antes de enviarla (P-0009), de modo que
  el servidor nunca la recibe. Sin JavaScript no se puede registrar ni ingresar.
- `sesion.ts` cierra la pantalla cuando la sesión vence por inactividad (P-0027).
- `orden.ts` reordena el listado al elegir un criterio, sin perder la búsqueda ni los filtros;
  sin JavaScript, el selector funciona con su botón.
- `confirmacion.ts` pide la confirmación del retiro de un apoyo (H-8) en un diálogo modal; sin
  JavaScript, el servidor la pide en una página propia.
- `editor.ts` reemplaza el campo del texto de una propuesta por un editor visual (TipTap con su
  extensión de Markdown): muestra el formato mientras se escribe y deja el Markdown en el campo
  original, que es lo que viaja en el formulario. La barra usa los íconos de `@primer/octicons`,
  que el servidor incluye en la página. Es el módulo más pesado y solo lo carga el editor; sin
  JavaScript queda el campo de texto.
- `espera.ts` deshabilita los botones de un formulario mientras el servidor revisa o publica.
- `vincular.ts` busca, desde el editor, propuestas para mencionar y agrega su número al campo de
  vínculos sin recargar la página (H-12); sin JavaScript, el formulario lleva el borrador y el
  servidor devuelve el mismo editor con los resultados.

## Revisor de lenguaje

Antes de publicar, la aplicación envía el título y el cuerpo, sin marcas de Markdown, a la API
de moderación de OpenAI (`omni-moderation-latest`, P-0011), junto con una versión normalizada
contra la ofuscación (`aplicacion/dominio/normalizacion.ts`, con los transformadores de la
biblioteca `obscenity`). No envía ningún otro dato. Solo cuentan las categorías que activa
P-0011. Reintenta con las pausas de P-0022 y, si el servicio no responde, la publicación se
rechaza sin guardar nada (fail-closed). Los tests usan un revisor falso; la prueba contra la API
real (`aplicacion/dominio/revisor_real.test.ts`) solo corre si `REVISOR_CLAVE_API` está
definida, así que el build de la imagen nunca llama a la API.

Los logos de ANSES y ARCA de la verificación simulada (`emisor/estaticos/logos/`) provienen de
Wikimedia Commons (`ANSES logo20.svg` y `ARCA logo.png`), donde figuran en el dominio público.

`comun/` tiene lo que comparten los dos: configuración, base de datos, migraciones, registro
de eventos (P-0020), encabezados de seguridad, el documento HTML común con la barra y los
avisos, los estáticos (estilos y fuentes alojadas en el servidor) y el canal del protocolo de
emisión (`comun/canal/`).

## Requisitos

- Node.js 22.
- PostgreSQL 17 (para correr los servicios y los tests que usan base).
- `openssl` (para generar los certificados del canal; los tests del canal también lo usan).

## Comandos

```sh
npm ci              # dependencias
npm run tipos       # verificación de tipos (servidor y navegador por separado)
npm test            # tests; los que necesitan base se saltean si no hay DATABASE_URL
npm run build       # genera dist/ con los dos servicios, el comando de carga y los estáticos
npm run aplicacion  # arranca la aplicación destino (requiere build)
npm run emisor      # arranca el emisor (requiere build)
npm run sembrar     # carga los datos iniciales si la base no tiene propuestas
npm run canal:emisor      # comprueba el canal desde el emisor hacia la aplicación
npm run canal:aplicacion  # comprueba el canal desde la aplicación hacia el emisor
```

Con `DATABASE_URL` definida, los tests que usan base crean un esquema temporal propio y lo
borran al terminar.

## Variables de entorno

| Variable | Servicio | Por defecto | Qué es |
|---|---|---|---|
| `DATABASE_URL` | los dos | (obligatoria) | conexión a la base PostgreSQL del servicio (cada uno tiene la suya) |
| `PORT` | los dos | 3000 la aplicación, 3001 el emisor | puerto en el que escucha |
| `URL_PUBLICA_EMISOR` | aplicación | `http://localhost:3001` | dirección pública del emisor, para el enlace "Registrarme" |
| `URL_PUBLICA_APLICACION` | emisor | `http://localhost:3000` | dirección pública de la aplicación: enlaces del pie y destino del formulario que lleva el ticket del registro (P-0026) |
| `PUERTO_DEL_PROTOCOLO` | los dos | 3443 la aplicación, 3444 el emisor | puerto en el que atiende el protocolo de emisión, con mTLS |
| `URL_INTERNA_EMISOR` | aplicación | (obligatoria) | dirección `https://` del puerto del protocolo del emisor, por la red interna |
| `URL_INTERNA_APLICACION` | emisor | (obligatoria) | dirección `https://` del puerto del protocolo de la aplicación, por la red interna |
| `CANAL_CLAVE_PRIVADA` | los dos | (obligatoria) | clave privada del servicio para el canal (secreto) |
| `CANAL_CERTIFICADO` | los dos | (obligatoria) | certificado del servicio para el canal |
| `CANAL_CERTIFICADOS_EMISOR` | aplicación | (obligatoria) | certificados que la aplicación acepta del emisor |
| `CANAL_CERTIFICADOS_APLICACION` | emisor | (obligatoria) | certificados que el emisor acepta de la aplicación |
| `SALT_DEL_SISTEMA` | emisor | (obligatoria) | salt con el que el emisor deriva el identificador de cada persona (P-0015): al menos 32 bytes al azar, en base64 (secreto). Se genera para cada despliegue y no se cambia una vez en operación |
| `COOL_DOWN_MESES` | emisor | 6 | meses que deben pasar entre dos emisiones a la misma persona (P-0015) |
| `LOTE_TAMANO_MINIMO` | emisor | 10 | emisiones que reúne un lote antes de guardarse (P-0031) |
| `LOTE_PLAZO_MAXIMO_DIAS` | emisor | 7 | días que un lote puede esperar sin reunir el tamaño mínimo (P-0031) |
| `ZONA_HORARIA` | los dos | `America/Argentina/Buenos_Aires` | zona horaria del despliegue: define cuándo cambia el día del lote de emisión (P-0031) y del cupo de propuestas (P-0030) |
| `VIGENCIA_EMISION_PENDIENTE_MINUTOS` | emisor | 60 | tiempo que el emisor espera la confirmación de una emisión entregada (P-0026) |
| `UMBRAL_SUFIJO_DE_LETRA` | emisor | 10 | pseudónimos ocupados seguidos tras los cuales se agrega la letra de sufijo (P-0025) |
| `VENCIMIENTO_FLUJO_MINUTOS` | emisor | 10 | inactividad tras la cual vence un registro que todavía no se entregó a la aplicación |
| `RESERVA_MINUTOS` | aplicación | 10 | duración de la reserva de un pseudónimo mientras el ciudadano decide (P-0025) |
| `PLAZO_REGISTRO_PENDIENTE_MINUTOS` | los dos | 30 | tiempo para elegir la frase secreta después de la entrega (P-0026). Lo aplica la aplicación; el emisor solo lo informa en pantalla, así que debe tener el mismo valor |
| `ARGON2_MEMORIA_MIB` | aplicación | 64 | memoria de Argon2id para las credenciales nuevas, en MiB (P-0009) |
| `ARGON2_ITERACIONES` | aplicación | 3 | iteraciones de Argon2id |
| `ARGON2_PARALELISMO` | aplicación | 1 | paralelismo de Argon2id |
| `ARGON2_CALCULOS_A_LA_VEZ` | aplicación | 2 | cálculos de Argon2id simultáneos; cada uno ocupa la memoria configurada |
| `FRASE_MIN_PALABRAS` | aplicación | 4 | mínimo de palabras de la frase secreta (P-0008) |
| `FRASE_MIN_CARACTERES` | aplicación | 20 | mínimo de caracteres de la frase secreta (P-0008) |
| `EXPIRACION_SESION_MINUTOS` | aplicación | 60 | inactividad que cierra la sesión (P-0005) |
| `NOTIFICACION_DE_ACTIVIDAD_MINUTOS` | aplicación | 5 | intervalo mínimo entre avisos de actividad del navegador (P-0027) |
| `VENTANA_DE_CONFIRMACION_MINUTOS` | aplicación | 10 | tiempo durante el que la aplicación reintenta confirmar una emisión al emisor (P-0026) |
| `REVISOR_CLAVE_API` | aplicación | (obligatoria) | clave de la API de moderación de OpenAI del revisor de lenguaje (P-0011, secreto) |
| `SEMBRAR_AL_ARRANCAR` | aplicación | `no` | con `si`, carga los datos iniciales al arrancar si la base no tiene propuestas (DI-0003) |
| `DIRECTORIO_REGISTROS` | los dos | `registros` | carpeta de los archivos diarios de registro |
| `RETENCION_REGISTROS_DIAS` | los dos | 7 | días que se conservan los registros (P-0020) |

El modo debug de P-0020 todavía no está implementado: queda siempre apagado.

El salt del sistema se genera una sola vez, con `openssl rand -base64 32`, y no debe cambiar:
con otro salt, el emisor deja de reconocer a quienes ya tienen una identidad. La vigencia de la
emisión pendiente debe superar al plazo del registro pendiente (P-0026).

## Lo que el emisor mantiene solo en memoria

El emisor no guarda cada emisión en el momento. Las emisiones confirmadas esperan en memoria,
en el lote abierto, y se guardan juntas: en una transacción, en orden aleatorio y con la misma
fecha (P-0031). El emisor evalúa el lote una vez por día, al cambiar el día en su zona
horaria, y lo guarda si reúne el tamaño mínimo o si venció su plazo máximo. También mantiene
en memoria las emisiones entregadas que esperan su confirmación (P-0026) y los registros en
curso, uno solo por persona (P-0032).

Esto tiene tres consecuencias para quien lo opera:

- El emisor corre en una sola instancia.
- Al detenerse de forma ordenada (`SIGTERM`), guarda el lote abierto antes de salir. El
  Compose le da 30 segundos para hacerlo. Conviene hacer los reinicios planificados después
  del guardado diario, porque cada reinicio guarda un lote más chico.
- Una detención abrupta pierde el lote abierto y las emisiones pendientes: esas personas
  conservan su identidad y podrían pedir otra antes de tiempo.
- Cualquier reinicio interrumpe los registros que estaban en curso: esas personas tienen que
  empezar de nuevo.

La aplicación también mantiene las sesiones solo en memoria (DI-0002): un reinicio las cierra
todas.

## Canal entre los dos servicios

El emisor y la aplicación se llaman entre sí durante el registro de un ciudadano (P-0025,
P-0026). Lo hacen por un puerto aparte del público, el del protocolo, que habla HTTPS con
TLS 1.3 y exige el certificado del otro servicio (DI-0006). Ese puerto no se publica en el
proxy inverso: solo tiene que ser alcanzable desde el otro servicio. Las operaciones del
protocolo no existen en el puerto público.

Cada servicio tiene su clave privada y un certificado autofirmado, y acepta del otro solo el
certificado exacto que tiene configurado. No hay autoridad certificante.

```sh
herramientas/generar_certificado.sh emisor /ruta/reservada
herramientas/generar_certificado.sh aplicacion /ruta/reservada
```

La herramienta deja la clave y el certificado de cada servicio (válidos por un año) e indica
en qué variable va cada uno. La clave privada va solo a su servicio; el certificado va a su
servicio y, como certificado aceptado, al otro. Los valores se cargan en base64, en una
línea. Las claves no se guardan en el repositorio. Un servicio no arranca si le falta alguna
de estas variables o si su clave no corresponde a su certificado.

Con los dos servicios levantados, `node dist/comprobar_canal.js` dentro de cada contenedor
(`npm run canal:emisor` y `npm run canal:aplicacion` fuera de él) comprueba el canal de punta
a punta sin invocar ninguna operación, e informa cuándo vence el certificado propio.

Para renovar un certificado sin cortar el registro: generar el nuevo, agregarlo a la lista de
aceptados del otro servicio (la variable admite dos certificados, uno a continuación del
otro, antes de pasarla a base64), cambiar la clave y el certificado del propio y, por último,
quitar el anterior de la lista.

La salida estándar solo informa el arranque y la detención de cada servicio. Los eventos van a
archivos diarios en `DIRECTORIO_REGISTROS`, con la granularidad temporal de P-0020 y purga
propia.

## Despliegue

`Dockerfile` construye una imagen por servicio: `--target emisor` y `--target aplicacion`.
Cada una lleva solo el código compilado de su servicio y los estáticos que sirve. El build
verifica tipos, corre los tests que no usan base (con `DATABASE_URL` vacía, aunque el entorno
de build la reciba) y genera el build.

Cada servicio se despliega por separado, como en su propio servidor, con su archivo de
Compose: `compose.emisor.yml` y `compose.aplicacion.yml`. Cada uno levanta la imagen de su
servicio con un chequeo de salud en `/salud`, requiere `DATABASE_URL` con la conexión a su
propia base y las variables del canal, y admite la dirección pública del otro servicio
(`URL_PUBLICA_APLICACION` el emisor, `URL_PUBLICA_EMISOR` la aplicación). La aplicación requiere
además `REVISOR_CLAVE_API`. Ninguno recibe las variables del otro.

```sh
DATABASE_URL=postgres://usuario:clave@servidor-del-emisor:5432/emisor \
  URL_PUBLICA_APLICACION=https://aplicacion.example \
  URL_INTERNA_APLICACION=https://aplicacion.red-interna:3443 \
  SALT_DEL_SISTEMA=... CANAL_CLAVE_PRIVADA=... CANAL_CERTIFICADO=... CANAL_CERTIFICADOS_APLICACION=... \
  docker compose -f compose.emisor.yml up -d --build

DATABASE_URL=postgres://usuario:clave@servidor-de-la-aplicacion:5432/aplicacion \
  URL_PUBLICA_EMISOR=https://emisor.example \
  URL_INTERNA_EMISOR=https://emisor.red-interna:3444 \
  CANAL_CLAVE_PRIVADA=... CANAL_CERTIFICADO=... CANAL_CERTIFICADOS_EMISOR=... REVISOR_CLAVE_API=... \
  docker compose -f compose.aplicacion.yml up -d --build
```

Para levantar los dos en una misma máquina, cada uno va en su propio proyecto (`-p emisor` y
`-p aplicacion`), con su propia base y con una red en común por la que se alcancen los
puertos del protocolo.

Al arrancar, cada servicio migra su esquema (reintenta si la base todavía no acepta
conexiones) y la aplicación carga los datos iniciales solo si la base no tiene propuestas.

La demo publicada se despliega como lo haría un sistema real: el emisor y la aplicación corren
como dos despliegues separados, cada uno con su dominio, su instancia de PostgreSQL con sus
backups y sus variables, y `URL_PUBLICA_EMISOR` y `URL_PUBLICA_APLICACION` apuntan a esos
dominios.
