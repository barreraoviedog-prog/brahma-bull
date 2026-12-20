import { describe, it, expect } from 'vitest';
import { planSync, isAudioFile, type RemoteFile, type CachedFile } from './syncPlan';

const r = (id: string, over: Partial<RemoteFile> = {}): RemoteFile => ({
  id, name: `${id}.mp3`, modifiedTime: '2026-01-01T00:00:00.000Z', mimeType: 'audio/mpeg', profile: 'memo', ...over,
});
const c = (id: string, over: Partial<CachedFile> = {}): CachedFile => ({
  id, modifiedTime: '2026-01-01T00:00:00.000Z', profile: 'memo', ...over,
});

describe('planSync', () => {
  it('descarga archivos nuevos', () => {
    const p = planSync([r('a')], []);
    expect(p.download.map((f) => f.id)).toEqual(['a']);
    expect(p.keep).toEqual([]);
    expect(p.remove).toEqual([]);
  });
  it('mantiene si id y modifiedTime coinciden', () => {
    const p = planSync([r('a')], [c('a')]);
    expect(p.download).toEqual([]);
    expect(p.keep.map((f) => f.id)).toEqual(['a']);
  });
  it('re-descarga si modifiedTime cambió', () => {
    const p = planSync([r('a', { modifiedTime: '2026-02-01T00:00:00.000Z' })], [c('a')]);
    expect(p.download.map((f) => f.id)).toEqual(['a']);
    expect(p.remove).toEqual([]);
    expect(p.keep).toEqual([]);
  });
  it('borra lo que ya no está en Drive', () => {
    const p = planSync([r('a')], [c('a'), c('b')]);
    expect(p.remove.map((f) => f.id)).toEqual(['b']);
  });
  it('ignora no-audio', () => {
    const p = planSync([r('a'), r('f', { name: 'foto.jpg', mimeType: 'image/jpeg' }), r('t', { name: 'notas.txt', mimeType: 'text/plain' })], []);
    expect(p.download.map((f) => f.id)).toEqual(['a']);
    expect(isAudioFile({ name: 'x.MP3', mimeType: 'application/octet-stream' })).toBe(true);
    expect(isAudioFile({ name: 'y.m4a', mimeType: 'audio/mp4' })).toBe(true);
    expect(isAudioFile({ name: 'z.jpg', mimeType: 'image/jpeg' })).toBe(false);
  });
  it('conserva el perfil de cada archivo', () => {
    const p = planSync([r('a', { profile: 'jahziel' })], []);
    expect(p.download[0].profile).toBe('jahziel');
  });
  it('listas vacías', () => {
    expect(planSync([], [])).toEqual({ download: [], keep: [], remove: [] });
  });
});
