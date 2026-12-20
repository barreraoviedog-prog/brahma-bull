import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { createPhotoStore } from './photos';

describe('photoStore (solo en el dispositivo)', () => {
  it('guarda, lee y borra las fotos de una medición', async () => {
    const s = createPhotoStore('t1');
    await s.put('m1', 'front', new Blob(['aaa'])); await s.put('m1', 'side', new Blob(['bb'])); await s.put('m2', 'front', new Blob(['c']));
    expect((await s.get('m1', 'front'))!.size).toBe(3); expect(await s.get('m1', 'back')).toBeNull();
    await s.removeMeasurement('m1');
    expect(await s.get('m1', 'front')).toBeNull(); expect(await s.get('m1', 'side')).toBeNull(); expect((await s.get('m2', 'front'))!.size).toBe(1);
  });
  it('borrar todo deja la base vacía', async () => {
    const s = createPhotoStore('t2'); await s.put('x', 'back', new Blob(['z'])); await s.clear(); expect(await s.get('x', 'back')).toBeNull();
  });
});
