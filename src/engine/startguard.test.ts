import { describe, it, expect } from 'vitest';
import { canStart, countExercises } from './startguard';
import { generateProgram, defaultProfile, gentleMobility } from './generate';
import { weekSessions } from './restday';
import { createSession } from '../../js/session.js';

const eq = { dumbbells: [4, 6, 8, 10].map((kg) => ({ kg, pairs: 1, adjustable: false })), barbell: null, mat: true, bench: true, chair: true, space: [3, 1.5] as [number, number] };
const prof = (id: 'memo' | 'jahziel') => ({ ...defaultProfile(id), equipment: eq, level: 'intermedio' as const, onboardedAt: '2026-12-20' });

describe('startguard', () => {
  it('descanso total (0 ejercicios) no puede empezar', () => {
    const p = generateProgram(prof('memo'), '2026-12-21');
    const sunday = p.weeks[0].days.dom;
    expect(sunday.kind).not.toBe('training');
    expect(canStart(sunday)).toBe(false);
    expect(canStart(null)).toBe(false);
  });
  it('movilidad suave: 6–8 ejercicios', () => {
    const n = countExercises(gentleMobility(prof('memo')));
    expect(n).toBeGreaterThanOrEqual(6); expect(n).toBeLessThanOrEqual(8);
  });
  it('ELEGIR RUTINA lista solo sesiones de fuerza, todas con ejercicios', () => {
    for (const id of ['memo', 'jahziel'] as const) {
      const s = weekSessions(generateProgram(prof(id), '2026-12-21'), '2026-12-27');
      expect(s.length).toBeGreaterThan(0);
      s.forEach((x) => { expect(x.day.kind).toBe('training'); expect(canStart(x.day)).toBe(true); });
    }
  });
  it('createSession con 0 pasos lanza error claro', () => {
    expect(() => createSession([])).toThrow(/sin ejercicios/i);
  });
});
