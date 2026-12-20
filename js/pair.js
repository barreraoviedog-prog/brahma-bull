// PAREJA mode — SPEC §10.3 (engine) and §11.1 (two-lane player). Pure functions, no DOM.
// It never mixes the programs: it only aligns them on one shared clock. Each lane keeps its own exercise,
// load, sets and log.
import { repTargetMs, INTRO_MS, ADD_REST_MS } from './session.js';

export const PAIR_CAP_MS = 90000; // rep-based sets: shared rest starts at the latest after 90 s
export const PUMP_FACTOR = 0.7; // extra "serie de bombeo": -30 % reps
const TOGETHER = new Set(['calentamiento', 'hiit', 'movilidad']); // time-based blocks: both lanes advance together
const FILLER = { exerciseId: 'abdominales', reps: 12, restSec: 60, filler: true }; // core filler (SPEC §10.3.2)

/** Swap an exercise for its couple variant when it does not fit the couple space (SPEC §10.3.4). */
function fit(item, catalog) {
  const ex = catalog[item.exerciseId];
  if (ex?.parejaOk === false && ex.variantePareja) return { ...item, exerciseId: ex.variantePareja, swappedFrom: item.exerciseId };
  return item;
}

/**
 * Align two plans into a list of pairs. Each pair = one work window shared by both people.
 * planX may be null (rest day): that lane then gets the core filler everywhere it is needed.
 */
export function buildPairs(planA, planB, catalog) {
  const pairs = [];
  const get = (plan, key) => plan?.blocks.find((b) => b.key === key)?.items ?? [];
  for (const key of ['calentamiento', 'fuerza', 'hiit', 'movilidad']) {
    const A = get(planA, key);
    const B = get(planB, key);
    const label = (planA ?? planB).blocks.find((b) => b.key === key)?.label ?? key.toUpperCase();
    if (TOGETHER.has(key)) {
      const shared = A.length >= B.length ? A : B; // same exercises for both
      shared.forEach((it) => {
        const lane = (l) => (it.perLane ? { ...it, exerciseId: it.perLane[l] } : it); // each person's level version (SPEC §10.3.1)
        pairs.push(mkPair(key, label, fit(lane(0), catalog), fit(lane(1), catalog), true));
      });
    } else {
      const n = Math.max(A.length, B.length);
      for (let i = 0; i < n; i++) {
        const a = A[i] ?? { ...FILLER, sets: B[i].sets };
        const b = B[i] ?? { ...FILLER, sets: A[i].sets };
        pairs.push(mkPair(key, label, fit(a, catalog), fit(b, catalog), false));
      }
    }
  }
  return pairs;
}
const mkPair = (block, label, a, b, together) => ({ block, label, together, a, b, sets: Math.max(a.sets, b.sets) });

const laneTarget = (it, catalog, pump) => {
  if (it.workSec != null) return it.workSec * 1000;
  const reps = pump ? pumpReps(it.reps) : it.reps;
  return repTargetMs(reps, catalog[it.exerciseId]?.tempo_s ?? 3);
};
export const pumpReps = (reps) => Math.max(1, Math.round(reps * PUMP_FACTOR));

function lane(it, set, catalog) {
  const pump = set >= it.sets; // this lane has fewer sets: extra one is a pump set
  return {
    exerciseId: it.exerciseId,
    reps: it.reps != null ? (pump ? pumpReps(it.reps) : it.reps) : null,
    workSec: it.workSec ?? null,
    load: it.load ?? null,
    pump,
    filler: !!it.filler,
    swappedFrom: it.swappedFrom ?? null,
    targetMs: laneTarget(it, catalog, pump),
  };
}

export function buildPairSteps(pairs, catalog) {
  const steps = [{ kind: 'intro', durationMs: INTRO_MS, pair: 0, set: 0, lanes: null }];
  const seq = [];
  pairs.forEach((p, i) => { for (let s = 0; s < p.sets; s++) seq.push({ i, s }); });
  seq.forEach(({ i, s }, n) => {
    const p = pairs[i];
    const lanes = [lane(p.a, s, catalog), lane(p.b, s, catalog)];
    const targetMs = Math.max(lanes[0].targetMs, lanes[1].targetMs);
    const allTimed = lanes.every((l) => l.workSec != null);
    steps.push({
      kind: 'work', pair: i, set: s, lanes, targetMs, together: p.together,
      // together or all-timed: fixed countdown; otherwise count-up until both press LISTO (or the 90 s cap)
      durationMs: p.together || allTimed ? targetMs : null,
    });
    const next = seq[n + 1];
    if (next) {
      const np = pairs[next.i];
      steps.push({
        kind: 'rest', pair: next.i, set: next.s,
        lanes: [lane(np.a, next.s, catalog), lane(np.b, next.s, catalog)],
        durationMs: Math.max(p.a.restSec ?? 60, p.b.restSec ?? 60) * 1000, // shared rest = the longest
      });
    }
  });
  return steps;
}

export function createPair(steps) {
  return {
    steps, index: 0, elapsedMs: 0, extraMs: 0, totalMs: 0, paused: false, finished: false,
    ready: [false, false], done: [[], []], // done[lane] = ["pair:set", …]
  };
}

export const cur = (st) => st.steps[st.index];
const key = (s) => `${s.pair}:${s.set}`;
export function limit(st) {
  const s = cur(st);
  if (s.kind === 'work' && s.durationMs == null) return Math.min(PAIR_CAP_MS, s.targetMs ?? PAIR_CAP_MS); // ends by itself after the estimated time
  return s.durationMs + st.extraMs;
}
export const remainingMs = (st) => {
  const s = cur(st);
  if (s.kind === 'work' && s.durationMs == null) return null; // count-up display
  return Math.max(0, limit(st) - st.elapsedMs);
};

/** Lane is "ready" if it pressed LISTO, or it is a timed lane whose own time ran out. */
export function laneReady(st, l) {
  const s = cur(st);
  if (s.kind !== 'work') return false;
  const L = s.lanes[l];
  return st.ready[l] || (L.workSec != null && st.elapsedMs >= L.workSec * 1000);
}

function moveTo(st, index, patch = {}) {
  const base = { ...st, ...patch, elapsedMs: 0, extraMs: 0, ready: [false, false] };
  return index >= st.steps.length ? { ...base, index: st.steps.length - 1, finished: true } : { ...base, index };
}

function leave(st, how, overshoot = 0) {
  const s = cur(st);
  let done = st.done;
  if (s.kind === 'work' && how !== 'skip') {
    done = st.done.map((d) => (d.includes(key(s)) ? d : [...d, key(s)]));
  }
  const next = moveTo(st, st.index + 1, { done });
  return next.finished ? next : { ...next, elapsedMs: overshoot };
}

export function tick(st, dt) {
  if (st.paused || st.finished || dt <= 0) return st;
  let s = { ...st, elapsedMs: st.elapsedMs + dt, totalMs: st.totalMs + dt };
  for (let g = 0; g < 500 && !s.finished; g++) {
    const step = cur(s);
    const lim = limit(s);
    if (s.elapsedMs >= lim) { s = leave(s, 'auto', s.elapsedMs - lim); continue; }
    // rep-based window: finish as soon as both lanes are ready
    if (step.kind === 'work' && step.durationMs == null && laneReady(s, 0) && laneReady(s, 1)) { s = leave(s, 'listo'); continue; }
    break;
  }
  return s;
}

/** LISTO of one person (lane 0 = MEMO, lane 1 = JAHZIEL). */
export function listo(st, l) {
  const s = cur(st);
  if (st.finished || st.paused || s.kind !== 'work' || s.durationMs != null) return st;
  const ready = [...st.ready];
  ready[l] = true;
  const n = { ...st, ready };
  return laneReady(n, 0) && laneReady(n, 1) ? leave(n, 'listo') : n;
}

export const skip = (st) => (st.finished ? st : leave(st, 'skip'));

export function prev(st) {
  if (st.finished) return st;
  let j = st.index - 1;
  while (j > 0 && st.steps[j].kind !== 'work') j--;
  if (j < 0) j = 0;
  const t = st.steps[j];
  const done = t.kind === 'work' ? st.done.map((d) => d.filter((k) => k !== key(t))) : st.done;
  return moveTo(st, j, { done });
}

export function addRest(st) {
  if (st.finished || cur(st).kind !== 'rest') return st;
  return { ...st, extraMs: st.extraMs + ADD_REST_MS };
}
export const togglePause = (st) => (st.finished ? st : { ...st, paused: !st.paused });

export function stats(st, pairs) {
  return [0, 1].map((l) => ({
    durationMs: st.totalMs,
    setsDone: st.done[l].length,
    exercisesDone: pairs.filter((p, i) => Array.from({ length: p.sets }, (_, s) => `${i}:${s}`).every((k) => st.done[l].includes(k))).length,
  }));
}

export function progress(st) {
  const works = st.steps.filter((s) => s.kind === 'work').length;
  return st.finished ? 1 : st.steps.slice(0, st.index).filter((s) => s.kind === 'work').length / works;
}
