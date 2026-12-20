# PRUEBAS

## Etapa 1 — generador de rutinas (resultados reales, 2026-12-20)
- `npx vitest run`: **374 pruebas pasan** (337 anteriores + 37 nuevas en `src/engine/routine-matrix.test.ts`). 
- `node --test tests/pair.test.mjs tests/session.test.mjs`: 24 pasan.
- La matriz prueba 2 perfiles × 6 equipamientos × 2 niveles × 4 semanas con estas reglas: estado definido en todo día de entrenamiento, bloque principal sin ejercicios fuera del objetivo y que cubre el grupo principal, sin repetidos, solo equipo disponible, duración coherente.
- Reproducción del problema original (MEMO · lunes · sin mancuernas): antes `FUERZA: superman`, 16 min · ahora `flexiones + superman`, estado `reducida`, nota con lo que falta y las opciones.

## Qué NO está probado todavía
- Nada del reconocimiento por cámara (aún no implementado en esta rama).
- Ni la TV ni el celular reales.
