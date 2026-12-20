import { defaultProfile } from '../engine/generate';
import type { Group, Level, ProfileData, ProfileId } from '../engine/types';

export const KG_OPTIONS = [2, 3, 4, 5, 6, 8, 10, 12, 14, 16, 18, 20, 24];
export const EMPHASIS_OPTIONS: { g: Group; label: string }[] = [
  { g: 'pecho', label: 'Pecho' }, { g: 'espalda', label: 'Espalda' }, { g: 'hombros', label: 'Hombros' }, { g: 'biceps', label: 'Bíceps' },
  { g: 'triceps', label: 'Tríceps' }, { g: 'piernas', label: 'Piernas' }, { g: 'gluteos', label: 'Glúteos' }, { g: 'core', label: 'Abdomen' },
];
const PRESETS: Record<string, { goal: string; emphasis: Partial<Record<Group, number>> }> = {
  'pecho-espalda-brazos': { goal: 'Perder grasa y crecer pecho, espalda y brazos', emphasis: { pecho: 1.5, espalda: 1.5, biceps: 1.5, triceps: 1.5 } },
  'abdomen-gluteos': { goal: 'Perder grasa, reducir abdomen y tonificar glúteos', emphasis: { gluteos: 1.5, core: 1.5 } },
};

export interface Draft {
  id: ProfileId; goal: string; emphasis: Partial<Record<Group, number>>; level: Level;
  kgs: number[]; barbell: boolean; mat: boolean; bench: boolean; chair: boolean; heightCm?: number; limitations: string;
}

export function newDraft(id: ProfileId, from?: ProfileData | null): Draft {
  const p = from ?? defaultProfile(id);
  return {
    id, goal: p.goal, emphasis: { ...p.emphasis }, level: p.level,
    kgs: [...new Set(p.equipment.dumbbells.map((d) => d.kg))].sort((a, b) => a - b),
    barbell: !!p.equipment.barbell, mat: p.equipment.mat, bench: p.equipment.bench, chair: p.equipment.chair,
    heightCm: p.heightCm, limitations: p.limitations ?? '',
  };
}
export const toggleKg = (d: Draft, kg: number): Draft => ({ ...d, kgs: (d.kgs.includes(kg) ? d.kgs.filter((k) => k !== kg) : [...d.kgs, kg]).sort((a, b) => a - b) });
export function toggleEmphasis(d: Draft, g: Group): Draft {
  const e = { ...d.emphasis };
  if (e[g]) delete e[g]; else e[g] = 1.5;
  return { ...d, emphasis: e, goal: 'Personalizado' };
}
export const applyPreset = (d: Draft, key: keyof typeof PRESETS | string): Draft => ({ ...d, goal: PRESETS[key].goal, emphasis: { ...PRESETS[key].emphasis } });
export const stepHeight = (cur: number | undefined, dir: 1 | -1) => Math.max(130, Math.min(210, (cur ?? 170) + dir));

export function toProfile(d: Draft, today: string): ProfileData {
  const lim = d.limitations.trim();
  return {
    id: d.id, goal: d.goal, emphasis: d.emphasis, level: d.level, heightCm: d.heightCm, limitations: lim || undefined, onboardedAt: today,
    equipment: {
      dumbbells: d.kgs.map((kg) => ({ kg, pairs: 1, adjustable: false })),
      barbell: d.barbell ? { barKg: 20, plates: [] } : null,   // [FALTA: discos] — editable later
      mat: d.mat, bench: d.bench, chair: d.chair, space: [3, 1.5],
    },
  };
}
