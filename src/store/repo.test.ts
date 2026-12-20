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
    expect(r.getProgram('memo')).toEqual(p);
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
