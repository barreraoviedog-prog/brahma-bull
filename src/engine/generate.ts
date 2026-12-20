import { ALL_EXERCISES, EXERCISES, levelRank } from './exercises';
import { hasValidAnimation } from '../data/media-rules';
import { DAYS, type DayKey } from './calendar';
import { initialLoad, ladder, loadLabel, repsForWeek, setsForWeek } from './progression';
import type { Block, DayPlan, Equipment, Exercise, Group, Item, ProfileData, ProfileId, Program, Week } from './types';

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
interface Ctx { p: ProfileData; l: number[]; hasBench: boolean; loads: Map<string, number | null> }

function usable(e: Exercise, c: Ctx): boolean {
  if (!hasValidAnimation(e.id)) return false; // rule: no exercise without a real animation (≥ 6 frames) enters a routine
  if (levelRank(e.nivel) > levelRank(c.p.level)) return false;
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
  pool.sort((a, b) => (Number(b.musculos[0] === group) - Number(a.musculos[0] === group)) || (Number(b.perfiles.includes(c.p.id)) - Number(a.perfiles.includes(c.p.id))));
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

function warmup(tpl: DayTpl, c: Ctx): Block {
  const spec = tpl.warm === 'upper' ? WARM.upper(c.p.level) : WARM.lower();
  const items: Item[] = [];
  for (const [id, reps] of spec) {
    const e = EXERCISES[id];
    if (e && usable(e, c)) items.push({ exerciseId: id, sets: 2, reps, restSec: 15 });
  }
  if (!items.length) items.push({ exerciseId: 'sentadilla-profunda', sets: 2, reps: 10, restSec: 15 });
  // Posture correctives (from the body analysis): at most 2, timed, only if usable and not already there.
  for (const id of (c.p.correctives ?? []).slice(0, 2)) {
    const e = EXERCISES[id];
    if (e && usable(e, c) && !items.some((i) => i.exerciseId === id)) items.push({ exerciseId: id, sets: 2, workSec: 30, restSec: 15 });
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

function buildDay(tpl: DayTpl, c: Ctx, week: number): DayPlan {
  if (tpl.kind === 'rest') return { key: 'rest', focus: tpl.focus, kind: 'rest', blocks: [] };
  if (tpl.kind === 'active-rest') return { key: 'mov', focus: tpl.focus, kind: 'active-rest', blocks: [mobility(c)] };
  const warm = warmup(tpl, c);
  const used = new Set<string>(warm.items.map((i) => i.exerciseId));
  const items: Item[] = [];
  for (const g of tpl.slots ?? []) {
    for (const cand of candidates(g, c, tpl.offset ?? 0)) {
      if (!usable(cand, c)) continue;
      const e = withBench(cand, c);
      if (!e || !usable(e, c) || used.has(e.id)) continue;
      used.add(e.id); items.push(strengthItem(e, c, week)); break;
    }
  }
  const blocks: Block[] = [warm];
  if (items.length) blocks.push({ key: 'fuerza', label: 'FUERZA', items });
  blocks.push(hiit(tpl, c, new Set([...used, ...warm.items.map((i) => i.exerciseId)])));
  return { key: tpl.focus, focus: tpl.focus, kind: 'training', blocks };
}

function ctxOf(profile: ProfileData): Ctx {
  return { p: profile, l: ladder(profile.equipment), hasBench: profile.equipment.bench || profile.equipment.chair, loads: new Map() };
}

/** Gentle ~15 min mobility session for a rest day ("MOVILIDAD SUAVE"). Same exercises as the Thursday block, shorter. */
export function gentleMobility(profile: ProfileData): DayPlan {
  const c = ctxOf(profile);
  const items = ALL_EXERCISES.filter((e) => e.tipo === 'movilidad' && usable(e, c)).slice(0, 7)
    .map((e): Item => ({ exerciseId: e.id, sets: 2, workSec: 50, restSec: 15 }));
  return { key: 'mov-suave', focus: 'Movilidad suave', kind: 'active-rest', blocks: [{ key: 'movilidad', label: 'MOVILIDAD', items }] };
}

/** SPEC §10: 4 weeks, week 4 = deload. Pure and deterministic. */
export function generateProgram(profile: ProfileData, startDate: string): Program {
  const c = ctxOf(profile);
  const weeks: Week[] = [0, 1, 2, 3].map((w) => ({
    n: w + 1, deload: w === 3,
    days: Object.fromEntries(DAYS.map((d) => [d, buildDay(WEEK[profile.id][d], c, w)])),
  }));
  return { profile: profile.id, startDate, weeks };
}
