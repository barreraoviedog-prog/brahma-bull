// Crops the character sheets (frontal | lateral | trasera) into three transparent PNGs per profile.
// Usage: npm run avatars     in:  public/brand/avatar-{memo,jahziel}.png     out: public/brand/avatar-{perfil}-{frontal|lateral|trasera}.png
import sharp from 'sharp';
import { existsSync } from 'node:fs';
import { splitSheet } from '../src/avatars/split.ts';

const NAMES = ['frontal', 'lateral', 'trasera'] as const;
let failed = 0;
for (const who of ['memo', 'jahziel']) {
  const src = `public/brand/avatar-${who}.png`;
  if (!existsSync(src)) { console.log(`[FALTA] ${src}: sin hoja de personaje; la app usa una silueta genérica en el color del perfil`); failed++; continue; }
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const px = (x: number, y: number) => (y * w + x) * 4;
  const hasAlpha = (() => { for (let i = 3; i < data.length; i += 4) if (data[i] < 250) return true; return false; })();
  // Background: transparent pixels, or (opaque sheet) pixels close to the corner colour, flood-filled from the borders.
  const bg = new Uint8Array(w * h);
  if (hasAlpha) { for (let i = 0; i < w * h; i++) bg[i] = data[i * 4 + 3] < 16 ? 1 : 0; }
  else {
    const c = [data[0], data[1], data[2]]; const near = (i: number) => Math.abs(data[i] - c[0]) + Math.abs(data[i + 1] - c[1]) + Math.abs(data[i + 2] - c[2]) < 60;
    const stack: number[] = []; const push = (x: number, y: number) => { const k = y * w + x; if (!bg[k] && near(k * 4)) { bg[k] = 1; stack.push(k); } };
    for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); } for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
    while (stack.length) { const k = stack.pop()!; const x = k % w; const y = (k - x) / w; if (x > 0) push(x - 1, y); if (x < w - 1) push(x + 1, y); if (y > 0) push(x, y - 1); if (y < h - 1) push(x, y + 1); }
    for (let i = 0; i < w * h; i++) if (bg[i]) data[i * 4 + 3] = 0;
  }
  const occ = new Array(w).fill(0); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!bg[y * w + x]) occ[x]++;
  const bands = splitSheet(occ, 3);
  if (!bands) { console.log(`[ERROR] ${src}: no se encontraron 3 figuras separadas; revisa la hoja`); failed++; continue; }
  const full = sharp(data, { raw: { width: w, height: h, channels: 4 } });
  for (let i = 0; i < 3; i++) {
    const { x0, x1 } = bands[i]; let y0 = h, y1 = 0;
    for (let y = 0; y < h; y++) for (let x = x0; x < x1; x++) if (!bg[y * w + x]) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const pad = 6; const left = Math.max(0, x0 - pad); const top = Math.max(0, y0 - pad);
    const out = `public/brand/avatar-${who}-${NAMES[i]}.png`;
    await full.clone().extract({ left, top, width: Math.min(w - left, x1 - x0 + 2 * pad), height: Math.min(h - top, y1 - y0 + 1 + 2 * pad) }).png().toFile(out);
    console.log(`ok ${out}`);
  }
  void px;
}
process.exit(failed ? 1 : 0);
