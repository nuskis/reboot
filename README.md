# Reboot 0.2.0
Asistente personal de vida. Aplicación estática propia, sin dependencias, servicios de pago ni datos de otra aplicación.
## Ejecutar
Desde la raíz: `python3 -m http.server 8000`, abrir http://localhost:8000. Requiere navegador moderno. Las actividades se guardan en localStorage bajo reboot:state:v1; no se envían a ningún servidor. Si borras datos del navegador, se pierden; sin sincronización todavía.
## Pruebas
Node 20+: `npm test`. No requiere instalación.
## Publicar
Repositorio GitHub independiente nuskis/reboot, rama main. GitHub Pages: Settings → Pages → Deploy from a branch → main / (root). Solo código genérico, ninguna información privada. No usar la web anterior.
## Estructura
index.html y style.css: interfaz; app.js: interacción; core.js: lógica pura y persistencia; catalog.js: catálogo y ubicaciones; tests/: pruebas. Consultar DECISIONES.md y ESTADO.md antes de ampliar alcance.

## Contexto diario
Al abrir un nuevo día, responde ubicación, trabajo y entrenamiento; puedes modificar las respuestas desde «Editar día». El catálogo genérico crea automáticamente propuestas que cumplen el contexto, sin duplicarlas. Las tareas domésticas de cada vivienda mantienen identificadores, frecuencia e historial propios; fuera de ambas no aparecen entre propuestas. Las tareas incompatibles se conservan para cuando vuelva a corresponder. Las actividades manuales pueden etiquetarse con vivienda al crearlas. Los registros antiguos no se reasignan a una vivienda sin evidencia. Las duraciones y frecuencias iniciales son orientativas: no se genera una agenda rígida ni se impone el cumplimiento de todas las actividades.
