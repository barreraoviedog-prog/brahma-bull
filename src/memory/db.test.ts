import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { saveSession, listSessions, deleteSession, deleteProfileData, exportAll, importAll, resetDb, getDb, summarize, type VisionSession } from './db';

const base = (o: Partial<VisionSession> = {}): Omit<VisionSession, 'id'> => ({ profile: 'memo', date: '2026-01-01T10:00:00Z', exercise: 'sentadilla', reps: 10, autoReps: 9, manualAdjust: 1, partials: 1, durations: [2000], avgRepMs: 2000, avgConfidence: 0.9, durationMs: 30000, source: 'camera', ...o });

beforeEach(async () => { await resetDb(); await (await import('dexie')).default.delete('bb-memory'); });

describe('BULL MEMORY', () => {
  it('guarda y lista por perfil, más reciente primero, sin mezclar perfiles', async () => {
    await saveSession(base({ date: '2026-01-01T10:00:00Z' })); await saveSession(base({ date: '2026-01-03T10:00:00Z', reps: 12 }));
    await saveSession(base({ profile: 'jahziel', reps: 7 }));
    const m = await listSessions('memo'); const j = await listSessions('jahziel');
    expect(m.map((x) => x.reps)).toEqual([12, 10]); expect(j).toHaveLength(1); expect(j[0].reps).toBe(7);
  });
  it('filtra por ejercicio y borra una sesión', async () => {
    const a = await saveSession(base()); await saveSession(base({ exercise: 'curl' }));
    expect(await listSessions('memo', 'curl')).toHaveLength(1);
    await deleteSession(a.id); expect(await listSessions('memo')).toHaveLength(1);
  });
  it('rechaza registros inválidos (reps negativas, ejercicio desconocido)', async () => {
    await expect(saveSession(base({ reps: -1 }))).rejects.toThrow();
    await expect(saveSession(base({ exercise: 'burpee' as never }))).rejects.toThrow();
  });
  it('borrar los datos de un perfil no toca al otro', async () => {
    await saveSession(base()); await saveSession(base({ profile: 'jahziel' }));
    expect(await deleteProfileData('memo')).toBe(1);
    expect(await listSessions('memo')).toHaveLength(0); expect(await listSessions('jahziel')).toHaveLength(1);
  });
  it('exporta e importa por id (sin duplicar) y valida el archivo', async () => {
    const a = await saveSession(base()); const json = await exportAll('memo');
    expect(JSON.parse(json).visionSessions).toHaveLength(1);
    expect(await importAll(json)).toEqual({ added: 0, skipped: 1 });
    await deleteSession(a.id); expect(await importAll(json)).toEqual({ added: 1, skipped: 0 });
    await expect(importAll('no json')).rejects.toThrow(/JSON/);
    await expect(importAll('{"app":"otra"}')).rejects.toThrow(/inválido/);
    await expect(importAll(JSON.stringify({ app: 'brahma-bull', version: 99, exportedAt: 'x', visionSessions: [] }))).rejects.toThrow(/más nueva/);
  });
  it('no guarda video ni fotos: el registro solo tiene números', async () => {
    const r = await saveSession(base()); expect(Object.values(r).every((v) => typeof v !== 'object' || v === null || Array.isArray(v))).toBe(true);
    expect(await getDb().visionSessions.count()).toBe(1);
  });
  it('resume sesiones', () => {
    expect(summarize([])).toEqual({ sessions: 0, totalReps: 0, best: 0, avgConfidence: null });
    expect(summarize([{ ...base(), id: 'a' }, { ...base({ reps: 20, avgConfidence: 0.7 }), id: 'b' }])).toMatchObject({ sessions: 2, totalReps: 30, best: 20 });
  });
});
