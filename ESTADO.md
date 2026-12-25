# Estado
Versión 0.3.0 — bloque 2. Motor diario adaptativo, reloj local, previsión de horarios, compromisos de hoy, huecos/avances parciales, preferencias de sueño y energía, comidas y dependencias, consulta ante conflictos, registro de catálogo, aplazamiento automático persistente y cierre reversible. Contexto y catálogo por vivienda, exclusiones, temporizador, historial y datos de versiones anteriores conservados.
Pruebas: 33 automatizadas (18 de regresión, 14 de lógica del bloque 2 y 1 de interacción con DOM simulado).
Limitaciones: almacenamiento local; estimaciones y aprendizaje iniciales; no sincronización, compensación laboral semanal ni calendario externo. Las reglas de comida/sueño son orientativas; los conflictos se consultan. Las decisiones históricas no recuperadas siguen indicadas en DECISIONES.md.
Siguiente paso: usar con días reales, ajustar las reglas de selección y resolver incidencias observadas antes de ampliar alcance.
