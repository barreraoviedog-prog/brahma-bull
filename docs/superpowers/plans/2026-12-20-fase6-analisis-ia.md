# Fase 6 · Análisis IA — plan
Spec: `docs/superpowers/specs/2026-12-20-fase6-analisis-ia-design.md`. TDD, commit por paso.
1. `src/analysis/report.ts`: `ReportSchema` (Zod), `parseReport(text)`, `buildPrompt(input)`, `toEmphasis`, `applyReport(profile, report)` + tests.
2. `src/analysis/analyze.ts` ampliar o `src/analysis/ai.ts`: `runAnalysis(call, input)` con reintento único y fallback `{ok:false}`; contrato de la Edge Function.
3. `supabase/functions/analyze-body/`: handler Deno con cliente inyectado, auth, límites de tamaño; tests con cliente falso. Migración `0004_analyses.sql` + RLS test.
4. Cliente: `src/analysis/shrink.ts` (reducir foto), `src/cloud/analysis.ts` (invoke), guardar `Analysis` en Repo + sync.
5. UI: privacidad, Analizando por etapas, Resultado, programa mensual y confirmación de reemplazo.
6. README (secrets, `supabase functions deploy`), build, e2e con IA simulada.
