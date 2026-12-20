# PRUEBAS

## Etapa 1 — generador de rutinas (resultados reales, 2026-12-20)
- `npx vitest run`: **374 pruebas pasan** (337 anteriores + 37 nuevas en `src/engine/routine-matrix.test.ts`). 
- `node --test tests/pair.test.mjs tests/session.test.mjs`: 24 pasan.
- La matriz prueba 2 perfiles × 6 equipamientos × 2 niveles × 4 semanas con estas reglas: estado definido en todo día de entrenamiento, bloque principal sin ejercicios fuera del objetivo y que cubre el grupo principal, sin repetidos, solo equipo disponible, duración coherente.
- Reproducción del problema original (MEMO · lunes · sin mancuernas): antes `FUERZA: superman`, 16 min · ahora `flexiones + superman`, estado `reducida`, nota con lo que falta y las opciones.

## Etapa 2 — BULL VISION v1 + BULL MEMORY (resultados reales, 2026-12-20)
- Pruebas unitarias: `src/vision/counter.test.ts` (26), `perf.test.ts` (3), `src/memory/db.test.ts` (7).
- e2e `e2e/vision.cjs` (Chromium con cámara falsa): menú → cámara → carga del modelo → corrección manual → terminar → guardado → historial; verifica que las pistas de la cámara quedan en `ended` al terminar, que Atrás/Cerrar funcionan y que los registros quedan solo en el perfil MEMO. **Todo OK.**
- Latencia medida en el e2e: ~400–1500 ms por cuadro, 4–6 fps, `lite/GPU`. **No representativa**: es Chromium sin cabeza con GPU por software (SwiftShader). En un celular o una TV reales no está medida.

### Evaluación del contador — SINTÉTICA, no es video real
`npm run vision-eval` (20 series × 10 repeticiones por escenario, semillas fijas; detalle en `docs/v2/vision-eval.json`). Las secuencias son ángulos articulares generados con ruido, pérdidas, oclusiones y vibración; **no demuestran precisión con personas reales**. Cuesta ~1–3 µs por cuadro.

| Resultado | Sentadilla | Curl |
|---|---|---|
| Repeticiones esperadas (11 escenarios) | 2200 | 2200 |
| Contadas de más (falsos positivos) | 0 | 0 |
| Perdidas | 0 | 27 |

Fallos reales encontrados (no se retocó el umbral para ocultarlos):
- Curl con ruido de 6°: pierde 6 de 200 (15/20 series exactas); las perdidas aparecen como "parciales".
- Curl con oclusión de 300 ms justo en el punto bajo: pierde la repetición ocluida en cada serie (20/200). Es una decisión conservadora: si no se ve la profundidad, no se cuenta.
- Curl a 10 fps: pierde 1 de 200.
- Con 3 parciales por serie, los 60 parciales se detectan y ninguno se cuenta como completo (ambos ejercicios).

## Etapa 3 — saltos de tijera, flexiones, puente de glúteos, calibración (2026-12-20)
- Ejercicios nuevos con el mismo motor: saltos (elevación del brazo, **no verifica la apertura de piernas**), flexiones (ángulo del codo, cámara de lado), puente (ángulo de cadera, cámara de lado).
- Calibración por persona: dos capturas de 3 s (posición inicial y punto más profundo); se rechaza si el rango es < 30° o hay pocas muestras; se guarda solo en el dispositivo.
- Pruebas: `counter.test.ts` ahora corre las mismas 10 conductas en los 5 ejercicios + 3 de calibración. vitest completo y e2e `vision.cjs` (incluye calibrar sin persona → rechazado) en verde.
- Evaluación **sintética** de los 5 ejercicios (11 escenarios × 20 series × 10 reps = 2200 por ejercicio, falsos positivos 0 en todos):

| Ejercicio | Perdidas de 2200 | Dónde falla |
|---|---|---|
| Sentadilla | 0 | — |
| Flexiones | 0 | — |
| Curl | 27 | ruido 6°, oclusión 300 ms, 10 fps |
| Saltos de tijera | 35 | ruido 3° (2), ruido 6° (9), oclusión 300 ms (20), 10 fps (4) |
| Puente de glúteos | 200 | el escenario "rápido 1,2 s": el contador exige ≥ 0,9 s en rango y lo descarta por diseño; un puente real rara vez es tan rápido, pero **no está verificado con personas** |

## Qué NO está probado todavía
- Precisión con personas reales (falta video etiquetado; ver PENDIENTES en CHANGELOG).
- FPS y latencia en la TV (Philips Google TV) y en celulares reales.
- Ni la TV ni el celular reales.
- Web Worker: evaluado y **no implementado**. La inferencia corre en el hilo principal con tope adaptativo de fps; moverla a un Worker exige transferir ImageBitmap y cargar el wasm de MediaPipe en un Worker, y no se puede validar sin un dispositivo real. Se hará con las mediciones del TV/celular a la vista.
