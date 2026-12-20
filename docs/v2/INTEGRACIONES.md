# INTEGRACIONES — investigación y decisiones (Fase 1)

Datos tomados del registro de npm el 2026-12-20 (licencia, última publicación, peso descomprimido, dependencias directas). La API de GitHub de terceros no estaba disponible en la sesión, por lo que **no** se midieron estrellas, issues ni commits; la columna "actividad" usa la fecha de la última versión publicada.

| Proyecto | Licencia | Última versión | Peso | Dependencias | Decisión |
|---|---|---|---|---|---|
| `@mediapipe/tasks-vision` (google-ai-edge/mediapipe) | Apache-2.0 | 1.5.0 · 2026-12-18 | 67 MB en node_modules (WASM y modelos se cargan aparte) | 0 | **Ya instalado.** Base de BULL VISION (Pose Landmarker, delegado GPU). |
| `mediapipe-samples-web` | Apache-2.0 (ejemplos) | — | — | — | Solo referencia de uso; no es dependencia. |
| `@tensorflow/tfjs` + `pose-detection` | Apache-2.0 | 4.22.0 · 2024-10; pose-detection 2.1.3 · 2023-08 | 144 MB / 1,5 MB | 11 / 2 | **Descartado**: más pesado, sin mantenimiento reciente y redundante con MediaPipe. |
| `dexie` | Apache-2.0 | 4.4.7 · 2026-10 | 3 MB | 0 | **Recomendado para BULL MEMORY** (IndexedDB con esquema y migraciones). |
| `idb` | ISC | 8.0.4 · 2026-10 | 81 KB | 0 | Alternativa mínima; no se usa si entra Dexie. |
| `three` | MIT | 0.187.0 · 2026-10 | 20 MB | 0 | **Descartado por ahora**: no hace falta 3D; los avatares son imágenes. |
| `echarts` | Apache-2.0 | 6.1.0 · 2026-05 | 58 MB (se importa por módulos) | 2 | Candidato para gráficos de PROGRESO (Fase 8), con importación parcial. Alternativa sin dependencia: SVG propio (ya hay gráficos en `src/analysis/evolution.ts`). |
| `@supabase/supabase-js` | MIT | 2.120.1 · 2026-12 | 0,7 MB | 5 | **Ya instalado.** Sincronización y Edge Functions. |
| `peerjs` | MIT | 1.5.5 · 2025-06 | 2 MB | 4 | Candidato para BULL CONNECT. Requiere servidor de señalización (el de la nube pública de PeerJS es gratuito pero compartido). |
| `simple-peer` | MIT | 9.11.1 · 2022-02 | 158 KB | 7 | Descartado (sin mantenimiento). |
| `howler` | MIT | 2.2.4 · 2023-09 | 311 KB | 0 | **Ya instalado.** Estable, sin cambios necesarios. |
| `workbox-*` | MIT | 7.4.1 · 2026-05 | 0,5 MB | 2–37 | **No se adopta**: el service worker actual (`scripts/sw.template.js`) es propio, pequeño y probado, con precarga de 190 archivos y `skipWaiting`. |
| `@playwright/test` | Apache-2.0 | 1.66.1 · 2026-12 | 28 KB (+ navegador) | 1 | Ya se usa vía scripts `e2e/*.cjs` con Playwright global; pasar a `@playwright/test` es una mejora pendiente. |
| `yuhonas/free-exercise-db` | Unlicense | datos | — | — | Solo datos (instrucciones); sus imágenes son 2 cuadros, bajo el mínimo de 6. |

## Alternativas buscadas por categoría
No se pudo recorrer GitHub con su API desde esta sesión. Quedan **sin evaluar con datos reales**: proyectos de "AI fitness trainer", "rep counter", "form assessment", "WebRTC remote" y "Smart TV fitness". Criterio para evaluarlos cuando haya acceso: licencia permisiva, actividad en los últimos 12 meses, ejecución local en navegador, peso, y que no exijan suscripción. Hasta entonces, la decisión es **no agregar dependencias** más allá de Dexie (Fase 5) y, si se hace BULL CONNECT, PeerJS.

## Conjunto mínimo elegido
MediaPipe Pose Landmarker (ya incluido) · Dexie (Fase 5) · PeerJS o canal Supabase Realtime (Fase 4, por decidir) · Web Speech API (nativa, Fase 7). Sin costos de suscripción.
