# Fase 7 · PWA y pulido — diseño (aprobado)

**Intención.** Instalable, una sesión completa sin internet en el TV una vez cargada, y pantallas pulidas y accesibles con control remoto.

**Enfoque elegido (1).** Service worker propio con precaché versionado (cache-first). Descartados: `vite-plugin-pwa` (dependencia grande, menos control sobre música y modelo) y solo arreglar el manifest (no cumple el offline).

**Decisiones.**
- Manifest con íconos 192/512 `any` y `maskable`, `id`, `orientation: any`; prueba que valida las reglas de Lighthouse.
- `sw.js` generado en el build con la lista de archivos y un hash de versión: precachea la app, avatares y fuentes. El modelo de MediaPipe y el wasm (~23 MB) se bajan aparte, solo al pedirlo ("Preparar medición sin internet"). No toca la caché de música. La versión nueva se activa al reabrir la app, no a mitad de una sesión.
- Fuentes Barlow y Barlow Condensed empaquetadas (sin Google Fonts).
- Aviso de medición semanal: banner en el inicio del perfil si no hay medición en la semana lunes–domingo. Sin push.
- Accesibilidad: auditoría automática con Playwright (nombres accesibles, foco visible, tamaño mínimo 28 px donde sea viable, `prefers-reduced-motion`) y correcciones.
- **Sin PIN, sin login por QR en el TV.** Decisión del usuario: uso exclusivo de él y su pareja; se entra eligiendo el perfil. Se elimina el PIN del alcance del producto.

**Fuera de alcance.** Pruebas en TV/celular reales y Lighthouse completo (no disponibles en esta sesión): se simula offline con Playwright y se valida el manifest por reglas.

**Aceptación (SPEC §12).** Instalable; sesión completa sin internet tras la primera carga.
