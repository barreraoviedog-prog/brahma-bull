import { DAYS, programPosition, type DayKey } from './calendar';
import { WEEK } from './generate';
import type { DayPlan, ProfileData, Program, SessionLog } from './types';

/**
 * "ENTRENAR IGUAL" on a rest day: the session of this week that is still pending
 * (not completed), the one the analysis prioritises most when several are pending.
 * If everything is done, the highest-priority training day of the week again.
 */
export function pickTrainAnyway(profile: ProfileData, program: Program, logs: SessionLog[], todayISO: string): { dayKey: DayKey; day: DayPlan } {
  const pos = programPosition(program.startDate, todayISO);
  const week = program.weeks[pos.week];
  const training = DAYS.filter((d) => week.days[d].kind === 'training');
  const done = new Set(logs.filter((l) => l.profile === profile.id && l.week === pos.week && l.completed).map((l) => l.day));
  const pending = training.filter((d) => !done.has(d));
  const pool = pending.length ? pending : training;
  const score = (d: DayKey) => (WEEK[profile.id][d].slots ?? []).reduce((a, g) => a + (profile.emphasis[g] ?? 1), 0);
  const best = pool.reduce((b, d) => (score(d) > score(b) ? d : b), pool[0]);
  return { dayKey: best, day: week.days[best] };
}

/** "ELEGIR RUTINA": every strength session of the current program week, in calendar order. */
export function weekSessions(program: Program, todayISO: string): { dayKey: DayKey; day: DayPlan }[] {
  const pos = programPosition(program.startDate, todayISO);
  const week = program.weeks[pos.week];
  return DAYS.filter((d) => week.days[d].kind === 'training').map((d) => ({ dayKey: d, day: week.days[d] }));
}
