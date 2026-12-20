import type { View } from './quality';

/** Body photos live only in this device's IndexedDB. They never go to logs; deleting a measurement deletes its photos. */
export function createPhotoStore(dbName = 'bb-photos') {
  const open = () => new Promise<IDBDatabase>((ok, fail) => {
    const r = indexedDB.open(dbName, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photos');
    r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error);
  });
  const tx = async <T,>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> => {
    const db = await open();
    return new Promise((ok, fail) => {
      const t = db.transaction('photos', mode); const req = f(t.objectStore('photos'));
      t.oncomplete = () => { db.close(); ok(req ? (req.result as T) : undefined); }; t.onerror = () => { db.close(); fail(t.error); };
    });
  };
  const key = (id: string, v: View) => `${id}/${v}`;
  return {
    put: async (id: string, v: View, b: Blob) => { await tx('readwrite', (s) => s.put(b, key(id, v))); },
    get: async (id: string, v: View) => ((await tx<Blob | undefined>('readonly', (s) => s.get(key(id, v)))) ?? null) as Blob | null,
    removeMeasurement: async (id: string) => { await tx('readwrite', (s) => { s.delete(IDBKeyRange.bound(`${id}/`, `${id}/\uffff`)); }); },
    clear: async () => { await tx('readwrite', (s) => { s.clear(); }); },
  };
}
export const photos = createPhotoStore();
