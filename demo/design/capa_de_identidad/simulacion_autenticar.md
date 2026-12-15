# Simulación del flujo de verificación de identidad

## Propósito

Este documento describe cómo la demo simula el flujo de verificación de identidad que en el sistema en producción se delega a AUTENTICAR, la Plataforma de Autenticación Electrónica Central del Estado argentino.

## Contexto

En el sistema en producción, el ciudadano verifica su identidad a través de AUTENTICAR, que actúa como intermediario entre el emisor y los proveedores de identidad del Estado. AUTENTICAR presenta al ciudadano una pantalla propia donde elegir el proveedor, completa la autenticación contra ese proveedor, y devuelve el resultado al emisor.

AUTENTICAR ofrece múltiples proveedores de identidad, pero el emisor acepta únicamente los que comparten el espacio de identificador CUIT/CUIL por razones de unicidad (ver P-0013):

- ANSES (proveedor de CUIL)
- ARCA / AFIP (proveedor de CUIT)

La demo no puede integrarse con AUTENTICAR ni con estos proveedores reales.

## Decisión de diseño

La demo presenta directamente una pantalla propia con los botones de selección de proveedor, mostrando el logo oficial de cada uno:

- ANSES
- ARCA / AFIP

Esta pantalla reproduce la experiencia que tendría el ciudadano en el sistema en producción, donde AUTENTICAR le presentaría estos mismos proveedores. Como referencia visual sirven los selectores de proveedores de los portales estatales que usan AUTENTICAR, por ejemplo el de la Provincia de Buenos Aires (`https://sso.gba.gob.ar/web/login/W3B1`), que muestra varios proveedores de los cuales la demo solo usa ANSES y ARCA.

Al seleccionar un proveedor, la demo muestra una pantalla que imita la apariencia de la interfaz de autenticación de ese proveedor, con una diferencia deliberada: **el único campo es el CUIL**. No hay campo de clave ni de ningún otro dato. Así, aunque alguien confunda la pantalla con la real, no tiene dónde ingresar su clave.

El campo de CUIL viene precargado con un CUIL ficticio generado al azar con prefijo `99-`, un prefijo que no se asigna a CUIT/CUIL reales. La demo rechaza cualquier CUIL que no tenga ese prefijo, de modo que es imposible ingresar un CUIL real. El ciudadano puede reemplazar el CUIL precargado por uno ficticio que ya haya usado; por ejemplo, para ver el rechazo por cool-down (DP-0002, Decisión 2).

Todas las pantallas de simulación incluyen un banner prominente, inamovible y claramente visible, con un ícono de advertencia seguido de este texto:

> "**SIMULACIÓN**: esta es una reproducción de la interfaz real con fines demostrativos. No ingresés datos personales reales."

El ícono es un dibujo propio en SVG, no un emoji, y el texto separa la palabra "SIMULACIÓN" con dos puntos, no con una raya. La herramienta que verifica las pantallas de la demo (DI-0004) no admite que un texto empiece con un emoji ni rayas en los textos de la interfaz, y esas dos reglas no tienen excepciones. Una versión anterior de este documento fijaba el texto con el emoji ⚠️ y una raya, y DP-0003 lo menciona en sus consecuencias.

Una vez que el ciudadano completa el flujo simulado, independientemente del proveedor elegido, la demo considera la verificación exitosa y continúa con la emisión de la identidad anónima.

## Consideraciones de implementación

El banner de simulación debe estar presente en todas las pantallas del flujo simulado y no puede ser ocultado ni cerrado por el usuario.

El diseño visual de cada pantalla simulada debe reproducir la apariencia de la interfaz real del proveedor correspondiente al momento de la implementación, para que la demo comunique con precisión cómo sería la experiencia real, con la excepción del campo de clave, que se omite.

El único dato que ingresa al flujo simulado es el CUIL ficticio. El emisor lo usa exactamente como en producción: deriva el `anon_seed` con el salt del sistema, descarta el CUIL y persiste solo `{anon_seed, fecha_emision}` (P-0015). Ningún otro dato se solicita ni se almacena.

## Textos de las pantallas simuladas

Las dos pantallas llevan el banner de simulación.

### Selector de organismo — Verificá tu identidad

Elegí con qué organismo querés verificar que sos una persona real.

**Opciones:** "Ingresar con ANSES" e "Ingresar con ARCA", cada una con el logo del organismo.

En el sistema real, este paso lo hace AUTENTICAR, la plataforma de autenticación del Estado. El emisor recibe solo tu número de CUIT o CUIL.

### Pantalla de ingreso del organismo

Muestra el logo del organismo y el nombre de su servicio: "mi ANSES" o "Clave Fiscal".

**Campo:** "CUIL" en ANSES y "CUIT/CUIL" en ARCA, con el CUIL ficticio precargado y esta ayuda: "Es un CUIL ficticio, generado al azar. Podés reemplazarlo por otro ficticio que ya hayas usado. No hay campo de clave: en esta demostración no se ingresa ninguna."

**Botón:** "Ingresar" en ANSES y "Siguiente" en ARCA.

**Enlace:** "Elegir otro organismo".

**Si el CUIL no es ficticio:** "En esta demostración solo se aceptan CUIL ficticios: 11 dígitos que empiezan con 99."

Los logos son los que publica Wikimedia Commons como de dominio público (`ANSES logo20.svg` y `ARCA logo.png`) y se sirven desde el propio emisor (DI-0004). Las pantallas usan la estética de la demo con el logo de cada organismo; no copian el diseño completo de los sitios reales.

## Referencias

- P-0013 — Integración con AUTENTICAR como proveedor de verificación de identidad
- P-0015 — Qué almacena el emisor
- DP-0001 — Omisión de ZK y simulación de AUTENTICAR en la demo
- DP-0002 — Alcance funcional del MVP de la demo
