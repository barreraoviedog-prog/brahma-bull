/**
 * Imports the FEMALE-character clips of RepDB that YOU have licensed (nothing is downloaded from anywhere).
 *   node --experimental-strip-types scripts/import-repdb.ts <folder> --licence "<licence / order number>"
 * scripts/repdb-map.json maps app exercise id → file name in the folder, e.g. {"curl-biceps": "female/curl-db.mp4"}.
 * Per clip (mp4/webm): ≥ 6 real frames required; copies it to public/exercises/vid-f/{id}.mp4, makes the thumbnail and the
 * animated-WebP fallback with ffmpeg, and stores them as `female` in src/data/exercise-media.json (JAHZIEL uses it first).
 * Publish only if the licence allows web redistribution. Then `npm run female-report` to refresh the missing list.
 */
import { readFileSync, writeFileSync, copyFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const MIN_FRAMES = 6;
const [dir, flag, licence] = process.argv.slice(2);
if (!dir || flag !== '--licence' || !licence) { console.error('uso: <carpeta> --licence "<nº de licencia o pedido>"  (sin licencia no se importa nada)'); process.exit(1); }
const map: Record<string, string> = JSON.parse(readFileSync('scripts/repdb-map.json', 'utf8'));
const media = JSON.parse(readFileSync('src/data/exercise-media.json', 'utf8'));
for (const d of ['vid-f', 'thumb-f', 'webp-f']) mkdirSync(`public/exercises/${d}`, { recursive: true });
let bad = 0;
for (const [id, file] of Object.entries(map)) {
  const src = `${dir}/${file}`;
  if (!media[id]) { console.error(`${id}: no está en el catálogo`); bad++; continue; }
  if (!existsSync(src)) { console.error(`[FALTA] ${id}: ${src}`); bad++; continue; }
  const probe = execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames,r_frame_rate', '-of', 'csv=p=0', src]).toString().trim().split(',');
  const [n, d] = probe[0].split('/').map(Number); const fps = n / (d || 1); const frames = Number(probe[1]);
  if (!(frames >= MIN_FRAMES)) { console.error(`${id}: solo ${frames} cuadros (< ${MIN_FRAMES})`); bad++; continue; }
  const out = `public/exercises/vid-f/${id}.mp4`;
  if (/\.mp4$/i.test(src)) copyFileSync(src, out); else execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', src, '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', out]);
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-ss', '1', '-i', out, '-frames:v', '1', '-vf', 'scale=320:-2', '-q:v', '4', `public/exercises/thumb-f/${id}.jpg`]);
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', out, '-an', '-vf', 'fps=8,scale=320:-2', '-c:v', 'libwebp', '-q:v', '30', '-loop', '0', `public/exercises/webp-f/${id}.webp`]);
  media[id].female = { video: `exercises/vid-f/${id}.mp4`, thumb: `exercises/thumb-f/${id}.jpg`, webp: `exercises/webp-f/${id}.webp`, frameCount: frames, webpFrames: Math.round((frames / fps) * 8), fps, gender: 'female', source: 'RepDB', licenceRef: licence };
  console.log(`${id}: ok (${frames} cuadros)`);
}
writeFileSync('src/data/exercise-media.json', JSON.stringify(media, null, 1) + '\n');
process.exit(bad ? 1 : 0);
