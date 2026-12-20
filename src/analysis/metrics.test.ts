import { describe, it, expect } from 'vitest';
import { bodyHeightPx, rowWidth, frontMetrics, sideMetrics, indices, variation, type Mask } from './metrics';
import { synthMask, synthLandmarks } from './synth';

const W = 600, H = 1000;
// Known silhouette: top 50, heels 950 (height 900). shoulders y=200, hips y=500.
const lm = synthLandmarks(W, H, { noseY: 90, shoulderY: 200, hipY: 500, kneeY: 720, ankleY: 920, heelY: 950 });
const front = (waist = 260) => synthMask(W, H, 50, 950, (y) => {
  if (y < 190) return 120;                  // head/neck
  if (y <= 210) return 400;                 // shoulders
  if (y < 350) return 400 - ((y - 210) / 140) * (400 - waist); // taper to waist
  if (y < 500) return waist + ((y - 350) / 150) * (340 - waist); // waist → hip
  if (y < 560) return 340;
  return 220;                               // legs
});

describe('rowWidth / bodyHeightPx', () => {
  it('altura = tope de la máscara a los talones', () => { expect(bodyHeightPx(front(), lm)).toBe(900); });
  it('ancho de una fila = tramo continuo que contiene el centro (un brazo separado no suma)', () => {
    const m = front(); for (let x = 500; x < 540; x++) m.data[300 * W + x] = 1; // detached arm pixels far from the body
    expect(rowWidth(m, 300, W / 2)).toBeLessThan(400);
    expect(rowWidth(m, 300, W / 2)).toBe(rowWidth(front(), 300, W / 2));
  });
  it('fila vacía ⇒ 0', () => { expect(rowWidth(front(), 5, W / 2)).toBe(0); });
});

describe('frontMetrics', () => {
  const f = frontMetrics(front(), lm)!;
  it('anchos como fracción de la altura (no dependen de la distancia de cámara)', () => {
    expect(f.shoulders).toBeCloseTo(400 / 900, 2);
    expect(f.hip).toBeCloseTo(340 / 900, 2);
    expect(f.waist).toBeCloseTo(260 / 900, 2);
    expect(f.chest).toBeGreaterThan(f.waist);
  });
  it('misma persona a otra escala ⇒ mismas fracciones (±2 %)', () => {
    const w2 = 300, h2 = 500; // half scale
    const m2 = synthMask(w2, h2, 25, 475, (y) => { const y2 = y * 2; const fm = front(); return rowWidth(fm, y2, W / 2) / 2; });
    const l2 = synthLandmarks(w2, h2, { noseY: 45, shoulderY: 100, hipY: 250, kneeY: 360, ankleY: 460, heelY: 475 });
    const g = frontMetrics(m2, l2)!;
    for (const k of ['shoulders', 'chest', 'waist', 'hip', 'thigh'] as const) expect(Math.abs(g[k] - f[k]) / f[k]).toBeLessThan(0.02);
  });
  it('la misma foto dos veces da exactamente lo mismo', () => { expect(frontMetrics(front(), lm)).toEqual(f); });
  it('cintura = ancho mínimo del tramo 40–75 % hombro–cadera', () => {
    const wide = frontMetrics(front(300), lm)!; expect(wide.waist).toBeGreaterThan(f.waist);
  });
  it('sin máscara útil ⇒ null (no se inventa)', () => { expect(frontMetrics({ w: W, h: H, data: new Uint8Array(W * H) }, lm)).toBeNull(); });
});

describe('sideMetrics', () => {
  const side = synthMask(W, H, 50, 950, (y) => (y < 190 ? 100 : y < 400 ? 180 : y < 520 ? 200 : y < 560 ? 210 : 150));
  const s = sideMetrics(side, lm)!;
  it('profundidades como fracción de la altura', () => {
    expect(s.abdomen).toBeCloseTo(180 / 900, 1); expect(s.glute).toBeGreaterThan(s.abdomen);
  });
});

describe('indices', () => {
  const f = frontMetrics(front(), lm)!; const s = { abdomen: 0.2, glute: 0.23 };
  it('fórmulas de SPEC §7.3', () => {
    const i = indices(f, s, undefined, undefined);
    expect(i.hombroCintura).toBeCloseTo(f.shoulders / f.waist, 6);
    expect(i.cinturaCadera).toBeCloseTo(f.waist / f.hip, 6);
    expect(i.cinturaRelativa).toBeCloseTo(f.waist, 6);
    expect(i.profAbdominal).toBeCloseTo(0.2, 6);
    expect(i.perfilGluteo).toBeCloseTo(0.03, 6);
  });
  it('cintura/estatura solo con huincha y estatura; si no, null', () => {
    expect(indices(f, s, undefined, 170).cinturaEstatura).toBeNull();
    expect(indices(f, s, 80, undefined).cinturaEstatura).toBeNull();
    expect(indices(f, s, 80, 170).cinturaEstatura).toBeCloseTo(80 / 170, 6);
  });
  it('faltan vistas ⇒ los índices que dependen de ellas son null', () => {
    const i = indices(f, null, undefined, undefined);
    expect(i.profAbdominal).toBeNull(); expect(i.perfilGluteo).toBeNull(); expect(i.hombroCintura).not.toBeNull();
    const j = indices(null, s, undefined, undefined); expect(j.hombroCintura).toBeNull(); expect(j.profAbdominal).not.toBeNull();
  });
});

describe('variation', () => {
  it('% contra la referencia', () => { expect(variation(1.1, 1)).toBeCloseTo(10, 6); expect(variation(0.9, 1)).toBeCloseTo(-10, 6); });
  it('sin dato o referencia 0 ⇒ null', () => { expect(variation(null, 1)).toBeNull(); expect(variation(1, null)).toBeNull(); expect(variation(1, 0)).toBeNull(); });
  it('referencia negativa usa su valor absoluto', () => { expect(variation(-0.05, -0.1)).toBeCloseTo(50, 6); });
});
