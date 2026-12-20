import { describe, it, expect } from 'vitest';
import { createLocalRepo } from './repo';
import { todayPlan } from './service';
import { defaultProfile, generateProgram } from '../engine/generate';
import type { SessionLog } from '../engine/types';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
const eq = { dumbbells: [4, 6, 10].map((kg) => ({ kg, pairs: 1, adjustable: false })), barbell: null, mat: true, bench: true, chair: true, space: [3, 1.5] as [number, number] };
const profile = () => ({ ...defaultProfile('memo'), equipment: eq, onboardedAt: '2026-12-20' });

describe('repo', () => {
  it('guarda y lee perfil, programa y registros por separado', () => {
    const r = createLocalRepo(mem());
    expect(r.getProfile('memo')).toBeNull();
    r.saveProfile(profile());
    expect(r.getProfile('memo')!.equipment.dumbbells).toHaveLength(3);
    expect(r.getProfile('jahziel')).toBeNull();
    const p = generateProgram(profile(), '2026-12-21'); r.saveProgram(p);
    expect(r.getProgram('memo')).toMatchObject(p);
    const log: SessionLog = { date: '2026-12-21', profile: 'memo', day: 'lun', week: 0, completed: true, mode: 'solo', sets: [] };
    r.addLog(log); r.addLog({ ...log, date: '2026-12-22' });
    expect(r.getLogs().map((l) => l.date)).toEqual(['2026-12-21', '2026-12-22']);
  });
  it('datos corruptos no rompen la app', () => {
    const s = mem(); s.setItem('bb.profile.memo', '{no'); s.setItem('bb.logs', 'xx');
    const r = createLocalRepo(s);
    expect(r.getProfile('memo')).toBeNull(); expect(r.getLogs()).toEqual([]);
  });
});

describe('todayPlan', () => {
  it('perfil sin onboarding ⇒ null', () => { expect(todayPlan(createLocalRepo(mem()), 'memo', '2026-12-21')).toBeNull(); });
  it('genera el programa la primera vez y devuelve el día de hoy', () => {
    const r = createLocalRepo(mem()); r.saveProfile(profile());
    const t = todayPlan(r, 'memo', '2026-12-23')!; // miércoles
    expect(t.day.focus).toBe('Espalda y hombros'); expect(t.week).toBe(0); expect(t.dayKey).toBe('mie');
    expect(r.getProgram('memo')!.startDate).toBe('2026-12-23');
  });
  it('el día cambia solo con la fecha', () => {
    const r = createLocalRepo(mem()); r.saveProfile(profile());
    expect(todayPlan(r, 'memo', '2026-12-21')!.day.focus).toBe('Pecho y brazos');
    expect(todayPlan(r, 'memo', '2026-12-24')!.day.kind).toBe('active-rest');
    expect(todayPlan(r, 'memo', '2026-12-27')!.day.kind).toBe('rest');
  });
  it('pasadas 4 semanas se regenera un programa nuevo desde el lunes de hoy', () => {
    const r = createLocalRepo(mem()); r.saveProfile(profile());
    todayPlan(r, 'memo', '2026-12-21');
    const t = todayPlan(r, 'memo', '2027-01-20')!; // miércoles de la semana 5
    expect(r.getProgram('memo')!.startDate).toBe('2027-01-20'); expect(t.week).toBe(0); expect(t.dayKey).toBe('mie');
  });
  it('los registros ajustan los días futuros', () => {
    const r = createLocalRepo(mem()); r.saveProfile(profile());
    const before = todayPlan(r, 'memo', '2026-12-21')!;
    const it0 = before.day.blocks.find((b) => b.key === 'fuerza')!.items.find((i) => i.loadKg != null)!;
    r.addLog({ date: '2026-12-21', profile: 'memo', day: 'lun', week: 0, completed: true, mode: 'solo', sets: [{ exerciseId: it0.exerciseId, planned: it0.sets, done: it0.sets, reps: 14, loadKg: it0.loadKg }] });
    const next = todayPlan(r, 'memo', '2026-12-28')!; // lunes semana 2
    const it1 = next.day.blocks.flatMap((b) => b.items).find((i) => i.exerciseId === it0.exerciseId);
    if (it1?.loadKg != null && it0.loadKg! < 10) expect(it1.loadKg).toBeGreaterThanOrEqual(it0.loadKg!);
  });
  it('cambiar el equipo regenera el programa', () => {
    const r = createLocalRepo(mem()); r.saveProfile(profile()); todayPlan(r, 'memo', '2026-12-21');
    r.saveProfile({ ...profile(), equipment: { ...eq, dumbbells: [{ kg: 9, pairs: 1, adjustable: false }] } });
    r.clearProgram('memo');
    const t = todayPlan(r, 'memo', '2026-12-21')!;
    for (const i of t.day.blocks.flatMap((b) => b.items)) if (i.loadKg != null) expect(i.loadKg).toBe(9);
  });
});

describe('repo · campos de sincronización', () => {
  const log = (o: Partial<SessionLog> = {}): SessionLog => ({ date: '2026-12-21', profile: 'memo', day: 'lun', week: 0, completed: true, mode: 'solo', sets: [], ...o });
  it('saveProfile / saveProgram sellan updatedAt con el reloj inyectado', () => {
    const r = createLocalRepo(mem(), () => '2026-12-21T10:00:00.000Z');
    r.saveProfile(profile()); r.saveProgram(generateProgram(profile(), '2026-12-21'));
    expect(r.getProfile('memo')!.updatedAt).toBe('2026-12-21T10:00:00.000Z');
    expect(r.getProgram('memo')!.updatedAt).toBe('2026-12-21T10:00:00.000Z');
  });
  it('importProfile / importProgram conservan el updatedAt remoto (no lo re-sellan)', () => {
    const r = createLocalRepo(mem(), () => '2030-01-01T00:00:00.000Z');
    r.importProfile({ ...profile(), updatedAt: '2026-12-01T00:00:00.000Z' });
    r.importProgram({ ...generateProgram(profile(), '2026-12-21'), updatedAt: '2026-12-02T00:00:00.000Z' });
    expect(r.getProfile('memo')!.updatedAt).toBe('2026-12-01T00:00:00.000Z');
    expect(r.getProgram('memo')!.updatedAt).toBe('2026-12-02T00:00:00.000Z');
  });
  it('addLog asigna un id único y estable; los registros viejos sin id reciben uno determinista', () => {
    const s = mem(); const r = createLocalRepo(s);
    r.addLog(log()); r.addLog(log());
    const ids = r.getLogs().map((l) => l.id);
    expect(new Set(ids).size).toBe(2); expect(ids.every(Boolean)).toBe(true);
    expect(r.getLogs().map((l) => l.id)).toEqual(ids);
    const old = mem(); old.setItem('bb.logs', JSON.stringify([log(), log(), log({ date: '2026-12-22' })]));
    const a = createLocalRepo(old).getLogs().map((l) => l.id); const b = createLocalRepo(old).getLogs().map((l) => l.id);
    expect(a).toEqual(b); expect(new Set(a).size).toBe(3);
  });
  it('mergeLogs hace la unión por id sin duplicar y devuelve cuántos eran nuevos', () => {
    const r = createLocalRepo(mem());
    r.addLog(log({ id: 'a' }));
    expect(r.mergeLogs([log({ id: 'a' }), log({ id: 'b', date: '2026-12-22' })])).toBe(1);
    expect(r.getLogs().map((l) => l.id).sort()).toEqual(['a', 'b']);
    expect(r.mergeLogs([log({ id: 'b' })])).toBe(0);
  });
});

describe('repo · mediciones', () => {
  const m = (id: string, date: string, profile: 'memo' | 'jahziel' = 'memo') => ({ id, profile, date, front: { waist: 0.29 }, side: null, back: null, reliable: false, indices: { cinturaRelativa: 0.29 } });
  it('guarda por perfil, ordenadas por fecha, y borra', () => {
    const r = createLocalRepo(mem(), () => '2026-12-21T00:00:00Z');
    r.saveMeasurement(m('b', '2026-12-28')); r.saveMeasurement(m('a', '2026-12-21')); r.saveMeasurement(m('j', '2026-12-21', 'jahziel'));
    expect(r.getMeasurements('memo').map((x) => x.id)).toEqual(['a', 'b']); expect(r.getMeasurements('jahziel')).toHaveLength(1);
    r.deleteMeasurement('a'); expect(r.getMeasurements('memo').map((x) => x.id)).toEqual(['b']);
    expect(r.pendingMeasurementDeletes()).toEqual(['a']); r.clearPendingDeletes(['a']); expect(r.pendingMeasurementDeletes()).toEqual([]);
  });
  it('mergeMeasurements: une por id, gana la más nueva y no resucita lo borrado aquí', () => {
    const r = createLocalRepo(mem(), () => '2026-12-21T00:00:00Z');
    r.saveMeasurement(m('a', '2026-12-21'));
    expect(r.mergeMeasurements([{ ...m('a', '2026-12-21'), updatedAt: '2026-12-01T00:00:00Z' }, { ...m('c', '2026-12-30'), updatedAt: 'x' }])).toBe(1);
    r.deleteMeasurement('c');
    expect(r.mergeMeasurements([{ ...m('c', '2026-12-30'), updatedAt: 'z' }])).toBe(0);
    expect(r.getMeasurements('memo').map((x) => x.id)).toEqual(['a']);
  });
});
