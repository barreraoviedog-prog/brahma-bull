import { describe, it, expect } from 'vitest';
import { normalizeCamSecs, countdownSteps, DEFAULT_CAM_SECS } from './timer';
describe('camera timer', () => {
  it('default 5 s; only 3/5/10 accepted', () => {
    expect(DEFAULT_CAM_SECS).toBe(5);
    expect(normalizeCamSecs(undefined)).toBe(5);
    expect(normalizeCamSecs('10')).toBe(10);
    expect(normalizeCamSecs(3)).toBe(3);
    expect(normalizeCamSecs(7)).toBe(5);
  });
  it('5-4-3-2-1', () => { expect(countdownSteps(5)).toEqual([5, 4, 3, 2, 1]); expect(countdownSteps(3)).toEqual([3, 2, 1]); });
});
