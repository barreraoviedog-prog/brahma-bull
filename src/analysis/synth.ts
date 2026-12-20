import type { Landmark, Mask } from './metrics';

/** Test helper: a body silhouette from a width-per-row function. Rows are 0..h-1, the body is centered on cx. */
export function synthMask(w: number, h: number, top: number, bottom: number, widthAt: (y: number) => number, cx = w / 2): Mask {
  const data = new Uint8Array(w * h);
  for (let y = top; y <= bottom; y++) {
    const half = widthAt(y) / 2;
    for (let x = Math.ceil(cx - half); x <= Math.floor(cx + half); x++) if (x >= 0 && x < w) data[y * w + x] = 1;
  }
  return { w, h, data };
}

/** 33 MediaPipe-style landmarks (normalized), only the ones the engine reads are meaningful. */
export function synthLandmarks(w: number, h: number, p: { shoulderY: number; hipY: number; kneeY: number; ankleY: number; heelY: number; noseY: number; cx?: number; vis?: number }): Landmark[] {
  const cx = (p.cx ?? w / 2) / w; const v = p.vis ?? 0.99;
  const lm: Landmark[] = Array.from({ length: 33 }, () => ({ x: cx, y: 0.5, visibility: v }));
  const set = (i: number, y: number, dx = 0) => { lm[i] = { x: cx + dx, y: y / h, visibility: v }; };
  set(0, p.noseY); set(11, p.shoulderY, -0.1); set(12, p.shoulderY, 0.1); set(23, p.hipY, -0.05); set(24, p.hipY, 0.05);
  set(25, p.kneeY, -0.05); set(26, p.kneeY, 0.05); set(27, p.ankleY, -0.05); set(28, p.ankleY, 0.05); set(29, p.heelY, -0.05); set(30, p.heelY, 0.05);
  return lm;
}
