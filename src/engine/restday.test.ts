import { describe, it, expect } from 'vitest';
import { generateProgram, defaultProfile, gentleMobility } from './generate';
import { pickTrainAnyway } from './restday';
import { buildSteps } from '../../js/session.js';
import { EXERCISES } from './exercises';
import type { ProfileData, SessionLog } from './types';

const CATALOG: any = Object.fromEntries(Object.values(EXERCISES).map((e) => [e.id, { id: e.id, nombre: e.nombre, tempo_s: e.tempo_s }]));
const eq = { dumbbells: [4, 6, 8, 10].map((kg) => ({ kg, pairs: 1, adjustable: false })), barbell: null, mat: true, bench: true, chair: true, space: [3, 1.5] as [number, number] };
const prof = (id: 'memo' | 'jahziel', over: Partial<ProfileData> = {}): ProfileData => ({ ...defaultProfile(id), equipment: eq, level: 'intermedio', onboardedAt: '2026-12-20', ...over });
const START = '2026-12-21'; // Monday
const log = (profile: 'memo' | 'jahziel', day: string, completed = true): SessionLog => ({ date: START, profile, day, week: 0, completed, mode: 'solo', sets: [] });

describe('movilidad suave', () => {
  it('dura cerca de 15 min y nunca queda vacía', () => {
    const d = gentleMobility(prof('memo'));
    expect(d.kind).toBe('active-rest');
    const items = d.blocks.flatMap((b) => b.items);
    expect(items.length).toBeGreaterThan(0);
    const min = buildSteps(d, CATALOG).steps.reduce((a: number, s: any) => a + (s.kind === 'work' ? s.targetMs : s.durationMs ?? 0), 0) / 60000;
    expect(min).toBeGreaterThan(10); expect(min).toBeLessThan(20);
  });
});

describe('entrenar igual', () => {
  const memo = prof('memo');
  const program = generateProgram(memo, START);
  it('domingo sin nada hecho: la pendiente de mayor énfasis (MEMO: pecho/espalda/brazos)', () => {
    const r = pickTrainAnyway(memo, program, [], '2026-12-27');
    expect(program.weeks[0].days[r.dayKey].kind).toBe('training');
    expect(r.day.focus).toBe(program.weeks[0].days[r.dayKey].focus);
  });
  it('no repite una sesión ya completada si hay pendientes', () => {
    const base = pickTrainAnyway(memo, program, [], '2026-12-27').dayKey;
    const r = pickTrainAnyway(memo, program, [log('memo', base)], '2026-12-27');
    expect(r.dayKey).not.toBe(base);
  });
  it('una sesión incompleta sigue pendiente', () => {
    const base = pickTrainAnyway(memo, program, [], '2026-12-27').dayKey;
    expect(pickTrainAnyway(memo, program, [log('memo', base, false)], '2026-12-27').dayKey).toBe(base);
  });
  it('si ya hizo todo, repite la de mayor prioridad (nunca vacío)', () => {
    const all = ['lun', 'mar', 'mie', 'vie', 'sab'].map((d) => log('memo', d));
    const r = pickTrainAnyway(memo, program, all, '2026-12-27');
    expect(program.weeks[0].days[r.dayKey].kind).toBe('training');
  });
  it('el análisis manda: más énfasis en piernas → elige martes entre pendientes', () => {
    const legs = prof('memo', { emphasis: { piernas: 3 } });
    const prog = generateProgram(legs, START);
    const others = ['lun', 'mie', 'vie', 'sab'].map((d) => log('memo', d, false)); // incompletas: siguen pendientes
    expect(pickTrainAnyway(legs, prog, others, '2026-12-27').dayKey).toBe('mar');
  });
});
