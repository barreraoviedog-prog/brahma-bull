import { LM, type Landmark, type Mask } from './metrics';
import type { View } from './quality';

/** Pure geometry for the Resultado photo: where each zone sits on the person, heat colours and posture angles measured from landmarks. */
export interface Raw { landmarks: Landmark[]; mask: Mask }
export type Zone = 'abdomen' | 'cintura' | 'pecho' | 'espalda' | 'brazos' | 'gluteos' | 'piernas';
export interface Blob { zone: Zone; x: number; y: number; rx: number; ry: number }
export type Severity = 'leve' | 'moderada' | 'marcada';
export type Hallazgo = 'hombros_desnivelados' | 'pelvis_desnivelada' | 'cabeza_adelantada' | 'hombros_redondeados' | 'hiperlordosis_lumbar' | 'rodillas_hacia_adentro';
export interface Finding { hallazgo: Hallazgo; severidad: Severity; grados?: number }

/** Which photo shows which zone. "cintura" is visible from every side. */
export const ZONE_VIEWS: Record<Zone, View[]> = {
  pecho: ['front'], abdomen: ['front', 'side'], cintura: ['front', 'side', 'back'], espalda: ['back'],
  gluteos: ['back', 'side'], brazos: ['front', 'side', 'back'], piernas: ['front', 'side', 'back'],
};

/** red = high (≥ 66), orange = medium (33–65), nothing below: the layer only marks where to work. */
export function heatColor(level: number): { rgb: [number, number, number]; alpha: number } | null {
  if (!(level >= 33)) return null;
  const a = 0.5 + 0.35 * Math.min(1, level / 100);
  return level >= 66 ? { rgb: [225, 6, 0], alpha: a } : { rgb: [255, 140, 0], alpha: a };
}

const px = (l: Landmark, m: Mask) => ({ x: l.x * m.w, y: l.y * m.h });
const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** Horizontal extent of the mask run that contains (or is nearest to) cx on row y. */
export function runAt(m: Mask, y: number, cx: number): { x0: number; x1: number } | null {
  const row = Math.round(y); if (row < 0 || row >= m.h) return null;
  const o = row * m.w; let best: { x0: number; x1: number } | null = null; let bestD = Infinity;
  for (let x = 0; x < m.w;) {
    if (!m.data[o + x]) { x++; continue; }
    const x0 = x; while (x < m.w && m.data[o + x]) x++;
    const x1 = x - 1; const d = cx < x0 ? x0 - cx : cx > x1 ? cx - x1 : 0;
    if (d < bestD) { bestD = d; best = { x0, x1 }; }
  }
  return best;
}

/** Heat blobs for one photo. Torso zones follow the mask's width at their height; limbs follow the joints. Empty if the pose is unusable. */
export function zoneBlobs(raw: Raw, view: View): Blob[] {
  const { landmarks: lm, mask: m } = raw;
  if (lm.length < 29) return [];
  const sh = mid(px(lm[LM.lShoulder], m), px(lm[LM.rShoulder], m)); const hip = mid(px(lm[LM.lHip], m), px(lm[LM.rHip], m));
  const T = hip.y - sh.y; if (!(T > 0)) return [];
  const cx = (sh.x + hip.x) / 2; const out: Blob[] = [];
  const torso = (zone: Zone, fy: number, fh: number) => {
    const y = sh.y + fy * T; const r = runAt(m, y, cx); if (!r) return;
    out.push({ zone, x: (r.x0 + r.x1) / 2, y, rx: Math.max(8, (r.x1 - r.x0) * 0.55), ry: Math.max(8, fh * T) });
  };
  const has = (z: Zone) => ZONE_VIEWS[z].includes(view);
  if (has('pecho')) torso('pecho', 0.2, 0.2);
  if (has('espalda')) torso('espalda', 0.3, 0.3);
  if (has('cintura')) torso('cintura', 0.58, 0.14);
  if (has('abdomen')) torso('abdomen', 0.72, 0.2);
  if (has('gluteos')) torso('gluteos', 1.02, 0.17);
  const limb = (zone: Zone, a: number, b: number, t: number, r: number) => {
    const pa = px(lm[a], m); const pb = px(lm[b], m);
    out.push({ zone, x: pa.x + (pb.x - pa.x) * t, y: pa.y + (pb.y - pa.y) * t, rx: r * T, ry: r * T });
  };
  if (has('brazos')) { limb('brazos', 11, 13, 0.55, 0.16); limb('brazos', 12, 14, 0.55, 0.16); }
  if (has('piernas')) { limb('piernas', 23, 25, 0.5, 0.2); limb('piernas', 24, 26, 0.5, 0.2); limb('piernas', 25, 27, 0.4, 0.17); limb('piernas', 26, 28, 0.4, 0.17); }
  return out;
}

/* ---------------- posture, measured from landmarks (estimates, not a diagnosis) ---------------- */
const sev = (v: number, leve: number, mod: number, marc: number): Severity | null => (v < leve ? null : v < mod ? 'leve' : v < marc ? 'moderada' : 'marcada');
const r1 = (n: number) => Math.round(n * 10) / 10;
const visible = (l: Landmark | undefined) => !!l && (l.visibility ?? 1) >= 0.5;

/** Angle (degrees) of the line a→b away from horizontal, in pixel space. */
export function tiltDeg(a: Landmark, b: Landmark, w: number, h: number): number {
  const dx = (b.x - a.x) * w; const dy = (b.y - a.y) * h;
  const d = Math.abs((Math.atan2(dy, dx) * 180) / Math.PI);
  return d > 90 ? 180 - d : d;
}

export function frontPosture(raw: Raw): Finding[] {
  const lm = raw.landmarks; const { w, h } = raw.mask; const out: Finding[] = [];
  if (lm.length < 29) return out;
  if (visible(lm[LM.lShoulder]) && visible(lm[LM.rShoulder])) {
    const g = tiltDeg(lm[LM.lShoulder], lm[LM.rShoulder], w, h); const s = sev(g, 2, 4, 7);
    if (s) out.push({ hallazgo: 'hombros_desnivelados', severidad: s, grados: r1(g) });
  }
  if (visible(lm[LM.lHip]) && visible(lm[LM.rHip])) {
    const g = tiltDeg(lm[LM.lHip], lm[LM.rHip], w, h); const s = sev(g, 2, 4, 7);
    if (s) out.push({ hallazgo: 'pelvis_desnivelada', severidad: s, grados: r1(g) });
  }
  // Knees collapsing toward the midline: knee offset from the hip→ankle line, as a fraction of hip width.
  const hipW = Math.abs(lm[LM.lHip].x - lm[LM.rHip].x) * w; const midX = (lm[LM.lHip].x + lm[LM.rHip].x) / 2;
  if (hipW > 0) {
    let worst = 0;
    for (const [hp, kn, an] of [[LM.lHip, LM.lKnee, LM.lAnkle], [LM.rHip, LM.rKnee, LM.rAnkle]] as const) {
      if (!visible(lm[kn]) || !visible(lm[an])) continue;
      const H = lm[hp]; const K = lm[kn]; const A = lm[an]; const dy = A.y - H.y; if (dy <= 0) continue;
      const xLine = H.x + ((A.x - H.x) * (K.y - H.y)) / dy; const toMid = Math.sign(midX - H.x) || 1;
      worst = Math.max(worst, ((K.x - xLine) * toMid * w) / hipW);
    }
    const s = sev(worst, 0.08, 0.15, 0.25); if (s) out.push({ hallazgo: 'rodillas_hacia_adentro', severidad: s });
  }
  return out;
}

export function sidePosture(raw: Raw): Finding[] {
  const lm = raw.landmarks; const { w, h } = raw.mask; const out: Finding[] = [];
  if (lm.length < 29) return out;
  const shoulderMid = (lm[LM.lShoulder].x + lm[LM.rShoulder].x) / 2;
  const dir = Math.sign(lm[LM.nose].x - shoulderMid) || 1; // +1: looking to the right of the image
  const ear = (lm[7].visibility ?? 0) >= (lm[8].visibility ?? 0) ? lm[7] : lm[8];
  const useLeft = ear === lm[7]; const S = lm[useLeft ? LM.lShoulder : LM.rShoulder]; const Hp = lm[useLeft ? LM.lHip : LM.rHip];
  if (visible(ear) && visible(S)) {
    const dy = (S.y - ear.y) * h; const fwd = (ear.x - S.x) * w * dir;
    if (dy > 0 && fwd > 0) { const g = (Math.atan2(fwd, dy) * 180) / Math.PI; const s = sev(g, 12, 20, 30); if (s) out.push({ hallazgo: 'cabeza_adelantada', severidad: s, grados: r1(g) }); }
  }
  if (visible(S) && visible(Hp)) {
    const T = (Hp.y - S.y) * h; const fwd = ((S.x - Hp.x) * w * dir) / T;
    if (T > 0 && fwd > 0) { const s = sev(fwd, 0.06, 0.12, 0.2); if (s) out.push({ hallazgo: 'hombros_redondeados', severidad: s }); }
  }
  return out;
}

/** Local findings for all photos; a finding seen in both front and back keeps the worse severity. */
export function measurePosture(p: { front?: Raw | null; side?: Raw | null; back?: Raw | null }): Finding[] {
  const rank = { leve: 1, moderada: 2, marcada: 3 } as const; const by = new Map<Hallazgo, Finding>();
  for (const f of [...(p.front ? frontPosture(p.front) : []), ...(p.back ? frontPosture(p.back) : []), ...(p.side ? sidePosture(p.side) : [])]) {
    const cur = by.get(f.hallazgo); if (!cur || rank[f.severidad] > rank[cur.severidad]) by.set(f.hallazgo, f);
  }
  return [...by.values()];
}

/** Guide lines (normalized 0..1 pairs) for the yellow overlay of one finding on one photo. */
export function guideLines(f: Finding, raw: Raw): [number, number, number, number][] {
  const lm = raw.landmarks; if (lm.length < 29) return [];
  const L = (a: number, b: number): [number, number, number, number] => [lm[a].x, lm[a].y, lm[b].x, lm[b].y];
  const ext = (a: number, b: number): [number, number, number, number] => { const dx = lm[b].x - lm[a].x; const dy = lm[b].y - lm[a].y; return [lm[a].x - dx * 0.5, lm[a].y - dy * 0.5, lm[b].x + dx * 0.5, lm[b].y + dy * 0.5]; };
  switch (f.hallazgo) {
    case 'hombros_desnivelados': return [ext(LM.lShoulder, LM.rShoulder)];
    case 'pelvis_desnivelada': return [ext(LM.lHip, LM.rHip)];
    case 'rodillas_hacia_adentro': return [L(LM.lHip, LM.lAnkle), L(LM.rHip, LM.rAnkle)];
    case 'cabeza_adelantada': { const e = (lm[7].visibility ?? 0) >= (lm[8].visibility ?? 0) ? 7 : 8; const s = e === 7 ? LM.lShoulder : LM.rShoulder; return [[lm[s].x, lm[s].y - 0.25, lm[s].x, lm[s].y + 0.05], L(e, s)]; }
    case 'hombros_redondeados': { const s = (lm[7].visibility ?? 0) >= (lm[8].visibility ?? 0) ? LM.lShoulder : LM.rShoulder; const hp = s === LM.lShoulder ? LM.lHip : LM.rHip; return [[lm[hp].x, lm[hp].y + 0.05, lm[hp].x, lm[s].y - 0.1], L(hp, s)]; }
    default: return []; // hiperlordosis_lumbar comes from the AI only (not measurable with 33 landmarks): no line
  }
}

/* ---------------- ranking and variation ---------------- */
export interface ZoneRow { zona: string; nivel: number; vsPrev: number | null; vsBase: number | null }
/** Zones sorted by level, with the change in points against the previous analysis and against the first one (baseline). */
export function zoneRanking(cur: { zona: string; nivel_relativo?: number }[], prev: { zona: string; nivel_relativo?: number }[] | null, base: { zona: string; nivel_relativo?: number }[] | null): ZoneRow[] {
  const at = (l: typeof cur | null, z: string) => l?.find((x) => x.zona === z)?.nivel_relativo ?? null;
  return cur.filter((z) => z.nivel_relativo != null).map((z) => {
    const n = z.nivel_relativo as number; const p = at(prev, z.zona); const b = at(base, z.zona);
    return { zona: z.zona, nivel: n, vsPrev: p == null ? null : n - p, vsBase: b == null ? null : n - b };
  }).sort((a, b) => b.nivel - a.nivel);
}
