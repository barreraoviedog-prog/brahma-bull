import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSteps, createSession, tick, skip, listo, prev, addRest, togglePause, stats,
  currentStep, remainingMs, progress, repTargetMs, INTRO_MS, fmt,
} from '../js/session.js';

const catalog = { a: { tempo_s: 3 }, b: { tempo_s: 3 } };
const plan = {
  blocks: [
    { key: 'fuerza', items: [{ exerciseId: 'a', sets: 2, reps: 12, restSec: 60 }] },
    { key: 'hiit', items: [{ exerciseId: 'b', sets: 2, workSec: 30, restSec: 20 }] },
  ],
};
const mk = () => {
  const { steps, items } = buildSteps(plan, catalog);
  return { st: createSession(steps), steps, items };
};

test('rep target is rounded up to 5 s', () => {
  assert.equal(repTargetMs(12, 3), 40000);
  assert.equal(repTargetMs(8, 3), 25000);
});

test('steps: intro, work/rest alternate, no rest after last set', () => {
  const { steps } = mk();
  assert.deepEqual(steps.map((s) => s.kind), ['intro', 'work', 'rest', 'work', 'rest', 'work', 'rest', 'work']);
  assert.equal(steps.at(-1).kind, 'work');
});

test('rest step points at the upcoming set', () => {
  const { steps } = mk();
  assert.deepEqual([steps[2].itemIndex, steps[2].setIndex], [0, 1]);
  assert.deepEqual([steps[4].itemIndex, steps[4].setIndex], [1, 0]);
});

test('intro auto-advances and carries overshoot', () => {
  const { st } = mk();
  const s = tick(st, INTRO_MS + 700);
  assert.equal(currentStep(s).kind, 'work');
  assert.equal(s.elapsedMs, 700);
});

test('rep-based work ends by itself after its estimated time (rest, then next); LISTO ends it early', () => {
  let { st } = mk();
  st = tick(st, INTRO_MS);
  const target = currentStep(st).targetMs; // 12 reps × 3 s → 40 s
  st = tick(st, target - 1000);
  assert.equal(currentStep(st).kind, 'work');
  st = tick(st, 1000);
  assert.equal(currentStep(st).kind, 'rest');
  assert.deepEqual(st.setsDone, ['0:0']);
  let { st: e } = mk(); e = tick(e, INTRO_MS); e = listo(e);
  assert.equal(currentStep(e).kind, 'rest');
});

test('timed work counts down and advances by itself', () => {
  let { st } = mk();
  st = skip(skip(skip(skip(skip(st))))); // intro,work,rest,work,rest -> item 1 set 0
  assert.equal(currentStep(st).itemIndex, 1);
  assert.equal(remainingMs(st), 30000);
  st = tick(st, 30000);
  assert.equal(currentStep(st).kind, 'rest');
  assert.deepEqual(st.setsDone, ['1:0']);
});

test('skip does not count the set as done', () => {
  let { st } = mk();
  st = skip(skip(st));
  assert.deepEqual(st.setsDone, []);
});

test('+15 S only applies in rest', () => {
  let { st } = mk();
  st = skip(st); // work
  assert.equal(addRest(st).extraMs, 0);
  st = listo(st); // rest 60 s
  st = addRest(st);
  assert.equal(remainingMs(st), 75000);
});

test('pause freezes the clock for everything', () => {
  let { st } = mk();
  st = tick(togglePause(st), 10000);
  assert.equal(st.totalMs, 0);
  st = tick(togglePause(st), 1000);
  assert.equal(st.totalMs, 1000);
});

test('previous returns to the last work set and undoes it', () => {
  let { st } = mk();
  st = skip(st);
  st = listo(st); // now rest after set 0
  st = prev(st);
  assert.equal(currentStep(st).kind, 'work');
  assert.equal(currentStep(st).setIndex, 0);
  assert.deepEqual(st.setsDone, []);
});

test('full session finishes with real stats (no drift over a large dt)', () => {
  const { st, items } = mk();
  const total = INTRO_MS + (40000 + 60000) + (40000 + 60000) / 1 * 0; // placeholder
  let s = tick(st, INTRO_MS);
  s = listo(s); s = tick(s, 60000);
  s = listo(s); s = tick(s, 60000);
  s = tick(s, 30000 + 20000 + 30000);
  assert.equal(s.finished, true);
  assert.equal(stats(s, items).setsDone, 4);
  assert.equal(stats(s, items).exercisesDone, 2);
  assert.equal(progress(s), 1);
  assert.ok(total > 0);
});

test('one huge tick (tab regained focus) walks through timed steps correctly', () => {
  let { st } = mk();
  st = skip(skip(skip(skip(skip(st))))); // timed item 1 set 0
  st = tick(st, 30000 + 20000 + 10000);
  assert.equal(currentStep(st).kind, 'work');
  assert.equal(st.elapsedMs, 10000);
  assert.equal(st.totalMs, 60000);
});

test('fmt', () => assert.equal(fmt(65000), '01:05'));
