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
