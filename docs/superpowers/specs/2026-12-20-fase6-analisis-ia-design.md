# Fase 6 · Análisis con IA — diseño (aprobado)

**Intención.** Al pulsar ANÁLISIS, Claude mira las 3 fotos y las métricas, y devuelve informe + zonas + énfasis sugerido. Con eso se regenera el programa mensual. Si la IA falla, se muestran las métricas y el plan usa el énfasis por defecto.

**Enfoque elegido (1).** Las fotos viajan **dentro de la petición** a la Edge Function `analyze-body`, que las reenvía a Anthropic y las descarta: en la nube solo queda el informe JSON. El celular las reduce a ~1024 px y les quita metadatos (canvas). No se usa el bucket. Descartados: subirlas al bucket y leerlas desde la función (deja fotos en la nube) y solo métricas (informe pobre).

**Decisiones.**
- Núcleo puro en `src/analysis/report.ts` (Zod, prompt, traductor de énfasis) con tests. El motor valida y decide: énfasis acotado, solo grupos existentes.
- Los textos del informe se rechazan si hablan de % de grasa, IMC, kg o diagnósticos (SPEC §7.4); reintento único si el JSON es inválido.
- La función (Deno) usa el mismo núcleo, recibe el cliente de Anthropic inyectado (testeable) y exige sesión de Supabase. La clave `ANTHROPIC_API_KEY` solo está en los secrets de la función.
- `0004_analyses.sql`: `analyses` con RLS por hogar; `programs.analysis_id`.
- Pantallas: aviso de privacidad, Analizando por etapas reales, Resultado (silueta con zonas, informe, variaciones, calendario mensual, "VER PLAN DE HOY").
- Programa activo con menos de 3 semanas: pregunta antes de reemplazar.

**Fuera de alcance.** Subida opcional de fotos al bucket, aviso de los lunes, pulido PWA (F7).

**Límites de verificación.** Esta sesión no alcanza api.anthropic.com ni Supabase: se prueba con un cliente falso y tests de contrato; la llamada real queda para el usuario.

**Aceptación (SPEC §12).** JSON validado; sin % de grasa; el plan refleja el énfasis; funciona aunque falle la IA.
