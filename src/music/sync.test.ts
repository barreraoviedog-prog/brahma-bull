import { describe, it, expect } from 'vitest';
import { syncMusic, TokenExpiredError, type DriveClient } from './sync';
import type { AudioCache, CacheEntry } from './cache';
import type { Profile, RemoteFile } from './syncPlan';

const rf = (id: string, profile: Profile, mt = 't1', name = `${id}.mp3`): RemoteFile => ({ id, name, modifiedTime: mt, mimeType: 'audio/mpeg', profile });
const folders = { memo: 'F-M', jahziel: 'F-J' };

function fakeCache(initial: CacheEntry[] = []) {
  const m = new Map(initial.map((e) => [e.id, e]));
  const cache: AudioCache = {
    list: async () => [...m.values()],
    put: async (f, d) => { m.set(f.id, { id: f.id, name: f.name, modifiedTime: f.modifiedTime, profile: f.profile, size: d.size }); },
    remove: async (id) => { m.delete(id); },
    getObjectUrl: async () => null,
    usedBytes: async () => [...m.values()].reduce((n, e) => n + e.size, 0),
    requestPersistence: async () => true,
  };
  return { cache, m };
}
function fakeDrive(files: Record<string, RemoteFile[]>, fail: Record<string, Error> = {}) {
  const downloaded: string[] = [];
  const listed: string[] = [];
  const drive: DriveClient = {
    listFolder: async (folderId) => { listed.push(folderId); return files[folderId] ?? []; },
    download: async (id) => { if (fail[id]) throw fail[id]; downloaded.push(id); return new Blob([new Uint8Array(4)]); },
  };
  return { drive, downloaded, listed };
}
const entry = (id: string, profile: Profile, mt = 't1'): CacheEntry => ({ id, name: `${id}.mp3`, modifiedTime: mt, profile, size: 4 });

describe('syncMusic: temas y diagnóstico', () => {
  it('descarga primero el tema de entrada y avisa cuando está listo', async () => {
    const { cache } = fakeCache();
    const { drive, downloaded } = fakeDrive({ 'F-M': [rf('z', 'memo', 't', 'zeta.mp3'), rf('t', 'memo', 't', 'tema-entrada.mp3')], 'F-J': [] });
    const ready: string[] = [];
    await syncMusic(drive, cache, folders, () => {}, { onThemeReady: (p) => ready.push(p) });
    expect(downloaded[0]).toBe('t');
    expect(ready).toEqual(['memo']);
  });
  it('cuenta audios encontrados e ignorados por carpeta (imágenes, mayúsculas .MP3)', async () => {
    const { cache } = fakeCache();
    const img: RemoteFile = { id: 'i', name: 'portada.jpg', modifiedTime: 't', mimeType: 'image/jpeg', profile: 'jahziel' };
    const { drive } = fakeDrive({ 'F-M': [], 'F-J': [rf('a', 'jahziel', 't', '03. Tema.MP3'), img] });
    const r = await syncMusic(drive, cache, folders, () => {});
    expect(r.found).toEqual({ memo: 0, jahziel: 1 });
    expect(r.ignored).toEqual({ memo: 0, jahziel: 1 });
  });
});

describe('syncMusic', () => {
  it('descarga solo lo nuevo o modificado y borra lo removido', async () => {
    const { cache, m } = fakeCache([entry('keep', 'memo'), entry('mod', 'memo', 'old'), entry('gone', 'jahziel')]);
    const { drive, downloaded } = fakeDrive({ 'F-M': [rf('keep', 'memo'), rf('mod', 'memo', 'new'), rf('nuevo', 'memo')], 'F-J': [] });
    const r = await syncMusic(drive, cache, folders, () => {});
    expect(downloaded.sort()).toEqual(['mod', 'nuevo']);
    expect(m.has('gone')).toBe(false);
    expect(m.get('mod')!.modifiedTime).toBe('new');
    expect(r).toMatchObject({ downloaded: 2, removed: 1, failed: [] });
  });
  it('consulta solo las dos carpetas configuradas', async () => {
    const { cache } = fakeCache();
    const { drive, listed } = fakeDrive({});
    await syncMusic(drive, cache, folders, () => {});
    expect(listed.sort()).toEqual(['F-J', 'F-M']);
  });
  it('progreso: total = a descargar, done incremental', async () => {
    const { cache } = fakeCache();
    const { drive } = fakeDrive({ 'F-M': [rf('a', 'memo'), rf('b', 'memo')], 'F-J': [rf('c', 'jahziel')] });
    const ev: [number, number][] = [];
    await syncMusic(drive, cache, folders, (p) => ev.push([p.done, p.total]));
    expect(ev[ev.length - 1]).toEqual([3, 3]);
    expect(ev.every(([, t]) => t === 3)).toBe(true);
    expect(ev.map(([d]) => d)).toEqual([...ev.map(([d]) => d)].sort((x, y) => x - y));
  });
  it('401 a mitad: detiene con TokenExpiredError y conserva lo ya guardado', async () => {
    const { cache, m } = fakeCache();
    const { drive } = fakeDrive({ 'F-M': [rf('a', 'memo'), rf('b', 'memo'), rf('c', 'memo')], 'F-J': [] }, { b: new TokenExpiredError() });
    await expect(syncMusic(drive, cache, folders, () => {})).rejects.toBeInstanceOf(TokenExpiredError);
    expect(m.has('a')).toBe(true);
    expect(m.has('b')).toBe(false);
    expect(m.has('c')).toBe(false);
  });
  it('una descarga fallida se reporta y continúa', async () => {
    const { cache, m } = fakeCache();
    const { drive } = fakeDrive({ 'F-M': [rf('a', 'memo'), rf('b', 'memo'), rf('c', 'memo')], 'F-J': [] }, { b: new Error('red') });
    const r = await syncMusic(drive, cache, folders, () => {});
    expect(r.failed).toEqual([{ id: 'b', error: 'red' }]);
    expect(m.has('a') && m.has('c')).toBe(true);
    expect(m.has('b')).toBe(false);
  });
  it('carpeta vacía borra solo lo cacheado de ese perfil', async () => {
    const { cache, m } = fakeCache([entry('m1', 'memo'), entry('j1', 'jahziel')]);
    const { drive } = fakeDrive({ 'F-M': [], 'F-J': [rf('j1', 'jahziel')] });
    await syncMusic(drive, cache, folders, () => {});
    expect(m.has('m1')).toBe(false);
    expect(m.has('j1')).toBe(true);
  });
  it('ignora archivos que no son audio', async () => {
    const { cache, m } = fakeCache([entry('x', 'memo')]);
    const { drive, downloaded } = fakeDrive({ 'F-M': [{ ...rf('f', 'memo'), name: 'foto.jpg', mimeType: 'image/jpeg' }], 'F-J': [] });
    await syncMusic(drive, cache, folders, () => {});
    expect(downloaded).toEqual([]);
    expect(m.has('x')).toBe(false);
  });
});
