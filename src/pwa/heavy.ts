export interface HeavyManifest { version: string; heavy: { url: string; bytes: number }[] }
export interface HeavyDeps {
  has(url: string): Promise<boolean>;
  put(url: string, res: Response): Promise<void>;
  fetchOk(url: string): Promise<Response>;
}
export const HEAVY_CACHE = 'bb-heavy-v1';

export async function missingHeavy(m: HeavyManifest, d: Pick<HeavyDeps, 'has'>) {
  const out = []; for (const f of m.heavy) if (!(await d.has(f.url))) out.push(f); return out;
}
/** Downloads the measurement model + wasm into the cache the service worker reads. Each file is stored only when whole. */
export async function prepareHeavy(m: HeavyManifest, d: HeavyDeps, onProgress?: (p: { doneBytes: number; totalBytes: number }) => void): Promise<{ ok: true } | { ok: false; message: string }> {
  const todo = await missingHeavy(m, d); const totalBytes = todo.reduce((s, f) => s + f.bytes, 0); let doneBytes = 0;
  try {
    for (const f of todo) {
      const res = await d.fetchOk(f.url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await d.put(f.url, res); doneBytes += f.bytes; onProgress?.({ doneBytes, totalBytes });
    }
    return { ok: true };
  } catch (e) { return { ok: false, message: e instanceof Error ? e.message : 'error' }; }
}

/** Browser wiring: manifest from precache.json, files in Cache Storage under their absolute URL. */
export async function browserHeavy() {
  const abs = (u: string) => new URL(u, document.baseURI).href;
  const manifest: HeavyManifest = await (await fetch('precache.json', { cache: 'no-store' })).json();
  const cache = await caches.open(HEAVY_CACHE);
  const deps: HeavyDeps = { has: async (u) => !!(await cache.match(abs(u))), put: (u, r) => cache.put(abs(u), r), fetchOk: (u) => fetch(abs(u)) };
  return { manifest, deps };
}
