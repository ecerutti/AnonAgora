# Recordatorios

Cosas a recordar en momentos específicos del desarrollo del proyecto. Cada recordatorio indica cuándo debe activarse.

## Antes de iniciar el desarrollo de la demo

- **Correlación entre el registro del emisor y el registro de ciudadanos por orden de inserción.** Surgió del análisis de P-0030. El emisor guarda `{anon_seed, fecha_emision}` (P-0015) y la aplicación destino guarda el registro del ciudadano con su `anon_id` y su fecha de registro; ambas filas nacen en el mismo flujo de emisión (P-0022, P-0026), con la fecha recortada al día. Quien tenga las dos bases —el operador único de un despliegue simple como la demo, o una copia que las contenga— puede vincular `anon_seed` con `anon_id` aunque el nonce se haya descartado, por los mismos tres caminos que P-0030 describe para el cupo: por conteo (un día con una sola emisión), por orden de inserción (la emisión número *n* corresponde al registro número *n*) y por los metadatos de una copia física. Con el salt del sistema, el `anon_seed` lleva al CUIL. La solución de P-0030 no se aplica acá, porque el emisor necesita el `anon_seed` para la unicidad y la aplicación necesita el `anon_id` para el login. Analizarlo en una sesión con Fable (criterio de `CLAUDE.md`), leyendo completos P-0015, P-0022, P-0025 y P-0026. La pregunta de fondo es si tener ambas bases es la colusión total que P-0006 declara fuera de alcance (P-0026 sugiere que no: cuida expresamente que una copia de ambas bases no vincule los identificadores) y, si no lo es, qué se cambia: las fechas almacenadas, el orden de almacenamiento del emisor, o lo que el sistema promete. Puede afectar el modelo de datos del emisor y del registro del ciudadano, por eso conviene resolverlo antes del desarrollo. El resultado debe reflejarse en `design/modelo_operativo.md` (cuarto límite del operador) y en la sección 8 de los términos y condiciones.


## Luego de desarrollar la plataforma

- **Guía de instalación y operación.** Desarrollar una guía para administradores que incluya buenas prácticas, cuidados, recomendaciones y advertencias para minimizar los riesgos de revelar la identidad real del participante (por ejemplo: correlacionando logs, persistiendo información sensible, etc.). El material en gestación para esta guía vive en `notas/propuesta_guia_de_instalacion.md`.

## En cualquier momento del proyecto

- **Formalizar en ADR la decisión de plataforma H-1 tomada en el inventario de flujos.** H-1 (visitantes sin sesión en solo lectura) es una decisión de plataforma con alternativas reales, registrada por ahora solo en `notas/inventario_de_flujos_ui_ux.md`.

- **Revisar documentos en gestación en `notas/`.** Los documentos de gestación deben revisarse periódicamente para evaluar si ya están maduros para migrar a su lugar definitivo en `design/`, `design/adr/`, `docs/` o `implementation/`. Ver `notas/README.md` y `estado_del_trabajo.md` para la lista actual.

- **Diseño UX del modo debug.** El modo debug requiere una advertencia prominente en todas las interfaces y una confirmación explícita antes de cualquier acción que modifique estado o genere eventos logueables (login, publicar propuesta, dar apoyo, emitir identidad anónima, renovar identidad). La especificación visual y de flujo de estas confirmaciones corresponde a la capa de UX y debe implementarse en cualquier despliegue de la plataforma. Ver P-0020.

