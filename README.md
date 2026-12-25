# Reboot 0.1.0
Asistente personal de vida. Aplicación estática propia, sin dependencias, servicios de pago ni datos de otra aplicación.
## Ejecutar
Desde la raíz: `python3 -m http.server 8000`, abrir http://localhost:8000. Requiere navegador moderno. Las actividades se guardan en localStorage bajo reboot:state:v1; no se envían a ningún servidor. Si borras datos del navegador, se pierden; sin sincronización todavía.
## Pruebas
Node 20+: `npm test`. No requiere instalación.
## Publicar
Repositorio GitHub independiente nuskis/reboot, rama main. GitHub Pages: Settings → Pages → Deploy from a branch → main / (root). Solo código genérico, ninguna información privada. No usar la web anterior.
## Estructura
index.html y style.css: interfaz; app.js: interacción; core.js: lógica pura y persistencia; tests/: pruebas. Consultar DECISIONES.md y ESTADO.md antes de ampliar alcance.
