/** MediaPipe Pose landmark indices (33-point model). */
export const IDX = {
  nose: 0, lShoulder: 11, rShoulder: 12, lElbow: 13, rElbow: 14, lWrist: 15, rWrist: 16,
  lHip: 23, rHip: 24, lKnee: 25, rKnee: 26, lAnkle: 27, rAnkle: 28,
} as const;

export interface LM { x: number; y: number; z?: number; visibility?: number }

/** Angle at `b` (degrees, 0–180) between segments b→a and b→c. x is scaled by `aspect` (width/height) so angles are not distorted by the frame shape. */
export function angleDeg(a: LM, b: LM, c: LM, aspect = 1): number {
  const v1x = (a.x - b.x) * aspect, v1y = a.y - b.y, v2x = (c.x - b.x) * aspect, v2y = c.y - b.y;
  const n = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
  if (n < 1e-9) return NaN;
  const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / n));
  return (Math.acos(cos) * 180) / Math.PI;
}
export const vis = (p: LM | undefined) => p?.visibility ?? 0;
