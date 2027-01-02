# Decisiones aprobadas para 0.1.0
1. Asistente personal de vida: propone actividades; la usuaria decide.
2. Pantalla actual y tres próximas.
3. Empezar, marcar como hecha, aplazar, pasar a mañana, no volver a proponer y editar.
4. Dos acciones principales (empezar/hecha), resto en menú.
5. Cuenta atrás con duración prevista.
6. Al llegar a cero, contar tiempo adicional sin alarma ni fin automático.
7. En curso: terminar, guardar avance parcial y cancelar (sin pausa ni edición).
8. Guardar avance parcial registra segundos reales, conserva resto y lo replanifica automáticamente. Si no queda tiempo, completa.
9. Cancelar pregunta: hoy, replanificar o mañana. Contabilizar tiempo cancelado está pendiente; por ahora se registra la cancelación, no se suma tiempo. 
10. Proyecto independiente, sin código ni datos anteriores. Nombre Reboot.
## Decisiones técnicas provisionales
- Cola manual; replanificación básica con espera de 15 minutos y prioridad a las siguientes tareas. Aplazar permite elegir minutos. Sin motor inteligente todavía.
- Las actividades son instancias no recurrentes. Cancelar hoy descarta la instancia; se podrá crear otra otro día. Exclusión persistente por nombre normalizado; recuperación de exclusiones pendiente.
- Datos únicamente locales en el navegador; no se sincronizan entre dispositivos. No se crean datos de demostración.
- Interfaz oscura azul, sin dependencias externas.

## 0.2.0 — decisiones recuperadas y alcance aprobado
11. Preguntar solo lo imprescindible al abrir el día y reorganizar las propuestas si cambian las circunstancias.
12. Numeración/texto exactos no recuperados. Sí está confirmado el alcance de bloque 1: ubicación (Valladolid, Mataró u otra), trabajo y entrenamiento, respuestas editables y catálogo inicial automático.
13. Tareas domésticas, frecuencia e historial independientes por vivienda; fuera de ambas, no proponer tareas domésticas.
14. Prioridades flexibles: compromisos fijos, urgencias/necesidades, trabajo, entrenamiento, hogar, aprendizaje y ocio. Motor de prioridades completo pendiente.
15. Opción C: ocio, autocuidado y objetivos sin convertirlos en obligaciones.
16–17. Ambas opción D; se recuperó conjuntamente la intención de recalcular, permitir registro retrospectivo, ajustar duraciones, retirar lo prescindible y trasladar obligaciones. No se pudo recuperar el enunciado individual completo; implementación futura pendiente.
18–22. Enunciados y correspondencia con opciones no recuperados. No se presume ninguna funcionalidad aprobada adicional.
23. Opción D; enunciado no recuperado.
24. Opción C: reorganizar respetando compromisos, actividades iniciadas y decisiones expresas.

## Decisiones técnicas del bloque 1
- Catálogo local genérico, con duraciones y frecuencias orientativas; no son horarios ni objetivos obligatorios. Identificadores estables por actividad y vivienda.
- Una instancia pendiente por actividad recurrente; se repone tras su frecuencia desde la última finalización, o al día siguiente tras cancelar por hoy. Las incompatibles se conservan ocultas; no se reinicia una actividad en curso.
- Datos anteriores conservados en la misma clave local. Historial previo sin ubicación queda sin atribuir; altas manuales permiten identificar vivienda. Las actividades manuales generales siguen disponibles.
- No se ha implementado todavía el motor completo de planificación, compromisos ni registro retrospectivo.

## 0.3.0 — bloque 2 aprobado en conversación
- Combinar prioridades, tiempo disponible, obligaciones, hábitos y objetivos; planificación diaria dinámica con perspectiva semanal e historial, mostrando solo la actividad actual y tres siguientes.
- Aumentar prioridad por retraso e importancia real, sin deuda artificial; ocupar huecos según divisibilidad, urgencia y descanso; favorecer áreas menos atendidas sin cuotas rígidas.
- Aprender de decisiones y rechazos distintos del aplazamiento. Aplazar automáticamente al próximo hueco compatible, conservar la instancia y seguir buscando sin penalizarla; pasar a mañana, omitir hoy y excluir permanentemente son acciones distintas.
- Estimar energía por actividad, duración y hora, con ajuste manual; ofrecer ocio, autocuidado, descanso y tiempo libre sin convertirlos en obligaciones.
- Reconstruir días complicados desde la hora real; preservar compromisos, actividades iniciadas y decisiones expresas. Trasladar obligaciones y recalcular recurrencias al cierre, avisar de consecuencias relevantes.
- Aprender duración y horario con varios registros, por ubicación y tipo de día; permitir corrección manual.
- Reloj local y hora estimada; sustituir alta libre por «+ Plan», solo compromisos de hoy con inicio y fin; no automatizar citas de calendario externo.
- Sueño habitual por tipo de día, editable y aprendido del registro «Acostarse»; sin pregunta diaria adicional.
- Comidas en franjas flexibles, preparación según contexto y dependencias; consultar al usuario cuando una ingesta intermedia y una principal entren en conflicto, nunca omitir automáticamente.
- «Ya he hecho…»: registro directo de catálogo con hora actual, sin solicitar hora/duración retrospectiva.
- Cierre reversible; planes futuros de hoy deben confirmarse o quitarse antes del cierre.

### Parámetros iniciales ajustables (decisiones técnicas)
- Franjas y separaciones orientativas, no prescripciones; el conflicto se resuelve explícitamente. Preparación en casa sugerida antes de comida/cena; secado tras lavado y ducha tras entrenamiento.
- Descanso y horas estimadas calculados localmente. Sueño inicial 22:30/23:00; corrección manual o mediana de al menos tres registros válidos.
- Trabajo en bloques de hasta 50 minutos; presupuesto de referencia 510 min lunes–jueves, 360 viernes, 480 fin de semana si se trabaja, ajustable por día; no se calcula todavía compensación laboral semanal. Los bloques no terminados de un día anterior se registran como pendientes al cierre y no se acumulan como cuotas obligatorias.
- El motor usa frecuencias, antigüedad, áreas atendidas, rechazos distintos de aplazar, hora y compromisos. No IA, ni sincronización, ni optimizador global perfecto.

## 0.3.1 — corrección aprobada de comidas
- Recalcular desde reloj local real; no sugerir ni consultar conflictos de franjas vencidas. La flexibilidad tiene un límite de previsión (extensión inicial de 60 min para principales y 30 min para intermedias), sin implicar que la usuaria deba omitir alimentos. Conservar registros y actividades iniciadas; la caducidad afecta solo a las propuestas automáticas. Las comidas no arrastran deuda al día siguiente.

## 0.3.2 — franjas del catálogo completo (aprobado)
- Cada actividad automática tiene una franja flexible según su naturaleza; no iniciar propuestas fuera de la franja, ni ocupar tiempo después del descanso o compromisos fijos.
- Separar arreglarse de mañana (06:30–13:00) y autocuidado nocturno (últimas dos horas antes de acostarse). Compras con referencia comercial 09:00–21:00, lavadoras y limpieza ruidosa 09:00–20:00. Las demás franjas están centralizadas en catalog.js; comidas conservan límites de 0.3.1.
- Mantener tareas domésticas pendientes para la próxima franja, sin penalizar aplazamientos. Autocuidado diario no arrastra deuda. El registro manual, exclusiones, datos anteriores y temporizadores activos se respetan. Los horarios comerciales son orientativos, sin consulta de comercios reales.

## 0.3.3 — coherencia del catálogo y planificación (aprobado)
- Ducha preferentemente de mañana o tras entrenar; no sugerir de noche si no hay entrenamiento reciente. Arreglarse cada mañana con duración orientativa adaptada a trabajo/entreno/compromiso, respetando correcciones manuales. Entrenamiento de fuerza preferentemente matinal (franja automática hasta las 14:00).
- Tras cuidado nocturno real o previsto, modo noche: lectura, aficiones tranquilas, tiempo a solas y descanso; conservar compromisos, necesidades básicas de comida, ducha postentreno necesaria y atención de colada activa. No proponer trabajo ni tareas domésticas ordinarias tras el cuidado nocturno.
- Descansos adaptativos: esfuerzo reciente y energía, pausas laborales protegidas de 5–20 minutos; descanso no es relleno. No imponer obligaciones durante una pausa.
- Valladolid: mantenimiento regular. Mataró: colaboración ligera, no mantenimiento profundo automático (sí registro manual y aplazamientos previos); fuera de casa no tareas domésticas. No aumentar prioridad por días de ausencia. Proteger ocio/tiempo personal.
- Referencia crítica autorizada: requisitos funcionales y reglas de negocio documentados de Mi aventura diaria (no copiar código ni datos ni modificarla). Se adoptan únicamente los criterios aprobados y los encadenamientos necesarios; el resto queda fuera de este bloque.

### Parámetros iniciales, no cuotas
- Clasificación explícita del catálogo (64 entradas): prioridad, esfuerzo, divisibilidad, franja, recurrencia y compatibilidad nocturna; las tareas indivisibles deben caber completas. Las duraciones de arreglarse de referencia son 15 min teletrabajo, 20 libre y 25 si hay entreno o plan matinal; ducha hasta 13:00 o dentro de las dos horas tras entrenamiento. No se infiere que un compromiso sea presencial.
- Mantenimiento ordinario máximo orientativo por día: 90 min Valladolid y 30 min Mataró, reducido por trabajo/entreno y energía baja; no es un objetivo de cumplimiento. Preparación de comidas y dependencias activas no consumen esa bolsa. Se reserva margen al final del día para actividades personales/descanso. El motor no obliga a cocinar por lotes si no hay necesidad registrada.
- Colada por vivienda: lavado, espera referencial de 60 min, tender/secar, esperar al menos 24 h para comprobar, recoger y guardar; si no está seca, aplazar. No iniciar automáticamente otra carga con ciclo abierto ni cuando no hay hueco para atender el lavado. Las fases se generan tras registro real, no se inventa secado ni se contabiliza como completado en previsión.
- Trabajo pendiente de un día anterior no se convierte en cuota del día nuevo; conservar registro de fin de día, avances, tareas activas y traslado explícito. No se implementan integración con calendarios, identificación automática de desplazamientos/preparación de planes, señales de presencia física ni compensación laboral semanal.

## 0.3.4 — sueño y ocio (aprobado)
- D: aprender la hora habitual de acostarse y permitir hacerlo antes; tener en cuenta cansancio y hora de despertar únicamente si se configura. D: en modo noche ofrecer siempre Acostarme y convertirlo en la actividad principal cuando convenga, dejando aficiones opcionales; no hace falta agotar la agenda.
- B: sustituir ocio genérico automático por aficiones concretas. D: elegir por preferencias, variedad, energía, ubicación y hueco, sin deuda. D: no penalizar aplazar; omitir hoy no equivale a excluir y solo patrones repetidos de omisión en contexto horario y ubicación comparables reducen prioridad.
- Referencia crítica consultada: requisitos funcionales y reglas de negocio documentadas de Mi aventura diaria sobre lectura, ocio y disponibilidad. Se incorporan categorías recreativas genéricas, no historial, preferencias personales, datos ni código de esa aplicación.
- Implementación: nueve aficiones (lectura, música, series/películas, videojuegos, puzles, miniaturas, decoración, plantas como afición, museo/exposición). Materiales de puzles/miniaturas/decoración solo se presuponen en Valladolid; plantas recreativas en ambas viviendas, actividades portátiles también fuera. El registro manual sigue disponible. No se comprueba disponibilidad real de materiales, plataformas ni horarios de visitas.
- Parámetros orientativos: proponer dormir hasta 45 min antes del límite habitual (90 con energía baja o esfuerzo reciente alto), o antes si hora de despertar y tiempo en cama configurados lo requieren. Sin inventar hora de despertar ni duración de sueño objetivo. Aprendizaje por mediana de al menos tres registros válidos de acostarse, no rastrea sueño real. Acostarme registra hora y cierra día con protecciones existentes; no cerrar si hay actividad iniciada o compromiso futuro sin resolver.
- Ocio sin cuotas: hasta dos sugerencias ordinarias por jornada y como máximo una nueva tras el cuidado nocturno en la previsión; se puede elegir una alternativa concreta al acostarse. No se aumenta prioridad por antigüedad. Favorita explícita desde menú y variedad según realizaciones recientes, omisiones repetidas en contexto comparable. Las propuestas intactas caducan sin rechazo; las elecciones, avances, exclusiones y nombres editados se conservan. Se retiran solo las tres propuestas genéricas intactas (claves e historial siguen disponibles).

## 0.3.5 — preparar mañana (seis decisiones aprobadas)
1. A: planificación solo hoy y mañana; compromisos con fecha y horas fijas, sin calendario adicional.
2. D: acceso permanente a «Preparar mañana» e invitación opcional al acostarse si el contexto de mañana no está guardado; saltar no impide dormir.
3. D: ubicación, trabajo y entrenamiento obligatorios; despertar, compromisos y actividades adicionales opcionales. Se usa una hora habitual solo si la usuaria la configuró. Si no consta ninguna, la previsión muestra orden orientativo sin asignar hora de inicio.
4. D: resumen de contexto, compromisos, principales actividades, trabajo previsto y elementos sin hueco; planificación completa desplegable.
5. D: al abrir mañana reutilizar contexto, compromisos y decisiones, calcular desde reloj real; permitir cambios sin repetir las preguntas ya contestadas. Simular sobre copia sin escribir registros ni IDs reales.
6. D: preparativos concretos necesarios u opcionales, con tiempo suficiente antes de la recomendación de dormir y respetando compromisos. Generar solo una opción de ropa/material de entrenamiento si mañana se entrena en la misma vivienda; no suponer alimentos, viajes, equipaje ni material pendiente. Se pueden indicar preparativos concretos y su importancia manualmente. Si no caben, indicarlo, no retrasar el sueño ni trasladarlos como deuda. Los activos y decisiones siguen protegidos; se recuperan preparativos al reabrir el mismo día.

Parámetros técnicos: preparativos desde 17:00, ropa/material de entrenamiento sugerido de 5 min, sin duplicados. Compromisos pueden añadirse desde + Plan hoy/mañana, editarse o quitarse en el resumen. No fijar agenda flexible: una actividad adicional es una instancia explícita de duración editable, con horario calculado. Los horarios de mañana son una estimación; no presupone finalización de tareas de hoy. Si un compromiso precede la hora prevista de despertar se señala en el resumen.


## 0.3.6 — planificación sin deuda (cuatro decisiones aprobadas)
1. D: distinguir obligaciones reales y compromisos, mantenimiento doméstico, hábitos, objetivos personales, aficiones y aplazamientos explícitos. Al cerrar, cambiar de fecha o simular mañana, archivar propuestas automáticas intactas como reevaluación, sin contarlas como realizaciones ni rechazos. Conservar actividad iniciada, avances parciales, decisiones expresas, dependencias y compromisos; las comidas vencidas no se arrastran y el trabajo diario no genera cuota atrasada. Reconocer traslados automáticos de 0.3.5 sin modificar historial previo.
2. D: distribuir objetivos por importancia, frecuencia reciente real, energía y tiempo disponible, sin mínimos diarios. Permitir priorizar un objetivo desde el menú; no penalizar aplazamientos ni crear deuda por antigüedad.
3. D: reevaluar mantenimiento por necesidad, última realización, lugar, energía y tiempo. Contar estancias declaradas, no días naturales de ausencia; escalonar tareas al regresar, separar viviendas y mantener intactas fases de colada y elecciones expresas. Referencia crítica: reglas documentadas de Mi aventura diaria sobre frecuencia real, estancias, escalonamiento y colaboración ligera; sin copiar datos ni código.
4. D: Preparar mañana compacto, con prioridades y contexto, secciones desplegables no vacías, detalles sin repetir compromisos, actividades adicionales ni pendientes; mostrar pendientes reales sin hueco y conservar edición.

Parámetros iniciales de implementación: objetivos automáticos hasta 20/60/90 min según energía baja/normal/alta y hasta 25 % del margen tras compromisos, trabajo/entreno y reserva de 120 min; límites, no cuotas. Necesidad doméstica estimada mediante estancias declaradas desde última ejecución; propuesta inicial escalonada de forma estable según actividad. Primer día registrado de vuelta a vivienda conocida: límite ordinario de 45 min en Valladolid, 20 en Mataró, máximo una tarea periódica automática; elecciones explícitas y dependencias se preservan. Estos valores pueden ajustarse con uso real, no son medición de necesidad física. Rutinas de entrenamiento reservadas para 0.3.7.


## 0.3.7 — rutina matinal, deporte y comidas (ocho decisiones aprobadas)
1. D: rutina adaptativa al despertar, con orden lógico de aseo, alimentación, preparación y obligaciones antes de lo opcional.
2. C+D: fuerza preferentemente por la mañana, tras desayuno ligero; horario habitual por ubicación y hueco completo para la secuencia. Buscar alternativa compatible sin recortar entrenamiento ni invadir compromisos.
3. B: aseo básico antes de entrenar; ducha y arreglo después.
4. D: trayectos independientes, configurables por vivienda y dirección, con aprendizaje de registros reales.
5. D: pole dance solo si se indica de forma expresa, con preparación, trayectos, clase y cuidados correspondientes. No proponer cremas corporales como preparación.
6. D: cama, ventilación y recogida breve integrada si cabe, sin retrasar trabajo, entreno o compromisos.
7. D + A: adaptar preparación a necesidad real y mantener las cinco comidas (desayuno, media mañana, comida, merienda, cena). Desayuno ligero antes y completo después en entreno matinal; si no cabe o se traslada tarde, conservar desayuno normal y no duplicar uno ya realizado. Consultar conflictos de ingestas vigentes; no importar menús.
8. D: proteger rutina y obligaciones; permitir pausas y huecos libres, ocio y objetivos solo cuando tengan sentido en el contexto.

Referencia crítica: reglas funcionales documentadas de Mi aventura diaria sobre secuencia gimnasio, tiempos de traslado, alternativas, protección del desayuno y cinco tomas. Sin copiar código, recetas, datos ni modificarla. Parámetros técnicos iniciales: fuerza 90 min Valladolid/120 Mataró, ida y vuelta gimnasio 15/20 min respectivamente (referencias de esta conversación), pole 30/15 min respectivamente; configurable cada trayecto y mediana de tres registros válidos de la misma ubicación/dirección. Aprender hora de inicio de fuerza de tres registros temporizados; preferencia inicial 07:00, no cita fija. Fuera de las viviendas exigir trayectos configurados. Preparación de gimnasio 10 min, aseo 5 min, desayuno ligero 10 min, preparar desayuno 5 min si se indica. Caducidad de pasos automáticos, migración de pole intacto sin convertirlo en omisión. Alternativa tardía desde 15:30 si es viable y no perjudica trabajo estimado; no inventar compensación semanal. Los cuidados postentreno tardío son independientes. Una clase de pole por día con tipo explícito de compromiso. Preparación de comida/cena automática en casa salvo elección «ya preparada/fuera»; desayuno preparado solo cuando se indica. No es una prescripción nutricional, ni un motor de menús.

## 0.3.8 — recuperación selectiva del catálogo (once decisiones aprobadas)
1. D: separar formación profesional y aprendizaje personal. Formación profesional dentro de jornada compatible, autorización por ubicación, sin computarla como trabajo automáticamente; fuera de ella, compromiso explícito.
2. D: distinguir aseo básico integrado en las rutinas existentes, mantenimiento periódico y autocuidado por gusto; considerar ubicación, tiempo, recencia, entrenamiento y compromisos. Lavado de pelo, mascarilla, hidratación, exfoliación y tratamientos que requieren elección quedan disponibles en el registro sin duplicar la ducha. Mantenimiento de uñas, pies y cejas espaciado; no asumir tratamientos específicos en Mataró. Pole: ducha previa si no hubo una ducha ya, sin cremas antes, cinco minutos de margen y cambio/hidratación al volver.
3. D: detalle doméstico por habitación en Valladolid, mantenimiento ligero y colaboración en Mataró, sin tareas en otra ubicación. Conservar generales anteriores como claves compatibles; no proponer a la vez general y desglose; recencia de la general evita repetir sus componentes. Aspirar/barrer antes de fregar; conservar ciclo real de colada separado por casa, tender en Mataró. Plantas: única revisión según necesidad. No generar deuda por ausencia.
4. D: animales como categoría independiente, solo con responsabilidad confirmada por vivienda. Comida seca alrededor de 09:00, húmeda alrededor de 14:00 y 21:00, agua, areneros, revisión de textiles y existencias. No acumular ingestas vencidas ni asumir responsabilidad fuera.
5. D: aficiones habituales primero, ampliar con opciones exploratorias ocasionales, preferencias y exclusiones; materiales y ubicación compatibles, sin deuda. No proponer puzles, miniaturas y decoración en Mataró; fuera, exigir disponibilidad de dispositivo cuando procede.
6. C: aprendizaje genérico con contenido de libre elección (inglés, catalán, IA, programación, historia); sin temarios, ejercicios asignados ni unidades.
7. D: revisión financiera rápida diaria, presupuesto/gastos semanal y revisión mensual de ahorro, deuda y suscripciones; sin cuentas concretas ni módulo financiero.
8. D: agenda, prioridades y descansos siguen automatizados; conservar actividades personales útiles (objetivos, documentación, archivos/fotos, proyectos, regalos si existen), sin cuotas ni duplicar gestión ordinaria.
9. D: viaje solo por compromiso explícito (origen, destino, transporte, inicio y fin); solo preparativos seleccionados, posible víspera si cabe antes del descanso, y recogida de equipaje después. Sin inferir trayectos, necesidades, ubicación futura ni importar calendario. La preparación de vivienda/animales solo si existe contexto de vivienda.
10. D: duración orientativa por naturaleza, energía, hueco y aprendizaje existente; película, serie, videojuegos, puzles y miniaturas sin fraccionar automáticamente. No llenar todo el día de ocio.
11. D: conservar planificación de comidas y compra; revisión de existencias y acciones de compra/preparación por necesidad; lista y cocina adelantada disponibles como registros explícitos, no inventar cantidades, frecuencias de recetas o existencias. Recetario, despensa y lista automática quedan fuera.

Referencia crítica: catálogo y reglas funcionales vigentes de Mi aventura diaria, consultados selectivamente durante la auditoría anterior; definiciones propias, sin traslado de datos, código, credenciales ni modificación de la otra aplicación. Parámetros iniciales: franjas diurnas, intervalos orientativos, selección exploratoria limitada a una realizada por siete días; disponibilidad editable en Preferencias. Los intervalos no son obligaciones. La selección/equilibrio global y previsión de dependencias futuras sin confirmación se reservan para 0.3.9/0.3.10; las fases de colada solo aparecen al confirmar la anterior. Viajes limitados a hoy/mañana y mismo día de inicio/fin, como los demás compromisos. Las actividades de registro manual no generan propuestas por sí solas.


## 0.3.9 — planificación inteligente (nueve decisiones aprobadas)
1. D, con matiz: proponer actividades concretas a lo largo de toda la jornada; el descanso voluntario lo decide la usuaria. Mantener pausas laborales y sueño. «Descansar» inicia una pausa elegida (15 minutos de referencia, finalizable antes).
2. D+A: atender obligaciones reales y mantenimiento necesario con prioridad flexible, sin esperar a completar toda la casa; alternar esfuerzo y categorías y proteger sesiones de ocio continuas.
3. D: preferencias explícitas y aprendidas, última realización, utilidad y contexto; diversidad sin rotación arbitraria ni penalización excesiva de lectura u otras favoritas.
4. D: retirar los máximos de dos aficiones y minutos diarios de objetivos de versiones anteriores. Usar ventanas, huecos, energía, prioridades, carga reciente y variedad. La formación intensa se desaconseja con energía baja salvo prioridad explícita; no imponer cuotas.
5. D: anticipar dependencias viables. Usar nodos provisionales en memoria para fases futuras, reservar tender después del lavado (referencia de espera de 60 min), proteger ventanas/compromisos y recalcular al aplazar/cancelar/confirmar. La recogida requiere 24 h desde tender y se propone en fecha compatible. Las secuencias ya existentes de comida, viaje y entrenamiento se respetan. No crear registros ni tareas reales hasta confirmar la fase anterior; la vista previa de mañana no supone que se haya hecho hoy una fase pendiente.
6. D: duraciones según naturaleza y hueco. En sesiones flexibles automáticas, una sesión corta útil cuenta como sesión completa, sin deuda de minutos. Las actividades largas no divisibles, las explícitas y las duraciones aprendidas/editadas se protegen; lectura, música, juegos, puzles y miniaturas pueden ampliar su referencia cuando hay margen y energía, sin alterar el catálogo base.
7. D: «Otra propuesta · omitir hoy» conserva la diferencia entre omitir, aplazar y excluir. Reutilizar preferencias, historial y omisiones contextuales; no penalizar aplazamientos. 
8. D: incorporar progresivamente lo nuevo mediante menor prioridad inicial según estancias declaradas y realizaciones reales; mantenimiento sigue escalonado por necesidad, vivienda y energía. No inventar fechas ni convertir el catálogo en deuda.
9. D: propuestas concretas hasta hora recomendada de acostarse, especialmente ocio tranquilo por la noche. Respetar cuidado nocturno, comidas, compromisos y sueño; ofrecer acostarse antes. Lectura y música pueden volver a proponerse tras una sesión real o prevista y un intervalo orientativo de 90 min, sin repetición por omisión ni obligación diaria.

Parámetros técnicos: los nodos de previsión tienen identificadores no persistentes y etiquetas «provisional», no son accionables antes de su fase real. Los márgenes laborales se calculan con compromisos y pausas, se avisa si no cabe toda la duración prevista. No imponer ocio incompatible ni llenar huecos menores que una duración útil. El equilibrio es heurístico, no optimización exhaustiva. La planificación sigue limitada a hoy/mañana y sin inferir tareas de viaje, existencias o ubicación. Se mantienen los límites domésticos de seguridad y carga por vivienda de versiones anteriores.

## 0.3.10 — rutinas personales (doce decisiones aprobadas)
1. D: base estable de mañana y noche, flexible y reducida cuando haga falta; no deuda de hábitos.
2. D: con gimnasio, aseo básico, café, desayuno ligero, responsabilidades urgentes y preparación antes; ducha, desayuno completo y cuidado tras volver. Sin gimnasio, rutina matinal completa según tiempo.
3. D: café independiente, preparación y disfrute; duración adaptativa, posibilidad de acompañarlo de música, lectura o agenda sin imponer contenido.
4. D: cuidados diferenciados de mañana y noche con los productos elegidos; no inventar tratamientos ni necesidades.
5. D: pequeñas acciones domésticas integradas en la rutina, limpieza general por separado. Cerrar ventanas solo después de ventilar.
6. D: cierre adaptado a la recomendación de dormir, reducible y adelantable voluntariamente; después, aficiones tranquilas o acostarse.
7. D: cuidados periódicos cortos dentro del bloque si toca y cabe; actividades largas ya existentes independientes, sin sobrecarga.
8. A: por la noche revisar la agenda de mañana; no inventar otros preparativos. Los preparativos expresos y las reglas generales previamente aprobadas se conservan.
9. D: base personal en cualquier lugar; pasos de vivienda y animales solo por ubicación y responsabilidad declarada.
10. D: bloques desplegables, seguimiento individual, empezar/terminar, hecho, omitir, aplazar; aprender de duraciones reales. Sin dar por hechos los pasos por una previsión.
11. D: catálogo inicial de pasos seleccionado explícitamente; frecuencia configurable por ubicación, reaprovechar claves/historial y aprendizaje existente.
12. D: tras el autocuidado nocturno preferir lectura y ofrecer otras aficiones tranquilas compatibles; acostarse disponible sin deuda de ocio.

Selección exacta (55 pasos; el cierre de ventanas es una dependencia adicional):
- Despertar (13): Ir al baño, Beber un vaso de agua, Abrir persianas, Ventilar la habitación, Lavarse la cara, Cepillarse los dientes, Cepillarse el pelo, Hacer la cama, Preparar café, Disfrutar del café, Revisar la agenda, Atender a los animales, Revisar mensajes y notificaciones.
- Cuidado matinal (16): Ducharse, Aplicar desodorante, Aplicar crema hidratante facial, Aplicar protector solar, Aplicar bálsamo labial, Peinarse, Elegir conjunto de ropa, Vestirse, Maquillarse, Ponerse perfume, Aplicar sérum facial, Aplicar contorno de ojos, Aplicar crema corporal, Aplicar productos capilares, Elegir joyas y accesorios, Cuidar piercings.
- Cierre (11): Bajar persianas, Preparar el dormitorio, Atender a los animales, Revisar la agenda de mañana, Revisar mensajes pendientes, Revisar cuentas y movimientos bancarios, Reducir la iluminación, Ponerse el pijama, Ir al baño, Activar el modo no molestar del móvil, Preparar un vaso de agua para la noche.
- Cuidado nocturno (15): Desmaquillarse, Limpiar el rostro, Aplicar sérum facial, Aplicar contorno de ojos, Aplicar crema hidratante facial, Aplicar bálsamo labial, Cepillarse los dientes, Cepillarse y desenredarse el pelo, Aplicar crema corporal, Aplicar crema de manos, Aplicar crema de pies, Cuidar piercings, Ducharse si es necesario, Retirar joyas y accesorios, Recogerse el pelo para dormir.
- Excluidos de las rutinas: recoger objetos fuera de su sitio (5 min), registrar gastos del día, hilo dental/cepillos interdentales, productos capilares nocturnos, aceite de cutículas. Las acciones independientes preexistentes y su historial no se borran.

Parámetros iniciales técnicos: duraciones orientativas por paso, mediana tras tres mediciones comparables en la ubicación; frecuencia diaria para base, opcional/según necesidad para productos y cuidados variables, modificable en Preferencias. Maquillaje y accesorios registrados activan su retirada; crema corporal no antes de pole. El aplazamiento individual de referencia es 15 min, solo del día; los avances registrados se conservan, no se convierten en deuda. El bloque resuelto tiene registro técnico sin imputar duración o completar todos los pasos. Se mantienen los identificadores antiguos de ducha, cama, ventilación, animales y revisión financiera. La previsión no muta estado.

## 0.3.11 — orden natural de la mañana
- Confirmado: al despertar abrir persianas, abrir ventanas e ir al baño. A partir de ahí el planificador optimiza la secuencia: agua, higiene básica, café (preparar), animales si corresponde, cierre de ventanas, cama, disfrute del café, agenda y mensajes. No obliga a consultar el móvil al despertar.
- Con gimnasio: desayuno ligero, dientes, preparación, entreno, ducha, desayuno completo y cuidado. Sin gimnasio: desayuno, dientes, ducha y cuidado; adaptar a disponibilidad, compromisos, trabajo, pole y ubicación.
- Ventilar es abrir ventanas (1 min orientativo); la espera de 5 min transcurre en paralelo y el cierre exige apertura real. Evitar abrir si no hay hueco para cerrar antes del siguiente compromiso reservado. Priorizar hábitos breves, incluso con energía baja; no inventar obligaciones de animales o vivienda.
- Fases no persistentes de los mismos 55 pasos, sin nuevas actividades; conservar IDs e historial. Aprender orden de pasos intercambiables dentro de la misma fase y ubicación tras tres días registrados, sin cambiar dependencias ni el inicio confirmado. Mantener el café independiente; agenda/mensajes pueden registrarse como hechos si se realizan durante él.
- El botón de mañana no presentaba un defecto confirmado: la incidencia se debía a falta de conexión; no se modifica su funcionalidad.

## 0.3.12 — corrección de interfaz
El paso de rutina actual debe ser accionable en la tarjeta principal (empezar, marcar como hecho, aplazar u omitir individualmente); abrir la rutina completa es opcional, nunca necesario para registrar el paso. La duración mostrada corresponde al paso y no al bloque. No se modifica la planificación.

## 0.3.13 — baño antes del café
- Persianas, apertura de ventanas si es viable y baño son el orden de referencia al despertar. La visita al baño tiene fase propia de dos minutos iniciales (duración adaptable), independiente del resto del aseo; el orden aprendido de agua, cara y pelo no modifica esa prioridad.
- Mientras el baño aplicable siga pendiente o aplazado, el planificador no propone preparar/disfrutar café ni adelanta el resto del aseo. Una omisión o configuración explícita se respeta; los registros retrospectivos fieles a lo realizado no se bloquean. La previsión reconoce la finalización provisional de ese paso sin guardar historial ficticio.
- En la rutina y menú de la tarjeta se permite empezar el baño voluntariamente, incluso antes de las persianas, sin marcar otros pasos como hechos. No se solapa con una actividad en curso, compromiso fijo ni descanso.

## 0.3.14 — sincronización entre dispositivos
- Aprobado: proyecto Supabase independiente gratuito, sin modificar Mi aventura diaria; identificación segura una vez por dispositivo, sincronizar estado completo incluido temporizador, historial, aprendizaje, preferencias y planificación; preservar funcionamiento local, datos y copias.
- Decisión técnica: correo y contraseña, RLS por propietario, revisión optimista, sincronización tras cambios y al recuperar foco/conexión, revisión periódica mientras la página está abierta. Con divergencia real se solicita elegir versión y se guardan ambas copias; no se fusionan automáticamente identificadores numéricos independientes ni se aplica una elección obsoleta.
- Agrupar cambios aprobados compatibles en una publicación, compartir diagnóstico y pruebas, sin sumar alcance.

## 0.3.15 — auditoría y sincronización sin conflictos artificiales
- Un dispositivo recién configurado, sin registros, actividad iniciada ni decisiones independientes, adopta automáticamente la versión compartida cuando sus contextos explícitos coinciden; se conserva copia local. Si hay avances, preferencias, contextos distintos, compromisos o datos no reconocidos, no se descartan ni fusionan automáticamente.
- Las recalculaciones automáticas comprobadas reproduciendo el motor sobre el estado común no constituyen una edición concurrente de la usuaria. Los conflictos entre acciones reales conservan ambas versiones y requieren elección explícita.
- Consultar el estado compartido antes de generar la jornada al recuperar una sesión; indicador visible y conexión desde el cuadro de inicio. Revisar cada 5 segundos mientras está abierta, recuperar foco/visibilidad/conexión, renovar sesión ante 401, no sustituir una edición de formulario abierta, ni ejecutar controles obsoletos.


## 0.4.0 — estabilización integral aprobada
- Conservar catálogo, 55 pasos, dependencias, prioridades, datos, aprendizaje, diseño, plan gratuito y proyecto independiente. Validación funcional real antes de publicar; no añadir pausa ni otras prestaciones no aprobadas.
- Los cambios simultáneos compatibles deben combinarse sin pérdida ni duplicidad; no resolver automáticamente decisiones incompatibles. Mantener copias, protección de identidades y temporizadores, y una migración reversible. Los registros sin cronómetro no deben inventar minutos reales de trabajo.
- Implementación: fusión conservadora de estados con ancestro conocido, recibo de escritura atómico con revisión CAS y copia local del envío pendiente. Incluye remapeo de nuevas identidades y protección de formularios obsoletos. No equivale todavía a un diario completo de operaciones individuales; conflictos complejos siguen requiriendo elegir una versión y conservar ambas copias. Se han comprobado las acciones críticas en navegador real y la reversión local 0.4.0 → 0.3.15 → 0.4.0. No se ha certificado la convivencia online simultánea de distintas versiones.
- 26/12: elegir la ropa y llevarla al baño antes de ducharse, incluido el regreso del gimnasio. Mantener el ID am-outfit y los 55 pasos; no duplicar el historial. Aprovechar huecos de rutina con pasos completos, sin acortar artificialmente sus duraciones.
- Corrección de ducha marcada por error: en el historial del día, permitir deshacer un registro hecho sin cronómetro, conservando copia previa y recalculando el plan; no tocar otras realizaciones ni modificar datos de la cuenta directamente.

## 0.4.1 — corrección general del historial
- Sustituye la restricción de ducha de 0.4.0: cualquier realización real, incluso anterior a la actualización, puede corregirse desde su fila del historial, con fecha/hora y acceso a registros anteriores. El resumen técnico de rutina no es una realización individual.
- Preservar cronómetros ajenos, avances, preferencias y registros reales; invalidar resúmenes derivados y reevaluar catálogo/dependencias. No reabrir días ni crear deuda pasada; descontar trabajo falsamente registrado. Restaurar planes de hoy únicamente con atributos originales suficientes y sin conflicto; no inventar duración prevista a partir de duración medida. Copia local previa; fusión conservadora de correcciones y cambios compatibles, conflicto explícito cuando no es seguro.

## 0.4.2 — interfaz y divergencias
- Compromisos, pendientes reales, posibles actividades e historial como desplegables independientes. Horas estimadas señaladas, propuestas no convertidas en obligaciones; conservar reglas de planificación y controles. Mensajes breves.
- Diagnóstico de 0.4.1: el aviso de revisión podía dispararse al combinar cualquier corrección y nuevo registro concurrente; admitir únicamente efectos independientes conocidos (higiene básica, familia ducha, aficiones sin dependencias y planes manuales identificados sin dependencias). Mantener conflictos genuinos y copias, mostrar motivo y diferencias. Sin inspeccionar datos personales ni modificar Supabase.

- Recuperación de sincronización aprobada: comprobar la revisión sin descargar todo el historial cuando el estado local coincide con la base; descargar cambios y renderizar el estado confirmado, incluso si la persistencia ya coincide. Invalidar la comprobación al perder visibilidad/conexión y al regresar por foco o pageshow. Mantener CAS, copias, conflictos, cuenta y esquema independientes. No trasladar datos ni código de Mi aventura diaria. Una pestaña con la versión anterior debe recargarse una vez.

## 0.5.0 — arquitectura funcional aprobada (24 decisiones)
1. Reboot: asistente diario como núcleo de un sistema integral de organización y crecimiento personal. Complejidad interna, interfaz sencilla.
2. Entrenamiento: reservar tiempo, desplazamientos, actividades relacionadas, asistencia/duración y constancia/frecuencia; sin ejercicios, series, pesos ni sección propia.
3. Alimentación: horarios actuales; a largo plazo menús, despensa, compra, registro y seguimiento nutricional. No desarrollar el módulo ahora.
4. Hogar: limpieza, orden, mantenimiento, rutinas por estancia, frecuencias adaptativas e historial separado por vivienda. Sin inventario, decoración ni reformas.
5. Trabajo: horario, descansos y compatibilidad personal; sin módulo de cómputo, proyectos ni tareas profesionales. Mantener registros existentes y las duraciones internas necesarias para planificar la jornada.
6. Economía: módulo propio futuro, panel, gráficas y gestión por definir; conectado al asistente.
7. Bienestar: módulo propio futuro, higiene, hábitos, sueño, energía, ánimo y ciclo menstrual; adaptación diaria. No desarrollar registros nuevos ahora.
8. Aprendizaje: reservar tiempo para estudiar, sin cursos, contenidos, progreso ni módulo propio.
9. Ocio: propuestas según contexto, preferencias y tiempo; sin módulo propio.
10. Objetivos: módulo propio futuro, metas anuales/mensuales/semanales, acciones, progreso y revisión; integración con prioridades.
11. Agenda: solo Hoy y preparación de mañana; sin calendario independiente.
12. Historial y estadísticas: módulo propio, historial corregible actual y, después, resúmenes y gráficas generales. Sin inventar indicadores ahora.
13. Catálogo gestionado por Reboot; aceptar, aplazar, modificar o rechazar. Sin gestor de reglas/actividades avanzado; conservar preferencias existentes.
14. Dos accesos persistentes: Hoy y Mi espacio. Incorporar módulos conforme estén disponibles.
15. Hoy: actividad actual, dos siguientes y acceso a planificación completa.
16. Durante actividad: conservar las dos siguientes visibles y cronómetro; sin modo concentración separado.
17. Acciones prioritarias Empezar, Hecho y Aplazar; las restantes en tres puntos. No aplazar compromisos fijos; Terminar y opciones de avance/cancelación cuando corresponda.
18. Botón + unifica compromiso, tarea pendiente, actividad realizada y desplazamiento; los futuros módulos tendrán sus registros propios.
19. Rutinas automáticas paso a paso, sin botones independientes; registro anticipado mediante +. Mantener posibilidad de resolver pasos y frecuencias existentes desde su contexto/ajustes.
20. Preparar mañana y cerrar día: propuesta nocturna opcional y acceso manual por menú Hoy. No cerrar ni inventar contexto automáticamente.
21. Avisos en Hoy solo si requieren intervención o afectan al funcionamiento; estado rutinario de sincronización en Cuenta. Nunca ocultar conflicto real.
22. Formulario inicial breve, editable durante el día. Si mañana ya estaba preparado se conserva el contexto aprobado sin repetirlo.
23. Tres datos obligatorios (ubicación, trabajo, entrenamiento). Sueño, energía y ánimo opcionales en futuro Bienestar; mantener preferencias actuales sin preguntas añadidas.
24. Mi espacio: accesos sencillos, no indicadores ni tarjetas de módulos inexistentes. Ahora Historial, Ajustes y Cuenta; módulos futuros por separado.

### Sincronización 0.5.0
El síntoma de dos versiones con 62/64 registros sin ancestro es consistente con la pérdida/ausencia de metadatos de enlace; no se ha consultado la cuenta personal ni se puede deducir si una realización ausente fue eliminada deliberadamente. Recuperar de una copia de **base confirmada**, ligada a cuenta/dispositivo, si existe. Sin base demostrable comparar cada versión, explicar diferencias sin calificarlas como altas/bajas y conservar ambas copias. No combinar por recuentos, prefijos de historial ni fechas. Un almacenamiento local vacío no puede borrar progreso compartido. Resolución explícita conserva CAS y las dos versiones. No cambiar esquema ni infraestructura.

## 0.6.0 — Objetivos (O1–O23)
1. O1: tipos con métricas propias (cantidad acumulada, valor, hito, recuento y tiempo). Definición, propuesta de acciones y ajustes en ChatGPT, no IA en Reboot.
2. O2: clasificación por área de vida a partir de acciones, corregible.
3. O3: periodos semanales, mensuales, anuales o únicos, independientes o vinculados por objetivo superior; acciones y metas intermedias validadas en ChatGPT.
4. O4: objetivos definidos en ChatGPT; no asistente ni creación libre dentro de Reboot.
5. O5: progreso automático solo por fuentes registradas fiables, manual en los demás casos; ambos corregibles. Leer puede influir en el plan, pero no equivale a acabar un libro. No inventar duraciones.
6. O6: prioridad determinista limitada por importancia, avance, fecha, alternancia y viabilidad; el motor mantiene las restricciones, obligaciones, sueño y tiempo personal.
7. O7: reinicio de periodos recurrentes sin deuda ni penalización.
8. O8: panel de objetivos visual, con progreso, filtros, gráficas de periodo y detalle. La pregunta anterior sobre vinculación de actividades fue descartada; no se transforma en otra aprobación.
9. O9: Hoy no muestra indicadores de objetivos; solo cambios de prioridad y propuestas naturales de actualización.
10. O10: pendiente, activo, pausado, conseguido, abandonado y no conseguido.
11. O11: edición conserva progreso e historial de cambios.
12. O12: incorporación directa por ChatGPT, mediante buzón privado por cuenta, sin copiar datos a mano ni guardar propósitos en GitHub. Lotes aditivos e idempotentes, sin sobreescribir IDs existentes; identificador de cuenta compartido voluntariamente en la conversación privada.
13. O13: revisión funcional bajo demanda en ChatGPT, no revisiones IA automáticas.
14. O14: progreso actual e histórico por periodo, sin utilizar incumplimientos como penalización.
15. O15: registro manual de cantidad y fecha automática; sin título ni nota, con corrección o anulación.
16. O16: seguir registrando al alcanzar objetivo, superar 100%, sin elevar automáticamente la meta.
17. O17: pausar retira prioridad y mantiene la fecha límite editable.
18. O18: adaptar a tiempo disponible; no avisos de falta de tiempo ni acumulación de deuda.
19. O19: recordatorios de actualización de objetivos manuales como propuestas opcionales; registrar solo con cantidad explícita.
20. O20: cadencia definida por objetivo al incorporarlo, ajustable, sin deuda ni recordatorios de objetivos concluidos, pausados o abandonados.
21. O21: resumen de activos, conseguidos y pausados; filtros por periodo, área y estado.
22. O22: detalle adaptado a métrica, evolución, acciones, registros y cambios; sin porcentaje artificial para hitos o valores descendentes.
23. O23: objetivo recurrente conseguido deja de aportar prioridad hasta el nuevo periodo; no impide hábitos ordinarios.

Los datos de objetivos son un campo opcional del esquema 1, con registros/correcciones/cambios por identificador estable y lotes recibidos. La previsión nunca escribe. El buzón RLS solo permite lectura propia autenticada, sin escritura de cliente; el asistente autorizado agrega un lote de objetivos aprobados al identificador facilitado, no consulta ni modifica la instantánea personal. El CAS existente registra el lote tras una base confirmada. La reversión de frontend conserva el campo y el buzón; no borrar el buzón al volver temporalmente de versión.

### 0.6.1 — compatibilidad del catálogo de objetivos
- Día como periodo propio; las metas sin cifra y criterios cualitativos no tienen porcentaje artificial. Los hitos agrupados derivan de sus hijos, sin duplicar registros. El saldo mensual se registra una sola vez por mes y admite corrección.
- Mantenimiento semanal: solo tareas correspondientes a la vivienda declarada y su necesidad real, sin multiplicar pendientes ni acumular deuda.
- Caminadora y formación laboral: inicio voluntario dentro de trabajo activo, relojes concurrentes persistentes y cierre conjunto; no cuentan como trabajo adicional ni desplazan pausas. Ventanas laborales privadas configurables.
- Las métricas se vinculan a realizaciones reales; las manuales no se infieren de actividades relacionadas. Los datos personales se entregan exclusivamente por el buzón privado, con IDs estables.

### 0.6.2 — inicio voluntario y previsión dinámica
- La previsión es orientativa. Durante tiempo libre se puede adelantar la siguiente actividad viable o elegir otra; también se puede cambiar de propuesta sin iniciar dos cronómetros. Un aplazamiento voluntario se puede revocar al iniciar la tarea elegida, sin alterar las demás.
- Validar desde el reloj real, sin ocupar compromisos, saltar dependencias, modificar fechas futuras ni crear registros ficticios. Mantener las ventanas operativas y secuencias reales; recalcular tras cada acción.

## 0.6.3 — inteligencia del planificador (aprobado)
- Gimnasio preferente por la mañana, con aseo básico antes, ducha y arreglo después; mantener trabajo, comida, desplazamientos y compromisos.
- Agrupar rutinas faciales matinal/nocturna con pasos ordenados, frecuencias existentes y acciones individuales; conservar lo realizado si se interrumpe. Alternar actividades relacionadas y variedad, sin agrupación por estancia interior.
- Prioridades adaptativas por objetivos, preferencias e historial real, sin deuda de hábitos ni gestión de energía. Aprovechar huecos con actividades divisibles útiles; proteger descanso y obligaciones.
- Dependencias estrictas solo si son necesarias (p. ej. lavado antes de tender); franjas de preferencia flexibles, restricciones reales intactas. Aprender automáticamente duraciones de registros comparables, conservar duración fija y corrección manual.
- Combinación opcional con cronómetro y progreso independientes: trabajo con caminadora/formación, audio con tareas domésticas, lectura/idiomas/audio en transporte de pasajeros compatible. No se asigna automáticamente ni duplica el tiempo de la actividad principal.
- Mostrar Elegir actividad durante tiempo libre y propuesta alternativa cuando haya opciones viables. Sin servicios externos adicionales ni migraciones destructivas.

### 0.6.4 — estabilidad
- Proteger huecos de comida principal/preparación frente a reservas flexibles de gimnasio; avisar si no encajan. Mantener la resolución expresa de conflictos entre comidas.
- Validar todo inicio con el reloj actual, compromisos y preparación/salida real, también Descansar. Si no cabe una pausa, no iniciar el cronómetro. El objetivo de sueño es una recomendación: advertir de la elección voluntaria que lo supera, no prohibirla por ese motivo.
- Pasos de facial independientes incluso en la previsión; conservar frecuencia, orden de los pendientes, aplazamiento y registro. Cronómetros simultáneos: aviso al superar el tiempo principal previsto, sin recortar el tiempo real.
- Indexación temporal por cálculo, refresco visual por minuto/límite o cambio real, foco estable, acciones antes del detalle facial y contraste AA del botón principal. Sin prestaciones nuevas ni cambio de esquema.

### 0.7.0 — alimentación y compra
- Recetario privado importado, con alternativas y cantidades de origen; fuerza activa tipo entrenamiento, resto no. Previsión hasta 7 días, contexto real prioritario, semana habitual editable, excepciones y corte por viaje/cambio de vivienda. Repetir y aprovechar antes que variedad; conservar platos previstos aunque falten ingredientes, añadir necesidades o pedir comprobación.
- Inventario progresivo por vivienda (desconocido / disponible / agotado), lotes y almacenamiento, ajustes/revisión automática orientativa según fecha y apertura. No fechas de caducidad manuales ni afirmaciones de seguridad. Lista por vivienda, cualquier producto, catálogo, recientes, favoritos y personalizados, reposición por mínimos y frecuencia estimada o manual.
- Cesta de un toque reversible, editar cantidad comprada; sin precios, tickets o comensales. Cocinar descuenta ingredientes, comer preparado no vuelve a descontar; registrar y corregir consumo real sin calcular calorías ni penalizar comidas distintas. Comida libre flexible viernes/sábado y otras comidas fuera opcionales.
- Preparación anticipada y descongelación como propuestas, nunca inventar tiempos fijos ni forzar. Alimentación y Compra en Mi espacio, receta accesible desde Hoy. Uso offline tras primera carga, sincronización JSON 1 sin cambiar protocolo.

- 0.7.1: pasar a mañana una fase de inicio del gimnasio o cancelar fuerza hoy cambia el contexto de entrenamiento y las comidas pendientes; conserva registros y preparaciones, permite volver a activar el entrenamiento con Editar día. Un aplazamiento dentro del mismo día no cambia el menú.

- 0.7.2: conservar procedencia de cambios de menú y domicilio en una preparación; no inferir decisiones históricas ambiguas. Corrección de preparación solo si ninguna comida la ha consumido; correcciones de registros enlazados se aplican a ambas vistas. Los recuentos confirmados prevalecen sobre consumos anteriores. Las ediciones de compra posteriores no se sobrescriben al deshacer compras antiguas. No se amplía el alcance funcional.

## Casa 0.8.0
- Catálogo fijo revisado por estancia y domicilio, no editable en la app; Valladolid incluye fuegos y alfombra de cocina; Mataró colaborativo, sin mantenimiento profundo. Fuera no se propone casa.
- Valoración opcional bien/regular/mal al configurar, desde Hoy o después de bloque doméstico; se conserva última fecha por estancia. Verde vencido sigue siendo candidato con prioridad menor; necesidades básicas protegidas; no deuda por ausencias.
- Frecuencia de uso por visitas, mantenimiento por calendario; fase determinista al incorporar tareas, sin inventar historial. Prioridad doméstica adaptativa con presupuesto existente, preferencia matinal y agrupación por afinidad; conservar ocio y descanso. Registro individual, no cierre de grupo.
- Hecho, Hecho en parte, Aplazar, No volver a proponer; sin No es necesario. Parcial conserva progreso y no reinicia frecuencia; no inventar minutos. Dependencias de orden, aspirado/fregado, textiles, colada y cortinas; conservar historial, exclusiones y aplazamientos previos.

## 0.9.0 — Rediseño aprobado (1–13)
1. Interfaz móvil compacta con información secundaria a demanda.
2. Cabecera con reloj junto a marca, fecha y ubicación abreviadas, controles accesibles de trabajo, entreno, casa y contexto; + y menú conservados.
3. Acciones Empezar, Hecho y Aplazar cuando proceda; Elegir otra actividad visible y resto en menú. No se crean acciones incompatibles con el tipo.
4. Cronómetro circular con tiempo digital, finalización explícita y acciones de avance/cancelación visibles si aplican; tiempo adicional y simultaneidad independientes.
5. Dos siguientes con icono, hora y duración; acceso Ver todo.
6. Plan por mañana, tarde y noche, desplegable; horas fijas distinguidas de estimaciones.
7. Plan/Pendientes/Realizado: pendientes reales sin duplicar plan, realizados reales de hoy, gestión de compromisos y acceso al historial íntegro.
8. Hoy/Mi espacio como únicas entradas principales.
9. Mi espacio agrupa módulos reales, reutilizando diálogos existentes de casa y rutinas y la compra con inventario.
10. Estadísticas de registros reales y estado disponible; sin cálculos inventados.
11. Iconos de categoría con texto y colores complementarios.
12. Paleta #101820, #20323C, #00B5B5, #72E4DB y #FF766B; texto oscuro en acción teal para contraste.
13. Solo modo oscuro.
- 14–15 descartadas: conservar las confirmaciones y acciones existentes; no añadir confirmación al completar.
- Motor, esquema JSON 1, historial, catálogo y sincronización sin cambios funcionales.

## 0.9.1 — Bloque L (auditoría crítica aprobada)
- Cinco decisiones D: auditoría selectiva de riesgo, incluso de reglas previas; autónoma para errores/mejoras menores compatibles; equilibrio contextual; código, jornadas sintéticas y controles reales; una publicación agrupada, salvo urgencia. Cambios funcionales importantes requieren aprobación.
- Mantener siguientes tramos de trabajo visibles aunque compartan ID con el cronómetro activo. No avisar de comidas cuya ventana ya expiró; sí de comidas aún viables sin hueco, salvo conflicto específico que requiera decisión. Los objetivos recurrentes especiales reinician el estado de conseguido explícito igual que los demás; la prioridad usa caché limitada a cada previsión.
- Estas tres decisiones pendientes se resolvieron en 0.10.0. No cambiar cuotas, navegación, energía, confirmaciones, datos ni protocolo.

## 0.10.0 — Equilibrio contextual (D,D,A,A aprobadas)
- D: la prioridad de objetivos semanales usa el progreso real del periodo vigente (incluido simultáneo registrado), con peso acotado y alternancia ya existentes. No sumar objetivos solapados, deuda, cuotas, alertas de incumplimiento ni planificador semanal independiente.
- D: fuerza explícita mediante contexto, sesión completa y preferencia matinal. Comprobar la previsión real de trabajo, comidas principales/preparación y descanso; si la reserva desplaza algo viable, probar la secuencia de tarde existente o conservar el día sin reservar fuerza. Respetar compromisos, ventana de fuerza y sueño recomendado en propuestas automáticas. Si no encaja, revisar el día o pasar a mañana por decisión expresa, sin reducir duración ni mover avances iniciados por este atajo. Comidas intermedias conservan su resolución expresa previa; pole sigue siendo explícito.
- A: no incorporar edición de avances parciales; preservar historial y sincronización.
- A: las decisiones expresas del día (p. ej. entrenar) prevalecen sobre el equilibrio de objetivos, no sobre compromisos, necesidades básicas ni tiempo laboral viable. La previsión sigue siendo orientativa y la elección voluntaria existente se conserva.

## 0.11.0 — Diez áreas y actividades aprobadas
- Conservar los propósitos y las métricas existentes, sin crear metas ni hitos. Salud/deporte: decisiones explícitas de entrenamiento, sin deuda; caminadora durante trabajo y paseo preferente en días libres, referencia de pasos manual sin estimaciones. Lectura, alimentación, autocuidado, relaciones, economía, experiencias y actividades existentes conservan reglas. Formación profesional dentro de jornada compatible, no desplazar trabajo viable.
- Inglés: leer en inglés, preparar y repasar clase de Preply, ver serie/vídeo en inglés. La clase se introduce manualmente como compromiso fijo; cuenta solo tiempo real. Variantes atribuidas exclusivamente al propósito de inglés, no a lectura ni ocio. Preparación automática antes de una clase del día y repaso después de confirmarla, sin fabricar clases. Conservar actividad genérica e historial previos; no proponer genérica junto a variantes salvo elección expresa.
- Aprendizaje personal: única incorporación, ver un documental. Ocio aprobado: serie, película, videojuegos, música, descubrir sitios nuevos y manualidades (ya existentes, sin duplicados). Hogar: preferencia mañana/primera tarde, flexible ante necesidades reales y dependencias. Duraciones B+C: estimaciones adaptadas al contexto y registros, fragmentación solo si la actividad lo permite.
- No se cambia diseño, sincronización, fuentes privadas, esquema ni reglas de precedencia de 0.10.0.

## 0.11.1 — Correcciones de uso real
- Reunión de trabajo es un tipo explícito de compromiso fijo (sin inferir por nombre); cuenta dentro del tiempo laboral previsto, no como carga adicional. Solo minutos confirmados o cronometrados cuentan como realizados; editar/quitar/revertir recalcula y conserva datos. No convertir citas personales ni contactos en reuniones.
- Despertar explícito anterior a las 06:00 adelanta rutinas silenciosas, no horarios comerciales, franjas de trabajo, tareas ruidosas ni duración/ventana de entrenamiento. La reserva sigue respetando 0.10.0; si no cabe, explicarlo también en el resumen de mañana.

## 0.11.2 — Hora de acceso a fuerza
- Confirmada la referencia de apertura de Valladolid a las 06:30. Mantener 07:00 en las demás ubicaciones. Una única ventana para reserva e inicio; el desayuno ligero y los trayectos preceden a fuerza, la sesión completa sigue condicionada por las demás reglas de 0.10.0 y 0.11.1. No adelantar otras franjas.

### Entrenamiento prioritario diario (0.11.3)
- Tres opciones expresas: no entrenar, entrenar si encaja (legado), entrenamiento prioritario. El contexto conserva train booleano y admite trainPriority=true solo cuando train=true. No requiere migración ni cambia días anteriores.
- La reserva completa incluye preparación, ida, fuerza, vuelta, desayuno cuando procede y cuidados; puede desplazar actividades flexibles y aceptar déficit laboral visible, nunca reducir automáticamente el objetivo. Conserva ventanas, citas, comidas viables y recuperación; si no cabe, queda pendiente sin acortar ni trasladar. Los cambios manuales de objetivo mantienen la regla previa.
- Un único motor de previsión y ejecución, sin cuotas ni deuda artificial ni cambios en propósitos.

### Adelanto voluntario desde planificación (0.11.4)
- Mostrar «Adelantar a ahora» en filas futuras y pendientes que admitan inicio real; iniciar el cronómetro existente y volver a Hoy. En el selector incluir «Elegir actividad pendiente de hoy» y distinguir las no adelantables.
- Revalidar desde la hora real y con el estado vigente; no adelantar compromisos, previsiones ficticias, mañana, dependencias pendientes ni durante otro cronómetro. Antes de cambiar el orden, comparar la previsión con y sin inicio: no perder comidas/preparaciones, cadenas de dependencias, entreno viable, descansos expresos ni trabajo viable. Si no encaja, explicar el conflicto sin modificar datos. Las pausas laborales mantienen sus reglas; la recomendación de sueño sigue siendo orientativa.

### Desayuno ligero y desayuno completo (0.11.5)
- El desayuno ligero se puede adelantar voluntariamente si forma parte de una secuencia matinal viable, dentro de su franja aplicable y sin perjudicar actividades protegidas. Su cronómetro activo cuenta solo como previsión de ese paso; no traslada el desayuno completo antes de fuerza ni registra una realización ficticia.
- Preparar el desayuno completo, si corresponde, junto al desayuno posterior a regreso y ducha. Conservar alternativa de desayuno normal si la sesión matinal no encaja. Mantener duración estimada/mediana real ya existente; no imponer una nueva duración ni cambiar las preferencias.

## Adelanto general (0.11.6)
La hora estimada y la categoría no son bloqueos por sí mismas: cualquier pendiente de hoy debe admitir adelanto viable. No se saltan compromisos, franjas reales, recursos, esperas, comidas ni dependencias. Se puede separar el cuidado flexible de la cadena sin recortar entrenamiento, traslados o desayuno; el selector explica cada bloqueo.

Aplazar una propuesta discrecional sin intervalo explícito retrasa su nueva propuesta al menos 60 minutos y favorece alternativas. No registra rechazo ni realización; sigue siendo adelantable manualmente. El descanso no rellena por defecto el hueco, salvo recuperación necesaria.

## Adelanto visible y preferencias reversibles (0.11.7)
Toda fila flexible de hoy mantiene su acción de adelantar: si no es viable se explica el motivo y se ofrece el requisito disponible. El horario laboral automático es una preferencia, no una prohibición manual; los horarios explícitos y las pausas sí son límites. Un déficit laboral adicional exige decisión expresa sin alterar el objetivo.


## Control de la planificación por la usuaria (0.12.0)
Estas 14 decisiones prevalecen sobre restricciones anteriores de horario, recuperación, orden y protección de previsiones:
1. Comidas: horarios orientativos, adelantar/aplazar/omitir individualmente. Si una decisión desplaza comidas, informar y conservarlas pendientes o resolverlas expresamente.
2. Trabajo: franjas orientativas; duración del bloque elegida (1–120 min), avance real y déficit informativo. No cambiar el objetivo automáticamente.
3. Descansos: actividades voluntarias de duración elegida; nunca insertar pausas automáticas ni bloquear otra actividad por recuperación.
4. Mañana: orden recomendado, pasos individuales; solo requisitos físicos.
5. Entrenamiento: recomendación o prioridad elegida; preparación, desplazamiento y sesión independientes; conservar horario real de apertura y llegada, compromisos y decisión de no entrenar.
6. Autocuidado: frecuencia y orden orientativos, pasos independientes.
7. Tareas domésticas: necesidad y frecuencia orientativas; sin cuota obligatoria ni veto manual por carga estimada; ubicación y dependencias físicas reales permanecen.
8. Ocio y aprendizaje: objetivos orientativos, variedad; al aplazar favorecer categorías distintas y permitir adelantar pendientes, no imponer sustitutos similares.
9. Sueño: recomendar sin cerrar automáticamente ni vetar la elección manual antes del cambio de fecha.
10. Compromisos fijos: no desplazar automáticamente; ofrecer tramo divisible que cabe cuando corresponda.
11. Dependencias: distinguir requisitos físicos de orden recomendado; no inventar registros.
12. Duraciones: estimación aprendida y tiempo real, terminar antes/después, guardar parcial y retomar; elección explícita del bloque laboral o descanso.
13. Animales: prioridad recomendada; registro, adelanto y aplazamiento individual.
14. Pendientes: conservar obligaciones reales y recalcular por necesidad; cierre informativo sin resolver todas las pendientes. Mantener política de recurrencia y frontera de fecha existente.

El motor mantiene previsión automática orientativa y ejecución manual separadas. Un impacto previsto en una comida no equivale a cancelarla. No se altera esquema, cuentas ni protocolo de sincronización. No se garantiza una optimización exhaustiva ni la permanencia del día anterior tras medianoche.

## Bloques de trabajo automáticos (0.12.1)
Se elimina la pregunta de duración aprobada en 0.12.0. Los bloques se eligen de forma pseudoaleatoria estable por fecha y saldo, normalmente múltiplos de cinco entre 10 y 50 minutos, ponderados hacia 30–50; aprovechar huecos cortos y conservar el saldo final exacto, incluso inferior a 10 min. Inicio directo, salvo avisos reales ya existentes; duración activa fija, registro real, sin descansos impuestos y objetivo intacto.

## Actividades no encajadas y alternancia (0.12.2)
Las franjas recomendadas no deben impedir crear una actividad debida por contexto, frecuencia y recursos, ni ocultarla del selector/pendientes cuando no encaje. Si una comida principal se perdería, intentar recuperarla antes de la siguiente principal sin mover compromisos ni quitar otra comida o sesión reservada; si no cabe, mostrarla pendiente hasta decisión explícita o cambio de fecha. No inventar realizaciones. Tras un bloque laboral real o previsto, dar preferencia a otra actividad viable, particularmente comida o tarea breve personal/doméstica/ocio; si no existe alternativa viable, el trabajo continúa siendo propuesta válida. El usuario puede elegir seguir trabajando, sin pausa impuesta, manteniendo el objetivo y aviso de déficit.

## Auditoría de planificación (0.12.3)
Omitir una comida hace redundante su preparación del día, sin marcarla realizada ni alterar preparaciones futuras. El desayuno pendiente no genera deuda de preparación al día siguiente. Una vuelta de gimnasio invalida la ida anterior para otro entrenamiento; registrar una nueva ida habilita la sesión y regreso. Aprovechar huecos laborales breves antes de compromisos sin desplazar su hora; al cruzar medianoche repartir los segundos reales por fecha, sin arrastrar objetivo laboral. Mostrar hora fija original aunque solo se prevea su tramo aún utilizable. Las referencias comerciales genéricas no se convierten en horarios reales sin información confirmada.

## Secuencias, esperas y preparación personal (0.12.4)
Decisiones aprobadas: 1. Ducha incluye lavado cuando corresponda, mascarilla previa separada, secado y peinado después; ajustar duración. 2. Mascarilla 20–30 min orientativos, ajustable (25 por defecto). 3. Autocuidado agrupa o separa según huecos. 4. Limpieza en orden recomendado, afinidad por estancia, intercalar y poder cambiarlo manualmente. 5. Calcular espera, aprovecharla y avisar al cierre sin interrupciones ni prioridad automática adicional. 6. Pole: ducha previa si falta, evitar cremas/aceites corporales antes, recuperar cuidados después y reutilizar gimnasio. 7. Preparación básica en recados/gimnasio y completa para planes sociales, reutilizar pasos, sin preparación automática de reuniones. 8. Tipo de preparación elegido explícitamente en el compromiso; no inferir del nombre. Las frecuencias de cabello se configuran por vivienda (manual mientras no se indique); la ducha no registra un lavado no seleccionado. Los cuidados manuales no imponen orden recomendado; las esperas físicas reales conservan su bloqueo cuando corresponda. No se inventan desplazamientos de compromisos.

0.12.5: conservar el vínculo del lavado elegido al reanudar la ducha; al cancelar o retirar la preparación de una cita, retirar solo el pendiente vinculado y conservar los registros. No inferir pasos individuales de un avance parcial previo.

0.12.6: opción A aprobada: deshacer actividad compuesta deshace todos sus registros derivados identificados, no pasos independientes ni avances parciales anteriores. No se asignan minutos parciales a pasos desconocidos al cambiar la modalidad de una preparación. El objetivo laboral es diario: no se traslada el saldo a mañana; la cita y su preparación comparten fecha. Avisar de preparación sin hueco.

0.12.7: B para frontera de día (hábitos, ocio y aprendizaje se recalculan; obligaciones reales se conservan; una decisión explícita de mañana no es arrastre automático). C para fases físicas: resolver expresamente, aplazar u omitir, sin confundir omisión y realización, con aviso al cierre. La mascarilla se aclara en ducha/lavado o se confirma aclarado sin afirmar lavado. No iniciar nuevo remojo sin resolver el anterior.


## 0.12.8 — Frecuencias, variedad y adaptación
Decisiones aprobadas (1–10): (1–2) aplazar ocio permite nueva propuesta después de otras 2–3 actividades diferentes (se usan dos; no cuentan descansos, omisiones, actividades simultáneas ni registros derivados; la elección manual siempre sigue disponible). (3) variedad estable por fecha, antigüedad y objetivos pendientes, sin energía inferida. (4) repetir ocio automáticamente solo con un objetivo cuantificable relacionado aún pendiente; queda disponible voluntariamente sin objetivo. (5–6) prioridad creciente según retraso y consecuencias, agrupación por estancia/afinidad, oportunidad 1–2 días antes en frecuencias periódicas de bajo impacto (sin alterar obligaciones, dependencias, recursos ni visitas). (7) tras trabajar, comidas/necesidades reales primero y después tareas de casa que encajan, con variedad de categorías. (8) priorizar consecuencias, dividir actividades aptas para avances, conservar todas las pendientes elegibles; no imponer reserva adicional de ocio/autocuidado. (9–10) al terminar antes o después recalcular desde hora real y aprender de registros completos, sin cortar el cronómetro. Mantener avisos existentes (no se aprueba limitar avisos a compromisos ni aprendizaje de una sola muestra; conservar aprendizaje robusto existente). Sin trasladar trabajo, modificar metas, inventar registros, requerir energía ni cerrar automáticamente el día.

## Revisión 0.12.9 — decisiones aprobadas
- Colada genérica única por carga: 60 min de máquina, 24 h de tendido, secadora opcional en Valladolid (estimación 195 min), recogida independiente y fases vinculadas. No aprender tiempos de máquina; no registrar estados físicos ficticios. Otra carga después del tiempo estimado de secado sin exigir recogida de ropa seca. Sábanas y toallas aumentan la prioridad sin obligar.
- Aleatoriedad estable de estancias; aspirar/barrer antes de fregar. Cocina tras uso real (platos, placa, fregadero, encimera); no duplicar limpieza y poder aplazar. Franjas domésticas orientativas y salidas reales para recados.
- Autocuidado periódico individual, intervalo aprendido con realizaciones suficientes, afinidad con ducha sin agrupación obligatoria. Ocio libre y divisible, tiempo real; exploración aplazada repetidamente reduce frecuencia sin excluir.
- No planificar salidas de ocio automáticamente; mantener paseo, ejercicio, compras y recados. Propuesta semanal Buscar planes para esta semana; los compromisos de ocio se añaden voluntariamente.

## 0.12.10 — seis decisiones aprobadas
- «No hace falta»: revisión sin realización ni deuda para mantenimiento doméstico no dependiente; disponible manualmente. Tras dos revisiones en días distintos, intervalo 1,5×, tras tres 2×, reinicio tras realización real. Nueva comida o uso de cocina reactiva la necesidad. No cierra fases físicas ni sustituye aspirar.
- Agrupar recados conocidos compatibles, aprovechar salidas previstas, siempre registros y elección separados. No modificar prioridades de compra.
- Mantener una sola instancia de recurrentes, prioridad por retraso (reglas existentes). No distribuir deuda automáticamente.
- Conservar saldo parcial y favorecer continuación; aficiones continuables (lectura, película/serie, juegos, puzles, miniaturas y proyectos creativos) mantienen avance entre fechas como opción, sin deuda. Trabajo, hábitos y aprendizaje conservan política diaria y no se modifican minutos manualmente mediante esta mejora.
- Cronómetro continúa en exceso, recalcula y aprende con muestras reales (existente), sin avisos nuevos. Huecos breves con tarea completa o tramo divisible. No añadir prioridades manuales.

### Buscador de actividad (0.12.12)
- En Empezar otra actividad y Elegir actividad pendiente de hoy, filtrar las actividades elegibles por nombre, sin distinguir mayúsculas ni tildes; si no hay coincidencias no se puede iniciar. Mantener validación de disponibilidad al confirmar y motivos de bloqueo existentes.

### Alimentación y compras — rediseño 0.13.0 (candidata)
- Un módulo con menú vigente y lista de compra; retirar inventario activo, registro nutricional, estadísticas y gestión de recetas. Mantener el recetario existente y archivar los datos anteriores sin eliminarlos ni acceder a datos privados.
- Botón manual Preparar nuevo menú, elegir inicio, 3 o 4 días, domicilio y raciones (1 por defecto, editable), indicar días previstos de entrenamiento. Un solo menú vigente, sin generación automática ni siguiente bloque hasta terminar el actual; aviso discreto al finalizar.
- Exclusivamente recetas del recetario; tres alternativas por comida al preparar el menú. Un menú fijo repetido en días de entrenamiento y otro fijo repetido en descanso, priorizando ingredientes comunes. Selección inicial antes de comprar; no regeneración de un bloque activo. Hoy aplica la decisión real de entrenar y reajusta solo comidas pendientes si cambia, sin alterar lista de compra ni registros previos.
- Lista calculada por cantidades, secciones, marcar Ya tengo y comprado, añadir productos manuales y selección rápida de habituales sin inclusión automática. Solo marcar lo efectivamente comprado; pendientes restantes no se borran. No verificar inventario ni bloquear cocinar/comer por la lista. Proponer compra antes de necesitar ingredientes, agrupar con recados compatibles.
- Platos concretos en Hoy, preparación solo cuando necesaria, agrupar preparaciones compatibles; batch, diaria o mixta según datos disponibles, agenda y conservación sin inferir seguridad alimentaria. Raciones calculadas y editables antes de cocinar, registrar al finalizar, descontar una al completar comida; comer/cenar fuera no consume ración, posible reaprovechamiento si conservación lo permite.
- Mismo funcionamiento en ambas viviendas, lista y raciones separadas por vivienda. Mantener historial general, datos y sincronización; pruebas con datos sintéticos, sin modificar Mi aventura diaria.

- Lista de compra única por domicilio con estados Pendientes / Ya tengo / Comprados, cantidades opcionales, cantidad parcial y cálculo de lo restante cuando se conoce la necesidad, deshacer marca y búsqueda de básicos habituales. Acceso directo desde la actividad de compra. Avisos de planificación únicamente en Hoy.
- Conservar la versión 1 antigua íntegra en el mismo objeto; el estado por bloques se añade en block. No inferir conservación ni caducidad: recuento orientativo de preparaciones y descarte explícito.

### 0.13.1 — Aplazar dentro de Adelantar a ahora
- Aplazar una comida desde el aviso de adelanto la mantiene pendiente hasta la duración prevista de la actividad elegida (mínimo 5 min). Recalcular el impacto y recordar la decisión por ID solo en esa revisión; no volver a pedir resolver ese mismo conflicto, sí avisar de los nuevos. No iniciar automáticamente ni omitir la comida; revalidar al confirmar.

## 0.13.2 — Cuota local
- Trasladar solo el material de recuperación de sincronización a IndexedDB sin cambiar el estado funcional, la sesión, el esquema remoto ni las reglas de conflicto. Migración transaccional, preservar copias discrepantes y deduplicar pares idénticos. No truncar historial ni copias.

## 0.13.3 — Correcciones de planificación
- Compromisos vencidos: decisión explícita desde aviso y Pendientes, conservación de horas/fecha original y resolución independiente del cronómetro activo. Cierre del día no implica realización ni descarte.
- Día laboral: calcular saldo con registros reales del día y mostrar déficit aun sin propuesta. Recuperación expresa, no anula silenciosamente una exclusión/omisión ni reduce la meta. Mantener alternancia breve y elecciones manuales.
- Sesiones automáticas de serie/película: mínimo 20/30 min, salvo remanente o duración explícita menor; elección voluntaria sigue divisible.

## Economía — decisiones aprobadas (bloques 0.14)
- Contabilidad desde fecha inicial explícita; extractos previos solo para estimar, no incorporar movimientos. Tras configuración inicial, registro manual: introducir saldo bancario y movimientos reales que explican diferencias (puede quedar pendiente), sin importar archivos recurrentemente. Cuentas corrientes/ahorro, hipoteca y préstamos. Visión global y detalle; diferencia a fecha de observación; corrección recalcula sin alterar saldos reales. Transferencia interna única de dos cuentas, nunca ingreso/gasto duplicado. Bizum recibido como ingreso diferenciado; no gestionar deuda entre personas. Categorías generales fijas; importe, tipo, categoría, concepto opcional, fecha, cuenta. Sin subcategorías.
- Ahorro general sin fondos por objetivo; presupuesto global y por categorías con previsión mensual/anual y gastos extraordinarios; presupuestos automáticos recalculados al registrar/corregir movimientos, estimación inicial a partir de datos confirmados o provisionales. No ampliar límites por exceso de gasto ni modificar retrospectivamente presupuestos de meses cerrados; presupuesto no consumido libera margen general y eventual capacidad de ahorro, sin transferencias automáticas. Distinguir libre tras obligaciones de presupuesto restante. Mostrar saldo total, ahorro, remanente previsto, deuda, diferencias, libre y presupuesto restante. Estadísticas por categoría sin análisis de impulsividad.
- Hipoteca/préstamos: capital pendiente confirmado manualmente cada mes; cuotas, intereses y fecha estimada solo con condiciones conocidas, simulaciones y recomendaciones orientativas sin ejecutar ninguna operación financiera. Previsión mensual, anual y largo plazo; ingresos extraordinarios, pagos recurrentes y riesgos visibles. Detectar recurrentes con confirmación inicial, cambios, desaparición y próximos pagos. Patrimonio y posición financiera neta separados; vivienda con valor estimado manual. Estadísticas seleccionadas: saldo/ahorro, ingresos/gastos mensuales, deuda, patrimonio, presupuesto vs real, capacidad de ahorro.
- Planificador: actualizar cuentas diariamente (5 min), revisión semanal (15 min), suscripciones y préstamos/hipoteca mensual (10 min cada una), duraciones iniciales orientativas y sin deuda. Indicadores solo dentro de Economía, sin notificaciones ni avisos adicionales. PIN de acceso y ocultación de importes; sincronización privada, no almacenar datos personales en GitHub. PIN solo protege interfaz, no cifra almacenamiento. Copias que contienen Economía requieren PIN antes de descargar. No conservar historial funcional de correcciones, aunque las copias de recuperación existentes siguen protegiendo sincronización.
- Entrega por bloques: 0.14.0 solo base financiera y privacidad; siguientes inteligencia económica y configuración personal. No incluir importes personales hasta autorización y datos verificados.

### 0.14.1 — Concreción del segundo bloque
- Límites de referencia por categoría desde el mes actual; estimación futura orientativa de hasta tres meses con registros, nunca incrementa un límite aprobado. El histórico cerrado se congela antes de editar el pasado. Los pagos extraordinarios explícitos se separan de la previsión ordinaria.
- Confirmar o finalizar previsiones de gastos/ingresos recurrentes o extraordinarios. Vincular cada pago real a la ocurrencia del mes para evitar duplicidades; no se generan movimientos ni amortizaciones. La cuota de deuda se enlaza a una previsión existente. Si falta cuota o TIN, no se proyecta amortización.
- El remanente se calcula sobre últimos saldos corrientes confirmados; una conciliación pendiente o desactualizada limita la estimación. Se mantienen pendientes la previsión anual, patrimonio, gráficas, actividades y configuración personal.

### 0.14.2 — Cuadro de mando y cierre funcional
- Accesos de gestión juntos en la parte superior (sin botones entre indicadores y gráficas). Seis gráficas reales, seis meses visibles, últimos saldos y capitales confirmados; patrimonio solo con valor de vivienda confirmado. Las gráficas desaparecen al ocultar importes.
- Previsión anual y escenario orientativo de cinco años sin ingresos o movimientos inventados; presupuestos futuros y fecha de final de una recurrencia. Valor de vivienda manual e histórico, precio de compra opcional y condiciones contractuales de deuda opcionales.
- Configuración inicial explícita y atómica en módulo vacío, solo cuentas, presupuesto, previsión, deuda y vivienda. No importar movimientos históricos ni copiar datos privados al repositorio. Fecha inicial pendiente de confirmación de los saldos reales.
- Actividades: actualización diaria, revisión económica semanal, revisión mensual de suscripciones y revisión mensual de préstamos e hipoteca, conservando el identificador de las dos primeras y el historial de la revisión mensual anterior. No notificaciones.

- 0.14.3: cuadro de mando con dos acciones directas (actualizar saldo y registrar movimiento) y menú Gestión cerrado por defecto. Configuración inicial destacada solo en módulo vacío. Ocultar importes y bloquear dentro de Gestión en el resumen. Señalar si el presupuesto no está configurado o comienza en un mes futuro.

- 0.14.4: dinero disponible = saldos corrientes confirmados menos ocurrencias de gasto pendientes hasta la próxima nómina prevista y no confirmada (inclusive), incluidos vencimientos anteriores no vinculados. Si no hay nómina fechada, horizonte de 30 días explícito. No sumar ingresos previstos ni ahorro ni duplicar movimientos vinculados; cálculo sin escrituras. Presupuesto y remanente siguen siendo mensuales.

- 0.14.5: permitir histórico agregado de extractos antes de la fecha de apertura, solo para evolución visual; importación privada y atómica sin sobrescribir meses ni simular registros, sin retroalimentar presupuestos. Con histórico, hasta 12 meses en la gráfica para no ocultar el primer mes al cambiar de año. Mostrar saldos corrientes con cobertura y no inferir ahorros, deuda o patrimonio anteriores.

- 0.14.6: representar evolución con tiempo en eje horizontal y escala monetaria en vertical; líneas para saldos, deuda, patrimonio y previsión, columnas agrupadas para ingresos/gastos/presupuesto y divergentes para capacidad mensual. Los datos desconocidos son huecos; las tablas exactas quedan plegadas. No modificar datos ni accesos de gestión.

## 0.15.0 — Preparación de eventos (12 decisiones aprobadas)
1. Nivel explícito ninguna/normal/fuerte, sin inferir por nombre ni clasificar eventos.
2. Fuerte: ducha si no se ha realizado, posibilidad de ducha adicional y preguntar lavado de pelo; secado y duración aparte.
3. Adelantar preparativos compatibles a hoy o víspera (ropa, pelo, cuidados); peinado final, maquillaje y vestir cerca de salida.
4–5. Depilación, manicura, pedicura, exfoliación e hidratación corporal y cejas, según historial y disponibilidad; sugerencias opcionales, omitibles sin deuda.
6. Si falta hueco, retirar opcionales, reorganizar flexibles, reducir razonablemente peinado/maquillaje y avisar si no cabe. No mover citas, alterar objetivos ni parar cronómetros.
7. Normal 3/3/4/3/2 min de ropa, vestir, pelo, maquillaje, accesorios/perfume; fuerte 10/5/20/20/5. Aprender por modo y paso de registros completos, excluidos parciales, reducidos y retoques.
8. Ida/vuelta indicadas en minutos (0 válido), bloques independientes y margen de 5 min antes de salir.
9. Pasos independientes con cronómetro, horario y estado, agrupación visual cuando contiguos.
10. Edición/cancelación recalcula pendientes y conserva historial; cambio de nivel reutiliza lo efectuado y modifica solo pendientes.
11. Eventos sucesivos: aprovechar cuidados, retoques, cambio de ropa, repetir completo si se elige; no repetir cuidados periódicos.
12. Priorizar preparación, avisar si actividad iniciada compromete salida, permitir adelanto compatible, nunca interrumpir. Se excluye bloqueo de inicio por preparación futura (B).
Parámetros técnicos: conservar modalidades antiguas básicas/completas como agregados hasta edición; nuevas modalidades por paso con ID vinculado. Duración inicial ducha 15 min, con lavado 25, secado 10; cuidado periódico existente en Valladolid según recursos y frecuencia. Trayectos 0–240 min, sin estimar ni inferir. No alterar protocolo de sincronización ni datos existentes.

## Alimentación y aplazamiento (0.16.0)
- Una actividad por comida con preparación adicional (receta si consta; desayuno 10, almuerzo 5, comida 30, merienda 5, cena 20 minutos). Mantener desayuno ligero y completo y almuerzo tras entrenamiento matinal; preservar intervalos vigentes, citas, historial y cronómetros. Sin nueva gestión de comida ya preparada; se conservan elecciones anteriores. Comidas sin hueco pendientes y aviso con conflicto, hora manual de hoy y recálculo. Aplazar hoy recalcula y conserva la tarea; retirar «No hace falta» del menú doméstico sin borrar valoraciones históricas. Sin cambios de protocolo ni acceso a datos personales.

- Aclaración aprobada de la regla de mediodía (sustituye la alternativa de desayuno completo antes de fuerza de 0.11.5): Antes de las 12:00, con entreno previsto, proponer desayuno ligero incluso si la sesión no cabe; si se vuelve antes de mediodía, desayuno completo cuando puede empezar antes de las 12; si se vuelve después o se abre tarde, priorizar comida (antes de entreno de tarde). Si no encaja, conservar pendientes y aviso accionable, sin registrar realizaciones ficticias; respetar compromisos, objetivos, cronómetros e intervalos previos. Aplazar hoy recalcula. Se reutiliza el cálculo de actividades pendientes y abrir el menú no recalcula el día.
