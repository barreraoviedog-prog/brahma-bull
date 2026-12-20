# Fase 5 · Medición corporal — diseño (aprobado)

**Intención.** Cada semana, 3 fotos (frontal, lateral, trasera) → proporciones relativas → evolución. Sin peso, sin % de grasa, sin diagnósticos; sin dato se muestra "—".

**Enfoque elegido.** Todo en el navegador: MediaPipe Pose Landmarker en un Web Worker, modelo *full* empaquetado en la app (offline). Descartados: bajar el modelo en el primer uso (depende de internet/terceros) y medir en servidor (fotos viajan, no offline).

**Decisiones.**
- Motor puro en `src/analysis/` (anchos sobre máscara, profundidades laterales, validación, índices §7.3) con tests de máscaras sintéticas.
- Fotos: por defecto solo en el celular (IndexedDB). Al respaldar se suben únicamente las métricas. La subida de fotos al bucket privado `body-photos` (URL firmada ≤5 min) es opción activada por el usuario; la fase 6 la necesitará.
- `measurements` en Supabase (migración 0003) con RLS por hogar; borrar una medición borra sus fotos.
- UI: Nueva medición (fecha, 3 tarjetas con silueta, cámara con temporizador 10 s, cintura cm opcional, QR en TV) y Mi evolución (S1, S2…, variación % vs base y vs semana anterior, "dato poco confiable").
- Mediciones individuales por perfil.

**Fuera de alcance.** Informe con Claude y plan mensual desde el análisis (F6), aviso de los lunes (F7). Maquetas 10–12 no están en el repo: se sigue §3.3 y se marca `[FALTA]`.

**Aceptación (SPEC §12).** Fotos malas rechazadas con motivo claro; métricas estables (±2 %) con la misma foto.
