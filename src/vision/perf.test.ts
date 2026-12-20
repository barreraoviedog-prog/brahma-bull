import { describe, it, expect } from 'vitest';
import { Perf } from './perf';
describe('Perf', () => {
  it('limita a 15 fps cuando el detector es rápido', () => { const p = new Perf(); p.record(0, 10); expect(p.due(50, 0)).toBe(false); expect(p.due(67, 0)).toBe(true); });
  it('se relaja hasta 8 fps cuando el detector es lento, sin encolar cuadros', () => { const p = new Perf(); for (let i = 0; i < 20; i++) p.record(i * 200, 200); expect(p.minGapMs).toBeCloseTo(125, 0); expect(p.minGapMs).toBeLessThanOrEqual(125); });
  it('mide latencia media, p95 y fps', () => { const p = new Perf(); for (let i = 0; i < 31; i++) p.record(i * 100, i < 30 ? 20 : 100); expect(p.avgLatency).toBeGreaterThan(20); expect(p.p95Latency).toBeGreaterThanOrEqual(20); expect(p.fps).toBeCloseTo(10, 0); });
});
