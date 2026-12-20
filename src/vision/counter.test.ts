import { describe, it, expect } from 'vitest';
import { RepCounter, framing } from './counter';
import { CURL, SENTADILLA, VISION_EXERCISES, withThresholds, type RepConfig } from './exercises';
import { frameFor, makeSequence, type SynthSpec } from './synth';
import { angleDeg } from './geometry';

function run(cfg: RepConfig, spec: SynthSpec) {
  const seq = makeSequence(cfg, spec); const c = new RepCounter(cfg);
  for (const f of seq.frames) c.push(f.t, f.lms);
  return { c, seq };
}

describe('geometría', () => {
  it('angleDeg mide el ángulo en el vértice y corrige la proporción de la imagen', () => {
    expect(angleDeg({ x: 0, y: -1 }, { x: 0, y: 0 }, { x: 1, y: 0 })).toBeCloseTo(90, 5);
    expect(angleDeg({ x: 0, y: -1 }, { x: 0, y: 0 }, { x: 0, y: 1 })).toBeCloseTo(180, 5);
    expect(angleDeg({ x: 0, y: -1 }, { x: 0, y: 0 }, { x: 0.5, y: 0 }, 2)).toBeCloseTo(90, 5);
    expect(angleDeg({ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 })).toBeNaN();
  });
  it('frameFor produce el ángulo pedido en ambos lados', () => {
    for (const cfg of Object.values(VISION_EXERCISES)) for (const ang of [40, 90, 150]) {
      const l = frameFor(cfg, ang);
      for (const s of [cfg.sides.l, cfg.sides.r]) expect(angleDeg(l[s[0]], l[s[1]], l[s[2]])).toBeCloseTo(cfg.invert ? 180 - ang : ang, 3);
    }
  });
});

describe.each(Object.values(VISION_EXERCISES))('contador · $label', (cfg) => {
  it('cuenta repeticiones completas sin ruido', () => {
    const { c, seq } = run(cfg, { reps: 10 });
    expect(c.autoReps).toBe(seq.expectedReps); expect(c.partials).toBe(0);
  });
  it('con ruido de ±2° y caídas aleatorias de confianza', () => {
    const { c, seq } = run(cfg, { reps: 12, noiseDeg: 2, dropout: 0.05, seed: 7 });
    expect(c.autoReps).toBe(seq.expectedReps);
  });
  it('no duplica repeticiones por temblor en los umbrales (histéresis)', () => {
    const { c, seq } = run(cfg, { reps: 8, noiseDeg: 1.5, jitterAtThreshold: 5, seed: 3 });
    expect(c.autoReps).toBe(seq.expectedReps);
  });
  it('los movimientos parciales no cuentan como repetición y se registran aparte', () => {
    const { c, seq } = run(cfg, { reps: 6, partials: 3, noiseDeg: 1 });
    expect(c.autoReps).toBe(seq.expectedReps); expect(c.partials).toBe(seq.expectedPartials);
  });
  it('quieto y con ruido no cuenta nada', () => {
    const { c } = run(cfg, { reps: 0, idleMs: 20000, noiseDeg: 2.5, seed: 5 });
    expect(c.autoReps).toBe(0); expect(c.partials).toBe(0);
  });
  it('una oclusión corta no pierde la repetición; una larga la descarta sin contarla', () => {
    const short = run(cfg, { reps: 5, occlude: { atRep: 3, ms: 300 } });
    expect(short.c.autoReps).toBe(5);
    const long = run(cfg, { reps: 5, occlude: { atRep: 3, ms: 2600 } });
    expect(long.c.autoReps).toBe(4);
  });
  it('si la oclusión tapa todo el fondo, no se confirma la profundidad: nunca cuenta como repetición completa', () => {
    const { c } = run(cfg, { reps: 5, occlude: { atRep: 3, ms: 900 } });
    expect(c.autoReps).toBe(4);
  });
  it('mide duración por repetición y confianza', () => {
    const { c } = run(cfg, { reps: 5, tempoMs: 3000 });
    // duration = time spent outside the top zone (start of the descent → back at the top), so shorter than the full cycle
    expect(c.reps).toHaveLength(5);
    for (const r of c.reps) { expect(r.durationMs).toBeGreaterThan(1500); expect(r.durationMs).toBeLessThan(3000); expect(r.confidence).toBeGreaterThan(0.9); }
  });
  it('baja confianza (visibilidad 0.3) → no cuenta nada', () => {
    const c = new RepCounter(cfg); const seq = makeSequence(cfg, { reps: 4 });
    for (const f of seq.frames) c.push(f.t, f.lms && f.lms.map((p) => ({ ...p, visibility: 0.3 })));
    expect(c.autoReps).toBe(0); expect(c.visibleRatio).toBe(0);
  });
  it('corrección manual: suma y resta sin tocar el conteo automático, nunca baja de 0', () => {
    const { c } = run(cfg, { reps: 3 });
    c.adjust(2); expect(c.total).toBe(5); expect(c.autoReps).toBe(3);
    c.adjust(-10); expect(c.total).toBe(0); expect(c.autoReps).toBe(3);
  });
  it('un rep demasiado rápido (ruido) se ignora', () => {
    const { c } = run(cfg, { reps: 6, tempoMs: 300 });
    expect(c.autoReps).toBe(0);
  });
});

describe('calibración de umbrales', () => {
  it('con un umbral de profundidad más exigente, los reps medios pasan a parciales', () => {
    const strict = withThresholds(SENTADILLA, { bottom: 60, partialAt: 120 });
    const seq = makeSequence(SENTADILLA, { reps: 5 }); // bottom of the synthetic rep is 93°
    const c = new RepCounter(strict); for (const f of seq.frames) c.push(f.t, f.lms);
    expect(c.autoReps).toBe(0); expect(c.partials).toBe(5);
  });
});

describe('encuadre', () => {
  it('ok si un lado completo es visible; si no, indica qué falta', () => {
    expect(framing(frameFor(CURL, 120), CURL).ok).toBe(true);
    const lms = frameFor(SENTADILLA, 120); for (const i of [27, 28]) lms[i] = { ...lms[i], visibility: 0.1 };
    const f = framing(lms, SENTADILLA);
    expect(f.ok).toBe(false); expect(f.missing).toEqual(['tobillo']);
    expect(framing(null, SENTADILLA).ok).toBe(false);
  });
});

import { calibrate, loadCalibration, saveCalibration, MIN_RANGE } from './calibrate';
describe('calibración por persona', () => {
  const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
  it('calcula umbrales desde la pose de reposo y la de esfuerzo de la persona', () => {
    const c = calibrate(SENTADILLA, Array(10).fill(170), Array(10).fill(80))!;
    expect(c.top).toBe(161); expect(c.bottom).toBe(94); expect(c.partialAt).toBe(130);
    const run = new RepCounter(c); const seq = makeSequence(c, { reps: 5 }); for (const f of seq.frames) run.push(f.t, f.lms); expect(run.autoReps).toBe(5);
  });
  it('rechaza una calibración con rango pequeño o pocas muestras', () => {
    expect(calibrate(CURL, Array(10).fill(120), Array(10).fill(100))).toBeNull(); expect(calibrate(CURL, [150], [60])).toBeNull(); expect(MIN_RANGE).toBe(30);
  });
  it('guarda y recupera por perfil y ejercicio; un dato corrupto vuelve a los valores por defecto', () => {
    const s = mem(); const c = calibrate(CURL, Array(8).fill(160), Array(8).fill(40))!;
    saveCalibration(c, 'memo', s); expect(loadCalibration(CURL, 'memo', s).top).toBe(c.top); expect(loadCalibration(CURL, 'jahziel', s)).toBe(CURL);
    s.setItem('bb.vision.cal.memo.curl', '{oops'); expect(loadCalibration(CURL, 'memo', s)).toBe(CURL);
  });
});
