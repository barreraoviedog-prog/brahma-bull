# Fase 4 Implementation Plan (resumen ejecutable)

> Ejecución nativa, TDD. **Spec:** `docs/superpowers/specs/2026-12-20-fase4-supabase-design.md`

1. Migración `supabase/migrations/0001_init.sql` (+ `0002_storage.sql`) y tests RLS en PGlite (aislamiento entre hogares, bootstrap, logs idempotentes).
2. IDs y marcas de tiempo locales: `updatedAt` en perfil/programa, `id` y `coupleId` en registros; `Repo` con `importProfile/importProgram/mergeLogs`.
3. `cloud/sync.ts` (`syncAll`) + `cloud/mapping.ts` (filas ↔ modelo) con tests: LWW, unión de logs, sin pérdida offline, pareja.
4. `cloud/supabase.ts` (cliente, auth, `createSupabaseRemote`) y `cloud/config.ts`.
5. UI: "Cuenta y respaldo" en Ajustes y sincronización automática (al abrir y al terminar sesión).
6. README (crear proyecto, migración, claves), verificación (tests, build, Playwright con Supabase simulado).
