# Imágenes de ejercicios

Fuente actual: **yuhonas/free-exercise-db** (dominio público, Unlicense). 2 cuadros por ejercicio, en bucle en la tarjeta del ejercicio.

- Regenerar: `npm run exercises` (descarga el dataset, copia solo las imágenes usadas a `public/exercises/img/` y escribe `src/data/exercise-media.json`).
- Prioridad en pantalla: avatar → GIF (si existe) → imágenes → silueta.
- Los avatares quedan solo en banners, menú y celebración.

## GIFs de Gym visual (hasaneyldrm/exercises-dataset)
El `NOTICE.md` de ese repo indica que los GIF son © Gym visual, incluidos solo con permiso para ese repo, y que clonarlo no otorga licencia sobre los medios. Como este repo y el sitio son públicos, **no se incluyen**. El campo `gif` del JSON queda en `null`. Para activarlos hay que obtener licencia propia de Gym visual (o mantener el repo privado) y colocar los GIF en `public/exercises/gif/`.
