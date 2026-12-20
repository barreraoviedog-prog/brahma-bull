import type { ProfileData, ProfileId, Program, SessionLog } from '../engine/types';

/** Persistence boundary. Today: localStorage. Phase 4 swaps in Supabase without touching the engine. */
export interface Repo {
  getProfile(id: ProfileId): ProfileData | null;
  saveProfile(p: ProfileData): void;
  getProgram(id: ProfileId): Program | null;
  saveProgram(p: Program): void;
  clearProgram(id: ProfileId): void;
  getLogs(): SessionLog[];
  addLog(l: SessionLog): void;
  /** Store remote copies as they are (keeps their updatedAt). */
  importProfile(p: ProfileData): void;
  importProgram(p: Program): void;
  /** Union by id; returns how many logs were new. */
  mergeLogs(logs: SessionLog[]): number;
}
type Store = Pick<Storage, 'getItem' | 'setItem'> & Partial<Pick<Storage, 'removeItem'>>;

const newId = (): string => (globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);

/** Old logs have no id: give them a deterministic one (same inputs, same id) so every device agrees. */
function withIds(logs: SessionLog[]): SessionLog[] {
  const seen = new Map<string, number>();
  return logs.map((l) => {
    if (l.id) return l;
    const base = `${l.profile}|${l.date}|${l.day}|${l.mode}`;
    const n = seen.get(base) ?? 0; seen.set(base, n + 1);
    return { ...l, id: `${base}|${n}` };
  });
}

export function createLocalRepo(s: Store = localStorage, now: () => string = () => new Date().toISOString()): Repo {
  const read = <T,>(k: string, fallback: T): T => { try { const v = s.getItem(k); return v ? (JSON.parse(v) as T) : fallback; } catch { return fallback; } };
  const write = (k: string, v: unknown) => s.setItem(k, JSON.stringify(v));
  return {
    getProfile: (id) => read<ProfileData | null>(`bb.profile.${id}`, null),
    saveProfile: (p) => write(`bb.profile.${p.id}`, { ...p, updatedAt: now() }),
    importProfile: (p) => write(`bb.profile.${p.id}`, p),
    getProgram: (id) => read<Program | null>(`bb.program.${id}`, null),
    saveProgram: (p) => write(`bb.program.${p.profile}`, { ...p, updatedAt: now() }),
    importProgram: (p) => write(`bb.program.${p.profile}`, p),
    clearProgram: (id) => { s.removeItem ? s.removeItem(`bb.program.${id}`) : s.setItem(`bb.program.${id}`, ''); },
    getLogs: () => { const l = read<SessionLog[]>('bb.logs', []); return Array.isArray(l) ? withIds(l) : []; },
    addLog: (l) => write('bb.logs', [...createLocalRepo(s, now).getLogs(), { ...l, id: l.id ?? newId() }]),
    mergeLogs: (incoming) => {
      const have = createLocalRepo(s, now).getLogs(); const ids = new Set(have.map((x) => x.id));
      const fresh = withIds(incoming).filter((x) => !ids.has(x.id));
      if (fresh.length) write('bb.logs', [...have, ...fresh]);
      return fresh.length;
    },
  };
}
