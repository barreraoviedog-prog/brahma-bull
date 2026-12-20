// Synthetic evaluation of the rep counter (NOT real video). Prints a table + writes docs/v2/vision-eval.json.
// Only runs with `npm run vision-eval` (VISION_EVAL=1); it is skipped in the normal test run.
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { RepCounter } from './counter';
import { VISION_EXERCISES } from './exercises';
import { makeSequence, type SynthSpec } from './synth';
import type { RepConfig } from './exercises';

const scenarios: Array<[string, Partial<SynthSpec>]> = [
  ['limpia', {}], ['ruido 3°', { noiseDeg: 3 }], ['ruido 6°', { noiseDeg: 6 }], ['detector pierde 10 % de cuadros', { dropout: 0.1 }],
  ['vibración en umbrales ±5°', { jitterAtThreshold: 5, noiseDeg: 2 }], ['rápido (1,2 s)', { tempoMs: 1200 }], ['lento (5 s)', { tempoMs: 5000 }],
  ['con 3 parciales', { partials: 3 }], ['oclusión 300 ms', { occlude: { atRep: 4, ms: 300 } }], ['10 fps', { fps: 10, noiseDeg: 2 }], ['30 fps', { fps: 30, noiseDeg: 2 }],
];
(process.env.VISION_EVAL ? it : it.skip)('evaluación sintética (npm run vision-eval)', () => {
const rows: any[] = []; const SEEDS = 20, REPS = 10;
for (const cfg of Object.values(VISION_EXERCISES) as RepConfig[]) for (const [name, over] of scenarios) {
  let exp = 0, got = 0, missed = 0, extra = 0, exact = 0, partialsExp = 0, partialsGot = 0, partialsAsFull = 0, us: number[] = [];
  for (let seed = 1; seed <= SEEDS; seed++) {
    const seq = makeSequence(cfg, { reps: REPS, seed, ...over }); const c = new RepCounter(cfg);
    const t0 = performance.now(); for (const f of seq.frames) c.push(f.t, f.lms, 4 / 3); us.push(((performance.now() - t0) / seq.frames.length) * 1000);
    exp += seq.expectedReps; got += c.autoReps; partialsExp += seq.expectedPartials; partialsGot += c.partials;
    const d = c.autoReps - seq.expectedReps; if (d < 0) missed += -d; if (d > 0) extra += d; if (d === 0) exact++;
    if (over.partials && c.autoReps > seq.expectedReps) partialsAsFull += c.autoReps - seq.expectedReps;
  }
  rows.push({ exercise: cfg.id, scenario: name, series: SEEDS, expected: exp, counted: got, missed, falsePositives: extra, exactSeries: exact, partialsExpected: partialsExp, partialsDetected: partialsGot, partialsCountedAsFull: partialsAsFull, usPerFrame: Number((us.reduce((a, b) => a + b, 0) / us.length).toFixed(2)) });
}
console.log('ejercicio'.padEnd(11), 'escenario'.padEnd(34), 'esperadas contadas perdidas falsas series-exactas parciales µs/cuadro');
for (const r of rows) console.log(r.exercise.padEnd(11), r.scenario.padEnd(34), String(r.expected).padStart(8), String(r.counted).padStart(8), String(r.missed).padStart(8), String(r.falsePositives).padStart(6), `${r.exactSeries}/${r.series}`.padStart(13), `${r.partialsDetected}/${r.partialsExpected}`.padStart(9), String(r.usPerFrame).padStart(10));
writeFileSync('docs/v2/vision-eval.json', JSON.stringify({ note: 'SINTÉTICO: secuencias generadas, no video real', seeds: SEEDS, repsPerSeries: REPS, rows }, null, 1));
}, 120000);
