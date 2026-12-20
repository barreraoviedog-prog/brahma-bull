import { EXERCISES } from './exercises';
import type { DayPlan, Item, ProfileId } from './types';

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
      blocks[bi].items.push({ ...it, exerciseId: id });
    }
  });
  return { ...plan, blocks: blocks.filter((b) => b.items.length) };
}

export function coupleDay(memo: DayPlan, jahziel: DayPlan): CoupleResult {
  const resting: ProfileId[] = [];
  if (memo.kind !== 'training') resting.push('memo');
  if (jahziel.kind !== 'training') resting.push('jahziel');
  if (resting.length) return { ok: false, resting, notes: [] };
  const notes: string[] = [];
  return { ok: true, plans: { memo: adaptSpace(memo, 'MEMO', notes), jahziel: adaptSpace(jahziel, 'JAHZIEL', notes) }, notes };
}
