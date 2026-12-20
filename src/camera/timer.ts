/** Photo countdown (tripod mode): 3, 5 or 10 s, default 5 s. */
export const CAM_SECS = [3, 5, 10] as const;
export const DEFAULT_CAM_SECS = 5;
export const CAM_KEY = 'bb.camSecs';

export function normalizeCamSecs(v: unknown): number {
  const n = Number(v);
  return (CAM_SECS as readonly number[]).includes(n) ? n : DEFAULT_CAM_SECS;
}
/** Numbers shown on screen, one per second, each with a beep: 5-4-3-2-1. */
export const countdownSteps = (secs: number): number[] => Array.from({ length: normalizeCamSecs(secs) }, (_, i) => normalizeCamSecs(secs) - i);
