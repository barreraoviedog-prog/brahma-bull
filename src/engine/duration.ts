import type { DayPlan, Item } from './types';

/** Same numbers as js/session.js (intro, rep-set estimate). Kept as a TS copy so the engine has no UI dependency. */
export const INTRO_MS = 5000;
/** Time to change exercise / set up equipment between two different exercises (not counted by the live session timer). */
export const TRANSITION_MS = 10000;
export const repTargetMs = (reps: number, tempoS: number) => Math.ceil((reps * tempoS) / 5) * 5 * 1000;

export type TempoOf = (exerciseId: string) => number;

export function itemWorkMs(it: Item, tempo: TempoOf): number {
  const one = it.workSec != null ? it.workSec * 1000 : repTargetMs(it.reps ?? 10, tempo(it.exerciseId));
  return one * it.sets;
}

/** Real duration of a plan, in ms: intro + every set + every rest (none after the very last set) + a transition between exercises. */
export function planDurationMs(plan: Pick<DayPlan, 'blocks'>, tempo: TempoOf): number {
  const items = plan.blocks.flatMap((b) => b.items);
  if (!items.length) return 0;
  let ms = INTRO_MS;
  items.forEach((it, i) => {
    ms += itemWorkMs(it, tempo) + it.restSec * 1000 * it.sets;
    if (i > 0) ms += TRANSITION_MS;
  });
  ms -= items[items.length - 1].restSec * 1000; // no rest after the last set
  return ms;
}
export const planMinutes = (plan: Pick<DayPlan, 'blocks'>, tempo: TempoOf) => Math.round(planDurationMs(plan, tempo) / 600) / 100;
