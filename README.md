# Filadelfia · app web instalable

La app de la Iglesia Bautista Filadelfia de La Florida (San Pedro 352). Es una PWA: se abre desde un enlace y se instala en la pantalla de inicio. Sin servidor, sin cuentas y gratis en GitHub Pages.

## Cómo cambiar el contenido
Todo está en `data/contenido.json`. Se edita, se sube a GitHub y la app se actualiza sola.
- `avisos`: lo primero que se ve en Inicio, a todo el ancho y cambiando cada 6 segundos. Cada aviso es una **imagen de 1080 × 1350 px (4:5)** (si es de otro formato, se ve entera y el sobrante se rellena con la misma imagen difuminada), igual que las publicaciones de Instagram (`Redes/KIT-FILADELFIA/10-Anuncios/publicaciones`): `{ "id": "...", "imagen": "img/avisos/nombre.jpg", "alt": "texto que dice el aviso", "hasta": "2026-12-19" (opcional: el último día que se muestra) }`. Guardar la imagen en `img/avisos/`. Dejar el logo arriba, el texto importante lejos de los bordes (unos 80 px libres en cada borde). También se acepta un aviso solo de texto: `{ "titulo", "acento", "texto", "tono": "azul|dorado|naranja|rojo" }`.
- `reuniones`: horarios semanales (`dia` 0 = domingo … 6 = sábado).
- `cambios`: cambios de una fecha puntual (feriados, Navidad): `{ "fecha": "2026-12-24", "reunion": "oracion-jue", "suspendida": true, "nota": "Nochebuena" }`. En `reunion` va el `id` de la reunión, o `"*"` para todas las de ese día. Para mover la hora: `"hora": "19:00"` en vez de `suspendida`. `nota` es opcional. Se ven en Inicio y en Horarios, y la portada deja de anunciar lo suspendido.
- `eventos`: `{ "id": "...", "titulo": "...", "fecha": "2026-12-20", "hora": "18:00", "lugar": "...", "detalle": "...", "area": "jovenes" }`.
- `turnos`: `roles` y `semanas` con `asignaciones`.
- `cumpleanos`: `{nombre, dia, mes}`. Pedir permiso a cada persona antes de publicarlo.
- `predicas`: `{id, fecha, titulo, predicador, pasaje, youtube}` (id o enlace del video).
- `muro`: peticiones aprobadas por el equipo de oración: `{id, fecha, texto, autor}`.
- `versiculos`: los del día, `{ref, texto}`. `comisiones`: `{nombre, detalle, color}`.
- `alabanza`: `videos` (`{titulo, detalle, youtube}`), `listas` (`{titulo, detalle, url}`; la primera es la del botón YouTube) y `domingo` (`fecha` y `canciones`; se muestra solo si hay canciones y no ha pasado la fecha). **Los ensayos no se publican**: son solo para el ministerio. `jovenes`: `devocional` (con `lecturas`: `{ref, para}`; las citas se enlazan solas a la Biblia) y `pregunta`.
- `iglesia.whatsapp`, `correo` y `ofrendas`: vacíos a propósito. Al completarlos aparecen los botones.

- `misiones`: `titulo`, `acento`, `anio`, `destino`, `fechas` (texto libre, por ejemplo `"Del 8 al 15 de febrero"`; vacío dice «Fecha por confirmar»), `resumen`, `pasos` (`{fecha, titulo, lugar, detalle}`) `versiculo`, `oracion` (lista de motivos) y `videos` (`{titulo, detalle, youtube}`). Los `pasos` pasan solos de «Lo que viene» a «Así nos hemos preparado» cuando llega su fecha.
- `organizaciones`: `femenil` y `ninez`, cada una con `resumen`, `lecturas` (`titulo`, `detalle`, `lista` de `{ref, para}`) y `versiculo`.
- **Eventos por organización:** con `"area"` igual a `jovenes`, `femenil`, `ninez` o `misiones`, el evento sale en Horarios y también en esa zona.

**Después de editar, abrir la app con `?revisar`**: Inicio dice si algo quedó mal escrito (una fecha, una hora, un `id` que no existe). Lo que está mal se salta y el resto de la app sigue funcionando. Las fechas van como `2026-12-24` y las horas como `18:00`.

`?demo` en la dirección carga datos de ejemplo (`data/demo.json`) para ver cómo queda.

## Prédicas nuevas
`python3 tools/predicas.py` muestra los cultos del canal que faltan y `python3 tools/predicas.py --poner` los agrega. Después hay que publicar. Predicador y pasaje se escriben a mano.

## Qué NO hace (sin servidor)
- Notas, peticiones, lecturas y versículos guardados quedan solo en el teléfono de cada persona. En Más > Ajustes se puede guardar y recuperar una copia.
- El muro de oración es moderado: las peticiones llegan por WhatsApp o compartir; el equipo las publica en `muro`.
- Sin notificaciones push (en iPhone exigen instalar la app y un servidor).

## Probar en el computador
`python3 -m http.server 8791` y abrir http://localhost:8791/?demo

Versículos: Reina-Valera 1960. Marca y tipografías del kit de la iglesia.

## Dirección
https://iglesia-filadelfia.github.io/filadelfia-web/ (repo `iglesia-filadelfia/filadelfia-web`). La anterior, `felipealarcn.github.io/filadelfia-web/`, sigue andando con el mismo código y avisa de la mudanza. Publicar en las dos: `git push origin HEAD:main` y `git push anterior HEAD:main`.

## Al publicar
Subir el número de `VERSION` en `sw.js` y agregar ahí los archivos nuevos del armazón. Si no hay avisos vigentes, Inicio muestra la portada del próximo domingo por sí sola.

## Aspecto
El de los afiches: crema plano, Bricolage condensada en mayúsculas con una palabra en Instrument Serif cursiva, horas grandes en dos columnas. Sin sombras ni difuminados. `img/portada.jpg` es la foto de la congregación usada en el afiche de la Avanzada.

**Portada:** `img/portada.jpg` (pantallas anchas) y `img/portada-m.jpg` (teléfonos, 900 px, más liviana). Si se cambia la foto, cambiar las dos.

**Seguridad:** `index.html` trae una regla (Content-Security-Policy) que solo deja cargar cosas de la propia app y de YouTube. Si algún día se usa otro servicio, hay que agregarlo ahí. No usar `onclick=` ni `onerror=` dentro del HTML: quedan bloqueados.

**Colores por organización:** al entrar a una zona, toda la app toma su color. Parte del oficial del corazón de cada logo, pero más apagado. Letra y logo van en blanco; sobre fondo claro con letra negra, el logo negro (`-negro.png`). Los oficiales son: Jóvenes `#FF9015`, Femenil `#ED40A9`, Niñez `#70D44B`, Misiones `#F32735`, Alabanza `#8C98A4`. Se cambian al final de `css/app.css` (`[data-zona]`).
