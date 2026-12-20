// For every exercise video: a poster thumbnail (lazy <img> in lists) and an animated-WebP fallback (used when the TV's
// <video> does not start within 3 s). Both come from the already-licensed video, same licence. Run: npm run extras
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const JSON_PATH = 'src/data/exercise-media.json';
const media = JSON.parse(readFileSync(JSON_PATH, 'utf8'));
mkdirSync('public/exercises/webp', { recursive: true }); mkdirSync('public/exercises/thumb', { recursive: true });
const FPS = 8;
let n = 0;
for (const [id, m] of Object.entries(media)) {
  if (!m.video) continue;
  const src = `public/${m.video}`; const webp = `public/exercises/webp/${id}.webp`; const thumb = `public/exercises/thumb/${id}.jpg`;
  if (!existsSync(thumb)) execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-ss', '1', '-i', src, '-frames:v', '1', '-vf', 'scale=320:-2', '-q:v', '4', thumb]);
  if (!existsSync(webp)) execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', src, '-an', '-vf', `fps=${FPS},scale=320:-2`, '-c:v', 'libwebp', '-q:v', '30', '-compression_level', '5', '-loop', '0', webp]);
  m.thumb = `exercises/thumb/${id}.jpg`; m.webp = `exercises/webp/${id}.webp`;
  m.webpFrames = Math.round((m.frameCount / (m.fps || 24)) * FPS);
  m.gender = 'male'; // checked by eye on every video (2026-12): all demonstrators in namnq / wger-Goulart are male
  n++;
}
writeFileSync(JSON_PATH, JSON.stringify(media, null, 1) + '\n');
console.log(`extras: ${n} thumbnails + animated WebP`);
