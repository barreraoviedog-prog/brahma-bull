import { describe, it, expect } from 'vitest';
import { classify, versionOf, renderSw } from '../../scripts/sw-lib.mjs';
import { readFileSync } from 'node:fs';

describe('classify', () => {
  it('la app y los avatares son "shell"; el modelo y el wasm son "heavy"; sw.js no se cachea', () => {
    for (const p of ['index.html', 'assets/index-abc.js', 'assets/ex/manifest.json', 'assets/brand/logo.png', 'assets/fonts/barlow-latin-700-normal.woff2', 'manifest.webmanifest']) expect(classify(p), p).toBe('shell');
    for (const p of ['models/pose_landmarker_full.task', 'mediapipe/vision_wasm_internal.wasm', 'mediapipe/vision_wasm_internal.js']) expect(classify(p), p).toBe('heavy');
    for (const p of ['sw.js', 'precache.json']) expect(classify(p), p).toBe('skip');
  });
});
describe('versionOf', () => {
  const f = (path: string, s: string) => ({ path, data: Buffer.from(s) });
  it('estable (sin importar el orden) y cambia si cambia cualquier archivo o ruta', () => {
    const a = versionOf([f('a.js', '1'), f('b.js', '2')]);
    expect(versionOf([f('b.js', '2'), f('a.js', '1')])).toBe(a);
    expect(versionOf([f('a.js', '1'), f('b.js', '3')])).not.toBe(a);
    expect(versionOf([f('a.js', '1'), f('c.js', '2')])).not.toBe(a);
    expect(a).toMatch(/^[0-9a-f]{10}$/);
  });
});
describe('renderSw', () => {
  const tpl = readFileSync('scripts/sw.template.js', 'utf8');
  const out = renderSw(tpl, { version: 'abc123', shell: ['./', 'index.html'], heavy: [] });
  it('inyecta versión y lista, y el resultado es JavaScript válido', () => {
    expect(out).toContain('const VERSION = "abc123"'); expect(out).toContain('["./","index.html"]'); expect(out).not.toContain('__');
    expect(() => new Function(out)).not.toThrow();
  });
  it('las fuentes (modo CORS) se sirven offline: la coincidencia ignora Vary', () => { expect(out).toContain('ignoreVary: true'); });
  it('reglas de seguridad: ignora otros orígenes, actualiza al instante (skipWaiting; la página recarga solo sin sesión activa) y no toca la caché de música', () => {
    expect(out).toContain('u.origin !== location.origin'); expect(out).toMatch(/skipWaiting\(/); expect(out).not.toMatch(/caches\.(open|delete)\([^)]*music/);
  });
});
