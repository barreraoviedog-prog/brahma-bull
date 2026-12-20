# Lista de verificación · puesta en marcha de BRHAMA BULL

Marca cada casilla en orden. Cada paso termina con **"Verifica"**: si no se cumple, no pases al siguiente.
Tiempo estimado: 1,5 a 2 horas la primera vez. Los pasos 1 a 4 bastan para entrenar; 5 a 8 agregan respaldo, medición y análisis con IA.

---

## 0. Antes de empezar
- [ ] Tienes una cuenta de GitHub (o de Netlify) para alojar la app, y una cuenta de Google y otra de Supabase.
- [ ] Para el análisis con IA: una cuenta de Anthropic con una clave de API (`sk-ant-…`). Es de pago por uso.
- [ ] Una computadora con Node 22+ y la CLI de Supabase (`npm i -g supabase`) para los pasos 5 y 7.
- [ ] El proyecto descargado, con `npm install` ya corrido.

**Verifica:** `npm test` termina sin fallos y `npm run build` imprime `sw: version …`.

---

## 1. Poner la app en internet (HTTPS)
La cámara, la instalación y la música exigen HTTPS.
- [ ] `npm run build` y sube la carpeta `dist/` a un hosting HTTPS (GitHub Pages, Netlify, Cloudflare Pages…).
- [ ] Anota la dirección final, por ejemplo `https://tu-usuario.github.io/brahma-bull/`. La usarás en los pasos 2 y 5.

**Verifica:** abres esa dirección en el celular y ves la pantalla con las tarjetas MEMO / PAREJA / JAHZIEL.

> Cada vez que cambies variables (pasos 2 y 5) debes volver a hacer `npm run build` y subir `dist/` otra vez.

---

## 2. Música desde Google Drive
- [ ] Google Cloud Console → crea un proyecto → *APIs y servicios* → habilita **Google Drive API**.
- [ ] *Pantalla de consentimiento OAuth*: tipo **Externo**, modo **Prueba**, agrega tu correo y el de tu pareja como usuarios de prueba.
- [ ] *Credenciales* → ID de cliente OAuth → **Aplicación web**. En *Orígenes autorizados de JavaScript* pon la dirección del paso 1 (y `http://localhost:5173` si vas a desarrollar).
- [ ] Copia `.env.example` a `.env.local` y pega el ID en `VITE_GOOGLE_CLIENT_ID`. Los IDs de carpeta de MEMO y JAHZIEL ya vienen puestos.
- [ ] Sube canciones a las carpetas de Drive: cada carpeta hoy solo tiene `tema-entrada.mp3`. Agrega el resto de la playlist (MP3 o M4A).
- [ ] `npm run build` y sube `dist/` de nuevo.

**Verifica:** en el celular, **Ajustes → SINCRONIZAR MÚSICA** → inicias sesión con Google → dice "Listo: N descargadas" y el reproductor muestra el tema de entrada al elegir el perfil.

Nota: en modo Prueba, Google pide volver a iniciar sesión cada ~7 días. El token dura ~1 h y no se guarda.

---

## 3. Instalar en el celular y duplicar al TV
- [ ] Abre la dirección en el celular → menú del navegador → **Instalar app** / **Agregar a pantalla de inicio** (en iPhone es obligatorio para que la caché no se borre).
- [ ] Abre la app **una vez con internet** y espera a que cargue completa.
- [ ] Duplica la pantalla al Smart TV (Chromecast, AirPlay, Miracast o cable HDMI), con el celular en horizontal.

**Verifica:** pones el celular en modo avión, abres la app instalada y haces una sesión corta completa. Debe funcionar entera (con música si ya sincronizaste).

---

## 4. Completar tus datos y probar una sesión
- [ ] Elige MEMO y completa el onboarding: objetivo, equipo, nivel, estatura y limitaciones.
- [ ] **Pesos reales de las mancuernas, la barra y los discos** de cada perfil. Mientras falten, el programa usa lo que hayas ingresado; el motor nunca sugiere un peso que no tienes.
- [ ] Indica si tienes banco o silla firme y si hay 2 colchonetas y 2 juegos de mancuernas para el modo pareja.
- [ ] Repite el onboarding con JAHZIEL.
- [ ] Haz una sesión de cada uno y una en PAREJA.

**Verifica:** al terminar aparece la pantalla final y, al volver al inicio, "Hoy:" cambia según el día de la semana.

---

## 5. Respaldo en la nube (Supabase)
- [ ] Crea un proyecto en supabase.com.
- [ ] *Authentication → URL Configuration*: pon la dirección del paso 1 como **Site URL** y **Redirect URL**.
- [ ] *SQL Editor*: ejecuta **en orden** `supabase/migrations/0001_init.sql`, `0002_storage.sql`, `0003_measurements.sql` y `0004_analyses.sql`.
- [ ] *Settings → API*: copia *Project URL* y la clave **anon** en `.env.local` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).
  **Nunca** pongas la clave `service_role` en `.env.local` ni en el frontend.
- [ ] `npm run build` y sube `dist/` de nuevo.

**Verifica:** en **Ajustes → Cuenta y respaldo** escribes tu correo, abres el enlace que llega **desde el mismo dispositivo**, y el estado dice "Respaldado · hora". En Supabase, *Table editor → profiles* muestra tus perfiles. Entra a la app desde un segundo dispositivo con el mismo correo y deben aparecer los mismos perfiles y registros.

Tu pareja puede usar la misma cuenta (es un solo hogar). No hace falta crear otra.

---

## 6. Medición corporal
- [ ] En el celular instalado: **PROGRESO → NUEVA MEDICIÓN**. Apoya el celular a la altura del ombligo, a 2,5–3 m, en vertical, con ropa ajustada y fondo liso.
- [ ] **Ajustes → Medición sin internet → Preparar** (descarga ~22 MB, con wifi).
- [ ] Toma las 3 fotos (frontal, lateral, trasera). Si una se rechaza, la tarjeta dice qué corregir.

**Verifica:** con las 3 fotos aprobadas, ANÁLISIS se activa. Repite la misma foto frontal dos veces: los valores deben salir iguales.

> Puede que haya que ajustar los umbrales de validación (distancia, postura) con fotos reales. Si te rechaza fotos que se ven bien, anota cuál y el motivo.

---

## 7. Análisis con IA (Edge Function)
Requiere haber hecho el paso 5.
- [ ] En la carpeta del proyecto: `supabase login` y `supabase link --project-ref TU-REF` (el ref está en la URL del proyecto).
- [ ] Carga la clave **solo** como secreto de la función:
  ```bash
  supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
  ```
- [ ] Despliega:
  ```bash
  supabase functions deploy analyze-body
  ```
- [ ] Opcional: `supabase secrets set ANTHROPIC_MODEL=<modelo con visión>` (por defecto `claude-sonnet-5-5`).

**Verifica:** con la sesión iniciada (paso 5), haz una medición completa y pulsa ANÁLISIS. Pasas por las 5 etapas y llegas a **Resultado** con informe, zonas y calendario. Revisa que:
- [ ] el texto no hable de % de grasa, peso ni diagnósticos;
- [ ] en Supabase *Table editor → analyses* hay una fila nueva y **ninguna foto** quedó en Storage;
- [ ] sin sesión (o sin internet) igual se guardan las medidas y el plan se arma con el énfasis por defecto.

Si falla: *Edge Functions → analyze-body → Logs* muestra el motivo (clave ausente, modelo no disponible, JSON inválido). Es la parte que no pude probar desde mi entorno, así que es la más probable de pedir un ajuste.

---

## 8. Cuadros de los ejercicios (avatares)
Hoy solo `press-banca-suelo` tiene imágenes; los demás muestran una silueta animada.
- [ ] Revisa `docs/cuadros-faltantes.md` (lista por ejercicio y perfil, unas 174 imágenes).
- [ ] Genera 3 cuadros por ejercicio y perfil (inicio, mitad, final), fondo blanco, mismo encuadre: `{id}_1`, `{id}_2`, `{id}_3`.
- [ ] Súbelas a `public/assets/ex/memo/` y `public/assets/ex/jahziel/`, corre `npm run build` y sube `dist/`.

**Verifica:** en el plan del día, el ejercicio muestra tus cuadros animados en vez de la silueta.

---

## 9. Pruebas finales en tu casa
- [ ] **TV a 3 m:** ¿se leen los números y los nombres de ejercicios? Si algún texto secundario no se lee (medición, calendario), avísame y lo agrando.
- [ ] **Control o teclado:** flechas, Enter y Atrás/Escape funcionan en todas las pantallas.
- [ ] **Pareja:** una sesión completa con los dos, ¿el reloj compartido y las cargas de cada uno son correctos?
- [ ] **Sin internet:** sesión completa con el celular en modo avión.
- [ ] **Medición semanal:** al día siguiente de una medición no aparece el aviso; la semana siguiente sí ("Toca medirte esta semana").
- [ ] **Borrado:** borra una medición de prueba (Mi evolución → Borrar) y confirma que desaparece también de Supabase (*measurements*).

---

## 10. Mantenimiento
- [ ] **Actualizar la app:** `npm run build` y sube `dist/`. La versión nueva se activa al reabrir la app, nunca a mitad de una sesión.
- [ ] **Respaldo:** tus datos están en el dispositivo y en Supabase. No hay otra copia; si algún día cambias de celular, entra con el mismo correo y se descarga todo.
- [ ] **Google en modo Prueba:** si deja de sincronizar música, vuelve a iniciar sesión en Ajustes.
- [ ] **Claves:** si sospechas que la clave de Anthropic se filtró, revócala en la consola de Anthropic y vuelve a ejecutar `supabase secrets set`.

---

## Qué no se pudo probar desde mi entorno
Conviene mirar esto con especial atención:
1. El inicio de sesión real con Google y la descarga real de Drive.
2. El enlace mágico de Supabase y la sincronización real entre dos dispositivos.
3. La función `analyze-body` con la API real de Anthropic y su despliegue.
4. La instalación y la cámara en un celular real, la duplicación al TV y Lighthouse.
5. La calibración de la validación de fotos con una persona real.
