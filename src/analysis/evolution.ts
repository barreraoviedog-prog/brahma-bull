import { indices, variation, type Indices } from './metrics';
import { daysBetween } from '../engine/calendar';
import type { PhotoResult } from './analyze';
import type { Measurement, ProfileId } from '../engine/types';

export const INDEX_INFO: Record<keyof Indices, { label: string; betterWhen: 'up' | 'down'; note: string }> = {
  hombroCintura: { label: 'Hombro / cintura', betterWhen: 'up', note: 'Sube = más "V"' },
  cinturaCadera: { label: 'Cintura / cadera', betterWhen: 'down', note: 'Baja = menos barriga' },
  cinturaRelativa: { label: 'Cintura relativa', betterWhen: 'down', note: 'Baja = menos grasa abdominal' },
  profAbdominal: { label: 'Profundidad abdominal', betterWhen: 'down', note: 'Baja = menos barriga' },
  perfilGluteo: { label: 'Perfil de glúteo', betterWhen: 'up', note: 'Sube = glúteo más marcado' },
  cinturaEstatura: { label: 'Cintura / estatura', betterWhen: 'down', note: 'Meta: menos de 0,5' },
};
export const INDEX_KEYS = Object.keys(INDEX_INFO) as (keyof Indices)[];

export interface BuildInput { id: string; profile: ProfileId; date: string; front: PhotoResult | null; side: PhotoResult | null; back: PhotoResult | null; waistCm?: number; heightCm?: number }

/** Turns the three photo results into a stored measurement. A photo that was rejected or missing contributes nothing. */
export function buildMeasurement(i: BuildInput): Measurement {
  const f = i.front?.verdict.ok ? i.front.front : null;
  const s = i.side?.verdict.ok ? i.side.side : null;
  const b = i.back?.verdict.ok ? i.back.front : null;
  const m: Measurement = {
    id: i.id, profile: i.profile, date: i.date, front: f ? { ...f } : null, side: s ? { ...s } : null, back: b ? { ...b } : null,
    reliable: !!(f && s && b), indices: indices(f, s, i.waistCm, i.heightCm) as unknown as Record<string, number | null>,
  };
  if (i.waistCm) m.waistCm = i.waistCm;
  if (i.heightCm) m.heightCm = i.heightCm;
  return m;
}

export interface Row { key: keyof Indices; label: string; note: string; betterWhen: 'up' | 'down'; value: number | null; vsBase: number | null; vsPrev: number | null; reliable: boolean }
/** Indices of measurement `at` against the first one (S1) and the previous one. Missing data stays null, shown as "—". */
export function evolution(ms: Measurement[], at: number): Row[] {
  const cur = ms[at]; if (!cur) return [];
  const base = ms[0]; const prev = at > 0 ? ms[at - 1] : null;
  return INDEX_KEYS.map((key) => {
    const v = cur.indices[key] ?? null;
    return { key, ...INDEX_INFO[key], value: v, vsBase: at > 0 ? variation(v, base.indices[key] ?? null) : null, vsPrev: prev ? variation(v, prev.indices[key] ?? null) : null, reliable: cur.reliable };
  });
}
/** S1, S2… counted in weeks from the first measurement. */
export function weekLabels(ms: Measurement[]): string[] {
  return ms.map((m) => `S${Math.floor(daysBetween(ms[0].date, m.date) / 7) + 1}`);
}
