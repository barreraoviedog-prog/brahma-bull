/** Pure body-proportion math (SPEC §7.2–7.3). Everything is a fraction of body height, so camera distance does not matter. */
export interface Mask { w: number; h: number; data: Uint8Array } // 1 = person, row-major
export interface Landmark { x: number; y: number; visibility?: number } // normalized 0..1
export const LM = { nose: 0, lShoulder: 11, rShoulder: 12, lHip: 23, rHip: 24, lKnee: 25, rKnee: 26, lAnkle: 27, rAnkle: 28, lHeel: 29, rHeel: 30 } as const;

export interface FrontMetrics { shoulders: number; chest: number; waist: number; hip: number; thigh: number }
export interface SideMetrics { abdomen: number; glute: number }
export interface Indices {
  hombroCintura: number | null; cinturaCadera: number | null; cinturaRelativa: number | null;
  profAbdominal: number | null; perfilGluteo: number | null; cinturaEstatura: number | null;
}

const avgY = (lm: Landmark[], a: number, b: number, h: number) => ((lm[a].y + lm[b].y) / 2) * h;
const avgX = (lm: Landmark[], ids: number[], w: number) => (ids.reduce((s, i) => s + lm[i].x, 0) / ids.length) * w;

function topRow(m: Mask): number {
  for (let y = 0; y < m.h; y++) { const o = y * m.w; for (let x = 0; x < m.w; x++) if (m.data[o + x]) return y; }
  return -1;
}
/** Body height in px: top of the mask to the mean heel. 0 if there is no person. */
export function bodyHeightPx(m: Mask, lm: Landmark[]): number {
  const top = topRow(m); if (top < 0) return 0;
  return Math.max(0, Math.round(avgY(lm, LM.lHeel, LM.rHeel, m.h)) - top);
}
/** Width of the continuous run of the row that holds x=cx (or the nearest one). Detached arms are separate runs, so they do not count. */
export function rowWidth(m: Mask, y: number, cx: number): number {
  const row = Math.round(y); if (row < 0 || row >= m.h) return 0;
  const o = row * m.w; let best = 0; let bestDist = Infinity;
  for (let x = 0; x < m.w;) {
    if (!m.data[o + x]) { x++; continue; }
    const x0 = x; while (x < m.w && m.data[o + x]) x++;
    const x1 = x - 1; const d = cx < x0 ? x0 - cx : cx > x1 ? cx - x1 : 0;
    if (d < bestDist) { bestDist = d; best = x1 - x0 + 1; }
  }
  return best;
}
const bandMin = (m: Mask, a: number, b: number, cx: number) => { let r = Infinity; for (let y = Math.round(a); y <= Math.round(b); y++) { const w = rowWidth(m, y, cx); if (w > 0) r = Math.min(r, w); } return r === Infinity ? 0 : r; };
const bandMax = (m: Mask, a: number, b: number, cx: number) => { let r = 0; for (let y = Math.round(a); y <= Math.round(b); y++) r = Math.max(r, rowWidth(m, y, cx)); return r; };

function geometry(m: Mask, lm: Landmark[]) {
  const height = bodyHeightPx(m, lm); if (height <= 0) return null;
  const sY = avgY(lm, LM.lShoulder, LM.rShoulder, m.h); const hY = avgY(lm, LM.lHip, LM.rHip, m.h); const kY = avgY(lm, LM.lKnee, LM.rKnee, m.h);
  const T = hY - sY; if (!(T > 0)) return null;
  const cx = avgX(lm, [LM.lShoulder, LM.rShoulder, LM.lHip, LM.rHip], m.w);
  return { height, sY, hY, kY, T, cx, waistBand: [sY + 0.4 * T, sY + 0.75 * T] as const, hipBand: [hY - 0.08 * height, hY + 0.08 * height] as const };
}

/** Front or back view widths. Null when the silhouette is unusable (never guessed). */
export function frontMetrics(m: Mask, lm: Landmark[]): FrontMetrics | null {
  const g = geometry(m, lm); if (!g) return null;
  const px = {
    shoulders: rowWidth(m, g.sY, g.cx), chest: rowWidth(m, g.sY + 0.25 * g.T, g.cx), waist: bandMin(m, ...g.waistBand, g.cx),
    hip: bandMax(m, ...g.hipBand, g.cx), thigh: rowWidth(m, g.hY + 0.2 * (g.kY - g.hY), g.cx), // ruling: "20 % bajo la cadera" = 20 % of the hip→knee span
  };
  if (Object.values(px).some((v) => v <= 0)) return null;
  return { shoulders: px.shoulders / g.height, chest: px.chest / g.height, waist: px.waist / g.height, hip: px.hip / g.height, thigh: px.thigh / g.height };
}
/** Side view depths: belly = max depth around the waist band, glute = max depth around the hip line. */
export function sideMetrics(m: Mask, lm: Landmark[]): SideMetrics | null {
  const g = geometry(m, lm); if (!g) return null;
  const abdomen = bandMax(m, ...g.waistBand, g.cx); const glute = bandMax(m, ...g.hipBand, g.cx);
  if (abdomen <= 0 || glute <= 0) return null;
  return { abdomen: abdomen / g.height, glute: glute / g.height };
}

export function indices(f: FrontMetrics | null, s: SideMetrics | null, waistCm?: number, heightCm?: number): Indices {
  return {
    hombroCintura: f ? f.shoulders / f.waist : null,
    cinturaCadera: f ? f.waist / f.hip : null,
    cinturaRelativa: f ? f.waist : null,
    profAbdominal: s ? s.abdomen : null,
    perfilGluteo: s ? s.glute - s.abdomen : null,
    cinturaEstatura: waistCm && heightCm ? waistCm / heightCm : null,
  };
}
/** % change of `cur` against `ref`; null when either is missing or the reference is 0. */
export function variation(cur: number | null, ref: number | null): number | null {
  if (cur == null || ref == null || ref === 0) return null;
  return ((cur - ref) / Math.abs(ref)) * 100;
}
