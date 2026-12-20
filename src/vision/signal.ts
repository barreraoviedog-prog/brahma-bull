/** Median of the last 3 samples (kills single-frame spikes) followed by a time-aware exponential moving average. */
export class Smoother {
  private buf: number[] = [];
  private y: number | null = null;
  private t = 0;
  constructor(private tauMs = 70) {}
  reset() { this.buf = []; this.y = null; }
  push(v: number, tMs: number): number {
    this.buf.push(v); if (this.buf.length > 3) this.buf.shift();
    const m = [...this.buf].sort((a, b) => a - b)[Math.floor(this.buf.length / 2)];
    if (this.y == null) { this.y = m; this.t = tMs; return m; }
    const dt = Math.max(1, tMs - this.t); this.t = tMs;
    const a = 1 - Math.exp(-dt / this.tauMs);
    this.y += a * (m - this.y);
    return this.y;
  }
}
