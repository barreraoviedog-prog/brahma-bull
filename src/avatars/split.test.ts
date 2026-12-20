import { describe, it, expect } from 'vitest';
import { findBands, splitSheet } from './split';

const cols = (spec: [number, number][], w: number) => { const a = new Array(w).fill(0); for (const [x0, x1] of spec) for (let x = x0; x < x1; x++) a[x] = 5; return a; };

describe('splitSheet', () => {
  it('3 figuras separadas → 3 bandas en orden (frontal, lateral, trasera)', () => {
    const b = splitSheet(cols([[10, 110], [210, 290], [400, 500]], 600))!;
    expect(b).toEqual([{ x0: 10, x1: 110 }, { x0: 210, x1: 290 }, { x0: 400, x1: 500 }]);
  });
  it('un hueco angosto dentro de una figura (entre brazo y torso) no la parte', () => {
    expect(splitSheet(cols([[10, 60], [62, 110], [210, 290], [400, 500]], 600))!).toHaveLength(3);
  });
  it('motas sueltas se ignoran; si hay de más se quedan las 3 más anchas', () => {
    const b = splitSheet(cols([[0, 3], [10, 110], [210, 290], [400, 500], [592, 598]], 600))!;
    expect(b.map((x) => x.x0)).toEqual([10, 210, 400]);
  });
  it('menos de 3 figuras o hoja vacía → null (nunca se inventa un recorte)', () => {
    expect(splitSheet(cols([[10, 110], [400, 500]], 600))).toBeNull(); expect(splitSheet([])).toBeNull();
  });
  it('findBands une huecos menores a minGap', () => { expect(findBands(cols([[0, 10], [12, 20]], 30), 5, 4)).toEqual([{ x0: 0, x1: 20 }]); });
});
