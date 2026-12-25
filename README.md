# Reboot 0.3.1
Asistente personal de vida. Aplicación estática propia, sin dependencias, servicios de pago ni datos de otra aplicación.
## Ejecutar
Desde la raíz: `python3 -m http.server 8000`, abrir http://localhost:8000. Requiere navegador moderno. Las actividades se guardan en localStorage bajo reboot:state:v1; no se envían a ningún servidor. Si borras datos del navegador, se pierden; sin sincronización todavía.
## Pruebas
Node 20+: `npm test`. No requiere instalación.
## Publicar
Repositorio GitHub independiente nuskis/reboot, rama main. GitHub Pages: Settings → Pages → Deploy from a branch → main / (root). Solo código genérico, ninguna información privada. No usar la web anterior.
## Estructura
index.html y style.css: interfaz; app.js: interacción; core.js: lógica pura y persistencia; catalog.js: catálogo y ubicaciones; planner.js: motor de previsión determinista; tests/: pruebas. Consultar DECISIONES.md y ESTADO.md antes de ampliar alcance.

## Contexto diario
Al abrir un nuevo día, responde ubicación, trabajo y entrenamiento; puedes modificar las respuestas desde «Editar día». El catálogo genérico crea automáticamente propuestas que cumplen el contexto, sin duplicarlas. Las tareas domésticas de cada vivienda mantienen identificadores, frecuencia e historial propios; fuera de ambas no aparecen entre propuestas. Las tareas incompatibles se conservan para cuando vuelva a corresponder. Las actividades manuales existentes conservan su ubicación. Los registros antiguos no se reasignan a una vivienda sin evidencia. Las duraciones y frecuencias iniciales son orientativas: no se genera una agenda rígida ni se impone el cumplimiento de todas las actividades.

## Planificación adaptativa
La app lee el reloj local y calcula el día desde la hora actual, reservando compromisos de horario fijo mediante «+ Plan». Solo muestra la actividad actual y tres siguientes. «Ya he hecho…» registra una actividad del catálogo; «Aplazar» conserva el pendiente y busca el siguiente hueco. En Preferencias se puede ajustar el descanso, la energía y los minutos de trabajo previstos. Las franjas de comida y las duraciones iniciales son orientativas; si el almuerzo o merienda se acerca demasiado a la comida o cena, Reboot pide decidir si se omite la intermedia o se mantienen ambas. Cerrar el día respeta compromisos pendientes y permite reabrirlo. El cierre y el cambio de fecha recalculan recurrencias sin arrastrar comidas antiguas. La previsión usa registros locales, no APIs ni servicios externos. La agenda de compromisos solo admite hoy.

### Franjas de comidas
Los horarios son ventanas de propuesta, no indicaciones alimentarias. El fin de la franja admite una extensión máxima orientativa de 60 minutos para comidas principales y 30 para intermedias; la actividad debe caber antes del límite y del descanso. Una ingesta pasada no se propone ni bloquea la siguiente; si estaba pendiente se conserva sin marcarla hecha, y puede registrarse mediante «Ya he hecho…». Los conflictos solo se consultan cuando ambas ingestas son todavía viables. Una preparación caducada nunca desplaza la siguiente comida.
