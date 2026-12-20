# Música desde Google Drive Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reemplazar YouTube/Spotify por música MP3/M4A sincronizada desde dos carpetas de Google Drive, cacheada en el celular y reproducida con howler.js, con cola por perfil y modo PAREJA.

**Architecture:** La lógica pura (plan de sincronización, cola de reproducción, estado por perfil) vive en módulos sin dependencias y se prueba primero (TDD). Capas finas encima: cliente Drive (GIS + `files.list`/`alt=media`), caché (Cache Storage + índice IndexedDB), `MusicPlayer` (howler) montado en la raíz fuera del router, pantalla Ajustes. El celular es la app; el TV duplica la pantalla en horizontal.

**Tech Stack:** Vite + React 19 + TS (según SPEC), howler.js, Google Identity Services, Drive API v3, Cache Storage + IndexedDB, Media Session API, Vitest. El proyecto actual (`/home/user/brahma-bull-tv`, ES modules sin build, `node --test`) se migra; sus módulos puros `session.js`/`pair.js` se portan sin cambiar su comportamiento.

**Spec:** `docs/superpowers/specs/2026-12-20-musica-drive-design.md`

## Global Constraints

- Scope OAuth: `https://www.googleapis.com/auth/drive.readonly`; solo se consultan los dos parentId configurados.
- IDs en configuración, no en código: `VITE_GOOGLE_CLIENT_ID`, `VITE_DRIVE_FOLDER_MEMO` (= `1phqCb8YUsUvoJZZ5cSVnNIwTb-5vaQz3` en `.env.local`), `VITE_DRIVE_FOLDER_JAHZIEL` (= `1L3zJIIgStIMSS2U8nVqH6zSGNgOX4Xrr`).
- Token solo en memoria: nunca en Supabase, logs, localStorage ni IndexedDB. Sin links públicos.
- Formatos: `.mp3`, `.m4a`. Tema de entrada = nombre que empieza por `tema-entrada` (si hay varios, el primero por orden alfabético).
- Reproducción siempre desde caché local, funciona offline; caché vacía ⇒ la sesión corre solo con pitidos.
- Crossfade 1 s; ducking a 30 % durante 3-2-1 y pitidos, luego restablece.
- `navigator.storage.persist()` al sincronizar. Progreso "N de M canciones" y espacio usado.
- Sin YouTube/Spotify en código, docs ni esquema (`theme_song_video_id`, `music_playlist_url`, `couple_theme_video_ids`, fase F8 Spotify).
- UI en español; táctil además de teclado/flechas; horizontal 1920×1080 escalado.

## Review Focus

- Archivo con mismo id y `modifiedTime` distinto ⇒ se re-descarga (no se mantiene).
- Carpeta vacía o sin `tema-entrada` ⇒ cola solo playlist; sin canciones ⇒ cola vacía y sesión sigue con pitidos.
- Archivos de otro formato (`.jpg`, `.txt`, Google Docs) en la carpeta ⇒ ignorados, no descargados ni borrados de la caché de audio.
- Token expirado (≈1 h) a mitad de sincronización ⇒ error claro, lo ya descargado se conserva, se puede reintentar.
- Caché medio descargada (descarga cortada) ⇒ no queda un archivo corrupto marcado como sincronizado.
- PAREJA con una carpeta vacía ⇒ cola usa lo que haya, sin repetir temas y sin fallar.
- Cola con una sola canción ⇒ no entra en bucle de crossfade infinito ni falla "siguiente/anterior".

---

### Task 1: Scaffold Vite + React + TS + Vitest y portar módulos puros

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/main.tsx`, `src/App.tsx`, `.env.example`, `.env.local` (no versionado)
- Move/port: `js/session.js`→`src/lib/session.ts`, `js/pair.js`→`src/lib/pair.ts`, `js/data.js`→`src/lib/data.ts`, `js/nav.js`, `js/audio.js`, `css/styles.css`→`src/styles.css`, `assets/`→`public/assets/`
- Test: portar `tests/session.test.mjs` y `tests/pair.test.mjs` a `src/lib/*.test.ts`

**Interfaces:**
- Produces: proyecto que corre `npm run dev`, `npm test` (Vitest); `src/lib/session.ts` y `pair.ts` con las mismas exportaciones actuales.

- [ ] **Step 1:** Crear el proyecto Vite React-TS en una carpeta nueva `brahma-bull-app/`, instalar `howler`, `@types/howler`, `vitest`; copiar assets y módulos.
- [ ] **Step 2:** Portar los 24 tests (13 session + 11 pair) cambiando solo imports/sintaxis TS.
- [ ] **Step 3:** Run: `npm test` — Expected: 24 passed.
- [ ] **Step 4:** Montar `App.tsx` con las pantallas existentes usando el mismo DOM/CSS (render equivalente a `app.js`); `npm run build` sin errores.
- [ ] **Step 5:** Commit `scaffold vite app and port pure modules`.

### Task 2: `planSync` — qué descargar, mantener y borrar (TDD)

**Files:**
- Create: `src/music/syncPlan.ts`
- Test: `src/music/syncPlan.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type Profile = 'memo' | 'jahziel';
  export interface RemoteFile { id: string; name: string; modifiedTime: string; mimeType: string; size?: number; profile: Profile }
  export interface CachedFile { id: string; modifiedTime: string; profile: Profile }
  export interface SyncPlan { download: RemoteFile[]; keep: CachedFile[]; remove: CachedFile[] }
  export function isAudioFile(f: {name: string; mimeType: string}): boolean   // .mp3/.m4a o audio/mpeg|audio/mp4|audio/x-m4a
  export function planSync(remote: RemoteFile[], cached: CachedFile[]): SyncPlan
  ```

- [ ] **Step 1: Write the failing tests** (nombres y aserciones):
  - `descarga archivos nuevos`: remote=[a], cached=[] ⇒ `download=[a]`, `keep=[]`, `remove=[]`.
  - `mantiene si id y modifiedTime coinciden`: ⇒ `download=[]`, `keep=[a]`.
  - `re-descarga si modifiedTime cambió`: cached tiene a con otro modifiedTime ⇒ `download=[a]` y `remove=[]` (se reemplaza, no se borra).
  - `borra lo que ya no está en Drive`: cached=[b] sin remote b ⇒ `remove=[b]`.
  - `ignora no-audio`: remote con `foto.jpg` y `notas.txt` ⇒ no aparecen en `download`; `isAudioFile` true para `x.MP3`, `y.m4a`, false para `z.jpg`.
  - `mismo id en dos perfiles no se mezcla`: perfil se conserva en `download`/`keep`.
  - `listas vacías` ⇒ plan vacío.
- [ ] **Step 2:** Run `npx vitest run src/music/syncPlan.test.ts` — Expected: FAIL (módulo no existe).
- [ ] **Step 3:** Implementar con un `Map` por id; comparar `modifiedTime` como string ISO exacto.
- [ ] **Step 4:** Run mismo comando — Expected: PASS.
- [ ] **Step 5:** Commit `add sync plan logic`.

### Task 3: `buildQueue` — cola de reproducción (TDD)

**Files:**
- Create: `src/music/queue.ts`
- Test: `src/music/queue.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface Track { id: string; name: string; profile: Profile; isTheme: boolean; title: string }
  export type Mode = Profile | 'pair';
  export function splitTracks(files: {id:string; name:string; profile:Profile}[]): { themes: Record<Profile, Track|null>; playlist: Record<Profile, Track[]> }
  export function buildQueue(mode: Mode, files: {id:string;name:string;profile:Profile}[], rng?: () => number): Track[]
  ```
  `title` = nombre sin extensión ni prefijo `tema-entrada`. `rng` inyectable (por defecto `Math.random`) para tests deterministas; shuffle Fisher-Yates.

- [ ] **Step 1: Write the failing tests:**
  - `perfil: tema primero y luego su playlist aleatoria`: modo `memo` ⇒ `queue[0].isTheme`, resto = canciones de memo (sin las de jahziel), mismo conjunto.
  - `perfil sin tema-entrada`: solo playlist, `queue[0].isTheme === false`.
  - `varios tema-entrada: usa el primero alfabético y los demás van a la playlist`.
  - `pareja: tema MEMO, tema JAHZIEL, luego mezcla de ambas playlists`: `queue[0].profile==='memo' && isTheme`, `queue[1].profile==='jahziel' && isTheme`, resto contiene canciones de ambos y ningún tema repetido.
  - `pareja con carpeta de JAHZIEL vacía`: usa lo disponible sin error.
  - `sin archivos` ⇒ `[]`.
  - `rng determinista` ⇒ mismo orden con la misma semilla; con rng distinto cambia el orden.
  - `ignora no-audio` (usa `isAudioFile`).
- [ ] **Step 2:** Run `npx vitest run src/music/queue.test.ts` — Expected: FAIL.
- [ ] **Step 3:** Implementar; el tema es el primer `name.toLowerCase().startsWith('tema-entrada')` por orden alfabético.
- [ ] **Step 4:** Run — Expected: PASS.
- [ ] **Step 5:** Commit `add playback queue logic`.

### Task 4: Estado por perfil y navegación de cola (TDD)

**Files:**
- Create: `src/music/playerState.ts`
- Test: `src/music/playerState.test.ts`

**Interfaces:**
- Consumes: `Track`, `Mode` (Task 3).
- Produces:
  ```ts
  export interface Resume { trackId: string; positionSec: number }
  export type ResumeMap = Partial<Record<Mode, Resume>>
  export function next(queue: Track[], index: number): number      // circular; cola vacía → -1
  export function prev(queue: Track[], index: number, positionSec: number): number  // si positionSec>3 reinicia (devuelve index)
  export function resumeIndex(queue: Track[], r: Resume | undefined): { index: number; positionSec: number }  // si trackId no existe → {0,0}
  export function loadResume(storage: Pick<Storage,'getItem'>): ResumeMap
  export function saveResume(storage: Pick<Storage,'setItem'>, mode: Mode, r: Resume): void  // clave 'bb.music.resume'
  ```

- [ ] **Step 1: Failing tests:** `next` circular y con 1 sola canción devuelve 0 (sin romper); `next` de cola vacía → -1; `prev` con position>3 reinicia; `prev` en índice 0 → último; `resumeIndex` encuentra por id; id desaparecido tras sync → `{0,0}`; round-trip `saveResume`/`loadResume` con un storage falso; JSON corrupto → `{}`.
- [ ] **Step 2:** Run `npx vitest run src/music/playerState.test.ts` — FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Run — PASS.
- [ ] **Step 5:** Commit `add player state helpers`.

### Task 5: Caché de audio (Cache Storage + índice IndexedDB)

**Files:**
- Create: `src/music/cache.ts`
- Test: `src/music/cache.test.ts` (con `fake-indexeddb` y un mock mínimo de `caches`)

**Interfaces:**
- Consumes: `CachedFile`, `RemoteFile` (Task 2).
- Produces:
  ```ts
  export interface CacheEntry extends CachedFile { name: string; size: number }
  export interface AudioCache {
    list(): Promise<CacheEntry[]>
    put(file: RemoteFile, data: Blob): Promise<void>   // escribe audio y luego el índice; si falla el audio no deja índice
    remove(id: string): Promise<void>
    getObjectUrl(id: string): Promise<string | null>
    usedBytes(): Promise<number>
    requestPersistence(): Promise<boolean>              // navigator.storage.persist()
  }
  export function createAudioCache(deps?: { caches?: CacheStorage; idb?: IDBFactory }): AudioCache
  ```

- [ ] **Step 1: Failing tests:** `put` + `list` + `getObjectUrl`; `remove` borra audio e índice; `put` que falla al escribir audio no deja entrada en `list`; `put` con id existente reemplaza; `usedBytes` suma sizes.
- [ ] **Step 2:** Run `npx vitest run src/music/cache.test.ts` — FAIL.
- [ ] **Step 3:** Implementar; clave de caché `bb-music-v1`, URL sintética `/__music/<id>`; índice en IndexedDB `bb-music`/store `files`.
- [ ] **Step 4:** Run — PASS.
- [ ] **Step 5:** Commit `add audio cache`.

### Task 6: Cliente Drive + orquestador de sincronización

**Files:**
- Create: `src/music/drive.ts`, `src/music/sync.ts`, `src/music/config.ts`
- Test: `src/music/sync.test.ts` (Drive y caché falsos)

**Interfaces:**
- Consumes: `planSync`, `isAudioFile`, `AudioCache`.
- Produces:
  ```ts
  // config.ts
  export const musicConfig: { clientId: string; folders: Record<Profile,string> }  // lee import.meta.env, lanza error claro si falta
  // drive.ts
  export interface DriveClient {
    listFolder(folderId: string, profile: Profile): Promise<RemoteFile[]>   // files.list q="'<id>' in parents and trashed=false", fields id,name,mimeType,modifiedTime,size, paginado
    download(id: string, signal?: AbortSignal): Promise<Blob>               // files/<id>?alt=media con Authorization Bearer
  }
  export function requestAccessToken(clientId: string): Promise<string>     // GIS initTokenClient, scope drive.readonly, token solo en memoria
  export function createDriveClient(token: string): DriveClient
  // sync.ts
  export interface SyncProgress { done: number; total: number; usedBytes: number; current?: string }
  export interface SyncResult { downloaded: number; removed: number; failed: { id: string; error: string }[] }
  export function syncMusic(drive: DriveClient, cache: AudioCache, folders: Record<Profile,string>, onProgress: (p: SyncProgress) => void): Promise<SyncResult>
  ```

- [ ] **Step 1: Failing tests (`sync.test.ts`):** descarga solo lo nuevo/modificado y borra lo removido (usa `planSync`); progreso emite `total` = canciones a descargar y `done` incremental; un 401 a mitad detiene con error `TOKEN_EXPIRED`, conserva lo ya guardado y no marca la fallida; una descarga fallida se reporta en `failed` y continúa con las demás; carpeta vacía borra del perfil lo cacheado pero no toca el otro perfil; no se usa ningún link público (solo `alt=media` con token).
- [ ] **Step 2:** Run `npx vitest run src/music/sync.test.ts` — FAIL.
- [ ] **Step 3:** Implementar `syncMusic` (secuencial, `requestPersistence` al inicio); `drive.ts` con `fetch`; cargar `https://accounts.google.com/gsi/client` bajo demanda.
- [ ] **Step 4:** Run — PASS (sync). Verificar `grep -R "token" src --include=*.ts` sin escrituras a storage.
- [ ] **Step 5:** Commit `add drive client and sync orchestrator`.

### Task 7: `MusicPlayer` (howler) en la raíz + Media Session + ducking

**Files:**
- Create: `src/music/MusicPlayer.tsx`, `src/music/engine.ts`, `src/music/musicStore.ts` (Zustand)
- Modify: `src/main.tsx` (montar `<MusicPlayer/>` fuera del router)
- Test: `src/music/engine.test.ts` (Howl mockeado)

**Interfaces:**
- Consumes: `buildQueue`, `next/prev/resumeIndex/saveResume`, `AudioCache`.
- Produces:
  ```ts
  export interface PlayerEngine {
    start(mode: Mode): Promise<void>      // arma cola desde la caché y reproduce tema → playlist; cola vacía = no hace nada
    play(): void; pause(): void; next(): void; prev(): void
    toggleShuffle(): void; setVolume(v: number): void; seek(sec: number): void
    duck(on: boolean): void               // 30 % ↔ volumen del usuario
    onChange(cb: (s: PlayerSnapshot) => void): () => void
  }
  export interface PlayerSnapshot { mode: Mode|null; track: Track|null; playing: boolean; positionSec: number; durationSec: number; volume: number; shuffle: boolean }
  ```

- [ ] **Step 1: Failing tests:** `start('memo')` reproduce primero el tema; al terminar una pista avanza a la siguiente con crossfade de 1000 ms (fade out de la actual + fade in de la siguiente); `duck(true)` lleva el volumen a 0.3×volumen y `duck(false)` lo restablece; cola vacía ⇒ `start` no lanza y `snapshot.track===null`; una sola canción ⇒ `next()` repite sin error; guarda posición cada 5 s y al pausar con `saveResume`; al `start` reanuda en la posición guardada del modo.
- [ ] **Step 2:** Run `npx vitest run src/music/engine.test.ts` — FAIL.
- [ ] **Step 3:** Implementar con `Howl({ src:[objectUrl], format:['mp3','m4a'], html5:true })`; Media Session (`setActionHandler` play/pause/nexttrack/previoustrack/seekto, `metadata` con título, artwork = portada embebida si existe, si no ícono de nota).
- [ ] **Step 4:** Run — PASS.
- [ ] **Step 5:** UI mini reproductor en la barra superior con colores del perfil (`--accent`), sin logos; reemplazar el placeholder `♪ MÚSICA [FALTA: ID]`; controles táctiles (play/pausa, ◀◀, ▶▶, aleatorio, volumen, barra de avance, título). Verificar visualmente con Playwright a 1920×1080 y 844×390.
- [ ] **Step 6:** Commit `add music player`.

### Task 8: Integración con perfiles, PAREJA y sesión (pitidos)

**Files:**
- Modify: `src/App.tsx`/acciones de selección de perfil, `src/lib/audio.ts`, pantallas de sesión
- Test: `src/music/integration.test.ts`

**Interfaces:**
- Consumes: `PlayerEngine.start/duck`, `audio.beep*`.

- [ ] **Step 1: Failing tests:** elegir MEMO llama `start('memo')`; elegir JAHZIEL `start('jahziel')`; tarjeta PAREJA `start('pair')`; `beepTick` y `beepGo` envuelven con `duck(true)` y restablecen con `duck(false)` tras el pitido (3-2-1 incluido); con caché vacía no aparece error y los pitidos suenan igual; la música no se corta al navegar entre pantallas (el reproductor sigue montado).
- [ ] **Step 2:** Run `npx vitest run src/music/integration.test.ts` — FAIL.
- [ ] **Step 3:** Conectar (el click del perfil es el gesto que habilita el autoplay); mantener `#rapido`.
- [ ] **Step 4:** Run `npm test` — todo PASS.
- [ ] **Step 5:** Commit `wire music into profiles pair and session`.

### Task 9: Pantalla Ajustes "SINCRONIZAR MÚSICA"

**Files:**
- Create: `src/screens/Settings.tsx`; Modify: router/home para llegar a Ajustes
- Test: `src/screens/Settings.test.tsx`

- [ ] **Step 1: Failing tests:** botón "SINCRONIZAR MÚSICA" llama `requestAccessToken` y `syncMusic`; muestra "12 de 30 canciones" durante el proceso y el espacio usado en MB; error `TOKEN_EXPIRED` muestra mensaje con botón de reintentar; lista cuántas canciones hay por perfil; sin configuración (`.env` faltante) muestra instrucción clara en vez de fallar.
- [ ] **Step 2:** Run `npx vitest run src/screens/Settings.test.tsx` — FAIL.
- [ ] **Step 3:** Implementar; navegable con teclado/flechas y táctil.
- [ ] **Step 4:** Run `npm test` — PASS; `npm run build` OK.
- [ ] **Step 5:** Commit `add settings screen with music sync`.

### Task 10: PWA instalable, offline y prueba real

**Files:**
- Create: `public/manifest.webmanifest`, service worker (vite-plugin-pwa) con precache de la app; Modify: `index.html`

- [ ] **Step 1:** Configurar manifest (landscape, íconos de `assets/brand`) y precache de la app; el audio sigue en Cache Storage propio.
- [ ] **Step 2:** Run `npm run build && npm run preview`; con Playwright: cargar, sincronizar con Drive falso (mock de red), poner el navegador offline y confirmar que `start('memo')` suena desde caché.
- [ ] **Step 3:** Documentar en `README.md` el paso a paso: crear Client ID en Google Cloud (tipo Web, modo prueba, agregar a Memo como usuario de prueba, origen autorizado de la URL de hosting), llenar `.env.local`, instalar la PWA en el celular y duplicar pantalla al TV.
- [ ] **Step 4:** Commit `add pwa and offline verification`.

### Task 11: Actualizar SPEC.md y CLAUDE.md (Drive + esqueleto del zip)

**Files:**
- Modify: Drive `SPEC.md` (`1gYzVevm28F-MNdA3pQ0emf_50tKlYKvi`) y `CLAUDE.md` (`15NXTiW-dYcACcgIIhbtvruofNdBddx4z`); copias en el esqueleto (`docs/SPEC.md`, `CLAUDE.md`)

- [ ] **Step 1:** Leer ambos y editar §4 (quitar react-youtube/Spotify; agregar howler.js, GIS, Cache Storage/IndexedDB), §5 (quitar `theme_song_video_id`, `music_playlist_url`; agregar config de carpetas en `household_settings` o `.env`), §8 (reescribir con fuente Drive, acceso, sincronización, caché, reproductor, comportamiento, celular+duplicado), §12 (F1: "suena el tema al elegir el perfil"; reemplazar F8 Spotify por sync/offline), §14 (quitar IDs de YouTube y música de pareja pendiente; anotar playlists por subir), y la regla de CLAUDE.md "Reproductor de música fuera del router" + "sin YouTube/Spotify".
- [ ] **Step 2:** Verificar: `grep -i -E "youtube|spotify|react-youtube|theme_song_video_id|music_playlist_url|couple_theme_video_ids"` sobre los textos resultantes devuelve 0 coincidencias.
- [ ] **Step 3:** Actualizar en Drive con `update_file` y las copias locales; informar a Memo que se modificaron.

### Task 12: Verificación final

- [ ] **Step 1:** `npm test` (esperado: todos los tests de session, pair, syncPlan, queue, playerState, cache, sync, engine, integración y Settings pasan) y `npm run build` sin errores.
- [ ] **Step 2:** Playwright a 1920×1080 y móvil horizontal: perfil → suena tema (con audio de prueba), ducking en 3-2-1, PAREJA, Ajustes.
- [ ] **Step 3:** Prueba real pendiente de Memo (no automatizable): crear el Client ID, iniciar sesión en el celular y sincronizar sus dos `tema-entrada.mp3`.

---

## Self-Review

- **Cobertura del spec:** fuente/IDs (T6 config), acceso (T6), sync+caché+progreso+persist (T2, T5, T6, T9), reproductor/howler/Media Session/ducking/crossfade (T7), comportamiento perfil/pareja/reanudar (T3, T4, T8), celular+duplicado (T1, T7, T10), docs (T11), tests de sync y cola (T2, T3).
- **Consistencia de tipos:** `Profile`, `RemoteFile`, `CachedFile`, `Track`, `Mode` se definen en T2/T3 y se usan igual después.
- **Review Focus:** cubierto en T2 (modifiedTime, no-audio), T3 (sin tema, vacío, una carpeta vacía), T4 (una sola canción), T5 (descarga cortada), T6 (token expirado).
- **Nota de alcance:** T1 es la migración mayor; si Memo prefiere, T2–T4 (lógica pura) pueden hacerse primero y ya son verificables solas.
