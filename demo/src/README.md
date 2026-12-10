# Código de la demo

Dos servicios en TypeScript que se despliegan como servidores separados, cada uno con su
imagen, su base PostgreSQL y solo sus variables (DI-0001, DI-0002, DI-0005):

- **Emisor** (`emisor/`, esquema `emisor`): emite las identidades anónimas. Por ahora solo
  levanta el servicio, migra su esquema y responde `/salud`; el recorrido del registro todavía
  no está construido.
- **Aplicación destino** (`aplicacion/`, esquema `participacion`): la plataforma de
  participación. Hoy muestra el listado de propuestas, el detalle de cada una y los términos y
  condiciones. El único JavaScript del navegador (`aplicacion/cliente/`) reordena el listado al
  elegir un criterio; sin JavaScript, el selector funciona con su botón.

`comun/` tiene lo que comparten los dos: configuración, base de datos, migraciones, registro
de eventos (P-0020), encabezados de seguridad, el documento HTML común con la barra y los
avisos, y los estáticos (estilos y fuentes alojadas en el servidor).

## Requisitos

- Node.js 22.
- PostgreSQL 17 (para correr los servicios y los tests que usan base).

## Comandos

```sh
npm ci              # dependencias
npm run tipos       # verificación de tipos (servidor y navegador por separado)
npm test            # tests; los que necesitan base se saltean si no hay DATABASE_URL
npm run build       # genera dist/ con los dos servicios, el comando de carga y los estáticos
npm run aplicacion  # arranca la aplicación destino (requiere build)
npm run emisor      # arranca el emisor (requiere build)
npm run sembrar     # carga los datos iniciales si la base no tiene propuestas
```

Con `DATABASE_URL` definida, los tests que usan base crean un esquema temporal propio y lo
borran al terminar.

## Variables de entorno

| Variable | Servicio | Por defecto | Qué es |
|---|---|---|---|
| `DATABASE_URL` | los dos | (obligatoria) | conexión a la base PostgreSQL del servicio (cada uno tiene la suya) |
| `PORT` | los dos | 3000 la aplicación, 3001 el emisor | puerto en el que escucha |
| `URL_PUBLICA_EMISOR` | aplicación | `http://localhost:3001` | dirección pública del emisor, para el enlace "Registrarme" |
| `URL_PUBLICA_APLICACION` | emisor | `http://localhost:3000` | dirección pública de la aplicación, para los enlaces del pie |
| `SEMBRAR_AL_ARRANCAR` | aplicación | `no` | con `si`, carga los datos iniciales al arrancar si la base no tiene propuestas (DI-0003) |
| `DIRECTORIO_REGISTROS` | los dos | `registros` | carpeta de los archivos diarios de registro |
| `RETENCION_REGISTROS_DIAS` | los dos | 7 | días que se conservan los registros (P-0020) |

El modo debug de P-0020 todavía no está implementado: queda siempre apagado.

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
propia base y admite la dirección pública del otro servicio (`URL_PUBLICA_APLICACION` el
emisor, `URL_PUBLICA_EMISOR` la aplicación). Ninguno recibe las variables del otro.

```sh
DATABASE_URL=postgres://usuario:clave@servidor-del-emisor:5432/emisor \
  URL_PUBLICA_APLICACION=https://aplicacion.example \
  docker compose -f compose.emisor.yml up -d --build

DATABASE_URL=postgres://usuario:clave@servidor-de-la-aplicacion:5432/aplicacion \
  URL_PUBLICA_EMISOR=https://emisor.example \
  docker compose -f compose.aplicacion.yml up -d --build
```

Para levantar los dos en una misma máquina, cada uno va en su propio proyecto (`-p emisor` y
`-p aplicacion`) y con su propia base.

Al arrancar, cada servicio migra su esquema (reintenta si la base todavía no acepta
conexiones) y la aplicación carga los datos iniciales solo si la base no tiene propuestas.

La demo publicada se despliega como lo haría un sistema real: el emisor y la aplicación corren
como dos despliegues separados, cada uno con su dominio, su instancia de PostgreSQL con sus
backups y sus variables, y `URL_PUBLICA_EMISOR` y `URL_PUBLICA_APLICACION` apuntan a esos
dominios.
