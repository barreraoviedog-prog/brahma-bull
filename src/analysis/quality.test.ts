import { describe, it, expect } from 'vitest';
import { validatePhoto } from './quality';
import { synthMask, synthLandmarks } from './synth';

const W = 600, H = 1000;
const P = { noseY: 90, shoulderY: 200, hipY: 500, kneeY: 720, ankleY: 920, heelY: 950 };
const good = () => ({ persons: 1, landmarks: synthLandmarks(W, H, P), mask: synthMask(W, H, 50, 950, () => 250) });
const codes = (r: ReturnType<typeof validatePhoto>) => r.reasons.map((x) => x.code);

describe('validatePhoto', () => {
  it('una foto buena pasa, sin motivos', () => { for (const v of ['front', 'side', 'back'] as const) expect(validatePhoto({ ...good(), view: v })).toEqual({ ok: true, reasons: [] }); });
  it('nadie / más de una persona', () => {
    expect(codes(validatePhoto({ ...good(), persons: 0, view: 'front' }))).toContain('no-person');
    expect(codes(validatePhoto({ ...good(), persons: 2, view: 'front' }))).toContain('many-people');
  });
  it('puntos clave poco visibles (<0,6) ⇒ pide cuerpo entero', () => {
    const g = good(); g.landmarks[27].visibility = 0.3; g.landmarks[28].visibility = 0.3;
    expect(codes(validatePhoto({ ...g, view: 'front' }))).toContain('not-visible');
  });
  it('de lado basta con ver un lado del cuerpo; de frente se exigen ambos', () => {
    const g = good(); g.landmarks[28].visibility = 0.2; g.landmarks[26].visibility = 0.2; g.landmarks[30].visibility = 0.2;
    expect(validatePhoto({ ...g, view: 'side' }).ok).toBe(true);
    expect(codes(validatePhoto({ ...g, view: 'front' }))).toContain('not-visible');
  });
  it('cuerpo recortado arriba, abajo o a los lados', () => {
    expect(codes(validatePhoto({ ...good(), mask: synthMask(W, H, 0, 950, () => 250), view: 'front' }))).toContain('cropped');
    expect(codes(validatePhoto({ ...good(), mask: synthMask(W, H, 50, 999, () => 250), view: 'front' }))).toContain('cropped');
    expect(codes(validatePhoto({ ...good(), mask: synthMask(W, H, 50, 950, () => 700), view: 'front' }))).toContain('cropped');
  });
  it('muy lejos: el cuerpo ocupa menos del 60 % del alto', () => {
    const g = { persons: 1, landmarks: synthLandmarks(W, H, { noseY: 300, shoulderY: 380, hipY: 550, kneeY: 650, ankleY: 740, heelY: 760 }), mask: synthMask(W, H, 280, 760, () => 120) };
    expect(codes(validatePhoto({ ...g, view: 'front' }))).toContain('too-far');
  });
  it('de frente/espalda: hombros torcidos o cuerpo inclinado ⇒ postura', () => {
    const g = good(); g.landmarks[11].y += 0.06;
    expect(codes(validatePhoto({ ...g, view: 'front' }))).toContain('posture');
    expect(validatePhoto({ ...g, view: 'side' }).ok).toBe(true);
    const lean = good(); lean.landmarks[11].x += 0.2; lean.landmarks[12].x += 0.2;
    expect(codes(validatePhoto({ ...lean, view: 'back' }))).toContain('posture');
  });
  it('cada motivo trae un mensaje en español para el usuario', () => {
    const r = validatePhoto({ ...good(), persons: 2, view: 'front' });
    expect(r.ok).toBe(false); expect(r.reasons[0].msg.length).toBeGreaterThan(15);
  });
});
