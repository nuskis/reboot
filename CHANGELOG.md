# Cambios

## 0.16.0 — Alimentación, planificación y rendimiento
- Una actividad por comida con preparación adicional (receta si consta; desayuno 10, almuerzo 5, comida 30, merienda 5, cena 20 minutos). Mantener desayuno ligero y completo y almuerzo tras entrenamiento matinal; preservar intervalos vigentes, citas, historial y cronómetros. Sin nueva gestión de comida ya preparada; se conservan elecciones anteriores. Comidas sin hueco pendientes y aviso con conflicto, hora manual de hoy y recálculo. Aplazar hoy recalcula y conserva la tarea; retirar «No hace falta» del menú doméstico sin borrar valoraciones históricas. Sin cambios de protocolo ni acceso a datos personales.
- Antes de las 12:00, con entreno previsto, proponer desayuno ligero incluso si la sesión no cabe; si se vuelve antes de mediodía, desayuno completo cuando puede empezar antes de las 12; si se vuelve después o se abre tarde, priorizar comida (antes de entreno de tarde). Si no encaja, conservar pendientes y aviso accionable, sin registrar realizaciones ficticias; respetar compromisos, objetivos, cronómetros e intervalos previos. Aplazar hoy recalcula. Se reutiliza el cálculo de actividades pendientes y abrir el menú no recalcula el día.
## 0.15.0 — Preparaciones de eventos
- Preparación normal/fuerte por pasos, ducha y pelo explícitos, cuidados periódicos, víspera, trayectos y margen de salida. Reutilización, retoques, aprendizaje por modo y avisos sin bloqueo manual adicional. Mantiene historial y compromisos antiguos.
## 0.14.6 — Gráficas temporales de Economía
- Líneas cronológicas de saldos, deudas y patrimonio; columnas comparativas de ingresos, gastos y presupuesto; capacidad de ahorro con eje cero y déficit separado. Importes exactos en desplegable, sin ceros para datos desconocidos. Sin cambios en datos.
## 0.14.5 — Histórico económico de extractos
- Carga privada de agregados mensuales anteriores a la apertura; sin movimientos retroactivos ni modificación de presupuesto o conciliación. Gráficas con cobertura explícita y datos no disponibles omitidos. Importación atómica e idempotente.
## 0.14.4 — Disponibilidad entre nóminas
- Reserva de obligaciones hasta la próxima nómina confirmable o 30 días si no hay fecha, incluso entre meses y con vencimientos sin confirmar. Importe pendiente visible; no cambia el presupuesto ni el almacenamiento.
## 0.14.3 — Economía compacta
- Máximo dos acciones directas y un menú de gestión cerrado por defecto, con privacidad y accesos secundarios. Sin paneles de gráficas vacíos repetidos. Indicación explícita de presupuesto no configurado o futuro. Sin cambios en datos ni sincronización.
## 0.14.2 — Cuadro de mando de Economía
- Acciones agrupadas arriba, indicadores y seis gráficas del historial abajo; ocultación elimina también las gráficas.
- Patrimonio con valor manual de vivienda e historial; posición financiera neta separada. Previsión de 12 meses y escenario a cinco años, sin simular movimientos.
- Presupuestos futuros, pagos con último mes y datos contractuales opcionales de deuda. Configuración inicial JSON atómica en módulo vacío, sin importación histórica ni datos privados en GitHub.
- Actividades de actualización diaria, revisión semanal y dos revisiones mensuales, preservando historial y elecciones explícitas.
## 0.14.1 — Presupuestos, previsiones y deuda
- Presupuesto mensual por categoría con límites explícitos y estimaciones de hasta tres meses registrados, sin aumentos automáticos; límites de meses cerrados inmutables ante correcciones.
- Previsiones mensuales y extraordinarias de gastos e ingresos, detección de posibles recurrentes y vinculación explícita de movimientos reales; nunca crear apuntes automáticamente.
- Hipoteca y préstamos con capital pendiente manual e historial; simulación de cuota constante solo con TIN y cuota conocidos. Vincular una previsión de cuota para incluirla una sola vez.
- Remanente mensual, disponible tras obligaciones y presupuesto restante. Previsión anual/largo plazo, patrimonio, estadísticas y actividades pendientes.
## 0.14.0 — Base de Economía
- Cuentas bancarias y de ahorro, saldo inicial, saldos reales fechados, movimientos editables y conciliación sin ajustes ficticios. Transferencia única de dos cuentas; importes en céntimos.
- PIN de interfaz (no cifrado), ocultar importes y bloqueo al salir. Copias económicas solo con autorización PIN; sincronización de Economía como bloque atómico.
- Presupuestos, deudas, previsiones, estadísticas avanzadas y actividades quedan para el siguiente bloque. No se cargan datos personales ni importador histórico.
## 0.13.3 — Compromisos y planificación laboral
- Acceso directo a compromisos vencidos desde Hoy y Pendientes; confirmar realizado/no realizado conserva fecha, minutos reales y snapshot, sin duplicar registros. Cerrar el día no los descarta.
- Saldo laboral coherente con historial, aviso aunque falte la tarea y recuperación explícita de una propuesta omitida; evitar alternancias largas cuando el trabajo sigue siendo viable.
- Mínimos automáticos de serie (20 min) y película (30 min), conservando el avance parcial y la elección voluntaria.
## 0.13.2 — Recuperación de cuota local
- Copias, ancestro confirmado y envío pendiente en IndexedDB; migración transaccional sin borrar originales antes de confirmar. Estado y sesión mantienen sus claves.
- Copias idénticas deduplicadas, exportación con metadatos/flight y copias antiguas en caso de discrepancia; rechazo seguro ante fallo de escritura. Sin cambios de esquema ni protocolo remoto.
## 0.13.1 — Aplazamiento en adelanto
- Mantener la decisión explícita de aplazar una comida durante la revisión de inicio, recalcular impactos y evitar el aviso repetido.
## 0.13.0 — Alimentación y compras por bloques
- Menú manual 3–4 días, variantes entrenamiento y descanso, lista estable al cambiar contexto real, cantidades opcionales, compra parcial y estados simples.
- Un módulo, acceso desde Hoy, raciones preparadas separadas por vivienda y registros de finalización. Estado antiguo conservado; sin inventario activo ni registro nutricional.
## 0.12.12 — Buscar actividad
- Buscar por nombre en ambos selectores de inicio, sin tildes ni distinción de mayúsculas, sin cambiar elegibilidad o planificación.
## 0.12.11 — Rendimiento local
- Evitar previsiones redundantes al iniciar, reutilizar la previsión en la evaluación de impactos y revalidar al confirmar; conservar límites de compromisos, pole y dependencias.
- Reutilizar cálculos e índices de historial en ámbitos de lectura, evitar conversiones de fecha repetidas y deduplicar elecciones aceptadas.
- Pruebas sintéticas de cuatro acciones y cronómetro; sin cambios de esquema, datos ni protocolo de sincronización.
## 0.12.10 — Revisión real y continuidad
- No hace falta: revisión independiente y frecuencia adaptativa, disponible voluntariamente sin registrar realización.
- Afinidad entre recados compatibles, sin fusionar registros ni cambiar prioridades de compra.
- Conservar avance estimado de aficiones continuables, sin deuda de hábitos/trabajo; favorecer las pendientes parciales, aprovechar huecos de cinco minutos.
- Mantener cronómetro, recálculo y aprendizaje existentes, sin avisos adicionales ni prioridades manuales.
## 0.12.9 — Coherencia doméstica y ocio flexible
- Fases de colada ligadas a cada carga real; lavado 60 min, tendido 24 h, secadora opcional 195 min en Valladolid. Otra carga después del secado estimado, sin exigir recogida.
- Aspirar antes de fregar, prioridad por textiles y cocina usada, aprovechar salidas reales, cuidado periódico orientativo y flexible.
- Ocio divisible con avance real; búsqueda semanal de planes sin programar salidas automáticamente. Menor frecuencia de exploración repetidamente aplazada.
- Datos y protocolo conservados; referencias opcionales de carga.
## 0.12.8 — Variedad y frecuencias flexibles
- Aplazamiento de ocio/aprendizaje por dos actividades distintas; repetir ocio automáticamente solo si hay objetivo relacionado pendiente; manual siempre disponible.
- Selección estable con antigüedad, objetivos y variedad; prioridad doméstica por retraso y consecuencias, oportunidad periódica de bajo impacto y avances divisibles en organización.
- Alternancia tras trabajo, estimación de duración con tramos medidos y recálculo ante exceso laboral. Sin cambios de almacenamiento o protocolo.
## 0.12.7 — Sin deuda de hábitos, fases físicas reales
- Ocio, aprendizaje y hábitos se regeneran cada día: avances medidos quedan en historial y aplazamientos no se arrastran. Envío explícito a mañana se respeta una vez y las obligaciones reales conservan su política.
- Ventanas, colada y remojo siguen abiertos hasta un registro real de la fase final; omitir solo retira la propuesta de hoy. Control contextual de resolver, aplazar u omitir; cierre informativo sin bloqueo. Aclarar mascarilla se confirma sin inventar lavado.

## 0.12.6 — Coherencia entre fechas y registros
- El trabajo no arrastra saldos al día siguiente, ni permite trasladar el saldo como tarea; editar objetivo durante un cronómetro conserva el tramo activo y recalcula el saldo real.
- El preparativo vinculado conserva su fecha, nombre y modalidad actualizados y avisa si no cabe antes de la cita.
- Deshacer un registro compuesto retira automáticamente solo los registros derivados de él, conservando pasos independientes y avances parciales. Referencias explícitas para registros nuevos y recuperación conservadora de vínculos históricos identificables.

## 0.12.5 — Correcciones de avance parcial
- Reanudar ducha con lavado conserva duración restante y vínculo, sin duplicar registros.
- Preparativos parciales siguen la hora editada; retirar una cita elimina su pendiente irrelevante, no su historial. Resolver por completo mediante avance parcial registra los pasos.
- Las rutinas cubiertas por preparativos previstos no aparecen duplicadas como fuera del plan.

## 0.12.4 — Secuencias de autocuidado y preparación
- Ropa antes de ducharse incluso aplazada, cuidado flexible, lavados de pelo integrados en ducha con duración ampliada y secado posterior; mascarilla previa configurable (25 min de referencia). Frecuencias no inferidas: manual hasta configurar por vivienda.
- Orden doméstico orientativo y afinidad por estancia; omitir una preparación no impide limpiar ni la regenera. Riego por inmersión voluntario con espera real de 10 min; aviso de fases iniciadas pendientes al cierre.
- Pole: evita cremas corporales, manos y pies antes de clase, conserva cuidados posteriores y la ducha ya realizada.
- Elección explícita de preparación ninguna/básica/completa en compromiso, reutilizando pasos reales y sin mover horarios. Sin inferencia de nombre ni preparación automática de reuniones.

## 0.12.3 — Auditoría de planificación
- Omitir una comida retira su preparación vinculada del día; preparación de desayuno caduca al cambiar de fecha.
- Una vuelta del gimnasio sin entrenar conserva la sesión pendiente pero requiere registrar una nueva ida; la nueva vuelta vuelve a estar disponible.
- Los huecos laborales cortos ante una cita se aprovechan; los cronómetros laborales que cruzan medianoche reparten el tiempo real por fecha.
- Horario original de compromisos visible y previsión laboral sin crédito duplicado mientras otro cronómetro invade una reunión. No se inventan horarios comerciales.

## 0.12.2 — Actividades pendientes visibles y alternancia laboral
- Recupera comidas principales que el plan descartaba por sus franjas cuando existe hueco antes de la siguiente principal; preparación y comida conservan su independencia manual. Todas las comidas pendientes fuera de previsión se muestran y pueden adelantarse, aplazarse u omitirse.
- Separa elegibilidad diaria de previsión temporal, incluidos cuidados, rutinas y animales; acceso directo a pendientes sin hueco. Los pasos reducidos de una rutina siguen disponibles.
- Tras un bloque de trabajo propone una actividad diferente y prioriza comidas pendientes y alternativas breves viables. Sin descanso impuesto, sin impedir continuar, déficit informativo.

## 0.12.1 — Bloques laborales sin preguntas
- Inicio directo de trabajo, con bloques variados y deterministas de 10–50 min, favoreciendo 30–50 min, adaptados al hueco y al saldo real. Se conservan avisos de impactos y compromisos fijos; sin introducción de pausas ni cambio de objetivo.

## 0.12.0 — La usuaria decide
- Separa previsión orientativa de inicio manual, incluidos aplazamientos y avances parciales; avisos de comidas, entrenamiento y déficit sin veto por objetivos.
- Trabajo y descanso de duración elegida; sin pausas automáticas. Orden y horarios recomendados, dependencias físicas y compromisos fijos conservados.
- Selector móvil y acceso a pendientes fuera de la previsión; cierre informativo y sueño orientativo.
- Mismo esquema, almacenamiento e infraestructura de sincronización.

## 0.11.7 — Adelanto visible y preferencias reversibles
- Todas las filas flexibles de Hoy, Plan y Pendientes tienen una acción de adelanto aun si hay una restricción real; se explica el motivo y, cuando existe, se ofrece iniciar el requisito. Los pasos de rutina también muestran su motivo en el selector.
- El horario estimado por defecto de trabajo no impide un inicio voluntario antes de las 08:00; las franjas explícitas, compromisos, pausas, comidas y dependencias se mantienen.
- El usuario puede aceptar expresamente un déficit de trabajo previsto sin reducir el objetivo. Un aplazamiento voluntario no impide recuperar una comida aún viable.

## 0.11.6 — Adelanto general y cadenas viables
- Elimina el veto general por categoría: las actividades pendientes se pueden adelantar si caben y se cumplen sus requisitos reales. El plan se recalcula y explica bloqueos específicos.
- La reserva matinal admite separar el cuidado flexible tras una cita sin perder el entrenamiento, regreso, ducha ni desayuno normal; conserva el objetivo laboral y su déficit explícito.
- Aplazar ocio y propuestas personales/formativas opcionales reserva al menos 60 minutos, reduce prioridad en el día y rota alternativas. Una pausa aplazada no se convierte en descanso obligatorio; se mantienen recuperaciones laborales.
- Selector móvil con nombres y motivos legibles; pruebas sintéticas de las 06:58 y cronómetros, retrasos y avance parcial.

## 0.11.5 — Desayuno ligero y gimnasio
- Permite adelantar el desayuno ligero de una secuencia matinal viable. Mientras está en curso, la previsión mantiene gimnasio y desayuno normal posterior sin anticipar realizaciones.
- La preparación del desayuno normal queda junto a ese desayuno. Se mantienen duración aprendida, ventanas, comidas, compromisos, dependencias, trabajo y descansos.

## 0.11.4 — Adelantar actividades
- Adelantar a ahora desde Después, Plan y Pendientes; elegir una pendiente de hoy desde el selector, con explicación de las que no admiten adelanto.
- Reutiliza el inicio voluntario, sin duplicar registros ni mover compromisos. Revalida el plan completo antes de aceptar el cambio de orden y protege comidas, dependencias, entrenamiento viable, pausas y trabajo viable.

## 0.11.3 — Entrenamiento prioritario
- Hoy y mañana: no entrenar, entrenar si encaja o entrenamiento prioritario. La prioridad reserva la sesión completa y permite déficit laboral explícito sin alterar el objetivo ni desplazar compromisos, comidas o recuperación.
- Ajuste del objetivo laboral de mañana únicamente por decisión expresa. Conserva contextos anteriores y sincronización.

## 0.11.2 — Apertura de fuerza por ubicación
- Adelanta la ventana mínima de fuerza en Valladolid a las 06:30 y unifica la validación de inicio con la reserva; mantiene las demás ubicaciones, duraciones y dependencias.

## 0.11.1 — Reuniones y despertar explícito
- Tipo de compromiso laboral fijo: integra las reuniones en la previsión de trabajo, sin duplicar minutos, y registra únicamente tiempo real; conserva edición, cancelación y corrección de historial.
- El despertar explícito anterior a las 06:00 habilita rutinas silenciosas sin alterar horarios comerciales/laborales ni la duración de fuerza. Resumen de mañana con desglose de reuniones y aviso del entrenamiento sin hueco.

## 0.11.0 — Actividades alineadas con propósitos
- Cuatro variantes de inglés y clase Preply como compromiso fijo con minutos reales; preparación antes y repaso después de una clase confirmada, sin doble atribución.
- Documental como propuesta de aprendizaje personal; las seis actividades de ocio existentes se reutilizan.
- Preferencia doméstica de mañana y primera hora de tarde, formación profesional dentro de ventanas laborales y caminadora opcional vinculada a propósitos manuales sin inventar pasos.
- Duraciones adaptativas existentes y formatos indivisibles; un motor, mismo diseño y esquema.

## 0.10.0 — Equilibrio contextual
- Prioridad semanal por progreso real, sin cuotas, acumulación de deuda ni duplicar el motor.
- Reserva de fuerza completa comprobada contra trabajo viable, comidas principales, compromisos, pausas y descanso. Alternativas explícitas si no encaja.
- Sin edición nueva de avances parciales ni cambios de esquema, sincronización o catálogo.

## 0.9.1 — Auditoría funcional selectiva
- Próximos tramos de trabajo visibles durante cronómetro, avisos de comidas vigentes y reinicio coherente de objetivos especiales recurrentes.
- Caché de prioridad limitada a cada cálculo. Regresiones sintéticas de jornadas y controles móviles. Sin modificaciones de datos ni protocolo de sincronización.

## 0.9.0 — Rediseño móvil
- Tema oscuro teal/coral, cabecera compacta, acciones directas, cronómetro circular, dos próximas y plan por franjas con pestañas.
- Mi espacio agrupado con accesos a rutinas, casa, alimentación, compra/inventario, objetivos, historial y configuración. Estadísticas del estado real.
- Sin cambios en planificación, persistencia, historial ni protocolo de sincronización; sin confirmaciones nuevas.

## 0.8.0 — Catálogo y prioridades domésticas
- Catálogo granular, valoración opcional de estancias, prioridades adaptativas, agrupación por afinidad y frecuencias por uso o calendario.
- Avance parcial individual, dependencias, fase de incorporación y compatibilidad histórica; pruebas de regresión, sincronización y móvil.

## 0.7.2 — Estabilización de alimentación y compra
- Preparaciones vinculadas a domicilio y horizonte, corrección bidireccional de registros, protección de referencias concurrentes.
- Inventario cronológico, cesta reversible incluso fuera de orden, lotes con fechas conservadas y descongelación acumulada.
- Previsión y menú manual compatibles con viajes y recuperación de entreno; recuentos confirmados limpian avisos obsoletos.
- Menos cálculos repetidos; acciones primarias visibles, previsión plegada y borradores protegidos frente a cambios remotos.
- 14 regresiones sintéticas adicionales; JSON 1 y privacidad conservados.
- 217/217 Node, cuatro suites Chromium y dos sesiones reales Supabase: [52117758726](https://github.com/nuskis/reboot/actions/runs/52117758726).

## 0.7.1 — Coherencia del entrenamiento
- Aplazar a mañana o cancelar el gimnasio actualiza el contexto de hoy, menú y compra; recupera aplazamientos previos y oculta sus dependencias sin perder registros.
- Editar día permite recuperar el entrenamiento; el consumo registrado, las preparaciones y los entrenamientos realizados no se alteran.
- 203/203 Node y cuatro suites Chromium: [52099429694](https://github.com/nuskis/reboot/actions/runs/52099429694).

## 0.7.0 — Alimentación y compra
- Recetario privado importable, previsión semanal flexible, registro editable y preparaciones sin dobles descuentos.
- Inventario y cesta reversible por domicilio, catálogo y reposición; avisos de revisión de conservación.
- Integración con Hoy y acceso desde Mi espacio; uso local sin conexión tras primera carga.
- Datos JSON 1; sin calorías, precios ni datos privados en el repositorio.
- 201/201 Node, cuatro suites Chromium y reversión con 0.6.4: [52097446132](https://github.com/nuskis/reboot/actions/runs/52097446132).

## 0.6.4 — Estabilización
- Índice temporal de historial, reutilización de cálculos y menos repintados.
- Comidas principales protegidas de las reservas de gimnasio; validación común de inicio con compromisos y desplazamientos, también en descansos.
- Avisos de sueño y cronómetros simultáneos; separación de pasos aplazados.
- Controles faciales visibles antes del detalle, foco conservado y contraste mejorado.
- Sin cambios de esquema, datos, historial ni protocolo de sincronización.
- 195/195 Node, tres suites Chromium y reversión 0.6.3: [52090795544](https://github.com/nuskis/reboot/actions/runs/52090795544).

## 0.6.3 — inteligencia del planificador
- Gimnasio prioritario de mañana compatible con compromisos y trabajo; higiene básica previa y ducha/arreglo posterior sin duplicidades.
- Rutina facial agrupada, pasos ordenados y seguimiento individual; elección de actividades más accesible.
- Prioridad adaptativa, variedad, aprendizaje de duración, huecos útiles y simultaneidad opcional con registros separados. Sin energía ni agrupación por habitación.
- 188/188 Node, Chromium y reversión 0.6.2: [52084699498](https://github.com/nuskis/reboot/actions/runs/52084699498).

## 0.6.2 — planificación flexible
- Adelantar la próxima actividad viable o elegir otra pendiente desde tiempo libre; selección explícita sin cambiar las demás.
- Inicio validado contra compromisos y dependencias reales; previsión recalculada desde el reloj, manteniendo el esquema de datos.
- 183/183 Node, Chromium y reversión 0.6.1: [52074040039](https://github.com/nuskis/reboot/actions/runs/52074040039).

## 0.6.1 — compatibilidad de objetivos
- Periodo diario, porcentaje doméstico por vivienda, grupos de hitos, metas pendientes y criterios sin cifra, registro mensual único.
- Cronómetros simultáneos de caminadora y formación durante trabajo, tiempo real independiente y ventanas laborales configurables.
- Importación privada aditiva, sin metas personales en código; sin deuda ni nuevas obligaciones automáticas.
- 180/180 Node, Chromium y reversión, sincronización real bidireccional y cronómetros simultáneos: [52019639375](https://github.com/nuskis/reboot/actions/runs/52019639375). Limpieza sintética comprobada.

## 0.6.0 — Objetivos
- Módulo privado: importación aditiva desde ChatGPT, seguimiento automático/manual, corrección, estados, periodos y evolución, filtros y jerarquía.
- Prioridad determinista y recordatorios opcionales sin deuda; Hoy conserva su navegación y no incorpora indicadores permanentes.
- Buzón Supabase RLS independiente, datos opcionales del esquema 1 y CAS existente; sin metas personales en código, IA ni servicios adicionales.
- 176/176 pruebas Node, dos suites Chromium, reversión y dos navegadores reales con Supabase: [52014588261](https://github.com/nuskis/reboot/actions/runs/52014588261). Corregidas interacciones del contexto diario; tres cuentas sintéticas eliminadas sin restos.

## 0.5.0 — navegación modular y recuperación segura
- Hoy y Mi espacio; actividad actual y dos próximas, acciones prioritarias, botón + y planificación completa. Historial, Ajustes y Cuenta separados; sin módulos futuros vacíos.
- Recuperación de ancestro confirmado vinculado a cuenta/dispositivo; comparación detallada si no hay base, conservación de versiones y protección ante almacenamiento vacío. 24 decisiones documentadas. Validación 51991431062: 170/170 Node, Chromium y Supabase real, recuperación con/sin ancestro y reversión. Limpieza sintética verificada.

## 0.4.2 — claridad de la interfaz y sincronización
- Recuperación de foco, visibilidad y pageshow; revisión ligera sin caché, rechazo de respuestas obsoletas y adopción visual antes de confirmar sincronización. Cronómetro actual independiente de la previsión; cierre de sesión no se pierde durante una consulta. Validación 51983368726: 167/167 Node, Chromium y Supabase real en ambos sentidos, incluida suspensión y recuperación. Limpieza sintética verificada.
- Cuatro desplegables independientes, horas estimadas diferenciadas de compromisos, mensajes breves. Correcciones de historial y realizaciones concurrentes conocidas como independientes se combinan sin descartar registros. Conflictos legítimos siguen visibles con motivo, diferencias y copias.
## 0.4.1 — corregir realizaciones accidentales
- Deshacer desde cualquier realización real del historial con fecha y acceso a registros antiguos, incluso durante otro cronómetro o con el día cerrado. Copia previa, reevaluación de rutinas/dependencias y trabajo, recuperación exacta de planes compatibles; sin inventar datos históricos ni generar deuda. Fusión conservadora de correcciones con cambios compatibles. 160/160 pruebas y puertas Chromium UI, reversión y Supabase real superadas (51930851010); cuenta sintética eliminada sin restos.
## 0.4.0 — estabilización integral
- Combinación conservadora desde ancestro común, remapeo de identificadores nuevos, recibo atómico por envío y recuperación de respuesta perdida. Conflictos incompatibles mantienen copias.
- Validación de identidad del cronómetro, duración real explícita para trabajo sin cronometrar, protección de formulario obsoleto y estado de sincronización pendiente inmediato. Historial visual sin reconstrucción periódica innecesaria; acceso a conectar desde contexto inicial.
- Validación funcional Chromium en GitHub Actions. Corrección de conflicto artificial de energía automática vs hora de despertar, controles con etiquetas explícitas, coordinación de acciones entre pestañas y huecos cortos de rutina. Elegir y llevar ropa al baño antes de ducha; deshacer registro directo erróneo de ducha con copia previa. Sin modificar esquema Supabase. 152/152 pruebas, Chromium UI y reversión (51928700734), dos contextos Chromium contra Auth/REST real (51927378852); tres cuentas sintéticas eliminadas y cero restos comprobados.
## 0.3.15 — auditoría de sincronización
- Eliminado el conflicto artificial al conectar un dispositivo con planificación generada compatible y al recalcular el mismo estado común. Copias y conflictos reales protegidos.
- Estado visible, recuperación antes de configurar día, polling de 5 s, visibilidad, renovación de sesión y espera hasta cerrar formularios.
- Prueba de extremo a extremo contra Supabase con dos sesiones independientes; regresiones y criterios obligatorios en AGENTS.md.
## 0.3.14 — sincronización
- Cuenta privada, estado compartido mediante Supabase independiente, tiempos de inicio preservados y sincronización automática.
- Copias locales, reintento tras desconexión, revisión condicional y resolución explícita de conflictos. Se conserva modo local sin cuenta.
- Agrupar cambios aprobados compatibles; no se altera el planificador ni Mi aventura diaria.
## 0.3.13 — baño antes del café
- Corregido el fallo por hueco corto: fase independiente para ir al baño y dependencia efectiva del café, incluso después de recalcular o aprender duraciones.
- Adelanto voluntario desde el menú y rutina, sin completar otros pasos; datos y catálogo conservados.
## 0.3.12 — marcado directo de rutinas
- Cada paso actual muestra su nombre, duración y controles Empezar / Marcar como hecha; aplazar y omitir afectan solo al paso. La rutina completa sigue accesible.
- Regresión UI: persianas, ventilación, baño, aplazamiento, omisión y cuidado nocturno sin marcar el bloque completo. Datos y reglas sin cambios.
## 0.3.11 — secuencia matinal natural
- Persianas y ventilación al despertar, baño y acciones próximas; espera de ventilación concurrente, cierre dependiente, café independiente y desayuno seguido de dientes.
- Fases de previsión de los mismos pasos, aprendizaje de orden en fases compatibles por ubicación; protección de trabajo, compromisos, gimnasio, pole y energía. Corregida asociación errónea de registros sin clave de catálogo.
- 125 pruebas: 119 regresiones y 6 nuevas; datos, frecuencias y catálogo conservados. Sin cambios en Mañana por falta de conexión.
## 0.3.10 — rutinas personales
- 55 pasos aprobados y cierre de ventanas dependiente de ventilación; cuatro grupos desplegables con seguimiento individual, café independiente y frecuencia configurable por ubicación.
- Duraciones adaptativas, secuencias de gimnasio/pole, noche reducible y adelantable, ocio tranquilo y sueño protegido; sin deuda ni falsos registros, sin nuevos preparativos.
- 119 pruebas automatizadas (111 regresiones y 8 nuevas); interfaz, previsión pura, datos existentes, días de trabajo/libres, viajes, energía y noche.
## 0.3.9 — planificación inteligente
- Propuestas concretas durante la jornada, sin límites arbitrarios de ocio/aprendizaje; variedad, duración útil, carga, preferencias y energía. Descanso voluntario bajo elección, pausas laborales y sueño protegidos.
- Colada con reserva provisional, recálculo y confirmación real; fases y compromisos conservados. Propuestas nocturnas y repetición flexible de lectura/música sin deuda.
- 111 pruebas automatizadas (102 regresiones adaptadas a las reglas aprobadas y 9 nuevas); sábado libre, laboral, baja energía, viaje, colada, noche y previsión pura.
## 0.3.8 — catálogo selectivo y condiciones de uso
- 162 entradas (23 aficiones), detalle doméstico por zonas, autocuidado, animales con responsabilidad explícita, objetivos y gestión; aprendizaje genérico y formación profesional separada.
- Actividades de ocio largas completas, recursos por ubicación, viajes explícitos con preparativos seleccionados, pole con ducha previa y margen de llegada. Claves e historial conservados; sin deuda artificial ni recetas/despensa.
- 102 pruebas automatizadas, incluidas las regresiones de horarios, vivienda, dependencias, viaje, recursos e interfaz.
## 0.3.7 — mañana y entrenamiento coherentes
- Aseo básico, tareas breves oportunas, desayuno ligero, preparación, desplazamientos independientes, fuerza, vuelta, ducha, arreglo y desayuno completo como secuencia viable. Alternativa tardía sin duplicar desayuno; si no cabe, aviso y rutina normal.
- Pole explícito mediante + Plan, trayectos por ubicación y dirección, aprendizaje y ajustes de preparación de comidas. Cinco comidas conservadas, sin menús ni datos importados.
- 93 pruebas, incluida ejecución paso a paso, sábado 26/12 a las 06:00, alternativa tardía, pole, aprendizaje, interfaz y regresiones.
## 0.3.6 — planificación sin deuda artificial
- Clasificar propuestas por ciclo de vida; reevaluar las intactas al cerrar, cambiar de fecha y simular mañana. Migración de traslados automáticos previos sin eliminar datos.
- Objetivos por prioridad, frecuencia real, energía y disponibilidad; mantenimiento por estancias, ubicación y necesidad, escalonado al regresar.
- Preparar mañana compacto, sin duplicados ni secciones vacías. 84 pruebas, incluido sábado 26/12 y conservación de decisiones explícitas. Rutinas de entrenamiento sin cambios.
## 0.3.5 — preparar mañana
- Contexto anticipado, hora de despertar opcional, compromisos hoy/mañana y actividades adicionales; resumen y previsión completa desplegable, sin mutar el estado de hoy.
- Invitación opcional al acostarse y acceso permanente; al despertar recalcula desde hora real sin repetir preguntas.
- Preparativos necesarios/opcionales concretos, sin retrasar descanso ni generar deuda; conserva decisiones, datos y compromisos. 75 pruebas.
## 0.3.4 — acostarse antes y ocio concreto
- Acostarme siempre en modo noche, priorizado según hábitos, energía y hora de despertar/duración deseada opcionales; cierre y registro explícitos, sin llenar la noche.
- Nueve aficiones concretas según contexto, preferencias y variedad; sin deuda ni penalización por aplazar. Alternativa tranquila incluso cuando se recomienda dormir.
- Retirar propuestas genéricas intactas, conservar claves, registros, decisiones y avances. 65 pruebas, incluidos escenario 22:16 e interfaz.
## 0.3.3 — coherencia del día y catálogo
- Ducha de mañana o después de entrenar; arreglo matinal adaptativo y modo noche después del cuidado personal.
- Descansos por esfuerzo/energía, pausas laborales protegidas y tiempo personal; mantenimiento reducido según vivienda y tipo de jornada.
- Colada por vivienda con recogida y guardado, sin nueva carga mientras quede una abierta; clasificación de prioridad/esfuerzo/divisibilidad y auditoría de las 64 actividades.
- 56 pruebas, incluida interfaz; sin cambio de clave de almacenamiento ni pérdida de pendientes/avances.
## 0.3.2 — franjas del catálogo completo
- Franjas flexibles para las 62 actividades, acotadas por hora local, duración y sueño; compromisos conservan su horario fijo.
- Arreglarse durante la mañana y autocuidado nocturno relativo a la hora de dormir. Compras y tareas ruidosas restringidas a horario diurno.
- Pendientes conservados fuera de franja, sin acumular autocuidado diario. Pruebas a las 21:18 y distintas horas/viviendas.
## 0.3.1 — caducidad de franjas de comida
- Límites de previsión para comidas y preparación, sin propuestas ni conflictos caducados.
- Dependencias vencidas no bloquean la siguiente comida; registros y temporizadores conservados.
- Pruebas a distintas horas, incluida apertura a las 21:03.
## 0.3.0 — bloque 2
- Motor de prioridades, huecos y balance adaptativo; reloj local y previsiones.
- Compromisos con hora fija, registro retrospectivo, sueño y energía editables, comidas y dependencias.
- Aplazamiento automático persistente, cierre reversible, aprendizaje y regresiones.
## 0.2.0 — bloque 1
- Contexto diario editable: ubicación, trabajo y entrenamiento.
- Catálogo recurrente inicial y filtrado por contexto; historial y exclusiones domésticas independientes.
- Conservación de datos existentes y pruebas de regresión.
## 0.1.0 — versión inicial
- Interfaz móvil independiente, gestión básica de actividades, temporizador sin alarma y persistencia local.
- Acciones de ejecución, aplazamiento, exclusión y replanificación básica.
- Pruebas unitarias de lógica y persistencia.

