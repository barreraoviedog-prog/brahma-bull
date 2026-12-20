import type { LM } from './geometry';
import type { RepConfig } from './exercises';

/** Deterministic PRNG so synthetic sequences (and the numbers reported from them) are reproducible. */
export function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }; }
const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());

/** 33 landmarks where, on both sides, the joint triple of `cfg` forms exactly `angle` degrees. */
export function frameFor(cfg: RepConfig, angle: number, visibility = 0.95): LM[] {
  const lms: LM[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: visibility }));
  const th = ((cfg.invert ? 180 - angle : angle) * Math.PI) / 180;
  for (const [off, s] of [[-0.15, cfg.sides.l], [0.15, cfg.sides.r]] as const) {
    const [a, b, c] = s;
    lms[b] = { x: 0.5 + off, y: 0.55, visibility };
    lms[a] = { x: 0.5 + off, y: 0.55 - 0.2, visibility };
    lms[c] = { x: 0.5 + off + 0.2 * Math.sin(th), y: 0.55 - 0.2 * Math.cos(th), visibility };
  }
  return lms;
}

export interface SynthSpec {
  /** full repetitions */ reps: number;
  /** shallow repetitions (never reach `bottom`) */ partials?: number;
  /** per-repetition time */ tempoMs?: number;
  fps?: number;
  /** gaussian noise on the angle (deg) */ noiseDeg?: number;
  /** probability that a frame's joint visibility drops to 0.2 (random detector dropouts) */ dropout?: number;
  /** hide the joints for `ms` in the middle of repetition number `atRep` (1-based) */ occlude?: { atRep: number; ms: number };
  /** wobble of `amp` degrees at 6 Hz when the angle is within 6° of a threshold (the classic double-count trap) */ jitterAtThreshold?: number;
  /** extra idle seconds with the person standing still (noise only) */ idleMs?: number;
  seed?: number;
}
export interface Seq { frames: { t: number; lms: LM[] | null }[]; expectedReps: number; expectedPartials: number }

/** A labelled synthetic recording of landmarks. The labels (expectedReps/Partials) come from how it was generated. */
export function makeSequence(cfg: RepConfig, s: SynthSpec): Seq {
  const fps = s.fps ?? 15, dt = 1000 / fps, tempo = s.tempoMs ?? 2600, r = rng(s.seed ?? 1);
  const high = Math.min(178, cfg.top + 15);
  const kinds: ('full' | 'partial')[] = [];
  const total = s.reps + (s.partials ?? 0);
  const pIdx = new Set<number>(); for (let k = 0; k < (s.partials ?? 0); k++) pIdx.add(Math.floor(((k + 0.5) * total) / (s.partials ?? 1)));
  for (let i = 0; i < total; i++) kinds.push(pIdx.has(i) ? 'partial' : 'full');
  const angles: { a: number; repIndex: number }[] = [];
  const idle = Math.round((s.idleMs ?? 600) / dt);
  for (let i = 0; i < idle; i++) angles.push({ a: high, repIndex: 0 });
  let fullNo = 0;
  kinds.forEach((k) => {
    const low = k === 'full' ? cfg.bottom - 12 : cfg.bottom + 0.75 * (cfg.partialAt - cfg.bottom); // partial: stops between bottom and partialAt, clearly short of bottom
    if (k === 'full') fullNo++;
    const n = Math.round(tempo / dt);
    for (let f = 0; f < n; f++) { const ph = (1 - Math.cos((2 * Math.PI * f) / n)) / 2; angles.push({ a: high - (high - low) * ph, repIndex: k === 'full' ? fullNo : -1 }); }
    for (let f = 0; f < Math.round(500 / dt); f++) angles.push({ a: high, repIndex: 0 });
  });
  const frames: Seq['frames'] = [];
  angles.forEach((p, i) => {
    const t = Math.round(i * dt);
    let a = p.a + gauss(r) * (s.noiseDeg ?? 0);
    if (s.jitterAtThreshold) for (const th of [cfg.bottom, cfg.bottom + cfg.hyst, cfg.top, cfg.top - cfg.startDelta]) if (Math.abs(a - th) < 6) a += s.jitterAtThreshold * Math.sin((2 * Math.PI * 6 * t) / 1000);
    let lms: LM[] | null = frameFor(cfg, Math.max(5, Math.min(179, a)), 0.95);
    if (s.dropout && r() < s.dropout) lms = frameFor(cfg, Math.max(5, Math.min(179, a + 30 * (r() - 0.5))), 0.2);
    if (s.occlude && p.repIndex === s.occlude.atRep) {
      const mid = angles.findIndex((q) => q.repIndex === s.occlude!.atRep) + Math.round(tempo / dt / 2);
      if (Math.abs(i - mid) * dt < s.occlude.ms / 2) lms = null;
    }
    frames.push({ t, lms });
  });
  return { frames, expectedReps: s.reps, expectedPartials: s.partials ?? 0 };
}
