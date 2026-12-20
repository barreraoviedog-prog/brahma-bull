import { DAYS, programPosition } from './calendar';
import { adjustLoad, loadLabel, repsForWeek, type Entry } from './progression';
import type { Program, SessionLog } from './types';

/** Adjust FUTURE days of the program from what actually happened (SPEC §10.2 "Ajuste por registro"). Pure: returns a new program. */
export function applyLogs(program: Program, logs: SessionLog[], l: number[], today: string): Program {
  const out: Program = JSON.parse(JSON.stringify(program));
  const mine = logs.filter((x) => x.profile === program.profile).sort((a, b) => b.date.localeCompare(a.date));
  const ids = [...new Set(mine.flatMap((x) => x.sets.map((s) => s.exerciseId)))];
  const pos = programPosition(program.startDate, today);
  const todayIdx = DAYS.indexOf(pos.day);

  for (const id of ids) {
    const history: Entry[] = mine.flatMap((x) => x.sets.filter((s) => s.exerciseId === id)).map((s) => ({ reps: s.reps, planned: s.planned, done: s.done, loadKg: s.loadKg }));
    const last = history[0];
    if (!last || last.loadKg == null) continue;
    const res = adjustLoad({ loadKg: last.loadKg, reps: last.reps ?? 10 }, history, l);
    if (res.action === 'same') continue;
    let k = 0; // occurrence counter after today: restarts the 10 → 12 → 14 pattern when the load went up
    out.weeks.forEach((w, wi) => DAYS.forEach((d, di) => {
      if (wi < pos.week || (wi === pos.week && di <= todayIdx)) return;
      for (const b of w.days[d].blocks) for (const it of b.items) {
        if (it.exerciseId !== id) continue;
        if (res.loadKg != null) { it.loadKg = res.loadKg; it.load = loadLabel(res.loadKg); }
        if (it.reps != null) it.reps = res.action === 'up' ? repsForWeek(k) : Math.min(it.reps, res.reps);
        k++;
      }
    }));
  }
  return out;
}
