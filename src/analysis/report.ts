import type { Group, ProfileData } from '../engine/types';
import type { Report } from './report-core';
export * from './report-core';

const MIN = 0.8; const MAX = 1.6;
const clamp = (n: number) => Math.min(MAX, Math.max(MIN, n));
/** Report emphasis → engine groups. Multiplies the profile's current emphasis; the engine stays in charge (bounded 0.8–1.6). */
export function toEmphasis(sug: Report['enfasis_sugerido'], base: Partial<Record<Group, number>>): Partial<Record<Group, number>> {
  const out = { ...base };
  const map: [keyof Report['enfasis_sugerido'], Group[]][] = [['pecho', ['pecho']], ['espalda', ['espalda']], ['brazos', ['biceps', 'triceps']], ['gluteos', ['gluteos']], ['core', ['core']]];
  for (const [k, groups] of map) { const f = sug[k]; if (f == null) continue; for (const g of groups) out[g] = clamp((base[g] ?? 1) * f); }
  return out;
}

const MUSCLE_GROUPS: Record<string, Group[]> = { pecho: ['pecho'], espalda: ['espalda'], hombros: ['hombros'], brazos: ['biceps', 'triceps'], core: ['core'], gluteos: ['gluteos'], piernas: ['piernas'] };
/** "Bajo" muscle mass raises that group's weekly volume (emphasis ×1.2, bounded 0.8–1.6). */
export function musculoEmphasis(musculo: Report['musculo'], base: Partial<Record<Group, number>>): Partial<Record<Group, number>> {
  const out = { ...base };
  for (const m of musculo) if (m.nivel === 'bajo') for (const g of MUSCLE_GROUPS[m.grupo] ?? []) out[g] = clamp((out[g] ?? 1) * 1.2);
  return out;
}

/** Posture finding → a corrective drill that already exists in the catalog (never invented). */
const CORRECTIVE: Record<string, string> = {
  hombros_desnivelados: 'rotacion-toracica', pelvis_desnivelada: 'movilidad-cadera-rodillas', cabeza_adelantada: 'rotacion-toracica',
  hombros_redondeados: 'rotacion-toracica', hiperlordosis_lumbar: 'superman', rodillas_hacia_adentro: 'movilidad-cadera-rodillas',
};
const SEV = { marcada: 3, moderada: 2, leve: 1 } as const;
/** Up to 2 different correctives, most severe finding first. */
export function correctivesFor(postura: Report['postura']): string[] {
  const out: string[] = [];
  for (const h of [...postura].sort((a, b) => SEV[b.severidad] - SEV[a.severidad])) {
    const id = CORRECTIVE[h.hallazgo]; if (id && !out.includes(id)) out.push(id);
    if (out.length === 2) break;
  }
  return out;
}

export const applyReport = (p: ProfileData, r: Report): ProfileData =>
  ({ ...p, emphasis: musculoEmphasis(r.musculo, toEmphasis(r.enfasis_sugerido, p.emphasis)), correctives: correctivesFor(r.postura) });

