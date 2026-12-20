# CHANGELOG — rama feature/bull-ai-coach

## Etapa 1 — auditoría y motor de rutinas validado
- Nuevo ejercicio con animación real: *Fondos de tríceps entre dos sillas o bancos* (namnq, CC0).
- Selección de ejercicios por emparejamiento: ya no deja ranuras vacías si existe una asignación posible.
- El calentamiento cede ejercicios cuando son los únicos compatibles con el objetivo.
- Validador de rutinas (`src/engine/validate.ts`): bloque principal obligatorio y compatible con el objetivo; si no se puede, el día queda `insuficiente` y no se entrega un bloque principal incorrecto.
- Duración real con transiciones (`src/engine/duration.ts`), también en la pantalla del plan.
- Avisos en el plan (qué falta y qué opciones hay).
- Exclusiones, preferencias, limitaciones declaradas e historial como entradas del motor.
- Los programas guardados con el motor anterior se regeneran en el mismo lugar.

## Etapa 2 — BULL VISION v1 + BULL MEMORY
- Botón **CONTAR CON CÁMARA** en el menú de cada perfil: sentadilla y curl de bíceps. Contador de repeticiones con ángulos articulares (MediaPipe Pose Landmarker lite, en el dispositivo), suavizado, histéresis, no cuenta con articulaciones ocultas o de baja confianza, no cuenta medias repeticiones, corrección manual +1/−1, modo manual si no hay cámara o se niega el permiso.
- Cámara apagada de inmediato al terminar o salir (pistas detenidas, modelo cerrado). Sin grabación ni subida de video.
- BULL MEMORY: IndexedDB con Dexie (`bb-memory`), registros por perfil, historial, exportar/importar JSON validado con Zod (mezcla por id), borrado por sesión y por perfil, esquema v1 con ruta de migración.
- Medición de FPS y latencia en vivo, con tope de 15 fps adaptativo (hasta 8).
- Menú principal: botones algo más bajos para que quepan los tres botones grandes.
- `npm run vision-eval`: evaluación sintética (ver PRUEBAS.md).
- PENDIENTES de esta etapa: Web Worker (la inferencia corre en el hilo principal), calibración por persona en la interfaz (los umbrales existen en código), recuperación de una serie interrumpida, video real etiquetado para medir precisión.

## Etapa 3 — más ejercicios y calibración
- Saltos de tijera, flexiones y puente de glúteos con cámara (mismo contador, señal invertida para movimientos que suben el ángulo).
- Pantalla previa por ejercicio con consejo de ubicación de la cámara; botón Calibrar en la sesión; calibración guardada por perfil y ejercicio en el dispositivo, con opción de borrarla.
- Evaluación sintética ampliada a 5 ejercicios (ver PRUEBAS.md).
- Web Worker: evaluado y pospuesto (ver PRUEBAS.md).
