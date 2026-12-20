import { describe, it, expect } from 'vitest';
import { next, prev, resumeIndex, loadResume, saveResume } from './playerState';
import type { Track } from './queue';

const t = (id: string): Track => ({ id, name: id, profile: 'memo', isTheme: false, title: id });
const q = [t('a'), t('b'), t('c')];

describe('navegación', () => {
  it('next es circular', () => { expect(next(q, 0)).toBe(1); expect(next(q, 2)).toBe(0); });
  it('next con una sola canción devuelve 0', () => { expect(next([t('a')], 0)).toBe(0); });
  it('next de cola vacía → -1', () => { expect(next([], 0)).toBe(-1); });
  it('prev con position>3 reinicia la canción', () => { expect(prev(q, 1, 5)).toBe(1); });
  it('prev retrocede y en 0 va al último', () => { expect(prev(q, 2, 1)).toBe(1); expect(prev(q, 0, 1)).toBe(2); });
  it('prev de cola vacía → -1', () => { expect(prev([], 0, 0)).toBe(-1); });
});

describe('reanudar', () => {
  it('encuentra por id', () => { expect(resumeIndex(q, { trackId: 'c', positionSec: 42 })).toEqual({ index: 2, positionSec: 42 }); });
  it('id desaparecido tras sync → inicio', () => { expect(resumeIndex(q, { trackId: 'zzz', positionSec: 9 })).toEqual({ index: 0, positionSec: 0 }); });
  it('sin dato → inicio', () => { expect(resumeIndex(q, undefined)).toEqual({ index: 0, positionSec: 0 }); });
  it('round-trip por modo', () => {
    const m = new Map<string, string>();
    const st = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    saveResume(st, 'memo', { trackId: 'a', positionSec: 3 });
    saveResume(st, 'pair', { trackId: 'b', positionSec: 7 });
    expect(loadResume(st)).toEqual({ memo: { trackId: 'a', positionSec: 3 }, pair: { trackId: 'b', positionSec: 7 } });
  });
  it('JSON corrupto → {}', () => { expect(loadResume({ getItem: () => '{no' })).toEqual({}); });
});
