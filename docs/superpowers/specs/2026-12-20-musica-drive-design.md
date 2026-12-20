# Música desde Google Drive (reemplaza YouTube/Spotify) — Diseño corto

Aprobado por Memo el 2026-12-20.

## Intención
La música de BRHAMA BULL sale de MP3/M4A propios en Google Drive, descargados al dispositivo y reproducidos siempre desde la caché local (sin internet). Se elimina por completo YouTube, YouTube Music y Spotify.

## Metas
- Sincronizar dos carpetas de Drive (MEMO, JAHZIEL) con un botón "SINCRONIZAR MÚSICA" en Ajustes.
- Reproductor propio (howler.js) montado en la raíz, fuera del router.
- Cola: perfil → tema-entrada, luego playlist aleatoria. PAREJA → tema MEMO, tema JAHZIEL, mezcla aleatoria de ambas carpetas.
- Sesión funciona igual con caché vacía (solo pitidos).

## No metas / anti-metas
- Sin links públicos, sin Supabase para tokens, sin transmitir audio entre dispositivos.
- Sin IDs de carpeta en el código.

## Restricciones
- Scope `drive.readonly` (Google no ofrece uno limitado a carpetas): el límite a las dos carpetas lo impone la app, que solo consulta esos parentId. App en modo prueba, Memo como usuario autorizado.
- Token GIS (~1 h) solo en memoria; nunca en Supabase, logs ni storage.
- No corre dentro del artefacto de claude.ai (sin OAuth, Drive API ni service worker): se construye como proyecto Vite + React + TS que Memo aloja.

## Enfoques considerados
1. **Cache Storage + índice en IndexedDB (elegido).** Simple, offline, borrado por archivo.
2. Todo en IndexedDB como blobs: un solo almacén, pero más pesado con archivos grandes.
Dispositivo: el celular es la app (login, sync, caché, reproducción) y el TV muestra la pantalla duplicada en horizontal. La UI necesita controles táctiles además de teclado/flechas.

## Decisiones
- Sync: lista con `files.list` por parentId; descarga solo lo nuevo o con `modifiedTime` distinto; borra de la caché lo que ya no está en Drive. Muestra "N de M canciones" y espacio usado. `navigator.storage.persist()`.
- Formatos mp3 y m4a. "tema-entrada*": si hay varios, el primero alfabéticamente.
- PAREJA: los temas de entrada no se repiten en la mezcla posterior.
- Ducking al 30 % durante cuenta 3-2-1 y pitidos; crossfade 1 s; Media Session API.
- Recuerda última canción y posición por perfil (localStorage).
- Config en `.env` (`VITE_GOOGLE_CLIENT_ID`, `VITE_DRIVE_FOLDER_MEMO`, `VITE_DRIVE_FOLDER_JAHZIEL`) y/o `household_settings`.
- Docs: actualizar SPEC.md §4, §5, §8, §12, §14 y CLAUDE.md en Drive y en el esqueleto del zip; quitar `theme_song_video_id`, `music_playlist_url`, `couple_theme_video_ids` y la fase Spotify.
- Tests (TDD): `syncPlan` (descargar/mantener/borrar) y `buildQueue` (perfil y pareja).

## Para el constructor
Diseño del mini reproductor (barra superior, colores del perfil, nota musical o portada embebida), pantalla Ajustes y migración a Vite quedan a criterio, siguiendo las maquetas. Hoy cada carpeta solo tiene `tema-entrada.mp3`.
