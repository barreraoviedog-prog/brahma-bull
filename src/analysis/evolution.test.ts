import { describe, it, expect } from 'vitest';
import { buildMeasurement, evolution, INDEX_INFO, weekLabels } from './evolution';
import type { PhotoResult } from './analyze';
import type { Measurement } from '../engine/types';

const ok = (view: 'front' | 'side' | 'back'): PhotoResult => ({ view, verdict: { ok: true, reasons: [] },
  front: view === 'side' ? null : { shoulders: 0.44, chest: 0.4, waist: 0.3, hip: 0.37, thigh: 0.2 }, side: view === 'side' ? { abdomen: 0.2, glute: 0.23 } : null });
const bad = (view: 'front' | 'side' | 'back'): PhotoResult => ({ view, verdict: { ok: false, reasons: [{ code: 'cropped', msg: 'x' }] }, front: null, side: null });

describe('buildMeasurement', () => {
  it('3 fotos buenas ⇒ confiable, con índices', () => {
    const m = buildMeasurement({ id: 'a', profile: 'memo', date: '2026-12-21', front: ok('front'), side: ok('side'), back: ok('back'), waistCm: 80, heightCm: 170 });
    expect(m.reliable).toBe(true); expect(m.indices.hombroCintura).toBeCloseTo(0.44 / 0.3, 6); expect(m.indices.cinturaEstatura).toBeCloseTo(80 / 170, 6); expect(m.side).toEqual({ abdomen: 0.2, glute: 0.23 });
  });
  it('una foto rechazada o ausente ⇒ no confiable y sus índices quedan null', () => {
    const m = buildMeasurement({ id: 'b', profile: 'memo', date: '2026-12-21', front: ok('front'), side: bad('side'), back: ok('back') });
    expect(m.reliable).toBe(false); expect(m.indices.profAbdominal).toBeNull(); expect(m.indices.hombroCintura).not.toBeNull(); expect(m.indices.cinturaEstatura).toBeNull();
  });
  it('sin frontal no hay índices de frente (nunca se inventan)', () => {
    const m = buildMeasurement({ id: 'c', profile: 'memo', date: '2026-12-21', front: bad('front'), side: ok('side'), back: null });
    expect(m.indices.hombroCintura).toBeNull(); expect(m.reliable).toBe(false);
  });
});

const meas = (id: string, date: string, idx: Record<string, number | null>, reliable = true): Measurement => ({ id, profile: 'memo', date, front: null, side: null, back: null, reliable, indices: idx });
describe('evolution', () => {
  const ms = [meas('1', '2026-12-07', { hombroCintura: 1.4, cinturaRelativa: 0.35 }), meas('2', '2026-12-14', { hombroCintura: 1.5, cinturaRelativa: 0.34 }), meas('3', '2026-12-21', { hombroCintura: 1.47, cinturaRelativa: null }, false)];
  it('variación contra la línea base (S1) y contra la semana anterior', () => {
    const r = evolution(ms, 2).find((x) => x.key === 'hombroCintura')!;
    expect(r.value).toBeCloseTo(1.47, 6); expect(r.vsBase).toBeCloseTo(5, 6); expect(r.vsPrev).toBeCloseTo(-2, 6); expect(r.reliable).toBe(false);
  });
  it('S1 no se compara consigo misma; sin dato ⇒ null', () => {
    const a = evolution(ms, 0).find((x) => x.key === 'hombroCintura')!; expect(a.vsBase).toBeNull(); expect(a.vsPrev).toBeNull();
    const b = evolution(ms, 2).find((x) => x.key === 'cinturaRelativa')!; expect(b.value).toBeNull(); expect(b.vsBase).toBeNull();
  });
  it('"mejor" depende del índice: hombro/cintura sube = mejor; cintura relativa baja = mejor', () => {
    expect(INDEX_INFO.hombroCintura.betterWhen).toBe('up'); expect(INDEX_INFO.cinturaRelativa.betterWhen).toBe('down');
    expect(INDEX_INFO.perfilGluteo.betterWhen).toBe('up'); expect(INDEX_INFO.profAbdominal.betterWhen).toBe('down');
  });
  it('etiquetas S1, S2… por semana desde la primera medición', () => {
    expect(weekLabels(ms)).toEqual(['S1', 'S2', 'S3']);
    expect(weekLabels([meas('1', '2026-12-07', {}), meas('2', '2026-12-28', {})])).toEqual(['S1', 'S4']);
  });
  it('sin mediciones ⇒ vacío', () => { expect(evolution([], 0)).toEqual([]); expect(weekLabels([])).toEqual([]); });
});
