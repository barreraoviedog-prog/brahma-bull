import { createHash } from 'node:crypto';

/** Where a built file goes: 'shell' (precached on install), 'heavy' (downloaded on demand), 'skip' (never cached by the app shell). */
export function classify(path) {
  if (path === 'sw.js' || path === 'precache.json') return 'skip';
  if (path.startsWith('models/') || path.startsWith('mediapipe/')) return 'heavy';
  if (path.startsWith('exercises/webp/')) return 'skip'; // animated-WebP fallback: fetched from the network only if a TV's <video> fails
  return 'shell';
}
/** Version = hash of every shell file (path + content), so any change ships a new cache and old ones are dropped. */
export function versionOf(files) {
  const h = createHash('sha1');
  for (const f of [...files].sort((a, b) => a.path.localeCompare(b.path))) { h.update(f.path); h.update(f.data); }
  return h.digest('hex').slice(0, 10);
}
export function renderSw(template, { version, shell, heavy }) {
  return template.replace("'__VERSION__'", JSON.stringify(version)).replace('__SHELL__', JSON.stringify(shell)).replace('__HEAVY__', JSON.stringify(heavy));
}
