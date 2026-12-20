/**
 * docs/jahziel-femenino.md: which exercises in JAHZIEL's routines have a female version (media.female or her own
 * frames in public/exercises/jahziel/{id}_1…N, N ≥ 6) and which do not, with 6 reference poses per missing exercise
 * (frames of the existing male clip, one repetition) in docs/poses/{id}_1…6.jpg so the missing frames can be drawn.
 * `npm run female-report`
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { generateProgram, defaultProfile, gentleMobility } from '../src/engine/generate';
import { EXERCISES } from '../src/engine/exercises';
import { clipFor } from '../src/data/media-select';
import { CUES } from '../src/data/cues';
import { buildFemaleFrames } from '../src/anim/manifest.mjs';

const eq = { dumbbells: [4, 6, 8, 10].map((kg) => ({ kg, pairs: 1, adjustable: false })), barbell: null, mat: true, bench: true, chair: true, space: [3, 1.5] as [number, number] };
const used = new Map<string, Set<string>>(); // id → levels using it
for (const level of ['principiante', 'intermedio', 'avanzado'] as const) {
  const prof = { ...defaultProfile('jahziel'), equipment: eq, level, onboardedAt: '2026-12-21' };
  const days = [...generateProgram(prof, '2026-12-21').weeks.flatMap((w) => Object.values(w.days)), gentleMobility(prof)];
  for (const d of days) for (const b of d.blocks) for (const it of b.items) (used.get(it.exerciseId) ?? used.set(it.exerciseId, new Set()).get(it.exerciseId)!).add(level);
}
const dir = 'public/exercises/jahziel';
const own = buildFemaleFrames(existsSync(dir) ? readdirSync(dir) : []);
const media = JSON.parse(readFileSync('src/data/exercise-media.json', 'utf8'));
mkdirSync('docs/poses', { recursive: true });
const have: string[] = []; const miss: string[] = [];
for (const id of [...used.keys()].sort()) {
  const e = EXERCISES[id as keyof typeof EXERCISES] as { nombre: string }; const pk = clipFor(id, 'jahziel');
  if (own[id] || pk?.variant === 'female') { have.push(`| ${e.nombre} | \`${id}\` | ${own[id] ? `cuadros propios (${own[id].length})` : 'video femenino'} |`); continue; }
  const dur = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', `public/${media[id].video}`]).toString());
  for (let n = 1; n <= 6; n++) execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-ss', String(((n - 1) / 6) * dur), '-i', `public/${media[id].video}`, '-frames:v', '1', '-vf', 'scale=480:-2', '-q:v', '5', `docs/poses/${id}_${n}.jpg`]);
  const cues = (CUES[id] ?? []).map((c) => `<li>${c}</li>`).join('');
  miss.push(`### ${e.nombre} — \`${id}\`\nNiveles que lo usan: ${[...used.get(id)!].join(', ')}. Hoy se muestra el video masculino (${media[id].source}).\n\nArchivos a crear: \`public/exercises/jahziel/${id}_1.png\` … \`${id}_6.png\` (6 posiciones de una repetición, en orden):\n\n| 1 | 2 | 3 | 4 | 5 | 6 |\n|---|---|---|---|---|---|\n| ${[1, 2, 3, 4, 5, 6].map((n) => `![](poses/${id}_${n}.jpg)`).join(' | ')} |\n${cues ? `\nClaves de técnica: <ul>${cues}</ul>\n` : ''}`);
}
writeFileSync('docs/jahziel-femenino.md', `# Ejercicios de JAHZIEL con versión femenina\n\nGenerado con \`npm run female-report\`. Con versión femenina: **${have.length}/${used.size}**. Sin ella: **${miss.length}** (se usa el video masculino mientras tanto).\n\nFuentes revisadas: los 34 videos que usa hoy la app (namnq/workout-free-videos y wger, autor Goulart) muestran modelo masculino (revisados a ojo; ver \`gender\` en exercise-media.json). De los 178 videos de wger, 176 son del mismo autor y no se revisaron uno a uno. ExerciseDB no es accesible desde este entorno (host bloqueado). Si compras RepDB: \`npm run repdb\`.\n\nOrden de prioridad al elegir medios para JAHZIEL: 1) cuadros propios \`public/exercises/jahziel/{id}_1…N.png\` (N ≥ 6) · 2) \`female\` en exercise-media.json · 3) versión masculina (queda en este reporte).\n\n## Con versión femenina\n${have.length ? `| Ejercicio | id | Fuente |\n|---|---|---|\n${have.join('\n')}` : '_Ninguno todavía._'}\n\n## Faltan (${miss.length}) — 6 posiciones a dibujar\nLas 6 imágenes de cada tabla son cuadros equidistantes de una repetición del video masculino: sirven de referencia de pose y encuadre.\n\n${miss.join('\n')}\n`);
console.log(`con versión femenina: ${have.length}/${used.size}; faltan ${miss.length}`);
