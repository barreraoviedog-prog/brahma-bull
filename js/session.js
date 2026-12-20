// Session state machine — pure functions, no DOM. SPEC §11.
// intro -> (work <-> rest)* -> finished, pause allowed in any state.

export const INTRO_MS = 5000;
export const ADD_REST_MS = 15000;

/** Estimated work time (ms) for a rep-based set: reps * tempo, rounded up to 5 s. */
export function repTargetMs(reps, tempoS) {
  return Math.ceil((reps * tempoS) / 5) * 5 * 1000;
}

/** Flatten a plan into the ordered list of items (exercises) it contains. */
export function flattenItems(plan) {
  const items = [];
  plan.blocks.forEach((b) => b.items.forEach((it) => items.push({ ...it, block: b.key })));
  return items;
}

/**
 * Build the step list: intro, then for every set a work step followed by a rest step
 * (no rest after the very last set). A rest step points at the *upcoming* work (itemIndex/setIndex)
 * so the screen can show "PREPÁRATE".
 */
export function buildSteps(plan, catalog) {
  const items = flattenItems(plan);
  const steps = [{ kind: 'intro', durationMs: INTRO_MS, itemIndex: 0, setIndex: 0 }];
  const seq = [];
  items.forEach((it, i) => {
    for (let s = 0; s < it.sets; s++) seq.push({ i, s });
  });
  seq.forEach(({ i, s }, n) => {
    const it = items[i];
    const ex = catalog[it.exerciseId];
    const timed = it.workSec != null;
    steps.push({
      kind: 'work',
      itemIndex: i,
      setIndex: s,
      durationMs: timed ? it.workSec * 1000 : null, // null = count-up until LISTO
      targetMs: timed ? it.workSec * 1000 : repTargetMs(it.reps, ex?.tempo_s ?? 3),
    });
    const next = seq[n + 1];
    if (next) {
      steps.push({
        kind: 'rest',
        itemIndex: next.i,
        setIndex: next.s,
        durationMs: (it.restSec ?? 60) * 1000,
      });
    }
  });
  return { steps, items };
}

export function createSession(steps) {
  if (!steps || !steps.some((x) => x.kind === 'work')) throw new Error('Sesión sin ejercicios: no se puede iniciar');
  return {
    steps,
    index: 0,
    elapsedMs: 0, // inside current step
    extraMs: 0, // time added with +15 S (rest only)
    totalMs: 0, // real training clock
    paused: false,
    finished: false,
    setsDone: [], // keys "i:s"
  };
}

export const currentStep = (st) => st.steps[st.index];
const keyOf = (step) => `${step.itemIndex}:${step.setIndex}`;
export const stepLimit = (st) => {
  const s = currentStep(st);
  return s.durationMs == null ? null : s.durationMs + st.extraMs;
};
export const remainingMs = (st) => {
  const lim = stepLimit(st);
  return lim == null ? null : Math.max(0, lim - st.elapsedMs);
};

function moveTo(st, index, extra = {}) {
  if (index >= st.steps.length) return { ...st, ...extra, index: st.steps.length - 1, finished: true, elapsedMs: 0, extraMs: 0 };
  return { ...st, ...extra, index, elapsedMs: 0, extraMs: 0 };
}

function leave(st, how, overshoot = 0) {
  const step = currentStep(st);
  let setsDone = st.setsDone;
  if (step.kind === 'work' && (how === 'auto' || how === 'listo') && !setsDone.includes(keyOf(step))) {
    setsDone = [...setsDone, keyOf(step)];
  }
  const next = moveTo(st, st.index + 1, { setsDone });
  return next.finished ? next : { ...next, elapsedMs: overshoot };
}

/** Advance the clock by dt ms. Carries leftover time across steps (tab regained focus). */
export function tick(st, dtMs) {
  if (st.paused || st.finished || dtMs <= 0) return st;
  let s = { ...st, elapsedMs: st.elapsedMs + dtMs, totalMs: st.totalMs + dtMs };
  for (let guard = 0; guard < 500 && !s.finished; guard++) {
    // rep-based sets also end by themselves after their estimated time (rest follows, then the next exercise); LISTO just ends them early
    const cs = currentStep(s);
    const lim = stepLimit(s) ?? (cs.kind === 'work' ? cs.targetMs : null);
    if (lim == null || s.elapsedMs < lim) break;
    s = leave(s, 'auto', s.elapsedMs - lim);
  }
  return s;
}

export const skip = (st) => (st.finished ? st : leave(st, 'skip'));

/** LISTO: finishes a rep-based work set. */
export function listo(st) {
  const step = currentStep(st);
  if (st.finished || step.kind !== 'work' || step.durationMs != null) return st;
  return leave(st, 'listo');
}

/** ANTERIOR: go back to the previous work set (it will be redone). */
export function prev(st) {
  if (st.finished) return st;
  let j = st.index - 1;
  while (j > 0 && st.steps[j].kind !== 'work') j--;
  if (j < 0) j = 0;
  const target = st.steps[j];
  const setsDone = target.kind === 'work' ? st.setsDone.filter((k) => k !== keyOf(target)) : st.setsDone;
  return moveTo(st, j, { setsDone });
}

export function addRest(st) {
  const step = currentStep(st);
  if (st.finished || step.kind !== 'rest') return st;
  return { ...st, extraMs: st.extraMs + ADD_REST_MS };
}

export const togglePause = (st) => (st.finished ? st : { ...st, paused: !st.paused });

export function stats(st, items) {
  const exercisesDone = items.filter((it, i) =>
    Array.from({ length: it.sets }, (_, s) => `${i}:${s}`).every((k) => st.setsDone.includes(k)),
  ).length;
  return { durationMs: st.totalMs, setsDone: st.setsDone.length, exercisesDone };
}

/** Progress 0..1 across all work sets (done or passed). */
export function progress(st) {
  const works = st.steps.filter((s) => s.kind === 'work').length;
  const passed = st.steps.slice(0, st.index).filter((s) => s.kind === 'work').length;
  return st.finished ? 1 : passed / works;
}

export function fmt(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
