import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
describe('Edge Function', () => {
  it('la copia de _shared está al día con src/analysis (corre `node scripts/sync-function.mjs`)', () => {
    expect(() => execFileSync('node', ['scripts/sync-function.mjs', '--check'], { stdio: 'pipe' })).not.toThrow();
  });
});
