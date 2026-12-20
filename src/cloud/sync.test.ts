import { describe, it, expect } from 'vitest';
import { syncAll, type Remote } from './sync';
import { createLocalRepo } from '../store/repo';
import { defaultProfile, generateProgram } from '../engine/generate';
import type { Measurement, ProfileData, ProfileId, Program, SessionLog } from '../engine/types';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
const eq = { dumbbells: [4, 6].map((kg) => ({ kg, pairs: 1, adjustable: false })), barbell: null, mat: true, bench: false, chair: false, space: [3, 1.5] as [number, number] };
const prof = (id: ProfileId, goal: string, updatedAt?: string): ProfileData => ({ ...defaultProfile(id), goal, equipment: eq, onboardedAt: '2026-12-20', updatedAt });
const prog = (id: ProfileId, start: string, updatedAt?: string): Program => ({ ...generateProgram(prof(id, ''), start), updatedAt });
const log = (id: string, o: Partial<SessionLog> = {}): SessionLog => ({ id, date: '2026-12-21', profile: 'memo', day: 'lun', week: 0, completed: true, mode: 'solo', sets: [], ...o });

function fakeRemote(init: { profiles?: ProfileData[]; programs?: Program[]; logs?: SessionLog[] } = {}) {
  const profiles = new Map((init.profiles ?? []).map((p) => [p.id, p]));
  const programs = new Map((init.programs ?? []).map((p) => [p.profile, p]));
  const logs = new Map((init.logs ?? []).map((l) => [l.id!, l]));
  const meas = new Map<string, Measurement>();
  const calls: string[] = [];
  const remote: Remote = {
    pullProfiles: async () => [...profiles.values()],
    pullPrograms: async () => [...programs.values()],
    pullLogs: async () => [...logs.values()],
    pushProfile: async (p) => { calls.push(`profile:${p.id}`); profiles.set(p.id, p); },
    pushProgram: async (p) => { calls.push(`program:${p.profile}`); programs.set(p.profile, p); },
    pullMeasurements: async () => [...meas.values()],
    pullAnalyses: async () => [],
    pushMeasurements: async (ms) => { calls.push(`meas:${ms.length}`); ms.forEach((m) => meas.set(m.id, m)); },
    deleteMeasurements: async (ids) => { calls.push(`del:${ids.length}`); ids.forEach((i) => meas.delete(i)); },
    pushLogs: async (ls) => { calls.push(`logs:${ls.length}`); ls.forEach((l) => logs.set(l.id!, l)); },
  };
  return { remote, meas, profiles, programs, logs, calls };
}

describe('syncAll', () => {
  it('sube lo local que la nube no tiene (perfil, programa y registros)', async () => {
    const r = createLocalRepo(mem(), () => '2026-12-21T10:00:00Z');
    r.saveProfile(prof('memo', 'fuerza')); r.saveProgram(prog('memo', '2026-12-21')); r.addLog(log('a'));
    const f = fakeRemote();
    const s = await syncAll(r, f.remote);
    expect(f.profiles.get('memo')!.goal).toBe('fuerza'); expect(f.programs.has('memo')).toBe(true); expect([...f.logs.keys()]).toEqual(['a']);
    expect(s).toMatchObject({ pushed: { profiles: 1, programs: 1, logs: 1 }, pulled: { profiles: 0, programs: 0, logs: 0 } });
  });
  it('un dispositivo nuevo baja todo lo de la nube', async () => {
    const f = fakeRemote({ profiles: [prof('memo', 'nube', '2026-12-01T00:00:00Z')], programs: [prog('memo', '2026-12-14', '2026-12-01T00:00:00Z')], logs: [log('x')] });
    const r = createLocalRepo(mem());
    await syncAll(r, f.remote);
    expect(r.getProfile('memo')!.goal).toBe('nube'); expect(r.getProgram('memo')!.startDate).toBe('2026-12-14'); expect(r.getLogs().map((l) => l.id)).toEqual(['x']);
    expect(r.getProfile('memo')!.updatedAt).toBe('2026-12-01T00:00:00Z'); // no se re-sella al importar
  });
  it('gana la edición más reciente (last-write-wins) en perfil y programa', async () => {
    const r = createLocalRepo(mem(), () => '2026-12-10T00:00:00Z');
    r.saveProfile(prof('memo', 'local-nuevo')); r.saveProgram(prog('memo', '2026-12-21'));
    const f = fakeRemote({ profiles: [prof('memo', 'nube-viejo', '2026-12-05T00:00:00Z'), prof('jahziel', 'nube-nuevo', '2026-12-20T00:00:00Z')], programs: [prog('memo', '2026-12-07', '2026-12-20T00:00:00Z')] });
    r.importProfile(prof('jahziel', 'local-viejo', '2026-12-01T00:00:00Z'));
    await syncAll(r, f.remote);
    expect(f.profiles.get('memo')!.goal).toBe('local-nuevo');
    expect(r.getProfile('jahziel')!.goal).toBe('nube-nuevo');
    expect(r.getProgram('memo')!.startDate).toBe('2026-12-07'); // la nube era más nueva
  });
  it('registros: unión sin duplicar, y no re-sube lo que la nube ya tiene', async () => {
    const r = createLocalRepo(mem()); r.addLog(log('a')); r.addLog(log('b'));
    const f = fakeRemote({ logs: [log('b'), log('c')] });
    const s = await syncAll(r, f.remote);
    expect(r.getLogs().map((l) => l.id).sort()).toEqual(['a', 'b', 'c']);
    expect([...f.logs.keys()].sort()).toEqual(['a', 'b', 'c']);
    expect(s.pushed.logs).toBe(1); expect(s.pulled.logs).toBe(1);
    const again = await syncAll(r, f.remote);
    expect(again).toMatchObject({ pushed: { logs: 0 }, pulled: { logs: 0 } });
  });
  it('sesión de pareja: los dos registros conservan el mismo coupleId', async () => {
    const r = createLocalRepo(mem());
    r.addLog(log('m', { mode: 'pareja', coupleId: 'cs1' })); r.addLog(log('j', { mode: 'pareja', coupleId: 'cs1', profile: 'jahziel' }));
    const f = fakeRemote(); await syncAll(r, f.remote);
    expect([...f.logs.values()].map((l) => l.coupleId)).toEqual(['cs1', 'cs1']);
  });
  it('sin conexión (la nube falla): lo local queda intacto y el error sube', async () => {
    const r = createLocalRepo(mem()); r.saveProfile(prof('memo', 'fuerza')); r.addLog(log('a'));
    const f = fakeRemote(); f.remote.pullLogs = async () => { throw new Error('offline'); };
    await expect(syncAll(r, f.remote)).rejects.toThrow('offline');
    expect(r.getProfile('memo')!.goal).toBe('fuerza'); expect(r.getLogs()).toHaveLength(1); expect(f.calls).toEqual([]);
  });
  it('un registro de una sesión sin terminar de subir se reintenta en la próxima sincronización', async () => {
    const r = createLocalRepo(mem()); r.addLog(log('a')); r.addLog(log('b'));
    const f = fakeRemote(); let fail = true; const push = f.remote.pushLogs;
    f.remote.pushLogs = async (l) => { if (fail) throw new Error('caída'); return push(l); };
    await expect(syncAll(r, f.remote)).rejects.toThrow('caída');
    fail = false; await syncAll(r, f.remote);
    expect([...f.logs.keys()].sort()).toEqual(['a', 'b']);
  });
  it('mediciones: suben, bajan y un borrado local también borra en la nube (sin resucitar)', async () => {
    const m = (id: string, date: string) => ({ id, profile: 'memo' as const, date, front: { waist: 0.29 }, side: null, back: null, reliable: true, indices: {} });
    const r = createLocalRepo(mem(), () => '2026-12-21T10:00:00Z'); r.saveMeasurement(m('a', '2026-12-21')); r.saveMeasurement(m('b', '2026-12-28'));
    const f = fakeRemote(); f.meas.set('c', { ...m('c', '2026-12-14'), updatedAt: '2026-12-14T00:00:00Z' });
    const s = await syncAll(r, f.remote);
    expect(s.pushed.measurements).toBe(2); expect(s.pulled.measurements).toBe(1);
    expect(r.getMeasurements('memo').map((x) => x.id).sort()).toEqual(['a', 'b', 'c']);
    r.deleteMeasurement('b'); await syncAll(r, f.remote);
    expect([...f.meas.keys()].sort()).toEqual(['a', 'c']); expect(r.getMeasurements('memo').map((x) => x.id).sort()).toEqual(['a', 'c']);
    expect(r.pendingMeasurementDeletes()).toEqual([]);
  });
  it('si falla el borrado en la nube, queda pendiente para la próxima', async () => {
    const r = createLocalRepo(mem()); r.saveMeasurement({ id: 'z', profile: 'memo', date: '2026-12-21', front: null, side: null, back: null, reliable: false, indices: {} }); r.deleteMeasurement('z');
    const f = fakeRemote(); f.remote.deleteMeasurements = async () => { throw new Error('caída'); };
    await expect(syncAll(r, f.remote)).rejects.toThrow('caída'); expect(r.pendingMeasurementDeletes()).toEqual(['z']);
  });
});

describe('syncAll · informes', () => {
  it('baja los informes de la nube (los escribe la Edge Function) y no resucita los de una medición borrada aquí', async () => {
    const rep = { resumen: 'ok', zonas: [], observaciones_postura: [], enfasis_sugerido: {}, advertencias: [] };
    const an = (id: string) => ({ measurementId: id, profile: 'memo' as const, report: rep, createdAt: '2026-12-21T00:00:00Z' });
    const r = createLocalRepo(mem()); const f = fakeRemote(); f.remote.pullAnalyses = async () => [an('a'), an('b')];
    r.saveMeasurement({ id: 'b', profile: 'memo', date: '2026-12-21', front: null, side: null, back: null, reliable: false, indices: {} }); r.deleteMeasurement('b');
    await syncAll(r, f.remote);
    expect(r.getAnalysis('a')).not.toBeNull(); expect(r.getAnalysis('b')).toBeNull();
  });
});
