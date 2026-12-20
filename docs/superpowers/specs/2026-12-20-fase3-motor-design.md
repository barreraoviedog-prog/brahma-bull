# Fase 3 · Motor de rutinas, calendario y onboarding — Diseño corto

Aprobado por Memo el 2026-12-20. Fuente: SPEC §6, §9, §10 (y §10.3 pareja).

## Intención
Que cada perfil se configure una vez y la app arme sola un programa de 4 semanas; el día mostrado cambia con la fecha (America/Santiago).

## Metas / no metas
- Metas: motor puro con tests, catálogo ampliado (§9.2), onboarding, calendario por fecha, progresión, descarga (semana 4), ajuste por registro, `couple.ts`, Inicio/Plan reales.
- No metas: Supabase (F4), fotos/análisis (F5–F6), cuadros de imágenes nuevos.

## Decisiones
- Motor en `src/engine/` (TS, funciones puras). Salida compatible con `session.js`/`pair.js`: `DayPlan {focus, blocks:[{key,label,items}]}`.
- Catálogo único en `src/engine/exercises.ts`; `js/data.js` lo usa para nombre/tempo.
- Cargas solo desde `equipment.dumbbells`; sin mancuernas no se eligen ejercicios que las requieren. Sin banco/silla: variante `sinBanco`.
- Semana: reps 10 → 12 → 14, semana 4 = descarga (−40 % series, misma carga que la semana 3).
- Progresión por registro (`applyLogs`): todas las series completas en el tope ⇒ siguiente peso; 2 sesiones seguidas incompletas ⇒ baja carga/reps.
- Calendario: fecha en `America/Santiago`; no se corre el plan si se pierde un día; `#fecha=AAAA-MM-DD` para probar.
- Pareja: `couple.ts` aplica filtro de espacio (1,5 × 1,5 m por persona) con `variantes.pareja`; si un perfil descansa se avisa.
- Almacenamiento: `localStorage` detrás de una interfaz `Repo` (Supabase en F4).
- Onboarding: 5 pasos con botones grandes (táctil/flechas): objetivo, equipo, nivel, estatura (opcional), limitaciones (opcional).
