import { levelRank } from './exercises';
import type { Equipment, Level } from './types';

export const REP_LOW = 8;
export const REP_BASE = 10;
export const REP_TOP = 14;
const WEEK_REPS = [10, 12, 14, 14];

/** Dumbbell weights the person really has (kg, ascending, unique). The engine never proposes anything outside this list. */
export function ladder(eq: Equipment): number[] {
  return [...new Set(eq.dumbbells.filter((d) => d.pairs > 0 && d.kg > 0).map((d) => d.kg))].sort((a, b) => a - b);
}

export function initialLoad(l: number[], level: Level, size: 'grande' | 'chico'): number | null {
  if (!l.length) return null;
  const frac = (levelRank(level) === 0 ? 0.3 : 0.55) - (size === 'chico' ? 0.15 : 0);
  return l[Math.max(0, Math.min(l.length - 1, Math.floor(frac * (l.length - 1) + 0.0001)))];
}

export const repsForWeek = (week: number) => WEEK_REPS[Math.max(0, Math.min(3, week))];
/** Week 4 = deload: −40 % sets, same load. */
export const setsForWeek = (base: number, week: number) => (week === 3 ? Math.max(1, Math.round(base * 0.6)) : base);
export const loadLabel = (kg: number) => `Mancuernas 2 × ${String(kg).replace('.', ',')} kg`;

export interface Entry { reps?: number; planned: number; done: number; loadKg?: number }
export interface Target { loadKg: number | null; reps: number }

/** Double progression + adjustment by log (SPEC §10.2). `history` is newest first. */
export function adjustLoad(cur: Target, history: Entry[], l: number[]): Target & { action: 'up' | 'down' | 'same' } {
  const same = { ...cur, action: 'same' as const };
  if (!history.length) return same;
  const complete = (e: Entry) => e.done >= e.planned;
  if (history.length >= 2 && !complete(history[0]) && !complete(history[1])) {
    const idx = cur.loadKg == null ? -1 : l.indexOf(cur.loadKg);
    if (idx > 0) return { loadKg: l[idx - 1], reps: cur.reps, action: 'down' };
    return { loadKg: cur.loadKg, reps: Math.max(REP_LOW, cur.reps - 2), action: 'down' };
  }
  const last = history[0];
  if (complete(last) && (last.reps ?? cur.reps) >= REP_TOP && cur.loadKg != null) {
    const next = l.find((kg) => kg > cur.loadKg!);
    if (next != null) return { loadKg: next, reps: REP_BASE, action: 'up' };
  }
  return same;
}
