import type { Mode, Track } from './queue';

export interface Resume { trackId: string; positionSec: number }
export type ResumeMap = Partial<Record<Mode, Resume>>;

const KEY = 'bb.music.resume';

export function next(queue: Track[], index: number): number {
  if (!queue.length) return -1;
  return (index + 1) % queue.length;
}

export function prev(queue: Track[], index: number, positionSec: number): number {
  if (!queue.length) return -1;
  if (positionSec > 3) return index;
  return (index - 1 + queue.length) % queue.length;
}

export function resumeIndex(queue: Track[], r: Resume | undefined): { index: number; positionSec: number } {
  if (!r) return { index: 0, positionSec: 0 };
  const index = queue.findIndex((t) => t.id === r.trackId);
  return index < 0 ? { index: 0, positionSec: 0 } : { index, positionSec: r.positionSec };
}

export function loadResume(storage: Pick<Storage, 'getItem'>): ResumeMap {
  try {
    const v = JSON.parse(storage.getItem(KEY) ?? '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch { return {}; }
}

export function saveResume(storage: Pick<Storage, 'setItem' | 'getItem'>, mode: Mode, r: Resume): void {
  const all = loadResume(storage);
  all[mode] = r;
  storage.setItem(KEY, JSON.stringify(all));
}
