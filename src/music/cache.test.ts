import { describe, it, expect, beforeEach } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { createAudioCache } from './cache';
import type { RemoteFile } from './syncPlan';

function fakeCaches(failPut = false) {
  const store = new Map<string, Response>();
  const cache = {
    put: async (k: string, r: Response) => { if (failPut) throw new Error('quota'); store.set(k, r); },
    match: async (k: string) => store.get(k)?.clone(),
    delete: async (k: string) => store.delete(k),
  };
  return { caches: { open: async () => cache } as unknown as CacheStorage, store };
}
const file = (id: string, over: Partial<RemoteFile> = {}): RemoteFile => ({
  id, name: `${id}.mp3`, modifiedTime: 't1', mimeType: 'audio/mpeg', profile: 'memo', ...over,
});
const blob = (n: number) => new Blob([new Uint8Array(n)], { type: 'audio/mpeg' });

let idb: IDBFactory;
beforeEach(() => { idb = new IDBFactory(); });

describe('AudioCache', () => {
  it('put + list + getObjectUrl', async () => {
    const { caches } = fakeCaches();
    const c = createAudioCache({ caches, idb });
    await c.put(file('a'), blob(10));
    const l = await c.list();
    expect(l.map((e) => [e.id, e.size, e.modifiedTime, e.profile])).toEqual([['a', 10, 't1', 'memo']]);
    expect(await c.getObjectUrl('a')).toMatch(/^blob:/);
    expect(await c.getObjectUrl('nope')).toBeNull();
  });
  it('remove borra audio e índice', async () => {
    const { caches, store } = fakeCaches();
    const c = createAudioCache({ caches, idb });
    await c.put(file('a'), blob(5));
    await c.remove('a');
    expect(await c.list()).toEqual([]);
    expect(store.size).toBe(0);
  });
  it('si falla escribir el audio no queda entrada en el índice', async () => {
    const { caches } = fakeCaches(true);
    const c = createAudioCache({ caches, idb });
    await expect(c.put(file('a'), blob(5))).rejects.toThrow();
    expect(await c.list()).toEqual([]);
  });
  it('put con id existente reemplaza', async () => {
    const { caches } = fakeCaches();
    const c = createAudioCache({ caches, idb });
    await c.put(file('a'), blob(5));
    await c.put(file('a', { modifiedTime: 't2' }), blob(8));
    const l = await c.list();
    expect(l).toHaveLength(1);
    expect(l[0].modifiedTime).toBe('t2');
    expect(await c.usedBytes()).toBe(8);
  });
  it('usedBytes suma tamaños', async () => {
    const { caches } = fakeCaches();
    const c = createAudioCache({ caches, idb });
    await c.put(file('a'), blob(5));
    await c.put(file('b'), blob(7));
    expect(await c.usedBytes()).toBe(12);
  });
});
