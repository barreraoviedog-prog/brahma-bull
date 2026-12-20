# Fase 4 · Supabase (respaldo y sincronización) — Diseño corto

Aprobado por Memo el 2026-12-20. Fuente: SPEC §2, §5, §15, F4.

## Intención
Respaldar en la nube, de forma privada, perfiles, equipo, programa y registros; la app sigue funcionando sin internet.

## Metas / no metas
- Metas: migración SQL con RLS (probada en PGlite), bucket privado `body-photos` con URLs firmadas, login del hogar por magic link, sincronización offline-first, `couple_sessions`, pantalla "Cuenta y respaldo" en Ajustes.
- No metas: login por QR en el TV (el celular es la app), PIN de perfil, fotos y análisis (fases 5–6).

## Decisiones
- RLS por hogar: `my_household()` (membresía del usuario); RPC `create_household()` para el primer ingreso.
- Offline-first: `localStorage` sigue siendo la fuente local; `syncAll(repo, remote)` baja y sube. Perfil y programa: gana el `updatedAt` más reciente. Registros: unión por id (solo se agregan).
- `Remote` es una interfaz; `createSupabaseRemote` la implementa. Sin `.env` de Supabase la app queda como hoy.
- El token de sesión lo guarda supabase-js; nada de claves de servicio en el frontend.
- No se pudo probar contra un Supabase real desde esta sesión (red): la migración y las políticas se prueban en PGlite; el cliente con un Remote falso.
