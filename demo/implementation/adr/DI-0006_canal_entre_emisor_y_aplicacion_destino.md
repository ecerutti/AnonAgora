# DI-0006 — Canal entre el emisor y la aplicación destino en la demo

**Estado:** Activo

## Contexto

P-0026 (Decisión 4) establece que el emisor y la aplicación destino se autentican mutuamente con mTLS en todas las operaciones del protocolo de emisión: Reservar, Liberar y Entregar, que el emisor invoca sobre la aplicación destino, y Confirmar, que la aplicación destino invoca sobre el emisor. La decisión vale también para la demo, y P-0026 anticipa que los despliegues necesitan una infraestructura de certificados. No dice con qué piezas se construye.

DI-0005 desplegó los dos servicios como servidores separados y dejó anotado que, al implementar el contrato de entrega, se comunicarían por la red con mTLS, como dos servidores. DI-0002 establece que los secretos llegan por variables de entorno y que cada servicio recibe solo los suyos.

El entorno en el que corre la demo condiciona la decisión de tres formas:

- El ciudadano llega a cada servicio a través de un proxy inverso, que termina el TLS público y reenvía el pedido al servicio por HTTP.
- Los dos servidores se alcanzan entre sí por una red interna, que comparten con otros contenedores ajenos a la demo. Cualquiera de esos contenedores puede abrir una conexión a un puerto en el que escuche un servicio.
- La configuración de cada despliegue llega al contenedor como variables de entorno.

Las preguntas que este ADR responde son:

- ¿Dónde atiende cada servicio las operaciones del protocolo?
- ¿Cómo comprueba cada servicio que del otro lado está el otro componente?
- ¿Cómo recibe cada servicio su clave privada y los certificados?

## Opciones consideradas

### Decisión 1 — Dónde atiende el protocolo

#### Opción A — Un puerto propio del protocolo en cada servicio

Cada servicio escucha en dos puertos. El público recibe por HTTP lo que el proxy inverso le reenvía. El del protocolo habla HTTPS, exige un certificado de cliente y no se publica en el proxy: solo es alcanzable por la red interna.

Ventajas

- El TLS termina en el propio servicio, que es quien verifica el certificado del otro componente.
- Las operaciones del protocolo no son alcanzables desde internet, y las pantallas del ciudadano no son alcanzables por el puerto del protocolo.
- No depende de cómo esté configurado el proxy inverso del entorno.

Desventajas

- Cada servicio mantiene dos puertos.
- Requiere una red por la que los dos servidores se alcancen sin pasar por el proxy.

#### Opción B — Por el dominio público, a través del proxy inverso

Las operaciones del protocolo se atienden en el mismo dominio que usa el ciudadano. El proxy inverso pide el certificado de cliente y le pasa el resultado al servicio.

Ventajas

- Un solo puerto por servicio.
- Funciona aunque los servidores no compartan ninguna red interna.

Desventajas

- Quien verifica el certificado es el proxy, no el servicio: la autenticación entre componentes pasa a depender de una pieza del entorno y de su configuración.
- Las operaciones del protocolo quedan expuestas a internet.
- El servicio debe confiar en lo que el proxy le informa sobre el certificado.

#### Opción C — Un proxy lateral que hace el mTLS

Junto a cada servicio corre un proxy que termina el mTLS y le reenvía el pedido por HTTP.

Ventajas

- El código del servicio no maneja TLS.

Desventajas

- Agrega una pieza por servicio, con su propia configuración y sus propias actualizaciones.
- El tramo entre el proxy lateral y el servicio queda sin autenticar.

### Decisión 2 — Cómo confía cada servicio en el otro

#### Opción A — Certificados autofirmados y fijados

Cada servicio genera su clave privada y un certificado firmado con esa misma clave. Cada servicio se configura con el certificado exacto del otro y acepta solo ese.

Ventajas

- No existe ninguna clave capaz de fabricar certificados válidos para los dos componentes.
- Cada parte genera su clave y entrega a la otra solo el certificado, que es público. Es lo que corresponde cuando los componentes tienen operadores distintos (`design/modelo_operativo.md`).
- No hay una autoridad certificante que operar ni custodiar.

Desventajas

- Renovar un certificado exige cambiar la configuración de los dos servicios.

#### Opción B — Autoridad certificante privada del despliegue

Una autoridad certificante creada para el despliegue firma el certificado de cada servicio. Cada servicio acepta cualquier certificado firmado por ella que lleve el nombre esperado.

Ventajas

- Renovar un certificado no exige tocar la configuración del otro servicio.
- Escala a más de dos componentes.

Desventajas

- La clave de la autoridad puede fabricar certificados que suplantan a cualquiera de los dos componentes. Hay que custodiarla, y quien la custodia queda por encima de ambos operadores.
- Agrega una pieza que emitir, rotar y eventualmente revocar, para un canal que tiene solo dos extremos.

### Decisión 3 — Cómo recibe cada servicio su clave y los certificados

#### Opción A — Variables de entorno

La clave privada, el certificado propio y el certificado del otro componente llegan como variables de entorno, igual que el resto de los secretos (DI-0002).

Ventajas

- Un solo mecanismo para todos los secretos del despliegue.
- Disponible en cualquier entorno que corra contenedores.

Desventajas

- La clave privada queda a la vista de quien puede leer la configuración del despliegue o inspeccionar el contenedor.

#### Opción B — Archivos montados en el contenedor

La clave y los certificados se montan como archivos, desde un gestor de secretos o desde un volumen.

Ventajas

- Es la forma habitual cuando el entorno tiene un gestor de secretos, que puede además rotarlos.

Desventajas

- Introduce un segundo mecanismo para secretos, distinto del que fijó DI-0002.
- Depende de lo que ofrezca cada entorno para montar archivos por servicio.

## Decisión

**Decisión 1.** Se adopta la Opción A. Cada servicio escucha en un puerto público y en un puerto del protocolo.

- El puerto del protocolo habla solo HTTPS con TLS 1.3, exige certificado de cliente y no se publica en el proxy inverso.
- La aplicación destino atiende en él Reservar, Liberar y Entregar. El emisor atiende Confirmar.
- Las operaciones del protocolo no existen en el puerto público, y las pantallas del ciudadano no existen en el puerto del protocolo.
- Cada servicio conoce la dirección interna del otro por configuración.

**Decisión 2.** Se adopta la Opción A.

- Cada servicio tiene una clave privada ECDSA sobre la curva P-256 y un certificado autofirmado. El certificado lleva un nombre fijo, `emisor.internal` o `aplicacion.internal`, que es el que verifica el otro extremo. Ese nombre no se resuelve en ninguna red: es independiente del nombre con el que el entorno publique cada contenedor.
- Cada servicio se configura con la lista de certificados que acepta del otro. La lista tiene un certificado; durante una renovación tiene dos, el vigente y el nuevo.
- Una conexión se acepta solo si el certificado presentado es exactamente uno de los de la lista. Esto vale en los dos sentidos: el que atiende comprueba el certificado del que llama, y el que llama comprueba el certificado y el nombre del que atiende.
- Los certificados de la demo tienen un año de validez.
- La clave y el certificado se generan con una herramienta de línea de comando incluida en `demo/src/` (P-0024).

**Decisión 3.** Se adopta la Opción A. Cada servicio recibe por variables de entorno su clave privada, su certificado y la lista de certificados aceptados del otro, en formato PEM codificado en base64. Las claves privadas no se versionan. Un servicio no arranca si le falta alguno de estos valores o si su clave no corresponde a su certificado.

## Justificación

P-0026 eligió mTLS para que cada componente compruebe por sí mismo la identidad del otro, sin un secreto común. Si el TLS lo termina el proxy del entorno (Opción B de la Decisión 1) o un proxy lateral (Opción C), esa comprobación deja de hacerla el componente. El puerto propio conserva la propiedad y además saca el protocolo de internet. Su requisito, una red interna, ya está cumplido en la demo. Esa red la comparten otros contenedores, y por eso el puerto del protocolo no puede confiar en estar en una red privada: tiene que exigir el certificado en cada conexión.

En la Decisión 2, el canal tiene dos extremos y cada uno conoce de antemano al otro. Una autoridad certificante resuelve un problema que acá no existe, el de reconocer a componentes que no se conocen, y a cambio agrega una clave con poder sobre los dos. P-0026 descartó el secreto compartido porque daba a cada operador la capacidad de suplantar al otro; una autoridad común reproduce ese defecto en quien la custodia. Con certificados fijados, cada parte genera su clave y la conserva, y lo único que cruza de un operador al otro es un certificado público. El costo, coordinar las renovaciones, es bajo con dos componentes, y la lista de certificados aceptados permite renovar sin interrumpir el registro.

En la Decisión 3, DI-0002 ya fijó las variables de entorno como mecanismo de secretos de la demo. La clave privada del canal no es más sensible que el salt del sistema, que llega por el mismo camino. Un despliegue con gestor de secretos puede montar archivos sin que cambie nada del diseño.

## Consecuencias

- El puerto del protocolo de cada servicio se alcanza por la red interna. Los archivos de Compose no lo declaran entre los puertos que publica el proxy inverso, y la configuración del proxy no debe publicarlo.
- Cada servicio recibe variables nuevas: su clave privada, su certificado, los certificados aceptados del otro componente, la dirección interna del otro y el puerto del protocolo. `demo/src/README.md` las documenta.
- El registro de ciudadanos depende de que los dos certificados estén vigentes. Si uno vence, las operaciones del protocolo fallan y el registro deja de funcionar sin consumir el cool-down de nadie (P-0022 Decisión 3). El ingreso y el resto de la plataforma no dependen del canal.
- Para renovar un certificado se genera el nuevo, se agrega a la lista del otro servicio, se cambia el propio y, cuando ya no se usa, se quita el anterior de la lista.
- Quien puede leer la configuración de un despliegue puede leer su clave privada. Es la misma exposición que DI-0002 acepta para los demás secretos.
- En la demo publicada, los dos servidores corren en la misma máquina física y quien la administra tiene las dos claves. Es coherente con el modelo operativo, que admite un solo operador para ambos componentes. Con operadores distintos, cada uno genera su clave y entrega al otro solo su certificado.
- Cualquier contenedor de la red interna puede conectarse al puerto del protocolo, pero sin la clave del otro componente la conexión se rechaza antes de llegar a ninguna operación.
- Una herramienta de línea de comando comprueba el canal de punta a punta, sin invocar ninguna operación del protocolo, e informa el vencimiento del certificado propio. Sirve después de un despliegue y de cada renovación.
- Las conexiones que el puerto del protocolo rechaza se registran como error, sin datos de quien se conectó y a lo sumo una vez por minuto, para que un tercero en la red interna no pueda llenar el registro.
- La implementación debe verificar con tests que el puerto del protocolo rechaza una conexión sin certificado y una con un certificado que no está en la lista, que quien llama rechaza a un servidor con otro certificado, y que las operaciones del protocolo no responden en el puerto público.
- La guía de instalación y operación debe incluir la generación, la custodia, el vencimiento y la renovación de los certificados del canal. Se agrega a `notas/propuesta_guia_de_instalacion.md`.
- Este ADR concreta para la demo la Decisión 4 de P-0026 y no la modifica.

## Referencias

- P-0022 — Comportamiento ante fallos de servicios externos y componentes críticos
- P-0024 — Ausencia de perfil administrativo
- P-0025 — Unicidad y desambiguación de pseudónimos
- P-0026 — Contrato de entrega entre emisor y aplicación destino
- DI-0002 — Persistencia y despliegue de la demo
- DI-0005 — Emisor y aplicación destino desplegados como servidores separados
- `design/modelo_operativo.md`
- `notas/propuesta_guia_de_instalacion.md`
