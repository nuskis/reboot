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
