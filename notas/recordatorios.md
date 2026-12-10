# Recordatorios

Cosas a recordar en momentos específicos del desarrollo del proyecto. Cada recordatorio indica cuándo debe activarse.

## Antes de iniciar el desarrollo de la demo

Sin recordatorios pendientes en esta sección.


## Al desarrollar el registro y el ingreso de la demo

- **Cookies acotadas a cada servicio.** En la demo publicada, el emisor y la aplicación tienen dominios propios que comparten el dominio registrable, así que para el navegador son el mismo sitio y `SameSite` no los separa. Las cookies de cada servicio deben quedar acotadas a su propio host (sin atributo `Domain`), para que ninguna viaje al otro servicio.


## Luego de desarrollar la plataforma

- **Guía de instalación y operación.** Desarrollar una guía para administradores que incluya buenas prácticas, cuidados, recomendaciones y advertencias para minimizar los riesgos de revelar la identidad real del participante (por ejemplo: correlacionando logs, persistiendo información sensible, etc.). El material en gestación para esta guía vive en `notas/propuesta_guia_de_instalacion.md`.

## En cualquier momento del proyecto

- **Metadatos de los archivos de log.** Los logs de cada servicio son archivos diarios (DI-0002, P-0020). La fecha de modificación del archivo y el orden de sus líneas revelan cuándo ocurrió cada evento con más precisión que la granularidad que fija P-0020 para su campo de fecha. Conviene evaluarlo en una sesión de modelo de amenazas, junto con el criterio de P-0031 sobre el orden de inserción.

- **Formalizar en ADR la decisión de plataforma H-1 tomada en el inventario de flujos.** H-1 (visitantes sin sesión en solo lectura) es una decisión de plataforma con alternativas reales, registrada por ahora solo en `notas/inventario_de_flujos_ui_ux.md`.

- **Revisar documentos en gestación en `notas/`.** Los documentos de gestación deben revisarse periódicamente para evaluar si ya están maduros para migrar a su lugar definitivo en `design/`, `design/adr/`, `docs/` o `implementation/`. Ver `notas/README.md` y `estado_del_trabajo.md` para la lista actual.

- **Diseño UX del modo debug.** El modo debug requiere una advertencia prominente en todas las interfaces y una confirmación explícita antes de cualquier acción que modifique estado o genere eventos logueables (login, publicar propuesta, dar apoyo, emitir identidad anónima, renovar identidad). La especificación visual y de flujo de estas confirmaciones corresponde a la capa de UX y debe implementarse en cualquier despliegue de la plataforma. Ver P-0020. En la demo, el flujo está en la resolución de H-3 del inventario de flujos y la forma visual en `demo/design/guia_visual.md`.

