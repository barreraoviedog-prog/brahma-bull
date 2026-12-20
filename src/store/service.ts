import { applyLogs } from '../engine/logs';
import { programPosition, type DayKey } from '../engine/calendar';
import { generateProgram } from '../engine/generate';
import { ladder } from '../engine/progression';
import type { DayPlan, ProfileId, Program } from '../engine/types';
import type { Repo } from './repo';

export interface Today { program: Program; day: DayPlan; dayKey: DayKey; week: number; deload: boolean }

/** The plan for `today` (ISO date in America/Santiago). Creates / renews the 4-week program when needed. Null until onboarding is done. */
export function todayPlan(repo: Repo, id: ProfileId, today: string): Today | null {
  const profile = repo.getProfile(id);
  if (!profile) return null;
  let program = repo.getProgram(id);
  if (!program || programPosition(program.startDate, today).expired) {
    program = generateProgram(profile, today);
    repo.saveProgram(program);
  }
  const adjusted = applyLogs(program, repo.getLogs(), ladder(profile.equipment), today);
  const pos = programPosition(adjusted.startDate, today);
  return { program: adjusted, day: adjusted.weeks[pos.week].days[pos.day], dayKey: pos.day, week: pos.week, deload: adjusted.weeks[pos.week].deload };
}
