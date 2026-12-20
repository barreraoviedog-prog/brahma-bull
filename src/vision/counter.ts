import { angleDeg, vis, type LM } from './geometry';
import type { RepConfig } from './exercises';
import { Smoother } from './signal';

export type Phase = 'listo' | 'bajando' | 'abajo' | 'subiendo' | 'sin-vista';
export interface RepRecord { n: number; tMs: number; durationMs: number; minAngle: number; confidence: number }
export interface PartialRecord { tMs: number; durationMs: number; minAngle: number }
export type RepEvent =
  | { type: 'rep'; rep: RepRecord }
  | { type: 'partial'; partial: PartialRecord }
  | { type: 'abort'; reason: 'oclusion' | 'demasiado-lenta' };

export interface Frame {
  phase: Phase;
  angle: number | null;       // smoothed
  rawAngle: number | null;
  confidence: number;         // mean visibility of the joints in use (0–1)
  visible: boolean;
  reps: number;               // automatic + manual
  autoReps: number;
  partials: number;
  events: RepEvent[];
}

type Zone = 'top' | 'moving' | 'bottom';

/**
 * Repetition counter for one exercise: smoothing → hysteresis state machine.
 * top ──(angle < top−startDelta)──▶ moving ──(angle ≤ bottom)──▶ bottom ──(angle > bottom+hyst)──▶ moving ──(angle ≥ top)──▶ top
 * A repetition counts only when the whole range was visited (bottom reached) and the time is plausible.
 * Frames where the needed joints are hidden or low-confidence never move the machine.
 */
export class RepCounter {
  private sm: Smoother;
  private zone: Zone = 'top';
  private reachedBottom = false;
  private minAngle = 999;
  private tStart = 0;
  private confSum = 0; private confN = 0;
  private lostSince: number | null = null;
  private lastAngle: number | null = null;
  private conf = 0;
  autoReps = 0; manual = 0; partials = 0;
  readonly reps: RepRecord[] = [];
  readonly partialList: PartialRecord[] = [];
  private frames = 0; private framesVisible = 0;

  cfg: RepConfig;
  constructor(cfg: RepConfig) { this.cfg = cfg; this.sm = new Smoother(cfg.tauMs); }
  /** Swap thresholds (calibration) between repetitions; the count is kept. */
  setConfig(cfg: RepConfig) { this.cfg = cfg; this.reset(); }

  get total() { return Math.max(0, this.autoReps + this.manual); }
  /** Manual correction of the counter (±n). The automatic count is never rewritten. */
  adjust(delta: number) { this.manual = Math.max(-this.autoReps, this.manual + delta); }
  get visibleRatio() { return this.frames ? this.framesVisible / this.frames : 0; }
  get avgConfidence() { return this.confN ? this.confSum / this.confN : 0; }

  /** Joints used this frame: every side whose three joints are all trusted. Returns raw angle + mean visibility, or null. */
  private measure(lms: LM[] | null, aspect: number): { angle: number; conf: number } | null {
    if (!lms) return null;
    const angles: number[] = []; const confs: number[] = [];
    for (const s of [this.cfg.sides.l, this.cfg.sides.r]) {
      const [a, b, c] = s.map((i) => lms[i]);
      if (!a || !b || !c) continue;
      const v = Math.min(vis(a), vis(b), vis(c));
      if (v < this.cfg.minVis) continue;
      const raw = angleDeg(a, b, c, aspect);
      if (Number.isNaN(raw)) continue;
      const ang = this.cfg.invert ? 180 - raw : raw;
      angles.push(ang); confs.push((vis(a) + vis(b) + vis(c)) / 3);
    }
    if (!angles.length) return null;
    return { angle: angles.reduce((x, y) => x + y, 0) / angles.length, conf: confs.reduce((x, y) => x + y, 0) / confs.length };
  }

  private reset() { this.zone = 'top'; this.reachedBottom = false; this.minAngle = 999; this.confSum = 0; this.confN = 0; this.sm.reset(); }

  push(tMs: number, lms: LM[] | null, aspect = 1): Frame {
    const c = this.cfg; const events: RepEvent[] = [];
    this.frames++;
    const m = this.measure(lms, aspect);
    if (!m) {
      this.conf = 0;
      if (this.lostSince == null) this.lostSince = tMs;
      if (this.zone !== 'top' && tMs - this.lostSince > c.lostMs) { events.push({ type: 'abort', reason: 'oclusion' }); this.reset(); }
      return this.frame('sin-vista', null, null, events);
    }
    this.lostSince = null; this.framesVisible++; this.conf = m.conf;
    const a = this.sm.push(m.angle, tMs); this.lastAngle = a;
    if (this.zone === 'top') {
      if (a < c.top - c.startDelta) { this.zone = 'moving'; this.tStart = tMs; this.minAngle = a; this.reachedBottom = false; this.confSum = 0; this.confN = 0; }
    } else {
      this.minAngle = Math.min(this.minAngle, a); this.confSum += m.conf; this.confN++;
      if (tMs - this.tStart > c.maxRepMs) { events.push({ type: 'abort', reason: 'demasiado-lenta' }); this.reset(); }
      else if (this.zone === 'moving' && !this.reachedBottom && a <= c.bottom) { this.zone = 'bottom'; this.reachedBottom = true; }
      else if (this.zone === 'bottom' && a > c.bottom + c.hyst) { this.zone = 'moving'; }
      else if (this.zone === 'moving' && a >= c.top) {
        const dur = tMs - this.tStart;
        if (this.reachedBottom && dur >= c.minRepMs) {
          this.autoReps++;
          const rep: RepRecord = { n: this.autoReps, tMs, durationMs: Math.round(dur), minAngle: Math.round(this.minAngle), confidence: this.confN ? this.confSum / this.confN : m.conf };
          this.reps.push(rep); events.push({ type: 'rep', rep });
        } else if (!this.reachedBottom && this.minAngle <= c.partialAt && dur >= c.minRepMs * 0.6) {
          this.partials++;
          const p: PartialRecord = { tMs, durationMs: Math.round(dur), minAngle: Math.round(this.minAngle) };
          this.partialList.push(p); events.push({ type: 'partial', partial: p });
        } // anything else (too fast / tiny movement) is noise: ignored
        this.zone = 'top'; this.reachedBottom = false; this.minAngle = 999;
      }
    }
    const phase: Phase = this.zone === 'top' ? 'listo' : this.zone === 'bottom' ? 'abajo' : this.reachedBottom ? 'subiendo' : 'bajando';
    return this.frame(phase, a, m.angle, events);
  }

  private frame(phase: Phase, angle: number | null, raw: number | null, events: RepEvent[]): Frame {
    return { phase, angle, rawAngle: raw, confidence: this.conf, visible: phase !== 'sin-vista', reps: this.total, autoReps: this.autoReps, partials: this.partials, events };
  }
}

/** Framing check before starting: is one full side (all three joints) visible and inside the picture? */
export function framing(lms: LM[] | null, cfg: RepConfig): { ok: boolean; missing: string[] } {
  if (!lms) return { ok: false, missing: ['a ti (no se detecta a nadie)'] };
  let best: string[] | null = null;
  for (const s of [cfg.sides.l, cfg.sides.r]) {
    const miss: string[] = [];
    s.forEach((i, k) => { const p = lms[i]; if (!p || vis(p) < cfg.minVis || p.x < 0.02 || p.x > 0.98 || p.y < 0.02 || p.y > 0.98) miss.push(cfg.parts[k]); });
    if (!miss.length) return { ok: true, missing: [] };
    if (!best || miss.length < best.length) best = miss;
  }
  return { ok: false, missing: best ?? [] };
}
