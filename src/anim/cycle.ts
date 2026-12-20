/** Pure maths of <ExerciseAnimator/>: which of the 3 frames is visible at a given phase of the cycle (SPEC §9.3). */
export const REDUCED_FRAME = 2; // "Reducir movimiento": a single still frame (the 3rd) with arrows

export interface Pose { weights: [number, number, number]; opacity: [number, number, number]; pos: number; y: number; scale: number }

const ease = (t: number) => t * t * (3 - 2 * t); // smoothstep: lingers at both ends, accelerates in between

/** phase ∈ ℝ (wrapped to [0,1)): 0 → frame 1, 0.25 → frame 2, 0.5 → frame 3, 0.75 → frame 2. */
export function pose(phase: number): Pose {
  const p = Number.isFinite(phase) ? ((phase % 1) + 1) % 1 : 0;
  const tri = 1 - Math.abs(2 * p - 1); // 0→1→0
  const pos = 2 * ease(tri);            // continuous frame index 0..2
  const w = [0, 1, 2].map((i) => Math.max(0, 1 - Math.abs(pos - i))) as [number, number, number];
  const k = pos / 2;                    // 0..1 effort
  // Stacked layers (frame 1 always opaque underneath) so a crossfade never lets the white card show through.
  const opacity: [number, number, number] = [1, Math.min(1, pos), Math.max(0, pos - 1)];
  return { weights: w, opacity, pos, y: -10 * k + 0, scale: 1 + 0.03 * k };
}

/** Flipbook of N ≥ 2 real frames (own avatar drawings): ping-pong 1→N→1 once per cycle. */
export function seqIndex(phase: number, n: number): number {
  if (!(n >= 2)) return 0;
  const p = Number.isFinite(phase) ? ((phase % 1) + 1) % 1 : 0;
  return Math.min(n - 1, Math.round((1 - Math.abs(2 * p - 1)) * (n - 1)));
}
