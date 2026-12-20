/** Frame-rate governor + metrics for the live loop. Pure: time is passed in. */
export class Perf {
  private lat: number[] = []; private stamps: number[] = [];
  minGapMs: number;
  constructor(readonly targetFps = 15, readonly minFps = 8) { this.minGapMs = 1000 / targetFps; }
  /** record one processed frame: `t` = wall clock when it finished, `ms` = detector time */
  record(t: number, ms: number) {
    this.lat.push(ms); if (this.lat.length > 90) this.lat.shift();
    this.stamps.push(t); while (this.stamps.length && t - this.stamps[0] > 3000) this.stamps.shift();
    // adaptive: if the detector is slower than the gap, relax the cap down to minFps instead of queueing frames
    const avg = this.avgLatency; this.minGapMs = Math.min(1000 / this.minFps, Math.max(1000 / this.targetFps, avg * 1.3));
  }
  due(now: number, last: number) { return now - last >= this.minGapMs; }
  get avgLatency() { return this.lat.length ? this.lat.reduce((a, b) => a + b, 0) / this.lat.length : 0; }
  get p95Latency() { if (!this.lat.length) return 0; const s = [...this.lat].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * 0.95))]; }
  get fps() { return this.stamps.length > 1 ? ((this.stamps.length - 1) * 1000) / (this.stamps[this.stamps.length - 1] - this.stamps[0]) : 0; }
}
