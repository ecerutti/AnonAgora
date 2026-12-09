# Recordatorios

Cosas a recordar en momentos específicos del desarrollo del proyecto. Cada recordatorio indica cuándo debe activarse.

## Antes de iniciar el desarrollo de la demo

- **Evaluar si la aplicación necesita guardar la fecha de registro del ciudadano.** El registro del ciudadano incluye `fecha_registro` con granularidad de día (`notas/inventario_de_flujos_ui_ux.md`, F-AP-01, paso 3) y los términos y condiciones lo informan (sección 7). Ningún ADR ni flujo usa ese dato. P-0031 deja constancia de que no debilita la protección de los lotes de emisión y de que su permanencia debe evaluarse por separado, como cuestión de minimización de datos (P-0006). Si se elimina, cambian el inventario de flujos y la sección 7 de los términos; conviene resolverlo antes del desarrollo porque afecta el modelo de datos del registro del ciudadano.


## Luego de desarrollar la plataforma

- **Guía de instalación y operación.** Desarrollar una guía para administradores que incluya buenas prácticas, cuidados, recomendaciones y advertencias para minimizar los riesgos de revelar la identidad real del participante (por ejemplo: correlacionando logs, persistiendo información sensible, etc.). El material en gestación para esta guía vive en `notas/propuesta_guia_de_instalacion.md`.

## En cualquier momento del proyecto

- **Formalizar en ADR la decisión de plataforma H-1 tomada en el inventario de flujos.** H-1 (visitantes sin sesión en solo lectura) es una decisión de plataforma con alternativas reales, registrada por ahora solo en `notas/inventario_de_flujos_ui_ux.md`.

- **Revisar documentos en gestación en `notas/`.** Los documentos de gestación deben revisarse periódicamente para evaluar si ya están maduros para migrar a su lugar definitivo en `design/`, `design/adr/`, `docs/` o `implementation/`. Ver `notas/README.md` y `estado_del_trabajo.md` para la lista actual.

- **Diseño UX del modo debug.** El modo debug requiere una advertencia prominente en todas las interfaces y una confirmación explícita antes de cualquier acción que modifique estado o genere eventos logueables (login, publicar propuesta, dar apoyo, emitir identidad anónima, renovar identidad). La especificación visual y de flujo de estas confirmaciones corresponde a la capa de UX y debe implementarse en cualquier despliegue de la plataforma. Ver P-0020.

