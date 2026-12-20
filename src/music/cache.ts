import type { CachedFile, RemoteFile } from './syncPlan';

export interface CacheEntry extends CachedFile { name: string; size: number }
export interface AudioCache {
  list(): Promise<CacheEntry[]>;
  put(file: RemoteFile, data: Blob): Promise<void>;
  remove(id: string): Promise<void>;
  getObjectUrl(id: string): Promise<string | null>;
  usedBytes(): Promise<number>;
  requestPersistence(): Promise<boolean>;
}

const CACHE_NAME = 'bb-music-v1';
const DB_NAME = 'bb-music';
const STORE = 'files';
const urlFor = (id: string) => `/__music/${encodeURIComponent(id)}`;

const req = <T>(r: IDBRequest<T>) => new Promise<T>((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const done = (tx: IDBTransaction) => new Promise<void>((res, rej) => { tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error); });

export function createAudioCache(deps: { caches?: CacheStorage; idb?: IDBFactory } = {}): AudioCache {
  const cs = () => deps.caches ?? caches;
  const idbf = () => deps.idb ?? indexedDB;
  let dbp: Promise<IDBDatabase> | null = null;
  const db = () => dbp ??= new Promise<IDBDatabase>((res, rej) => {
    const o = idbf().open(DB_NAME, 1);
    o.onupgradeneeded = () => o.result.createObjectStore(STORE, { keyPath: 'id' });
    o.onsuccess = () => res(o.result);
    o.onerror = () => rej(o.error);
  });
  const store = async (mode: IDBTransactionMode) => { const tx = (await db()).transaction(STORE, mode); return { tx, os: tx.objectStore(STORE) }; };

  return {
    async list() { const { os } = await store('readonly'); return req(os.getAll() as IDBRequest<CacheEntry[]>); },
    async put(file, data) {
      // 1) audio, 2) index: if the audio write fails there is no index entry (never a half-synced song).
      const cache = await cs().open(CACHE_NAME);
      await cache.put(urlFor(file.id), new Response(data, { headers: { 'Content-Type': data.type || file.mimeType } }));
      try {
        const { tx, os } = await store('readwrite');
        os.put({ id: file.id, name: file.name, modifiedTime: file.modifiedTime, profile: file.profile, size: data.size } satisfies CacheEntry);
        await done(tx);
      } catch (e) { await cache.delete(urlFor(file.id)); throw e; }
    },
    async remove(id) {
      const cache = await cs().open(CACHE_NAME);
      await cache.delete(urlFor(id));
      const { tx, os } = await store('readwrite');
      os.delete(id);
      await done(tx);
    },
    async getObjectUrl(id) {
      const cache = await cs().open(CACHE_NAME);
      const res = await cache.match(urlFor(id));
      return res ? URL.createObjectURL(await res.blob()) : null;
    },
    async usedBytes() { return (await this.list()).reduce((n, e) => n + e.size, 0); },
    async requestPersistence() {
      try { return (await navigator.storage?.persist?.()) ?? false; } catch { return false; }
    },
  };
}
