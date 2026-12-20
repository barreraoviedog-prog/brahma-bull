/**
 * Animated exercise videos from namnq/workout-free-videos (CC0 1.0, declared in its LICENSE; the README states the footage is the author's own work).
 * Pinned to a commit so the files never change under us. Each mp4 is verified against the SHA-256 in the dataset, kept
 * untouched (1280×720 H.264 seamless loop), its real frame count/fps measured with ffprobe and recorded in src/data/exercise-media.json.
 *   NODE_USE_ENV_PROXY=1 npm run namnq
 */
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

const SHA = '723c84faac2cb6e09c3d3efda4e2b64753c3bd29';
const RAW = `https://raw.githubusercontent.com/namnq/workout-free-videos/${SHA}`;
/** app exercise id → namnq slug (same movement and equipment; nothing is substituted by "same muscle"). */
export const NAMNQ: Record<string, string> = {
  'flexiones': 'push-up', 'puente-gluteo': 'bodyweight-glute-bridge', 'sentadilla-salto': 'bodyweight-jump-squat',
  'sentadilla-goblet': 'dumbbell-goblet-squat', 'patada-gluteo': 'glute-kick-back', 'dead-bug': 'dead-bug', 'rotacion-toracica': 'quadruped-extension-rotation',
  'sentadilla-profunda': 'deep-squat-prying', 'zancada-lateral-alcance': 'alternating-lateral-lunge-with-overhead-reach', 'zancada-cruzada': 'curtsy-lunge', 'circulos-cadera': 'fire-hydrant-circles',
  'abdominales': 'sit-up', 'elevacion-piernas-suelo': 'lying-floor-leg-raise', 'plancha-lateral-cadera': 'side-plank-with-hip-dip', 'superman': 'superman', 'cruce-cadera-90-90': '90-90-hip-crossover',
  'fondos-banco': 'tricep-bench-dip', 'balanceo-rana': 'rocking-frog-stretch', 'caminata-cuna': 'cradle-walk-to-forward-lunge', 'movilidad-cadera-rodillas': 'kneeling-posterior-hip-capsule-mobilization',
};
async function main() {
  const db: any[] = await (await fetch(`${RAW}/data/exercises.json`)).json();
  const media = JSON.parse(readFileSync('src/data/exercise-media.json', 'utf8'));
  mkdirSync('public/exercises/vid', { recursive: true });
  for (const [app, slug] of Object.entries(NAMNQ)) {
    const rec = db.find((e) => e.slug === slug); if (!rec) { console.error(`no existe ${slug}`); process.exitCode = 1; continue; }
    const out = `public/exercises/vid/${app}.mp4`;
    if (!existsSync(out)) {
      const buf = Buffer.from(await (await fetch(`${RAW}/${rec.video.path}`)).arrayBuffer());
      if (createHash('sha256').update(buf).digest('hex') !== rec.video.sha256) throw new Error(`SHA-256 distinto: ${slug}`);
      writeFileSync(out, buf);
    }
    const probe = (e: string) => execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', `stream=${e}`, '-of', 'csv=p=0', out]).toString().trim();
    const frameCount = Number(probe('nb_read_frames')); const [n, d] = probe('r_frame_rate').split('/').map(Number);
    media[app] = { ...(media[app] ?? {}), video: `exercises/vid/${app}.mp4`, frameCount, fps: Math.round((n / d) * 10) / 10, source: 'namnq/workout-free-videos', sourceSlug: slug, author: 'namnq', license: 'CC0 1.0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/', videoUrl: `${RAW}/${rec.video.path}` };
    console.log(`${app} ← ${slug}: ${frameCount} cuadros @ ${media[app].fps} fps`);
  }
  writeFileSync('src/data/exercise-media.json', JSON.stringify(media, null, 1) + '\n');
}
void main();
