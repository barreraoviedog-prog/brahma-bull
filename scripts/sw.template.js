// BRHAMA BULL service worker. Generated into dist/sw.js by scripts/build-sw.mjs (version + file lists are injected).
// Strategy: cache-first for the app shell (works offline after the first load). The measurement model and wasm (~23 MB)
// live in 'bb-heavy-v1', filled on demand by the page. Music lives in 'bb-music-v1' and is never touched here.
const VERSION = '__VERSION__';
const SHELL = `bb-shell-${VERSION}`;
const HEAVY = 'bb-heavy-v1';
const SHELL_FILES = __SHELL__;
const url = (p) => new URL(p, self.registration.scope).href;

// skipWaiting: a new version takes over at once. The page (js/app.js) only reloads itself when no workout is running, so a session is never swapped mid-way.
self.addEventListener('install', (e) => e.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_FILES.map(url))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('bb-shell-') && k !== SHELL) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const r = e.request; const u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return; // Google / Drive / Supabase go to the network
  e.respondWith((async () => {
    const hit = await caches.match(r, { ignoreSearch: true, ignoreVary: true }) // fonts load in CORS mode (Origin header): without ignoreVary a 'Vary: Origin' response misses offline;
    if (hit) return hit;
    try { return await fetch(r); }
    catch {
      if (r.mode === 'navigate') return (await caches.match(url('index.html'))) || Response.error();
      return Response.error();
    }
  })());
});
