import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPairs, buildPairSteps, createPair, tick, listo, skip, prev, addRest, togglePause, stats, cur,
  remainingMs, laneReady, pumpReps, PAIR_CAP_MS,
} from '../js/pair.js';
import { INTRO_MS } from '../js/session.js';

const catalog = {
  a: { tempo_s: 3 }, b: { tempo_s: 3 }, c: { tempo_s: 3 }, 'abdominales': { tempo_s: 2 },
  big: { tempo_s: 3, parejaOk: false, variantePareja: 'small' }, small: { tempo_s: 3 },
};
const it = (exerciseId, sets, reps, restSec = 60, extra = {}) => ({ exerciseId, sets, reps, restSec, ...extra });
const hiit = (exerciseId, sets) => ({ exerciseId, sets, workSec: 30, restSec: 20 });
const plan = (warm, str, hi) => ({ blocks: [
  { key: 'calentamiento', label: 'CALENTAMIENTO', items: warm },
  { key: 'fuerza', label: 'FUERZA', items: str },
  { key: 'hiit', label: 'FINAL HIIT', items: hi },
] });

const A = plan([it('a', 2, 12, 15), it('b', 2, 8, 15)], [it('a', 4, 12), it('b', 3, 10, 90), it('c', 3, 12)], [hiit('a', 2)]);
const B = plan([it('a', 2, 12, 15)], [it('c', 3, 12), it('b', 3, 10)], [hiit('a', 2)]);

test('warmup/HIIT are shared; strength pairs by index; the shorter plan gets a core filler', () => {
  const pairs = buildPairs(A, B, catalog);
  assert.deepEqual(pairs.filter((p) => p.block === 'calentamiento').map((p) => p.a.exerciseId), ['a', 'b']);
  assert.ok(pairs.filter((p) => p.together).every((p) => p.a.exerciseId === p.b.exerciseId));
  const str = pairs.filter((p) => p.block === 'fuerza');
  assert.equal(str.length, 3);
  assert.equal(str[2].b.filler, true);
  assert.equal(str[2].b.exerciseId, 'abdominales');
  assert.equal(str[2].b.sets, str[2].a.sets);
});

test('different set counts: the larger wins, the other does a pump set with -30 % reps', () => {
  const pairs = buildPairs(A, B, catalog);
  const p = pairs.find((x) => x.block === 'fuerza' && x.a.exerciseId === 'a'); // A 4 sets vs B 3 sets
  assert.equal(p.sets, 4);
  const steps = buildPairSteps(pairs, catalog).filter((s) => s.kind === 'work' && s.pair === pairs.indexOf(p));
  assert.equal(steps.length, 4);
  assert.equal(steps[3].lanes[0].pump, false);
  assert.equal(steps[3].lanes[1].pump, true);
  assert.equal(steps[3].lanes[1].reps, pumpReps(12));
  assert.equal(pumpReps(12), 8);
});

test('shared rest is the longest of the two paired exercises', () => {
  const pairs = buildPairs(A, B, catalog);
  const steps = buildPairSteps(pairs, catalog);
  const i = pairs.findIndex((p) => p.block === 'fuerza' && p.a.exerciseId === 'b'); // A rest 90, B rest 60
  const w = steps.findIndex((s) => s.kind === 'work' && s.pair === i && s.set === 0);
  assert.equal(steps[w + 1].durationMs, 90000);
});

test('exercises that do not fit the couple space use their couple variant', () => {
  const pairs = buildPairs(plan([], [it('big', 2, 10)], []), plan([], [it('a', 2, 10)], []), catalog);
  assert.equal(pairs[0].a.exerciseId, 'small');
  assert.equal(pairs[0].a.swappedFrom, 'big');
  assert.equal(pairs[0].b.exerciseId, 'a');
});

test('a profile on a rest day: that lane trains core filler, nothing breaks', () => {
  const pairs = buildPairs(A, null, catalog);
  assert.ok(pairs.filter((p) => p.block === 'fuerza').every((p) => p.b.filler));
});

const mk = () => {
  const pairs = buildPairs(A, B, catalog);
  return { pairs, st: createPair(buildPairSteps(pairs, catalog)) };
};

test('together blocks auto-advance on one shared countdown (no LISTO)', () => {
  let { st } = mk();
  st = tick(st, INTRO_MS);
  assert.equal(cur(st).kind, 'work');
  assert.equal(cur(st).together, true);
  assert.ok(remainingMs(st) > 0);
  st = listo(st, 0);
  assert.equal(st.ready[0], false); // LISTO is ignored on timed windows
});

function toStrength(st) {
  let s = st;
  while (!(cur(s).kind === 'work' && !cur(s).together)) s = skip(s);
  return s;
}

test('rep-based: rest starts only when BOTH press LISTO', () => {
  let { st } = mk();
  st = toStrength(st);
  assert.equal(remainingMs(st), null);
  st = listo(st, 0);
  assert.equal(cur(st).kind, 'work');
  assert.equal(laneReady(st, 0), true);
  assert.equal(laneReady(st, 1), false);
  st = listo(st, 1);
  assert.equal(cur(st).kind, 'rest');
  assert.deepEqual([st.done[0].length, st.done[1].length], [1, 1]);
});

test('rep-based: the shared rest starts by itself after the estimated time, even if nobody pressed LISTO', () => {
  let { st } = mk();
  st = toStrength(st);
  const t = cur(st).targetMs;
  assert.ok(t <= PAIR_CAP_MS);
  st = tick(st, t - 1);
  assert.equal(cur(st).kind, 'work');
  st = tick(st, 1);
  assert.equal(cur(st).kind, 'rest');
});

test('pause stops the clock for both; skip/prev move both lanes together', () => {
  let { st } = mk();
  st = toStrength(st);
  st = tick(togglePause(st), 20000);
  assert.equal(st.totalMs, 0);
  st = togglePause(st);
  st = listo(listo(st, 0), 1); // -> rest
  st = prev(st);
  assert.equal(cur(st).kind, 'work');
  assert.deepEqual(st.done, [[], []]);
});

test('+15 S only in rest', () => {
  let { st } = mk();
  st = toStrength(st);
  assert.equal(addRest(st).extraMs, 0);
  st = listo(listo(st, 0), 1);
  const before = remainingMs(st);
  assert.equal(remainingMs(addRest(st)), before + 15000);
});

test('each person ends with their own log (one lane skipped to the cap, other pressed LISTO)', () => {
  const { pairs, st: s0 } = mk();
  let st = s0;
  for (let i = 0; i < 2000 && !st.finished; i++) {
    st = cur(st).kind === 'work' && cur(st).durationMs == null ? listo(listo(st, 0), 1) : tick(st, 5000);
  }
  assert.equal(st.finished, true);
  const [m, j] = stats(st, pairs);
  assert.equal(m.exercisesDone, pairs.length);
  assert.equal(j.exercisesDone, pairs.length);
  const total = buildPairSteps(pairs, catalog).filter((s) => s.kind === 'work').length;
  assert.equal(m.setsDone, total);
  assert.equal(j.setsDone, total);
});
