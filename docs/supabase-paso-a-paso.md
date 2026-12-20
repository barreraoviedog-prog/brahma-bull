# Supabase paso a paso (cuenta, respaldo y análisis corporal)

La clave de Anthropic **solo** vive como secreto de la Edge Function. Nunca en la app, el repositorio ni `.env.local`. La `service_role` de Supabase tampoco se usa en la app.

1. **Proyecto**: supabase.com › New project (región cercana, p. ej. South America). Anota la *Project URL* y la clave *anon public* (Project Settings › API).
2. **Migraciones**: SQL Editor › pega y ejecuta en orden `supabase/migrations/0001_init.sql` … `0004_analyses.sql` (o `supabase db push`). La 0002 crea el bucket privado `body-photos`.
3. **Login**: Authentication › URL Configuration › Site URL y Redirect URL = `https://barreraoviedog-prog.github.io/brahma-bull/`. Email OTP/magic link activado.
4. **Variables del repo** (Settings › Secrets and variables › Actions › *Variables*): `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`. Luego Actions › Deploy to GitHub Pages › Run workflow.
5. **Función**: `supabase login`, `supabase link --project-ref <ref>`, `supabase functions deploy analyze-body`.
6. **Secreto**: `supabase secrets set ANTHROPIC_API_KEY=<tu clave>` (opcional `ANTHROPIC_MODEL`).
7. En la app: Ajustes › Primeros pasos › VOLVER A REVISAR. Los 7 pasos deben quedar en verde.
