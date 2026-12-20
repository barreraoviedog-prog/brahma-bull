/**
 * Animated exercise media from wger.de (videos, CC-BY-SA 4.0, author shown in Ajustes › Créditos).
 * For each app exercise with an equivalent wger video: downloads it, cuts the first 8 s, scales to 640 px wide,
 * drops audio (H.264, ~300 KB) into public/exercises/vid/, counts the real frames with ffprobe and records
 * `video`, `frameCount`, `author`, `license` in src/data/exercise-media.json.
 * Then prints the "ejercicios sin animación" report (frameCount < 6 or no video).
 *
 *   npm run wger        (needs internet + ffmpeg; idempotent)
 */
import { mkdirSync, writeFileSync, readFileSync, existsSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { MIN_FRAMES } from '../src/data/media-rules.ts';

/** app exercise id → wger exercise id (same movement, same equipment; "approx" notes in docs/ejercicios-media.md). */
export const WGER: Record<string, number> = {
  'press-banca-suelo': 75, 'aperturas-suelo': 238, 'remo-mancuerna': 81, 'remo-inclinado-dos-manos': 2669, 'remo-inclinado-barra': 83,
  'press-hombro-sentado': 567, 'press-hombro-de-pie': 567, 'elevaciones-laterales': 348, 'curl-biceps': 92, 'curl-martillo': 272,
  'extension-triceps': 211, 'peso-muerto-rumano': 507, 'hip-thrust': 294, 'zancada-atras': 205, 'pullover-suelo': 161,
};
const API = 'https://wger.de/api/v2';
const J = async (u: string) => { const r = await fetch(u); if (!r.ok) throw new Error(`${r.status} ${u}`); return r.json(); };

async function main() {
  const media = JSON.parse(readFileSync('src/data/exercise-media.json', 'utf8'));
  mkdirSync('public/exercises/vid', { recursive: true });
  const need = new Set(Object.values(WGER)); const vids = new Map<number, any>();
  for (const id of need) {
    const d = await J(`${API}/video/?exercise=${id}&limit=50`);
    const best = [...d.results].sort((a: any, b: any) => Number(b.is_main) - Number(a.is_main) || a.size - b.size)[0];
    if (best) vids.set(id, best);
  }
  for (const [app, wid] of Object.entries(WGER)) {
    const v = vids.get(wid); if (!v) { console.error(`sin video wger para ${app} (${wid})`); continue; }
    const out = `public/exercises/vid/${app}.mp4`; const tmp = `/tmp/wger-${v.id}.mp4`;
    if (!existsSync(out)) {
      if (!existsSync(tmp)) writeFileSync(tmp, Buffer.from(await (await fetch(v.video)).arrayBuffer()));
      execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', tmp, '-t', '8', '-an', '-vf', 'scale=640:-2', '-c:v', 'libx264', '-crf', '28', '-preset', 'slow', '-movflags', '+faststart', '-pix_fmt', 'yuv420p', out]);
    }
    const frameCount = Number(execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', out]).toString().trim());
    media[app] = { ...(media[app] ?? {}), video: `exercises/vid/${app}.mp4`, frameCount, source: 'wger', wgerExercise: wid, author: v.license_author || 'wger.de', license: 'CC-BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/', videoUrl: v.video };
    console.log(`${app}: ${frameCount} frames, ${(statSync(out).size / 1024).toFixed(0)} KB`);
  }
  for (const m of Object.values<any>(media)) if (m.frameCount == null) m.frameCount = m.frames?.length ?? 0; // free-exercise-db stills: 2 → below the minimum
  writeFileSync('src/data/exercise-media.json', JSON.stringify(media, null, 1) + '\n');
  const sin = Object.entries(media).filter(([, m]: any) => !(m.video && m.frameCount >= MIN_FRAMES)).map(([k]) => k);
  console.log(`\nEjercicios sin animación (<${MIN_FRAMES} cuadros): ${sin.length}\n  ${sin.join('\n  ')}`);
}
void main();
