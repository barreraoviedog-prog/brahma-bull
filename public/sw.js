// App shell cache so the app opens offline. Music lives in its own Cache Storage ('bb-music-v1'); this worker never touches it.
const SHELL = 'bb-shell-v1';
self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('bb-shell-') && k !== SHELL) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // Google / Drive / fonts go to the network
  e.respondWith((async () => {
    const c = await caches.open(SHELL);
    try { const r = await fetch(e.request); if (r.ok) c.put(e.request, r.clone()); return r; }
    catch { return (await c.match(e.request)) || (await c.match('./')) || Response.error(); }
  })());
});
