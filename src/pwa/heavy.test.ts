import { describe, it, expect, vi } from 'vitest';
import { missingHeavy, prepareHeavy, type HeavyDeps } from './heavy';

const manifest = { version: 'v1', heavy: [{ url: 'models/a.task', bytes: 100 }, { url: 'mediapipe/b.wasm', bytes: 300 }] };
function deps(cached: string[] = [], over: Partial<HeavyDeps> = {}): HeavyDeps & { store: Set<string> } {
  const store = new Set(cached);
  return { store, has: async (u) => store.has(u), put: async (u) => { store.add(u); }, fetchOk: async () => new Response('x'), ...over };
}

describe('missingHeavy', () => {
  it('lista solo lo que falta', async () => {
    expect((await missingHeavy(manifest, deps())).map((f) => f.url)).toEqual(['models/a.task', 'mediapipe/b.wasm']);
    expect((await missingHeavy(manifest, deps(['models/a.task']))).map((f) => f.url)).toEqual(['mediapipe/b.wasm']);
    expect(await missingHeavy(manifest, deps(['models/a.task', 'mediapipe/b.wasm']))).toEqual([]);
  });
});
describe('prepareHeavy', () => {
  it('descarga lo que falta e informa el avance en bytes', async () => {
    const d = deps(); const p = vi.fn();
    expect(await prepareHeavy(manifest, d, p)).toEqual({ ok: true });
    expect([...d.store].sort()).toEqual(['mediapipe/b.wasm', 'models/a.task']);
    expect(p).toHaveBeenLastCalledWith({ doneBytes: 400, totalBytes: 400 });
  });
  it('si un archivo falla (sin internet) se detiene sin guardar a medias y se puede reintentar', async () => {
    let n = 0; const d = deps([], { fetchOk: async () => { if (++n === 2) throw new Error('offline'); return new Response('x'); } });
    expect(await prepareHeavy(manifest, d)).toMatchObject({ ok: false });
    expect(d.store.has('models/a.task')).toBe(true); expect(d.store.has('mediapipe/b.wasm')).toBe(false);
    n = 99; expect(await prepareHeavy(manifest, d)).toEqual({ ok: true }); expect(d.store.size).toBe(2);
  });
  it('una respuesta con error HTTP no se guarda', async () => {
    const d = deps([], { fetchOk: async () => new Response('no', { status: 404 }) });
    expect(await prepareHeavy(manifest, d)).toMatchObject({ ok: false }); expect(d.store.size).toBe(0);
  });
  it('ya completo ⇒ no descarga nada', async () => {
    const fetchOk = vi.fn(async () => new Response('x')); const d = deps(['models/a.task', 'mediapipe/b.wasm'], { fetchOk });
    expect(await prepareHeavy(manifest, d)).toEqual({ ok: true }); expect(fetchOk).not.toHaveBeenCalled();
  });
});
