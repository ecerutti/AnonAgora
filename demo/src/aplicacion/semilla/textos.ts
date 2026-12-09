// Textos de las propuestas de los datos iniciales (DI-0003). Todo el contenido es ficticio:
// ningún texto menciona personas, partidos, organizaciones, marcas ni lugares reales
// (`datos_iniciales.md`, "Equilibrio temático"). Los cuerpos están en Markdown (P-0018) y
// las direcciones web usan el dominio reservado example.org.

export interface TextoDePropuesta {
  titulo: string;
  cuerpo: string;
}

export const TEXTOS_DE_LA_SEMILLA: Record<string, TextoDePropuesta> = {
  S01: {
    titulo: 'Boleto educativo gratuito para estudiantes secundarios y universitarios',
    cuerpo: `Propongo que los estudiantes regulares de escuelas secundarias y universidades públicas viajen gratis en colectivos y trenes urbanos durante el ciclo lectivo, para ir a clase y volver.

## Por qué

- El costo del transporte es una de las razones por las que muchos estudiantes faltan o abandonan.
- Una familia con dos o tres hijos en edad escolar destina una parte importante de su ingreso a pasajes.
- Facilitar el acceso a la educación es una inversión que se recupera con creces.

## Cómo funcionaría

1. La escuela o la universidad certifica la condición de alumno regular al inicio de cada cuatrimestre.
2. El estudiante carga ese certificado en su tarjeta de transporte.
3. El beneficio cubre dos viajes diarios en días hábiles, de marzo a diciembre.

El costo se financiaría con una partida específica del presupuesto de educación, separada de los subsidios generales al transporte.`,
  },

  S02: {
    titulo: 'Publicación en formato abierto de todos los gastos municipales',
    cuerpo: `Propongo que el municipio publique cada mes todos sus gastos en formato abierto: qué se compró o contrató, a quién, por qué monto, con qué partida presupuestaria y por qué procedimiento.

## Qué significa formato abierto

Archivos que cualquier persona pueda descargar y procesar con una planilla de cálculo, sin registrarse y sin pedir permiso: CSV o similares, con un diccionario que explique cada columna. Un PDF escaneado no cumple este requisito.

## Por qué

- Hoy esa información existe, pero está dispersa en expedientes, boletines y sistemas internos.
- Con datos abiertos, vecinos, periodistas y estudiantes pueden detectar sobreprecios o gastos repetidos.
- La publicación periódica ordena la gestión y reduce los pedidos de acceso a la información.

## Qué incluir como mínimo

- Órdenes de compra y contratos, con proveedor y monto.
- Sueldos por categoría y cantidad de agentes por área, sin datos personales.
- Transferencias a otras jurisdicciones y a entidades sin fines de lucro.
- Deuda y pagos de intereses.

Hay guías públicas que describen buenas prácticas de publicación, por ejemplo https://datos.example.org/guia-de-publicacion y https://presupuesto.example.org/formatos.`,
  },

  S03: {
    titulo: 'Actualización trimestral automática de las jubilaciones mínimas',
    cuerpo: `Propongo que las jubilaciones mínimas se actualicen cada tres meses de forma automática, según la inflación del trimestre anterior, sin necesidad de anuncios ni de decisiones discrecionales.

## Por qué

Cuando la actualización depende de decisiones ocasionales, quienes cobran la jubilación mínima pierden poder de compra entre un aumento y el siguiente. Para alguien que vive solo de ese ingreso, tres o cuatro meses de atraso significan dejar de comprar medicamentos o alimentos.

## Cómo funcionaría

- La fórmula se fija por ley y se aplica sola, con datos oficiales de precios.
- El aumento se acredita en el primer pago de cada trimestre.
- Si en algún trimestre los precios bajaran, la jubilación no se reduce.

La previsibilidad también ayuda a planificar: quien se jubila sabe cómo va a evolucionar su ingreso.`,
  },

  S04: {
    titulo: 'Precio por unidad de medida visible en todas las góndolas',
    cuerpo: `Propongo que todos los comercios de alimentos y artículos de limpieza muestren, junto al precio de cada producto, el precio por kilo, por litro o por unidad, en un tamaño de letra legible.

## Por qué

Los envases cambian de tamaño con frecuencia y las ofertas del tipo "llevá tres" hacen difícil comparar. Con el precio por unidad de medida a la vista, cualquiera puede saber en segundos qué conviene, sin hacer cuentas en el pasillo.

## Detalles

- El precio por unidad va en la misma etiqueta que el precio final, con al menos la mitad de su tamaño.
- Se aplica también a las tiendas en línea.
- Los comercios pequeños tendrían un año para adaptarse.`,
  },

  S05: {
    titulo: 'Red de bicisendas conectadas entre barrios',
    cuerpo: `Propongo planificar una red de bicisendas que conecte los barrios entre sí y con los centros de estudio, de trabajo y de salud, en lugar de tramos aislados que empiezan y terminan en cualquier lugar.

## Criterios

- Continuidad: cada tramo nuevo se conecta con la red existente.
- Seguridad: separación física del tránsito en avenidas y cruces señalizados.
- Estacionamientos seguros para bicicletas en escuelas, hospitales y estaciones.

## Por qué

La bicicleta es barata, no contamina y descongestiona el tránsito. Mucha gente no la usa porque los trayectos actuales la obligan a compartir la calle con colectivos y camiones. Una red continua cambia esa ecuación.`,
  },

  S06: {
    titulo: 'Turnos en centros de salud por teléfono y en línea, sin filas de madrugada',
    cuerpo: `Propongo que todos los centros de salud públicos den turnos por teléfono y por internet, y que dejen de exigir que las personas hagan fila desde la madrugada para conseguir uno.

## El problema

Hoy, en muchos centros, el turno se obtiene llegando antes de que abran. Eso castiga a quienes trabajan, a quienes cuidan a otras personas y a quienes viven lejos, y expone a personas enfermas al frío y a la inseguridad.

## La propuesta

- Una línea telefónica gratuita y un sitio web para pedir turnos, con confirmación por mensaje.
- Un cupo diario reservado para atención espontánea y urgencias.
- Recordatorio el día anterior y posibilidad de cancelar para liberar el turno.

Para quienes no usan internet, la línea telefónica y la ventanilla siguen disponibles.`,
  },

  S07: {
    titulo: 'Presupuesto participativo barrial sobre el 5 % del presupuesto municipal',
    cuerpo: `Propongo que el 5 % del presupuesto municipal se asigne cada año a proyectos elegidos por los vecinos de cada barrio, en asambleas abiertas y con votación.

## Cómo funcionaría

1. El monto se reparte entre los barrios según su población y sus necesidades.
2. Los vecinos presentan proyectos y los equipos técnicos del municipio evalúan su viabilidad y su costo.
3. Los proyectos viables se votan en cada barrio.
4. El municipio publica el avance de la ejecución de cada proyecto elegido.

## Relación con otras propuestas

Para que funcione, los gastos tienen que ser públicos y verificables: por eso esta propuesta se apoya en la publicación en formato abierto de los gastos municipales.`,
  },

  S08: {
    titulo: 'Tablero público de seguimiento de obras con plazos y montos',
    cuerpo: `Propongo un tablero en línea donde cada obra pública del municipio muestre su monto contratado, su empresa adjudicataria, su plazo, su avance real y cada modificación del contrato.

## Qué mostraría cada obra

- Ubicación en un mapa y fotos del avance, actualizadas cada mes.
- Fecha de inicio prevista y real, y fecha de finalización prevista y real.
- Monto original y cada ampliación, con su justificación.
- Responsable técnico del municipio.

## Por qué

Las obras que se demoran o se encarecen suelen pasar inadvertidas hasta que es tarde. Con un tablero público, los vecinos pueden ver si la obra de su cuadra avanza y preguntar cuando no.

Ejemplos de tableros similares: https://obras.example.org/tablero y https://seguimiento.example.org/obras-publicas.`,
  },

  S09: {
    titulo: 'Declaraciones juradas de funcionarios en línea y con buscador',
    cuerpo: `Propongo que las declaraciones juradas patrimoniales de todos los funcionarios municipales con cargo de dirección o superior se publiquen en línea, con un buscador por nombre, cargo y año.

Hoy, consultarlas requiere un trámite presencial y una espera de semanas. Publicarlas en línea, sin los datos que la ley protege, como el domicilio o los datos de familiares menores, permite comparar la evolución patrimonial año a año y detectar inconsistencias.

La publicación debería incluir las declaraciones de los últimos cinco años y actualizarse dentro de los treinta días de cada presentación.`,
  },

  S10: {
    titulo: 'Bibliotecas públicas abiertas los fines de semana',
    cuerpo: `Propongo que las bibliotecas públicas abran también los sábados y domingos, al menos por la tarde.

Muchas personas trabajan o estudian de lunes a viernes en el mismo horario en que las bibliotecas están abiertas, y no pueden usarlas nunca. Los fines de semana son, además, el momento en que las familias buscan actividades gratuitas para chicos.

Para cubrir el horario sin aumentar demasiado el costo, se pueden reorganizar los turnos del personal, cerrar un día de semana de menor uso y sumar actividades con organizaciones barriales.`,
  },

  S11: {
    titulo: 'Permitir la venta de medicamentos de venta libre fuera de las farmacias',
    cuerpo: `Propongo autorizar la venta de medicamentos de venta libre, como analgésicos comunes o antiácidos, en almacenes, supermercados y estaciones de servicio.

## Por qué

- En muchos barrios y localidades pequeñas no hay farmacias de turno cerca, y conseguir un analgésico de noche obliga a viajar.
- Más puntos de venta generan competencia y pueden bajar los precios.
- Se trata de productos que ya se compran sin receta y sin consulta.

## Resguardos

- Solo para la lista de medicamentos de venta libre vigente, en envases cerrados.
- Prohibida la venta a menores.
- Prospecto visible y advertencias sobre el uso prolongado.`,
  },

  S12: {
    titulo: 'Mantener la venta de medicamentos de venta libre solo en farmacias',
    cuerpo: `Propongo mantener la venta de medicamentos de venta libre exclusivamente en farmacias, con un farmacéutico presente.

## Por qué

- Que un medicamento no necesite receta no significa que sea inocuo: el uso prolongado de analgésicos comunes tiene efectos adversos conocidos.
- El farmacéutico detecta interacciones y orienta a quien se automedica.
- Las farmacias garantizan la conservación adecuada y la trazabilidad de los lotes.

## Para el problema del acceso

La falta de farmacias de turno se puede resolver con turnos mejor distribuidos y con atención por ventanilla nocturna, sin trasladar la venta a comercios sin personal capacitado.

Esta propuesta responde a la que plantea habilitar la venta fuera de las farmacias.`,
  },

  S13: {
    titulo: 'Separación de residuos en origen y puntos verdes en cada barrio',
    cuerpo: `Propongo implementar la separación de residuos en origen en todos los hogares, con recolección diferenciada y puntos verdes en cada barrio.

## Qué se separa

- **Reciclables secos:** papel, cartón, plásticos limpios, vidrio y metales.
- **Orgánicos:** restos de comida y de jardín, para compostaje.
- **Resto:** lo que no se puede recuperar.

## Cómo implementarlo

1. Campaña de información casa por casa, con un calendario de recolección.
2. Recolección de reciclables dos veces por semana, en días fijos.
3. Puntos verdes atendidos en plazas o centros comunitarios, para pilas, aceite usado, aparatos electrónicos y textiles.
4. Acuerdos con cooperativas de recuperadores para la clasificación.

## Beneficios esperados

- Menos residuos enterrados y menos costo de disposición final.
- Trabajo formal para recuperadores urbanos.
- Materia prima para la industria del reciclado.`,
  },

  S14: {
    titulo: 'Prohibir la pirotecnia sonora en zonas urbanas',
    cuerpo: `Propongo prohibir el uso y la venta de pirotecnia sonora en todas las zonas urbanas, y permitir solo la pirotecnia de efecto visual sin estruendo.

El ruido de la pirotecnia provoca crisis en personas con hipersensibilidad auditiva, en personas mayores y en bebés, y es una causa frecuente de pérdida y muerte de animales domésticos, que escapan aterrados. También es causa de quemaduras y lesiones, sobre todo en chicos.

La prohibición debería acompañarse de campañas antes de las fiestas de fin de año y de controles en los puntos de venta.`,
  },

  S15: {
    titulo: 'Huertas comunitarias en terrenos fiscales sin uso',
    cuerpo: `Propongo ceder en préstamo terrenos fiscales que hoy no tienen uso para que grupos de vecinos los cultiven como huertas comunitarias.

El municipio aportaría el cercado, la conexión de agua y capacitación inicial; los vecinos, el trabajo. Lo producido se reparte entre quienes participan y una parte se destina a comedores del barrio.

Los terrenos abandonados suelen convertirse en basurales. Una huerta los mantiene limpios, produce alimentos frescos y genera un espacio de encuentro. El préstamo sería por plazos renovables, y el terreno vuelve al municipio si se necesita para una obra pública.`,
  },

  S16: {
    titulo: 'Habilitación simplificada para emprendimientos gastronómicos pequeños',
    cuerpo: `Propongo un trámite de habilitación simplificado para emprendimientos gastronómicos pequeños, como viandas, panificados o conservas elaboradas en cocinas familiares o compartidas.

## Qué cambiaría

- Un único formulario en línea, con requisitos claros según el tipo de producto.
- Inspección de la cocina dentro de los treinta días de presentado el trámite.
- Curso gratuito de manipulación de alimentos como requisito, sin otros costos.
- Habilitación por dos años, renovable.

Hoy muchos de estos emprendimientos funcionan en la informalidad porque el trámite está pensado para restaurantes. Simplificarlo permite controlar mejor la seguridad alimentaria y que quienes emprenden puedan vender en ferias y comercios.`,
  },

  // El contenido original de S17 se descarta con el retiro (P-0023); basta con un texto neutro.
  S17: {
    titulo: 'Permisos simples para ferias de emprendedores en plazas',
    cuerpo: `Propongo un permiso único y simple para que grupos de emprendedores puedan organizar ferias en plazas los fines de semana, con reglas claras de horario, limpieza y uso del espacio.

El permiso se pediría en línea con quince días de anticipación e incluiría el compromiso de dejar la plaza limpia y de no ocupar los juegos ni los caminos principales.`,
  },

  S18: {
    titulo: 'Ventanilla única digital para trámites de jubilados y pensionados',
    cuerpo: `Propongo una ventanilla única digital donde jubilados y pensionados puedan hacer todos sus trámites previsionales: consultar haberes, pedir constancias, actualizar datos y gestionar reclamos.

## Por qué

Hoy los trámites están repartidos en distintos sitios y oficinas, y muchas personas mayores dependen de que un familiar las acompañe. Un solo lugar, con un diseño pensado para personas mayores, reduce viajes y esperas.

## Requisitos de diseño

- Letra grande, contraste alto y lenguaje sencillo.
- Atención telefónica que guíe el trámite en línea paso a paso.
- La posibilidad de designar a una persona de confianza para hacer trámites en su nombre.

Esta propuesta complementa la actualización trimestral de las jubilaciones mínimas.`,
  },

  S19: {
    titulo: 'Iluminación y refugios en todas las paradas de colectivo',
    cuerpo: `Propongo que todas las paradas de colectivo tengan iluminación propia y un refugio que proteja de la lluvia y del sol, con un asiento.

Esperar el colectivo de noche en una parada oscura expone a robos y acosos. Esperarlo bajo la lluvia o al sol del verano es especialmente duro para personas mayores, embarazadas o con movilidad reducida.

## Prioridades

1. Paradas con servicio nocturno.
2. Paradas cercanas a hospitales, escuelas y estaciones.
3. Paradas en calles sin alumbrado público suficiente.

Los refugios incluirían el número de las líneas que pasan y un mapa del recorrido.`,
  },

  S20: {
    titulo: 'Mercados de productores locales los fines de semana',
    cuerpo: `Propongo organizar mercados de productores locales los sábados en distintos barrios, rotando las ubicaciones, donde quienes producen alimentos en la región vendan directamente, sin intermediarios.

Los productores obtienen un mejor precio y los vecinos compran alimentos frescos más baratos. El municipio aportaría el espacio, los puestos y el control bromatológico, y cobraría un canon bajo para cubrir los costos de limpieza.`,
  },

  S21: {
    titulo: 'Protocolo de convivencia para ferias en espacios públicos',
    cuerpo: `Propongo un protocolo de convivencia para las ferias que se organizan en plazas y otros espacios públicos, de modo que puedan funcionar sin conflictos con los vecinos.

## Qué establecería

- Horarios de armado, funcionamiento y desarme.
- Límites de volumen para la música y los anuncios.
- Responsabilidad de los organizadores por la limpieza al terminar.
- Superficie máxima ocupada, para que la plaza siga siendo usable.
- Un canal para que los vecinos informen problemas.

Esta propuesta parte de la que planteaba simplificar los permisos para ferias en plazas.`,
  },

  S22: {
    titulo: 'Asesoramiento gratuito a jubilados sobre estafas telefónicas',
    cuerpo: `Propongo un servicio gratuito de asesoramiento para jubilados sobre estafas telefónicas y digitales, con charlas en centros de jubilados y una línea de consulta.

Las estafas por teléfono suelen dirigirse a personas mayores: falsos premios, supuestos familiares en problemas o pedidos de datos bancarios en nombre de organismos públicos. Muchas víctimas no denuncian por vergüenza.

El servicio enseñaría a reconocer los engaños más comunes, ofrecería una línea para consultar antes de dar cualquier dato y acompañaría a quienes ya fueron estafados en la denuncia.`,
  },

  S23: {
    titulo: 'Educación financiera básica en el último año de la secundaria',
    cuerpo: `Propongo incluir un taller de educación financiera básica en el último año de la escuela secundaria.

El taller cubriría cómo armar un presupuesto personal, qué es la tasa de interés de un préstamo o de una tarjeta de crédito, cómo leer un recibo de sueldo, qué son los aportes y cómo evitar el sobreendeudamiento.

Son conocimientos que se necesitan apenas se termina la escuela y que hoy se aprenden, en el mejor de los casos, por prueba y error.`,
  },

  S24: {
    titulo: 'Boleto educativo para estudiantes de nivel terciario',
    cuerpo: `Propongo extender el boleto educativo gratuito a los estudiantes de institutos terciarios y de formación profesional, que quedaron fuera de la propuesta original.

Los institutos terciarios forman docentes, técnicos y enfermeros, y sus estudiantes suelen trabajar a la vez que estudian. El costo del transporte pesa sobre ellos igual que sobre los universitarios.

El mecanismo sería el mismo: certificado de alumno regular cargado en la tarjeta de transporte, con dos viajes diarios en días hábiles del ciclo lectivo.`,
  },

  S25: {
    titulo: 'Consulta pública antes de modificar recorridos de colectivos',
    cuerpo: `Propongo que todo cambio de recorrido de una línea de colectivo se someta a una consulta pública de al menos treinta días antes de aplicarse.

Los cambios de recorrido afectan la vida diaria de miles de personas, que muchas veces se enteran el mismo día en que el colectivo deja de pasar por su parada. Una consulta previa permite conocer los efectos, proponer alternativas y avisar con tiempo.

La consulta incluiría el mapa del recorrido nuevo, las paradas que se suprimen y un formulario de opiniones, cuyas respuestas se publicarían junto con la decisión final.`,
  },

  S26: {
    titulo: 'Castración gratuita y masiva de perros y gatos',
    cuerpo: `Propongo un programa permanente de castración gratuita de perros y gatos, con operativos en todos los barrios.

## El problema

- La reproducción sin control aumenta la cantidad de animales abandonados en la calle.
- Los animales sueltos sufren enfermedades, accidentes y maltrato.
- Las mordeduras y las enfermedades transmitidas por animales afectan sobre todo a los barrios con menos recursos.

## La propuesta

1. Quirófanos móviles que recorran los barrios con un calendario publicado.
2. Turnos en línea y por teléfono, y una cantidad reservada para demanda espontánea.
3. Castración, vacunación antirrábica y desparasitación en la misma visita.
4. Prioridad para animales comunitarios cuidados por vecinos.

## Por qué gratuita

El costo de una castración privada es una barrera para muchas familias. Un programa gratuito y masivo es más barato que atender las consecuencias de la superpoblación.`,
  },

  S27: {
    titulo: 'Datos abiertos de calidad del aire en tiempo real',
    cuerpo: `Propongo instalar estaciones de medición de la calidad del aire en distintos puntos de la ciudad y publicar sus datos en tiempo real, en formato abierto.

Las mediciones incluirían material particulado, dióxido de nitrógeno y ozono, con alertas cuando se superen los valores recomendados. Los datos permitirían a vecinos con enfermedades respiratorias planificar sus actividades y a investigadores estudiar las fuentes de contaminación.

Esta propuesta se apoya en la de separación de residuos, porque la quema de basura es una de las fuentes de contaminación del aire en los barrios.

Referencias sobre redes de monitoreo y formatos de publicación: https://aire.example.org/estaciones y https://datos.example.org/calidad-del-aire.`,
  },

  S28: {
    titulo: 'Proyecto de ordenanza de acceso a la información pública municipal',
    cuerpo: `Propongo que el municipio sancione una ordenanza de acceso a la información pública con el texto que sigue. Recoge las propuestas de publicación de gastos y de declaraciones juradas, y les da un marco común y obligatorio.

## Título I: Disposiciones generales

**Artículo 1. Objeto.** La presente ordenanza tiene por objeto garantizar el derecho de toda persona a buscar, solicitar y recibir información pública en poder del municipio, y establecer las obligaciones de publicación activa de sus organismos.

**Artículo 2. Alcance.** Están obligados por esta ordenanza el departamento ejecutivo, el concejo deliberante, los organismos descentralizados, las empresas y sociedades con participación municipal mayoritaria, y las entidades privadas que reciban fondos municipales, en lo referido a esos fondos.

**Artículo 3. Información pública.** Se considera información pública todo dato o documento, en cualquier formato, que los sujetos obligados generen, obtengan, transformen, controlen o custodien, con independencia de su fecha de creación.

**Artículo 4. Principios.** La interpretación de esta ordenanza se guía por los principios de presunción de publicidad, máxima divulgación, gratuidad, celeridad, no discriminación y facilitación. Ante la duda, se estará a favor de la publicidad.

## Título II: Solicitudes de información

**Artículo 5. Legitimación.** Toda persona humana o jurídica puede solicitar información pública sin necesidad de acreditar interés ni motivo, y sin patrocinio letrado.

**Artículo 6. Forma de la solicitud.** La solicitud puede presentarse por escrito, en forma presencial o por medios electrónicos. Debe identificar con claridad la información requerida e indicar un medio de contacto. No se exigirán formularios ni requisitos adicionales.

**Artículo 7. Plazo.** El sujeto obligado debe responder dentro de los quince días hábiles de recibida la solicitud. El plazo puede prorrogarse por otros diez días hábiles, por única vez y mediante resolución fundada, cuando el volumen o la complejidad de lo solicitado lo justifiquen.

**Artículo 8. Gratuidad.** El acceso a la información es gratuito. Solo puede cobrarse el costo de reproducción cuando se solicite en un soporte físico, y nunca cuando se entregue por medios electrónicos.

**Artículo 9. Formato de entrega.** La información se entrega en el formato en que se encuentra. Cuando exista en formato digital, se entrega en formato abierto y procesable.

**Artículo 10. Información inexistente.** Cuando la información solicitada no exista y el sujeto obligado no esté obligado a producirla, debe comunicarlo por escrito y en forma fundada. Si estuviera obligado a producirla, debe hacerlo dentro de los plazos del artículo 7.

## Título III: Excepciones

**Artículo 11. Excepciones.** Solo puede denegarse el acceso a la información cuando:

- a) se trate de datos personales cuya divulgación requiera el consentimiento de su titular;
- b) su divulgación pueda poner en riesgo la vida o la seguridad de una persona;
- c) se trate de información protegida por el secreto profesional o por otra ley;
- d) se trate de información de terceros obtenida con carácter confidencial, cuando su divulgación cause un perjuicio comprobable.

**Artículo 12. Interpretación restrictiva.** Las excepciones se interpretan de manera restrictiva. Cuando un documento contenga información exceptuada, se debe entregar el resto, con la parte exceptuada tachada y la indicación del motivo.

**Artículo 13. Denegatoria fundada.** Toda denegatoria debe ser fundada, por escrito, e indicar la excepción aplicada y las vías de reclamo disponibles. El silencio o la respuesta ambigua se consideran denegatoria.

## Título IV: Publicación activa

**Artículo 14. Obligación de publicar.** Los sujetos obligados deben publicar en el sitio web municipal, en formato abierto y actualizada al menos una vez por mes, la siguiente información:

- a) estructura orgánica, funciones y autoridades de cada área;
- b) presupuesto aprobado y su ejecución, con detalle por partida;
- c) órdenes de compra y contratos, con proveedor, monto y procedimiento de contratación;
- d) obras públicas en curso, con su monto, plazo y avance;
- e) declaraciones juradas patrimoniales de los funcionarios alcanzados por la normativa vigente;
- f) subsidios y transferencias, con su destinatario y monto;
- g) cantidad de agentes por área y escala salarial por categoría;
- h) ordenanzas, decretos y resoluciones, con un buscador por tema y fecha.

**Artículo 15. Calidad de los datos.** Los conjuntos de datos publicados deben incluir un diccionario que describa cada campo, la fecha de la última actualización y el área responsable.

## Título V: Transparencia del concejo deliberante

**Artículo 16. Sesiones públicas.** Las sesiones del concejo deliberante y de sus comisiones son públicas. Se transmiten en vivo por medios electrónicos y sus grabaciones quedan disponibles en el sitio web municipal durante al menos cinco años.

**Artículo 17. Votaciones nominales.** Todas las votaciones del concejo deliberante son nominales. El sitio web municipal publica, dentro de las cuarenta y ocho horas de cada sesión, el resultado de cada votación con el voto de cada concejal.

**Artículo 18. Proyectos en tratamiento.** Los proyectos de ordenanza, resolución y comunicación se publican desde su ingreso, con su texto completo, la comisión a la que fueron girados y el estado de su tratamiento.

## Título VI: Capacitación y difusión

**Artículo 19. Capacitación.** El departamento ejecutivo debe capacitar al personal de los sujetos obligados en los alcances de esta ordenanza, en la atención de solicitudes y en la publicación de datos en formato abierto.

**Artículo 20. Difusión.** El municipio debe difundir el derecho de acceso a la información pública y los canales para ejercerlo, en lenguaje claro y en formatos accesibles para personas con discapacidad.

## Título VII: Autoridad de aplicación

**Artículo 21. Autoridad de aplicación.** El concejo deliberante designará una autoridad de aplicación con autonomía funcional, encargada de recibir reclamos, controlar el cumplimiento de esta ordenanza y publicar un informe anual.

**Artículo 22. Reclamo.** Ante una denegatoria o la falta de respuesta en plazo, el solicitante puede presentar un reclamo ante la autoridad de aplicación, que debe resolverlo dentro de los treinta días hábiles.

**Artículo 23. Informe anual.** La autoridad de aplicación publicará cada año un informe con la cantidad de solicitudes recibidas, los plazos de respuesta, las denegatorias y sus motivos, y el grado de cumplimiento de la publicación activa por cada área.

## Título VIII: Disposiciones finales

**Artículo 24. Responsabilidad.** El funcionario que obstruya injustificadamente el acceso a la información, la entregue en forma incompleta o la oculte incurre en falta grave, sin perjuicio de otras responsabilidades que pudieran corresponder.

**Artículo 25. Reglamentación.** El departamento ejecutivo reglamentará esta ordenanza dentro de los noventa días de su promulgación.

**Artículo 26. Vigencia.** Esta ordenanza entra en vigencia a los ciento ochenta días de su promulgación, plazo en el que los sujetos obligados deben adecuar sus sistemas a las obligaciones de publicación activa.`,
  },

  S29: {
    titulo:
      'Agenda integral de gobierno abierto: presupuesto, obras, declaraciones juradas, datos ambientales, trámites digitales y consulta pública como un solo programa municipal coordinado',
    cuerpo: `Propongo reunir en un único programa municipal de gobierno abierto varias propuestas que hoy avanzan por separado, para que compartan criterios, equipo y presupuesto.

## Qué reuniría

- La publicación de los gastos en formato abierto y el presupuesto participativo barrial.
- El tablero de seguimiento de obras y las declaraciones juradas en línea.
- Los datos abiertos de calidad del aire.
- La ventanilla única digital para jubilados y pensionados y los turnos de salud en línea.
- La habilitación simplificada para emprendimientos.
- La consulta pública previa a los cambios de recorridos.
- El proyecto de ordenanza de acceso a la información pública, como marco legal común.

## Por qué un solo programa

Cada una de estas iniciativas necesita lo mismo: datos ordenados, un sitio accesible, personal capacitado y un compromiso de actualización. Hacerlas por separado multiplica los costos y produce sitios con criterios distintos. Un programa común permite planificar por etapas y rendir cuentas del conjunto.`,
  },

  S30: {
    titulo: 'Wifi público gratuito en plazas',
    cuerpo: `Propongo instalar wifi público gratuito en las plazas principales de cada barrio, con un límite de velocidad razonable y sin pedir datos personales para conectarse.

Sirve a estudiantes sin conexión en su casa, a quienes buscan trabajo y a cualquiera que necesite hacer un trámite en línea.`,
  },

  S31: {
    titulo: 'Regular la pirotecnia sonora con horarios y zonas en lugar de prohibirla',
    cuerpo: `Propongo regular la pirotecnia sonora en lugar de prohibirla: permitir su uso solo en fechas y horarios acotados y fuera de las zonas cercanas a hospitales, geriátricos y refugios de animales.

## Por qué no prohibir

- La prohibición total empuja la venta a la informalidad, donde no hay control de calidad y los accidentes son más graves.
- Para muchas familias, la pirotecnia forma parte de las celebraciones.

## Qué propongo

- Uso permitido solo entre las 23:30 y las 0:30 de Navidad y Año Nuevo.
- Zonas de exclusión de 500 metros alrededor de hospitales, geriátricos y refugios.
- Venta solo en comercios habilitados, con productos certificados.

Esta propuesta responde a la que plantea la prohibición total.`,
  },

  S32: {
    titulo: 'Jornada escolar extendida con talleres optativos',
    cuerpo: `Propongo extender la jornada en las escuelas primarias públicas con dos horas diarias de talleres optativos: deportes, música, teatro, programación, huerta y apoyo escolar.

Los talleres los darían docentes y talleristas contratados para ese fin, con un almuerzo incluido para quienes se quedan. La jornada extendida ayuda a las familias que trabajan y ofrece a los chicos actividades que muchas veces no pueden pagar.

La implementación sería gradual, empezando por las escuelas de los barrios con más necesidades.`,
  },

  S33: {
    titulo: 'Feria de intercambio de útiles y libros escolares',
    cuerpo: `Propongo organizar, cada febrero, una feria en las escuelas donde las familias intercambien útiles, guardapolvos, mochilas y libros escolares que ya no usan.

Lo que no se intercambie quedaría en la escuela para quienes lo necesiten durante el año. Es una forma simple de abaratar el inicio de clases y de reutilizar materiales en buen estado.`,
  },

  S34: {
    titulo: 'Tarifa social de servicios para clubes de barrio',
    cuerpo: `Propongo una tarifa social de luz, gas y agua para los clubes de barrio y las asociaciones civiles que ofrecen actividades deportivas y culturales.

Los clubes de barrio cumplen una función social enorme: contienen a chicos y adolescentes, organizan actividades para personas mayores y funcionan como lugar de encuentro. Muchos están al borde del cierre porque no pueden pagar las facturas de servicios, que se les cobran como a un comercio.

## Requisitos para acceder

- Personería jurídica vigente.
- Actividades abiertas a la comunidad, con cuota social accesible.
- Presentación anual de un balance simple.`,
  },

  S35: {
    titulo: 'Boleto educativo para posgrado y formación docente',
    cuerpo: `Propongo extender el boleto educativo a quienes cursan posgrados en universidades públicas y a los docentes en ejercicio que asisten a cursos de formación continua.

Los docentes que se capacitan después de su jornada de trabajo pagan el transporte de su bolsillo, y muchos estudiantes de posgrado sostienen su formación con becas que no alcanzan para cubrir el viaje.

Esta propuesta continúa la cadena que empezó con el boleto educativo para secundarios y universitarios y siguió con el nivel terciario.`,
  },

  S36: {
    titulo: 'Paradas a pedido en colectivos nocturnos',
    cuerpo: `Propongo que los colectivos que circulan entre las 22 y las 6 permitan bajar en cualquier punto seguro del recorrido, aunque no haya parada, a pedido de quien viaja.

## Por qué

- De noche, caminar varias cuadras desde la parada hasta casa expone a robos y acosos.
- Muchas paradas nocturnas no tienen iluminación ni refugio (ver la propuesta vinculada).
- Hay experiencias similares en otras ciudades del país y del exterior.

## Cómo funcionaría

1. La persona avisa al chofer con una cuadra de anticipación.
2. El chofer detiene el colectivo en el primer lugar seguro: sin doble fila y con buena visibilidad.
3. Las unidades que prestan el servicio lo señalizan con un cartel visible.

Referencia: https://transporte.example.org/paradas-nocturnas`,
  },

  S37: {
    titulo: 'Composteras domiciliarias gratuitas y retiro de residuos orgánicos',
    cuerpo: `Propongo entregar composteras domiciliarias gratuitas a los hogares con patio o jardín, y organizar el retiro de residuos orgánicos en los edificios y en las viviendas sin espacio.

Los residuos orgánicos son casi la mitad de lo que tiramos. Compostarlos reduce lo que va a los rellenos sanitarios y produce abono para huertas y plazas.

## Cómo funcionaría

- Inscripción en línea para recibir la compostera y una guía de uso.
- Talleres breves de compostaje en centros barriales.
- Recolección semanal de orgánicos en contenedores diferenciados, para quienes no pueden compostar en su casa.

Esta propuesta amplía la de separación de residuos en origen.`,
  },

  S38: {
    titulo: 'Consulta unificada de jubilaciones y pensiones en un solo sitio',
    cuerpo: `Propongo un sitio único donde cualquier persona pueda consultar el estado de su jubilación o pensión: haberes cobrados, próximas fechas de pago, aumentos aplicados y trámites en curso.

Combina dos propuestas anteriores: la actualización trimestral de las jubilaciones mínimas, cuyo efecto cada persona podría verificar en su propio haber, y la ventanilla única digital para jubilados y pensionados, de la que este sitio sería la primera etapa.

El sitio tendría que funcionar bien en teléfonos celulares, con letra grande y sin pasos innecesarios.`,
  },

  S39: {
    titulo: 'Señalización en braille y relieve en edificios públicos',
    cuerpo: `Propongo que todos los edificios públicos tengan señalización en braille y en relieve: números de piso, ascensores, oficinas, baños y salidas de emergencia.

Las personas ciegas o con baja visión dependen hoy de que alguien las guíe dentro de un edificio público. Una señalización adecuada les permite moverse con autonomía. El costo es bajo y se puede hacer de forma gradual, empezando por hospitales, escuelas y oficinas de atención al público.`,
  },

  S40: {
    titulo: 'Vacunatorios con horario extendido',
    cuerpo: `Propongo que al menos un vacunatorio por barrio atienda hasta las 20 y los sábados por la mañana.

Con los horarios actuales, quienes trabajan tienen que faltar para vacunarse o vacunar a sus hijos. Extender el horario en algunos puntos, rotando el personal, facilitaría completar los calendarios de vacunación sin costo adicional significativo.`,
  },
};
