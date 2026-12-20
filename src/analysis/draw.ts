import { guideLines, heatColor, zoneBlobs, type Finding, type Raw } from './overlay';
import type { View } from './quality';

export interface DrawOpts {
  view: View;
  /** AI zone levels. Without them (no session / AI failed) only the MediaPipe layer is drawn: silhouette, joints and posture lines. */
  zones?: { zona: string; nivel_relativo?: number }[];
  findings: Finding[];
}

const maskCanvas = (raw: Raw): HTMLCanvasElement => {
  const { w, h, data } = raw.mask; const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d')!; const id = ctx.createImageData(w, h);
  for (let i = 0; i < data.length; i++) if (data[i]) { id.data[i * 4 + 3] = 255; id.data[i * 4] = 255; id.data[i * 4 + 1] = 255; id.data[i * 4 + 2] = 255; }
  ctx.putImageData(id, 0, 0); return c;
};

/** Draws the real photo, the heat layer (red = high, orange = medium) clipped to the person's segmentation mask, and the yellow posture lines. */
export function drawResult(canvas: HTMLCanvasElement, photo: CanvasImageSource & { width: number; height: number }, raw: Raw, o: DrawOpts): void {
  const w = canvas.width = raw.mask.w; const h = canvas.height = raw.mask.h; const ctx = canvas.getContext('2d')!;
  ctx.drawImage(photo, 0, 0, w, h);
  const mc = maskCanvas(raw); const heat = document.createElement('canvas'); heat.width = w; heat.height = h; const hc = heat.getContext('2d')!;
  if (o.zones?.some((z) => z.nivel_relativo != null)) {
    for (const b of zoneBlobs(raw, o.view)) {
      const lvl = o.zones.find((z) => z.zona === b.zone)?.nivel_relativo; const col = lvl == null ? null : heatColor(lvl); if (!col) continue;
      const r = Math.max(b.rx, b.ry); const g = hc.createRadialGradient(b.x, b.y, 0, b.x, b.y, r);
      const [R, G, B] = col.rgb; g.addColorStop(0, `rgba(${R},${G},${B},${col.alpha})`); g.addColorStop(0.6, `rgba(${R},${G},${B},${col.alpha * 0.6})`); g.addColorStop(1, `rgba(${R},${G},${B},0)`);
      hc.save(); hc.translate(b.x, b.y); hc.scale(b.rx / r, b.ry / r); hc.translate(-b.x, -b.y); hc.fillStyle = g; hc.fillRect(b.x - r, b.y - r, r * 2, r * 2); hc.restore();
    }
  } else { hc.fillStyle = 'rgba(120,200,255,.28)'; hc.fillRect(0, 0, w, h); } // MediaPipe-only: neutral silhouette tint
  hc.globalCompositeOperation = 'destination-in'; hc.drawImage(mc, 0, 0);
  ctx.drawImage(heat, 0, 0);
  // posture lines (yellow) with the angle next to them
  const lw = Math.max(3, w / 220); ctx.lineWidth = lw; ctx.strokeStyle = '#FFD400'; ctx.fillStyle = '#FFD400'; ctx.lineCap = 'round'; ctx.font = `700 ${Math.round(w / 22)}px Barlow, sans-serif`;
  for (const f of o.findings) {
    const ls = guideLines(f, raw);
    for (const [x1, y1, x2, y2] of ls) { ctx.beginPath(); ctx.moveTo(x1 * w, y1 * h); ctx.lineTo(x2 * w, y2 * h); ctx.stroke(); }
    if (ls[0] && f.grados != null) { ctx.save(); ctx.shadowColor = '#000'; ctx.shadowBlur = 6; ctx.fillText(`${String(f.grados).replace('.', ',')}°`, Math.min(ls[0][2], 0.9) * w + 8, ls[0][3] * h); ctx.restore(); }
  }
  if (!o.zones?.length) { ctx.fillStyle = '#fff'; for (const l of raw.landmarks.slice(11, 29)) { if ((l.visibility ?? 1) < 0.5) continue; ctx.beginPath(); ctx.arc(l.x * w, l.y * h, lw * 1.1, 0, 7); ctx.fill(); } }
}
