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
