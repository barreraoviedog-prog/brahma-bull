import Dexie, { type Table } from 'dexie';
import { z } from 'zod';

/**
 * BULL MEMORY: local-first storage (IndexedDB via Dexie). Nothing here leaves the device.
 * Camera results only: counts, durations, confidence. Never video frames or photos.
 * MEMO and JAHZIEL are separate by `profile`; every query is filtered by it.
 */
export const VisionSessionSchema = z.object({
  id: z.string().min(1),
  profile: z.string().min(1),
  date: z.string(),                       // ISO
  exercise: z.enum(['sentadilla', 'curl', 'saltos', 'flexiones', 'puente']),
  reps: z.number().int().min(0),          // final (auto + manual)
  autoReps: z.number().int().min(0),
  manualAdjust: z.number().int(),
  partials: z.number().int().min(0),
  durations: z.array(z.number()),         // ms per counted rep
  avgRepMs: z.number().nullable(),
  avgConfidence: z.number().min(0).max(1),
  durationMs: z.number().min(0),
  source: z.enum(['camera', 'manual']),
  fps: z.number().nullable().optional(),
  latencyMs: z.number().nullable().optional(),
});
export type VisionSession = z.infer<typeof VisionSessionSchema>;

export const EXPORT_VERSION = 1;
export const ExportSchema = z.object({ app: z.literal('brahma-bull'), version: z.number().int(), exportedAt: z.string(), profile: z.string().optional(), visionSessions: z.array(VisionSessionSchema) });
export type ExportFile = z.infer<typeof ExportSchema>;

class MemoryDB extends Dexie {
  visionSessions!: Table<VisionSession, string>;
  constructor(name: string) {
    super(name);
    // v1: first schema. New versions go below with .upgrade() so existing data migrates in place.
    this.version(1).stores({ visionSessions: 'id, profile, date, exercise, [profile+date]' });
  }
}

let db: MemoryDB | null = null;
export const getDb = (name = 'bb-memory') => (db ??= new MemoryDB(name));
/** Test helper: close and forget the singleton. */
export async function resetDb() { if (db) { db.close(); db = null; } }

export const newId = () => `vs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

export async function saveSession(s: Omit<VisionSession, 'id'> & { id?: string }): Promise<VisionSession> {
  const rec = VisionSessionSchema.parse({ ...s, id: s.id ?? newId() });
  await getDb().visionSessions.put(rec);
  return rec;
}
export async function listSessions(profile: string, exercise?: VisionSession['exercise']): Promise<VisionSession[]> {
  const all = await getDb().visionSessions.where('profile').equals(profile).toArray();
  return all.filter((x) => !exercise || x.exercise === exercise).sort((a, b) => b.date.localeCompare(a.date));
}
export const deleteSession = (id: string) => getDb().visionSessions.delete(id);
export async function deleteProfileData(profile: string) { return getDb().visionSessions.where('profile').equals(profile).delete(); }

export async function exportAll(profile?: string): Promise<string> {
  const rows = profile ? await getDb().visionSessions.where('profile').equals(profile).toArray() : await getDb().visionSessions.toArray();
  const file: ExportFile = { app: 'brahma-bull', version: EXPORT_VERSION, exportedAt: new Date().toISOString(), ...(profile ? { profile } : {}), visionSessions: rows };
  return JSON.stringify(file, null, 2);
}
/** Merge by id (never duplicates, never deletes). Invalid or newer-version files are rejected whole. */
export async function importAll(json: string): Promise<{ added: number; skipped: number }> {
  let raw: unknown; try { raw = JSON.parse(json); } catch { throw new Error('Archivo inválido: no es JSON.'); }
  const f = ExportSchema.safeParse(raw);
  if (!f.success) throw new Error('Archivo inválido: no es una copia de BRHAMA BULL.');
  if (f.data.version > EXPORT_VERSION) throw new Error('La copia viene de una versión más nueva de la app.');
  let added = 0, skipped = 0;
  await getDb().transaction('rw', getDb().visionSessions, async () => {
    for (const r of f.data.visionSessions) { if (await getDb().visionSessions.get(r.id)) skipped++; else { await getDb().visionSessions.put(r); added++; } }
  });
  return { added, skipped };
}

export interface Summary { sessions: number; totalReps: number; best: number; avgConfidence: number | null }
export function summarize(rows: VisionSession[]): Summary {
  if (!rows.length) return { sessions: 0, totalReps: 0, best: 0, avgConfidence: null };
  return { sessions: rows.length, totalReps: rows.reduce((a, r) => a + r.reps, 0), best: Math.max(...rows.map((r) => r.reps)), avgConfidence: rows.reduce((a, r) => a + r.avgConfidence, 0) / rows.length };
}
