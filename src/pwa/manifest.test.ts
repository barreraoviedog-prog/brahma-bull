import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';

const m = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));
const png = (p: string) => { const b = readFileSync(p); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), sig: b.subarray(1, 4).toString() }; };

describe('manifest (reglas de instalabilidad de Lighthouse)', () => {
  it('nombre, inicio, alcance y pantalla', () => {
    expect(m.name).toBeTruthy(); expect(m.short_name.length).toBeLessThanOrEqual(12); expect(m.start_url).toBe('./'); expect(m.scope).toBe('./');
    expect(['standalone', 'fullscreen', 'minimal-ui']).toContain(m.display);
  });
  it('colores válidos, pantalla completa y horizontal siempre', () => {
    for (const c of [m.background_color, m.theme_color]) expect(c).toMatch(/^#[0-9a-fA-F]{6}$/);
    expect(m.orientation).toBe('landscape'); expect(m.display).toBe('fullscreen'); // SPEC §16.15: always fullscreen + horizontal
  });
  it('íconos: 192 y 512 "any" y uno 512 "maskable"; los archivos existen con ese tamaño', () => {
    const find = (size: string, purpose: string) => m.icons.find((i: { sizes: string; purpose: string }) => i.sizes === size && i.purpose === purpose);
    for (const [s, p] of [['192x192', 'any'], ['512x512', 'any'], ['512x512', 'maskable']]) {
      const i = find(s, p); expect(i, `${s} ${p}`).toBeTruthy(); expect(i.type).toBe('image/png');
      const path = `public/${i.src}`; expect(existsSync(path)).toBe(true);
      const d = png(path); expect(d.sig).toBe('PNG'); expect(`${d.w}x${d.h}`).toBe(s);
    }
  });
  it('index.html enlaza el manifest, el color de tema y el ícono de iOS', () => {
    const h = readFileSync('index.html', 'utf8');
    expect(h).toContain('rel="manifest"'); expect(h).toContain('name="theme-color"'); expect(h).toContain('apple-touch-icon'); expect(h).toContain('name="viewport"');
  });
});
