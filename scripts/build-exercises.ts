/**
 * Builds the exercise media: maps each app exercise (SPEC §9.2) to its equivalent in free-exercise-db
 * (https://github.com/yuhonas/free-exercise-db, public domain / Unlicense), downloads ONLY the two frames
 * of the exercises we use into public/exercises/img/, and writes the mapping to src/data/exercise-media.json.
 *
 *   npm run exercises            (needs internet; re-run is idempotent)
 *
 * The Gym visual GIFs (hasaneyldrm/exercises-dataset) are NOT fetched here: their licence does not allow
 * redistribution and this app is published on a public site. See docs/ejercicios-media.md.
 */
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';

const RAW = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main';
/** app exercise id → free-exercise-db id (closest equivalent; notes where it is only approximate). */
export const MAP: Record<string, string> = {
  'sentadilla': 'Bodyweight_Squat', 'sentadilla-rapida': 'Bodyweight_Squat',
  'flexiones': 'Pushups', 'flexiones-rodillas': 'Pushups', // no kneeling variant in the dataset
  // no Jumping Jacks / High Knees / Burpee pictures in the dataset: nearest cardio moves
  'jumping-jacks': 'Star_Jump', 'rodillas-altas': 'Single_Leg_Butt_Kick', 'circulos-brazos': 'Arm_Circles',
  'puente-gluteo': 'Butt_Lift_Bridge', 'escaladores': 'Mountain_Climbers', 'sentadilla-salto': 'Freehand_Jump_Squat',
  'burpee-sin-salto': 'Knee_Tuck_Jump', 'press-banca-suelo': 'Dumbbell_Floor_Press', 'aperturas-suelo': 'Dumbbell_Flyes',
  'remo-mancuerna': 'One-Arm_Dumbbell_Row', 'remo-inclinado-dos-manos': 'Bent_Over_Two-Dumbbell_Row', 'remo-inclinado-barra': 'Bent_Over_Barbell_Row',
  'pullover-suelo': 'Bent-Arm_Dumbbell_Pullover', 'press-hombro-sentado': 'Seated_Dumbbell_Press', 'press-hombro-de-pie': 'Standing_Dumbbell_Press',
  'elevaciones-laterales': 'Side_Lateral_Raise', 'curl-biceps': 'Dumbbell_Bicep_Curl', 'curl-martillo': 'Hammer_Curls',
  'extension-triceps': 'Dumbbell_One-Arm_Triceps_Extension', 'sentadilla-goblet': 'Goblet_Squat', 'peso-muerto-rumano': 'Romanian_Deadlift',
  'puente-gluteo-mancuerna': 'Barbell_Glute_Bridge', 'hip-thrust': 'Barbell_Hip_Thrust', 'sentadilla-sumo': 'Plie_Dumbbell_Squat',
  'zancada-atras': 'Dumbbell_Rear_Lunge', 'patada-gluteo': 'Glute_Kickback', 'abduccion-lateral': 'Side_Leg_Raises',
  'bicicleta-abdominal': 'Air_Bike', 'plancha': 'Plank', 'dead-bug': 'Dead_Bug', 'gato-vaca': 'Cat_Stretch',
  'rotacion-toracica': 'Dancers_Stretch', 'apertura-cadera': 'Kneeling_Hip_Flexor', 'postura-nino': 'Childs_Pose',
  'estiramiento-isquios': 'Seated_Floor_Hamstring_Stretch', 'circulos-hombros': 'Shoulder_Circles', 'plancha-lateral': 'Plank',
};

const get = async (url: string) => { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`); return r; };

async function main() {
  const db: { id: string; name: string; images: string[] }[] = await (await get(`${RAW}/dist/exercises.json`)).json();
  const known = new Map(db.map((e) => [e.id, e]));
  mkdirSync('public/exercises/img', { recursive: true });
  mkdirSync('src/data', { recursive: true });
  const out: Record<string, { source: 'free-exercise-db'; fed: string; frames: [string, string]; gif: null }> = {};
  const missing: string[] = [];
  for (const [id, fed] of Object.entries(MAP)) {
    const rec = known.get(fed);
    if (!rec || rec.images.length < 2) { missing.push(`${id} → ${fed}`); continue; }
    const frames = [0, 1].map((n) => `exercises/img/${id}_${n}.jpg`) as [string, string];
    for (const [n, f] of frames.entries()) {
      if (existsSync(`public/${f}`)) continue;
      writeFileSync(`public/${f}`, Buffer.from(await (await get(`${RAW}/exercises/${rec.images[n].split('/').map(encodeURIComponent).join('/')}`)).arrayBuffer()));
    }
    out[id] = { source: 'free-exercise-db', fed, frames, gif: null };
  }
  writeFileSync('src/data/exercise-media.json', JSON.stringify(out, null, 1) + '\n');
  console.log(`${Object.keys(out).length} exercises mapped`);
  if (missing.length) { console.error('NOT FOUND in dataset:\n  ' + missing.join('\n  ')); process.exitCode = 1; }
}
void main();
