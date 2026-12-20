import { describe, it, expect } from 'vitest';
import { ladder, initialLoad, repsForWeek, setsForWeek, adjustLoad, loadLabel, REP_TOP } from './progression';
import type { Equipment } from './types';

const eq = (kgs: number[], over: Partial<Equipment> = {}): Equipment => ({
  dumbbells: kgs.map((kg) => ({ kg, pairs: 1, adjustable: false })), barbell: null, mat: true, bench: false, chair: true, space: [3, 1.5], ...over,
});

describe('ladder', () => {
  it('pesos únicos ordenados; ignora pares en 0', () => {
    expect(ladder(eq([10, 4, 6, 4]))).toEqual([4, 6, 10]);
    expect(ladder({ ...eq([4]), dumbbells: [{ kg: 4, pairs: 0, adjustable: false }, { kg: 6, pairs: 2, adjustable: false }] })).toEqual([6]);
  });
  it('sin mancuernas: escalera vacía', () => { expect(ladder(eq([]))).toEqual([]); });
});
describe('initialLoad', () => {
  it('siempre es un peso de la escalera (nunca uno que no tienes)', () => {
    const l = [4, 6, 10, 14];
    for (const level of ['principiante', 'intermedio'] as const) for (const size of ['grande', 'chico'] as const) expect(l).toContain(initialLoad(l, level, size));
  });
  it('principiante carga menos que intermedio y grupos chicos menos que grandes', () => {
    const l = [2, 4, 6, 8, 10, 12, 14, 16];
    expect(initialLoad(l, 'principiante', 'grande')!).toBeLessThan(initialLoad(l, 'intermedio', 'grande')!);
    expect(initialLoad(l, 'intermedio', 'chico')!).toBeLessThanOrEqual(initialLoad(l, 'intermedio', 'grande')!);
  });
  it('escalera de un solo peso y vacía', () => { expect(initialLoad([8], 'intermedio', 'grande')).toBe(8); expect(initialLoad([], 'intermedio', 'grande')).toBeNull(); });
});
describe('semanas', () => {
  it('reps 10 → 12 → 14 y la semana 4 de descarga mantiene reps y carga', () => {
    expect([0, 1, 2, 3].map(repsForWeek)).toEqual([10, 12, 14, 14]);
    expect(REP_TOP).toBe(14);
  });
  it('series: descarga = −40 % (redondeo), nunca menos de 1', () => {
    expect([0, 1, 2].map((w) => setsForWeek(4, w))).toEqual([4, 4, 4]);
    expect(setsForWeek(4, 3)).toBe(2);
    expect(setsForWeek(3, 3)).toBe(2);
    expect(setsForWeek(1, 3)).toBe(1);
  });
});
describe('loadLabel', () => {
  it('formato de la UI', () => { expect(loadLabel(8)).toBe('Mancuernas 2 × 8 kg'); expect(loadLabel(2.5)).toBe('Mancuernas 2 × 2,5 kg'); });
});
describe('adjustLoad (registro)', () => {
  const l = [4, 6, 10];
  const done = (reps: number, full = true) => ({ reps, planned: 3, done: full ? 3 : 2, loadKg: 6 });
  it('todas las series en el tope ⇒ siguiente peso disponible y reps vuelven a 10', () => {
    expect(adjustLoad({ loadKg: 6, reps: 14 }, [done(14)], l)).toEqual({ loadKg: 10, reps: 10, action: 'up' });
  });
  it('en el tope y sin un peso mayor ⇒ se queda (suma reps no más allá del tope)', () => {
    expect(adjustLoad({ loadKg: 10, reps: 14 }, [{ ...done(14), loadKg: 10 }], l)).toEqual({ loadKg: 10, reps: 14, action: 'same' });
  });
  it('series completas pero sin llegar al tope ⇒ mismo plan', () => {
    expect(adjustLoad({ loadKg: 6, reps: 12 }, [done(12)], l).action).toBe('same');
  });
  it('2 sesiones seguidas incompletas ⇒ baja de peso; una sola no', () => {
    expect(adjustLoad({ loadKg: 6, reps: 12 }, [done(12, false), done(12, false)], l)).toEqual({ loadKg: 4, reps: 12, action: 'down' });
    expect(adjustLoad({ loadKg: 6, reps: 12 }, [done(12, false), done(12, true)], l).action).toBe('same');
  });
  it('en el peso más bajo, 2 fallos bajan reps (mínimo 8)', () => {
    expect(adjustLoad({ loadKg: 4, reps: 12 }, [done(12, false), done(12, false)], l)).toEqual({ loadKg: 4, reps: 10, action: 'down' });
    expect(adjustLoad({ loadKg: 4, reps: 8 }, [done(8, false), done(8, false)], l).reps).toBe(8);
  });
  it('sin historial no cambia nada', () => { expect(adjustLoad({ loadKg: 6, reps: 10 }, [], l).action).toBe('same'); });
});
