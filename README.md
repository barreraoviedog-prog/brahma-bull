# BRHAMA BULL · TV

App web (PWA) de entrenamiento. El celular es la app y el TV muestra la pantalla duplicada en horizontal.

## Música desde Google Drive
Los MP3/M4A se descargan de Drive al dispositivo (solo lectura) y se reproducen siempre desde la caché local, sin internet.

1. Google Cloud Console → crea un proyecto → *APIs y servicios* → habilita **Google Drive API**.
2. *Pantalla de consentimiento OAuth*: tipo Externo, modo **Prueba**, agrega tu correo como usuario de prueba.
3. *Credenciales* → ID de cliente OAuth → **Aplicación web**. En *Orígenes autorizados de JavaScript* pon la URL donde alojes la app (y `http://localhost:5173` para desarrollo).
4. Copia `.env.example` a `.env.local` y pega el Client ID en `VITE_GOOGLE_CLIENT_ID`. Los IDs de carpeta ya vienen (MEMO y JAHZIEL).
5. `npm install && npm run build` y sube la carpeta `dist/` a un hosting HTTPS (GitHub Pages, Netlify, etc.).
6. En el celular abre la URL, instálala en la pantalla de inicio (en iPhone es necesario para que la caché no se borre), entra a **Ajustes · Música → SINCRONIZAR MÚSICA** e inicia sesión con Google.
7. Duplica la pantalla al Smart TV en horizontal.

Notas: el permiso es `drive.readonly` (Google no ofrece uno limitado a carpetas; la app solo consulta las dos carpetas configuradas). El token vive solo en memoria y dura ~1 h. Dentro de la carpeta, el archivo que empieza por `tema-entrada` es el tema; el resto es la playlist.

## Desarrollo
`npm run dev` · `npm test` · `npm run build`

## Fase 3 · Programa, calendario y onboarding
- Al elegir un perfil por primera vez se abre el onboarding (objetivo, equipo, nivel, estatura, limitaciones). Se edita después con "Editar perfil y equipo" en el Inicio.
- El motor (`src/engine/`) genera un programa de 4 semanas (la 4 es de descarga) y el día mostrado sale de la fecha en `America/Santiago`. Para probar otro día: `#fecha=2026-12-24` en la URL (y `#rapido` acelera el reloj).
- Los datos se guardan en el dispositivo (`localStorage`); en la fase 4 pasan a Supabase.
- Cuadros de ejercicios que faltan: `docs/cuadros-faltantes.md`.

## Fase 4 · Cuenta y respaldo (Supabase)

Opcional: sin estas variables la app funciona igual, solo en el dispositivo.

1. Crea un proyecto en supabase.com. En **Authentication → URL Configuration** agrega la dirección donde alojas la app (la misma HTTPS del paso de despliegue) como *Site URL* y *Redirect URL*.
2. En **SQL Editor** ejecuta, en orden, `supabase/migrations/0001_init.sql` y `supabase/migrations/0002_storage.sql`.
3. Copia *Project URL* y la clave **anon** (Settings → API) en `.env.local`:
   ```
   VITE_SUPABASE_URL=https://TU-PROYECTO.supabase.co
   VITE_SUPABASE_ANON_KEY=...
   ```
   Nunca pongas la clave `service_role` en el frontend.
4. Vuelve a construir (`npm run build`) y despliega. En **Ajustes → Cuenta y respaldo** escribe tu correo, abre el enlace que llega y la app respalda sola al terminar cada sesión.

Cómo funciona: cada hogar (cuenta) ve solo sus filas (RLS, probado en `src/cloud/rls.test.ts` con Postgres en WASM). Perfil y programa: gana la edición más reciente. Registros: unión por id, sin duplicar. Si no hay internet, todo queda en el dispositivo y se sube después. El bucket `body-photos` queda privado (URLs firmadas de 5 min) para la fase 5.

## Fase 5 · Progreso y medición corporal

**PROGRESO → NUEVA MEDICIÓN**: 3 fotos (frontal, lateral, trasera) con cámara del celular, silueta guía y temporizador de 10 s (modo trípode), o desde la galería. En el TV aparece un QR que abre esa misma pantalla en el celular (`#medir=memo` / `#medir=jahziel`). La cámara necesita HTTPS.

- La medición corre en tu dispositivo (MediaPipe en un Web Worker). El modelo y el wasm van dentro de la app (`public/models`, `public/mediapipe`, ~23 MB), así que funciona sin internet.
- Cada foto se valida al tomarla (una persona, cuerpo entero visible, sin recortes, postura derecha). Si falla, la tarjeta explica qué corregir.
- Solo se guardan **números relativos** (fracciones de la altura del cuerpo). Nunca % de grasa, peso ni diagnósticos; sin dato se muestra "—".
- **Las fotos quedan solo en este dispositivo** (IndexedDB). Al respaldar en Supabase se suben únicamente las métricas (`0003_measurements.sql`). Borrar una medición borra sus fotos locales y la fila en la nube. La subida opcional de fotos al bucket privado `body-photos` llega con la fase 6.
- **MI EVOLUCIÓN**: S1, S2… por semana, variación % contra la semana anterior y contra S1, gráfico por índice y comparación lado a lado de la foto frontal.

Pendiente [FALTA]: las maquetas `10-progreso`, `11-analizando` y `12-resultado` no están en el repo; la pantalla sigue la descripción del SPEC §3.3. "Analizando…" por etapas y el informe con Claude son de la fase 6.

## Fase 6 · Análisis con IA (Edge Function `analyze-body`)

Al pulsar **ANÁLISIS**: se guardan las medidas, se pregunta si reemplazar el programa (solo si el vigente lleva menos de 3 semanas), se muestran las etapas reales y se llega al **Resultado** (informe, zonas, variaciones y calendario de 4 semanas). Si la IA falla o no hay sesión, igual se guardan las medidas y el plan se arma con el énfasis por defecto.

**Privacidad.** Las 3 fotos se reducen a ~1024 px y se reenvían de tu celular a la Edge Function y de ahí a Anthropic; **no se guardan en la nube**. Solo se guarda el informe (JSON). La pantalla lo informa antes de pulsar ANÁLISIS. La petición no lleva tu correo ni tu nombre. Los textos del informe se rechazan si mencionan % de grasa, IMC, kilos o diagnósticos.

**Desplegar la función** (requiere la CLI de Supabase y las migraciones 0001–0004 ya ejecutadas):
```bash
supabase secrets set ANTHROPIC_API_KEY=sk-ant-...   # solo aquí; nunca en .env.local ni en el frontend
supabase functions deploy analyze-body
```
Opcional: `supabase secrets set ANTHROPIC_MODEL=<modelo con visión>` (por defecto `claude-sonnet-5-5`). Exige sesión iniciada (Cuenta y respaldo).

Si cambias `src/analysis/report-core.ts` o `handler-core.ts`, ejecuta `node scripts/sync-function.mjs` para copiarlos a `supabase/functions/_shared/` (un test avisa si quedan desfasados).

Sin probar desde esta sesión: la llamada real a Anthropic y el despliegue en Supabase (no hay acceso a esos hosts ni Deno); la función `index.ts` no se pudo ejecutar localmente.

## Fase 7 · PWA y pulido

- **Instalable**: manifest con íconos 192/512 (`any` y `maskable`), sin orientación forzada. En el celular: abrir la URL HTTPS → "Instalar app / Agregar a pantalla de inicio".
- **Sin internet**: `npm run build` genera `dist/sw.js` (versionado por hash) que precachea la app, los avatares y las fuentes (3,4 MB). Tras la primera carga, abrir la app y hacer una sesión completa funciona sin conexión. Una versión nueva se activa al reabrir la app, nunca a mitad de una sesión. La música tiene su propia caché y el service worker no la toca.
- **Medición sin internet**: el modelo y el wasm (~22 MB) se bajan aparte con **Ajustes → Medición sin internet → Preparar**.
- **Fuentes** Barlow empaquetadas (no depende de Google Fonts).
- **Aviso semanal**: en el inicio del perfil aparece "Toca medirte esta semana" mientras no haya una medición de la semana (lunes a domingo).
- **Sin PIN ni login por QR**: la app es de uso exclusivo de Memo y su pareja; se entra eligiendo el perfil. (Decisión del usuario.)
- Accesibilidad: todo lo navegable tiene nombre y foco visible; se respeta `prefers-reduced-motion`; el texto principal es ≥ 28 px (algunos textos secundarios densos quedan en 24–26 px).

Sin probar desde esta sesión: instalación en un celular o TV reales y Lighthouse completo (solo se validó el manifest por reglas y el modo sin internet con Playwright).
