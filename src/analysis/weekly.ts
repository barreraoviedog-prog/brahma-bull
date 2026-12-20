import { mondayOf } from '../engine/calendar';
import type { Measurement } from '../engine/types';

/** True when no measurement exists in the current Monday–Sunday week (the Monday reminder stays until it is done). */
export function needsWeeklyMeasure(ms: Measurement[], today: string): boolean {
  if (!ms.length) return true;
  const last = ms.reduce((a, b) => (b.date > a.date ? b : a)).date;
  return mondayOf(last) < mondayOf(today);
}
