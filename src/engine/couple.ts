import { EXERCISES } from './exercises';
import type { DayPlan, Item, Level, ProfileId } from './types';

/** Level version of a shared warm-up exercise (SPEC §10.3.1: "flexiones de rodillas en el nivel principiante"). */
const FOR_LEVEL: Record<Level, Record<string, string>> = { principiante: { flexiones: 'flexiones-rodillas' }, intermedio: { 'flexiones-rodillas': 'flexiones' } };
const forLevel = (id: string, lvl: Level) => FOR_LEVEL[lvl][id] ?? id;

/** Warm-up and HIIT are shared: both do the same exercises, each in their own level version. */
function unifyShared(memo: DayPlan, jahziel: DayPlan, levels: Record<ProfileId, Level>): [DayPlan, DayPlan] {
  const A = { ...memo, blocks: memo.blocks.map((b) => ({ ...b, items: [...b.items] })) };
  const B = { ...jahziel, blocks: jahziel.blocks.map((b) => ({ ...b, items: [...b.items] })) };
  for (const key of ['calentamiento', 'hiit'] as const) {
    const a = A.blocks.find((b) => b.key === key); const b = B.blocks.find((x) => x.key === key);
    if (!a || !b) continue;
    const src = a.items.length >= b.items.length ? a : b;
    const mk = (it: Item): Item => {
      const m = forLevel(it.exerciseId, levels.memo); const j = forLevel(it.exerciseId, levels.jahziel);
      return { ...it, exerciseId: m, ...(m !== j ? { perLane: [m, j] as [string, string] } : {}) };
    };
    a.items = src.items.map(mk); b.items = a.items.map((it) => ({ ...it }));
  }
  return [A, B];
}

export interface CoupleResult {
  ok: boolean;
  resting?: ProfileId[];             // who has no training today (rest or mobility)
  plans?: { memo: DayPlan; jahziel: DayPlan };
  notes: string[];                   // shown in "Plan de hoy"
}

/** SPEC §10.3: each profile keeps its own day; only the space limit (1.5 × 1.5 m per person) is enforced by swapping in `variantes.pareja`. */
function adaptSpace(plan: DayPlan, who: string, notes: string[]): DayPlan {
  const blocks = plan.blocks.map((b) => ({ ...b, items: [] as Item[] }));
  const used = new Set<string>();
  plan.blocks.forEach((b, bi) => {
    for (const it of b.items) {
      const e = EXERCISES[it.exerciseId];
      let id = it.exerciseId;
      if (e && !e.espacioPareja) {
        const v = e.variantes?.pareja;
        if (!v) { notes.push(`${who}: ${e.nombre} no cabe en pareja y se quitó`); continue; }
        notes.push(`${who}: ${e.nombre} → ${EXERCISES[v].nombre} (no cabe en pareja)`);
        id = v;
      }
      if (used.has(id)) continue;                       // never repeat an exercise inside a day
      used.add(id);
      blocks[bi].items.push(id === it.exerciseId ? { ...it } : { ...it, exerciseId: id, perLane: undefined });
    }
  });
  return { ...plan, blocks: blocks.filter((b) => b.items.length) };
}

export function coupleDay(memo: DayPlan, jahziel: DayPlan, levels: Record<ProfileId, Level> = { memo: 'principiante', jahziel: 'principiante' }, force = false): CoupleResult {
  const resting: ProfileId[] = [];
  if (memo.kind !== 'training') resting.push('memo');
  if (jahziel.kind !== 'training') resting.push('jahziel');
  if (resting.length && !force) return { ok: false, resting, notes: [] };
  const notes: string[] = [];
  const [A, B] = unifyShared(memo, jahziel, levels);
  return { ok: true, plans: { memo: adaptSpace(A, 'MEMO', notes), jahziel: adaptSpace(B, 'JAHZIEL', notes) }, notes };
}
