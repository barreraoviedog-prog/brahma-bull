import type { LM } from './geometry';
import { IDX } from './geometry';

const BONES: Array<[number, number]> = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
/** Skeleton overlay. `mirror` flips x for a front camera. Colours come from CSS variables (theme). */
export function drawSkeleton(ctx: CanvasRenderingContext2D, lms: LM[] | null, w: number, h: number, minVis: number, mirror: boolean, colors: { bone: string; joint: string; warn: string }) {
  ctx.clearRect(0, 0, w, h); if (!lms) return;
  const X = (p: LM) => (mirror ? 1 - p.x : p.x) * w, Y = (p: LM) => p.y * h;
  ctx.lineWidth = Math.max(3, w / 160); ctx.lineCap = 'round';
  for (const [a, b] of BONES) { const p = lms[a], q = lms[b]; if (!p || !q) continue; const ok = (p.visibility ?? 0) >= minVis && (q.visibility ?? 0) >= minVis; ctx.strokeStyle = ok ? colors.bone : colors.warn; ctx.globalAlpha = ok ? 0.95 : 0.35; ctx.beginPath(); ctx.moveTo(X(p), Y(p)); ctx.lineTo(X(q), Y(q)); ctx.stroke(); }
  ctx.globalAlpha = 1;
  for (const i of Object.values(IDX).flat() as number[]) { const p = lms[i]; if (!p) continue; ctx.fillStyle = (p.visibility ?? 0) >= minVis ? colors.joint : colors.warn; ctx.beginPath(); ctx.arc(X(p), Y(p), Math.max(4, w / 110), 0, Math.PI * 2); ctx.fill(); }
}
