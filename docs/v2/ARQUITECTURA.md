# ARQUITECTURA (v2, en construcción)

Hosting estático (GitHub Pages) + PWA con service worker propio. Lo que necesita servidor va a Supabase (Edge Functions), nunca claves en el cliente.

```
js/ (DOM vanilla, pantallas, sesión, pareja)   css/styles.css
        │ usa
src/engine   generate → validate → duration     (puro, determinista, probado)
             limits (limitaciones declaradas → ejercicios omitidos)
             progression, logs, couple, calendar
src/store    repo (localStorage) · service.todayPlan  (regenera programas antiguos)
src/analysis MediaPipe sobre fotos + informe (Edge Function)
src/music    Drive → caché IndexedDB
src/cloud    Supabase (sincronización con RLS)
```

## Motor de rutinas (Etapa 1)
1. `buildDay` elige calentamiento y ejercicios de fuerza. La selección es secuencial (igual que antes). Si queda una ranura vacía, un emparejamiento máximo reasigna ejercicios entre ranuras. Si aun así faltan, el calentamiento cede ejercicios.
2. `validateDay` verifica el bloque principal: no vacío, todo dentro del objetivo del día y que cubre el grupo principal. Con error, el día es `insuficiente` y no lleva bloque principal.
3. `duration.planMinutes` calcula minutos reales (intro, series, descansos, transiciones de 10 s).
4. El día lleva `status`, `issues`, `notes` (en español, con alternativas) y `estMin`. La pantalla del plan muestra las notas.

## BULL VISION y BULL MEMORY (Etapa 2)
- `src/vision/`: `geometry` (ángulos, índices), `signal` (suavizado mediana+EMA), `exercises` (umbrales por ejercicio), `counter` (máquina de estados con histéresis; pura y probada), `synth` (secuencias etiquetadas), `pose` (PoseLandmarker VIDEO, lite+GPU → lite+CPU → full+CPU), `perf` (fps/latencia), `draw` (esqueleto), `runner` (cámara + bucle + apagado).
- `js/vision-ui.js`: pantalla a viewport completo (patrón de `#cam-root`) con navegación por flechas/Enter/Atrás.
- `src/memory/db.ts`: Dexie; todas las consultas filtran por `profile`.

## Próximas etapas (ver ROADMAP.md)
`src/vision` (Pose Landmarker en un Worker, máquinas de estado por ejercicio) · `src/memory` (Dexie) · `src/coach` · `src/voice` · `src/connect`.
