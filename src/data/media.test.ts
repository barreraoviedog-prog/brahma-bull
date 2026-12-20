import { describe, it, expect } from 'vitest';
import { generateProgram, defaultProfile } from '../engine/generate';
import { EXERCISES } from '../engine/exercises';
import { MIN_FRAMES } from './media-rules';
import { CUES } from './cues';
import MEDIA from './exercise-media.json';

const eq = { dumbbells: [4, 6, 8, 10, 12].map((kg) => ({ kg, pairs: 1, adjustable: false })), barbell: null, mat: true, bench: true, chair: true, space: [3, 1.5] as [number, number] };
const used = new Set<string>();
for (const id of ['memo', 'jahziel'] as const) {
  const p = generateProgram({ ...defaultProfile(id), equipment: eq, onboardedAt: '2026-12-20' }, '2026-12-21');
  for (const w of p.weeks) for (const d of Object.values(w.days)) for (const b of d.blocks) for (const it of b.items) {
    used.add(it.exerciseId ?? (it as any).id);
    const v = EXERCISES[(it as any).exerciseId ?? (it as any).id]?.variantes; if (v) Object.values(v).forEach((x) => used.add(x as string)); // PAREJA variants
  }
}
const media = MEDIA as Record<string, { frameCount?: number; video?: string; gif?: string | null; author?: string; license?: string }>;

describe('animaciones', () => {
  it('rutinas de MEMO, JAHZIEL y PAREJA usan ejercicios del catálogo', () => { expect(used.size).toBeGreaterThan(20); for (const id of used) expect(EXERCISES[id], id).toBeDefined(); });
  it('todo ejercicio usado tiene frameCount registrado', () => { for (const id of used) expect(typeof media[id]?.frameCount, id).toBe('number'); });
  it('lo que se muestra como video tiene ≥ 6 cuadros, autor y licencia', () => {
    for (const id of used) { const m = media[id]; if (m?.video || m?.gif) { expect(m.frameCount!, id).toBeGreaterThanOrEqual(MIN_FRAMES); expect(m.author, id).toBeTruthy(); expect(m.license, id).toMatch(/CC-BY-SA|CC0/); } }
  });
  it('informe «ejercicios sin animación» (se mantienen con 2 cuadros por decisión del usuario)', () => {
    const sin = [...used].filter((id) => !((media[id]?.video || (media[id] as any)?.gif) && media[id].frameCount! >= MIN_FRAMES));
    console.log(`ejercicios sin animación (${sin.length}): ${sin.join(', ')}`);
    for (const id of sin) expect(media[id]?.frameCount, id).toBeLessThan(MIN_FRAMES);
  });
  it('cada ejercicio tiene 2–3 pistas de técnica', () => { for (const id of used) { const n = CUES[id]?.length ?? 0; expect(n, id).toBeGreaterThanOrEqual(2); expect(n, id).toBeLessThanOrEqual(3); } });
});
