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
export const applyReport = (p: ProfileData, r: Report): ProfileData => ({ ...p, emphasis: toEmphasis(r.enfasis_sugerido, p.emphasis) });

