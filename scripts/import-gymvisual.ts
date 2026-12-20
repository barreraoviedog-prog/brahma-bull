/**
 * Imports Gym visual GIFs that YOU have licensed (never fetched from public mirrors).
 *   node --experimental-strip-types scripts/import-gymvisual.ts <folder-with-gifs> --licence "<licence / order number>"
 * scripts/gymvisual-map.json maps app exercise id → file name inside the folder (e.g. {"escaladores": "0630-mountain-climber.gif"}).
 * Per GIF: counts real frames with sharp, requires ≥ 12 (dynamic exercises), copies it untouched to public/exercises/gv/{id}.gif and records
 * `gif`, `frameCount`, `fps`, `source`, `licenceRef` in src/data/exercise-media.json. Commit/publish ONLY after Gym visual confirms in writing
 * that your licence allows web distribution at that size (docs/gymvisual-licencia.md).
 */
import { readFileSync, writeFileSync, copyFileSync, mkdirSync, existsSync } from 'node:fs';
import sharp from 'sharp';

const MIN_GIF_FRAMES = 12;
const [dir, flag, licence] = process.argv.slice(2);
if (!dir || flag !== '--licence' || !licence) { console.error('uso: <carpeta> --licence "<nº de licencia o pedido>"  (sin licencia no se importa nada)'); process.exit(1); }
const map: Record<string, string> = JSON.parse(readFileSync('scripts/gymvisual-map.json', 'utf8'));
const media = JSON.parse(readFileSync('src/data/exercise-media.json', 'utf8'));
mkdirSync('public/exercises/gv', { recursive: true });
let bad = 0;
for (const [id, file] of Object.entries(map)) {
  const src = `${dir}/${file}`;
  if (!existsSync(src)) { console.error(`[FALTA] ${id}: ${src}`); bad++; continue; }
  const m = await sharp(src, { animated: true }).metadata();
  const frames = m.pages ?? 1; const delays = (m.delay ?? []).filter((d) => d > 0);
  if (frames < MIN_GIF_FRAMES) { console.error(`${id}: solo ${frames} cuadros (< ${MIN_GIF_FRAMES}); no se importa`); bad++; continue; }
  copyFileSync(src, `public/exercises/gv/${id}.gif`);
  const fps = delays.length ? Math.round((1000 / (delays.reduce((a, b) => a + b, 0) / delays.length)) * 10) / 10 : null;
  media[id] = { ...(media[id] ?? {}), gif: `exercises/gv/${id}.gif`, frameCount: frames, fps, source: 'Gym visual', author: 'Gym visual', license: 'Licencia propia', licenceRef: licence, size: `${m.width}x${m.height}` };
  console.log(`${id}: ${frames} cuadros @ ${fps} fps, ${m.width}×${m.height}`);
}
writeFileSync('src/data/exercise-media.json', JSON.stringify(media, null, 1) + '\n');
process.exit(bad ? 1 : 0);
