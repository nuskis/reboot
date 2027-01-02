# Reboot — instrucciones permanentes
- Proyecto nuevo e independiente. Desde 0.3.3 se permite consultar selectivamente requisitos y reglas de negocio documentados de Mi aventura diaria como referencia crítica; no copiar código, arquitectura, algoritmos, dependencias, credenciales ni datos de esa aplicación; no modificarla ni eliminarla sin autorización expresa.
- Aplicar únicamente decisiones aprobadas en DECISIONES.md. Una funcionalidad o bloque coherente cada vez. Preguntar solo por decisiones importantes, bloqueos o acciones irreversibles.
- Minimizar créditos: consultar solo archivos necesarios, agrupar cambios, no repetir análisis ni pruebas, evitar dependencias y servicios de pago. Preferir reglas deterministas. Avisar antes de tareas especialmente costosas.
- Aprovechar al máximo cada publicación: agrupar las correcciones y mejoras aprobadas que sean compatibles, compartir diagnóstico y pruebas de regresión, y publicar una sola versión por lote cuando sea viable. No acumular cambios urgentes ni mezclar bloques incompatibles; no ampliar el alcance sin aprobación.
- Antes de programar un bloque, auditar su funcionamiento completo, dependencias, casos límite y regresiones; definir criterios de aceptación. Para funciones críticas con servicios externos (autenticación, sincronización, recuperación), comprobar el flujo funcional de extremo a extremo con sesiones independientes y datos sintéticos autorizados contra el servicio real, además de pruebas automatizadas. No confundir simulación, despliegue o lectura del código con prueba real; no publicar si faltan criterios imprescindibles y documentar las limitaciones.
- Diseño móvil, intuitivo, minimalista, teal/coral oscuro; no saturar la pantalla.
- Proteger datos y preservar versiones, no publicar información personal ni credenciales. Mantener almacenamiento independiente.
- Ejecutar pruebas relevantes y publicar cambios aprobados cuando sea posible; verificar publicación antes de afirmarla.
- Mantener DECISIONES.md, ESTADO.md, CHANGELOG.md y README.md concisos. Comunicar versión, cambios, pruebas, limitaciones y siguiente paso.
- Al recuperar decisiones numeradas, documentar por separado las confirmadas y las que no puedan recuperarse; no interpretar letras de opciones sin su enunciado.
- Mantener la clave local existente y migraciones no destructivas; comprobar independencia por vivienda, fechas, exclusiones y actividades iniciadas.
- Mantener separada la previsión pura del estado persistente; no eliminar propuestas al recalcular. Las comidas solapadas requieren decisión expresa. Los compromisos tienen inicio y fin fijos. Probar cambios de hora, conflicto, aplazamiento y cierre antes de publicar.

- Auditar coherencia del día completo, no solo franjas aisladas; probar dependencias, modo noche, esfuerzo, carga doméstica por vivienda y tiempo personal. Las reglas son heurísticas transparentes, nunca obligaciones artificiales.

- El ocio no genera deuda. Mantener distintas las acciones aplazar, omitir y excluir. No inferir hora de despertar o duración de sueño; aprender de registros explícitos y preservar las decisiones y compromisos al acostarse.

- Planificar solo hoy y mañana. La vista previa nunca escribe sobre el estado real; conservar decisiones anticipadas y recalcular desde la hora actual. No inventar hora de despertar ni preparativos; respetar compromisos y descanso.

- No convertir propuestas automáticas intactas en deuda: aplicar la misma regla en cierre, cambio de fecha y simulación. Conservar compromisos, dependencias, avances y elecciones expresas; objetivos sin cuota obligatoria y mantenimiento según estancias declaradas por vivienda.

- Las rutinas se reservan como secuencias viables, no como actividades aisladas. Proteger comida, higiene, compromisos, trabajo y tiempo personal; no inventar trayectos ni recortar fuerza. Pole solo por indicación expresa. No copiar menús ni datos de otra app.

- Catálogo selectivo: mantener claves antiguas para historial y elecciones expresas; separar automáticas, condicionales y registros manuales. Usar ventanas y dependencias explícitas, confirmar recursos/responsabilidad por ubicación, no inferir datos ni inventar necesidades de viaje. Aprendizaje genérico de contenido libre. No contar formación profesional como trabajo sin registro explícito ni forzar ocio o autocuidado. La revisión global del planificador es un bloque distinto.

- Desde 0.3.9, no imponer límites diarios de aficiones/aprendizaje ni descanso voluntario automático; preservar pausas laborales y sueño. Priorizar compromisos, obligaciones y necesidades reales, ofrecer sesiones concretas útiles y variar por contexto. Dependencias futuras son previsión pura, no datos ni realizaciones; solo usar identificadores persistentes después de confirmación real. Probar cobertura de la tarde, energía baja, trabajo, viaje, colada y noche.

- Desde 0.3.10, respetar exactamente los 55 pasos seleccionados de rutinas personales, más el cierre derivado de ventanas. Nunca marcar pasos individuales al resolver un bloque, inferir tratamientos o crear deuda de hábitos. Las frecuencias y duraciones son orientativas y configurables por ubicación; proteger comida, entreno, compromisos y sueño.

- Desde 0.3.11, separar fases matinales solo en previsión; preservar IDs y registros reales. Priorizar persianas, apertura de ventanas y baño; la ventilación es espera concurrente con cierre dependiente. Aprender únicamente el orden de pasos intercambiables dentro de cada fase y ubicación.

- Los pasos de rutina que aparecen como actividad actual deben ofrecer los mismos controles directos que las demás actividades, con registro individual y sin completar el bloque.

- El baño de mañana tiene fase propia y es requisito del café automático. Probar huecos cortos, aplazamiento, aprendizaje, previsión y adelanto voluntario; no confundir prioridad con dependencia.

- Sincronización optativa: proyecto Supabase independiente, RLS por cuenta, solo clave publicable en cliente. Conservar almacenamiento original, copias previas y revisión condicional; no aplicar una resolución de conflicto obsoleta ni combinar IDs divergentes. No publicar datos o credenciales; probar dos dispositivos, desconexión y aislamiento antes de cambiar el protocolo.

- 0.4.0: distinguir candidato de versión publicada. La combinación de cambios requiere ancestro conocido, protección de IDs y referencias, verificación de invariantes y prueba de respuesta perdida después de un CAS real. No publicar si faltan dos navegadores independientes contra Reboot real, pruebas de reversión y aceptación de controles críticos. REST y DOM simulado no sustituyen esa puerta. Mantener rama candidata separada de main y documentar las limitaciones sin atribuir pruebas no ejecutadas.
- Las pruebas de navegador deben accionar controles reales, esperar la persistencia efectiva y la convergencia de ambos estados (no basta el indicador de sincronización). No convertir ajustes predeterminados intactos en decisiones concurrentes. Para corregir registros, conservar copia antes de modificar el historial y no alterar registros distintos de la realización corregida ni sus resúmenes derivados.

- Las correcciones del historial deben cubrir cualquier realización real, registros antiguos, cronómetros activos y días cerrados. No reconstruir atributos desconocidos; verificar restauración, dependencias, aprendizaje, sincronización y acceso visual al registro real.

- No confundir una divergencia de versiones con un fallo de conectividad. Verificar cambios concurrentes positivos y negativos; solo combinar efectos demostrablemente independientes, mostrar motivo/diferencias y proteger ambas versiones cuando no sea seguro. Mantener compromisos y propuestas diferenciados.
- La consulta de revisión remota y recuperación de foco, visibilidad y pageshow puede adoptar el patrón de sincronización de Mi aventura diaria con autorización expresa, sin trasladar código ni datos. El indicador Sincronizado exige comprobación reciente de la revisión, coincidencia persistente y adopción visual; invalidar respuestas obsoletas, no consultar en segundo plano y probar cronómetro en ambos sentidos tras suspensión.

- 0.5: aplicar las 24 decisiones de arquitectura en DECISIONES.md; navegación Hoy/Mi espacio, subviews reales, sin módulos futuros vacíos ni duplicar botones. Mantener motor y datos independientes de la navegación. No inferir ancestro por longitud de historial; recuperar solo base confirmada vinculada a cuenta/dispositivo, mostrar diferencias y conservar ambas copias. Verificar controles reales, dos siguientes, cambio de vista, conflicto sin base, recuperación y reversión.
- 0.6.0: respetar O1–O23. Separar acciones relacionadas y métrica real, importar objetivos aprobados por buzón privado aditivo por cuenta, nunca publicar metas privadas ni leer instantáneas de la usuaria. No crear objetivos ni recomendar ajustes con IA en la app; no inferir resultados. Probar límites de periodos, reversión, controles y convergencia real en ambos sentidos antes de publicar.

- 0.6.1: validar métricas diarias, mensuales únicas, grupos y mantenimiento localizado; no adivinar cifras pendientes. Probar cronómetros concurrentes y sincronización de ambos dispositivos sin duplicar jornada. No incluir contenido personal ni identificadores de cuenta en GitHub.

- 0.6.2: la hora de previsión no bloquea la elección voluntaria. Validar el inicio desde el reloj real, mantener compromisos y dependencias, sin completar otras tareas ni persistir la previsión. Probar adelanto, elección de otra pendiente y recálculo mediante controles reales.

- 0.6.3: no usar energía heredada ni estancia interior en el plan. Priorizar gimnasio por la mañana sin desplazar compromisos ni trabajo viable; ducha y arreglo posteriores. Rutina facial como tarjeta agrupada, pasos ordenados y registros independientes. Combinaciones voluntarias compatibles, sin doble tiempo principal. Preferencias y duración aprendidas localmente; límites reales, no deuda de hábitos.

- 0.6.4: estabilización exclusiva; indexar historial y reutilizar cálculos dentro de una previsión pura, sin cachés persistentes. Todos los inicios respetan compromiso y salida real; las preferencias de sueño orientan y avisan sin imponer la hora recomendada. Los pasos aplazados no retienen los demás. No alterar mediciones reales ni sincronización.

- 0.7.0: alimentación y compra sin datos privados en GitHub. Recetario importado explícitamente en la cuenta/dispositivo; código y pruebas solo sintéticos. Inventario por domicilio, movimientos reversibles, distinguir desconocido de agotado y cocinar de comer. No inferir seguridad alimentaria ni imponer restricciones a la ingesta. Los cambios concurrentes del bloque de alimentación se tratan como una unidad para no mezclar movimientos incompatibles. Cache offline solo de archivos públicos, nunca API o datos privados.

- 0.9.0: pantallas y controles de presentación, no cambiar reglas de planificación, datos ni confirmaciones existentes. Teal/coral, solo oscuro, acceso a módulos reales, contraste y navegación móvil/teclado.

- 0.9.1: auditorías selectivas basadas en riesgos, jornadas sintéticas y controles reales; agrupar errores y mejoras menores compatibles. Consultar cambios importantes o contradictorios; preservar datos y reglas vigentes.

- 0.10.0: un único motor de previsión y prioridad acotada; comprobar el día completo antes de aceptar una reserva de fuerza. No alterar duración, trasladar ni registrar automáticamente una sesión; decisiones explícitas del día antes del equilibrio semanal, sin invadir trabajo viable, necesidades básicas ni compromisos. No ampliar la edición de avances ni el esquema.

- 0.11.4: reutilizar inicio voluntario en próximas/plan/pendientes y selector. Revalidar hora y estado; comparar previsiones puras al cambiar de orden, preservar comidas, dependencias, entreno viable, pausas y trabajo viable. Sin cambios de esquema o sincronización.

- 0.11.5: distinguir desayuno ligero en curso de desayuno completo; inicio voluntario del ligero solo con secuencia matinal viable y protección 0.11.4. Preparación normal junto a su desayuno, no duplicar comidas ni inventar realizaciones. Reutilizar duración aprendida.


- En el inicio voluntario, no usar listas negras de categorías ni confundir una hora calculada con un requisito físico. Validar adelanto, pronóstico durante el cronómetro y dependencias con escenarios sintéticos, incluyendo pantalla móvil estrecha.

- Las filas flexibles deben conservar un acceso visible a adelantar incluso cuando el motor lo bloquea. Validar los controles a la hora real de cada incidencia; una previsión sin error no demuestra que la acción esté disponible.

- Desde 0.12.0, distinguir previsión orientativa de elección manual. Comidas, descanso, objetivos, horarios laborales y orden recomendado no vetan una elección; informar impactos, respetar compromisos fijos y requisitos físicos reales, y conservar pendientes. No insertar descansos automáticos.

- Probar que una actividad debida nunca se oculta en el mismo día únicamente por no caber en una recomendación temporal. Contrastar creación, previsión, pendientes, inicio manual, cierre y repetición. Después de trabajo preferir una actividad distinta viable, sin imponer descanso ni impedir inicio manual.

- 0.12.3: probar cambios de fecha, omisiones, nuevas idas tras regreso, huecos laborales breves y solapamientos con hora fija; conservar historial y objetivo real, no inventar calendarios comerciales.

- 0.12.4: comprobar secuencias recomendadas sin bloquear elección manual, esperas reales y aviso de cierre; conservar registros de autocuidado, evitar duplicidad de pasos y duración; preparación de compromisos explícita y sin inferencia.

- 0.12.5: comprobar avance parcial, reanudación, cambio de hora y eliminación de preparativos; los registros históricos permanecen intactos.

- 0.12.6: probar saldo laboral con cambio de fecha/objetivo en curso, edición de preparación, aviso sin hueco y deshacer registros compuestos nuevos y antiguos sin borrar registros independientes. Remapear referencias de registros compuestos al combinar estados.

- 0.12.7: comprobar frontera de fecha y vista previa sin deuda de hábitos/ocio/aprendizaje; preservar avances en historial y obligaciones. Derivar fases físicas de registros reales, no de tareas presentes; omitir no cierra un ciclo y confirmar no inventa duración. Probar colada, ventilación, remojo, ubicación, aviso y controles reales.

- 0.12.8: no confundir aplazar con rechazar ni el paso del reloj con completar alternativas; dos actividades distintas reales desbloquean la recomendación de ocio/aprendizaje (proyección pura por separado). Repetición voluntaria siempre, automática solo con objetivo pendiente; franja flexible solo en frecuencias de bajo impacto. Probar prioridad tras trabajo, tramos parciales, exceso de duración y conservación de compromisos.

- 0.12.9: mantener fases de colada ligadas a sus realizaciones, no inferir fin físico por reloj; no imponer salidas de ocio ni agrupaciones de autocuidado.

- 0.12.10: una revisión doméstica nunca equivale a realización; distinguir disponibilidad manual de deuda. Las aficiones continuables conservan progreso parcial voluntario, no los saldos de trabajo ni los hábitos diarios.

- 0.13.2: mantener estado actual y sesión en sus claves; material de recuperación IndexedDB, migración transaccional y copias discrepantes protegidas. Nunca eliminar originales hasta confirmar el destino, ni enviar un CAS sin persistir el envío en vuelo. Probar cuota real, fallo de migración, recarga, deduplicación y dos dispositivos antes de modificar esta persistencia.

- Economía: operaciones en céntimos, saldo observado independiente de movimientos; transferencia única, no inventar ajustes ni compensar descuadres entre cuentas. Bloque atómico en sincronización; PIN de interfaz sin afirmar cifrado; exportación requiere PIN. Probar con dos navegadores y cuenta sintética, datos privados nunca en GitHub.

- 0.14.1: mantener previsiones separadas de apuntes reales, vinculación única por ocurrencia, presupuesto cerrado congelado y deuda confirmada manualmente. No inferir capital, cuotas ni TIN; probar correcciones, transferencias, gastos extraordinarios y sincronización.

- 0.14.2: historial económico por fecha de confirmación, no inventar observaciones ni usar futuras para un mes anterior. Gráficas sin importes cuando están ocultos; previsión separada de historial y configuración inicial atómica solo en módulo vacío. Conservar historia de revisión financiera y no duplicar actividades.

- 0.15.0: preparación explícita por nivel; no bloquear elecciones por reservas de preparación. Probar víspera, trayectos, margen, reutilización, registros individuales, cancelación, edición, reducción, aprendizaje y compatibilidad de compromisos antiguos.


- Una actividad por comida con preparación adicional (receta si consta; desayuno 10, almuerzo 5, comida 30, merienda 5, cena 20 minutos). Mantener desayuno ligero y completo y almuerzo tras entrenamiento matinal; preservar intervalos vigentes, citas, historial y cronómetros. Sin nueva gestión de comida ya preparada; se conservan elecciones anteriores. Comidas sin hueco pendientes y aviso con conflicto, hora manual de hoy y recálculo. Aplazar hoy recalcula y conserva la tarea; retirar «No hace falta» del menú doméstico sin borrar valoraciones históricas. Sin cambios de protocolo ni acceso a datos personales.
