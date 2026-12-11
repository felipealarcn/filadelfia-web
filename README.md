# Filadelfia · app web instalable

La app de la Iglesia Bautista Filadelfia de La Florida (San Pedro 352). Es una PWA: se abre desde un enlace y se instala en la pantalla de inicio. Sin servidor, sin cuentas y gratis en GitHub Pages.

## Cómo cambiar el contenido
Todo está en `data/contenido.json`. Se edita, se sube a GitHub y la app se actualiza sola.
- `avisos`: las tarjetas grandes de Inicio (`tono`: azul, dorado, naranja o rojo).
- `reuniones`: horarios semanales (`dia` 0 = domingo … 6 = sábado).
- `eventos`: `{id, titulo, fecha "2026-12-20", hora "18:00", lugar, detalle, especial, area}`.
- `turnos`: `roles` y `semanas` con `asignaciones`.
- `cumpleanos`: `{nombre, dia, mes}`. Pedir permiso a cada persona antes de publicarlo.
- `predicas`: `{id, fecha, titulo, predicador, pasaje, youtube}` (id del video).
- `muro`: peticiones aprobadas por el equipo de oración.
- `alabanza.domingo.canciones` y `jovenes` (devocional, pregunta).
- `iglesia.whatsapp`, `correo` y `ofrendas`: vacíos a propósito. Al completarlos aparecen los botones.

`?demo` en la dirección carga datos de ejemplo (`data/demo.json`) para ver cómo queda.

## Qué NO hace (sin servidor)
- Notas, peticiones y versículos guardados quedan solo en el teléfono de cada persona.
- El muro de oración es moderado: las peticiones llegan por WhatsApp o compartir; el equipo las publica en `muro`.
- Sin notificaciones push (en iPhone exigen instalar la app y un servidor).

## Probar en el computador
`python3 -m http.server 8765` y abrir http://localhost:8765/?demo

Versículos: Reina-Valera 1960. Marca y tipografías del kit de la iglesia.
