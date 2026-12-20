# Fase 5 · Medición — plan
Spec: `docs/superpowers/specs/2026-12-20-fase5-medicion-design.md`. TDD, commit por paso.
1. `src/analysis/metrics.ts`: `rowWidths`, `bodyHeight`, `frontMetrics`, `sideMetrics`, `indices`, `variation` (puros) + tests con máscaras sintéticas.
2. `src/analysis/quality.ts`: `validatePhoto(landmarks, view)` → `{ok, reasons[]}` + tests.
3. `src/analysis/worker.ts` + `detect.ts`: MediaPipe, modelo en `public/models/`; contrato `analyzePhoto(bitmap, view)`.
4. Store: `Measurement` en `Repo` (local), id/updatedAt, merge; `cloud` push/pull de métricas; migración 0003 + RLS test; borrar medición.
5. UI Nueva medición (cámara, silueta, temporizador, QR) y Mi evolución; PROGRESO deja de ser "fase 5".
6. README, build, e2e Playwright con imágenes de prueba.
