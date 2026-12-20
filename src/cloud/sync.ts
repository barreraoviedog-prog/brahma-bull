import type { ProfileData, ProfileId, Program, SessionLog } from '../engine/types';
import type { Repo } from '../store/repo';

/** The cloud, as the app sees it. Models in, models out; the Supabase adapter does the row mapping. */
export interface Remote {
  pullProfiles(): Promise<ProfileData[]>;
  pullPrograms(): Promise<Program[]>;
  pullLogs(): Promise<SessionLog[]>;
  pushProfile(p: ProfileData): Promise<void>;
  pushProgram(p: Program): Promise<void>;
  /** Idempotent: re-sending a log with the same id never duplicates it. */
  pushLogs(logs: SessionLog[]): Promise<void>;
}
export interface Counts { profiles: number; programs: number; logs: number }
export interface SyncSummary { pulled: Counts; pushed: Counts }

const IDS: ProfileId[] = ['memo', 'jahziel'];
const stamp = (x?: { updatedAt?: string }) => x?.updatedAt ?? '';

/**
 * Offline-first sync. Profile and program: the most recent updatedAt wins. Logs: union by id.
 * Everything is read from the cloud first, so a failed pull leaves the device untouched.
 */
export async function syncAll(repo: Repo, remote: Remote): Promise<SyncSummary> {
  const [rProfiles, rPrograms, rLogs] = await Promise.all([remote.pullProfiles(), remote.pullPrograms(), remote.pullLogs()]);
  const out: SyncSummary = { pulled: { profiles: 0, programs: 0, logs: 0 }, pushed: { profiles: 0, programs: 0, logs: 0 } };

  for (const id of IDS) {
    const local = repo.getProfile(id); const cloud = rProfiles.find((p) => p.id === id);
    if (cloud && (!local || stamp(cloud) > stamp(local))) { repo.importProfile(cloud); out.pulled.profiles++; }
    else if (local && (!cloud || stamp(local) > stamp(cloud))) { await remote.pushProfile(local); out.pushed.profiles++; }
  }
  // Programs after profiles: the cloud needs the profile row to exist first.
  for (const id of IDS) {
    const local = repo.getProgram(id); const cloud = rPrograms.find((p) => p.profile === id);
    if (cloud && (!local || stamp(cloud) > stamp(local))) { repo.importProgram(cloud); out.pulled.programs++; }
    else if (local && (!cloud || stamp(local) > stamp(cloud))) { await remote.pushProgram(local); out.pushed.programs++; }
  }

  const cloudIds = new Set(rLogs.map((l) => l.id));
  const toPush = repo.getLogs().filter((l) => !cloudIds.has(l.id));
  out.pulled.logs = repo.mergeLogs(rLogs);
  if (toPush.length) { await remote.pushLogs(toPush); out.pushed.logs = toPush.length; }
  return out;
}
