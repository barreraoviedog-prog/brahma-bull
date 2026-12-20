# AUDITORÍA — estado inicial (2026-12-20)

Repositorio verificado: `barreraoviedog-prog/brahma-bull` (público, rama por defecto `main`, permisos de administración del dueño). Publicación: GitHub Pages mediante `.github/workflows/deploy.yml`, que despliega cada push a `main` (`npm ci && npm run build`, artefacto `dist/`).

## Herramientas y vinculación (Fase 0)
| Punto | Resultado |
|---|---|
| Git | 2.43.0 |
| GitHub CLI | 2.89.0. `gh auth status` informa que el `GH_TOKEN` del entorno es inválido. Aun así, el push y la lectura de **este** repositorio funcionan, porque la sesión en la nube los enruta con sus propias credenciales. |
| Remote | `origin https://github.com/barreraoviedog-prog/brahma-bull` (fetch y push) |
| API de repos de terceros | Bloqueada en esta sesión (403 "acceso no habilitado"). Para la investigación se usó el registro de npm. |
| Ramas | `main` (y ahora `feature/bull-ai-coach`) |
| Servidor MCP oficial de GitHub | Evaluado, **no instalado**: `gh` y el proxy de la sesión ya cubren lo necesario, y un servidor extra ampliaría permisos sin aportar nada. Si se usara, sería con un token de grano fino limitado a este repositorio (Contents + Pull requests: lectura/escritura), creado por ti en GitHub, nunca pegado en el chat. |

Si fuera necesario autenticar `gh` en tu computador, el flujo oficial es `gh auth login --web` (abre el navegador, sin pegar tokens).

## Estructura
- Interfaz: `index.html`, `css/styles.css` (423 líneas), `js/*.js` (app, progress, session, pair, nav, fullscreen, data). SPA con DOM vanilla, sin framework ni router (`stage.innerHTML`).
- Lógica en TypeScript: `src/engine` (rutinas, calendario, pareja, progresión), `src/store` (repo sobre `localStorage`), `src/analysis` (MediaPipe sobre fotos, informe con IA vía Edge Function), `src/music` (Drive + caché IndexedDB), `src/camera`, `src/cloud` (Supabase), `src/pwa`.
- Medios: `public/exercises` (31 MB: 35 videos, miniaturas y WebP de respaldo), `public/brand`, `public/assets`.
- Edge Functions: `supabase/`.
- Dependencias: vite 8, vitest 5, typescript 7, `@mediapipe/tasks-vision` 1.5.0, supabase-js, howler, qrcode, zod, motion. `npm outdated`: sin pendientes. `npm audit --omit=dev`: 0 vulnerabilidades.

## Pruebas existentes (antes de esta rama)
- Vitest: 337 pruebas en 41 archivos (motor, tienda, análisis, música, PWA, mapeo con la nube).
- `node --test`: 24 pruebas de la máquina de sesión y del modo pareja.
- Playwright (scripts `e2e/*.cjs`, no hay runner): menús, descanso, pantalla completa, video, música en pareja.

## Hallazgos
1. **Generador de rutinas** (corregido en esta rama): MEMO sin mancuernas recibía un lunes de fuerza con un solo ejercicio (`superman`), 16 min. Causas: (a) no hay ejercicios de peso corporal de pecho, bíceps o tríceps con animación en el catálogo; (b) el calentamiento consumía `flexiones`, el único ejercicio de pecho posible; (c) la selección por ranuras era secuencial y no reasignaba.
2. **41 capturas PNG versionadas en `e2e/`** (resultados de pruebas manuales): inflan el repositorio (`.git` ≈ 97 MB). Pendiente: moverlas a un artefacto de CI o a `.gitignore`.
3. **Duplicación**: `js/pair.js` y `js/session.js` repiten la lógica de límites de tiempo; `scripts/` tiene varios importadores de medios casi iguales (`build-wger`, `build-namnq`, `import-*`).
4. **Datos**: el estado vive en `localStorage` (perfiles, programa, registros, mediciones). Las fotos en IndexedDB (`src/analysis/photos.ts`). No hay migraciones versionadas todavía (Fase 5).
5. **Cobertura de dispositivos reales**: nada probado aún en el navegador de la TV Philips ni con la cámara del celular (solo emulación con Playwright).
6. La duración que mostraba la pantalla de plan no incluía las transiciones entre ejercicios.

## Qué se conserva
Todas las funciones existentes, los datos guardados (los programas antiguos se regeneran en el mismo lugar al detectar que no tienen el estado de validación, sin tocar registros ni mediciones) y la identidad visual.
