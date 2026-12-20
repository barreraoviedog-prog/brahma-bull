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
}
type Store = Pick<Storage, 'getItem' | 'setItem'> & Partial<Pick<Storage, 'removeItem'>>;

export function createLocalRepo(s: Store = localStorage): Repo {
  const read = <T,>(k: string, fallback: T): T => { try { const v = s.getItem(k); return v ? (JSON.parse(v) as T) : fallback; } catch { return fallback; } };
  const write = (k: string, v: unknown) => s.setItem(k, JSON.stringify(v));
  return {
    getProfile: (id) => read<ProfileData | null>(`bb.profile.${id}`, null),
    saveProfile: (p) => write(`bb.profile.${p.id}`, p),
    getProgram: (id) => read<Program | null>(`bb.program.${id}`, null),
    saveProgram: (p) => write(`bb.program.${p.profile}`, p),
    clearProgram: (id) => { s.removeItem ? s.removeItem(`bb.program.${id}`) : s.setItem(`bb.program.${id}`, ''); },
    getLogs: () => { const l = read<SessionLog[]>('bb.logs', []); return Array.isArray(l) ? l : []; },
    addLog: (l) => write('bb.logs', [...createLocalRepo(s).getLogs(), l]),
  };
}
