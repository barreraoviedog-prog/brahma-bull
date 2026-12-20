import { ALL_EXERCISES, EXERCISES, levelRank } from './exercises';
import { hasValidAnimation } from '../data/media-rules';
import { DAYS, type DayKey } from './calendar';
import { initialLoad, ladder, loadLabel, repsForWeek, setsForWeek } from './progression';
import { blockedByLimitations } from './limits';
import { planMinutes } from './duration';
import { notesFor, validateDay } from './validate';
import type { Block, DayPlan, Equipment, Exercise, Group, Item, ProfileData, ProfileId, Program, SessionLog, Week } from './types';

/* ---------- weekly templates (SPEC §10.1) ---------- */
interface DayTpl { focus: string; kind: DayPlan['kind']; slots?: Group[]; warm?: 'upper' | 'lower'; hiit?: 'short' | 'long'; offset?: number }
const T = (focus: string, warm: 'upper' | 'lower', slots: Group[], extra: Partial<DayTpl> = {}): DayTpl => ({ focus, kind: 'training', warm, slots, hiit: 'short', offset: 0, ...extra });
const MOB: DayTpl = { focus: 'Descanso activo · movilidad', kind: 'active-rest' };
const REST: DayTpl = { focus: 'Descanso total', kind: 'rest' };

export const WEEK: Record<ProfileId, Record<DayKey, DayTpl>> = {
  memo: {
    lun: T('Pecho y brazos', 'upper', ['pecho', 'pecho', 'espalda', 'biceps', 'triceps']),
    mar: T('Piernas, core y HIIT corto', 'lower', ['piernas', 'piernas', 'gluteos', 'core', 'core']),
    mie: T('Espalda y hombros', 'upper', ['espalda', 'espalda', 'espalda', 'hombros', 'hombros']),
    jue: MOB,
    vie: T('Tren superior completo', 'upper', ['pecho', 'espalda', 'hombros', 'biceps', 'triceps'], { offset: 1 }),
    sab: T('HIIT y core', 'lower', ['core', 'core'], { hiit: 'long' }),
    dom: REST,
  },
  jahziel: {
    lun: T('Glúteos y abdomen', 'lower', ['gluteos', 'gluteos', 'gluteos', 'core', 'core']),
    mar: T('Tren superior y HIIT corto', 'upper', ['espalda', 'hombros', 'pecho', 'biceps', 'triceps']),
    mie: T('Glúteos y piernas', 'lower', ['gluteos', 'gluteos', 'piernas', 'piernas', 'core']),
    jue: MOB,
    vie: T('Glúteos y core', 'lower', ['gluteos', 'gluteos', 'gluteos', 'core', 'core'], { offset: 1 }),
    sab: T('HIIT cuerpo completo', 'lower', ['core', 'core'], { hiit: 'long' }),
    dom: REST,
  },
};

const BIG: Group[] = ['pecho', 'espalda', 'piernas', 'gluteos'];
const DEFAULT_EMPHASIS: Record<ProfileId, Partial<Record<Group, number>>> = {
  memo: { pecho: 1.5, espalda: 1.5, biceps: 1.5, triceps: 1.5 },
  jahziel: { gluteos: 1.5, core: 1.5 },
};
export const GOALS = {
  memo: 'Perder grasa y crecer pecho, espalda y brazos',
  jahziel: 'Perder grasa, reducir abdomen y tonificar glúteos',
} as const;

export function emptyEquipment(): Equipment {
  return { dumbbells: [], barbell: null, mat: true, bench: false, chair: false, space: [3, 1.5] };
}
export function defaultProfile(id: ProfileId): ProfileData {
  return { id, goal: GOALS[id], emphasis: { ...DEFAULT_EMPHASIS[id] }, level: 'principiante', equipment: emptyEquipment(), onboardedAt: '' };
}

/* ---------- selection ---------- */
/** v2 programs mark every training day with `status` (validated routines). Older saved programs lack it and are regenerated in place. */
export const isCurrentProgram = (p: Program): boolean => Object.values(p.weeks[0]?.days ?? {}).filter((d) => d.kind === 'training').every((d) => d.status !== undefined);
export interface GenOpts {
  /** Past sessions (any order). Exercises done longest ago are preferred when several fit. */
  history?: SessionLog[];
  /** Target session length in minutes; only used to report short sessions. Default 40. */
  targetMin?: number;
}
interface Ctx { p: ProfileData; l: number[]; hasBench: boolean; loads: Map<string, number | null>; lastDone: Map<string, string>; targetMin: number; limited: Set<string> }

function usable(e: Exercise, c: Ctx): boolean {
  if (!hasValidAnimation(e.id)) return false; // rule: no exercise without a real animation (≥ 6 frames) enters a routine
  if (levelRank(e.nivel) > levelRank(c.p.level)) return false;
  if (c.p.excluded?.includes(e.id)) return false;
  if (blockedByLimitations(e.id, c.p.limitations)) { c.limited.add(e.id); return false; }
  const eq = c.p.equipment;
  return e.equipo.every((q) => (q === 'mancuernas' ? c.l.length > 0 : q === 'barra' ? !!eq.barbell : eq.mat));
}
function withBench(e: Exercise, c: Ctx): Exercise | null {
  if (!e.requiereBanco || c.hasBench) return e;
  const v = e.variantes?.sinBanco;
  return v ? EXERCISES[v] : null;
}
function candidates(group: Group, c: Ctx, offset: number): Exercise[] {
  const pool = ALL_EXERCISES.filter((e) => e.tipo === 'fuerza' && e.musculos.includes(group));
  pool.sort((a, b) => (Number(b.musculos[0] === group) - Number(a.musculos[0] === group)) || (Number(b.perfiles.includes(c.p.id)) - Number(a.perfiles.includes(c.p.id)))
    || (Number(c.p.preferred?.includes(b.id) ?? false) - Number(c.p.preferred?.includes(a.id) ?? false))
    || ((c.lastDone.get(a.id) ?? '').localeCompare(c.lastDone.get(b.id) ?? '')));
  const rot = pool.length ? offset % pool.length : 0;
  return [...pool.slice(rot), ...pool.slice(0, rot)];
}
function loadFor(e: Exercise, c: Ctx): number | null {
  if (!c.loads.has(e.id)) c.loads.set(e.id, initialLoad(c.l, c.p.level, BIG.includes(e.musculos[0]) ? 'grande' : 'chico'));
  return c.loads.get(e.id)!;
}

function strengthItem(e: Exercise, c: Ctx, week: number): Item {
  const g = e.musculos[0];
  const base = Math.min(4, 3 + ((c.p.emphasis[g] ?? 1) > 1 ? 1 : 0));
  const it: Item = { exerciseId: e.id, sets: setsForWeek(base, week), restSec: BIG.includes(g) ? 75 : 60 };
  it.reps = repsForWeek(week);
  if (e.equipo.includes('mancuernas')) { const kg = loadFor(e, c); if (kg != null) { it.loadKg = kg; it.load = loadLabel(kg); } }
  else if (e.equipo.includes('barra') && c.p.equipment.barbell) { it.loadKg = c.p.equipment.barbell.barKg; it.load = `Barra ${String(it.loadKg).replace('.', ',')} kg`; }
  return it;
}

const WARM = {
  upper: (_lvl: string) => [['zancada-lateral-alcance', 10], ['flexiones', 8], ['sentadilla-profunda', 10]] as const,
  lower: () => [['sentadilla-profunda', 10], ['puente-gluteo', 12], ['zancada-lateral-alcance', 10]] as const,
};

function warmup(tpl: DayTpl, c: Ctx, skip: Set<string> = new Set()): Block {
  const spec = tpl.warm === 'upper' ? WARM.upper(c.p.level) : WARM.lower();
  const items: Item[] = [];
  for (const [id, reps] of spec) {
    const e = EXERCISES[id];
    if (e && usable(e, c) && !skip.has(id)) items.push({ exerciseId: id, sets: 2, reps, restSec: 15 });
  }
  if (!items.length && !skip.has('sentadilla-profunda')) items.push({ exerciseId: 'sentadilla-profunda', sets: 2, reps: 10, restSec: 15 });
  // Posture correctives (from the body analysis): at most 2, timed, only if usable and not already there.
  for (const id of (c.p.correctives ?? []).slice(0, 2)) {
    const e = EXERCISES[id];
    if (e && usable(e, c) && !skip.has(id) && !items.some((i) => i.exerciseId === id)) items.push({ exerciseId: id, sets: 2, workSec: 30, restSec: 15 });
  }
  return { key: 'calentamiento', label: 'CALENTAMIENTO', items };
}

function hiit(tpl: DayTpl, c: Ctx, taken: Set<string>): Block {
  const order = ['sentadilla-salto', 'zancada-lateral-alcance', 'abdominales', 'elevacion-piernas-suelo', 'flexiones', 'plancha-lateral-cadera'];
  const n = tpl.hiit === 'long' ? 4 : 2;
  const items = order.map((id) => EXERCISES[id]).filter((e) => usable(e, c) && !taken.has(e.id)).slice(0, n)
    .map((e): Item => ({ exerciseId: e.id, sets: 3, workSec: 30, restSec: 20 }));
  return { key: 'hiit', label: 'FINAL HIIT', items };
}

function mobility(c: Ctx): Block {
  const items = ALL_EXERCISES.filter((e) => e.tipo === 'movilidad' && usable(e, c)).slice(0, 6)
    .map((e): Item => ({ exerciseId: e.id, sets: 3, workSec: 45, restSec: 15 }));
  return { key: 'movilidad', label: 'MOVILIDAD', items };
}

/** Candidate exercises per slot (usable, bench-resolved, not yet used). */
function slotCandidates(g: Group, c: Ctx, offset: number, used: Set<string>): Exercise[] {
  const out: Exercise[] = [];
  for (const cand of candidates(g, c, offset)) {
    if (!usable(cand, c)) continue;
    const e = withBench(cand, c);
    if (!e || !usable(e, c) || used.has(e.id) || out.includes(e)) continue;
    out.push(e);
  }
  return out;
}

/**
 * Fills the template slots. First the plain sequential pick (unchanged for full equipment); if some slot stays empty,
 * a maximum matching reassigns exercises between slots so that as many slots as possible get a compatible exercise.
 */
function pickStrength(slots: Group[], c: Ctx, offset: number, taken: Set<string>): { picks: (Exercise | null)[]; missing: Group[] } {
  const used = new Set(taken);
  const picks: (Exercise | null)[] = slots.map((g) => { const e = slotCandidates(g, c, offset, used)[0] ?? null; if (e) used.add(e.id); return e; });
  if (picks.every(Boolean)) return { picks, missing: [] };
  const cands = slots.map((g) => slotCandidates(g, c, offset, taken));
  const owner = new Map<string, number>();
  const assign = (i: number, seen: Set<string>): boolean => {
    for (const e of cands[i]) {
      if (seen.has(e.id)) continue; seen.add(e.id);
      const o = owner.get(e.id);
      if (o === undefined || assign(o, seen)) { owner.set(e.id, i); return true; }
    }
    return false;
  };
  slots.forEach((_, i) => { assign(i, new Set()); });
  const bySlot: (Exercise | null)[] = slots.map(() => null);
  for (const [id, i] of owner) bySlot[i] = EXERCISES[id];
  return { picks: bySlot, missing: slots.filter((_, i) => !bySlot[i]) };
}

function buildDay(tpl: DayTpl, c: Ctx, week: number): DayPlan {
  if (tpl.kind === 'rest') return { key: 'rest', focus: tpl.focus, kind: 'rest', blocks: [] };
  if (tpl.kind === 'active-rest') return { key: 'mov', focus: tpl.focus, kind: 'active-rest', blocks: [mobility(c)] };
  const slots = tpl.slots ?? [];
  // Pass A: warm-up first (as always). Pass B: if that left slots empty (warm-up took the only compatible exercise), strength first.
  let warm = warmup(tpl, c);
  let sel = pickStrength(slots, c, tpl.offset ?? 0, new Set(warm.items.map((i) => i.exerciseId)));
  if (sel.missing.length) {
    const b = pickStrength(slots, c, tpl.offset ?? 0, new Set());
    if (b.missing.length < sel.missing.length) { sel = b; warm = warmup(tpl, c, new Set(b.picks.filter((e): e is Exercise => !!e).map((e) => e.id))); }
  }
  const items: Item[] = sel.picks.filter((e): e is Exercise => !!e).map((e) => strengthItem(e, c, week));
  const blocks: Block[] = [warm];
  if (items.length) blocks.push({ key: 'fuerza', label: 'FUERZA', items });
  const taken = new Set([...items.map((i) => i.exerciseId), ...warm.items.map((i) => i.exerciseId)]);
  blocks.push(hiit(tpl, c, taken));

  const tempo = (id: string) => EXERCISES[id]?.tempo_s ?? 3;
  const day: DayPlan = { key: tpl.focus, focus: tpl.focus, kind: 'training', blocks };
  const issues = validateDay({ day, slots, missing: sel.missing, catalog: EXERCISES, minutes: planMinutes(day, tempo), targetMin: c.targetMin, limited: [...c.limited] });
  const bad = issues.some((i) => i.severity === 'error');
  if (bad) day.blocks = blocks.filter((b) => b.key !== 'fuerza'); // never deliver a main block that does not match the goal
  day.estMin = planMinutes(day, tempo);
  day.issues = issues;
  day.status = bad ? 'insuficiente' : issues.some((i) => i.code === 'MISSING_GROUP' || i.code === 'TOO_FEW' || i.code === 'TOO_SHORT') ? 'reducida' : 'ok';
  if (issues.length) day.notes = notesFor(issues, { noDumbbells: !c.l.length, noBench: !c.hasBench, minutes: day.estMin });
  return day;
}

function ctxOf(profile: ProfileData, opts: GenOpts = {}): Ctx {
  const lastDone = new Map<string, string>();
  for (const log of opts.history ?? []) if (log.profile === profile.id) for (const s of log.sets) if (s.done > 0 && log.date > (lastDone.get(s.exerciseId) ?? '')) lastDone.set(s.exerciseId, log.date);
  return { p: profile, l: ladder(profile.equipment), hasBench: profile.equipment.bench || profile.equipment.chair, loads: new Map(), lastDone, targetMin: opts.targetMin ?? 40, limited: new Set() };
}

/** Gentle ~15 min mobility session for a rest day ("MOVILIDAD SUAVE"). Same exercises as the Thursday block, shorter. */
export function gentleMobility(profile: ProfileData): DayPlan {
  const c = ctxOf(profile);
  const items = ALL_EXERCISES.filter((e) => e.tipo === 'movilidad' && usable(e, c)).slice(0, 7)
    .map((e): Item => ({ exerciseId: e.id, sets: 2, workSec: 50, restSec: 15 }));
  return { key: 'mov-suave', focus: 'Movilidad suave', kind: 'active-rest', blocks: [{ key: 'movilidad', label: 'MOVILIDAD', items }] };
}

/** SPEC §10: 4 weeks, week 4 = deload. Pure and deterministic. */
export function generateProgram(profile: ProfileData, startDate: string, opts: GenOpts = {}): Program {
  const c = ctxOf(profile, opts);
  const weeks: Week[] = [0, 1, 2, 3].map((w) => ({
    n: w + 1, deload: w === 3,
    days: Object.fromEntries(DAYS.map((d) => [d, buildDay(WEEK[profile.id][d], c, w)])),
  }));
  return { profile: profile.id, startDate, weeks };
}
