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
