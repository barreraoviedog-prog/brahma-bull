import { describe, it, expect } from 'vitest';
import { buildManifest, missingFrames, framesFor } from './manifest.mjs';

describe('buildManifest', () => {
  it('agrupa por ejercicio y perfil, ordenado 1,2,3, con cualquier extensión', () => {
    const m = buildManifest(['memo/curl_3.png', 'memo/curl_1.jpg', 'memo/curl_2.webp', 'jahziel/curl_1.jpg', 'jahziel/curl_2.jpg', 'jahziel/curl_3.jpg']);
    expect(m.curl.memo).toEqual(['assets/ex/memo/curl_1.jpg', 'assets/ex/memo/curl_2.webp', 'assets/ex/memo/curl_3.png']);
    expect(Object.keys(m.curl).sort()).toEqual(['jahziel', 'memo']);
  });
  it('un ejercicio con cuadros incompletos no entra (nunca se anima a medias)', () => {
    const m = buildManifest(['memo/curl_1.jpg', 'memo/curl_3.jpg']);
    expect(m.curl?.memo).toBeUndefined();
  });
  it('ignora archivos que no siguen el patrón o perfiles desconocidos', () => {
    const m = buildManifest(['memo/notas.txt', 'otro/curl_1.jpg', 'memo/curl_4.jpg', 'memo/.DS_Store']);
    expect(m).toEqual({});
  });
  it('ids con guiones y números', () => {
    const m = buildManifest(['memo/press-banca-suelo_1.jpg', 'memo/press-banca-suelo_2.jpg', 'memo/press-banca-suelo_3.jpg']);
    expect(m['press-banca-suelo'].memo).toHaveLength(3);
  });
});

describe('missingFrames', () => {
  it('lista los 3 archivos que faltan por ejercicio y perfil', () => {
    const miss = missingFrames(['a', 'b'], { a: { memo: ['x', 'y', 'z'] } });
    expect(miss).toContainEqual({ id: 'a', who: 'jahziel', files: ['a_1', 'a_2', 'a_3'] });
    expect(miss).toContainEqual({ id: 'b', who: 'memo', files: ['b_1', 'b_2', 'b_3'] });
    expect(miss).toHaveLength(3);
  });
});

describe('framesFor', () => {
  it('devuelve null si no hay cuadros (→ silueta)', () => {
    expect(framesFor({}, 'a', 'memo')).toBeNull();
    expect(framesFor({ a: { memo: ['1', '2', '3'] } }, 'a', 'memo')).toEqual(['1', '2', '3']);
    expect(framesFor(null, 'a', 'memo')).toBeNull();
  });
});

import { buildFemaleFrames } from './manifest.mjs';
describe('cuadros propios de JAHZIEL (≥ 6)', () => {
  it('acepta 6+ cuadros consecutivos y descarta los incompletos', () => {
    const six = [1, 2, 3, 4, 5, 6].map((n) => `curl-biceps_${n}.png`);
    const out = buildFemaleFrames([...six, 'dead-bug_1.png', 'dead-bug_2.png', 'dead-bug_3.png', 'x_1.png', 'x_2.png', 'x_3.png', 'x_4.png', 'x_5.png', 'x_7.png']);
    expect(out['curl-biceps']).toHaveLength(6); expect(out['curl-biceps'][0]).toBe('exercises/jahziel/curl-biceps_1.png');
    expect(out['dead-bug']).toBeUndefined(); expect(out.x).toBeUndefined();
  });
});
