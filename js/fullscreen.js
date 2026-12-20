// Fullscreen + landscape, always (SPEC §16.15). First touch or key: requestFullscreen(), then orientation.lock('landscape').
// If the user leaves fullscreen, a discreet "⛶ Pantalla completa" button (outside the re-rendered stage) brings it back.
const root = document.documentElement;
const canFs = () => !!(root.requestFullscreen || root.webkitRequestFullscreen);
const isFs = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
const installed = () => matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

export async function goFullscreen() {
  try { if (!isFs()) await (root.requestFullscreen?.() ?? root.webkitRequestFullscreen?.()); } catch { /* needs a user gesture; the button retries */ }
  try { await screen.orientation?.lock?.('landscape'); } catch { /* desktop / iOS: not supported */ }
}

export function initFullscreen() {
  if (!canFs()) return; // iPhone Safari has no fullscreen for pages: the PWA install gives it
  const btn = document.createElement('button');
  btn.id = 'fs-btn'; btn.type = 'button'; btn.textContent = '⛶ Pantalla completa'; btn.setAttribute('aria-label', 'Pantalla completa');
  btn.addEventListener('click', (e) => { e.stopPropagation(); void goFullscreen(); });
  document.body.appendChild(btn);
  const sync = () => { btn.hidden = isFs() || installed(); };
  document.addEventListener('fullscreenchange', sync); document.addEventListener('webkitfullscreenchange', sync);
  sync();
  const first = () => { removeEventListener('pointerdown', first, true); removeEventListener('keydown', first, true); if (!installed()) void goFullscreen(); };
  addEventListener('pointerdown', first, true); addEventListener('keydown', first, true);
}
