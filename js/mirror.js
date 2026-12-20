// Duplicar pantalla en la TV (Presentation API). El navegador del celular busca las TV con Chromecast / Google TV en la MISMA Wi-Fi
// y abre esta app en la TV en modo espejo (#tv-espejo); el celular le envía lo que se ve (HTML ya dibujado), sin fotos ni datos personales.
import { receiverUrl, availabilityText, isReceiverHash } from '../src/cast/presentation.ts';

const supported = () => typeof window !== 'undefined' && 'PresentationRequest' in window;

/* ---------------- sender (phone) ---------------- */
let request = null, connection = null, observer = null, timer = 0;

/** Clean copy of the screen: no overlays, no photo blobs (they would not load on the TV and must not leave the phone). */
export function snapshot(stage) {
  const c = stage.cloneNode(true);
  c.querySelectorAll('#cast-ov, #g-ov, .toast').forEach((n) => n.remove());
  c.querySelectorAll('img[src^="blob:"], img[src^="data:"]').forEach((n) => n.remove());
  const w = parseInt(stage.style.width, 10) || null, h = parseInt(stage.style.height, 10) || null;
  return { html: c.innerHTML, cls: stage.className, theme: stage.dataset.theme ?? 'none', w, h };
}
function push(stage) { if (connection?.state === 'connected') connection.send(JSON.stringify(snapshot(stage))); }

export function mirrorState() { return connection?.state === 'connected' ? 'on' : 'off'; }

export function initSender(stage) {
  window.__mirror = { snapshot: () => snapshot(stage) }; // test hook
  if (!supported() || request) return;
  try {
    request = new PresentationRequest([receiverUrl(location.href)]);
    navigator.presentation.defaultRequest = request; // also shows our app in Chrome's own "Transmitir…" menu
  } catch { request = null; }
}

/** Updates `cb(text)` with how many TVs the browser sees on the Wi-Fi. */
export async function watchAvailability(cb) {
  if (!supported() || !request) { cb(availabilityText('unsupported'), 'unsupported'); return; }
  cb(availabilityText('checking'), 'checking');
  try {
    const a = await request.getAvailability();
    const show = () => cb(availabilityText(a.value ? 'some' : 'none'), a.value ? 'some' : 'none');
    a.onchange = show; show();
  } catch { cb(availabilityText('none'), 'none'); }
}

/** Opens the browser's own list of TVs on the same Wi-Fi; on choosing one, the TV opens the app and mirroring starts. */
export async function startMirror(stage, onState) {
  if (!supported() || !request) return false;
  try {
    connection = await request.start();
    const sync = () => push(stage);
    connection.onconnect = () => { onState?.('on'); sync(); };
    connection.onclose = connection.onterminate = () => { stopMirror(); onState?.('off'); };
    observer = new MutationObserver(() => { if (!timer) timer = setTimeout(() => { timer = 0; sync(); }, 120); });
    observer.observe(stage, { subtree: true, childList: true, attributes: true, characterData: true });
    sync(); onState?.('on');
    return true;
  } catch (e) { onState?.(e?.name === 'NotFoundError' ? 'none' : e?.name === 'AbortError' ? 'cancel' : 'error'); return false; }
}
export function stopMirror() { observer?.disconnect(); observer = null; clearTimeout(timer); timer = 0; try { connection?.terminate(); } catch { /* already closed */ } connection = null; }

/* ---------------- receiver (TV) ---------------- */
export const isReceiver = () => isReceiverHash(location.hash);

export function startReceiver() {
  document.body.classList.add('receiver');
  const stage = document.getElementById('stage');
  stage.innerHTML = '<div class="rc-wait"><div class="t">BRHAMA BULL</div><p>Esperando al celular…</p></div>';
  const fit = () => {
    const w = +stage.dataset.w || 1920, h = +stage.dataset.h || 1080;
    stage.style.width = `${w}px`; stage.style.height = `${h}px`;
    stage.style.transform = `translate(-50%, -50%) scale(${Math.min(innerWidth / w, innerHeight / h)})`;
  };
  const apply = (s) => {
    const keep = new Map(); stage.querySelectorAll('video').forEach((v) => keep.set(v.getAttribute('src'), v)); // keep playing videos (no restart on each update)
    stage.innerHTML = s.html; stage.className = s.cls.replace(/\bpt\b/, (m) => (s.w ? m : '')); stage.dataset.theme = s.theme;
    stage.dataset.w = s.w ?? ''; stage.dataset.h = s.h ?? '';
    stage.querySelectorAll('video').forEach((v) => { const old = keep.get(v.getAttribute('src')); if (old) v.replaceWith(old); else v.muted = true, v.play?.().catch(() => {}); });
    fit();
  };
  addEventListener('resize', fit); fit();
  window.__mirrorApply = apply; // test hook
  const hook = (c) => { c.onmessage = (e) => { try { const m = JSON.parse(e.data); if (m && typeof m.html === 'string') apply(m); } catch { /* ignore */ } }; };
  const list = navigator.presentation?.receiver?.connectionList;
  list?.then((l) => { l.connections.forEach(hook); l.onconnectionavailable = (e) => hook(e.connection); });
}
