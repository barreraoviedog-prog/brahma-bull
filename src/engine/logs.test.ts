import { describe, it, expect } from 'vitest';
import { applyLogs } from './logs';
import { generateProgram, defaultProfile } from './generate';
import { ladder } from './progression';
import type { Program, SessionLog, ProfileData } from './types';

const prof: ProfileData = { ...defaultProfile('memo'), level: 'intermedio',
  equipment: { dumbbells: [4, 6, 10].map((kg) => ({ kg, pairs: 1, adjustable: false })), barbell: null, mat: true, bench: true, chair: true, space: [3, 1.5] }, onboardedAt: 'x' };
const START = '2026-12-21';
const prog = () => generateProgram(prof, START);
const find = (p: Program, w: number, d: string, id: string) => p.weeks[w].days[d].blocks.flatMap((b) => b.items).find((i) => i.exerciseId === id);
const log = (date: string, day: string, id: string, planned: number, done: number, reps: number, loadKg: number): SessionLog =>
  ({ date, profile: 'memo', day, week: 0, completed: true, mode: 'solo', sets: [{ exerciseId: id, planned, done, reps, loadKg }] });

describe('applyLogs', () => {
  it('sin registros devuelve el mismo programa', () => { expect(applyLogs(prog(), [], ladder(prof.equipment), '2026-12-21')).toEqual(prog()); });
  it('series completas en el tope ⇒ el siguiente peso se aplica solo a los días futuros', () => {
    const p = prog();
    const kg = find(p, 0, 'lun', 'press-banca-suelo')!.loadKg!;
    const next = ladder(prof.equipment).find((k) => k > kg)!;
    const out = applyLogs(p, [log('2026-12-21', 'lun', 'press-banca-suelo', 4, 4, 14, kg)], ladder(prof.equipment), '2026-12-21');
    expect(find(out, 0, 'lun', 'press-banca-suelo')!.loadKg).toBe(kg);          // hoy/pasado no cambia
    const first = find(out, 0, 'vie', 'press-banca-suelo')!; // primera aparición futura: el patrón 10 → 12 → 14 vuelve a empezar
    expect(first.loadKg).toBe(next);
    expect(first.load).toContain(String(next));
    expect(first.reps).toBe(10);
    expect(find(out, 1, 'lun', 'press-banca-suelo')!.loadKg).toBe(next);
    expect(find(out, 1, 'lun', 'press-banca-suelo')!.reps).toBe(12);
  });
  it('2 sesiones seguidas incompletas ⇒ baja la carga', () => {
    const p = prog();
    const kg = find(p, 0, 'lun', 'press-banca-suelo')!.loadKg!;
    const l = ladder(prof.equipment);
    const logs = [log('2026-12-21', 'lun', 'press-banca-suelo', 4, 2, 10, kg), log('2026-12-28', 'lun', 'press-banca-suelo', 4, 3, 12, kg)];
    const out = applyLogs(p, logs, l, '2026-12-28');
    const lower = l[l.indexOf(kg) - 1];
    if (lower != null) expect(find(out, 2, 'lun', 'press-banca-suelo')!.loadKg).toBe(lower);
  });
  it('nunca produce un peso fuera de la escalera', () => {
    const p = prog(); const l = ladder(prof.equipment);
    const logs = (['press-banca-suelo', 'curl-biceps', 'remo-mancuerna'] as const).map((id) => log('2026-12-21', 'lun', id, 3, 3, 14, 4));
    const out = applyLogs(p, logs, l, '2026-12-21');
    for (const w of out.weeks) for (const d of Object.values(w.days)) for (const b of d.blocks) for (const i of b.items) if (i.loadKg != null) expect(l).toContain(i.loadKg);
  });
  it('no muta el programa original', () => {
    const p = prog(); const copy = JSON.stringify(p);
    applyLogs(p, [log('2026-12-21', 'lun', 'press-banca-suelo', 4, 4, 14, 4)], ladder(prof.equipment), '2026-12-21');
    expect(JSON.stringify(p)).toBe(copy);
  });
});
