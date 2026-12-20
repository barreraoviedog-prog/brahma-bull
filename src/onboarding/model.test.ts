import { describe, it, expect } from 'vitest';
import { newDraft, toggleKg, toggleEmphasis, applyPreset, toProfile, KG_OPTIONS, stepHeight } from './model';
import { defaultProfile } from '../engine/generate';

describe('onboarding model', () => {
  it('borrador inicial parte del perfil por defecto (objetivo y énfasis del perfil)', () => {
    const d = newDraft('memo');
    expect(d.emphasis.pecho).toBeGreaterThan(1); expect(d.level).toBe('principiante'); expect(d.kgs).toEqual([]);
    expect(newDraft('jahziel').emphasis.gluteos).toBeGreaterThan(1);
  });
  it('toggleKg agrega y quita, deja la lista ordenada y sin duplicados', () => {
    let d = newDraft('memo');
    d = toggleKg(d, 8); d = toggleKg(d, 4); d = toggleKg(d, 8); d = toggleKg(d, 10);
    expect(d.kgs).toEqual([4, 10]);
    expect(KG_OPTIONS).toContain(8);
  });
  it('presets de objetivo y énfasis personalizado', () => {
    let d = applyPreset(newDraft('memo'), 'abdomen-gluteos');
    expect(d.emphasis).toEqual({ gluteos: 1.5, core: 1.5 });
    d = toggleEmphasis(d, 'pecho'); expect(d.emphasis.pecho).toBe(1.5); d = toggleEmphasis(d, 'pecho'); expect(d.emphasis.pecho).toBeUndefined();
    expect(applyPreset(newDraft('jahziel'), 'pecho-espalda-brazos').emphasis.biceps).toBe(1.5);
  });
  it('toProfile arma el perfil: equipo desde el borrador, estatura opcional, limitaciones recortadas', () => {
    let d = newDraft('memo'); d = toggleKg(d, 6);
    d = { ...d, level: 'intermedio', bench: true, chair: false, mat: true, barbell: true, heightCm: undefined, limitations: '  rodilla izquierda  ' };
    const p = toProfile(d, '2026-12-20');
    expect(p.equipment.dumbbells).toEqual([{ kg: 6, pairs: 1, adjustable: false }]);
    expect(p.equipment.bench).toBe(true); expect(p.equipment.barbell).toEqual({ barKg: 20, plates: [] });
    expect(p.heightCm).toBeUndefined(); expect(p.limitations).toBe('rodilla izquierda'); expect(p.level).toBe('intermedio'); expect(p.onboardedAt).toBe('2026-12-20');
    expect(p.equipment.space).toEqual([3, 1.5]);
  });
  it('editar: el borrador se arma desde un perfil existente', () => {
    const base = { ...defaultProfile('jahziel'), equipment: { ...defaultProfile('jahziel').equipment, dumbbells: [{ kg: 5, pairs: 1, adjustable: true }], bench: true }, heightCm: 165 };
    const d = newDraft('jahziel', base);
    expect(d.kgs).toEqual([5]); expect(d.bench).toBe(true); expect(d.heightCm).toBe(165);
  });
  it('estatura: pasos acotados 130–210', () => { expect(stepHeight(undefined, 1)).toBe(171); expect(stepHeight(210, 1)).toBe(210); expect(stepHeight(130, -1)).toBe(130); });
});
