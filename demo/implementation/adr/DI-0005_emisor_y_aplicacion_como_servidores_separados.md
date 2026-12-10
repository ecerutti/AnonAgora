# DI-0005 — Emisor y aplicación destino desplegados como servidores separados

**Estado:** Activo

## Contexto

DI-0002 separó el emisor de la aplicación destino en dos servicios, orquestados con Docker Compose y construidos desde el mismo repositorio. Como el entorno de despliegue proveía una única base PostgreSQL, cada servicio usa su propio esquema en esa base, y, si el entorno lo permite, un usuario de base restringido a su esquema. DI-0002 establece además que cada servicio recibe únicamente los secretos que usa.

Al publicar la demo aparecieron tres hechos que cambian el planteo:

- El entorno de despliegue permite crear instancias de PostgreSQL adicionales, cada una con sus propios backups. La restricción que llevó a compartir la base ya no existe.
- El entorno entrega a todos los contenedores de un mismo despliegue todas las variables de entorno de ese despliegue. Con los dos servicios en un solo Compose, el emisor recibe también la conexión a la base y las credenciales de la aplicación destino, y viceversa. La regla de DI-0002 de que cada servicio recibe solo sus secretos no se cumple, y no puede cumplirse dentro de un único despliegue.
- Los dos servicios se construyen como una sola imagen: cada contenedor lleva también el código del otro componente.

P-0031 mostró que, cuando ambos componentes usan la misma instancia del motor de base de datos, el contador de transacciones común permite vincular las filas del emisor con las de la aplicación destino, y que la demo estaba en ese caso. Su decisión (el registro del emisor en lotes mezclados) hace que el diseño resista ese cruce sin exigir almacenamiento separado, pero pide que la guía de instalación recomiende instancias y backups separados para cada componente cuando el despliegue lo permita.

La demo busca además parecerse a un despliegue real, en el que el emisor y la aplicación destino corren en servidores distintos aunque los opere la misma organización (`design/modelo_operativo.md`).

## Opciones consideradas

### Opción A — Mantener una base con un esquema por servicio

Los dos servicios siguen en un solo despliegue y en una sola instancia de base, como establece DI-0002.

Ventajas

- No requiere cambios.

Desventajas

- Cada servicio recibe las credenciales del otro: una falla en uno de ellos expone la base del otro.
- La demo sigue en el caso que P-0031 señala como el de vinculación exacta por el contador de transacciones, en contra de lo que la guía de instalación debe recomendar.
- No se parece a un despliegue real.

### Opción B — Una base por servicio en la misma instancia, en un solo despliegue

Cada servicio usa su propia base y su propio usuario dentro de la misma instancia de PostgreSQL. Los dos siguen en un solo despliegue.

Ventajas

- Cada credencial alcanza solo a las tablas de su componente.
- El cambio en el despliegue es mínimo.

Desventajas

- Como el entorno entrega todas las variables a todos los contenedores del despliegue, cada servicio sigue recibiendo las credenciales del otro.
- La instancia es común: el contador de transacciones, los backups y los recursos se siguen compartiendo.

### Opción C — Cada servicio como un servidor separado

El emisor y la aplicación destino se despliegan por separado, como lo harían en dos servidores: cada uno con su imagen, su instancia de PostgreSQL con sus backups, sus variables de entorno y su dominio.

Ventajas

- Cada servicio recibe solo sus variables y sus secretos, como exige DI-0002.
- Ningún contenedor lleva el código del otro componente.
- Instancias y backups separados, como pide P-0031: no hay contador de transacciones común ni una copia que contenga las dos bases.
- La demo ensaya la forma de un despliegue real y sus requisitos: configuración y operación por separado, y comunicación entre los servicios por la red.

Desventajas

- Hay dos despliegues que configurar y operar, y una instancia de base más que mantener.
- Cada publicación construye dos imágenes.
- Para correr la demo completa en una sola máquina hay que levantar los dos servicios por separado.

## Decisión

Se adopta la Opción C. El emisor y la aplicación destino se despliegan como dos servidores separados:

- **Imagen.** El `Dockerfile` de `demo/src/` tiene una etapa final por servicio (`emisor` y `aplicacion`). Cada imagen lleva solo el código compilado de su servicio, los estáticos que sirve y lo común a ambos.
- **Despliegue.** Cada servicio tiene su propio archivo de Compose (`compose.emisor.yml` y `compose.aplicacion.yml`) y se despliega por separado, con sus propias variables de entorno y su propio dominio. Ninguno recibe las variables del otro.
- **Base de datos.** Cada servicio usa su propia instancia de PostgreSQL, con sus propios backups, y recibe su conexión en `DATABASE_URL`. Dentro de su base, cada servicio sigue trabajando en su propio esquema.

En la demo publicada, los dos servidores no comparten nada salvo la máquina física en la que corren.

Esta decisión reemplaza, de la Decisión 1 de DI-0002, el uso de un esquema por servicio en una base compartida y el usuario de base restringido a su esquema, que deja de hacer falta. El resto de DI-0002 sigue vigente.

## Justificación

La separación de funciones es el núcleo del diseño, y DI-0002 la volvió estructural en el código. Con un solo despliegue, el entorno la rompía en la configuración, porque cada servicio recibía los secretos del otro. Separar los despliegues es la única forma de cumplir lo que DI-0002 ya exigía. La Opción B separaba las bases pero no resolvía la entrega de variables. La instancia propia de cada servicio aplica a la demo la recomendación de P-0031 y elimina el caso de vinculación exacta que P-0031 señaló en ella. El costo de operar dos despliegues es bajo, y a cambio la demo ensaya la forma que tendría un despliegue real.

## Consecuencias

- Los datos de cada componente quedan en backups distintos, cada uno con su política. Los del emisor (`{anon_seed, fecha_emision}`) siguen en sus backups durante el plazo de esa política. La limitación que DI-0002 acepta sigue igual, porque los datos de la demo son ficticios (DP-0002).
- Cuando se implemente el contrato de entrega de P-0026, los servicios se comunican por la red, con mTLS, como entre dos servidores.
- Las operaciones sobre las bases (consultas, restauraciones) se hacen por separado en cada instancia.
- La guía de instalación puede tomar este despliegue como ejemplo de instancias y backups separados.
- En la demo publicada, los dos servidores comparten la máquina física, y quien la administra accede a ambos. Es coherente con el modelo operativo, que admite que los dos componentes estén a cargo del mismo operador.

## Referencias

- DI-0002 — Persistencia y despliegue de la demo
- DP-0002 — Alcance funcional del MVP de la demo
- P-0006 — Modelo de amenazas y supuestos de confianza
- P-0021 — Arquitectura modular: capa de identidad y aplicaciones destino
- P-0026 — Contrato de entrega entre emisor y aplicación destino
- P-0031 — Registro del emisor guardado en lotes mezclados
- `design/modelo_operativo.md`
