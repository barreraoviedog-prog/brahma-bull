import type { RepConfig } from './exercises';

/** Minimum separation (in signal degrees) between the person's rest and effort positions for a calibration to be trusted. */
export const MIN_RANGE = 30;
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;

/**
 * Thresholds from the person's own two poses: `rest` = signal samples in the starting position, `effort` = samples at the deepest/contracted point.
 * Returns null if there are too few samples or the range is too small (so a bad calibration never replaces the defaults).
 */
export function calibrate(cfg: RepConfig, rest: number[], effort: number[]): RepConfig | null {
  if (rest.length < 5 || effort.length < 5) return null;
  const hi = mean(rest), lo = mean(effort), range = hi - lo;
  if (!(range >= MIN_RANGE)) return null;
  const r = (x: number) => Math.round(x);
  return { ...cfg, top: r(hi - 0.1 * range), bottom: r(lo + 0.15 * range), startDelta: r(Math.max(6, 0.15 * range)), hyst: r(Math.max(4, 0.12 * range)), partialAt: r(lo + 0.55 * range) };
}
const key = (profile: string, ex: string) => `bb.vision.cal.${profile}.${ex}`;
export function loadCalibration(cfg: RepConfig, profile: string, store: Pick<Storage, 'getItem'> = localStorage): RepConfig {
  try { const o = JSON.parse(store.getItem(key(profile, cfg.id)) ?? 'null'); if (o && ['top', 'bottom', 'startDelta', 'hyst', 'partialAt'].every((k) => typeof o[k] === 'number')) return { ...cfg, top: o.top, bottom: o.bottom, startDelta: o.startDelta, hyst: o.hyst, partialAt: o.partialAt }; } catch { /* use defaults */ }
  return cfg;
}
export const saveCalibration = (cfg: RepConfig, profile: string, store: Pick<Storage, 'setItem'> = localStorage) => store.setItem(key(profile, cfg.id), JSON.stringify({ top: cfg.top, bottom: cfg.bottom, startDelta: cfg.startDelta, hyst: cfg.hyst, partialAt: cfg.partialAt }));
export const clearCalibration = (cfg: RepConfig, profile: string, store: Pick<Storage, 'removeItem'> = localStorage) => store.removeItem(key(profile, cfg.id));
