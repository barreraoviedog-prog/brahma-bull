/** Writes docs/ejercicios-animaciones.md: the 41 exercises (ES/EN, equipment, source, licence, frames, fps, status). `npm run media-report` */
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { ALL_EXERCISES } from '../src/engine/exercises.ts';
import { MIN_FRAMES } from '../src/data/media-rules.ts';

const EN: Record<string, string> = {
  'flexiones': 'Push-up', 'puente-gluteo': 'Bodyweight glute bridge', 'sentadilla-salto': 'Bodyweight jump squat', 'press-banca-suelo': 'Dumbbell floor press (video: bench)', 'aperturas-suelo': 'Dumbbell floor fly (video: bench)',
  'remo-mancuerna': 'One-arm dumbbell row', 'remo-inclinado-dos-manos': 'Bent-over two-dumbbell row', 'remo-inclinado-barra': 'Bent-over barbell row', 'pullover-suelo': 'Dumbbell pullover',
  'press-hombro-sentado': 'Seated dumbbell shoulder press', 'press-hombro-de-pie': 'Standing dumbbell shoulder press', 'elevaciones-laterales': 'Dumbbell lateral raise',
  'curl-biceps': 'Dumbbell biceps curl', 'curl-martillo': 'Dumbbell hammer curl', 'extension-triceps': 'Dumbbell triceps extension', 'sentadilla-goblet': 'Dumbbell goblet squat',
  'peso-muerto-rumano': 'Romanian deadlift', 'hip-thrust': 'Hip thrust (video: barbell)', 'zancada-atras': 'Dumbbell lunge (video: standing)', 'patada-gluteo': 'Glute kickback (quadruped)',
  'dead-bug': 'Dead bug', 'rotacion-toracica': 'Quadruped thoracic rotation', 'sentadilla-profunda': 'Deep squat prying', 'zancada-lateral-alcance': 'Alternating lateral lunge with overhead reach',
  'zancada-cruzada': 'Curtsy lunge', 'circulos-cadera': 'Fire hydrant circles', 'abdominales': 'Sit-up', 'elevacion-piernas-suelo': 'Lying floor leg raise', 'plancha-lateral-cadera': 'Side plank with hip dip',
  'superman': 'Superman', 'cruce-cadera-90-90': '90/90 hip crossover', 'balanceo-rana': 'Rocking frog stretch', 'caminata-cuna': 'Cradle walk to forward lunge', 'movilidad-cadera-rodillas': 'Kneeling posterior hip capsule mobilization',
};
const media = JSON.parse(readFileSync('src/data/exercise-media.json', 'utf8'));
const rows = ALL_EXERCISES.map((e) => {
  const m = media[e.id] ?? {}; const ok = !!(m.video || m.gif) && m.frameCount >= MIN_FRAMES;
  let fps = m.fps; if (ok && !fps) { const [n, d] = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate', '-of', 'csv=p=0', `public/${m.video}`]).toString().trim().split('/').map(Number); fps = Math.round(n / d * 10) / 10; }
  const eq = [...e.equipo, ...(e.requiereBanco ? ['banco'] : [])].join(', ') || 'peso corporal';
  return `| ${e.nombre} | ${EN[e.id] ?? '[FALTA]'} | ${eq} | ${ok ? `${m.source} (${m.license})` : '—'} | ${ok ? `${m.frameCount} @ ${fps} fps` : `${m.frameCount ?? 0} (solo imágenes fijas)`} | ${ok ? '✅ animado' : '❌ sin animación'} |`;
});
const done = rows.filter((r) => r.includes('✅')).length;
writeFileSync('docs/ejercicios-animaciones.md', `# Ejercicios y animaciones (${ALL_EXERCISES.length})\n\nGenerado con \`npm run media-report\`. Animados: **${done}/${ALL_EXERCISES.length}**. Mínimo exigido: ${MIN_FRAMES} cuadros reales (nunca interpolados ni con zoom).\n\n| Español | English | Equipamiento | Fuente (licencia) | Cuadros | Estado |\n|---|---|---|---|---|---|\n${rows.join('\n')}\n\n## Aproximaciones a revisar (misma familia, no idénticas)\n- Press de banca en el suelo / Aperturas en el suelo: el video es en banco, no en el suelo.\n- Zancadas: el video es de zancada de pie, no hacia atrás.\n- Hip thrust: el video usa barra; la app lo indica con mancuerna.\n- Peso muerto rumano, Press de hombro, Remo con barra: variantes de gimnasio muy cercanas.\n- Catálogo real: 40 ejercicios (plancha lateral no está en el catálogo).\n\n## Fuentes revisadas y descartadas\n- Alejor-Dev/ejercicios-dataset: «solo educativo, uso comercial prohibido»; medios de ExerciseDB/terceros, sin licencia de redistribución.\n- Naillel/dataset-ejercicios: medios © Gym visual (180×180, sin licencia).\n- omercotkd/exercises-gifs: «no soy dueño del contenido»; sin derechos.\n`);
console.log(`${done}/${ALL_EXERCISES.length} animados`);
