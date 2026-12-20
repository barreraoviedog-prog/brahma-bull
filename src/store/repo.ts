import type { Analysis, Measurement, ProfileData, ProfileId, Program, SessionLog } from '../engine/types';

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
  /** Measurements of one profile, oldest first. */
  getMeasurements(id: ProfileId): Measurement[];
  saveMeasurement(m: Measurement): void;
  /** Removes it and remembers the id so the next sync deletes it in the cloud too. */
  deleteMeasurement(id: string): void;
  getAnalysis(measurementId: string): Analysis | null;
  saveAnalysis(a: Analysis): void;
  mergeAnalyses(as: Analysis[]): number;
  pendingMeasurementDeletes(): string[];
  clearPendingDeletes(ids: string[]): void;
  /** Union by id; the newer updatedAt wins. Ids deleted on this device are not brought back. */
  mergeMeasurements(ms: Measurement[]): number;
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
  const allM = () => { const l = read<Measurement[]>('bb.measurements', []); return Array.isArray(l) ? l : []; };
  const dels = () => { const l = read<string[]>('bb.measurements.deleted', []); return Array.isArray(l) ? l : []; };
  return {
    getMeasurements: (id) => allM().filter((m) => m.profile === id).sort((a, b) => a.date.localeCompare(b.date)),
    saveMeasurement: (m) => { const rest = allM().filter((x) => x.id !== m.id); write('bb.measurements', [...rest, { ...m, id: m.id || newId(), updatedAt: now() }]); },
    deleteMeasurement: (id) => { write('bb.analyses', read<Analysis[]>('bb.analyses', []).filter((a) => a.measurementId !== id)); write('bb.measurements', allM().filter((x) => x.id !== id)); write('bb.measurements.deleted', [...new Set([...dels(), id])]); },
    getAnalysis: (id) => read<Analysis[]>('bb.analyses', []).find((a) => a.measurementId === id) ?? null,
    saveAnalysis: (a) => write('bb.analyses', [...read<Analysis[]>('bb.analyses', []).filter((x) => x.measurementId !== a.measurementId), a]),
    mergeAnalyses: (incoming) => {
      const have = read<Analysis[]>('bb.analyses', []); const ids = new Set(have.map((a) => a.measurementId));
      const fresh = incoming.filter((a) => !ids.has(a.measurementId)); if (fresh.length) write('bb.analyses', [...have, ...fresh]); return fresh.length;
    },
    pendingMeasurementDeletes: dels,
    clearPendingDeletes: (ids) => write('bb.measurements.deleted', dels().filter((x) => !ids.includes(x))),
    mergeMeasurements: (incoming) => {
      const gone = new Set(dels()); const have = new Map(allM().map((m) => [m.id, m])); let n = 0;
      for (const m of incoming) {
        if (gone.has(m.id)) continue;
        const cur = have.get(m.id);
        if (!cur || (m.updatedAt ?? '') > (cur.updatedAt ?? '')) { have.set(m.id, m); n++; }
      }
      if (n) write('bb.measurements', [...have.values()]);
      return n;
    },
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
