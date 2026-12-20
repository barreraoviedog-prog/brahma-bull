import { describe, it, expect } from 'vitest';
import { analyzePhoto, type Detector } from './analyze';
import { synthMask, synthLandmarks } from './synth';

const W = 600, H = 1000;
const lm = synthLandmarks(W, H, { noseY: 90, shoulderY: 200, hipY: 500, kneeY: 720, ankleY: 920, heelY: 950 });
const mask = synthMask(W, H, 50, 950, (y) => (y < 200 ? 120 : y < 350 ? 360 : y < 500 ? 280 : 300));
const det = (over: Partial<Awaited<ReturnType<Detector['detect']>>> = {}): Detector => ({ detect: async () => ({ persons: 1, landmarks: lm, mask, ...over }) });

describe('analyzePhoto', () => {
  it('foto buena: veredicto ok y métricas de la vista pedida', async () => {
    const f = await analyzePhoto(det(), {} as ImageBitmap, 'front');
    expect(f.verdict.ok).toBe(true); expect(f.front!.waist).toBeGreaterThan(0); expect(f.side).toBeNull();
    const s = await analyzePhoto(det(), {} as ImageBitmap, 'side');
    expect(s.side!.abdomen).toBeGreaterThan(0); expect(s.front).toBeNull();
  });
  it('la espalda se mide como el frente', async () => { expect((await analyzePhoto(det(), {} as ImageBitmap, 'back')).front).not.toBeNull(); });
  it('foto mala: motivos claros y ninguna métrica', async () => {
    const r = await analyzePhoto(det({ persons: 0 }), {} as ImageBitmap, 'front');
    expect(r.verdict.ok).toBe(false); expect(r.verdict.reasons[0].code).toBe('no-person'); expect(r.front).toBeNull(); expect(r.side).toBeNull();
  });
  it('misma foto dos veces ⇒ mismas métricas', async () => {
    const a = await analyzePhoto(det(), {} as ImageBitmap, 'front'); const b = await analyzePhoto(det(), {} as ImageBitmap, 'front');
    expect(a).toEqual(b);
  });
});
