# BRHAMA BULL — Especificación funcional y técnica (v1)

Autor: Guillermo "Memo" Barrera · Fecha: 20 dic 2026 · Destinatario: Claude Code

---

## 1. Qué es

Es una plataforma de entrenamiento en casa para dos personas adultas: **MEMO** y **JAHZIEL**. Se proyecta en el TV y cumple tres funciones:

1. **Analizar el cuerpo** a partir de 3 fotos semanales (frontal, lateral y trasera), midiendo **proporciones y tamaños relativos**. No usa el peso.
2. **Generar automáticamente** un plan semanal (de lunes a domingo) y un programa **mensual** según el objetivo, el equipamiento disponible y el espacio (3 × 1,5 m).
3. **Guiar cada sesión** en el TV: calentamiento, ejercicios animados con los avatares propios, contador de trabajo y descanso, series, y una vista previa del ejercicio siguiente, todo con música sin salir de la app.

### Objetivos por perfil

| Perfil | Objetivo principal | Énfasis |
|---|---|---|
| MEMO | Disminuir grasa | Crecer pecho, espalda y brazos |
| JAHZIEL | Disminuir grasa | Disminuir barriga, tonificar glúteos |

El objetivo es un **campo editable del perfil**. No se asigna según el sexo.

### Modo PAREJA
Además de los dos perfiles individuales existe un tercer modo, **PAREJA**, para entrenar juntos frente al TV. La pantalla se divide en dos mitades: MEMO a la izquierda con su paleta y JAHZIEL a la derecha con la suya. **Cada uno sigue su propio programa** (sus ejercicios, cargas, series y objetivo), con un **reloj compartido** para que trabajen y descansen al mismo tiempo. Lo que se hace en modo pareja queda guardado en el historial de cada perfil.

---

## 2. Plataforma y dispositivos

- **PWA** (React + Vite + TypeScript) que se abre en el navegador del Smart TV, en un Chromecast con Google TV o en un PC conectado por HDMI.
- El **celular** abre la misma URL. Ahí se toman y suben las fotos (la cámara del TV no sirve para esto) y también puede usarse como control remoto táctil.
- Los datos se sincronizan con Supabase, así que lo que se sube desde el celular aparece en el TV.

---

## 3. Flujo de pantallas

Las maquetas de referencia están en `design-refs/`.

```
[Selección de perfil] ── 3 tarjetas: MEMO · PAREJA · JAHZIEL
   │  (al elegir, suena el tema correspondiente)
   ├──► [Inicio PAREJA] ── ver §3.5 (EJERCICIOS en pareja + PROGRESO de ambos)
   ▼
[Inicio del perfil] ── banner del perfil + 2 botones grandes
   ├── PROGRESO
   │     ├── Nueva medición (3 fotos + fecha)
   │     ├── Analizando…
   │     ├── Resultado del análisis + plan mensual
   │     └── Mi evolución (historial semanal)
   └── EJERCICIOS
         ├── Plan de hoy (automático según la fecha)
         ├── Ejercicio en curso  ◄─┐
         ├── Descanso            ──┘  (se repite por serie y ejercicio)
         └── Sesión completada
```

La primera vez que se entra a un perfil, antes del Inicio, aparece el **Onboarding** (§6).

### 3.1 Selección de perfil (`design-refs/00-seleccion-perfil.png`)
- Logo arriba y **tres tarjetas**: MEMO (marco rojo/amarillo), **PAREJA** al centro (los dos avatares juntos, marco mitad rojo/amarillo y mitad rosado/violeta) y JAHZIEL (marco rosado/violeta).
- **Sin PIN**: la app es de uso exclusivo de Memo y su pareja; se entra eligiendo el perfil (decisión del usuario, fase 7).
- **Al elegir una tarjeta empieza a sonar su canción** (§8.1). El clic cuenta como gesto del usuario, así que el navegador permite el autoplay.
- PAREJA solo se habilita cuando **los dos perfiles completaron su onboarding**. Si falta alguno, la tarjeta muestra "Falta configurar a …".

### 3.2 Inicio del perfil (`design-refs/01-banner-memo.png`, `01-banner-jahziel.png`)
- El banner del perfil ocupa la pantalla y deja libre el tercio derecho.
- En ese tercio van dos botones grandes y enfocables: **PROGRESO** y **EJERCICIOS**.
- Debajo, en pequeño, aparece "Hoy: Lunes · Pecho y brazos" según el calendario.
- Botón para cambiar de perfil.

### 3.3 Progreso
**Nueva medición** (`design-refs/10-progreso.png`)
- Lleva la fecha, editable y por defecto hoy, y tres tarjetas: FRONTAL, LATERAL y TRASERA. Cada una muestra una silueta guía punteada.
- En el celular, cada tarjeta abre la cámara con la silueta superpuesta y un temporizador de 10 s (modo trípode). En el TV, muestra un QR para abrir esa misma pantalla en el celular.
- Campo opcional: **cintura con huincha (cm)**, con la explicación "mejora mucho la precisión".
- Botón **ANÁLISIS**, que se activa cuando están las 3 fotos.

**Analizando…** (`design-refs/11-analizando.png`): progreso real por etapa: validando fotos → midiendo proporciones → comparando con semanas anteriores → generando informe → armando plan.

**Resultado del análisis** (`design-refs/12-resultado.png`)
- Silueta frontal con zonas prioritarias marcadas: rojo/rosado para prioridad alta y amarillo/violeta para media o "a crecer".
- Tarjetas con objetivo, prioridad y zonas a crecer o tonificar.
- Variaciones contra la línea base y contra la semana anterior, en %.
- Informe breve en español escrito por Claude (§7.4).
- Calendario del **programa mensual** de 4 semanas, coloreado por tipo de día.
- Botón "VER PLAN DE HOY".

**Mi evolución**: línea de tiempo por semanas (S1, S2…), comparación lado a lado (semana elegida vs. hoy) con las siluetas superpuestas y gráficos de cada índice (§7.3).

### 3.4 Ejercicios
**Plan de hoy** (`design-refs/20-plan-hoy-memo.png`, `20-plan-hoy-jahziel.png`)
- Encabezado con el día, la fecha, el foco y la duración estimada.
- Bloques CALENTAMIENTO, FUERZA y FINAL HIIT. Cada fila lleva miniatura, nombre, series × repeticiones y tiempo.
- Botón gigante **EMPEZAR**.
- El día se elige solo según la fecha. El usuario nunca selecciona el día.

**Ejercicio en curso** (`design-refs/21-ejercicio-memo.png`, `21-ejercicio-jahziel.png`)
- La tarjeta blanca grande muestra el **avatar animado** haciendo el ejercicio (§9.3).
- Nombre, "SERIE n DE N" con puntos, repeticiones y carga ("Mancuernas 2 × 8 kg").
- Contador circular de **TRABAJO**.
- Tarjeta pequeña **SIGUIENTE** con la miniatura y el nombre del ejercicio que viene.
- Barra superior con el foco del día, el progreso de la sesión ("Ejercicio 3 de 8") y el mini reproductor.
- Botones ANTERIOR, PAUSA y SALTAR.

**Descanso** (`design-refs/22-descanso-memo.png`, `22-descanso-jahziel.png`)
- Contador circular de **DESCANSO**, botón **+15 S** y consejo corto.
- La tarjeta grande muestra el siguiente ejercicio en su posición inicial con la etiqueta **PREPÁRATE**, la serie y las repeticiones.

**Sesión completada** (`design-refs/23-completada-memo.png`, `23-completada-jahziel.png`): muestra tiempo total, ejercicios y series reales, y guarda el registro de la sesión.

### 3.5 Modo PAREJA
Todas las pantallas de pareja usan **pantalla dividida**: la mitad izquierda es de MEMO (tema rojo/amarillo) y la derecha de JAHZIEL (tema rosado/violeta). Los elementos compartidos (reloj, barra superior, botones) van al centro, en blanco sobre negro, y su borde combina los dos temas.

**Inicio PAREJA** (`design-refs/30-inicio-pareja.png`)
- Banner con los dos avatares juntos y el título **"MEMO & JAHZIEL"**.
- Dos botones grandes: **ENTRENAR JUNTOS** y **PROGRESO DE AMBOS**.
- Debajo: "Hoy · MEMO: Pecho y brazos · JAHZIEL: Glúteos y abdomen".

**Plan de hoy en pareja** (`design-refs/31-plan-pareja.png`)
- Dos columnas, cada una con la lista del día de su perfil (bloques, series × repeticiones, tiempo).
- Encabezado con la duración estimada de la sesión conjunta y botón **EMPEZAR JUNTOS** al centro.
- Si para uno de los dos hoy es descanso, la app lo avisa y ofrece: "Entrenar solo MEMO", "Entrenar solo JAHZIEL" o "Sesión libre juntos" (calentamiento + HIIT compartido).

**Ejercicio en curso en pareja** (`design-refs/32-ejercicio-pareja.png`)
- Cada mitad tiene su propia tarjeta blanca con **su avatar animado** haciendo **su ejercicio**, su nombre, su serie, sus repeticiones y su carga ("Mancuernas 2 × 8 kg").
- Al centro, un **contador circular compartido** de TRABAJO.
- En cada mitad, una tarjeta pequeña **SIGUIENTE** con el próximo ejercicio de esa persona.
- Barra superior compartida con "Bloque 3 de 8", el mini reproductor y los dos logos.
- Botones compartidos ANTERIOR, PAUSA y SALTAR, más un botón **LISTO** por persona en los ejercicios por repeticiones (§11.1).

**Descanso en pareja** (`design-refs/33-descanso-pareja.png`)
- Contador compartido de DESCANSO y botón +15 S.
- Cada mitad muestra **PREPÁRATE** con el siguiente ejercicio de esa persona en su posición inicial.

**Sesión completada en pareja** (`design-refs/34-completada-pareja.png`)
- Los dos avatares celebrando juntos y el título "¡LO HICIERON!".
- Datos de cada uno en su mitad: tiempo, ejercicios y series.

**Progreso de ambos** (`design-refs/35-progreso-pareja.png`)
- Resumen lado a lado: última medición, variación de los índices principales de cada uno y semanas seguidas entrenando.
- Las mediciones y los análisis **siguen siendo individuales**: los botones "Nueva medición MEMO" y "Nueva medición JAHZIEL" abren la pantalla de Progreso del perfil correspondiente.

---

## 4. Stack y complementos (GitHub)

| Necesidad | Librería / servicio | Repo |
|---|---|---|
| Base | Vite + React 19 + TypeScript | github.com/vitejs/vite |
| PWA instalable / offline | vite-plugin-pwa | github.com/vite-pwa/vite-plugin-pwa |
| Estilos | Tailwind CSS + variables CSS por tema | github.com/tailwindlabs/tailwindcss |
| Navegación con control remoto | Norigin Spatial Navigation | github.com/NoriginMedia/Norigin-Spatial-Navigation |
| Ruteo | React Router | github.com/remix-run/react-router |
| Estado | Zustand | github.com/pmndrs/zustand |
| Datos remotos / caché | TanStack Query | github.com/TanStack/query |
| Backend: auth, BD, fotos, funciones | Supabase (supabase-js + Edge Functions) | github.com/supabase/supabase-js |
| Medición corporal en el navegador | MediaPipe Pose Landmarker (`@mediapipe/tasks-vision`) | github.com/google-ai-edge/mediapipe |
| Informe con IA (vía Edge Function) | Anthropic TypeScript SDK | github.com/anthropics/anthropic-sdk-typescript |
| Validar la respuesta JSON de la IA | Zod | github.com/colinhacks/zod |
| Reproductor de música (MP3/M4A propios) | howler.js | github.com/goldfire/howler.js |
| Acceso a Drive (OAuth en el navegador) | Google Identity Services + Drive API v3 | developers.google.com/identity/oauth2/web |
| Caché local de la música | Cache Storage + IndexedDB, `navigator.storage.persist()` | developer.mozilla.org |
| Control desde celular, remoto y auriculares | Media Session API | developer.mozilla.org |
| Catálogo base de ejercicios | free-exercise-db (dominio público) | github.com/yuhonas/free-exercise-db |
| Gráficos de evolución | Recharts | github.com/recharts/recharts |
| Fechas y calendario | date-fns (locale `es`) | github.com/date-fns/date-fns |
| QR para abrir en el celular | qrcode.react | github.com/zpao/qrcode.react |
| Tests | Vitest + Playwright | github.com/vitest-dev/vitest · github.com/microsoft/playwright |

**Complementos de Claude Code**

- Plugin **superpowers**: `/plugin install superpowers@claude-plugins-official`. Aporta brainstorming, writing-plans, TDD y debugging sistemático.
- Plugin o skill **frontend-design**, si aparece en `/plugin`.
- **Playwright MCP**: `claude mcp add playwright npx @playwright/mcp@latest`. Sirve para que Claude Code vea las pantallas a 1920×1080.
- **Supabase MCP**: `claude mcp add --scope project --transport http supabase "https://mcp.supabase.com/mcp"`, y luego autenticar en `/mcp`. Úsalo solo con el proyecto de desarrollo y con aprobación manual de cada acción.
- Opcional: skill `norigin-spatial-navigation-react` (skills.sh), con la documentación de la librería de navegación.

---

## 5. Modelo de datos (Supabase / Postgres)

Hay una cuenta de hogar (login por magic link) y dos perfiles dentro de ella. RLS: cada fila pertenece al `household_id` del usuario autenticado.

```
households(id, created_at)
profiles(id, household_id, name, theme ['memo'|'jahziel'], pin_hash?, goal, emphasis[],
         height_cm?, level ['principiante'|'intermedio'], limitations_text?, onboarded_at)
equipment(id, profile_id, dumbbells jsonb   -- [{kg: 8, pairs: 1, adjustable: false}]
          barbell jsonb?                     -- {bar_kg, plates: [{kg, count}]}
          mat bool, bench bool, sturdy_chair bool, space_m [3.0, 1.5])
measurements(id, profile_id, taken_on date, photo_front, photo_side, photo_back,  -- rutas en el storage
             waist_tape_cm?, landmarks jsonb, metrics jsonb, quality jsonb, created_at)
analyses(id, measurement_id, profile_id, report jsonb, model, created_at)
programs(id, profile_id, analysis_id, start_date, weeks jsonb, created_at, active bool)
session_logs(id, profile_id, program_id, date, day_key, sets_done jsonb,
             duration_s, completed bool, mode ['solo'|'pareja'], couple_session_id?)
couple_sessions(id, household_id, date, memo_log_id, jahziel_log_id, duration_s)
household_settings(household_id, music_folder_ids jsonb,  -- {memo: folderId, jahziel: folderId}; también en .env (VITE_DRIVE_FOLDER_*)
                   couple_space_m jsonb)
```

Una sesión en pareja crea **dos** `session_logs` (uno por perfil, con `mode='pareja'`) y un `couple_sessions` que los une. Así la progresión de cada programa se calcula igual que si hubieran entrenado solos.

El bucket `body-photos` es **privado** y usa la ruta `{household}/{profile}/{yyyy-mm-dd}/{front|side|back}.jpg`. Se accede solo con URLs firmadas de máximo 5 minutos. Hay un botón para borrar una medición, que elimina también sus fotos.

---

## 6. Onboarding (por perfil, una vez, editable después)

1. **Objetivo**: perder grasa + crecer pecho/espalda/brazos, o perder grasa + abdomen/glúteos, o personalizado.
2. **Equipamiento**:
   - Mancuernas: lista de pesos en kg, indicando si son fijas o ajustables.
   - Barra: peso de la barra y discos disponibles.
   - Colchoneta.
   - **Banco o silla firme**. Esto define la variante del remo y de otros ejercicios.
   - Espacio: 3 × 1,5 m por defecto.
3. **Nivel**: principiante o intermedio.
4. **Estatura** (cm), opcional, para el índice cintura/estatura.
5. **Limitaciones o lesiones** en texto libre, con la nota: "Si tienes alguna condición médica, consulta a un profesional antes de empezar".
6. **Música**: no se configura aquí. La música sale de la carpeta de Drive del perfil (§8) y se sincroniza desde Ajustes.

---

## 7. Análisis corporal

### 7.1 Protocolo de fotos (se muestra antes de cada medición)
- El mismo lugar, la misma luz y la misma hora (idealmente en la mañana).
- El celular a la altura del ombligo, a 2,5–3 m, en vertical y apoyado (trípode o mueble).
- Ropa ajustada (la misma cada semana), fondo liso y cuerpo entero visible desde la cabeza hasta los pies.
- Postura: frontal y trasera con los brazos levemente separados del cuerpo; lateral con los brazos hacia adelante o cruzados en el pecho, para que no tapen la silueta.

### 7.2 Medición en el navegador (`src/analysis/`)
Esto corre en un **Web Worker** con MediaPipe Pose Landmarker (modelo *full* o *heavy*, modo IMAGE, `outputSegmentationMasks: true`).

1. **Validación de calidad** por foto: detecta una sola persona, puntos clave visibles (visibility > 0,6) de cabeza a tobillos, cuerpo no recortado y postura neutra. Si algo falla, la app explica qué corregir y pide repetir la foto.
2. **Normalización**: altura del cuerpo en píxeles = de la parte superior de la máscara al promedio de los talones. Todas las medidas se expresan como **fracción de esa altura**, así que no dependen de la distancia de la cámara.
3. **Anchos sobre la máscara** (vista frontal y trasera), medidos en filas horizontales a alturas anatómicas definidas por los puntos clave:
   - hombros (línea de los hombros, en la máscara);
   - pecho (25 % entre hombros y cadera);
   - **cintura** (el ancho mínimo entre el 40 % y el 75 % del tramo hombro–cadera);
   - **cadera** (el ancho máximo en ±8 % de la altura alrededor de la línea de cadera);
   - muslo (20 % bajo la cadera).
4. **Profundidades** (vista lateral): abdomen (profundidad máxima en la zona de la cintura) y glúteo (perfil posterior máximo cerca de la cadera).
5. Se guardan los `landmarks` y las `metrics` en `measurements`. Las funciones de medición son puras y tienen tests con máscaras sintéticas.

### 7.3 Índices que se muestran (todos relativos)
| Índice | Fórmula | Lectura |
|---|---|---|
| Hombro / cintura | ancho hombros ÷ ancho cintura | Sube = más "V" (objetivo de MEMO) |
| Cintura / cadera | ancho cintura ÷ ancho cadera | Baja = menos barriga |
| Cintura relativa | ancho cintura ÷ altura | Baja = menos grasa abdominal |
| Profundidad abdominal | prof. abdomen ÷ altura | Baja = menos barriga |
| Perfil de glúteo | prof. glúteo − prof. abdomen (÷ altura) | Sube = glúteo más marcado (objetivo de JAHZIEL) |
| Cintura / estatura (si hay huincha y estatura) | cintura cm ÷ estatura cm | Indicador reconocido; meta < 0,5 |

- Se muestran como **variación %** contra la línea base (S1) y contra la semana anterior.
- Si la calidad de la foto es baja, el índice se marca como "dato poco confiable".
- **Nunca** se muestra un % de grasa corporal ni un diagnóstico.

### 7.4 Informe con Claude (Edge Function `analyze-body`)
- La función recibe el `measurement_id`, lee las 3 fotos del storage y llama a la API de Anthropic (modelo vigente con visión, p. ej. `claude-sonnet-5-5`) con las 3 imágenes, las métricas de esta semana, el historial y el perfil (objetivo, equipamiento).
- Pide una **salida JSON** validada con Zod:
  ```json
  {
    "resumen": "texto breve en español, motivador y honesto",
    "zonas": [{"zona": "abdomen|cintura|pecho|espalda|brazos|gluteos|piernas", "prioridad": "alta|media", "tipo": "reducir|crecer|tonificar"}],
    "observaciones_postura": ["…"],
    "enfasis_sugerido": {"pecho": 1.2, "espalda": 1.2, "brazos": 1.1, "gluteos": 1.0, "core": 1.1},
    "advertencias": ["solo si corresponde, p. ej. foto mal tomada"]
  }
  ```
- System prompt: es un entrenador que **describe proporciones visibles**. No diagnostica, no estima % de grasa, no comenta el peso y no hace comentarios despectivos sobre el cuerpo.
- Si la API falla, la app muestra solo las métricas y genera el plan con el énfasis por defecto del objetivo.

---

## 8. Música

La música son **MP3/M4A propios guardados en Google Drive**, descargados al dispositivo y reproducidos siempre desde la caché local. No se usa YouTube, YouTube Music ni Spotify.

### 8.1 Fuente
- Carpeta de Drive "APP BRHAMA BULL/MP3" con dos subcarpetas: **MEMO** y **JAHZIEL**.
- Los IDs de carpeta van en configuración (`.env`: `VITE_DRIVE_FOLDER_MEMO`, `VITE_DRIVE_FOLDER_JAHZIEL`, y/o `household_settings.music_folder_ids`), nunca en el código.
- El archivo cuyo nombre empieza por `tema-entrada` es la canción de entrada del perfil (si hay varios, el primero por orden alfabético); el resto forma su playlist. Formatos: `mp3` y `m4a`.

### 8.2 Acceso a Drive
- Google Identity Services (OAuth en el navegador) con scope `drive.readonly`. Google no ofrece un scope limitado a carpetas: el límite lo impone la app, que solo consulta (`files.list` por `parentId`) las dos carpetas configuradas.
- El token vive solo en memoria (dura ~1 h): no se guarda en Supabase, ni en logs, ni en el almacenamiento local. Las carpetas siguen privadas; nunca se usan links públicos.
- App en modo de prueba de Google, con Memo como usuario autorizado.

### 8.3 Sincronización y caché
- Botón **SINCRONIZAR MÚSICA** en Ajustes. Lista las carpetas con Drive API v3, descarga **solo lo nuevo o modificado** (compara `id` + `modifiedTime`) y elimina del dispositivo lo que ya no está en Drive.
- Guarda en Cache Storage (audio) + IndexedDB (índice) y pide persistencia con `navigator.storage.persist()`. En iPhone la app debe estar instalada en la pantalla de inicio.
- Muestra el avance ("12 de 30 canciones") y el espacio usado. Un fallo de descarga no detiene las demás; si el token expira se pide iniciar sesión de nuevo y se conserva lo ya descargado.
- **El entrenamiento reproduce siempre desde la caché local y funciona sin internet.** Si la caché está vacía, la sesión funciona igual, solo con pitidos.
- Cada dispositivo tiene su propia caché; no se transmite audio entre dispositivos. El uso previsto: la app corre en el celular y se duplica la pantalla (horizontal) al Smart TV.

### 8.4 Reproductor propio
- `<MusicPlayer/>` (howler.js) va montado en la raíz, **fuera del router**, así que la música continúa entre pantallas.
- Funciones: reproducir/pausar, siguiente, anterior, aleatorio, volumen, barra de avance, título y fundido cruzado de 1 s entre canciones.
- En la cuenta regresiva 3-2-1 y en los pitidos baja la música al 30 % y luego la restablece.
- Integra la Media Session API (celular, control remoto y auriculares).
- Diseño: el mini reproductor de la barra superior de las maquetas, con los colores del perfil; sin logos de terceros (ícono de nota musical o la portada embebida del MP3 si existe).

### 8.5 Comportamiento
- Al elegir MEMO o JAHZIEL suena su `tema-entrada`; al terminar sigue su playlist en orden aleatorio.
- **PAREJA**: suena el tema de MEMO, luego el de JAHZIEL, y después una mezcla aleatoria de ambas carpetas (los temas no se repiten).
- El reproductor recuerda la última canción y posición de cada perfil.

---

## 9. Ejercicios

### 9.1 Catálogo (`src/data/exercises.json`)
Para cada ejercicio:

```json
{
  "id": "press-banca-suelo",
  "nombre": "Press de banca en el suelo",
  "musculos": ["pecho", "triceps", "hombro-anterior"],
  "equipo": ["mancuernas", "colchoneta"],
  "requiere": {"banco": false},
  "espacio": "colchoneta",
  "tipo": "fuerza|calentamiento|hiit|movilidad",
  "nivel": "principiante",
  "unilateral": false,
  "tempo_s": 3,
  "instrucciones": ["Codos apoyados a 45°…", "…"],
  "variantes": {"sin_banco": "…id alternativo…", "pareja": "…id que cabe en 1,5 × 1,5 m…"},
  "espacio_pareja_ok": true,
  "free_exercise_db_id": "Dumbbell_Floor_Press"
}
```

- Las instrucciones y los grupos musculares se toman de free-exercise-db y se traducen al español.
- Filtro de espacio: se excluyen los ejercicios que necesitan desplazarse más de 3 m o que no caben en 1,5 m de ancho (zancadas caminando, carreras, etc.).

### 9.2 Catálogo inicial (estos son los ejercicios para los que hay que generar imágenes)

**Calentamiento (ambos):** sentadilla con el peso corporal, flexiones (de rodillas en el nivel principiante), jumping jacks, rodillas altas, círculos de brazos, puente de glúteo sin peso.

**MEMO: fuerza**
| id | Ejercicio | Foco |
|---|---|---|
| press-banca-suelo | Press de banca en el suelo (mancuernas) | Pecho |
| aperturas-suelo | Aperturas en el suelo | Pecho |
| flexiones | Flexiones | Pecho / tríceps |
| remo-mancuerna | Remo con mancuerna (en banco o silla firme) | Espalda |
| remo-inclinado-barra | Remo inclinado con barra | Espalda |
| pullover-suelo | Pullover con mancuerna en el suelo | Espalda / pecho |
| press-hombro-sentado | Press de hombro con mancuernas | Hombros |
| elevaciones-laterales | Elevaciones laterales | Hombros |
| curl-biceps | Curl de bíceps | Brazos |
| curl-martillo | Curl martillo | Brazos |
| extension-triceps | Extensión de tríceps sobre la cabeza | Brazos |
| sentadilla-goblet | Sentadilla goblet | Piernas |
| peso-muerto-rumano | Peso muerto rumano (mancuernas o barra) | Piernas / espalda baja |

**JAHZIEL: fuerza**
| id | Ejercicio | Foco |
|---|---|---|
| puente-gluteo-mancuerna | Puente de glúteo con mancuerna | Glúteos |
| hip-thrust | Hip thrust apoyada en banco o silla | Glúteos |
| sentadilla-sumo | Sentadilla sumo | Glúteos / aductores |
| zancada-atras | Zancada hacia atrás | Glúteos / piernas |
| peso-muerto-rumano | Peso muerto rumano | Glúteos / isquios |
| patada-gluteo | Patada de glúteo en cuadrupedia | Glúteos |
| abduccion-lateral | Abducción de cadera tumbada | Glúteo medio |
| bicicleta-abdominal | Bicicleta abdominal | Abdomen |
| plancha | Plancha | Core |
| dead-bug | Dead bug | Core |
| remo-mancuerna | Remo con mancuerna | Espalda / postura |
| press-hombro-sentado | Press de hombro | Tren superior |

**HIIT final (ambos):** escaladores, rodillas altas, jumping jacks, sentadilla con salto (alternativa sin salto: sentadilla rápida), burpee sin salto.

> Nota: en la maqueta del remo, MEMO usa un banco. Si el onboarding dice que no hay banco ni silla firme, el motor usa **remo inclinado a dos manos**.

### 9.3 Animación con avatares
- Hay 3 cuadros por ejercicio y por perfil: `public/exercises/{memo|jahziel}/{id}_1.png`, `_2.png` y `_3.png` (inicio, mitad, final), sobre fondo blanco.
- El componente `<ExerciseAnimator frames tempo/>` recorre los cuadros en ciclo 1→2→3→2→1, con un fundido corto entre cuadros y una duración total igual a `tempo_s`.
- Si el usuario tiene activado "Reducir movimiento", se muestra un solo cuadro (el 3) con flechas.
- **Si faltan los cuadros**, se usa una silueta genérica en el color del perfil y se registra un aviso en `console.warn`. La app nunca se rompe por eso.
- La miniatura de SIGUIENTE y las filas del Plan de hoy usan `_1.png`.

---

## 10. Motor de programación (`src/engine/`)

Son funciones puras y testeadas. Entrada: perfil, equipamiento, resultado del análisis (o el énfasis por defecto) y fecha de inicio. Salida: `Program { weeks: Week[4] }`.

### 10.1 Semana tipo (de lunes a domingo)
| Día | MEMO | JAHZIEL |
|---|---|---|
| Lunes | Pecho y brazos | Glúteos y abdomen |
| Martes | Piernas + core + HIIT corto | Tren superior + HIIT corto |
| Miércoles | Espalda y hombros | Glúteos y piernas |
| Jueves | Descanso activo (movilidad 20 min) | Descanso activo (movilidad 20 min) |
| Viernes | Tren superior completo | Glúteos + core |
| Sábado | HIIT + core (full body) | HIIT full body |
| Domingo | Descanso total | Descanso total |

### 10.2 Reglas de entrenamiento
- **Estructura de cada sesión**: calentamiento intenso de 5–6 min, luego 4–5 ejercicios de fuerza y un final HIIT de 4–6 min. Duración objetivo: 35–45 min.
- **Volumen**: cada grupo prioritario se trabaja 2–3 veces por semana, con unas 10–16 series semanales (más en las zonas de `enfasis_sugerido` > 1).
- **Repeticiones y descansos**: fuerza con mancuernas, 8–15 repeticiones y 60–90 s de descanso. HIIT, 30–40 s de trabajo y 20–30 s de descanso.
- **Progresión doble**: cuando se completan todas las series en el tope de repeticiones, la semana siguiente sube la carga al siguiente peso disponible. Si no hay un peso mayor, se suman repeticiones o una serie, o se baja el tempo.
- **Carga**: se elige entre los pesos que existen en `equipment`. Nunca se sugiere un peso que la persona no tiene.
- **Semana 4 = descarga**: −40 % de series, misma carga.
- **Ajuste por registro**: si en `session_logs` aparecen series no completadas 2 sesiones seguidas, ese ejercicio baja de carga o de repeticiones.
- **Calendario**: el día que se muestra se calcula con la fecha actual en `America/Santiago`. Si se pierde un día, no se desplaza el plan: se muestra el día que corresponde a hoy.
- **Mediciones**: la app pide una medición **semanal** (aviso cada lunes). El **análisis completo y el nuevo programa mensual** se generan al pulsar ANÁLISIS; si hay un programa activo con menos de 3 semanas, pregunta antes de reemplazarlo.

### 10.3 Sesión en pareja (`src/engine/couple.ts`)
Toma **el día de cada uno** de su propio programa y arma una sesión sincronizada. No mezcla los programas: solo alinea los tiempos.

1. **Calentamiento compartido**: los mismos ejercicios para los dos, con la versión de nivel de cada uno (por ejemplo, flexiones de rodillas para quien sea principiante).
2. **Bloque de fuerza emparejado**: el ejercicio *i* de MEMO va con el ejercicio *i* de JAHZIEL. Cada uno hace su ejercicio, con su carga, durante la misma ventana de trabajo.
   - Si uno tiene más ejercicios que el otro, al que tiene menos se le agrega un ejercicio de **core o movilidad** de su catálogo, para que nadie se quede esperando sin hacer nada.
   - Si los números de series difieren, se usa el **mayor**, y el que tenía menos hace la serie extra como "serie de bombeo" con −30 % de repeticiones, o se marca descanso activo en su mitad.
   - El descanso compartido es el **más largo** de los dos ejercicios emparejados.
3. **HIIT final compartido**: los mismos ejercicios para los dos, con el mismo reloj.
4. **Espacio**: dos personas en 3 × 1,5 m quedan apretadas. En pareja, el motor solo usa ejercicios que caben en **1,5 × 1,5 m por persona** (`couple_space_m`, configurable): sin desplazamientos ni brazos extendidos hacia los lados. Los ejercicios en el suelo necesitan dos colchonetas en paralelo. Si un ejercicio del programa no cabe, se usa su variante (`variantes.pareja`) y se avisa en el Plan de hoy.
5. **Mismas reglas de progresión**: la progresión, la semana de descarga y los ajustes por registro se aplican a cada perfil por separado, con sus propios `session_logs`.
6. **Tests obligatorios**: programas con distinto número de ejercicios, distinto número de series, un perfil en día de descanso y ejercicios que no caben en el espacio de pareja.

> La pérdida de grasa depende sobre todo de la alimentación. En v1 la app muestra un recordatorio sencillo (proteína en cada comida, agua, dormir bien), sin dietas ni calorías.

---

## 11. Reproductor de sesión (`src/session/`)

- Es una máquina de estados: `intro → calentamiento → (trabajo ↔ descanso)* → completada`, con pausa en cualquier estado.
- El temporizador usa `performance.now()` y no acumula desfase. Si la pestaña pierde el foco, al volver retoma el tiempo correcto.
- Los ejercicios por repeticiones muestran las repeticiones y un contador ascendente con el botón LISTO. Los ejercicios por tiempo (HIIT, plancha) cuentan hacia atrás.
- Usa la **Screen Wake Lock API** para que el TV no se apague durante la sesión.
- Atajos de control remoto: Enter = pausa/continuar; derecha = saltar; izquierda = anterior; arriba = +15 s en descanso.
- Al terminar, guarda `session_logs` (series hechas, duración) y muestra Sesión completada con esos datos reales.

### 11.1 Reproductor en pareja
- **Un solo reloj** (la misma máquina de estados) maneja dos "carriles", uno por persona. Cada carril tiene su ejercicio, su serie y su registro.
- **Ejercicios por tiempo** (HIIT, plancha, calentamiento): los dos carriles avanzan juntos.
- **Ejercicios por repeticiones**: cada mitad tiene su botón **LISTO**. El descanso compartido empieza cuando los dos marcaron LISTO, o a los 90 s del inicio de la serie, lo que ocurra primero. Mientras espera, la mitad que ya terminó muestra "¡Bien! Esperando a …".
- Atajos de control remoto en pareja: Enter = pausa; **1** = LISTO de MEMO; **2** = LISTO de JAHZIEL. En el celular aparecen dos botones grandes.
- SALTAR y ANTERIOR mueven a los dos carriles a la vez.
- Una pausa detiene el reloj para ambos.

---

## 12. Fases de desarrollo y criterios de aceptación

| Fase | Entrega | Criterio de aceptación |
|---|---|---|
| **F0 · Setup** | Repo, Vite+TS+Tailwind, temas, fuentes, ESLint, Vitest, Playwright, plugins y MCP | `npm run dev` muestra la pantalla de selección con el logo; los tests corren |
| **F1 · Shell TV** | Selección de perfil, Inicio, navegación con control remoto, temas, reproductor persistente (howler) que reproduce desde la caché el tema de cada perfil, Ajustes con SINCRONIZAR MÚSICA | Todo se navega solo con el teclado; la canción suena al elegir el perfil y no se corta al cambiar de pantalla; la sincronización con Drive solo baja lo nuevo y funciona sin internet |
| **F2 · Sesión** | Catálogo, `ExerciseAnimator`, Plan de hoy, En curso, Descanso, Completada (con un plan de ejemplo) | Se completa una sesión entera con el control remoto; el contador es preciso (±1 s en 10 min); coincide con las maquetas |
| **F3 · Motor** | Onboarding, motor de programación y calendario automático | Tests: respeta el equipamiento, el espacio, la semana de descarga y la progresión; el día cambia solo con la fecha |
| **F3b · Pareja** | Tarjeta PAREJA, Inicio pareja, `engine/couple.ts`, reproductor con dos carriles, pantallas divididas, registro doble | Una sesión completa en pareja con programas distintos y LISTO por persona; cada perfil queda con su `session_log` correcto; tests de §10.3 en verde |
| **F4 · Supabase** | Auth del hogar, perfiles, RLS, bucket privado, sincronización TV–celular | Lo que se sube desde el celular aparece en el TV; ningún archivo es accesible sin URL firmada |
| **F5 · Medición** | Cámara con silueta guía, validación, MediaPipe en un worker, métricas, Mi evolución | Fotos malas rechazadas con un motivo claro; métricas estables (±2 %) al repetir la misma foto |
| **F6 · Análisis IA** | Edge Function `analyze-body`, pantallas Analizando y Resultado, programa mensual | JSON validado; sin % de grasa; el plan refleja el énfasis; funciona aunque falle la IA |
| **F7 · PWA y pulido** | Instalable, offline para la sesión del día, pruebas en el TV real, accesibilidad | Lighthouse PWA aprobado; una sesión completa funciona en el TV sin internet una vez cargada |

---

## 13. Estructura de carpetas

```
brahma-bull/
├── CLAUDE.md
├── docs/SPEC.md
├── design-refs/                 # maquetas de ChatGPT (solo referencia, no se usan en la UI)
├── public/
│   ├── brand/                   # logo-memo.png, logo-jahziel.png, banner-memo.png, banner-jahziel.png,
│   │                            # avatar-memo.png, avatar-jahziel.png, celebracion-*.png,
│   │                            # pareja-tarjeta.png, banner-pareja.png, celebracion-pareja.png
│   └── exercises/{memo,jahziel}/{id}_{1,2,3}.png
├── src/
│   ├── app/            # rutas, layout, providers
│   ├── theme/          # tokens por perfil
│   ├── components/     # Button, Card, CountdownRing, TopBar, ExerciseAnimator…
│   ├── features/
│   │   ├── profiles/   onboarding/   progress/   workout/   couple/   music/
│   ├── analysis/       # worker de MediaPipe + métricas puras
│   ├── engine/         # motor de programación (puro + tests)
│   ├── session/        # máquina de estados y temporizador
│   ├── data/           # exercises.json
│   └── lib/            # supabase client, fechas, wake lock
└── supabase/
    ├── migrations/
    └── functions/analyze-body/
```

---

## 14. Datos pendientes (los entrega Memo)

- [ ] Pesos reales de las mancuernas, la barra y los discos de cada perfil.
- [ ] Si hay banco o silla firme.
- [ ] Subir canciones de playlist a las carpetas MEMO y JAHZIEL de Drive (hoy cada una tiene solo `tema-entrada.mp3`) y crear el Client ID de Google (README).
- [ ] Los 3 cuadros de cada ejercicio de §9.2 para cada perfil.
- [ ] Estatura de cada perfil (opcional).
- [ ] Si hay 2 colchonetas y 2 juegos de mancuernas para entrenar a la vez. Si se comparten, el motor tiene que evitar que los dos usen el mismo peso en el mismo bloque.
- [ ] Imagen de los dos avatares juntos para la tarjeta PAREJA, el banner y la celebración.

## 15. Privacidad y seguridad

- Las fotos corporales son datos sensibles: bucket privado, URLs firmadas cortas, borrado completo bajo demanda y nada de fotos en logs ni analítica.
- Las imágenes se envían a la API de Anthropic solo al pulsar ANÁLISIS, y la pantalla lo informa.
- Las claves (Anthropic, Supabase service role) viven solo en los secrets de la Edge Function.

---

## 16. Correcciones del primer bosquejo (v1.1)

1. **Menú de perfil**: los botones son siempre PROGRESO y EJERCICIOS; debajo "Hoy: <foco> · Semana N". En día de descanso (jue/dom) EJERCICIOS sigue disponible y abre "Hoy toca descanso 💤" con MOVILIDAD SUAVE (15 min, `gentleMobility`) y ENTRENAR IGUAL (`pickTrainAnyway`: sesión pendiente de la semana con mayor énfasis). Nunca una pantalla vacía ni "0 MIN". "Toca medirte esta semana" es un aviso pequeño descartable.
2. **Ejercicios**: prioridad avatar → GIF → imágenes → silueta. Fuente actual: free-exercise-db (dominio público, 2 cuadros por ejercicio, `npm run exercises`; mapeo en `src/data/exercise-media.json`). Los GIF de Gym visual (hasaneyldrm/exercises-dataset) **no se incluyen**: su NOTICE los licencia solo para ese repo y no autoriza redistribuirlos; el campo `gif` queda en `null` hasta tener licencia propia. Ver `docs/ejercicios-media.md`.
3. **Música**: siempre aleatoria, sin barra ni mini reproductor. Al elegir perfil suena `tema-entrada` y luego mezcla continua sin repetir hasta agotar (la pareja: tema MEMO → tema JAHZIEL → mezcla de ambas carpetas). Aviso de 3 s con el título al cambiar de canción; teclas M (silencio) y N (siguiente); Media Session. Sincroniza solo al abrir si hay sesión de Google; si no, aviso "Conecta Google para tu música". Ajustes › Música muestra sesión, archivos por carpeta, ignorados, canciones en caché y último error.
4. **Análisis corporal** (reemplaza el monigote): la pantalla Resultado muestra la foto real (FRONTAL/LATERAL/TRASERA) con mapa de calor rojo (alto) / naranja (medio) recortado a la máscara de segmentación de MediaPipe; zonas ubicadas con los landmarks. Panel: ranking de zonas con "nivel relativo estimado" 0–100 y variación vs semana anterior y vs base (nunca % de grasa); postura (hombros/pelvis desnivelados en grados, cabeza adelantada, hombros redondeados, rodillas hacia adentro medidos en la foto; hiperlordosis aparente solo por IA) con líneas amarillas; masa muscular Bajo/Medio/Bueno (Bajo ×1,2 al volumen semanal); resumen e índices §7.3. Correctivos de postura (máx. 2, del catálogo) se agregan al calentamiento. Sin sesión o con IA caída se muestra la foto con la capa de MediaPipe (silueta, articulaciones, postura) y un aviso. JSON de `analyze-body`: `zonas[{zona, nivel_relativo, vista}]`, `postura[{hallazgo, severidad, grados?}]`, `musculo[{grupo, nivel}]`, `resumen`, validado con Zod. Descargo: "Estimación visual con fines de entrenamiento, no es un diagnóstico médico."
   - MediaPipe usa el delegado **GPU** primero: con tasks-vision 1.5.0 el delegado CPU aborta el módulo wasm al pedir máscaras (`image_frame.cc: Check failed: 1 == ChannelSize()`).
5. **Cuenta y backend**: la clave de Anthropic vive solo como secreto de la Edge Function. Ajustes › Primeros pasos muestra 7 verificaciones (verde/rojo/pendiente) y la función responde `ping` (solo dice si existe la clave). Guía: `docs/supabase-paso-a-paso.md`. Migración `0005_correctives.sql`.
6. **Vista celular**: bajo 768 px en vertical el lienzo es de 1080 px de ancho y alto variable; apilado en selección, menú, plan, sesión, resultado y menú de pareja. La TV mantiene 16:9.

### 16.8 Siluetas guía = avatar del perfil (v1.2)
- `public/brand/avatar-memo.png` y `avatar-jahziel.png` son hojas de personaje (frontal, lateral, trasera). `npm run avatars` (`scripts/crop-avatars.ts`) las recorta en `public/brand/avatar-{perfil}-{frontal|lateral|trasera}.png` con fondo transparente. La separación de vistas es lógica pura y testeada (`src/avatars/split.ts`).
- Las tarjetas FRONTAL / LATERAL / TRASERA de «Nueva medición» y la plantilla de la cámara usan el avatar del perfil activo: gris, 38 % de opacidad, contorno en el color del perfil (`var(--hdr)`: MEMO rojo/amarillo, JAHZIEL rosa/violeta). Misma posición y tamaño en cada medición.
- Con foto tomada, la tarjeta muestra la miniatura real y un ✓. En PAREJA, cada columna usa el avatar de su perfil.
- Si falta una imagen, se usa una silueta genérica rellena en el color del perfil. Nunca los monigotes de puntos.
- Hojas de personaje entregadas por el usuario (MEMO y JAHZIEL, fondo blanco con el nombre arriba): el script ignora la franja del título, quita el fondo y recupera zapatos/calcetines blancos. Si faltan los PNG: `[FALTA: hojas de personaje]` y silueta genérica.

### 16.9 Animaciones de ejercicios: mínimo 6 cuadros (v1.2)
- Fuente: wger.de (videos, CC-BY-SA 4.0, autor Goulart, visible en Ajustes › Créditos). `npm run wger` descarga, recorta a 8 s, escala a 960 px, cuenta cuadros con ffprobe y guarda `video`, `frameCount`, `author`, `license` en `src/data/exercise-media.json`. Imprime el informe «ejercicios sin animación».
- Gym visual NO se usa: su NOTICE limita la redistribución a 180×180 y no concede licencia (ver `docs/ejercicios-media.md`). free-exercise-db (2 imágenes) queda solo para datos y como respaldo.
- Cobertura: 15 de 41 ejercicios con video (≥ 6 cuadros). **Decisión del usuario: los 26 restantes se mantienen con 2 cuadros** (no se sacan de las rutinas) y figuran en el informe hasta tener animaciones propias (`public/exercises/{perfil}/{id}_1…_N.png`, solo si hay 6 o más).
- Reproducción: bucle continuo a tamaño grande; **L** = cámara lenta 0,5×; **P** = pausa en un cuadro; **▲▼** avanzan/retroceden un cuadro mientras está en pausa. Debajo del nombre, 2–3 pistas de técnica (`src/data/cues.ts`).
- Test `src/data/media.test.ts`: recorre las rutinas de MEMO, JAHZIEL y PAREJA (variantes incluidas); exige `frameCount` registrado, ≥ 6 cuadros + autor + licencia en todo lo que se muestre como video, 2–3 pistas por ejercicio, y reporta los que no llegan a 6.

### 16.10 Segunda fuente de animaciones: namnq/workout-free-videos (v1.3)
- `npm run namnq` integra videos CC0 (commit fijado, SHA-256 verificado, mp4 sin tocar, 24 fps) para: flexiones, puente de glúteo, sentadilla con salto, sentadilla goblet, patada de glúteo, dead bug y rotación torácica. Con wger: **22 de 40 ejercicios animados**. El detalle (ES/EN, equipo, fuente, licencia, cuadros, fps) está en `docs/ejercicios-animaciones.md` (`npm run media-report`).
- Auditoría de licencias: Alejor-Dev/ejercicios-dataset («solo educativo, uso comercial prohibido»), Naillel/dataset-ejercicios (© Gym visual) y omercotkd/exercises-gifs («no soy dueño del contenido») NO conceden derechos de redistribución sobre los medios; no se incorporan a un sitio público.
- Pendientes (18): sin fuente libre exacta; no se reemplazan por ejercicios distintos ni se simulan (sin zoom, sin interpolación). Siguen con 2 cuadros hasta conseguir animaciones con licencia o propias.

### 16.11 Catálogo con animación en el 100 % (v1.4)
- Decisión del usuario: en vez de grabar o licenciar, los ejercicios sin animación se **reemplazan por equivalentes de la misma función** que sí tienen video CC0 (namnq) o CC-BY-SA (wger). El catálogo queda en **34 ejercicios, 34 animados** (`docs/ejercicios-animaciones.md`).
- Reemplazos por función: calentamiento → sentadilla profunda con apoyo, zancada lateral con alcance, flexiones; HIIT → sentadilla con salto, zancada lateral, abdominales, elevación de piernas, flexiones, plancha lateral; glúteos (JAHZIEL) → zancada cruzada, círculos de cadera, patada; core → abdominales, elevación de piernas, plancha lateral, dead bug; movilidad → rotación torácica, cruce 90/90, balanceo de rana, caminata de cuna, movilidad de cadera.
- Retirados (sin fuente libre exacta): sentadilla, sentadilla rápida, flexiones de rodillas, jumping jacks, rodillas altas, círculos de brazos, escaladores, burpee, puente con mancuerna, sentadilla sumo, abducción tumbada, bicicleta abdominal, plancha, gato–vaca, apertura de cadera, postura del niño, isquios, círculos de hombros. Los correctivos posturales pasan a superman / rotación torácica / movilidad de cadera.
- Las flexiones completas sirven para ambos niveles (no hay video de flexiones de rodillas).
- Regla permanente: un ejercicio solo entra al catálogo si tiene animación real (≥ 6 cuadros; ideal ≥ 24 fps) con licencia que permita publicarla.

### 16.12 Cierre de las dos correcciones (v1.5) — estado final
**Siluetas guía:** avatar del perfil en las tarjetas FRONTAL/LATERAL/TRASERA y en la cámara (gris, 38 %, contorno del color del perfil); miniatura de la foto + ✓ al tomarla; en PAREJA («Progreso de ambos») cada columna muestra su avatar y su propio botón **NUEVA MEDICIÓN**; sin imagen → silueta genérica en el color del perfil. Script: `scripts/crop-avatars.ts` (`npm run avatars`).
**Animaciones ≥ 6 cuadros:**
- Ningún ejercicio se muestra con menos de 6 cuadros reales. `src/data/media-rules.ts` (`MIN_FRAMES`, `hasValidAnimation`) es la regla única; el motor (`usable()` en `generate.ts`) **no mete en rutinas** ejercicios sin animación válida.
- free-exercise-db (2 imágenes) ya **no se usa para mostrar**; solo aporta datos. Cuadros propios del avatar (`public/assets/ex/{perfil}/{id}_N`) solo cuentan con ≥ 6; con menos se ignoran (reproducción de N cuadros propios: trabajo futuro).
- Fuentes, en orden: Gym visual NO (su NOTICE limita a 180×180 y no da licencia; el «uso personal» que se citó no figura), namnq/workout-free-videos (CC0), wger.de (CC-BY-SA 4.0, autor y licencia en Ajustes › Créditos). Pipeline: `npm run namnq`, `npm run wger`, informe `npm run media-report` (en lugar de ampliar `build-exercises.ts`, que ya solo genera las imágenes de datos). `frameCount` y `fps` quedan en `src/data/exercise-media.json`.
- Los ejercicios sin fuente válida se **reemplazaron por equivalentes con animación** (§16.11); hoy 34/34 con animación.
- Reproducción: bucle continuo a 960 px (mp4) o 1280 px (namnq), `image-rendering` nítido; **L** 0,5×, **P** pausa, **▲▼** cuadro a cuadro en pausa; 2–3 pistas de técnica en español (`src/data/cues.ts`).
- Test (`src/data/media.test.ts`): recorre MEMO, JAHZIEL y PAREJA y **falla si algún ejercicio tiene frameCount < 6**.

### 16.13 Duplicar pantalla: buscar TV en la misma Wi-Fi (v1.6)
- El botón «Proyectar» abre **BUSCAR TV EN MI WI-FI**: usa la Presentation API (`js/mirror.js`, `src/cast/presentation.ts`). El navegador del celular lista las TV con Chromecast / Google TV / Android TV que están en la **misma red Wi-Fi**; al elegir una, la TV abre esta misma app en modo espejo (`#tv-espejo`, `js/boot.js` decide qué cargar) y el celular le envía lo que se ve. Un texto en vivo dice si hay TV disponibles.
- Se registra también como `navigator.presentation.defaultRequest`: aparece en el menú «Transmitir…» de Chrome.
- Privacidad: el espejo es el HTML ya dibujado; se quitan las fotos del celular (`blob:`/`data:`) y los avisos/superposiciones. La música sigue sonando en el celular.
- Límites (honestos): solo Chrome/Edge en Android (iPhone/Safari no tiene Presentation API: se usa «Duplicar pantalla» de iOS/AirPlay); las TV Samsung/LG sin Chromecast no aparecen: se usa Smart View / Duplicar pantalla del sistema (instrucciones en la misma ventana). Una web no puede descubrir TV por sí sola fuera de esta API.
- Probado: receptor y emisor con Playwright (la TV recibe el estado y el video sigue reproduciéndose); **no probado con una TV real**.


### 16.14 Día de descanso, temporizador de cámara y música en PAREJA (v1.7)
- **Plan de hoy nunca vacío.** En día de descanso (total o activo) cualquier ruta al plan (`actions.plan`, `seePlan` del Resultado, salir de una sesión) muestra "Hoy toca descanso 💤" con tres opciones: MOVILIDAD SUAVE · 15 min (7 ejercicios con animación), ENTRENAR IGUAL (la sesión pendiente de mayor prioridad) y ELEGIR RUTINA (sesiones de fuerza de la semana, `weekSessions`). Igual en PAREJA (`pairRest`, `pairChoose`).
- **Validación.** `canStart(plan)` (`src/engine/startguard.ts`): EMPEZAR solo existe con ≥ 1 ejercicio y muestra la duración real; `createSession` lanza error con 0 pasos; `startSession`/`startPair` avisan y vuelven a la pantalla de descanso. Prueba: `e2e/restplan.cjs`.
- **Cámara.** Cuenta regresiva 5-4-3-2-1 con número grande y pitido cada segundo; 3 / 5 / 10 s en Ajustes (`bb.camSecs`, por defecto 5).
- **Música PAREJA.** Cola = mezcla aleatoria de MP3/MEMO + MP3/JAHZIEL; jamás un archivo `tema-entrada*` (sin distinguir mayúsculas), tampoco al cambiar o remezclar. Sin canciones: no suena nada y Ajustes › Música muestra "Aviso PAREJA".
- **Actualización de la PWA (v1.8).** El service worker usa `skipWaiting`; la página se recarga sola al cambiar de versión solo cuando no hay entrenamiento activo. Ajustes muestra "Versión de la app". Motivo: antes la versión nueva esperaba a cerrar la app por completo y el celular seguía con la música antigua. Prueba: `e2e/pairmusic.cjs`.

### 16.15 Proyección, pantalla completa, medios por género (v1.9)
- **Sin "transmitir pantalla".** Se eliminó el botón de cast, el espejo (Presentation API) y el receptor `#tv-espejo`. La app corre **directo en el navegador de la TV** (Android TV / Google TV / Philips): Ajustes › "Abrir en el TV" muestra la dirección y un QR. Sin APIs especiales; navegación con flechas/Enter/Atrás.
- **Videos.** `<video muted playsinline loop autoplay>`; en listas solo miniaturas `<img loading="lazy">`; se precarga únicamente el video del ejercicio siguiente. Si el video no avanza en 3 s o da error, se reemplaza por su WebP animado (`public/exercises/webp/{id}.webp`, ≥ 6 cuadros, solo red, no entra al precache). `npm run extras` los genera. Prueba: `e2e/videofallback.cjs`.
- **Pantalla completa y horizontal siempre.** Manifest `display: fullscreen`, `orientation: landscape`. Sin instalar: el primer toque/tecla pide `requestFullscreen()` y `orientation.lock('landscape')`; si el usuario sale, aparece el botón discreto "⛶ Pantalla completa" (fuera de `#stage`, nunca se quita). Se eliminó el diseño vertical (`#stage.pt`): siempre 16:9 escalado. Navegación 100 % SPA (la app es JS plano, sin React Router; no hay recargas salvo la actualización de versión sin sesión activa). Prueba: `e2e/fullscreen.cjs`.
- **Causa raíz de "se sale de pantalla completa al elegir perfil":** al elegir perfil, `musicSession` pedía el token de Google (GIS abre una ventana emergente aun en modo silencioso) y cualquier popup saca a Chrome de pantalla completa (reproducido con `window.open`). Ahora elegir perfil solo sincroniza si el token en memoria sigue válido; si no, la música suena desde la caché y SINCRONIZAR MÚSICA (Ajustes) reconecta.
- **Medios por género.** `exercise-media.json`: cada ejercicio tiene el clip base (`gender: male`) y opcionalmente `female` {video, webp, thumb, frameCount}. `clipFor(id, perfil)` (`src/data/media-select.ts`): JAHZIEL usa `female` si es válido (≥ 6 cuadros), si no el masculino (queda en el reporte); MEMO usa el masculino. Cuadros propios de JAHZIEL: `public/exercises/jahziel/{id}_1…N.png` (N ≥ 6, `npm run frames`), se reproducen como flipbook. En PAREJA, la mitad de JAHZIEL usa la versión femenina. Importador listo: `npm run repdb` (`scripts/import-repdb.ts`). Reporte: `npm run female-report` → `docs/jahziel-femenino.md` (hoy 0/24 con versión femenina, con 6 poses de referencia por ejercicio en `docs/poses/`).
- **Visual TV.** Nombres largos: máx. 2 líneas con "…", filas compactas; EMPEZAR de JAHZIEL violeta sólido `#7B2FF7` con borde `#FF4FA3` (antes el brillo del borde `.frame::after` pasaba por encima y lo teñía de azul).

## 16.16 Sesión sin botones, avance automático (v1.10)
- La pantalla de ejercicio no muestra la lista de técnica (`cuesHtml` eliminado) ni la barra ANTERIOR/PAUSA/SALTAR (solo y PAREJA). El control sigue por teclado/control remoto (OK pausa, ◀ ▶, ▲) y el overlay de pausa.
- Los ejercicios por repeticiones terminan solos al cumplir `targetMs` (en PAREJA, `min(PAIR_CAP_MS, targetMs)`), pasan a la pausa y luego al siguiente ejercicio. LISTO termina la serie antes.
- La etiqueta "SERIE x DE y · n REPETICIONES" es blanca sobre franja negra para leerse sobre el video.
