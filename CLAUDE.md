# BRHAMA BULL — instrucciones para Claude Code

App web (PWA) de entrenamiento en casa para 2 perfiles (MEMO y JAHZIEL), más un **modo PAREJA** para entrenar juntos en pantalla dividida, cada uno con su propio programa. Está diseñada para verse en un TV 16:9 y usarse con control remoto, teclado o celular. La especificación completa está en `docs/SPEC.md`: léela antes de cada fase.

## Reglas del proyecto

- **Idioma**: toda la interfaz en español de Chile. El código, los nombres de variables y los commits van en inglés.
- **TV primero**: el diseño base es 1920×1080 y se escala con `rem`/`vw`. El texto mínimo es de 28 px a 1080p y tiene que leerse a 3 m. Todo lo navegable lleva un anillo de foco grande y visible.
- **Navegación con control remoto**: usa `@noriginmedia/norigin-spatial-navigation` en todas las pantallas. Flechas, Enter y Atrás (Backspace/Escape) tienen que funcionar sin mouse.
- **Diseño**: las maquetas en `design-refs/` son la referencia visual obligatoria. Repliquen su estructura, jerarquía y paleta. Los números que aparecen en las maquetas son de ejemplo.
- **Temas por perfil**: los colores salen de variables CSS en `src/theme/`. No escribas colores en duro dentro de los componentes.
  - MEMO: negro `#0B0B0B`, rojo `#E10600`, amarillo `#FFD400`, blanco `#FFFFFF`.
  - JAHZIEL: negro `#0B0B0B`, rosado `#FF4FA3`, violeta `#7B2FF7`, blanco `#FFFFFF`.
  - PAREJA: pantalla dividida. La mitad izquierda usa el tema de MEMO y la derecha el de JAHZIEL; los elementos compartidos (reloj, barra superior, botones) van en blanco sobre negro. Cada mitad se envuelve en su propio proveedor de tema.
- **Modo pareja**: nunca mezcla los programas. Solo los sincroniza con un reloj compartido (`src/engine/couple.ts`, SPEC §10.3 y §11.1), y cada perfil guarda su propio registro.
- **Tipografía**: Barlow Condensed (800, cursiva) para títulos y Barlow para el texto, desde Google Fonts.
- **Nunca inventes métricas corporales, % de grasa ni diagnósticos.** La app mide proporciones relativas y muestra "—" cuando no hay dato.
- **Motor de rutinas determinista**: funciones puras en `src/engine/` con tests en Vitest. Claude (API) puede sugerir énfasis, pero el motor valida y decide.
- **Fotos corporales privadas**: van en un bucket privado de Supabase con URLs firmadas de corta duración. Nunca deben quedar públicas ni aparecer en logs.
- **Claves**: la API key de Anthropic vive solo en la Edge Function de Supabase, nunca en el frontend.
- **Reproductor de música**: `<MusicPlayer/>` (howler.js) va montado en la raíz, fuera del router, para que la música no se corte al cambiar de pantalla.
- **Música**: solo MP3/M4A propios de Google Drive (SPEC §8). Nada de YouTube, YouTube Music ni Spotify. Los IDs de carpeta van en `.env`/`household_settings`, nunca en el código. El token de Drive vive solo en memoria (no en Supabase ni en logs) y nunca se usan links públicos. El entrenamiento reproduce siempre desde la caché local y debe funcionar sin internet; con la caché vacía solo suenan los pitidos.

## Comandos

- `npm run dev` levanta el servidor de desarrollo.
- `npm run test` corre Vitest (motor de rutinas, métricas, temporizador).
- `npm run e2e` corre Playwright en un viewport de 1920×1080.
- `npm run build` genera el build de producción y la PWA.

## Forma de trabajo

1. Trabaja por fases, en el orden de `docs/SPEC.md` §12. No pases a la siguiente sin cumplir sus criterios de aceptación.
2. Antes de cada fase, usa el skill de brainstorming y luego writing-plans (superpowers). Escribe primero los tests de la lógica.
3. Al cerrar una pantalla, revísala con Playwright a 1920×1080, compárala con su maqueta y corrige las diferencias.
4. Si falta un dato (pesos de las mancuernas, IDs de canciones, etc.), usa un placeholder visible `[FALTA: …]` y avísame. No lo inventes.

## Reglas añadidas (v1.1)
- Música: sin barra de reproducción; solo tema de entrada + mezcla; M/N; aviso de 3 s. El token de Drive vive en memoria.
- Análisis: la foto real es la base; nunca monigote. Nada de % de grasa, IMC, kg ni diagnóstico (texto rechazado por Zod). Fotos privadas; la API key de Anthropic solo en la Edge Function.
- MediaPipe: delegado GPU primero (el CPU aborta con máscaras en tasks-vision 1.5.0).
- Ejercicios: animaciones = videos de wger.de (CC-BY-SA, `npm run wger`), mínimo 6 cuadros (`MIN_FRAMES`); un ejercicio solo entra al catálogo si tiene animación real (namnq CC0 / wger CC-BY-SA); los que no, se reemplazan por equivalentes (SPEC §16.11). No publicar GIF de Gym visual sin licencia. Teclas L (0,5×), P (pausa), ▲▼ (cuadro a cuadro).
- Siempre horizontal 16:9 escalado y pantalla completa (`js/fullscreen.js`, manifest landscape). No hay diseño vertical.
- Cada commit lleva el trailer Co-Authored-By y Claude-Session.
- Guías de medición: avatar del perfil (`public/brand/avatar-{perfil}-{vista}.png`, generado con `npm run avatars`), gris al 38 % con contorno `var(--hdr)`. Si falta, silueta genérica en el color del perfil; nunca monigotes de puntos.
- Animaciones: mínimo 6 cuadros reales por ejercicio (`MIN_FRAMES`, `hasValidAnimation`). Sin animación válida, el ejercicio no entra a rutinas ni se muestra; free-exercise-db solo da datos. El test falla si algún ejercicio de las rutinas tiene frameCount < 6.
- PAREJA: cada perfil tiene su propio botón NUEVA MEDICIÓN con su avatar.
- No hay "transmitir pantalla": la app se abre directo en el navegador de la TV (Ajustes › Abrir en el TV, con QR). Videos: muted/playsinline/loop/autoplay con WebP de respaldo a los 3 s; solo se precarga el siguiente. Un popup (p. ej. el de Google) saca de pantalla completa: nunca abrir popups al elegir perfil.
- Medios por género: JAHZIEL usa `female` primero (`clipFor`); si falta, el masculino y queda en `docs/jahziel-femenino.md`. Importador RepDB listo (`npm run repdb`).
- Plan de hoy en descanso: nunca vacío; 3 opciones (MOVILIDAD SUAVE, ENTRENAR IGUAL, ELEGIR RUTINA); EMPEZAR solo con ≥ 1 ejercicio (`canStart`). Temporizador de foto 3/5/10 s (defecto 5). PAREJA: música aleatoria sin ningún `tema-entrada*` (SPEC §16.14).
