import { describe, it, expect } from 'vitest';
import { needsWeeklyMeasure } from './weekly';
import type { Measurement } from '../engine/types';
const m = (date: string): Measurement => ({ id: date, profile: 'memo', date, front: null, side: null, back: null, reliable: true, indices: {} });

describe('needsWeeklyMeasure (aviso semanal, lunes a domingo)', () => {
  it('sin ninguna medición ⇒ sí', () => { expect(needsWeeklyMeasure([], '2026-12-21')).toBe(true); });
  it('medida esta misma semana (lunes–domingo) ⇒ no, cualquier día', () => {
    const ms = [m('2026-12-22')]; // martes
    for (const d of ['2026-12-21', '2026-12-22', '2026-12-27']) expect(needsWeeklyMeasure(ms, d), d).toBe(false);
  });
  it('la última medición es de una semana anterior ⇒ sí, desde el lunes hasta que se mida', () => {
    const ms = [m('2026-12-14')];
    for (const d of ['2026-12-21', '2026-12-24', '2026-12-27']) expect(needsWeeklyMeasure(ms, d), d).toBe(true);
    expect(needsWeeklyMeasure(ms, '2026-12-20')).toBe(false); // domingo de la misma semana que la medición
  });
  it('usa la medición más reciente aunque vengan desordenadas', () => { expect(needsWeeklyMeasure([m('2026-12-22'), m('2026-11-01')], '2026-12-24')).toBe(false); });
});
